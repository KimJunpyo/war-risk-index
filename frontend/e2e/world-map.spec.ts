import { expect, test, type Page } from "@playwright/test";
import type { Country } from "../src/entities/country/model/types";
import { API_BASE_URL } from "../src/shared/config/env";

// 이슈 #148(2-6) 세계 지도 개편 실측: 색·표식·누름 규칙·작은 나라 고리·확대 버튼·범례 위치.
// 근거: docs/plan/home-redesign/design.md 5-2·6절, 명세 docs/plan/home-redesign/issues/2-6-world-map.md
// - 홈에 "지도 색 기준" 라디오 그룹이 없다(설계 6절)
// - 종합 점수 0·50·75·100·150 인 나라의 채움 = --map-score-<점수>, 점수 없음 = --map-no-data(모의 응답)
// - 전쟁 중·내전 중 나라 수만큼 점·고리, 다른 상태에는 점 없음, 빗금 패턴 없음
// - 확대 버튼을 세 번 눌러도 점의 화면 지름이 같다(0.5px)
// - 확대 버튼 3개는 지도 오른쪽 위 사분면, 360px 40×40 이상, 1440px 24×24 이상
// - 범례는 1080px 이상 지도 왼쪽 아래 사분면, 360px 은 지도 아래
// - 나라를 누르면(0px) 고른 나라가 바뀌고 지도 transform·scrollY 는 그대로. 8px 끌고 놓으면 안 바뀌고 3px 면 바뀐다
// - 고른 나라 테두리가 다른 나라보다 두껍고 나라 도형 중 DOM 맨 뒤(맨 위)
// - 대만(작은 나라)을 고르면 반지름 9px(화면, 0.5px) 고리, 한국(첫 화면 기본 선택)은 고리 없음
const HEIGHT = 900;
const DATA_TIMEOUT_MS = 30_000;
const MAP_NAME = "국가별 전쟁 가능성 지수 세계 지도";
const PING_STATUSES = ["전쟁 중", "내전 중"];
const OTHER_STATUSES = ["무력 충돌", "휴전·소강", "잦은 국방 이슈"];
const SCORE_STOPS = [0, 50, 75, 100, 150]; // 지도 색 기준점(--map-score-<점수>)
const ZOOM_BUTTONS = ["확대", "축소", "처음 위치로"];
const ZOOM_CLICKS = 3;
const PX_TOLERANCE = 0.5;
const PHONE_W = 360;
const PHONE_BUTTON_MIN = 40; // 휴대폰 확대 버튼 최소 크기(설계 5-2)
const DESKTOP_W = 1440;
const DESKTOP_BUTTON_MIN = 24;
const LEGEND_OVERLAY_WIDTHS = [1080, 1440]; // 범례가 지도 위에 겹치는 폭
const DRAG_FAR_PX = 8; // 끌기(고르지 않음)
const DRAG_NEAR_PX = 3; // 누름으로 봄(고름)
const DRAG_STEPS = 4;
const SEL_RING_R = 9;
const TAIWAN_NUMERIC = "158";
const COUNTRIES_API = "**/api/countries";

async function open(page: Page, width: number) {
  await page.emulateMedia({ reducedMotion: "reduce" }); // 지도 색 전환(0.7초)·ping 을 끄고 잰다
  await page.setViewportSize({ width, height: HEIGHT });
  await page.goto("/");
  await page.locator("main").waitFor();
  await expect(page.getByText("불러오는 중")).toHaveCount(0, { timeout: DATA_TIMEOUT_MS });
  const svg = page.getByRole("img", { name: MAP_NAME });
  await expect(svg.locator("path[data-n]").first()).toBeAttached();
  return svg;
}

const box = async (page: Page, selector: string) => {
  const b = await page.locator(selector).first().boundingBox();
  expect(b, `${selector} 가 화면에 없음`).not.toBeNull();
  return { ...b!, right: b!.x + b!.width, bottom: b!.y + b!.height };
};

/** 고른 나라(맨 위 굵은 테두리)의 ISO 숫자 코드 */
const selectedId = (page: Page) => page.locator('path[data-n][filter="url(#glow)"]').getAttribute("data-n");

/** 지금 고르지 않은 나라 중, 화면에서 bbox 가운데를 눌렀을 때 그 면이 맞는 가장 큰 나라의 [코드, x, y] */
const target = (page: Page) => page.getByRole("img", { name: MAP_NAME }).evaluate((svg) => {
  const sel = svg.querySelector('path[filter="url(#glow)"]')?.getAttribute("data-n");
  return [...svg.querySelectorAll<SVGPathElement>("path.cursor-pointer")]
    .filter((p) => p.dataset.n !== sel)
    .map((p) => {
      const r = p.getBoundingClientRect();
      return { p, n: p.dataset.n!, x: r.x + r.width / 2, y: r.y + r.height / 2, area: r.width * r.height };
    })
    .filter(({ p, x, y }) => document.elementFromPoint(x, y) === p)
    .sort((a, b) => b.area - a.area)
    .map(({ n, x, y }) => ({ n, x, y }))[0];
});

/** (x, y) 에서 누르고 dx 만큼 끈 뒤 놓는다 */
async function dragClick(page: Page, x: number, y: number, dx: number) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  if (dx) await page.mouse.move(x + dx, y, { steps: DRAG_STEPS });
  await page.mouse.up();
}

test("'지도 색 기준' 전환이 없다", async ({ page }) => {
  await open(page, DESKTOP_W);
  await expect(page.getByRole("radiogroup", { name: "지도 색 기준" })).toHaveCount(0);
});

test("종합 점수 기준점별 채움 = --map-score-*, 점수 없음 = --map-no-data(모의 응답)", async ({ page }) => {
  // 앞쪽 나라 여섯에 점수 0·50·75·100·150·없음을 넣는다(종합이 없으면 일별 7일을 쓰므로 둘 다 바꾼다)
  const picked: { numeric: string; score: number | null }[] = [];
  await page.route(COUNTRIES_API, async (route) => {
    const response = await route.fetch();
    const countries: Country[] = await response.json();
    const scores = [...SCORE_STOPS, null];
    countries.slice(0, scores.length).forEach((c, i) => {
      c.latest = { ...c.latest, blended: scores[i], weekly: scores[i] };
      picked[i] = { numeric: c.numeric, score: scores[i] };
    });
    await route.fulfill({ response, json: countries });
  });
  await open(page, DESKTOP_W);
  for (const { numeric, score } of picked) {
    const token = score === null ? "--map-no-data" : `--map-score-${score}`;
    const got = await page.locator(`path[data-n="${numeric}"]`).first().evaluate((el, v) => {
      const probe = document.body.appendChild(document.createElement("span"));
      probe.style.color = `var(${v})`;
      const want = getComputedStyle(probe).color;
      probe.remove();
      return { fill: getComputedStyle(el).fill, want };
    }, token);
    expect.soft(got.fill, `${numeric}(점수 ${score}) 채움 = ${token}`).toBe(got.want);
  }
});

test("표식: 전쟁·내전 나라 수만큼 점·고리, 다른 상태는 점 없음, 빗금 없음", async ({ page }) => {
  const countries: Country[] = await (await page.request.get(`${API_BASE_URL}/api/countries`)).json();
  const svg = await open(page, DESKTOP_W);
  // 지도에 도형이 있는 나라만 센다
  const onMap = await svg.evaluate((s) => [...new Set([...s.querySelectorAll("path[data-n]")].map((p) => p.getAttribute("data-n")))]);
  const marked = countries.filter((c) => c.status && PING_STATUSES.includes(c.status) && onMap.includes(c.numeric));
  expect(marked.length, "전쟁·내전 나라가 있어야 잴 수 있음").toBeGreaterThan(0);
  const marks = svg.locator("g[data-status]");
  await expect(marks).toHaveCount(marked.length);
  await expect(marks.locator("circle")).toHaveCount(marked.length * 2); // 점 + 퍼지는 고리
  for (const s of OTHER_STATUSES) await expect(svg.locator(`g[data-status="${s}"]`), `${s} 점`).toHaveCount(0);
  await expect(page.locator("#war-hatch, #civil-hatch"), "빗금 패턴").toHaveCount(0);
});

test("확대 버튼을 세 번 눌러도 점의 화면 지름이 같다", async ({ page }) => {
  const svg = await open(page, DESKTOP_W);
  const dot = svg.locator("g[data-status] circle:last-child").first();
  const before = (await dot.boundingBox())!.width;
  for (let i = 0; i < ZOOM_CLICKS; i++) await page.getByRole("button", { name: "확대", exact: true }).click();
  await expect(svg.locator(":scope > g").first()).not.toHaveAttribute("transform", /scale\(1\)$/);
  await expect.poll(async () => Math.abs((await dot.boundingBox())!.width - before), `점 지름(바꾸기 전 ${before}px)`)
    .toBeLessThanOrEqual(PX_TOLERANCE);
});

for (const width of [PHONE_W, ...LEGEND_OVERLAY_WIDTHS]) {
  test(`${width}px: 확대 버튼은 지도 오른쪽 위, 범례는 ${width < LEGEND_OVERLAY_WIDTHS[0] ? "지도 아래" : "지도 왼쪽 아래"}`, async ({ page }) => {
    const svg = await open(page, width);
    const map = (await svg.boundingBox())!;
    const midX = map.x + map.width / 2;
    const midY = map.y + map.height / 2;
    const min = width === PHONE_W ? PHONE_BUTTON_MIN : DESKTOP_BUTTON_MIN;
    for (const name of ZOOM_BUTTONS) {
      const b = (await page.getByRole("button", { name, exact: true }).boundingBox())!;
      expect.soft(b.x, `${name}: 왼쪽 끝이 지도 가운데 오른쪽`).toBeGreaterThanOrEqual(midX);
      expect.soft(b.x + b.width, `${name}: 지도 오른쪽 안`).toBeLessThanOrEqual(map.x + map.width + PX_TOLERANCE);
      expect.soft(b.y, `${name}: 지도 위 안`).toBeGreaterThanOrEqual(map.y - PX_TOLERANCE);
      expect.soft(b.y + b.height, `${name}: 아래 끝이 지도 가운데 위`).toBeLessThanOrEqual(midY);
      expect.soft(Math.min(b.width, b.height), `${name}: 크기`).toBeGreaterThanOrEqual(min);
    }
    const legend = await box(page, "[data-legend]");
    if (width < LEGEND_OVERLAY_WIDTHS[0]) {
      expect(legend.y, "범례 윗변이 지도 아랫변 아래").toBeGreaterThanOrEqual(map.y + map.height - PX_TOLERANCE);
    } else {
      expect.soft(legend.x, "범례 왼쪽 안").toBeGreaterThanOrEqual(map.x - PX_TOLERANCE);
      expect.soft(legend.right, "범례 오른쪽 끝이 지도 가운데 왼쪽").toBeLessThanOrEqual(midX);
      expect.soft(legend.y, "범례 윗변이 지도 가운데 아래").toBeGreaterThanOrEqual(midY);
      expect.soft(legend.bottom, "범례 아래 안").toBeLessThanOrEqual(map.y + map.height + PX_TOLERANCE);
    }
  });
}

test("누름 규칙: 0px 누름은 고르고 지도·스크롤은 그대로, 8px 끌기는 안 고르고 3px 는 고름", async ({ page }) => {
  const svg = await open(page, DESKTOP_W);
  const zoomed = svg.locator(":scope > g").first();
  const first = await target(page);
  expect(first, "눌러서 맞는 나라 면이 없음").toBeTruthy();
  const transform = await zoomed.getAttribute("transform");
  const scrollY = await page.evaluate(() => window.scrollY);
  await dragClick(page, first.x, first.y, 0);
  await expect.poll(() => selectedId(page), "누른 나라가 골라짐").toBe(first.n);
  expect(await zoomed.getAttribute("transform"), "지도 transform 그대로").toBe(transform);
  expect(await page.evaluate(() => window.scrollY), "scrollY 그대로").toBe(scrollY);

  const next = await target(page);
  await dragClick(page, next.x, next.y, DRAG_FAR_PX);
  await page.waitForTimeout(300); // 고르지 않는 것을 보므로 상태가 바뀔 틈을 준다
  expect(await selectedId(page), `${DRAG_FAR_PX}px 끌기는 누름 아님`).toBe(first.n);
  await dragClick(page, next.x, next.y, DRAG_NEAR_PX);
  await expect.poll(() => selectedId(page), `${DRAG_NEAR_PX}px 는 누름`).toBe(next.n);
});

test("고른 나라: 테두리가 더 두껍고 나라 도형 중 DOM 맨 뒤", async ({ page }) => {
  const svg = await open(page, DESKTOP_W);
  const t = await target(page);
  await page.mouse.click(t.x, t.y);
  await expect.poll(() => selectedId(page)).toBe(t.n);
  const r = await svg.evaluate((s) => {
    const shapes = [...s.querySelectorAll("path[data-n]")];
    const last = shapes.at(-1)!;
    const width = (e: Element) => parseFloat(getComputedStyle(e).strokeWidth);
    return { lastId: last.getAttribute("data-n"), last: width(last), others: Math.max(...shapes.slice(0, -1).map(width)) };
  });
  expect(r.lastId, "맨 뒤 나라 도형").toBe(t.n);
  expect(r.last, "고른 나라 테두리 두께").toBeGreaterThan(r.others);
});

for (const width of [PHONE_W, DESKTOP_W]) {
  test(`${width}px: 대만을 고르면 반지름 ${SEL_RING_R}px 고리, 한국은 없음`, async ({ page }) => {
    const svg = await open(page, width);
    const ring = svg.locator("circle[data-ring]");
    await expect(ring, "한국(첫 화면 기본 선택)은 고리 없음").toHaveCount(0);
    // 대만은 작아서 이름표 등에 가릴 수 있어 면에 직접 click 을 보낸다(누름 규칙은 위 테스트가 본다)
    await svg.locator(`path[data-n="${TAIWAN_NUMERIC}"]`).first().dispatchEvent("click");
    await expect(ring).toHaveCount(1);
    // 화면 반지름 = r × 화면 배율(getScreenCTM). bounding box 는 선 굵기 절반(0.9px)이 더해져 쓰지 않는다
    const r = await ring.evaluate((c: SVGCircleElement) => c.r.baseVal.value * c.getScreenCTM()!.a);
    expect(Math.abs(r - SEL_RING_R), `고리 반지름 ${r}px`).toBeLessThanOrEqual(PX_TOLERANCE);
  });
}
