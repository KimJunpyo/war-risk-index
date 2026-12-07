import { expect, test, type Page } from "@playwright/test";

// 이슈 #146(2-4) 홈 머리말: 설명 문구·[비상 대비](진한 주황 채움)·[점수 읽는 법](가이드 모달)·넘침·버튼 높이.
// 제목·LiveBadge 한 줄은 top-sections.spec.ts, 테마 전환은 theme.spec.ts, 글자 대비 전체는 contrast.spec.ts 가 본다.
const WIDTHS = [360, 768, 1080, 1440];
const NARROW = 360;
const HEIGHT = 900;
const THEMES = ["light", "dark"] as const;
const DATA_TIMEOUT_MS = 30_000; // 데이터가 다 들어오기를 기다리는 시간
const OPEN_TIMEOUT_MS = 1_000; // 버튼을 누르고 가이드가 열리기까지
const DESCRIPTION_WORDS = ["50점이 평소", "전쟁 예측은 아닙니다"];
const ENTRY_NAME = "비상 대비";
const ENTRY_PATH = "/emergency";
const GUIDE_NAME = "점수 읽는 법";
const ENTRY_BG = "bg-signal-strong"; // 설계 7절: 흰 글씨를 얹는 주황 바탕 토큰
const WHITE = "rgb(255, 255, 255)";
const TEXT_MIN = 4.5; // WCAG 작은 글씨 대비
const MIN_TARGET_PX = 40; // 360px 에서 두 버튼 높이

async function open(page: Page, width: number) {
  await page.setViewportSize({ width, height: HEIGHT });
  await page.goto("/");
  await page.locator("main").waitFor();
  await expect(page.getByText("불러오는 중")).toHaveCount(0, { timeout: DATA_TIMEOUT_MS });
  return page.locator("main header").first();
}

for (const width of WIDTHS) {
  test(`${width}px: 설명 문구 보임·머리말 가로 넘침 0·콘솔 오류 0`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    const header = await open(page, width);
    for (const w of DESCRIPTION_WORDS) await expect(header.getByText(w), `설명 "${w}"`).toBeVisible();
    const m = await header.evaluate((h) => ({
      headerScroll: h.scrollWidth, headerClient: h.clientWidth,
      pageScroll: document.documentElement.scrollWidth, inner: window.innerWidth,
    }));
    expect.soft(m.headerScroll, "머리말 가로 넘침").toBeLessThanOrEqual(m.headerClient);
    expect.soft(m.pageScroll, "페이지 가로 넘침").toBeLessThanOrEqual(m.inner);
    expect.soft(errors, "콘솔 오류").toEqual([]);
  });
}

test(`${NARROW}px: 비상 대비·점수 읽는 법 높이 ${MIN_TARGET_PX}px 이상, 글자가 보임`, async ({ page }) => {
  const header = await open(page, NARROW);
  for (const l of [header.getByRole("link", { name: ENTRY_NAME, exact: true }), header.getByRole("button", { name: GUIDE_NAME, exact: true })]) {
    await expect(l).toBeVisible();
    await expect(l).toHaveText(/\S/, { useInnerText: true });
    const b = await l.boundingBox();
    expect(b?.height ?? 0, `${await l.textContent()} 높이`).toBeGreaterThanOrEqual(MIN_TARGET_PX);
  }
});

for (const theme of THEMES) test.describe(theme, () => {
  test.use({ colorScheme: theme });

  test(`비상 대비: ${ENTRY_PATH} 링크, 바탕 = ${ENTRY_BG}, 흰 글자 ${TEXT_MIN}:1 이상`, async ({ page }) => {
    const header = await open(page, NARROW);
    const link = header.getByRole("link", { name: ENTRY_NAME, exact: true });
    await expect(link).toHaveAttribute("href", ENTRY_PATH);
    const c = await link.evaluate((el, cls) => {
      // 지금 테마의 토큰 값: 같은 클래스를 붙인 탐침의 계산값
      const probe = document.createElement("div");
      probe.className = cls;
      document.body.appendChild(probe);
      const token = getComputedStyle(probe).backgroundColor;
      probe.remove();
      const cs = getComputedStyle(el);
      const lum = (rgb: string) => {
        const [r, g, b] = rgb.match(/[\d.]+/g)!.slice(0, 3).map((v) => {
          const s = Number(v) / 255;
          return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const [hi, lo] = [lum(cs.color), lum(cs.backgroundColor)].sort((a, b) => b - a);
      return { bg: cs.backgroundColor, token, fg: cs.color, ratio: (hi + 0.05) / (lo + 0.05) };
    }, ENTRY_BG);
    expect.soft(c.bg, "바탕").toBe(c.token);
    expect.soft(c.fg, "글자").toBe(WHITE);
    expect.soft(c.ratio, "대비").toBeGreaterThanOrEqual(TEXT_MIN);
  });
});

test("점수 읽는 법: 누르면 1초 안에 가이드가 열리고 Esc 로 닫히면 포커스가 버튼으로", async ({ page }) => {
  const header = await open(page, NARROW);
  const guide = header.getByRole("button", { name: GUIDE_NAME, exact: true });
  // 키보드로 누른다: WebKit 은 마우스 클릭으로 버튼에 포커스를 주지 않아 dialog 가 돌려줄 포커스가 없다(Safari 기본 동작)
  await guide.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible({ timeout: OPEN_TIMEOUT_MS });
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(guide).toBeFocused();
});
