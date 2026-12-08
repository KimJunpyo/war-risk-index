import { expect, test, type Page, type Route } from "@playwright/test";
import type { Country } from "../src/entities/country/model/types";
import { API_BASE_URL, SITE_URL } from "../src/shared/config/env";
import { CALL_CENTER, type EmbassyBundle } from "../src/widgets/embassy-contacts/model/embassy";

// 이슈 #83(3-2) 나라 상세(/countries/[code]) 서버 렌더 실측. 기준 화면 폭(360·768·1080·1440)
// 기대값은 백엔드 응답(/api/countries·/api/embassies)에서 읽는다. 대상·영역 판정 단위 테스트는 country-page.test.ts,
// 소스 쪽 계약(서버 컴포넌트·현재 시각 없음·토큰 색만·캐시 수명)은 tests/test_m15_country_page.py,
// 명도 대비는 contrast.spec.ts 의 "나라 상세 기본(우크라이나)" 상태
//
// 화면 선택자 계약 (구현은 이 계약을 따른다)
// - 경로 /countries/<코드>(대문자 그대로). low_mentions 가 false 인 나라만 200, 그 밖(true·null·없는 코드·소문자)은 404
// - <title> 에 "<한국어 이름> 전쟁 가능성 지수", canonical 은 SITE_URL + /countries/<코드>, og:url 경로도 같다
// - 자바스크립트 실행 전 HTML(<script> 밖 body)에 h1 "<한국어 이름> 전쟁 가능성 지수", 기준일(latest.date),
//   종합 점수(latest.blended 반올림 정수), 여행경보 기관 이름(advisory[].name)
// - 여행경보 영역 section#advisory: 여행경보가 있을 때만
// - 재외공관 영역 section#embassies: 대한민국(KOR)에는 없다. 영사콜센터 해외 번호는 항상, 공관 li 는 그 나라 공관 수만큼(0곳이면 li 없음)
// - 4폭 모두 가로 넘침 0, 콘솔 오류(하이드레이션 포함) 0(브라우저 영역이 그려진 뒤)
//
// 이슈 #84(3-3) 브라우저 영역과 홈 연결
// - 브라우저 영역(Q9): "지수 추이" 패널(차트 SVG, 기간 버튼), "국방 뉴스" 패널(1건 이상일 때만, 0건·오류면 DOM 없음),
//   머리말 점수 줄의 "실시간 24시간" 숫자(나라 목록 응답의 live 가 있을 때만)
// - 브라우저가 API 로 보내 끝난 요청은 4건 이하: 추이(/index)·뉴스 24시간·뉴스 7일·나라 목록(/api/countries).
//   개발 서버는 React Strict Mode 가 effect 를 두 번 돌려 첫 요청이 취소(requestfailed)되므로 끝난 요청(requestfinished)만 센다
// - 홈 요약 패널의 [나라 페이지] 링크는 low_mentions === false 인 나라일 때만 있고 /countries/<코드>로 간다. 국가 쌍·true 인 나라는 DOM 에 없다.
//   요약 제목(h2)은 링크로 감싸지 않는다(#147, 설계 6절: 제목 링크 → [나라 페이지] 버튼)
// - "← 전체 지도"를 누르면 / 로 간다
const WIDTHS = [360, 768, 1080, 1440];
const HEIGHT = 900;
const PATH = "/countries";
const UKR = { code: "UKR", name: "우크라이나" };
const NO_ADVISORY = "VAT"; // 로컬 데이터에서 여행경보가 없는 대상 나라(plan.md Q7). 공관도 0곳
const NO_EMBASSY = "ARM"; // 여행경보는 있고 공관이 0곳인 대상 나라
const HOME = "KOR";
const LOW = "BEN"; // low_mentions true
const UNKNOWN = "XXX";
const SCRIPT = /<script\b[^>]*>[\s\S]*?<\/script>/gi;
const NOT_FOUND = 404;
const DATA_TIMEOUT_MS = 30_000; // 브라우저 영역 데이터가 들어와 그려지기를 기다리는 시간
const CHART_NAME = "전쟁 가능성 지수 추이";
const HISTORY = "지수 추이";
const NEWS = "국방 뉴스";
const LIVE = "실시간 24시간";
const MAX_API_REQUESTS = 4; // plan.md 8절: 상세 1회 볼 때 Worker 요청 4건 이하
const LIVE_SCORE = 77; // live 를 넣은 응답의 실시간 점수(화면 숫자 확인용)
const PAIR_TAB = "러시아 · 우크라이나"; // 홈에서 고를 국가 쌍
const HOME_TITLE = "대한민국"; // 홈 첫 화면 기본 대상(KOR)
// 뉴스 0건이 아닌 응답: 우크라이나 키워드가 제목에 있는 기사 하나
const NEWS_ITEM = { title: "우크라이나 동부 전선 소식 - 테스트 언론", url: "https://example.com/news-1", source: "테스트 언론", published_at: null };

/** API 주소로 가는 요청. 개발 서버의 환경 변수가 테스트와 달라도 잡히게 경로(/api/)로도 본다(emergency.spec.ts 와 같음) */
const isApi = (url: string) => url.startsWith(API_BASE_URL) || new URL(url).pathname.startsWith("/api/");
const linkOf = (markup: string, rel: string) =>
  markup.match(new RegExp(`<link\\b[^>]*\\brel="${rel}"[^>]*>`))?.[0].match(/\bhref="([^"]*)"/)?.[1];
const metaOf = (markup: string, key: string) =>
  markup.match(new RegExp(`<meta\\b[^>]*\\b(?:property|name)="${key}"[^>]*>`))?.[0].match(/\bcontent="([^"]*)"/)?.[1];
/** HTML 에서 <script> 를 뺀 body 글자(태그 제거, 엔티티 일부 풀기) */
const bodyText = (markup: string) =>
  (markup.match(/<body\b[\s\S]*<\/body>/)?.[0] ?? "").replace(SCRIPT, "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#x27;/g, "'");

async function countries(): Promise<Country[]> {
  return (await fetch(`${API_BASE_URL}/api/countries`)).json();
}

/** 패널: 제목(heading)에서 가장 가까운 section(body-sections.spec.ts 와 같음) */
const panel = (page: Page, title: string) =>
  page.getByRole("heading", { name: title, exact: true }).locator("xpath=ancestor::section[1]");
const chartOf = (page: Page) => panel(page, HISTORY).getByRole("img", { name: CHART_NAME, exact: true });
const isPath = (path: string) => (url: URL) => url.pathname === path;
const isNews = (url: URL) => url.pathname === `/api/countries/${UKR.code}/news`;

/** 나라 목록 응답을 받아 고친 뒤 돌려준다(헤더·CORS 는 원래 응답 그대로) */
async function patchCountries(route: Route, patch: (list: Country[]) => void) {
  const res = await route.fetch();
  const list: Country[] = await res.json();
  patch(list);
  await route.fulfill({ response: res, json: list });
}

/** 뉴스 응답을 원하는 목록으로 바꾼다. 브라우저는 다른 출처(API)로 보내므로 CORS 헤더를 붙인다 */
const fulfillNews = (items: unknown[]) => (route: Route) =>
  route.fulfill({ json: items, headers: { "access-control-allow-origin": "*" } });

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" || (m.type() === "warning" && /hydrat/i.test(m.text()))) errors.push(`${m.type()}: ${m.text()}`);
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

test("자바스크립트 실행 전 HTML 에 이름·기준일·종합 점수·여행경보 기관, title·canonical", async ({ request }) => {
  const ukr = (await countries()).find((c) => c.code === UKR.code)!;
  expect(ukr.low_mentions, "UKR 은 대상 나라").toBe(false);
  const res = await request.get(`${PATH}/${UKR.code}`);
  expect(res.status()).toBe(200);
  const markup = await res.text();
  const text = bodyText(markup);
  expect(text).toContain(`${UKR.name} 전쟁 가능성 지수`);
  expect(text).toContain(ukr.latest.date);
  expect(text).toMatch(/\d{4}-\d{2}-\d{2}/);
  expect(text).toContain(String(Math.round(ukr.latest.blended!)));
  expect(ukr.advisory.length).toBeGreaterThan(0);
  for (const a of ukr.advisory) expect(text).toContain(a.name);
  expect(markup.match(/<title>([^<]*)<\/title>/)?.[1]).toContain(`${UKR.name} 전쟁 가능성 지수`);
  expect(linkOf(markup, "canonical")).toBe(`${SITE_URL}${PATH}/${UKR.code}`);
  expect(new URL(metaOf(markup, "og:url")!).pathname).toBe(`${PATH}/${UKR.code}`);
});

test("대상 밖·없는 코드·소문자는 404", async ({ request }) => {
  const low = (await countries()).find((c) => c.code === LOW);
  expect(low?.low_mentions, `${LOW} 는 언급 기준 미만`).toBe(true);
  for (const code of [LOW, UNKNOWN, UKR.code.toLowerCase()]) {
    expect.soft((await request.get(`${PATH}/${code}`)).status(), code).toBe(NOT_FOUND);
  }
});

test("데이터가 없는 영역은 숨김: 여행경보 없음·공관 0곳·대한민국", async ({ page }) => {
  const list = await countries();
  const bundle: EmbassyBundle = await (await fetch(`${API_BASE_URL}/api/embassies`)).json();
  const embassyCount = (code: string) => {
    const iso2 = list.find((c) => c.code === code)!.iso2;
    return bundle.countries.find((c) => c.iso2 === iso2)?.embassies.length ?? 0;
  };
  for (const code of [NO_ADVISORY, NO_EMBASSY, HOME]) expect(list.find((c) => c.code === code)?.low_mentions, code).toBe(false);
  expect(list.find((c) => c.code === NO_ADVISORY)!.advisory).toHaveLength(0);
  expect(list.find((c) => c.code === NO_EMBASSY)!.advisory.length).toBeGreaterThan(0);
  expect(embassyCount(NO_ADVISORY)).toBe(0);
  expect(embassyCount(NO_EMBASSY)).toBe(0);

  await page.goto(`${PATH}/${NO_ADVISORY}`);
  await expect(page.locator("main h1")).toBeVisible();
  await expect(page.locator("section#advisory")).toHaveCount(0);
  await expect(page.locator("section#embassies")).toContainText(CALL_CENTER.tel_overseas);
  await expect(page.locator("section#embassies li")).toHaveCount(0);

  await page.goto(`${PATH}/${NO_EMBASSY}`);
  await expect(page.locator("section#advisory")).toHaveCount(1);
  await expect(page.locator("section#embassies")).toContainText(CALL_CENTER.tel_overseas);
  await expect(page.locator("section#embassies li")).toHaveCount(0);

  await page.goto(`${PATH}/${HOME}`);
  await expect(page.locator("main h1")).toBeVisible();
  await expect(page.locator("section#embassies")).toHaveCount(0);

  if (bundle.available) {
    await page.goto(`${PATH}/${UKR.code}`);
    await expect(page.locator("section#embassies li")).toHaveCount(embassyCount(UKR.code));
  }
});

for (const width of WIDTHS) {
  test(`폭 ${width}: 브라우저 영역이 그려진 뒤 가로 넘침·콘솔 오류 0`, async ({ page }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width, height: HEIGHT });
    await page.goto(`${PATH}/${UKR.code}`);
    await expect(page.locator("main h1")).toHaveText(`${UKR.name} 전쟁 가능성 지수`);
    await expect(chartOf(page)).toBeVisible({ timeout: DATA_TIMEOUT_MS });
    await page.waitForLoadState("networkidle");
    const m = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: window.innerWidth }));
    expect.soft(m.scroll, "가로 넘침").toBeLessThanOrEqual(m.inner);
    expect.soft(errors, "콘솔 오류").toEqual([]);
  });
}

test("지수 추이 패널·차트 SVG, 기간 버튼(1년)을 누르면 차트가 바뀐다", async ({ page }) => {
  await page.goto(`${PATH}/${UKR.code}`);
  const chart = chartOf(page);
  await expect(chart).toBeVisible({ timeout: DATA_TIMEOUT_MS });
  const before = await chart.innerHTML();
  const year = panel(page, HISTORY).getByRole("radio", { name: "1년", exact: true });
  await year.click();
  await expect(year).toBeChecked();
  await expect.poll(() => chart.innerHTML(), { message: "1년으로 바꾼 차트" }).not.toBe(before);
});

test("뉴스: 1건 이상이면 패널, 0건이거나 오류면 DOM 에 없다", async ({ page }) => {
  const newsHeading = page.getByRole("heading", { name: NEWS, exact: true });
  await page.route(isNews, fulfillNews([NEWS_ITEM]));
  await page.goto(`${PATH}/${UKR.code}`);
  await expect(panel(page, NEWS).getByRole("listitem")).toHaveCount(1, { timeout: DATA_TIMEOUT_MS });
  await expect(panel(page, NEWS)).toContainText("우크라이나 동부 전선 소식");

  await page.unroute(isNews);
  await page.route(isNews, fulfillNews([]));
  await page.reload();
  await expect(chartOf(page), "브라우저 영역이 그려진 뒤").toBeVisible({ timeout: DATA_TIMEOUT_MS });
  await page.waitForLoadState("networkidle");
  await expect(newsHeading, "0건").toHaveCount(0);

  await page.unroute(isNews);
  await page.route(isNews, (route) => route.abort("failed"));
  await page.reload();
  await expect(chartOf(page)).toBeVisible({ timeout: DATA_TIMEOUT_MS });
  await page.waitForLoadState("networkidle");
  await expect(newsHeading, "오류").toHaveCount(0);
});

test("실시간 24시간: live 가 있으면 숫자, null 이면 그 줄이 없다", async ({ page }) => {
  const header = page.locator("main header").first();
  await page.route(isPath("/api/countries"), (route) => patchCountries(route, (list) => {
    list.find((c) => c.code === UKR.code)!.live = { score: LIVE_SCORE, as_of: "20261127000000" };
  }));
  await page.goto(`${PATH}/${UKR.code}`);
  await expect(header.getByText(LIVE, { exact: true })).toBeVisible({ timeout: DATA_TIMEOUT_MS });
  await expect(header.getByText(String(LIVE_SCORE), { exact: true })).toBeVisible();

  await page.unroute(isPath("/api/countries"));
  await page.route(isPath("/api/countries"), (route) => patchCountries(route, (list) => {
    list.find((c) => c.code === UKR.code)!.live = null;
  }));
  const loaded = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/countries");
  await page.reload();
  await loaded;
  await expect(chartOf(page)).toBeVisible({ timeout: DATA_TIMEOUT_MS });
  await page.waitForLoadState("networkidle");
  await expect(page.getByText(LIVE, { exact: true })).toHaveCount(0);
});

test(`상세를 열 때 브라우저가 API 로 보내 끝난 요청은 ${MAX_API_REQUESTS}건 이하`, async ({ page }) => {
  const done: string[] = [];
  page.on("requestfinished", (r) => {
    if (!isApi(r.url())) return;
    const u = new URL(r.url());
    const range = u.searchParams.get("range");
    done.push(range ? `${u.pathname}?range=${range}` : u.pathname);
  });
  await page.goto(`${PATH}/${UKR.code}`);
  await expect(chartOf(page)).toBeVisible({ timeout: DATA_TIMEOUT_MS });
  await page.waitForLoadState("networkidle");
  test.info().annotations.push({ type: "브라우저 API 요청", description: done.join(", ") });
  expect(done.length, done.join(", ")).toBeLessThanOrEqual(MAX_API_REQUESTS);
  expect([...done].sort()).toEqual([
    "/api/countries",
    `/api/countries/${UKR.code}/index`,
    `/api/countries/${UKR.code}/news?range=24h`,
    `/api/countries/${UKR.code}/news?range=7d`,
  ]);
});

test("← 전체 지도를 누르면 / 로 간다", async ({ page }) => {
  await page.goto(`${PATH}/${UKR.code}`);
  await page.getByRole("link", { name: "전체 지도", exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/");
  // 앱 안 이동이라 잠깐 두 페이지 h1 이 함께 있을 수 있어 홈 h1 을 이름으로 찾는다
  await expect(page.getByRole("heading", { level: 1, name: "전쟁 가능성 지수", exact: true })).toBeVisible();
});

test("홈 요약 [나라 페이지]: 대상 나라만 /countries/<코드>, 국가 쌍·low_mentions true 는 없음, 제목은 링크 아님", async ({ page }) => {
  const title = (name: string) => page.locator("main").getByRole("heading", { level: 2, name, exact: true });
  const linkAround = (name: string) => title(name).locator("xpath=ancestor::a[1]");
  // 요약 패널 = 제목에서 가장 가까운 section
  const pageLink = (name: string) => title(name).locator("xpath=ancestor::section[1]").getByRole("link", { name: "나라 페이지", exact: true });
  expect((await countries()).find((c) => c.code === HOME)?.low_mentions, "대한민국은 대상 나라").toBe(false);

  await page.goto("/");
  await expect(title(HOME_TITLE)).toBeVisible({ timeout: DATA_TIMEOUT_MS });
  await expect(pageLink(HOME_TITLE)).toHaveAttribute("href", `${PATH}/${HOME}`);
  await expect(linkAround(HOME_TITLE)).toHaveCount(0);

  // #151: 국가 쌍 탭 줄 대신 지도 위 [분쟁 쌍] 전환 → 지도 아래 분쟁 쌍 목록에서 고른다
  await page.getByRole("group", { name: "지도에서 볼 것" }).getByRole("button", { name: "분쟁 쌍", exact: true }).click();
  await page.getByRole("heading", { level: 3, name: "분쟁 쌍", exact: true }).locator("../..").locator("li button", { hasText: PAIR_TAB }).click();
  await expect(title(PAIR_TAB)).toBeVisible({ timeout: DATA_TIMEOUT_MS });
  await expect(pageLink(PAIR_TAB)).toHaveCount(0);
  await expect(linkAround(PAIR_TAB)).toHaveCount(0);

  // 첫 화면 기본 대상(대한민국)을 low_mentions true 로 바꾼 응답
  await page.route(isPath("/api/countries"), (route) => patchCountries(route, (list) => {
    list.find((c) => c.code === HOME)!.low_mentions = true;
  }));
  await page.reload();
  await expect(title(HOME_TITLE)).toBeVisible({ timeout: DATA_TIMEOUT_MS });
  await expect(pageLink(HOME_TITLE)).toHaveCount(0);
});
