import { expect, test, type Page } from "@playwright/test";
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
// - 브라우저는 API 주소로 요청하지 않는다(모두 서버 HTML). 4폭 모두 가로 넘침 0, 콘솔 오류(하이드레이션 포함) 0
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
  test(`폭 ${width}: 가로 넘침·콘솔 오류 0, 브라우저 API 요청 0`, async ({ page }) => {
    const errors = trackErrors(page);
    const api: string[] = [];
    page.on("request", (r) => { if (isApi(r.url())) api.push(r.url()); });
    await page.setViewportSize({ width, height: HEIGHT });
    await page.goto(`${PATH}/${UKR.code}`, { waitUntil: "networkidle" });
    await expect(page.locator("main h1")).toHaveText(`${UKR.name} 전쟁 가능성 지수`);
    const m = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: window.innerWidth }));
    expect.soft(m.scroll, "가로 넘침").toBeLessThanOrEqual(m.inner);
    expect.soft(errors, "콘솔 오류").toEqual([]);
    expect.soft(api, "브라우저 API 요청").toEqual([]);
  });
}
