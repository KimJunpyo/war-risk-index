import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import type { Advisory, Country } from "../src/entities/country/model/types";

// 이슈 #150(설계 4-1 A·5-3·8절) 홈 무대 실측: PC 는 지도 오른쪽 380px 요약 칸(최대 600px, 넘치면 칸 안 스크롤),
// 휴대폰 경계(860px) 미만은 화면 아래 고정 시트(접힘 170px·펼침 82vh, 무대가 화면에 보일 때만).
// 가로 넘침·콘솔 오류 4폭 검사는 layout.spec.ts, 시트 펼침 글자 대비는 contrast.spec.ts "아래 시트 펼침(360px)"
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 360, height: 800 };
const SIDE_WIDTHS = [1080, 1440]; // 요약이 지도 오른쪽 칸인 폭
const PHONE_MAX_PX = 860; // shared/config/layout.ts 와 같은 값(e2e 는 별칭 import 불가라 따로 둠)
const PANEL_W = 380;
const PANEL_MAX_H = 600;
const SHEET_PEEK = 170;
const SHEET_OPEN = Math.round(PHONE.height * 0.82); // 82vh
const WIDTH_TOLERANCE_PX = 1;
const TOP_TOLERANCE_PX = 2;
const PEEK_TOLERANCE_PX = 2;
const OPEN_TOLERANCE_PX = 4;
const DATA_TIMEOUT_MS = 30_000;
const SHEET_MOTION_S = 0.25; // 시트 펼침·숨김 전환
const REDUCED_MAX_S = 0.001;
const PICK_MS = 1000; // 지도에서 누른 뒤 요약 이름이 바뀌기까지
const SHIFT_WATCH_MS = 3000; // 나라를 누른 뒤 지도 위치를 지켜보는 시간(요약 데이터 불러오기 포함)
const MAP_NAME = "국가별 전쟁 가능성 지수 세계 지도";
const HOME_TITLE = "대한민국"; // 첫 화면 기본 대상
// 여행경보 6개 기관(모의 응답): 요약 내용이 600px 를 넘게
const AGENCIES = ["외교부", "미 국무부", "영국 FCDO", "캐나다", "호주", "뉴질랜드"];

const sheet = (page: Page) => page.locator("[data-sheet]");
const handle = (page: Page) => sheet(page).getByRole("button", { name: /^요약 (펼치기|접기)$/ });
const svg = (page: Page) => page.getByRole("img", { name: MAP_NAME });
const mapCell = (page: Page) => page.locator("section", { has: page.getByRole("heading", { name: "세계 지도", exact: true }) });
const name = (page: Page) => sheet(page).getByRole("heading", { level: 2 });

async function box(l: Locator) {
  const b = await l.boundingBox();
  expect(b, "요소가 화면에 없음").not.toBeNull();
  return { ...b!, bottom: b!.y + b!.height, right: b!.x + b!.width };
}

/** 등장 애니메이션(fade-up 등 유한 반복)이 끝날 때까지. 무한 반복(ping)은 제외 */
const settle = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations()
  .filter((a) => a.effect?.getTiming().iterations !== Infinity)
  .map((a) => a.finished.catch(() => null))));

async function open(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  await page.goto("/");
  await expect(name(page)).toHaveText(HOME_TITLE, { timeout: DATA_TIMEOUT_MS });
  await expect(page.getByText("불러오는 중")).toHaveCount(0, { timeout: DATA_TIMEOUT_MS });
  await settle(page);
}

/** 화면(뷰포트) 안에 바운딩 박스가 다 들어가는지 */
const inViewport = (page: Page, b: { x: number; y: number; right: number; bottom: number }) => {
  const v = page.viewportSize()!;
  return b.x >= 0 && b.y >= 0 && b.right <= v.width && b.bottom <= v.height;
};

/** 실제로 누를 수 있는 나라: 지금 고른 나라가 아니고, bbox 중심이 그 나라 면에 맞는 것 중 가장 큰 것. 마우스로 누른다 */
async function clickLand(page: Page) {
  const land = await svg(page).locator("path.cursor-pointer").evaluateAll((paths, sel) => paths
    .map((p) => {
      const r = p.getBoundingClientRect();
      return { p, n: p.getAttribute("data-n"), x: r.x + r.width / 2, y: r.y + r.height / 2, area: r.width * r.height };
    })
    .filter(({ p, n, x, y }) => n !== sel && document.elementFromPoint(x, y) === p)
    .sort((a, b) => b.area - a.area)
    .map(({ n, x, y }) => ({ n, x, y }))[0], await page.locator('path[filter="url(#glow)"]').getAttribute("data-n"));
  expect(land, "눌러서 맞는 나라 면이 없음").toBeTruthy();
  const before = await page.evaluate(() => window.scrollY);
  await page.mouse.click(land.x, land.y);
  await expect(page.locator('path[filter="url(#glow)"]'), "누른 나라가 골라짐").toHaveAttribute("data-n", land.n!);
  return before;
}

/** 시트 높이가 기대값(오차 안)이 될 때까지(펼침 전환 0.25초) */
const expectSheetHeight = (page: Page, h: number, tol: number) =>
  expect.poll(async () => Math.abs((await box(sheet(page))).height - h), `시트 높이 ${h}px`).toBeLessThanOrEqual(tol);

test.afterEach(async ({ page }) => { await page.unrouteAll({ behavior: "ignoreErrors" }); });

test("1440×900 첫 화면: 지도·점수·바늘·90일 선·주목 국가 첫 줄이 스크롤 0 에서 보임", async ({ page }) => {
  await open(page, DESKTOP);
  await expect(sheet(page).locator("svg[data-spark]")).toBeVisible({ timeout: DATA_TIMEOUT_MS });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const firstWatch = page.getByRole("heading", { level: 3, name: "주목 국가", exact: true }).locator("../..").locator("li").first();
  const parts: [string, Locator][] = [
    ["지도 svg", svg(page)],
    ["점수 숫자", sheet(page).locator("[data-score]")],
    ["바늘", sheet(page).locator("[data-needle]")],
    ["90일 선", sheet(page).locator("svg[data-spark]")],
    ["주목 국가 첫 줄", firstWatch],
  ];
  for (const [label, l] of parts) {
    const b = await box(l);
    expect.soft(inViewport(page, b), `${label} ${JSON.stringify(b)}`).toBe(true);
  }
});

for (const width of SIDE_WIDTHS) {
  test(`${width}px: 요약 칸 폭 380px, 지도 오른쪽·같은 윗변`, async ({ page }) => {
    await open(page, { width, height: DESKTOP.height });
    const [m, s] = await Promise.all([box(mapCell(page)), box(sheet(page))]);
    expect.soft(Math.abs(s.width - PANEL_W), `요약 칸 폭 ${s.width}`).toBeLessThanOrEqual(WIDTH_TOLERANCE_PX);
    expect.soft(s.x, "요약 칸이 지도 오른쪽").toBeGreaterThanOrEqual(m.right - WIDTH_TOLERANCE_PX);
    expect.soft(Math.abs(s.y - m.y), "지도·요약 윗변 차이").toBeLessThanOrEqual(TOP_TOLERANCE_PX);
    await expect(handle(page), "PC 에는 손잡이 없음").toBeHidden();
  });
}

for (const width of SIDE_WIDTHS) {
  test(`${width}px: 무대 높이 600px 고정, 나라를 골라 요약이 바뀌어도 지도가 움직이지 않음`, async ({ page }) => {
    await open(page, { width, height: DESKTOP.height });
    const map0 = await box(svg(page));
    expect((await box(mapCell(page))).height, "지도 칸 높이").toBeCloseTo(PANEL_MAX_H, 0);
    // 새 나라 데이터를 불러오는 동안 요약 칸이 잠깐 짧아져도 지도가 튀면 안 되므로, 누른 직후부터 매 프레임 잰다
    const watch = svg(page).evaluate((el, ms) => new Promise<number[]>((done) => {
      const ys: number[] = [];
      const end = performance.now() + ms;
      const tick = () => {
        ys.push(el.getBoundingClientRect().y);
        if (performance.now() < end) requestAnimationFrame(tick); else done(ys);
      };
      tick();
    }), SHIFT_WATCH_MS);
    await clickLand(page);
    const ys = await watch;
    const drift = Math.max(...ys.map((y) => Math.abs(y - map0.y)));
    expect(drift, `지도 윗변 최대 이동(처음 ${map0.y}, ${ys.length}프레임)`).toBeLessThanOrEqual(TOP_TOLERANCE_PX);
    await expect(page.getByText("불러오는 중")).toHaveCount(0, { timeout: DATA_TIMEOUT_MS });
    expect((await box(mapCell(page))).height, "고른 뒤 지도 칸 높이").toBeCloseTo(PANEL_MAX_H, 0);
  });
}

test("1440px: 요약이 600px 를 넘으면(여행경보 6개 기관) 칸 높이 600px 이하·칸 안 스크롤", async ({ page }) => {
  await page.route((url) => url.pathname === "/api/countries", async (route: Route) => {
    const res = await route.fetch();
    const list: Country[] = await res.json();
    const korea = list.find((c) => c.code === "KOR")!;
    korea.advisory = AGENCIES.map((a, i): Advisory => ({
      // source 는 목록 key 라 기관마다 다르게(타입 밖 값은 모의 응답에서만)
      source: (i === 0 ? "kr_mofa" : `agency-${i}`) as Advisory["source"], name: a, level: 2, max_level: 4, label: "주의", date: "2026-12-01", summary: null, url: null,
    }));
    await route.fulfill({ response: res, json: list });
  });
  await open(page, DESKTOP);
  await expect(sheet(page).locator("li").filter({ hasText: /\d+\/\d+단계/ })).toHaveCount(AGENCIES.length);
  const s = await box(sheet(page));
  expect.soft(s.height, "요약 칸 높이").toBeLessThanOrEqual(PANEL_MAX_H);
  // 칸 안 스크롤 요소: 시트 안에서 처음 나오는 overflow-y auto/scroll 요소
  const m = await sheet(page).evaluate((el) => {
    const v = [...el.querySelectorAll("*")].find((e) => /auto|scroll/.test(getComputedStyle(e).overflowY));
    return v ? { scrollHeight: v.scrollHeight, clientHeight: v.clientHeight } : null;
  });
  expect(m, "칸 안 스크롤 요소").not.toBeNull();
  expect(m!.scrollHeight, "내용이 칸보다 김").toBeGreaterThan(m!.clientHeight);
});

test("1440px: 지도에서 나라를 누르면 1초 안에 요약 이름이 바뀌고 스크롤 그대로", async ({ page }) => {
  await open(page, DESKTOP);
  const before = await clickLand(page);
  await expect(name(page)).not.toHaveText(HOME_TITLE, { timeout: PICK_MS });
  expect(await page.evaluate(() => window.scrollY), "scrollY").toBe(before);
});

test("요약 이름 줄에 aria-live=polite", async ({ page }) => {
  await open(page, DESKTOP);
  await expect(name(page).locator("xpath=..")).toHaveAttribute("aria-live", "polite");
});

test.describe("360×800 아래 시트", () => {
  test("스크롤 0: 시트 170px, 지도와 겹침 0, 이름·점수 숫자가 시트 안에 보임", async ({ page }) => {
    await open(page, PHONE);
    await expect(sheet(page)).toBeVisible();
    const [s, map, n, score] = await Promise.all([sheet(page), svg(page), name(page), sheet(page).locator("[data-score]")].map(box));
    expect.soft(Math.abs(s.height - SHEET_PEEK), `시트 높이 ${s.height}`).toBeLessThanOrEqual(PEEK_TOLERANCE_PX);
    expect.soft(Math.abs(s.bottom - PHONE.height), "시트가 화면 아래 끝").toBeLessThanOrEqual(TOP_TOLERANCE_PX);
    expect.soft(s.y, "시트 윗변이 지도 아랫변 아래").toBeGreaterThanOrEqual(map.bottom);
    for (const [label, b] of [["이름", n], ["점수 숫자", score]] as const) {
      expect.soft(b.y >= s.y && b.bottom <= s.bottom, `${label}이 시트 안(${b.y}~${b.bottom}, 시트 ${s.y}~${s.bottom})`).toBe(true);
    }
  });

  test("손잡이: 펼치면 82vh·aria-expanded true, 다시 누르면 170px", async ({ page }) => {
    await open(page, PHONE);
    const grab = handle(page);
    await expect(grab).toHaveAccessibleName("요약 펼치기");
    await expect(grab).toHaveAttribute("aria-expanded", "false");
    await grab.click();
    await expect(grab).toHaveAttribute("aria-expanded", "true");
    await expect(grab).toHaveAccessibleName("요약 접기");
    await expectSheetHeight(page, SHEET_OPEN, OPEN_TOLERANCE_PX);
    await grab.click();
    await expect(grab).toHaveAttribute("aria-expanded", "false");
    await expectSheetHeight(page, SHEET_PEEK, PEEK_TOLERANCE_PX);
  });

  test("지도에서 나라를 누르면 시트 이름이 바뀌고 스크롤 그대로", async ({ page }) => {
    await open(page, PHONE);
    const before = await clickLand(page);
    await expect(name(page)).not.toHaveText(HOME_TITLE, { timeout: PICK_MS });
    expect(await page.evaluate(() => window.scrollY), "scrollY").toBe(before);
  });

  test("무대가 화면 밖이면 시트가 내려가고, 돌아오면 올라옴", async ({ page }) => {
    await open(page, PHONE);
    const stageBottom = (await box(svg(page))).bottom + (await page.evaluate(() => window.scrollY));
    await page.evaluate((y) => window.scrollTo(0, y), stageBottom + PHONE.height);
    await expect.poll(async () => (await box(sheet(page))).y, "시트 윗변이 화면 아래").toBeGreaterThanOrEqual(PHONE.height);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(async () => (await box(sheet(page))).bottom, "시트가 다시 화면 아래 끝")
      .toBeLessThanOrEqual(PHONE.height + TOP_TOLERANCE_PX);
    await expect(sheet(page)).toBeInViewport();
  });

  test("맨 아래: 푸터 마지막 링크가 시트에 가려지지 않음", async ({ page }) => {
    await open(page, PHONE);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const link = page.locator("footer a").last();
    await expect(link).toBeInViewport();
    await expect.poll(async () => {
      const [s, l] = await Promise.all([box(sheet(page)), box(link)]);
      return s.y >= PHONE.height || l.bottom <= s.y; // 시트가 화면 밖이거나, 링크가 시트 위
    }, "푸터 마지막 링크와 시트 겹침 0").toBe(true);
  });

  test("시트 전환 0.25초, 동작 줄이기면 꺼짐", async ({ page }) => {
    const duration = () => sheet(page).evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration));
    await open(page, PHONE);
    expect(await duration(), "전환 시간(초)").toBe(SHEET_MOTION_S);
    await page.emulateMedia({ reducedMotion: "reduce" });
    // globals.css 동작 줄이기 규칙: 전환 0.01ms
    expect(await duration(), "동작 줄이기 전환 시간(초)").toBeLessThan(REDUCED_MAX_S);
  });
});

test("860px 경계: 859px 시트, 860px 옆 칸", async ({ page }) => {
  await open(page, { width: PHONE_MAX_PX - 1, height: DESKTOP.height });
  expect(await sheet(page).evaluate((el) => getComputedStyle(el).position), "859px").toBe("fixed");
  await expect(handle(page)).toBeVisible();
  await page.setViewportSize({ width: PHONE_MAX_PX, height: DESKTOP.height });
  expect(await sheet(page).evaluate((el) => getComputedStyle(el).position), "860px").not.toBe("fixed");
  await expect(handle(page)).toBeHidden();
  const s = await box(sheet(page));
  expect(Math.abs(s.width - PANEL_W), `860px 요약 칸 폭 ${s.width}`).toBeLessThanOrEqual(WIDTH_TOLERANCE_PX);
});
