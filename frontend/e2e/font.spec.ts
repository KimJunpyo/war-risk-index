import { expect, test, type Page } from "@playwright/test";

// 이슈 #142(1-2) 본문 글꼴 IBM Plex Sans KR. body 의 첫 글꼴과 페이지가 가진 @font-face 무게를 잰다.
// 글꼴은 루트 레이아웃(next/font/google)에서 받으므로 모든 경로에 같은 @font-face 가 붙는다
const FAMILY = "IBM Plex Sans KR";
const WEIGHTS = ["400", "600", "700"]; // 받기로 한 무게(layout.tsx 와 같음)
const PATHS = ["/", "/countries/UKR", "/emergency"];
const WIDTHS = [360, 768, 1080, 1440]; // 기획안 기준 화면 폭(layout.spec.ts 와 같음)
const HEIGHT = 900;
const FONT_WARNING = /font|글꼴|preload/i; // 글꼴 로딩 경고(미리 받았지만 안 씀, 내려받기 실패 등)

/** 콘솔 오류와 글꼴 관련 경고를 모은다 */
function watchConsole(page: Page): string[] {
  const problems: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" || (m.type() === "warning" && FONT_WARNING.test(m.text()))) problems.push(m.text());
  });
  page.on("pageerror", (e) => problems.push(e.message));
  return problems;
}

/** 글꼴을 다 받을 때까지 기다린다 */
const fontsReady = (page: Page) => page.evaluate(() => document.fonts.ready.then(() => undefined));

for (const path of PATHS) {
  test(`${path}: body 첫 글꼴이 ${FAMILY}, @font-face 무게 400·600·700`, async ({ page }) => {
    const problems = watchConsole(page);
    await page.goto(path);
    await page.locator("main").waitFor();
    await fontsReady(page);

    const first = await page.evaluate(() => getComputedStyle(document.body).fontFamily.split(",")[0]);
    expect(first).toContain(FAMILY);

    // next/font 가 붙이는 "… Fallback" 글꼴(local() 대체)은 빼고 이름이 정확히 같은 것만 본다
    const weights = await page.evaluate((family) => {
      const set = new Set<string>();
      document.fonts.forEach((f) => {
        if (f.family.replace(/["']/g, "") === family) set.add(f.weight);
      });
      return [...set].sort();
    }, FAMILY);
    expect(weights).toEqual(WEIGHTS);

    await page.waitForLoadState("networkidle");
    expect(problems, "콘솔 오류·글꼴 경고").toEqual([]);
  });
}

for (const width of WIDTHS) {
  test(`${width}px 홈: 가로 넘침 없음·글꼴 경고 없음`, async ({ page }) => {
    const problems = watchConsole(page);
    await page.setViewportSize({ width, height: HEIGHT });
    await page.goto("/");
    await page.locator("main").waitFor();
    // 데이터가 다 들어와 글자가 다 그려진 뒤에 잰다(layout.spec.ts 와 같은 조건)
    await expect(page.getByText("불러오는 중")).toHaveCount(0, { timeout: 30_000 });
    await fontsReady(page);

    const m = await page.evaluate(() => ({ innerWidth: window.innerWidth, scrollWidth: document.documentElement.scrollWidth }));
    expect(m.scrollWidth, "가로 넘침").toBeLessThanOrEqual(m.innerWidth);
    await page.waitForLoadState("networkidle");
    expect(problems, "콘솔 오류·글꼴 경고").toEqual([]);
  });
}
