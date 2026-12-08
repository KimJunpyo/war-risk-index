import { expect, test, type Locator, type Page } from "@playwright/test";
import world from "world-atlas/countries-50m.json";

// 이슈 #152(설계 5-1의 5·6번, 6절) 홈 "○○ 자세히" 영역과 그 아래 순서 실측. 기준 화면 폭(360·768·1080·1440)
//
// 화면 계약
// - "자세히": section(aria-labelledby) 안 h2 "<대상 이름> 자세히", 휴대폰 경계(860px) 이상 두 칸(왼쪽 위협·경고 사건 | 오른쪽 뉴스), 미만 한 칸
// - 그 아래: 행동 요령 + 대피소(한국·한국이 낀 쌍)/재외공관(해외 나라) → (쌍: 과거 사례 → 지수 추이) → FAQ → 푸터
// - 나라 대상에는 지수 추이가 없다(요약 패널 90일 선이 대신, 설계 Q2 가)
// 가로 넘침·콘솔 오류(세 대상·4폭)는 body-sections.spec.ts "세 대상", 대피소 바로가기는 shelter-anchor.spec.ts
const WIDTHS = [360, 768, 1080, 1440];
const HEIGHT = 900;
const DESKTOP = 1440;
const TWO_COLS = 860; // 이 폭 이상 두 칸(PHONE_MAX_PX)
const LAYOUT_TOP_PX = 2; // 두 칸 윗변 차이 허용(인수 조건)
const TOLERANCE_PX = 1;
const SCROLL_MS = 1000; // [○○ 자세히]를 누른 뒤 h2 가 화면 위쪽 절반에 들어오기까지
const TEST_TIMEOUT_MS = 90_000; // 대상 셋을 차례로 고르는 테스트가 있어 기본(30초)보다 길게
const DATA_TIMEOUT_MS = 30_000;

const MAP_NAME = "국가별 전쟁 가능성 지수 세계 지도";
const CHART_NAME = "전쟁 가능성 지수 추이";
const HISTORY = "지수 추이";
const NEWS = "국방 뉴스";
const THREATS = "위협·경고 사건";
const PAST = "과거 위기 때 점수";
const SHELTERS = "내 주변 대피소";
const EMBASSY = "현지 긴급 연락처";
const FAQ = "자주 묻는 질문";
const BELOW_MAP = "주목 국가와 이번 주 변화"; // 지도 아래 묶음 section 이름(나라 모드)
const BELOW_MAP_PAIR = "분쟁 쌍과 이번 주 변화"; // #151: 분쟁 쌍 모드에서 바뀌는 이름

type Target = { title: string; numeric?: string };
const KOREA: Target = { title: "대한민국", numeric: "410" }; // 첫 화면 기본 선택
const JAPAN: Target = { title: "일본", numeric: "392" }; // 해외 나라 → 재외공관
const PAIR: Target = { title: "러시아 · 우크라이나" }; // 국가 쌍 → 과거 사례·지수 추이
const SHAPE_IDS = (world.objects.countries.geometries as { id?: string }[]).map((g) => g.id);

type Box = { x: number; y: number; width: number; height: number; bottom: number; right: number };

async function box(l: Locator): Promise<Box> {
  const b = await l.boundingBox();
  expect(b, "요소가 화면에 없음").not.toBeNull();
  return { ...b!, bottom: b!.y + b!.height, right: b!.x + b!.width };
}

const name = (page: Page, t: Target) => page.getByRole("heading", { level: 2, name: t.title, exact: true });
const detailTitle = (page: Page, t: Target) => page.getByRole("heading", { level: 2, name: `${t.title} 자세히`, exact: true });
/** "자세히" 영역: 제목 h2 가 이름이 되는 section */
const detailOf = (page: Page, t: Target) => detailTitle(page, t).locator("xpath=ancestor::section[1]");
/** 패널·카드: 제목(heading)에서 가장 가까운 section(getByRole("region") 아래 evaluateAll 은 Firefox 를 죽여서 제목으로 찾는다) */
const panel = (page: Page, title: string) =>
  page.getByRole("heading", { name: title, exact: true }).locator("xpath=ancestor::section[1]");
/** 체크리스트(행동 요령) 카드: "단계별 가이드" 버튼에서 체크박스까지 품은 가장 가까운 조상 */
const checklistOf = (page: Page) => page.locator("main")
  .getByRole("button", { name: "단계별 가이드", exact: true }).locator("xpath=ancestor::*[.//input[@type='checkbox']][1]");
const embassyOf = (page: Page) =>
  page.getByText(EMBASSY, { exact: true }).locator("xpath=ancestor::*[.//a[starts-with(@href,'tel:')]][1]");

/** 등장 애니메이션(유한 반복)이 끝날 때까지 */
const settle = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations()
  .filter((a) => a.effect?.getTiming().iterations !== Infinity)
  .map((a) => a.finished.catch(() => null))));

async function select(page: Page, t: Target) {
  if (t.numeric) {
    const land = page.getByRole("img", { name: MAP_NAME }).locator(":scope > g > g").nth(SHAPE_IDS.indexOf(t.numeric));
    await land.locator("path").first().dispatchEvent("click");
  } else {
    // #151: 지도 위 [분쟁 쌍] 전환 → 지도 아래 분쟁 쌍 목록에서 고른다
    await page.getByRole("group", { name: "지도에서 볼 것" }).getByRole("button", { name: "분쟁 쌍", exact: true }).click();
    await page.getByRole("heading", { level: 3, name: "분쟁 쌍", exact: true }).locator("../..").locator("li button", { hasText: t.title }).click();
  }
  await expect(name(page, t)).toBeVisible({ timeout: DATA_TIMEOUT_MS });
}

async function open(page: Page, width: number, t: Target = KOREA) {
  await page.setViewportSize({ width, height: HEIGHT });
  await page.goto("/");
  await expect(name(page, KOREA), "첫 화면 기본 대상").toBeVisible({ timeout: DATA_TIMEOUT_MS });
  if (t !== KOREA) await select(page, t);
  await expect(detailTitle(page, t), `${t.title} 자세히 제목`).toBeVisible({ timeout: DATA_TIMEOUT_MS });
}

/** "자세히" 두 패널의 내용이 그려질 때까지 */
async function waitDetail(page: Page) {
  await expect(panel(page, NEWS).getByRole("listitem").first()).toBeVisible({ timeout: DATA_TIMEOUT_MS });
  await expect(panel(page, THREATS).getByText("원문 제목과 다를 수 있습니다")).toBeVisible({ timeout: DATA_TIMEOUT_MS });
}

/** a 가 b 보다 문서 순서상 앞인지 */
const before = async (a: Locator, b: Locator) =>
  a.evaluate((x, y) => !!(x.compareDocumentPosition(y!) & Node.DOCUMENT_POSITION_FOLLOWING), await b.elementHandle());

test.describe.configure({ timeout: TEST_TIMEOUT_MS });

for (const width of WIDTHS) {
  test(`${width}px 한국: "대한민국 자세히" 아래 위협·경고 사건 | 뉴스(${width >= TWO_COLS ? "두 칸" : "위아래"})`, async ({ page }) => {
    await open(page, width);
    const detail = detailOf(page, KOREA);
    await expect.soft(detail, "자세히 section 이름 = h2").toHaveAttribute("aria-labelledby", /.+/);
    await waitDetail(page);
    await settle(page);
    const [h, t, n] = await Promise.all([box(detailTitle(page, KOREA)), box(panel(page, THREATS)), box(panel(page, NEWS))]);
    expect.soft(t.y, "사건이 제목 아래").toBeGreaterThanOrEqual(h.bottom);
    expect.soft(n.y, "뉴스가 제목 아래").toBeGreaterThanOrEqual(h.bottom);
    if (width >= TWO_COLS) {
      expect.soft(n.x, "뉴스가 사건 오른쪽").toBeGreaterThanOrEqual(t.right);
      expect.soft(Math.abs(n.y - t.y), "사건·뉴스 윗변 차이").toBeLessThanOrEqual(LAYOUT_TOP_PX);
    } else {
      expect.soft(n.y, "뉴스가 사건 아래").toBeGreaterThanOrEqual(t.bottom - TOLERANCE_PX);
      expect.soft(Math.abs(n.x - t.x), "같은 왼쪽 끝").toBeLessThanOrEqual(TOLERANCE_PX);
      expect.soft(Math.abs(n.width - t.width), "같은 폭").toBeLessThanOrEqual(TOLERANCE_PX);
    }
  });
}

for (const width of [360, DESKTOP]) {
  test(`${width}px [대한민국 자세히]: 1초 안에 h2 윗변이 화면 위쪽 절반`, async ({ page }) => {
    await open(page, width);
    const more = name(page, KOREA).locator("xpath=ancestor::section[1]").getByRole("button", { name: `${KOREA.title} 자세히`, exact: true });
    await more.scrollIntoViewIfNeeded(); // 휴대폰은 아래 시트 안
    await more.click();
    const h2 = detailTitle(page, KOREA);
    await expect.poll(() => h2.evaluate((el) => {
      const top = el.getBoundingClientRect().top;
      return top >= -1 && top < window.innerHeight / 2;
    }), { timeout: SCROLL_MS }).toBe(true);
  });
}

test("나라(한국·일본)는 지수 추이 없음, 국가 쌍은 자세히 아래에 있고 1년으로 바꾸면 차트가 바뀜", async ({ page }) => {
  await open(page, DESKTOP);
  await waitDetail(page);
  await expect.soft(panel(page, HISTORY), "한국 지수 추이 없음").toHaveCount(0);
  await select(page, JAPAN);
  await expect(detailTitle(page, JAPAN)).toBeVisible();
  await expect.soft(panel(page, HISTORY), "일본 지수 추이 없음").toHaveCount(0);

  await select(page, PAIR);
  const history = panel(page, HISTORY);
  const line = history.getByRole("img", { name: CHART_NAME, exact: true }).locator("path").first();
  await expect(line, "국가 쌍 추이 차트").toBeVisible({ timeout: DATA_TIMEOUT_MS });
  expect.soft(await before(detailOf(page, PAIR), history), "지수 추이가 자세히 아래").toBe(true);
  const d = await line.getAttribute("d");
  const oneYear = history.getByRole("radiogroup", { name: "차트 기간" }).getByRole("radio", { name: "1년", exact: true });
  await oneYear.click();
  await expect(oneYear).toBeChecked();
  await expect(line).not.toHaveAttribute("d", d ?? "");
});

test("한국: 행동 요령·대피소가 자세히 아래, 재외공관 없음 / 일본: 재외공관 있고 대피소 없음", async ({ page }) => {
  await open(page, DESKTOP);
  const detail = detailOf(page, KOREA);
  await expect(panel(page, SHELTERS)).toBeVisible({ timeout: DATA_TIMEOUT_MS });
  expect.soft(await before(detail, checklistOf(page)), "행동 요령이 자세히 아래").toBe(true);
  expect.soft(await before(detail, panel(page, SHELTERS)), "대피소가 자세히 아래").toBe(true);
  await expect.soft(page.getByText(EMBASSY, { exact: true }), "한국은 재외공관 없음").toHaveCount(0);

  await select(page, JAPAN);
  await expect(embassyOf(page).locator("li").first(), "일본 재외공관").toBeVisible({ timeout: DATA_TIMEOUT_MS });
  expect.soft(await before(detailOf(page, JAPAN), embassyOf(page)), "재외공관이 자세히 아래").toBe(true);
  await expect.soft(panel(page, SHELTERS), "일본은 대피소 없음").toHaveCount(0);
});

test("DOM 순서: 무대 → 지도 아래 묶음 → 자세히 → 행동 요령 → (쌍: 과거 사례 → 지수 추이) → FAQ → 푸터", async ({ page }) => {
  await open(page, DESKTOP);
  const map = page.getByRole("img", { name: MAP_NAME });
  const footer = page.locator("main > footer"); // SiteFooter(main 안이라 contentinfo 역할이 아님)
  const common = async (t: Target, middle: Locator[]) => {
    const belowMap = page.locator(`section[aria-label="${t.numeric ? BELOW_MAP : BELOW_MAP_PAIR}"]`);
    const chain = [map, belowMap, detailOf(page, t), checklistOf(page), ...middle, panel(page, FAQ), footer];
    for (let i = 1; i < chain.length; i++) expect.soft(await before(chain[i - 1], chain[i]), `${t.title} ${i}번째 → ${i + 1}번째`).toBe(true);
  };
  await common(KOREA, []);

  await select(page, PAIR);
  const past = panel(page, PAST);
  // 과거 사례는 일별 7일 값이 있을 때만(지금 데이터에 있음)
  await expect(past.getByRole("listitem").first(), "국가 쌍 과거 사례").toBeVisible({ timeout: DATA_TIMEOUT_MS });
  await expect(panel(page, HISTORY)).toBeVisible({ timeout: DATA_TIMEOUT_MS });
  await common(PAIR, [past, panel(page, HISTORY)]);
});
