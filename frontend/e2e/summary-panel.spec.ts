import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import world from "world-atlas/countries-50m.json";
import type { CatalystData, CatalystEvent } from "../src/entities/catalyst/model/types";
import type { Country } from "../src/entities/country/model/types";

// 이슈 #147(설계 5-3·6절) 선택 대상 요약 패널 실측. 점수·뜻·바늘·지난주·실시간·나라 페이지는 /api/countries 를,
// 사건 3줄은 /api/.../catalysts 를 모의 응답으로 바꿔 값을 고정한다. 계산 단위 테스트는 src/widgets/summary-panel/model/summary.test.ts.
// 레이아웃(이름·꼬리표 줄, 여행경보 기관 줄)은 body-sections.spec.ts, 글자 대비는 contrast.spec.ts
const HEIGHT = 900;
const DESKTOP = 1440;
const PHONE = 360;
const LARGE_WIDTHS = [1080, 1440]; // 점수 숫자 56px 인 폭
const SCORE_PX = "56px";
const DATA_TIMEOUT_MS = 30_000;
const NEEDLE_TOLERANCE_PX = 2;
const SCROLL_MS = 1000; // [○○ 자세히]를 누른 뒤 "자세히" 윗변이 화면 안에 들어오기까지
const SETTLE_MS = 300; // 스크롤이 일어나지 않았는지 보려고 기다리는 시간
const GRAPHIC_MIN = 3; // 바늘·선·주황 칸 / 패널 면(WCAG 1.4.11)
const MAP_NAME = "국가별 전쟁 가능성 지수 세계 지도";
const HOME = { code: "KOR", title: "대한민국" }; // 첫 화면 기본 대상
const JAPAN = { numeric: "392", title: "일본" }; // 여행경보 기관이 여럿인 나라
const PAIR = "러시아 · 우크라이나";
const DETAIL = "#detail"; // "자세히" 영역(위협·경고 사건 | 뉴스, #152)
const EVENTS_TITLE = "최근 14일 많이 보도된 위협·경고 사건";
const MEANING = /^(평소 수준|평소보다 많음|평소보다 크게 많음|점수 없음)$/;
const SHAPE_IDS = (world.objects.countries.geometries as { id?: string }[]).map((g) => g.id);

const title = (page: Page, name: string) => page.locator("main").getByRole("heading", { level: 2, name, exact: true });
/** 요약 패널: 대상 이름(h2)에서 가장 가까운 section */
const panelOf = (page: Page, name: string) => title(page, name).locator("xpath=ancestor::section[1]");

/** 나라 목록 응답에서 한국을 고친다(헤더·CORS 는 원래 응답 그대로) */
async function patchKorea(page: Page, patch: (c: Country) => void) {
  await page.route((url) => url.pathname === "/api/countries", async (route: Route) => {
    const res = await route.fetch();
    const list: Country[] = await res.json();
    patch(list.find((c) => c.code === HOME.code)!);
    await route.fulfill({ response: res, json: list });
  });
}

// 테스트가 끝날 때 아직 걸린 route.fetch 가 "Test ended" 로 실패하지 않게 route 를 풀어 둔다
test.afterEach(async ({ page }) => { await page.unrouteAll({ behavior: "ignoreErrors" }); });

async function open(page: Page, width = DESKTOP) {
  await page.setViewportSize({ width, height: HEIGHT });
  await page.goto("/");
  await expect(title(page, HOME.title)).toBeVisible({ timeout: DATA_TIMEOUT_MS });
  return panelOf(page, HOME.title);
}

/** 계산된 색 "rgb(r, g, b)" → 상대 휘도 */
function luminance(color: string) {
  const [r, g, b] = color.match(/[\d.]+/g)!.slice(0, 3).map((v) => {
    const c = Number(v) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const css = (l: Locator, prop: string) => l.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);

test("한국 기본: 이름·기준일·점수·뜻·눈금·90일 선·여행경보·자세히 버튼", async ({ page }) => {
  const p = await open(page);
  await expect(p.getByText(/^\d{1,2}월 \d{1,2}일 기준/)).toBeVisible();
  await expect(p.locator("[data-score]")).toHaveText(/^\d+$/, { timeout: DATA_TIMEOUT_MS });
  await expect(p.getByText(MEANING)).toBeVisible();
  await expect(p.getByRole("img", { name: /^0~150 눈금/ })).toBeVisible();
  for (const t of ["0", "50 평소", "100", "150"]) await expect(p.locator("[data-gauge] + div").getByText(t, { exact: true })).toBeVisible();
  await expect(p.locator("svg[data-spark]"), "90일 선").toBeVisible({ timeout: DATA_TIMEOUT_MS });
  await expect(p.locator("svg[data-spark]")).toHaveAttribute("aria-hidden", "true");
  await expect(p.getByText("최근 90일. 점선은 50(평소)과 100", { exact: true })).toBeVisible();
  await expect(p.getByText("여행경보", { exact: true })).toBeVisible();
  await expect(p.getByRole("button", { name: `${HOME.title} 자세히`, exact: true })).toBeVisible();
});

test("점수 숫자: 1080px 이상 56px", async ({ page }) => {
  for (const width of LARGE_WIDTHS) {
    const p = await open(page, width);
    expect(await css(p.locator("[data-score]"), "font-size"), `${width}px`).toBe(SCORE_PX);
  }
});

test("뜻: 49.9 평소 수준, 50 많음, 100 크게 많음, 없음", async ({ page }) => {
  let blended: number | null = null;
  // 점수 숫자는 종합이 없으면 일별 7일로 대신하므로 "점수 없음"은 둘 다 비운다
  await patchKorea(page, (c) => {
    c.latest.blended = blended;
    if (blended === null) c.latest.weekly = null;
  });
  for (const [v, label] of [[49.9, "평소 수준"], [50, "평소보다 많음"], [100, "평소보다 크게 많음"], [null, "점수 없음"]] as const) {
    blended = v;
    const p = await open(page);
    await expect(p.getByText(MEANING), `${v}`).toHaveText(label);
  }
});

test("바늘: 75는 50%, 200은 100%, −10은 0% 자리(오차 2px)", async ({ page }) => {
  let blended = 0;
  await patchKorea(page, (c) => { c.latest.blended = blended; });
  for (const [v, pct] of [[75, 0.5], [200, 1], [-10, 0]] as const) {
    blended = v;
    const p = await open(page);
    const [g, n] = await Promise.all([p.locator("[data-gauge]").boundingBox(), p.locator("[data-needle]").boundingBox()]);
    const center = n!.x + n!.width / 2;
    expect(Math.abs(center - (g!.x + g!.width * pct)), `${v}점 바늘 중심`).toBeLessThanOrEqual(NEEDLE_TOLERANCE_PX);
  }
});

test("지난주보다: week_ago 가 있으면 ±N.N, null 이면 없음", async ({ page }) => {
  let prev: number | null = null;
  await patchKorea(page, (c) => {
    c.latest.blended = 60;
    c.week_ago = prev === null ? null : { date: c.latest.date, blended: prev };
  });
  for (const [v, text] of [[56.96, "지난주보다 +3.0"], [70, "지난주보다 −10.0"]] as const) {
    prev = v;
    const p = await open(page);
    await expect(p).toContainText(text);
  }
  prev = null;
  const p = await open(page);
  await expect(p.getByText(MEANING)).toBeVisible();
  await expect(p).not.toContainText("지난주보다");
});

test("실시간 24시간: live 가 있으면 점수 아래 한 줄에 값·구성, null 이면 실시간 부분 없음", async ({ page }) => {
  let live: Country["live"] = { score: 77, as_of: "20261201000000" };
  await patchKorea(page, (c) => { c.live = live; });
  let p = await open(page);
  const line = p.locator("p", { hasText: "종합 점수 구성" });
  await expect(line).toContainText("실시간 24시간 77");
  await expect(line).toContainText("결합 비율", { timeout: DATA_TIMEOUT_MS });
  const [score, row] = await Promise.all([p.locator("[data-score]").boundingBox(), line.boundingBox()]);
  expect(row!.y, "점수 아래").toBeGreaterThanOrEqual(score!.y + score!.height);

  live = null;
  p = await open(page);
  await expect(p.locator("p", { hasText: "종합 점수 구성" })).toBeVisible();
  await expect(p).not.toContainText("실시간 24시간");
});

test("여행경보: 일본은 외교부 첫 줄, 쌍은 칸 없음", async ({ page }) => {
  await open(page);
  const land = page.getByRole("img", { name: MAP_NAME }).locator(":scope > g > g").nth(SHAPE_IDS.indexOf(JAPAN.numeric));
  await land.locator("path").first().dispatchEvent("click");
  const jp = panelOf(page, JAPAN.title);
  const rows = jp.locator("li").filter({ hasText: /\d+\/\d+단계/ });
  await expect(rows.first()).toContainText("외교부", { timeout: DATA_TIMEOUT_MS });
  expect(await rows.count(), "다른 기관 줄").toBeGreaterThan(1);

  // #151: 국가 쌍 탭 줄 대신 지도 위 [분쟁 쌍] 전환 → 지도 아래 분쟁 쌍 목록에서 고른다
  await page.getByRole("group", { name: "지도에서 볼 것" }).getByRole("button", { name: "분쟁 쌍", exact: true }).click();
  await page.getByRole("heading", { level: 3, name: "분쟁 쌍", exact: true }).locator("../..").locator("li button", { hasText: PAIR }).click();
  const pair = panelOf(page, PAIR);
  await expect(pair.getByRole("button", { name: `${PAIR} 자세히`, exact: true })).toBeVisible({ timeout: DATA_TIMEOUT_MS });
  await expect(pair.getByText("여행경보", { exact: true })).toHaveCount(0);
  await expect(pair.getByRole("button", { name: "단계 설명", exact: true })).toHaveCount(0);
});

test("사건 3줄: 최근 14일 중 언급 많은 3개, 대표 기사 링크 0개", async ({ page }) => {
  const LAST = "2026-12-03";
  const ev = (date: string, mentions: number): CatalystEvent => ({
    date, src: "KOR", dst: "PRK", src_name: "한국", dst_name: "북한", src_iso2: "KR", dst_iso2: "KP",
    type: "무력 시위", mentions, events: 1, url: `https://example.com/news/army-moves-troops-${mentions}`,
  });
  // 11-19 는 14일(11-20~12-03) 밖이라 언급이 가장 많아도 빠진다
  const data: CatalystData = {
    events: [ev("2026-11-19", 99), ev("2026-11-20", 12), ev(LAST, 5), ev("2026-11-25", 40), ev("2026-12-01", 30), ev("2026-11-28", 1)],
    daily: [{ date: LAST, mentions: 100 }],
  };
  await page.route((url) => url.pathname.endsWith("/catalysts"), (route) =>
    route.fulfill({ json: data, headers: { "access-control-allow-origin": "*" } }));
  const p = await open(page);
  const rows = p.getByRole("heading", { name: EVENTS_TITLE, exact: true }).locator("xpath=following-sibling::ul[1]/li");
  await expect(rows).toHaveCount(3, { timeout: DATA_TIMEOUT_MS });
  const texts = await rows.allInnerTexts();
  [40, 30, 12].forEach((m, i) => expect.soft(texts[i]).toContain(`보도 언급 ${m}회`));
  await expect(p.locator('a[aria-label^="대표 기사 열기"]')).toHaveCount(0);
  await expect(p.locator('a[href^="https://example.com/"]')).toHaveCount(0);
});

test("[나라 페이지]: low_mentions false 만 /countries/<코드>, true·쌍은 없음, 제목은 링크 아님", async ({ page }) => {
  let low: boolean | null = false;
  await patchKorea(page, (c) => { c.low_mentions = low; });
  let p = await open(page);
  await expect(p.getByRole("link", { name: "나라 페이지", exact: true })).toHaveAttribute("href", `/countries/${HOME.code}`);
  await expect(title(page, HOME.title).locator("xpath=ancestor::a")).toHaveCount(0);

  // #151: 국가 쌍 탭 줄 대신 지도 위 [분쟁 쌍] 전환 → 지도 아래 분쟁 쌍 목록에서 고른다
  await page.getByRole("group", { name: "지도에서 볼 것" }).getByRole("button", { name: "분쟁 쌍", exact: true }).click();
  await page.getByRole("heading", { level: 3, name: "분쟁 쌍", exact: true }).locator("../..").locator("li button", { hasText: PAIR }).click();
  await expect(title(page, PAIR)).toBeVisible({ timeout: DATA_TIMEOUT_MS });
  await expect(panelOf(page, PAIR).getByRole("link", { name: "나라 페이지", exact: true })).toHaveCount(0);
  await expect(title(page, PAIR).locator("xpath=ancestor::a")).toHaveCount(0);

  low = true;
  p = await open(page);
  await expect(p.getByRole("button", { name: `${HOME.title} 자세히`, exact: true })).toBeVisible();
  await expect(p.getByRole("link", { name: "나라 페이지", exact: true })).toHaveCount(0);
});

/** "자세히" 윗변이 화면 안(0 ≤ top < 화면 높이). WebKit 은 스크롤 뒤 top 이 -0.2px 처럼 소수로 남아 1px 오차를 둔다 */
const SUBPIXEL_PX = 1;
const detailTopInView = (page: Page) => page.locator(DETAIL).evaluate((el, tol) => {
  const top = el.getBoundingClientRect().top;
  return top >= -tol && top < window.innerHeight;
}, SUBPIXEL_PX);

for (const width of [PHONE, DESKTOP]) {
  test(`${width}px [○○ 자세히]: 1초 안에 "자세히"로 이동, 다른 요소는 스크롤 없음`, async ({ page }) => {
    const p = await open(page, width);
    const more = p.getByRole("button", { name: `${HOME.title} 자세히`, exact: true });
    // 다른 요소: 이름·눈금·뜻을 눌러도 스크롤하지 않는다
    for (const l of [title(page, HOME.title), p.locator("[data-gauge]"), p.getByText(MEANING)]) {
      await l.scrollIntoViewIfNeeded();
      // scrollY 대신 누른 요소의 화면 위치를 본다. 위쪽 데이터가 늦게 늘면 Firefox 스크롤 고정이 scrollY 를 바꾸지만 화면은 그대로다
      const before = (await l.boundingBox())!.y;
      await l.click();
      await page.waitForTimeout(SETTLE_MS);
      expect(Math.abs((await l.boundingBox())!.y - before), "다른 요소를 눌러도 화면 위치 그대로").toBeLessThanOrEqual(SUBPIXEL_PX);
    }
    await more.scrollIntoViewIfNeeded();
    // 버튼이 보이는 자리에서 "자세히" 윗변이 이미 화면 안일 수 있어, 눌러서 실제로 스크롤했는지(scrollY 증가)도 본다
    const before = await page.evaluate(() => window.scrollY);
    await more.click();
    await expect.poll(async () => (await detailTopInView(page)) && (await page.evaluate(() => window.scrollY)) > before,
      { timeout: SCROLL_MS }).toBe(true);
  });
}

test("동작 줄이기: [○○ 자세히]가 바로 이동", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const p = await open(page);
  await p.getByRole("button", { name: `${HOME.title} 자세히`, exact: true }).click();
  expect(await detailTopInView(page)).toBe(true);
});

for (const theme of ["light", "dark"] as const) {
  test(`${theme}: 바늘·90일 선·점선·주황 칸 / 패널 면 3:1 이상`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    const p = await open(page);
    await expect(p.locator("svg[data-spark]")).toBeVisible({ timeout: DATA_TIMEOUT_MS });
    const surface = await css(p, "background-color");
    // 0~50·50~100 칸은 지도 색 띠처럼 일부러 옅은 칸이라 재지 않는다(위치는 바늘과 눈금 글자로 읽음)
    const parts: [string, string][] = [
      ["바늘", await css(p.locator("[data-needle]"), "background-color")],
      ["100~150 칸", await css(p.locator("[data-gauge] > span").nth(2), "background-color")],
      ["90일 선", await css(p.locator("svg[data-spark] path"), "stroke")],
      ["50 점선", await css(p.locator("svg[data-spark] line").nth(0), "stroke")],
      ["100 점선", await css(p.locator("svg[data-spark] line").nth(1), "stroke")],
    ];
    for (const [name, color] of parts) {
      expect.soft(ratio(color, surface), `${name} ${color} / ${surface}`).toBeGreaterThanOrEqual(GRAPHIC_MIN);
    }
  });
}
