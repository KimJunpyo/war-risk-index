import { expect, test, type Page, type Route } from "@playwright/test";
import type { CatalystData, CatalystEvent } from "../src/entities/catalyst/model/types";

// 이슈 #144(설계 5-5) 위협·경고 사건 한 줄: 누가 → 누구에게, 종류 풀이, 보도 언급 수, 대표 기사 링크.
// 홈 사건 응답(/api/.../catalysts)을 모의 응답으로 바꿔 줄 내용을 고정한다. 풀이 문구 소스 검사는 tests/test_m2_frontend.py
const WIDTHS = [360, 1440];
const HEIGHT = 900;
const DATA_TIMEOUT_MS = 30_000;
const THREATS = "⚡ 위협·경고 사건";
const MIN_TARGET_PX = 24; // 누를 자리 최소 크기(WCAG 2.5.8)
const GRAPHIC_MIN = 3; // 종류 표식 사각형 / 패널 면(WCAG 1.4.11)
const DATE = "2026-12-03";

const GUARDIAN_URL = "https://www.theguardian.com/world/2026/dec/03/the-guardian-view-on-china-and-north-korea";
const GUARDIAN_TITLE = "The guardian view on china and north korea";
// 80자 제목이 나오는 slug(하이픈으로 끊겨 키 모양 검사에 걸리지 않음)
const LONG_TITLE = "Army moves troops and tanks near the northern border as talks stall again this wk";
const LONG_URL = `https://example.com/news/${LONG_TITLE.toLowerCase().replaceAll(" ", "-")}`;

const base: Omit<CatalystEvent, "type" | "mentions" | "events" | "url"> = {
  date: DATE, src: "", dst: "KOR", src_name: null, dst_name: "한국", src_iso2: null, dst_iso2: "KR",
};
// 줄 순서 = 날짜 → 언급 많은 순. 각 줄은 언급 수로 구분한다
const EVENTS: CatalystEvent[] = [
  { ...base, type: "무력 시위", mentions: 12, events: 3, url: GUARDIAN_URL }, // 상대 모름 → 한국
  { ...base, src: "KOR", dst: "JPN", src_name: "한국", dst_name: null, dst_iso2: "JP", type: "군사력 위협", mentions: 11, events: 1,
    url: "https://www.hani.co.kr/arti/politics/1234567.html" }, // 이름 없이 ISO2 만, 제목 못 뽑음
  { ...base, src: "SYR", dst: "SYR", src_name: "시리아", dst_name: "시리아", src_iso2: "SY", dst_iso2: "SY", type: "최후통첩",
    mentions: 10, events: 2, url: null }, // 같은 나라, 주소 없음
  { ...base, type: "무력 시위", mentions: 9, events: 1, url: "javascript:alert(1)" }, // 링크로 만들지 않는 주소
  { ...base, type: "군사력 위협", mentions: 8, events: 1, url: LONG_URL }, // 긴 제목
];
const DATA: CatalystData = { events: EVENTS, daily: [{ date: DATE, mentions: 50 }] };

const fulfill = (route: Route) => route.fulfill({ json: DATA, headers: { "access-control-allow-origin": "*" } });
const panel = (page: Page) => page.getByRole("heading", { name: THREATS, exact: true }).locator("xpath=ancestor::section[1]");
const rows = (page: Page) => panel(page).getByRole("listitem");

async function open(page: Page, width: number) {
  await page.setViewportSize({ width, height: HEIGHT });
  await page.route((url) => url.pathname.endsWith("/catalysts"), fulfill);
  await page.goto("/");
  await expect(rows(page)).toHaveCount(EVENTS.length, { timeout: DATA_TIMEOUT_MS });
}

test("사건 한 줄: 누가 → 누구에게·종류 풀이·보도 언급 수", async ({ page }) => {
  await open(page, 1440);
  const [unknown, iso, domestic, , long] = await rows(page).all();
  await expect(unknown).toContainText("12.03");
  await expect(unknown).toContainText("특정 안 됨 → 한국");
  await expect(unknown).toContainText("무력 시위: 병력·무기를 움직여 힘을 과시");
  await expect(unknown).toContainText("보도 언급 12회 · 사건 3건");
  await expect(iso).toContainText("한국 → 일본");
  await expect(iso).toContainText("군사력 위협: 군사 행동을 하겠다고 위협");
  await expect(domestic).toContainText("시리아 안에서(정부와 국내 세력 사이)");
  await expect(domestic).not.toContainText("→");
  await expect(domestic).toContainText("최후통첩: 요구를 들어주지 않으면 강제 조치를 하겠다고 경고");
  await expect(long).toContainText("보도 언급 8회");
  await expect(page.locator("body")).not.toContainText("국적 미상");
});

test("천 단위 쉼표: 보도 언급 1,234회", async ({ page }) => {
  await page.route((url) => url.pathname.endsWith("/catalysts"), (route) => route.fulfill({
    json: { ...DATA, events: [{ ...EVENTS[0], mentions: 1234, events: 1200 }] },
    headers: { "access-control-allow-origin": "*" },
  }));
  await page.goto("/");
  await expect(rows(page).first()).toContainText("보도 언급 1,234회 · 사건 1,200건", { timeout: DATA_TIMEOUT_MS });
});

test("대표 기사 링크: 제목·도메인·새 창, 못 뽑으면 도메인만, 안전하지 않은 주소는 링크 없음", async ({ page }) => {
  await open(page, 1440);
  const [unknown, iso, domestic, unsafe] = await rows(page).all();
  const link = unknown.getByRole("link");
  await expect(link).toHaveCount(1);
  await expect(link).toContainText(GUARDIAN_TITLE);
  await expect(link).toContainText("theguardian.com");
  await expect(link).toHaveAttribute("href", GUARDIAN_URL);
  await expect(link).toHaveAttribute("target", "_blank");
  const rel = (await link.getAttribute("rel"))?.split(/\s+/) ?? [];
  expect(rel).toEqual(expect.arrayContaining(["noopener", "noreferrer"]));
  await expect(link).toHaveAccessibleName("대표 기사 열기: theguardian.com (새 창)");
  // 제목을 못 뽑는 주소: 링크 글자는 도메인만
  await expect(iso.getByRole("link")).toHaveText("hani.co.kr");
  // 주소 없음·javascript: 는 링크가 DOM 에 없다
  await expect(domestic.locator("a")).toHaveCount(0);
  await expect(unsafe.locator("a")).toHaveCount(0);
});

for (const width of WIDTHS) {
  test(`${width}px: 기사 링크 24px 이상, 긴 제목 한 줄 말줄임, 가로 넘침 없음`, async ({ page }) => {
    await open(page, width);
    for (const link of await panel(page).getByRole("link", { name: /^대표 기사 열기/ }).all()) {
      const box = (await link.boundingBox())!;
      expect(box.width, "링크 너비").toBeGreaterThanOrEqual(MIN_TARGET_PX);
      expect(box.height, "링크 높이").toBeGreaterThanOrEqual(MIN_TARGET_PX);
    }
    const title = rows(page).nth(4).getByRole("link").getByText(LONG_TITLE);
    const t = await title.evaluate((e) => ({
      clipped: e.scrollWidth > e.clientWidth,
      ellipsis: getComputedStyle(e).textOverflow,
      oneLine: e.getBoundingClientRect().height <= parseFloat(getComputedStyle(e).lineHeight) + 1,
    }));
    if (width === 360) expect(t.clipped, "360px 에서 긴 제목이 잘림").toBe(true);
    expect(t.ellipsis).toBe("ellipsis");
    expect(t.oneLine, "제목 한 줄").toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "가로 넘침 없음").toBe(true);
  });
}

// 종류 표식 사각형(그래픽)은 글자가 없어 contrast.spec.ts 글자 측정에 잡히지 않는다. 패널 면 대비 3:1 을 따로 잰다.
// 라이트는 시안 색(빨강 #B42318·주황 #E8590C·남색 #1B3A6B)과 같은지도 본다
const LIGHT_MARKS: Record<string, string> = {
  최후통첩: "rgb(180, 35, 24)", "군사력 위협": "rgb(232, 89, 12)", "무력 시위": "rgb(27, 58, 107)",
};
for (const theme of ["light", "dark"] as const) test.describe(`종류 표식(${theme})`, () => {
  test.use({ colorScheme: theme });
  test("표식 사각형 / 패널 면 3:1 이상", async ({ page }) => {
    await open(page, 1440);
    const marks = await panel(page).evaluate((section) => {
      const rgb = (c: string) => c.match(/^rgba?\((\d+), (\d+), (\d+)/)?.slice(1).map(Number) ?? null;
      const lum = (c: number[]) => c.map((v) => {
        v /= 255;
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
      const bgColor = getComputedStyle(section).backgroundColor;
      const bg = rgb(bgColor);
      return [...section.querySelectorAll("li")].map((li) => {
        const mark = li.querySelector('span[aria-hidden="true"]')!;
        const color = getComputedStyle(mark).backgroundColor;
        const fg = rgb(color);
        const [a, b] = fg && bg ? [lum(fg), lum(bg)].sort((x, y) => y - x) : [0, 0];
        return { type: li.querySelector("b")!.textContent!, color, bgColor, ratio: fg && bg ? (a + 0.05) / (b + 0.05) : 0 };
      });
    });
    expect(marks).toHaveLength(EVENTS.length);
    for (const m of marks) {
      expect(m.ratio, `${m.type} ${m.color} / ${m.bgColor}`).toBeGreaterThanOrEqual(GRAPHIC_MIN);
      if (theme === "light") expect(m.color, `${m.type} 시안 색`).toBe(LIGHT_MARKS[m.type]);
    }
  });
});
