import { expect, test, type Page } from "@playwright/test";

// 이슈 #91(4-5) 테마 수동 전환(시스템·라이트·다크)·저장·첫 화면 깜빡임 방지.
// 저장: localStorage THEME_KEY 에 light·dark, 시스템이면 키 없음. 첫 화면은 루트 레이아웃 <head> 인라인 스크립트가 data-theme 을 붙인다.
// 테마 판정은 <html> 의 color-scheme 계산값(globals.css 라이트·다크 블록이 정함)과 body 바탕(다크 = DARK_PAGE)으로 한다.
// 저장 규칙·인라인 스크립트 단위 검사는 frontend/src/features/switch-theme/model/theme.test.ts
const THEME_KEY = "war-risk:theme:v1";
const DARK_PAGE = "rgb(7, 9, 13)"; // 다크 페이지 바탕 #07090d(theme-tokens.spec.ts 와 같음)
const SWITCH_NAME = "테마";
// 머리말에 전환이 있는 페이지(나라 상세 /countries/[code] 는 #83·#84 가 이 브랜치에 없어 합칠 때 더한다)
const PAGES = ["/", "/emergency", "/emergency/air-raid"];
const NARROW = 360;
const HEIGHT = 900;
const SWITCH_MS = 1_000; // 고른 뒤 이 안에 바뀌어야 함
const JS_DELAY_MS = 2_000; // 깜빡임 검사: /_next/static/ JS 응답을 늦추는 시간
const SUBPIXEL_PX = 0.5;

const radio = (page: Page, name: string) =>
  page.locator("main header").getByRole("radiogroup", { name: SWITCH_NAME, exact: true }).getByRole("radio", { name, exact: true });

/** 하이드레이션 끝: React 가 전환 버튼에 내부 props 를 붙였을 때(그 전 누름은 React 가 받지 못함) */
const hydrated = (page: Page) => page.waitForFunction((name) => {
  const group = document.querySelector(`main header [role="radiogroup"][aria-label="${name}"]`);
  const button = group?.querySelector('[role="radio"]');
  return !!button && Object.keys(button).some((k) => k.startsWith("__reactProps$"));
}, SWITCH_NAME);

async function open(page: Page, path: string) {
  await page.goto(path);
  await page.locator("main").waitFor();
  await hydrated(page);
}

/** 지금 보이는 테마: color-scheme 계산값과 body 바탕 */
const look = (page: Page) => page.evaluate(() => ({
  scheme: getComputedStyle(document.documentElement).colorScheme,
  body: getComputedStyle(document.body).backgroundColor,
  attr: document.documentElement.getAttribute("data-theme"),
}));
const stored = (page: Page) => page.evaluate((k) => localStorage.getItem(k), THEME_KEY);

/** 다음 문서부터 저장값을 넣는다(첫 문서 전에 같은 출처가 있어야 해서 한 번 열고 넣은 뒤 새로 고침) */
async function saveAndReload(page: Page, path: string, theme: "light" | "dark") {
  await page.goto(path);
  await page.evaluate(([k, t]) => localStorage.setItem(k, t), [THEME_KEY, theme]);
  await page.reload();
  await page.locator("main").waitFor();
  await hydrated(page);
}

/** 콘솔 오류와 하이드레이션 경고(warning 으로 찍히는 경우도). emergency.spec.ts 와 같은 거름 */
function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" || (m.type() === "warning" && /hydrat/i.test(m.text()))) errors.push(`${m.type()}: ${m.text()}`);
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

test.describe("시스템 다크", () => {
  test.use({ colorScheme: "dark" });

  for (const path of ["/", "/emergency"]) {
    test(`${path}: "라이트"를 고르면 1초 안에 라이트, 새로 고쳐도 라이트, 저장값 light`, async ({ page }) => {
      await open(page, path);
      expect((await look(page)).scheme, "처음은 시스템(다크)").toBe("dark");
      await expect(radio(page, "시스템")).toHaveAttribute("aria-checked", "true");

      await radio(page, "라이트").click();
      await expect.poll(async () => (await look(page)).scheme, { timeout: SWITCH_MS }).toBe("light");
      expect((await look(page)).body, "body 바탕이 다크가 아님").not.toBe(DARK_PAGE);
      await expect(radio(page, "라이트")).toHaveAttribute("aria-checked", "true");
      expect(await stored(page)).toBe("light");

      await page.reload();
      await page.locator("main").waitFor();
      expect((await look(page)).scheme, "새로 고친 첫 화면").toBe("light");
      await hydrated(page);
      await expect(radio(page, "라이트"), "저장값이 선택 표시에도 반영").toHaveAttribute("aria-checked", "true");
      expect((await look(page)).scheme, "하이드레이션 뒤에도").toBe("light");
    });
  }

  test(`"시스템"을 고르면 키를 지우고 에뮬레이션 light·dark 를 따른다`, async ({ page }) => {
    await saveAndReload(page, "/emergency", "dark");
    await page.emulateMedia({ colorScheme: "light" });
    expect((await look(page)).scheme, "저장값 dark 가 시스템 light 를 이김").toBe("dark");

    await radio(page, "시스템").click();
    await expect.poll(async () => (await look(page)).scheme, { timeout: SWITCH_MS }).toBe("light");
    expect(await stored(page), "키 지움").toBeNull();
    expect((await look(page)).attr, "data-theme 없음").toBeNull();

    await page.emulateMedia({ colorScheme: "dark" });
    await expect.poll(async () => (await look(page)).scheme).toBe("dark");
    expect((await look(page)).body).toBe(DARK_PAGE);
    await page.emulateMedia({ colorScheme: "light" });
    await expect.poll(async () => (await look(page)).scheme).toBe("light");
  });

  test("light 저장 + JS 2초 지연: DOMContentLoaded 때 이미 라이트(깜빡임 없음)", async ({ page }) => {
    await saveAndReload(page, "/", "light");
    const finalBody = (await look(page)).body;
    expect(finalBody, "라이트 바탕(다크가 아님)").not.toBe(DARK_PAGE);

    // DOMContentLoaded 시점의 계산값을 남긴다(init 스크립트는 페이지 스크립트보다 먼저 돈다)
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        (window as unknown as { __atDcl: unknown }).__atDcl = {
          scheme: getComputedStyle(document.documentElement).colorScheme,
          body: getComputedStyle(document.body).backgroundColor,
        };
      });
    });
    let delayed = 0;
    await page.route(/\/_next\/static\/.*\.js(\?|$)/, async (route) => {
      delayed++;
      await new Promise((r) => setTimeout(r, JS_DELAY_MS));
      await route.continue();
    });
    await page.reload({ waitUntil: "domcontentloaded" });
    const atDcl = await page.waitForFunction(() => (window as unknown as { __atDcl?: unknown }).__atDcl).then((h) => h.jsonValue());
    expect(delayed, "JS 응답을 실제로 늦췄음").toBeGreaterThan(0);
    expect(atDcl, "DOMContentLoaded 때 라이트").toEqual({ scheme: "light", body: finalBody });
  });

  test("localStorage 접근이 예외를 던져도 오류 없이 시스템(다크), 누르면 이 탭에서는 바뀜", async ({ page }) => {
    const errors = trackErrors(page);
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", { configurable: true, get: () => { throw new DOMException("막힘", "SecurityError"); } });
    });
    await open(page, "/emergency");
    const l = await look(page);
    expect(l.scheme).toBe("dark");
    expect(l.attr).toBeNull();
    await expect(radio(page, "시스템")).toHaveAttribute("aria-checked", "true");
    await radio(page, "라이트").click();
    await expect.poll(async () => (await look(page)).scheme, { timeout: SWITCH_MS }).toBe("light");
    expect(errors, "콘솔 오류·페이지 오류").toEqual([]);
  });
});

// 저장값이 시스템 설정과 반대일 때(인라인 스크립트가 <html> 을 바꿈) 하이드레이션 경고·오류가 없어야 한다
for (const [saved, system] of [["light", "dark"], ["dark", "light"]] as const) {
  test.describe(`${saved} 저장 · 시스템 ${system}`, () => {
    test.use({ colorScheme: system });
    for (const path of ["/", "/emergency"]) {
      test(`${path}: 첫 로딩 콘솔에 하이드레이션 경고·오류 0건`, async ({ page }) => {
        await page.goto(path);
        await page.evaluate(([k, t]) => localStorage.setItem(k, t), [THEME_KEY, saved]);
        const errors = trackErrors(page);
        await page.reload({ waitUntil: "networkidle" });
        await hydrated(page);
        await expect(radio(page, saved === "light" ? "라이트" : "다크")).toHaveAttribute("aria-checked", "true");
        expect((await look(page)).scheme).toBe(saved);
        expect(errors, "콘솔 오류·하이드레이션 경고").toEqual([]);
      });
    }
  });
}

test("키보드: Tab 으로 가고 Space·Enter 로 바꾸며 선택은 aria-checked", async ({ page }) => {
  await open(page, "/emergency");
  // 앞 요소(뒤로 링크)에서 Tab 한 번에 전환 첫 버튼으로 간다
  await page.locator("main header").getByRole("link", { name: "전체 지도" }).focus();
  await page.keyboard.press("Tab");
  await expect(radio(page, "시스템")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(radio(page, "라이트")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(radio(page, "라이트")).toHaveAttribute("aria-checked", "true");
  await expect(radio(page, "시스템")).toHaveAttribute("aria-checked", "false");
  expect(await stored(page)).toBe("light");
  await page.keyboard.press("Tab");
  await expect(radio(page, "다크")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(radio(page, "다크")).toHaveAttribute("aria-checked", "true");
  expect(await stored(page)).toBe("dark");
});

for (const path of PAGES) {
  test(`${path}: 머리말에 같은 전환(시스템·라이트·다크), ${NARROW}px 에서 가로 넘침 0`, async ({ page }) => {
    await page.setViewportSize({ width: NARROW, height: HEIGHT });
    await open(page, path);
    const group = page.locator("main header").getByRole("radiogroup", { name: SWITCH_NAME, exact: true });
    await expect(group.getByRole("radio")).toHaveText(["시스템", "라이트", "다크"]);
    const m = await page.evaluate(() => {
      const header = document.querySelector("main header")!;
      const main = document.querySelector("main")!;
      const g = header.querySelector('[role="radiogroup"]')!.getBoundingClientRect();
      return {
        headerScroll: header.scrollWidth, headerClient: header.clientWidth,
        pageScroll: document.documentElement.scrollWidth, inner: window.innerWidth,
        right: g.right, contentRight: main.getBoundingClientRect().right - parseFloat(getComputedStyle(main).paddingRight),
      };
    });
    expect(m.headerScroll, "머리말 가로 넘침").toBeLessThanOrEqual(m.headerClient);
    expect(m.pageScroll, "페이지 가로 넘침").toBeLessThanOrEqual(m.inner);
    expect(m.right, "전환이 머리말 내용 오른쪽 끝 안").toBeLessThanOrEqual(m.contentRight + SUBPIXEL_PX);
  });
}
