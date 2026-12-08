import { expect, test, type Page } from "@playwright/test";
import type { Pair } from "../src/entities/pair/model/types";

// 이슈 #151(2-9) 지도 위 [나라 | 분쟁 쌍] 전환과 분쟁 쌍 모드 실측.
// 근거: docs/plan/home-redesign/design.md 5-1(2번)·5-2·5-4·2절, 명세 docs/plan/home-redesign/issues/2-9-pair-mode.md
// - 지도 위 묶음 "지도에서 볼 것", 처음 "나라" aria-pressed. 국가 쌍 탭 줄·"주요 분쟁 쌍" 제목 없음
// - [분쟁 쌍]: 1초 안에 목록 제목 "분쟁 쌍", 줄 수 = /api/pairs 응답 수, 줄마다 이름·등급·점수. 이번 주 변화는 나라 이름
// - 바꾸면 한국이 낀 첫 쌍이 패널에 보이고 지도 transform 이 700ms(±150ms) 바뀜
// - 중국·대만 쌍을 고르면 두 나라 범위가 지도의 60%(5%p, 5배 한도 안), 대만 고리(반지름 9px)
// - 쌍에 없는 나라 opacity 0.35, 쌍에 든 나라 1, 나라 모드로 돌아가면 모두 1
// - 분쟁 쌍 모드에서 지도의 한국을 누르면 한국이 든 첫 쌍, transform·scrollY 그대로. 쌍에 없는 나라는 패널 그대로
// - 나라 모드로 돌아가면 패널 한국, 지도 k = 1
const HEIGHT = 900;
const WIDTHS = [360, 1440];
const DESKTOP_W = 1440;
const DATA_TIMEOUT_MS = 30_000;
const SWITCH_MS = 1_000; // 목록 제목이 바뀌기까지(명세 "1초 안에")
const MAP_NAME = "국가별 전쟁 가능성 지수 세계 지도";
const PAIRS_API = "**/api/pairs";
const HOME = { code: "KOR", numeric: "410", title: "대한민국" };
// 중국·대만: 큰 나라와 작은 나라(고리)를 함께 맞추는 쌍. 운영 응답에 없으면 모의로 넣는다
const CHN_TWN = { id: "CHN-TWN", name: "중국 · 대만", numerics: ["156", "158"] };
const TAIWAN_NUMERIC = "158";
const OUTSIDE_NUMERIC = "076"; // 어느 쌍에도 없는 나라(브라질)
const DIM_OPACITY = 0.35;
const FLY_MS = 700;
const FLY_MS_TOLERANCE = 150;
const FLY_FILL = 0.6;
const FILL_TOLERANCE = 0.05;
const FLY_MAX_ZOOM = 5;
const RING_R_PX = 9;
const RING_TOLERANCE_PX = 1.5;
const SETTLE_MS = 1_500; // 날아가기(700ms)와 흐리기 전환(700ms)이 끝나기를 기다리는 시간
const RECORD_MS = 4_000; // 프레임 기록 시간(누르기까지 걸린 시간 + 날아가기를 덮음)
const STILL_MS = 300;

/** /api/pairs 응답(중국·대만이 없으면 첫 쌍을 본떠 넣음). 화면과 비교하려고 돌려준다 */
async function mockPairs(page: Page): Promise<() => Pair[]> {
  let pairs: Pair[] = [];
  await page.route(PAIRS_API, async (route) => {
    const response = await route.fetch();
    pairs = await response.json();
    if (!pairs.some((p) => p.id === CHN_TWN.id)) pairs.push({ ...pairs[0], id: CHN_TWN.id, name: CHN_TWN.name, countries: ["중국", "대만"] });
    await route.fulfill({ response, json: pairs });
  });
  return () => pairs;
}

async function open(page: Page, width: number) {
  await page.setViewportSize({ width, height: HEIGHT });
  await page.goto("/");
  await page.locator("main").waitFor();
  await expect(page.getByText("불러오는 중")).toHaveCount(0, { timeout: DATA_TIMEOUT_MS });
  await expect(title(page, HOME.title)).toBeVisible({ timeout: DATA_TIMEOUT_MS });
}

const modeButton = (page: Page, name: string) =>
  page.getByRole("group", { name: "지도에서 볼 것" }).getByRole("button", { name, exact: true });
/** 지도 아래 묶음의 한 칸(제목 h3 의 조부모) */
const block = (page: Page, name: string) => page.getByRole("heading", { level: 3, name, exact: true }).locator("../..");
const pairRow = (page: Page, name: string) => block(page, "분쟁 쌍").locator("li button", { hasText: name });
/** 요약 패널 이름(h2) */
const title = (page: Page, name: string) => page.getByRole("heading", { level: 2, name, exact: true });
const map = (page: Page) => page.getByRole("img", { name: MAP_NAME });
const transform = (page: Page) => map(page).locator(":scope > g").first().getAttribute("transform");
const land = (page: Page, numeric: string) => map(page).locator(`:scope > g > g > path[data-n="${numeric}"]`).first();
const opacity = (page: Page, numeric: string) => land(page, numeric).evaluate((e) => Number(getComputedStyle(e).opacity));
const koreaPair = (pairs: Pair[]) => pairs.find((p) => p.id.split("-").includes(HOME.code)) ?? pairs[0];

/** 누른 시각(window.__click)과 프레임마다 [시각, 지도 transform](window.__frames)을 recordMs 동안 모은다(watch-movers.spec.ts 와 같은 방법) */
const recordFrames = (page: Page, recordMs: number) => map(page).evaluate((svg, ms) => {
  const w = window as unknown as { __frames: [number, string | null][]; __click: number; __recorded: boolean };
  const g = svg.querySelector(":scope > g")!;
  w.__frames = [];
  w.__recorded = false;
  document.addEventListener("click", () => { w.__click = performance.now(); }, { capture: true, once: true });
  const t0 = performance.now();
  const tick = (now: number) => {
    w.__frames.push([now, g.getAttribute("transform")]);
    if (now - t0 < ms) requestAnimationFrame(tick);
    else w.__recorded = true;
  };
  requestAnimationFrame(tick);
}, recordMs);

/** 날아간 시간의 범위 [min, max](watch-movers.spec.ts flyDuration 과 같음) */
const flyDuration = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { __frames: [number, string | null][]; __click: number };
  const f = w.__frames;
  const first = f.findIndex(([, tf]) => tf !== f[0][1]);
  const last = f.findLastIndex(([, tf], i) => i > 0 && tf !== f[i - 1][1]);
  const trace = f.map(([t, tf], i) => `${Math.round(t - w.__click)}${i > 0 && tf !== f[i - 1][1] ? "*" : ""}`).join(" ");
  return first < 1 ? null : { min: f[last - 1][0] - f[first][0], max: f[last][0] - w.__click, trace };
});

/** 고른 나라들(맨 위 굵은 테두리)을 합친 범위가 지도에서 차지하는 비율(가로·세로 중 큰 쪽).
 *  화면 rect 는 Firefox 가 glow 필터·테두리까지 넣어 커져서, 도형 범위(getBBox, 지도 단위) × 배율 / viewBox 로 잰다.
 *  도형은 섬까지 든 전체라 본토 기준으로 나는 중국(하이난)은 약 0.64 */
const fill = (page: Page, numerics: string[]) => map(page).evaluate((svg, ns) => {
  const vb = (svg as unknown as SVGSVGElement).viewBox.baseVal;
  const k = Number(/scale\(([\d.]+)\)/.exec(svg.querySelector(":scope > g")!.getAttribute("transform") ?? "")?.[1]);
  const bs = ns.map((n) => svg.querySelector<SVGPathElement>(`path[data-n="${n}"][filter="url(#glow)"]`)!.getBBox());
  const w = Math.max(...bs.map((b) => b.x + b.width)) - Math.min(...bs.map((b) => b.x));
  const h = Math.max(...bs.map((b) => b.y + b.height)) - Math.min(...bs.map((b) => b.y));
  return k * Math.max(w / vb.width, h / vb.height);
}, numerics);

const scaleOf = (tf: string | null) => Number(/scale\(([\d.]+)\)/.exec(tf ?? "")?.[1]);

test("처음: '지도에서 볼 것' 묶음에 '나라' 눌림, 국가 쌍 탭 줄·'주요 분쟁 쌍' 제목 없음", async ({ page }) => {
  await open(page, DESKTOP_W);
  await expect(modeButton(page, "나라")).toHaveAttribute("aria-pressed", "true");
  await expect(modeButton(page, "분쟁 쌍")).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("tablist", { name: "국가 쌍 선택" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "주요 분쟁 쌍" })).toHaveCount(0);
  // 전환은 지도 바로 위
  const [g, m] = await Promise.all([page.getByRole("group", { name: "지도에서 볼 것" }).boundingBox(), map(page).boundingBox()]);
  expect(g!.y + g!.height, "전환이 지도 위").toBeLessThanOrEqual(m!.y);
});

for (const width of WIDTHS) {
  test(`${width}px: [분쟁 쌍] → 1초 안에 목록 '분쟁 쌍', 줄 수 = 응답 수, 이름·등급·점수, 이번 주 변화는 나라`, async ({ page }) => {
    const pairs = await mockPairs(page);
    await open(page, width);
    await modeButton(page, "분쟁 쌍").click();
    await expect(page.getByRole("heading", { level: 3, name: "분쟁 쌍", exact: true })).toBeVisible({ timeout: SWITCH_MS });
    await expect(modeButton(page, "분쟁 쌍")).toHaveAttribute("aria-pressed", "true");
    const rows = block(page, "분쟁 쌍").locator("li button");
    await expect(rows).toHaveCount(pairs().length);
    const texts = await rows.allInnerTexts();
    pairs().forEach((p, i) => {
      expect.soft(texts[i], `${p.id} 이름`).toContain(p.name);
      expect.soft(texts[i], `${p.id} 등급`).toContain(p.latest?.grade ?? "데이터 없음");
      expect.soft(texts[i], `${p.id} 점수`).toMatch(/(\d+|–)\s*$/);
    });
    const movers = await block(page, "이번 주 변화").locator("li button").allInnerTexts();
    expect(movers.length, "이번 주 변화 줄").toBeGreaterThan(0);
    expect(movers.filter((t) => pairs().some((p) => t.includes(p.name))), "이번 주 변화에 쌍 이름 없음").toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "가로 넘침 없음").toBe(true);
  });
}

test("[분쟁 쌍]으로 바꾸면 한국이 낀 첫 쌍이 패널에, 지도가 700ms(±150ms) 동안 날아감", async ({ page }) => {
  const pairs = await mockPairs(page);
  await open(page, DESKTOP_W);
  await recordFrames(page, RECORD_MS);
  await modeButton(page, "분쟁 쌍").click();
  await expect(title(page, koreaPair(pairs()).name)).toBeVisible();
  await page.waitForFunction(() => (window as unknown as { __recorded: boolean }).__recorded);
  const fly = await flyDuration(page);
  expect(fly, "transform 이 바뀜").not.toBeNull();
  const msg = `날아간 시간 ${fly!.min.toFixed(0)}~${fly!.max.toFixed(0)}ms (프레임 ${fly!.trace})`;
  expect(fly!.max, msg).toBeGreaterThanOrEqual(FLY_MS - FLY_MS_TOLERANCE);
  expect(fly!.min, msg).toBeLessThanOrEqual(FLY_MS + FLY_MS_TOLERANCE);
});

for (const width of WIDTHS) {
  test(`${width}px: 중국·대만 쌍을 고르면 두 나라 범위가 지도의 60%(5배 한도 안), 대만 고리 9px`, async ({ page }) => {
    await mockPairs(page);
    await open(page, width);
    await modeButton(page, "분쟁 쌍").click();
    const row = pairRow(page, CHN_TWN.name);
    await row.click();
    await expect(row).toHaveAttribute("aria-current", "true");
    await expect(title(page, CHN_TWN.name)).toBeVisible();
    await page.waitForTimeout(SETTLE_MS);
    const before = await transform(page);
    await page.waitForTimeout(STILL_MS);
    expect(await transform(page), "멈춤").toBe(before);
    const k = scaleOf(before);
    expect(k, "배율 5배 한도").toBeLessThanOrEqual(FLY_MAX_ZOOM);
    // 한도에 걸리면 60%보다 작을 수 있다(중국·대만은 약 3배라 걸리지 않음)
    const f = await fill(page, CHN_TWN.numerics);
    if (k < FLY_MAX_ZOOM) expect(Math.abs(f - FLY_FILL), `두 나라가 지도에서 차지하는 비율 ${f.toFixed(3)}`).toBeLessThanOrEqual(FILL_TOLERANCE);
    const ring = page.locator("circle[data-ring]");
    await expect(ring, "대만 고리").toHaveCount(1);
    const r = (await ring.boundingBox())!;
    expect(Math.abs(r.width / 2 - RING_R_PX), `고리 반지름 ${r.width / 2}px`).toBeLessThanOrEqual(RING_TOLERANCE_PX);
    // 고리는 대만 위
    const tw = (await map(page).locator(`path[data-n="${TAIWAN_NUMERIC}"][filter="url(#glow)"]`).boundingBox())!;
    const [cx, cy] = [r.x + r.width / 2, r.y + r.height / 2];
    expect(cx >= tw.x && cx <= tw.x + tw.width && cy >= tw.y && cy <= tw.y + tw.height, "고리 중심이 대만 범위 안").toBe(true);
  });
}

test("분쟁 쌍 모드: 쌍에 없는 나라 opacity 0.35, 쌍에 든 나라 1, 나라 모드로 돌아가면 모두 1", async ({ page }) => {
  await open(page, DESKTOP_W);
  await modeButton(page, "분쟁 쌍").click();
  await expect.poll(() => opacity(page, OUTSIDE_NUMERIC), "쌍에 없는 나라(브라질)").toBeCloseTo(DIM_OPACITY, 2);
  expect(await opacity(page, HOME.numeric), "쌍에 든 나라(한국)").toBe(1);
  expect(await opacity(page, TAIWAN_NUMERIC), "쌍에 든 나라(대만)").toBe(1);
  await modeButton(page, "나라").click();
  await expect.poll(() => map(page).locator(":scope > g > g > path").evaluateAll((ps) =>
    [...new Set(ps.map((p) => getComputedStyle(p).opacity))]), "모든 나라 opacity").toEqual(["1"]);
});

test("분쟁 쌍 모드에서 지도의 한국을 누르면 한국이 든 첫 쌍, transform·scrollY 그대로. 쌍에 없는 나라는 패널 그대로", async ({ page }) => {
  const pairs = await mockPairs(page);
  await open(page, DESKTOP_W);
  await modeButton(page, "분쟁 쌍").click();
  await pairRow(page, CHN_TWN.name).click();
  await expect(title(page, CHN_TWN.name)).toBeVisible();
  await page.waitForTimeout(SETTLE_MS);
  const [tf, scrollY] = [await transform(page), await page.evaluate(() => window.scrollY)];

  await land(page, HOME.numeric).dispatchEvent("click");
  const kp = koreaPair(pairs());
  await expect(title(page, kp.name)).toBeVisible();
  await expect(pairRow(page, kp.name)).toHaveAttribute("aria-current", "true");
  await page.waitForTimeout(STILL_MS);
  expect(await transform(page), "지도 transform 그대로").toBe(tf);
  expect(await page.evaluate(() => window.scrollY), "scrollY 그대로").toBe(scrollY);

  await land(page, OUTSIDE_NUMERIC).dispatchEvent("click");
  await page.waitForTimeout(STILL_MS);
  await expect(title(page, kp.name), "쌍에 없는 나라를 눌러도 패널 그대로").toBeVisible();
  expect(await transform(page), "지도 transform 그대로").toBe(tf);
});

test("나라 모드로 돌아가면 패널 한국, 지도 처음 위치(k = 1)", async ({ page }) => {
  await mockPairs(page);
  await open(page, DESKTOP_W);
  await modeButton(page, "분쟁 쌍").click();
  await pairRow(page, CHN_TWN.name).click();
  await page.waitForTimeout(SETTLE_MS);
  expect(scaleOf(await transform(page)), "날아간 뒤 확대됨").toBeGreaterThan(1);
  await modeButton(page, "나라").click();
  await expect(modeButton(page, "나라")).toHaveAttribute("aria-pressed", "true");
  await expect(title(page, HOME.title)).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: "주목 국가", exact: true })).toBeVisible();
  await expect.poll(() => transform(page).then(scaleOf), { timeout: SETTLE_MS }).toBe(1);
});
