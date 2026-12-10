import { expect, test, type Locator, type Page } from "@playwright/test";
import { CHECKLIST_STORAGE_KEY, readChecked } from "../src/entities/guide/model/checklist";
import { GO_BAG_ITEMS, KIT_PERIODS, KIT_SOURCES, KIT_STORAGE_KEY, MAX_PEOPLE, STOCK_ITEMS } from "../src/entities/guide/model/kit";

// 이슈 #75(1-5) /emergency 비상 가방 체크리스트·물·식량 계산기와 홈 체크리스트 카드의 /emergency#kit 링크 실측. 기준 화면 폭(360·768·1080·1440)
// 목록·기간·저장 키·출처는 이슈 #73 모델(kit.ts)과 비교하고, 계산 결과는 인수 조건의 숫자를 그대로 쓴다.
// 페이지 골격(h1·경보 타일·준비 카드·API 요청)은 emergency.spec.ts(#74·#108), llms.txt "## 비상 대비" 절은 tests/test_m13_llms.py,
// 체크리스트·경보·가방 id 교차 확인은 src/entities/guide/model/guide-ids.test.ts. 명도 대비 상태는 #74 병합 뒤 contrast.spec.ts 에 더한다
//
// 화면 선택자 계약 (구현은 이 계약을 따른다. #74 emergency.spec.ts 계약 위에 더한다)
// - (이슈 #108 명세 변경) 목차가 없어졌다. 첫 화면 준비 카드(a[href="#kit"]·a[href="#calc"])가 두 영역으로 오고 그 확인은 emergency.spec.ts
// - 가방 영역: id="kit" 요소 하나 (이슈 #105 에서 체크박스 목록 → 아이콘 타일로 바뀜)
//   - (#173 명세 변경) 두 목록을 위아래로 동시에 보이던 것을 탭으로 바꿨다. #kit 안 tablist 에 tab 둘:
//     접근 이름이 "들고 나갈 가방"(GO_BAG_ITEMS)·"집에 둘 비축"(STOCK_ITEMS)으로 시작하고 뒤에 "{담은 수}/{전체}".
//     처음엔 가방 탭이 aria-selected="true". 목록 = 고른 탭의 tabpanel(접근 이름이 탭 이름)이고, 고르지 않은 탭의 목록은 숨는다.
//     ←·→ 로 탭을 옮기면 그 탭이 골라지고 포커스가 간다(고른 탭만 Tab 대상). 탭에서 Tab 을 누르면 목록 첫 타일. 포커스 표시가 보인다
//   - 무대: #kit 안 [data-scene] 하나(widgets/kit-3d Kit3DStage). data-scene 은 고른 탭(bag·stock), data-shown 은 그 목록에서
//     담은 항목 번호(모델 순서, 0부터)를 쉼표로. 860px 이상은 무대가 목록 왼쪽(한 줄), 미만은 무대가 목록 위
//   - 타일: 항목마다 button[aria-pressed] 하나, 모델 순서, 접근 이름 = item.text 그대로. #kit 안 체크박스(input·role=checkbox) 0개.
//     안에 svg[aria-hidden="true"] 항목 아이콘. 보이는 svg 는 안 담으면 1개, 담으면 체크 아이콘이 더해져 2개
//     (숨길 때는 그리지 않거나 display:none·visibility:hidden. opacity 0 은 보이는 것으로 친다)
//   - 진행(#173 명세 변경, 막대 대신): 탭 글자 "{담은 수}/{전체}"와 목록 아래 "{남은 수}개 남음". 누르면 1초 안에 aria-pressed·글자가 바뀐다
//   - 키보드: Tab 으로 타일에 모델 순서대로 닿고 Space·Enter 로 담고 뺀다. Tab 으로 오면 포커스 표시(outline 또는 box-shadow)가 생긴다
//   - 담기 저장: localStorage KIT_STORAGE_KEY 에 담은 item.id 의 JSON 배열(checklist.ts readChecked·toggleChecked 형식).
//     개편 전 저장값도 그대로 담긴 상태로 보인다. CHECKLIST_STORAGE_KEY 는 건드리지 않는다.
//     저장값은 하이드레이션 뒤에 반영한다(하이드레이션 불일치 없음)
//   - "이 브라우저에만 저장" 글자가 보인다
//   - 출처: 목록마다 마지막 타일 뒤에 그 목록 항목(sources)이 가리키는 KIT_SOURCES 마다 a[href=url](target="_blank", rel 에 noreferrer),
//     이름(name)·확인일(checkedAt 그대로). 항목이 가리키지 않는 바깥 링크(1-3 농림수산성 등)는 #kit 안에 없다
//   - 배치(#173 명세 변경): 타일 높이 64px 이상, 목록 안 열 수 모든 폭 2열(무대 옆 좁은 칸)
// - 계산기 영역: id="calc" 요소 하나
//   - 가구원 수(#106): [줄이기] [숫자 칸] [늘리기]가 이 순서로 한 줄. 숫자 칸은 남긴다(plan.md Q8, 직접 입력도 된다)
//     - 숫자 칸: 접근 이름이 정확히 "가구원 수"인 input[type=number](spinbutton), min="1"·max="20"(MAX_PEOPLE)
//     - −/+: 접근 이름이 정확히 "가구원 수 줄이기"·"가구원 수 늘리기"인 button 하나씩, 한 번에 1명. 4폭에서 44×44px 이상.
//       안의 아이콘 svg 하나는 aria-hidden="true"(그림 파일 widgets/emergency-kit/ui/calc-icons.tsx, 고지는 tests/test_m17_calc_icons.py)
//     - 끝값(1명 줄이기·20명 늘리기)은 disabled 대신 aria-disabled="true"(포커스를 잃지 않게). 눌러도 값·포커스 그대로
//     - 잘못된 값에서 누르면 1~20 으로 맞춘다: 빈칸·0·음수 → 1, 21 이상 → 20, 소수 → 누른 방향의 정수(1.5 에서 + → 2, − → 1)
//     - Tab 순서 줄이기 → 숫자 칸 → 늘리기 → 기간 칩. Enter·Space 로 버튼 동작, 포커스 표시(outline 또는 box-shadow)가 보인다
//   - 기간 칩: 접근 이름 "기간"인 radiogroup(SegmentedControl 이나 같은 구조), radio 글자 = KIT_PERIODS label(순서 그대로),
//     고른 칩만 aria-checked="true", 칩 높이 40px 이상
//   - 입력 저장(#106, plan.md Q7): localStorage "war-risk:kit-calc:v1" 에 바른 값일 때만 {"people":정수,"period":KIT_PERIODS id}
//     두 키의 JSON. 새로 고쳐도 남고, 저장값은 마운트 뒤에 읽는다(기본값과 달라도 하이드레이션 경고 없음).
//     없거나 깨졌거나 한 칸이라도 범위 밖이면 4명·7일 비축(읽기 규칙은 kit.ts readKitCalc, kit.test.ts)
//   - 결과: #calc 안 첫 aria-live="polite" 요소(그 뒤 장보기 영역의 복사 안내도 aria-live, #107). 값을 넣기 전부터 DOM 에 있고(잘못된 값일 때도 남는다),
//     입력(숫자 칸·−/+·기간)과 계산 기준 글자는 품지 않는다. 바른 값이면 그 안에 보이는 글자로
//     합계 "물 84L(약 84kg) · 식량 84끼"(공백·기호 그대로, 숫자 사이를 다른 요소로 나눠도 글자는 이대로), 1인당 "1인당"과 "물 21L · 21끼".
//     1인당 줄은 기간과 관계없이 "물 {L}L · {끼}끼" 꼴 그대로(무게를 넣지 않는다)
//   - "3일 가방"일 때만 #calc 안에 "가방은 한 사람에 하나" 안내와 1인당 물 무게 "약 9kg"(가구원이 4명이어도 1인분)이 보인다
//   - 잘못된 가구원 수(0·21·1.5·빈칸): #calc 안에 "1~20 사이 정수로 입력해 주세요"가 보이고, live 영역에 보이는 L·kg·끼 숫자가 없다.
//     바른 값으로 고치면 안내가 사라지고 결과가 다시 보인다
//   - 계산 기준 "1인 1일 물 3L·3끼" 글자와 출처 링크(KIT_SOURCES 중 하나 이상의 url, target="_blank", rel 에 noreferrer)
//   - 배치: md 미만은 입력 아래에 결과, md 이상은 입력(−/+ 포함)과 결과가 한 줄(세로 범위가 겹치고 결과가 입력 오른쪽)
// - 체크·계산은 브라우저 안에서만 한다: 그동안 네트워크 요청 0건(지연 로딩 청크 포함)
// - 홈 체크리스트 카드(ActionGuide: "단계별 가이드" 버튼에서 체크박스까지 품은 가장 가까운 조상) 안에 a[href="/emergency#kit"] 하나.
//   같은 탭에서 열리고, 누르면 가방 영역이 화면 안
const WIDTHS = [360, 768, 1080, 1440];
const HEIGHT = 900;
const MD = 768;
const WIDE = 1440; // 폭과 무관한 동작은 한 폭에서만 본다
const TOLERANCE_PX = 1;
const TEST_TIMEOUT_MS = 60_000; // 홈 데이터 대기(최대 30초) 뒤 /emergency 로 이동하는 테스트가 있어 기본(30초)보다 길게
const DATA_TIMEOUT_MS = 30_000; // 홈 체크리스트 카드(점수 데이터가 들어와야 나옴)를 기다리는 시간
const NAV_TIMEOUT_MS = 30_000; // 링크를 눌러 /emergency 로 가기를 기다리는 시간(개발 서버 첫 컴파일 포함)
const RESULT_TIMEOUT_MS = 1_000; // 입력부터 결과가 보이기까지 한도(인수 조건 "1초 안에")
const LATE_REQUEST_MS = 1_000; // 체크·계산 뒤 늦게 나가는 요청(디바운스 저장 등)까지 기다리는 시간
const MAX_TABS = 10; // 다음 체크박스까지 누를 Tab 최대 수(사이에 다른 포커스 대상이 있어도 되게)

const PATH = "/emergency";
const KIT = "#kit"; // 영역 선택자
const CALC = "#calc";
// #173: 목록 제목 대신 탭. title 은 탭 접근 이름의 앞부분, scene 은 무대 data-scene
const LISTS = [
  { title: "들고 나갈 가방", scene: "bag", items: GO_BAG_ITEMS },
  { title: "집에 둘 비축", scene: "stock", items: STOCK_ITEMS },
];
const TILE_COLUMNS: Record<number, number> = { 360: 2, 768: 2, 1080: 2, 1440: 2 }; // 폭별 목록 안 타일 열 수(#173 무대 옆 2열)
const PHONE_MAX_PX = 860; // 이 폭 미만은 무대가 목록 위(shared/config/layout.ts 와 같은 값)
const LEGACY_CALC = '{"people":6,"period":"stock14"}'; // 개편 전 계산기 저장값(인수 조건, 형식 그대로)
const TILE_MIN_HEIGHT = 64; // 타일 높이 하한(plan.md 7-8)
const LEGACY_KIT = '["bag-medicine","stock-water"]'; // 개편 전 체크박스로 저장해 둔 값(인수 조건). 두 목록에서 하나씩
const TRANSPARENT = /^transparent$|^rgba\([^)]*,\s*0\)$|\/\s*0\)$/; // 계산된 색이 완전 투명(footer.spec.ts 와 같음)
const SAVE_NOTE = "이 브라우저에만 저장";
const PEOPLE = "가구원 수";
const PERIOD = "기간";
const BASIS = "1인 1일 물 3L·3끼";
const EACH = "1인당";
const BAG_NOTE = "가방은 한 사람에 하나";
const BAG_WEIGHT = "약 9kg"; // 3일 가방 1인분 물 9L ≈ 9kg
const INVALID = "1~20 사이 정수로 입력해 주세요";
const INVALID_PEOPLE = ["0", "21", "1.5", ""]; // 인수 조건: 0, 21, 1.5, 빈칸
const RESULT_NUMBER = /\d\s*(?:L|kg|끼)/; // 물 L·무게 kg·끼니 결과 숫자
const NOREFERRER = /(^|\s)noreferrer(\s|$)/;
const HOME_LINK = "/emergency#kit";
const GUIDE_BUTTON = "단계별 가이드"; // 홈 체크리스트 카드 안 버튼
const CHECKLIST_SEED = '["supplies-3days"]'; // 홈 체크리스트에서 체크해 둔 값(가방 체크와 상관없이 그대로 남아야 함)
// 개발 서버 도구(오류 오버레이·devtools 의 /__nextjs_*)와 HMR 요청은 운영에 없어 세지 않는다
// 파비콘(/icon.svg·/apple-icon)은 페이지가 아니라 브라우저(Firefox)가 로드 뒤 제때 없이 받는 것이라 함께 세지 않는다
const DEV_ONLY = /\/(?:__nextjs|_next\/webpack-hmr|icon\.svg|apple-icon)/;
// 한글 글꼴(woff2)은 화면에 새 글자가 나올 때 그 조각을 받는다. 사이트 정적 파일이라 "입력이 밖으로 안 나감" 검사에서 뺀다(#142)
const FONT_FILE = /\/_next\/static\/media\/[^/?]+\.woff2(?:\?|$)/;

// 가구원 수·기간 → live 영역의 합계·1인당 글자
type Case = { people: string; period: string; total: string; each: string };
const FOUR_WEEK: Case = { people: "4", period: "7일 비축", total: "물 84L(약 84kg) · 식량 84끼", each: "물 21L · 21끼" }; // 인수 조건
const ONE_BAG: Case = { people: "1", period: "3일 가방", total: "물 9L(약 9kg) · 식량 9끼", each: "물 9L · 9끼" }; // 인수 조건
const FOUR_BAG: Case = { people: "4", period: "3일 가방", total: "물 36L(약 36kg) · 식량 36끼", each: "물 9L · 9끼" }; // 합계와 1인분 무게가 다름
// 폭별 배치 확인용: 가장 긴 결과, 가방 안내가 붙는 결과
const MAX_TWO_WEEKS: Case = { people: String(MAX_PEOPLE), period: "14일 비축", total: "물 840L(약 840kg) · 식량 840끼", each: "물 42L · 42끼" };
const MAX_BAG: Case = { people: String(MAX_PEOPLE), period: "3일 가방", total: "물 180L(약 180kg) · 식량 180끼", each: "물 9L · 9끼" };

type Box = { x: number; y: number; width: number; height: number; bottom: number; right: number };

async function box(l: Locator): Promise<Box> {
  const b = await l.boundingBox();
  expect(b, "요소가 화면에 없음").not.toBeNull();
  return { ...b!, bottom: b!.y + b!.height, right: b!.x + b!.width };
}

// 같은 줄: 세로 범위가 겹친다
const sameLine = (a: Box, b: Box) => a.y < b.bottom && b.y < a.bottom;

/** 등장 애니메이션(fade-up 등 유한 반복)이 끝날 때까지 기다린다. 무한 반복(ping·blink)은 제외 */
const settle = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations()
  .filter((a) => a.effect?.getTiming().iterations !== Infinity)
  .map((a) => a.finished.catch(() => null))));

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

async function expectNoOverflow(page: Page, label: string) {
  const m = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: window.innerWidth }));
  expect.soft(m.scroll, `${label}: 가로 넘침`).toBeLessThanOrEqual(m.inner);
}

/** /emergency 를 연다. 하이드레이션 끝을 알리는 요소가 없어 네트워크가 잠잠해질 때까지 기다린다(#74 와 같음).
 *  그 전에 넣은 값·체크는 React 가 받지 못한다 */
async function open(page: Page, width = WIDE) {
  await page.setViewportSize({ width, height: HEIGHT });
  await page.goto(PATH, { waitUntil: "networkidle" });
  // Firefox 개발 서버는 networkidle 뒤에도 청크·글꼴을 늦게 받는다. 그 전에 누르면 하이드레이션 전이라 안 눌리고
  // 늦은 요청이 "요청 0건" 테스트에 잡힌다. 계산기 인원 칸이 readOnly 를 벗으면(하이드레이션 끝) 글꼴까지 기다린다
  await expect(peopleOf(calcOf(page))).not.toHaveAttribute("readonly");
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await settleStage(page);
}

/** 무대(#kit [data-scene])가 첫 화면 안이면 3D(three 조각·모델·디코더)를 다 받을 때까지 기다린다(#174).
 *  "요청 0건" 테스트가 무대의 지연 로딩을 입력 중 요청으로 잡지 않게 한다 */
async function settleStage(page: Page) {
  const stage = page.locator("#kit [data-scene]");
  const inView = await stage.evaluate((el) => el.getBoundingClientRect().top < window.innerHeight);
  if (inView) await expect(stage, "첫 화면 무대 3D 로딩 끝").toHaveAttribute("data-mode", "3d", { timeout: 15_000 });
  await page.waitForLoadState("networkidle");
}

const storedValue = (page: Page, key: string) => page.evaluate((k) => localStorage.getItem(k), key);
/** KIT_STORAGE_KEY 저장값을 readChecked 로 읽은 id(정렬). 저장이 effect 에서 늦게 일어나도 되게 poll 로 쓴다 */
const storedKitIds = async (page: Page) => readChecked(await storedValue(page, KIT_STORAGE_KEY)).sort();

/** Tab 을 눌러 target(문서에서 지금 포커스보다 뒤)에 포커스가 갈 때까지. 닿으면 true */
async function tabTo(page: Page, target: Locator) {
  for (let i = 0; i < MAX_TABS; i++) {
    if (await target.evaluate((t) => t === document.activeElement)) return true;
    await page.keyboard.press("Tab");
  }
  return target.evaluate((t) => t === document.activeElement);
}

const kitOf = (page: Page) => page.locator(KIT);
const calcOf = (page: Page) => page.locator(CALC);
/** 탭: 접근 이름이 title 로 시작 */
const tabOf = (kit: Locator, title: string) => kit.getByRole("tab", { name: new RegExp(`^${title}`) });
/** 목록: 그 탭의 tabpanel(숨은 목록은 잡히지 않음). 탭을 고른 뒤에 쓴다 */
const listOf = (kit: Locator, title: string) => kit.getByRole("tabpanel", { name: new RegExp(`^${title}`) });
/** 탭을 누르고 그 목록을 돌려준다 */
async function openList(kit: Locator, title: string) {
  await tabOf(kit, title).click();
  await expect(tabOf(kit, title), `${title} 탭 골라짐`).toHaveAttribute("aria-selected", "true");
  return listOf(kit, title);
}
const stageOf = (kit: Locator) => kit.locator("[data-scene]");
const tilesOf = (scope: Locator) => scope.locator("button[aria-pressed]");
const tileOf = (scope: Locator, text: string) => scope.getByRole("button", { name: text, exact: true });
/** 타일 안 보이는 svg: 항목 아이콘, 담으면 체크 아이콘까지 */
const shownSvgs = (tile: Locator) => tile.locator("svg").filter({ visible: true });
/** 포커스 표시 재료: 보이는 outline 인지, box-shadow(Tailwind ring)가 있는지, 둘의 계산값 */
const focusLook = (l: Locator) => l.evaluate((el, transparent) => {
  const s = getComputedStyle(el);
  return {
    outline: s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0 && !new RegExp(transparent).test(s.outlineColor),
    ring: s.boxShadow !== "none",
    key: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} ${s.boxShadow}`,
  };
}, TRANSPARENT.source);

/** 타일을 누르고 aria-pressed 가 pressed 가 되기를 1초까지 기다린다(체크박스 check()·uncheck() 처럼 전제로 쓴다). 타일이 없으면 바로 멈춘다 */
async function toggleTile(tile: Locator, pressed: boolean, label: string) {
  await expect(tile, `${label} 타일`).toHaveCount(1);
  await tile.click();
  await expect(tile, `${label} aria-pressed="${pressed}"`).toHaveAttribute("aria-pressed", String(pressed), { timeout: RESULT_TIMEOUT_MS });
}

/** 목록 진행(#173): 탭 글자 "{done}/{total}", 목록 아래 "{total - done}개 남음". timeout 을 주면 그 시간 안에 */
async function expectProgress(kit: Locator, title: string, done: number, total: number, label: string, timeout?: number) {
  await expect.soft(tabOf(kit, title), `${label}: 탭 글자`).toContainText(new RegExp(`${done}\\s*/\\s*${total}`), { timeout });
  await expect.soft(listOf(kit, title), `${label}: 남은 수`).toContainText(`${total - done}개 남음`, { timeout });
}

const peopleOf = (calc: Locator) => calc.getByRole("spinbutton", { name: PEOPLE, exact: true });
const periodsOf = (calc: Locator) => calc.getByRole("radiogroup", { name: PERIOD, exact: true });
const liveOf = (calc: Locator) => calc.locator('[aria-live="polite"]').first(); // 결과. 장보기 복사 안내(#107)는 그 뒤

/** 기간을 고르고 가구원 수를 넣는다(가구원 수가 마지막 입력) */
async function calculate(calc: Locator, c: Pick<Case, "people" | "period">) {
  await periodsOf(calc).getByRole("radio", { name: c.period, exact: true }).click();
  await peopleOf(calc).fill(c.people);
}

/** live 영역 안에 합계·1인당 글자가 보인다. timeout 을 주면 입력부터 그 시간 안에 */
async function expectResult(calc: Locator, c: Case, timeout?: number) {
  const live = liveOf(calc);
  const label = `${c.people}명·${c.period}`;
  await expect(live.getByText(c.total).first(), `${label} 합계`).toBeVisible({ timeout });
  await expect.soft(live.getByText(c.each).first(), `${label} 1인당 값`).toBeVisible({ timeout });
  await expect.soft(live.getByText(EACH).first(), `${label} "${EACH}" 표시`).toBeVisible({ timeout });
}

// 내용 단언은 expect.soft 라 한 번 실행으로 어긋난 조건을 모두 보여 준다(요소가 있는지 같은 전제만 바로 멈춤)
test.describe.configure({ timeout: TEST_TIMEOUT_MS });

test("가방 영역(#173): 탭 둘(처음 가방)·고른 탭 목록(타일 모델 순서·접근 이름·아이콘, 체크박스 없음), 저장 안내, 목록마다 끝에 항목 출처만 새 탭·확인일", async ({ page }) => {
  await open(page);
  const kit = kitOf(page);
  await expect(kit, "가방 영역(id=kit) 하나").toHaveCount(1);
  await expect.soft(kit.locator('input[type="checkbox"], [role="checkbox"]'), "#kit 안 체크박스").toHaveCount(0);
  await expect(kit.getByRole("tablist"), "tablist 하나").toHaveCount(1);
  await expect.soft(kit.getByRole("tab"), "탭 수").toHaveCount(LISTS.length);
  await expect.soft(tabOf(kit, LISTS[0].title), "처음엔 가방 탭").toHaveAttribute("aria-selected", "true");
  await expect.soft(kit.getByRole("tabpanel"), "보이는 목록 하나").toHaveCount(1);
  for (const { title, items } of LISTS) {
    const list = await openList(kit, title);
    await expect(list, `목록 "${title}"`).toHaveCount(1);
    await expect.soft(kit.getByRole("tabpanel"), `${title}: 보이는 목록 하나`).toHaveCount(1);
    const tiles = tilesOf(list);
    await expect(tiles, `${title}: 타일 수(상대 목록을 품지 않음)`).toHaveCount(items.length);
    for (const [i, it] of items.entries()) {
      const tile = tiles.nth(i);
      await expect.soft(tile, `${it.id}: ${i + 1}번째 타일 접근 이름 = 항목 글자(모델 순서)`).toHaveAccessibleName(it.text);
      await expect.soft(tile, `${it.id}: 처음엔 안 담김`).toHaveAttribute("aria-pressed", "false");
      await expect.soft(tile.locator('svg[aria-hidden="true"]'), `${it.id}: aria-hidden 아이콘`).not.toHaveCount(0);
      await expect.soft(shownSvgs(tile), `${it.id}: 안 담은 타일은 보이는 svg 1개(체크 아이콘 없음)`).toHaveCount(1);
    }

    // 출처: 이 목록 항목(sources)이 가리키는 것만, 모두 마지막 타일 뒤(문서 순서)
    const keys = [...new Set(items.flatMap((it) => it.sources))];
    for (const key of keys) {
      const s = KIT_SOURCES[key];
      const links = list.locator(`a[href="${s.url}"]`);
      await expect.soft(links, `${title} 출처 ${key} 링크`).not.toHaveCount(0);
      for (const a of await links.all()) {
        await expect.soft(a, `출처 ${key} 새 탭`).toHaveAttribute("target", "_blank");
        await expect.soft(a, `출처 ${key} rel`).toHaveAttribute("rel", NOREFERRER);
      }
      await expect.soft(list, `${title} 출처 ${key} 이름`).toContainText(s.name, { useInnerText: true });
      await expect.soft(list, `${title} 출처 ${key} 확인일`).toContainText(s.checkedAt);
    }
    const urls = keys.map((k) => KIT_SOURCES[k].url);
    const early = await list.evaluate((el, urls) => {
      const tiles = el.querySelectorAll("button[aria-pressed]");
      const last = tiles[tiles.length - 1];
      return urls.filter((u) => [...el.querySelectorAll(`a[href="${u}"]`)]
        .some((a) => !last || !(last.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING)));
    }, urls);
    expect.soft(early, `${title}: 마지막 타일보다 앞에 있는 출처 링크`).toEqual([]);
    // KIT_SOURCES 에 있어도 이 목록 항목이 가리키지 않는 출처는 두지 않는다
    const others = await list.evaluate((el, urls) => [...el.querySelectorAll("a[href]")]
      .map((a) => a.getAttribute("href") ?? "").filter((h) => /^https?:/.test(h) && !urls.includes(h)), urls);
    expect.soft(others, `${title}: 항목이 가리키지 않는 바깥 링크`).toEqual([]);
  }
  await expect.soft(kit.getByText(SAVE_NOTE).filter({ visible: true }).first(), "저장 안내").toBeVisible();
});

test("타일 누르기: 1초 안에 aria-pressed=true·탭 1/7(1/8)·남은 수, 체크 아이콘이 보임, 다시 누르면 false·0", async ({ page }) => {
  await open(page);
  const kit = kitOf(page);
  for (const { title, items } of LISTS) {
    const list = await openList(kit, title);
    await expect(list, `목록 "${title}"`).toHaveCount(1);
    const [tile, other] = [tilesOf(list).first(), tilesOf(list).nth(1)];
    await expectProgress(kit, title, 0, items.length, `${title} 처음`);

    await tile.click();
    await expect.soft(tile, `${title} 첫 타일 누름: aria-pressed`).toHaveAttribute("aria-pressed", "true", { timeout: RESULT_TIMEOUT_MS });
    await expectProgress(kit, title, 1, items.length, `${title} 첫 타일 누름`, RESULT_TIMEOUT_MS);
    await expect.soft(shownSvgs(tile), `${title} 담은 타일: 항목 아이콘 + 체크 아이콘`).toHaveCount(2);
    await expect.soft(tile.locator('svg:not([aria-hidden="true"])'), `${title} 담은 타일: 체크 아이콘도 aria-hidden`).toHaveCount(0);
    await expect.soft(shownSvgs(other), `${title} 안 담은 이웃 타일: 체크 아이콘 없음`).toHaveCount(1);

    await tile.click();
    await expect.soft(tile, `${title} 다시 누름: aria-pressed`).toHaveAttribute("aria-pressed", "false", { timeout: RESULT_TIMEOUT_MS });
    await expectProgress(kit, title, 0, items.length, `${title} 다시 누름`, RESULT_TIMEOUT_MS);
    await expect.soft(shownSvgs(tile), `${title} 뺀 타일: 체크 아이콘 사라짐`).toHaveCount(1);
  }
});

test("무대(#173): 가방 탭 첫 줄을 누르면 1초 안에 탭·준비 상태 1/7·data-shown \"0\", 비축 탭이면 data-scene=stock·그 목록 번호", async ({ page }) => {
  const errors = trackErrors(page);
  await open(page);
  const kit = kitOf(page);
  const stage = stageOf(kit);
  await expect(stage, "무대 하나").toHaveCount(1);
  await expect.soft(stage, "처음 장면").toHaveAttribute("data-scene", "bag");
  await expect.soft(stage, "처음 보이는 것 없음").toHaveAttribute("data-shown", "");

  const bag = await openList(kit, LISTS[0].title);
  await tilesOf(bag).first().click();
  await expect.soft(tabOf(kit, LISTS[0].title), "가방 탭 1/7").toContainText(/1\s*\/\s*7/, { timeout: RESULT_TIMEOUT_MS });
  await expect.soft(page.locator("section#readiness"), "준비 상태 1/7").toContainText(/들고 나갈 가방\s*1\s*\/\s*7/, { timeout: RESULT_TIMEOUT_MS });
  await expect.soft(stage, "data-shown 0").toHaveAttribute("data-shown", "0", { timeout: RESULT_TIMEOUT_MS });
  await tilesOf(bag).nth(2).click();
  await expect.soft(stage, "data-shown 0,2").toHaveAttribute("data-shown", "0,2", { timeout: RESULT_TIMEOUT_MS });

  const stock = await openList(kit, LISTS[1].title);
  await expect.soft(stage, "비축 탭: data-scene").toHaveAttribute("data-scene", "stock", { timeout: RESULT_TIMEOUT_MS });
  await expect.soft(stage, "비축 탭: 비축에서 담은 것 없음").toHaveAttribute("data-shown", "");
  await tilesOf(stock).nth(1).click();
  await expect.soft(stage, "비축 탭: data-shown 1").toHaveAttribute("data-shown", "1", { timeout: RESULT_TIMEOUT_MS });
  await openList(kit, LISTS[0].title);
  await expect.soft(stage, "가방 탭으로 돌아오면 bag·0,2").toHaveAttribute("data-shown", "0,2");
  await expect.soft(stage, "가방 탭으로 돌아오면 장면").toHaveAttribute("data-scene", "bag");
  expect.soft(errors, "콘솔 오류").toEqual([]);
});

test("탭 키보드(#173): ←·→ 로 탭을 옮기면 골라지고 포커스, Tab 으로 목록 첫 타일, 탭·타일에 포커스 표시", async ({ page }) => {
  await open(page);
  const kit = kitOf(page);
  const [bagTab, stockTab] = LISTS.map((l) => tabOf(kit, l.title));
  await expect.soft(bagTab, "고른 탭은 Tab 대상").toHaveAttribute("tabindex", "0");
  await expect.soft(stockTab, "고르지 않은 탭은 Tab 대상 아님").toHaveAttribute("tabindex", "-1");
  const before = await focusLook(stockTab);
  await bagTab.focus();
  await page.keyboard.press("ArrowRight");
  await expect(stockTab, "→: 비축 탭 포커스").toBeFocused();
  await expect.soft(stockTab, "→: 비축 탭 골라짐").toHaveAttribute("aria-selected", "true");
  await expect.soft(stageOf(kit), "→: 무대 stock").toHaveAttribute("data-scene", "stock");
  const after = await focusLook(stockTab);
  expect.soft(after.key !== before.key && (after.outline || after.ring), "탭 포커스 표시").toBe(true);
  await page.keyboard.press("ArrowRight"); // 끝에서 처음으로 돈다
  await expect.soft(bagTab, "→(끝): 가방 탭").toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect.soft(stockTab, "←: 비축 탭").toBeFocused();

  const first = tilesOf(listOf(kit, LISTS[1].title)).first();
  const tileBefore = await focusLook(first);
  await page.keyboard.press("Tab");
  await expect(first, "탭에서 Tab: 목록 첫 타일").toBeFocused();
  const tileAfter = await focusLook(first);
  expect.soft(tileAfter.key !== tileBefore.key && (tileAfter.outline || tileAfter.ring), "타일 포커스 표시").toBe(true);
});

test(`기존 저장값 호환: ${KIT_STORAGE_KEY} 에 ${LEGACY_KIT}·war-risk:kit-calc:v1 에 ${LEGACY_CALC} 가 있으면 두 타일 담김·탭 1/7·1/8·계산기 6명·14일, 하이드레이션 오류 없음`, async ({ page }) => {
  const errors = trackErrors(page);
  await open(page);
  await page.evaluate(([k, v, ck, cv]) => {
    localStorage.setItem(k, v);
    localStorage.setItem(ck, cv);
  }, [KIT_STORAGE_KEY, LEGACY_KIT, "war-risk:kit-calc:v1", LEGACY_CALC]);
  await page.reload({ waitUntil: "networkidle" });
  const saved = readChecked(LEGACY_KIT);
  const kit = kitOf(page);
  for (const { title, items } of LISTS) {
    const list = await openList(kit, title);
    await expect(list, `목록 "${title}"`).toHaveCount(1);
    for (const it of items) {
      const pressed = String(saved.includes(it.id));
      await expect.soft(tileOf(list, it.text), `${it.id}: aria-pressed="${pressed}"`).toHaveAttribute("aria-pressed", pressed);
    }
    await expectProgress(kit, title, items.filter((it) => saved.includes(it.id)).length, items.length, title);
  }
  const calc = calcOf(page);
  await expect.soft(peopleOf(calc), "계산기 가구원 수 6").toHaveValue("6");
  await expect.soft(periodsOf(calc).getByRole("radio", { name: "14일 비축", exact: true }), "기간 14일 비축").toHaveAttribute("aria-checked", "true");
  expect.soft(errors, "콘솔 오류(하이드레이션 포함)").toEqual([]);
});

test("계산기: 가구원 수(spinbutton, min 1·max 20)·기간 radiogroup(KIT_PERIODS)·aria-live=polite 결과 영역·계산 기준과 출처", async ({ page }) => {
  await open(page);
  const calc = calcOf(page);
  await expect(calc, "계산기 영역(id=calc) 하나").toHaveCount(1);
  const people = peopleOf(calc);
  await expect(people, `"${PEOPLE}" 입력`).toHaveCount(1);
  await expect.soft(people, "숫자 입력").toHaveAttribute("type", "number");
  await expect.soft(people, "최소 1").toHaveAttribute("min", "1");
  await expect.soft(people, `최대 ${MAX_PEOPLE}`).toHaveAttribute("max", String(MAX_PEOPLE));
  await expect.soft(periodsOf(calc).getByRole("radio"), "기간 선택지(순서·글자)").toHaveText(KIT_PERIODS.map((p) => p.label));

  const live = liveOf(calc);
  await expect(live, "값을 넣기 전부터 aria-live=polite 결과 영역 하나").toHaveCount(1);
  await expect.soft(live.getByRole("spinbutton"), "live 영역 안 가구원 수 입력").toHaveCount(0);
  await expect.soft(live.getByRole("radiogroup"), "live 영역 안 기간 선택").toHaveCount(0);
  await expect.soft(calc.getByText(BASIS).first(), "계산 기준").toBeVisible();
  await expect.soft(live, "계산 기준은 live 영역 밖").not.toContainText(BASIS);
  const sources = calc.locator(Object.values(KIT_SOURCES).map((s) => `a[href="${s.url}"]`).join(", "));
  await expect.soft(sources, "계산 기준 출처 링크").not.toHaveCount(0);
  for (const a of await sources.all()) {
    await expect.soft(a, "계산 기준 출처 새 탭").toHaveAttribute("target", "_blank");
    await expect.soft(a, "계산 기준 출처 rel").toHaveAttribute("rel", NOREFERRER);
  }
});

test("계산: 4명·7일 비축이면 1초 안에 aria-live 영역에 물 84L(약 84kg) · 식량 84끼, 1인당 물 21L · 21끼", async ({ page }) => {
  const errors = trackErrors(page);
  await open(page);
  const calc = calcOf(page);
  await calculate(calc, FOUR_WEEK);
  await expectResult(calc, FOUR_WEEK, RESULT_TIMEOUT_MS);
  await expect.soft(calc.getByText(BAG_NOTE).filter({ visible: true }), "비축 기간에는 가방 안내 없음").toHaveCount(0);
  expect.soft(errors, "콘솔 오류").toEqual([]);
});

test("계산: 1명·3일 가방이면 물 9L(약 9kg) · 식량 9끼, 3일 가방이면 가방 안내·1인당 물 무게, 비축으로 바꾸면 안내 없음", async ({ page }) => {
  const errors = trackErrors(page);
  await open(page);
  const calc = calcOf(page);
  await calculate(calc, ONE_BAG);
  await expectResult(calc, ONE_BAG);
  await expect.soft(calc.getByText(BAG_NOTE).first(), "1명·3일 가방: 가방 안내").toBeVisible();
  // 4명이면 합계 무게(약 36kg)와 1인분 무게(약 9kg)가 달라 1인당 물 무게를 따로 확인할 수 있다
  await calculate(calc, FOUR_BAG);
  await expectResult(calc, FOUR_BAG);
  await expect.soft(calc.getByText(BAG_NOTE).first(), "4명·3일 가방: 가방 안내").toBeVisible();
  await expect.soft(calc.getByText(BAG_WEIGHT).first(), `4명·3일 가방: 1인당 물 무게 "${BAG_WEIGHT}"`).toBeVisible();
  await calculate(calc, FOUR_WEEK);
  await expectResult(calc, FOUR_WEEK);
  await expect.soft(calc.getByText(BAG_NOTE).filter({ visible: true }), "7일 비축으로 바꾸면 가방 안내 없음").toHaveCount(0);
  expect.soft(errors, "콘솔 오류").toEqual([]);
});

test("계산: 가구원 수 0·21·1.5·빈칸이면 안내 문구, live 영역에 L·kg·끼 결과 없음, 바른 값으로 고치면 결과", async ({ page }) => {
  const errors = trackErrors(page);
  await open(page);
  const calc = calcOf(page);
  const live = liveOf(calc);
  await calculate(calc, FOUR_WEEK);
  await expectResult(calc, FOUR_WEEK);
  for (const value of INVALID_PEOPLE) {
    const label = value === "" ? "빈칸" : value;
    await peopleOf(calc).fill(value);
    await expect.soft(calc.getByText(INVALID).first(), `${label}: 안내 문구`).toBeVisible();
    await expect.soft(live.getByText(RESULT_NUMBER).filter({ visible: true }), `${label}: live 영역에 보이는 L·kg·끼 결과`).toHaveCount(0);
    await expect.soft(live, `${label}: live 영역은 DOM 에 남음`).toHaveCount(1);
    await peopleOf(calc).fill(FOUR_WEEK.people);
    await expectResult(calc, FOUR_WEEK);
    await expect.soft(calc.getByText(INVALID).filter({ visible: true }), `${label} 뒤 바른 값: 안내 사라짐`).toHaveCount(0);
  }
  expect.soft(errors, "콘솔 오류(NaN 값 경고 등)").toEqual([]);
});

test("담기 저장: 새로 고쳐도 남음, war-risk:kit:v1 을 지우면 모두 풀림, war-risk:checklist:v1 은 그대로", async ({ page }) => {
  await open(page);
  // 홈 체크리스트에 체크해 둔 상태에서 시작한다
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [CHECKLIST_STORAGE_KEY, CHECKLIST_SEED]);
  await page.reload({ waitUntil: "networkidle" });
  const kit = kitOf(page);
  const pressed = kit.locator('button[aria-pressed="true"]');
  await expect(pressed, "처음에는 담은 타일 없음").toHaveCount(0);

  const picked = [GO_BAG_ITEMS[0], STOCK_ITEMS[STOCK_ITEMS.length - 1]]; // 두 목록에서 하나씩
  // #173: 목록이 탭이라 그 목록 탭을 고른 뒤 누른다
  for (const [i, it] of picked.entries()) {
    await openList(kit, LISTS[i].title);
    await toggleTile(tileOf(kit, it.text), true, it.id);
  }
  await expect.soft.poll(() => storedKitIds(page), `${KIT_STORAGE_KEY}: 담은 id 의 JSON 배열`)
    .toEqual(picked.map((it) => it.id).sort());
  expect.soft(await storedValue(page, CHECKLIST_STORAGE_KEY), `담은 뒤 ${CHECKLIST_STORAGE_KEY} 그대로`).toBe(CHECKLIST_SEED);

  await page.reload({ waitUntil: "networkidle" });
  // 숨은 탭의 타일도 DOM 에 있어 aria-pressed 로 본다
  for (const it of picked) await expect(kit.locator("button[aria-pressed]").filter({ hasText: it.text }), `새로 고친 뒤 ${it.id} 담김 남음`).toHaveAttribute("aria-pressed", "true");
  await expect.soft(pressed, "새로 고친 뒤 담은 수").toHaveCount(picked.length);

  await page.evaluate((k) => localStorage.removeItem(k), KIT_STORAGE_KEY);
  await page.reload({ waitUntil: "networkidle" });
  await expect(pressed, `${KIT_STORAGE_KEY} 를 지우고 새로 고치면 모두 풀림`).toHaveCount(0);
  expect(await storedValue(page, CHECKLIST_STORAGE_KEY), `${CHECKLIST_STORAGE_KEY} 그대로`).toBe(CHECKLIST_SEED);
});

test("담기·계산하는 동안 네트워크 요청 0건", async ({ page }) => {
  await open(page);
  const requests: string[] = [];
  page.on("request", (r) => {
    if (!DEV_ONLY.test(r.url()) && !FONT_FILE.test(r.url())) requests.push(`${r.method()} ${r.url()}`);
  });
  const kit = kitOf(page);
  for (const { title } of LISTS) await toggleTile(tilesOf(await openList(kit, title)).first(), true, `${title} 첫`);
  await toggleTile(tilesOf(await openList(kit, LISTS[0].title)).first(), false, `${LISTS[0].title} 첫`);
  const calc = calcOf(page);
  for (const c of [FOUR_WEEK, ONE_BAG]) {
    await calculate(calc, c);
    await expectResult(calc, c);
  }
  await peopleOf(calc).fill(INVALID_PEOPLE[0]);
  await expect(calc.getByText(INVALID).first()).toBeVisible();
  // 기다릴 사건이 없어(요청이 없어야 정상) 시간으로 기다린다
  await page.waitForTimeout(LATE_REQUEST_MS);
  expect(requests, "담기·계산 중 보낸 요청").toEqual([]);
});

test("키보드: 탭마다 Tab 으로 그 목록 타일을 모델 순서로 옮겨 다니며 포커스 표시, Space 로 담기, Enter·Space 로 빼고 담기", async ({ page }) => {
  await open(page);
  const kit = kitOf(page);
  const unmarked: string[] = [];
  for (const { title, items } of LISTS) {
    // #173: 두 목록이 탭이라 탭마다 본다. 탭에서 Tab 으로 첫 타일에 들어간다
    await openList(kit, title);
    const tiles = tilesOf(listOf(kit, title));
    await expect(tiles, `${title}: 타일 수`).toHaveCount(items.length);
    await tabOf(kit, title).focus();
    for (const [i, it] of items.entries()) {
      const tile = tiles.nth(i);
      const before = await focusLook(tile);
      expect(await tabTo(page, tile), `Tab 으로 ${it.id}`).toBe(true);
      const after = await focusLook(tile);
      if (!(after.key !== before.key && (after.outline || after.ring))) unmarked.push(it.id);
      await page.keyboard.press("Space");
      await expect.soft(tile, `Space 로 ${it.id} 담기`).toHaveAttribute("aria-pressed", "true");
    }
  }
  expect.soft(unmarked, "Tab 으로 왔는데 포커스 표시(outline 또는 box-shadow)가 생기지 않은 타일").toEqual([]);
  const all = [...GO_BAG_ITEMS, ...STOCK_ITEMS];
  await expect.soft.poll(() => storedKitIds(page), "모두 담은 뒤 저장값").toEqual(all.map((it) => it.id).sort());
  const last = tilesOf(listOf(kit, LISTS[1].title)).last();
  for (const [key, pressed] of [["Enter", "false"], ["Enter", "true"], ["Space", "false"]]) {
    await page.keyboard.press(key);
    await expect.soft(last, `마지막 타일에서 ${key} → aria-pressed="${pressed}"`).toHaveAttribute("aria-pressed", pressed);
  }
});

test("홈 체크리스트 카드(ActionGuide)에 /emergency#kit 링크 하나, 누르면 같은 탭에서 가방 영역", async ({ page }) => {
  await page.setViewportSize({ width: WIDE, height: HEIGHT });
  await page.goto("/");
  const more = page.getByRole("button", { name: GUIDE_BUTTON, exact: true });
  await expect(more, "홈 체크리스트 카드(점수 데이터가 들어와야 나옴)").toBeVisible({ timeout: DATA_TIMEOUT_MS });
  const card = more.locator("xpath=ancestor::*[.//input[@type='checkbox']][1]");
  const link = card.locator(`a[href="${HOME_LINK}"]`);
  await expect(link, `체크리스트 카드 안 ${HOME_LINK} 링크`).toHaveCount(1);
  await expect.soft(link, "링크 접근 이름").toHaveAccessibleName(/\S/);
  await link.click();
  await expect(page, `같은 탭에서 ${HOME_LINK}`).toHaveURL(new RegExp(`${HOME_LINK}$`), { timeout: NAV_TIMEOUT_MS });
  await expect(kitOf(page), "가방 영역이 화면 안").toBeInViewport({ timeout: NAV_TIMEOUT_MS });
});

for (const width of WIDTHS) {
  const wide = width >= MD;
  const phone = width < PHONE_MAX_PX;
  test(`${width}px: 담기·계산 상태에서 가로 넘침 없음·콘솔 오류 0건, 무대가 목록 ${phone ? "위" : "왼쪽"}·타일 ${TILE_COLUMNS[width]}열·높이 ${TILE_MIN_HEIGHT}px 이상, 계산기 입력과 결과 ${wide ? "한 줄" : "위아래"}`, async ({ page }, info) => {
    const errors = trackErrors(page);
    await open(page, width);
    const kit = kitOf(page);
    const calc = calcOf(page);
    for (const { title } of LISTS) {
      const list = await openList(kit, title);
      await toggleTile(tilesOf(list).first(), true, `${title} 첫`);
      await settle(page);
      await expectNoOverflow(page, `${title} 담기`);
      // #173: 860px 미만은 무대가 목록 위, 이상은 무대가 목록 왼쪽(세로 범위가 겹침)
      const [stage, panel] = await Promise.all([box(stageOf(kit)), box(list)]);
      if (phone) expect.soft(panel.y, `${title}: 목록이 무대 아래`).toBeGreaterThanOrEqual(stage.bottom - TOLERANCE_PX);
      else {
        expect.soft(sameLine(stage, panel), `${title}: 무대와 목록 한 줄`).toBe(true);
        expect.soft(panel.x, `${title}: 목록이 무대 오른쪽`).toBeGreaterThanOrEqual(stage.right - TOLERANCE_PX);
      }
      const tiles = await Promise.all((await tilesOf(list).all()).map(box));
      // 열 수 = 첫 타일과 같은 줄(세로 범위가 겹침)에 놓인 타일 수
      expect.soft(tiles.filter((t) => sameLine(t, tiles[0])).length, `${title}: 타일 열 수`).toBe(TILE_COLUMNS[width]);
      expect.soft(tiles.map((t) => t.height).filter((h) => h < TILE_MIN_HEIGHT), `${title}: 높이 ${TILE_MIN_HEIGHT}px 미만 타일`).toEqual([]);
    }

    for (const c of [MAX_TWO_WEEKS, MAX_BAG]) {
      const label = `${c.people}명·${c.period}`;
      await calculate(calc, c);
      await expectResult(calc, c);
      await settle(page);
      await expectNoOverflow(page, label);
      const [people, periods, result] = await Promise.all([peopleOf(calc), periodsOf(calc), liveOf(calc)].map(box));
      // 입력 묶음(가구원 수·기간)의 범위. 둘을 위아래로 두든 옆으로 두든 된다
      const inputs = {
        top: Math.min(people.y, periods.y),
        bottom: Math.max(people.bottom, periods.bottom),
        right: Math.max(people.right, periods.right),
      };
      if (wide) {
        expect.soft(result.y < inputs.bottom && inputs.top < result.bottom, `${label}: 입력과 결과 한 줄`).toBe(true);
        expect.soft(result.x, `${label}: 결과가 입력 오른쪽`).toBeGreaterThanOrEqual(inputs.right - TOLERANCE_PX);
      } else {
        expect.soft(result.y, `${label}: 결과가 입력 아래`).toBeGreaterThanOrEqual(inputs.bottom - TOLERANCE_PX);
      }
    }
    await info.attach(`${width}px`, { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });

    await peopleOf(calc).fill("");
    await expect(calc.getByText(INVALID).first(), "빈칸 안내").toBeVisible();
    await settle(page);
    await expectNoOverflow(page, "빈칸 안내");
    expect.soft(errors, "콘솔 오류(하이드레이션 포함)").toEqual([]);
  });
}

// ── 이슈 #106(1-7) 계산기 입력: −/+ 버튼·기간 칩·입력 저장. 계약은 머리 주석 "계산기 영역" ──
const CALC_KEY = "war-risk:kit-calc:v1"; // 인수 조건 글자 그대로(kit.ts KIT_CALC_STORAGE_KEY 와 같은지는 kit.test.ts 가 본다)
const DEC = "가구원 수 줄이기";
const INC = "가구원 수 늘리기";
const TARGET_MIN_PX = 44; // −/+ 버튼 가로·세로 최소(plan.md 7-8)
const CHIP_MIN_PX = 40; // 기간 칩 높이 최소
const LATE_SAVE_MS = 1_000; // 잘못된 값이 늦게(디바운스) 저장되지 않는지 볼 때 기다리는 시간
const CALC_TRANSPARENT = /^transparent$|^rgba\([^)]*,\s*0\)$|\/\s*0\)$/; // 계산된 색이 완전 투명(footer.spec.ts 와 같음)
const WEEK_PER_PERSON = 21; // 1인 7일 물 21L·21끼
/** n명·7일 비축 결과 글자 */
const week = (n: number): Case => ({
  people: String(n),
  period: "7일 비축",
  total: `물 ${n * WEEK_PER_PERSON}L(약 ${n * WEEK_PER_PERSON}kg) · 식량 ${n * WEEK_PER_PERSON}끼`,
  each: `물 ${WEEK_PER_PERSON}L · ${WEEK_PER_PERSON}끼`,
});
const FOUR_TWO_WEEKS: Case = { people: "4", period: "14일 비축", total: "물 168L(약 168kg) · 식량 168끼", each: "물 42L · 42끼" };
const SIX_TWO_WEEKS: Case = { people: "6", period: "14일 비축", total: "물 252L(약 252kg) · 식량 252끼", each: "물 42L · 42끼" }; // 인수 조건
const SIX_TWO_WEEKS_SAVED = { people: 6, period: "stock14" }; // 인수 조건 저장값(다른 키 없음)
// 깨졌거나 범위 밖인 저장값: 한 칸만 틀려도 통째로 기본값(4명·7일 비축)
const BAD_SAVED = [
  { label: "JSON 아님", raw: "{people:6" },
  { label: "people 0", raw: '{"people":0,"period":"stock14"}' },
  { label: 'period "x"', raw: '{"people":6,"period":"x"}' },
];

/** −/+ 버튼. 하나씩이 아니면 바로 멈춘다(없는 버튼 클릭이 테스트 제한 시간까지 기다리지 않게) */
async function steppersOf(calc: Locator) {
  const dec = calc.getByRole("button", { name: DEC, exact: true });
  const inc = calc.getByRole("button", { name: INC, exact: true });
  await expect(dec, `"${DEC}" 버튼 하나`).toHaveCount(1);
  await expect(inc, `"${INC}" 버튼 하나`).toHaveCount(1);
  return { dec, inc };
}
const chipOf = (calc: Locator, label: string) => periodsOf(calc).getByRole("radio", { name: label, exact: true });
/** CALC_KEY 저장값: JSON 이면 읽은 값, 아니면 원문(깨진 값도 실패 메시지에 그대로 보이게) */
async function storedCalc(page: Page): Promise<unknown> {
  const raw = await storedValue(page, CALC_KEY);
  try {
    return JSON.parse(raw ?? "null");
  } catch {
    return raw;
  }
}
/** 칸 값·고른 칩(aria-checked)·live 합계가 c 와 같다. 새로 고친 뒤 저장값은 마운트 뒤에 들어오므로 기다린다 */
async function expectInputs(calc: Locator, c: Case, label: string) {
  await expect.soft(peopleOf(calc), `${label}: 가구원 수 ${c.people}`).toHaveValue(c.people);
  await expect.soft(chipOf(calc, c.period), `${label}: 기간 ${c.period}`).toHaveAttribute("aria-checked", "true");
  await expect.soft(liveOf(calc).getByText(c.total).first(), `${label}: ${c.total}`).toBeVisible();
}
/** 지금 포커스한 요소의 포커스 표시: 보이는 outline 또는 box-shadow(Tailwind ring). footer.spec.ts 와 같은 판정 */
const focusRingShown = (page: Page) => page.evaluate((transparent) => {
  const el = document.activeElement;
  if (!el) return false;
  const s = getComputedStyle(el);
  const outline = s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0 && !new RegExp(transparent).test(s.outlineColor);
  return outline || s.boxShadow !== "none";
}, CALC_TRANSPARENT.source);

test("−/+ 버튼: #calc 안 가구원 수 줄이기·늘리기 하나씩, 그 사이에 spinbutton 가구원 수, 아이콘 svg 는 aria-hidden, live 영역 밖", async ({ page }) => {
  await open(page);
  const calc = calcOf(page);
  const { dec, inc } = await steppersOf(calc);
  const [d, p, i] = await Promise.all([dec, peopleOf(calc), inc].map(box));
  expect.soft(sameLine(d, p) && sameLine(p, i), "줄이기·숫자 칸·늘리기가 한 줄").toBe(true);
  expect.soft(p.x, "숫자 칸이 줄이기 오른쪽").toBeGreaterThanOrEqual(d.right - TOLERANCE_PX);
  expect.soft(i.x, "늘리기가 숫자 칸 오른쪽").toBeGreaterThanOrEqual(p.right - TOLERANCE_PX);
  for (const [name, button] of [[DEC, dec], [INC, inc]] as const) {
    await expect.soft(button.locator("svg"), `${name}: 아이콘 svg 하나`).toHaveCount(1);
    await expect.soft(button.locator('svg[aria-hidden="true"]'), `${name}: 아이콘 aria-hidden="true"`).toHaveCount(1);
  }
  await expect.soft(liveOf(calc).getByRole("button", { name: /^가구원 수 (?:줄이기|늘리기)$/ }), "live 영역 안 −/+ 버튼").toHaveCount(0);
});

test("−/+: 4명·7일 비축에서 늘리기 한 번이면 1초 안에 칸 값 5·물 105L(약 105kg) · 식량 105끼, 줄이기면 다시 84L", async ({ page }) => {
  const errors = trackErrors(page);
  await open(page);
  const calc = calcOf(page);
  const { dec, inc } = await steppersOf(calc);
  await calculate(calc, FOUR_WEEK);
  await expectResult(calc, FOUR_WEEK);
  await inc.click();
  await expect(peopleOf(calc), "늘리기 뒤 칸 값").toHaveValue("5", { timeout: RESULT_TIMEOUT_MS });
  await expectResult(calc, week(5), RESULT_TIMEOUT_MS);
  await dec.click();
  await expect(peopleOf(calc), "줄이기 뒤 칸 값").toHaveValue(FOUR_WEEK.people);
  await expectResult(calc, FOUR_WEEK);
  expect.soft(errors, "콘솔 오류").toEqual([]);
});

test("−/+ 끝값: 1명 줄이기·20명 늘리기는 aria-disabled=true, Enter·Space·클릭해도 값 그대로, 포커스는 그 버튼에 남음", async ({ page }) => {
  await open(page);
  const calc = calcOf(page);
  const people = peopleOf(calc);
  const { dec, inc } = await steppersOf(calc);
  await expect.soft(dec, "4명: 줄이기는 비활성 아님").not.toHaveAttribute("aria-disabled", "true");
  await expect.soft(inc, "4명: 늘리기는 비활성 아님").not.toHaveAttribute("aria-disabled", "true");
  const edges = [
    { name: DEC, button: dec, other: inc, start: "2", edge: "1" },
    { name: INC, button: inc, other: dec, start: String(MAX_PEOPLE - 1), edge: String(MAX_PEOPLE) },
  ];
  for (const { name, button, other, start, edge } of edges) {
    // 키보드로 끝값에 닿게 한다(disabled 로 만들면 이때 브라우저가 포커스를 버린다)
    await people.fill(start);
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(people, `${start}명에서 ${name}`).toHaveValue(edge);
    await expect.soft(button, `${edge}명: ${name} aria-disabled`).toHaveAttribute("aria-disabled", "true");
    await expect.soft(other, `${edge}명: 반대쪽 버튼은 비활성 아님`).not.toHaveAttribute("aria-disabled", "true");
    for (const key of ["Enter", "Space"]) {
      await page.keyboard.press(key);
      await expect.soft(people, `${edge}명에서 ${name} ${key}: 값 그대로`).toHaveValue(edge);
      await expect.soft(button, `${edge}명에서 ${name} ${key}: 포커스 그대로`).toBeFocused();
    }
    await button.click({ force: true }); // aria-disabled 라 Playwright 는 force 없이 누르지 않는다
    await expect.soft(people, `${edge}명에서 ${name} 클릭: 값 그대로`).toHaveValue(edge);
  }
});

test("−/+ 맞추기: 잘못된 값에서 누르면 1~20 안으로(빈칸 + → 1, 21 − → 20, 25 − → 20, 1.5 + → 2, 1.5 − → 1), 안내가 사라지고 결과", async ({ page }) => {
  await open(page);
  const calc = calcOf(page);
  const live = liveOf(calc);
  const { dec, inc } = await steppersOf(calc);
  const cases = [
    { value: "", button: inc, sign: "+", to: 1 }, // 빈칸·0·음수 → 1
    { value: "21", button: dec, sign: "−", to: 20 }, // 21 이상 → 20
    { value: "25", button: dec, sign: "−", to: 20 }, // 한 칸 줄인 24 가 아니다
    { value: "1.5", button: inc, sign: "+", to: 2 }, // 소수 → 누른 방향의 정수
    { value: "1.5", button: dec, sign: "−", to: 1 },
  ];
  for (const { value, button, sign, to } of cases) {
    const shown = value === "" ? "빈칸" : value;
    await peopleOf(calc).fill(value);
    await expect.soft(calc.getByText(INVALID).first(), `${shown}: 안내 문구`).toBeVisible();
    await expect.soft(live.getByText(RESULT_NUMBER).filter({ visible: true }), `${shown}: live 영역에 보이는 L·kg·끼 결과`).toHaveCount(0);
    await button.click();
    await expect.soft(peopleOf(calc), `${shown} 에서 ${sign}: 칸 값`).toHaveValue(String(to));
    await expect.soft(live.getByText(week(to).total).first(), `${shown} 에서 ${sign}: 결과 ${week(to).total}`).toBeVisible();
    await expect.soft(calc.getByText(INVALID).filter({ visible: true }), `${shown} 에서 ${sign}: 안내 사라짐`).toHaveCount(0);
  }
});

test("기간 칩: 누르면 그 칩만 aria-checked=true, 1초 안에 결과가 바뀜(4명 14일 168L → 3일 36L → 7일 84L)", async ({ page }) => {
  await open(page);
  const calc = calcOf(page);
  await calculate(calc, FOUR_WEEK);
  for (const c of [FOUR_TWO_WEEKS, FOUR_BAG, FOUR_WEEK]) {
    await chipOf(calc, c.period).click();
    await expect.soft(chipOf(calc, c.period), `${c.period}: aria-checked`).toHaveAttribute("aria-checked", "true");
    for (const p of KIT_PERIODS.filter((p) => p.label !== c.period)) {
      await expect.soft(chipOf(calc, p.label), `${c.period} 누른 뒤 ${p.label}`).not.toHaveAttribute("aria-checked", "true");
    }
    await expectResult(calc, c, RESULT_TIMEOUT_MS);
  }
});

test("입력 저장: 처음은 4명·7일 비축, 6명·14일 비축이면 war-risk:kit-calc:v1 = {people:6, period:stock14}·새로 고쳐도 그대로, 빈칸은 저장 안 함, 깨진·범위 밖 저장값은 4명·7일 비축", async ({ page }) => {
  await open(page);
  const calc = calcOf(page);
  await expectInputs(calc, FOUR_WEEK, "처음 열 때(저장값 없음)");

  await calculate(calc, SIX_TWO_WEEKS);
  await expectResult(calc, SIX_TWO_WEEKS);
  await expect.soft.poll(() => storedCalc(page), `${CALC_KEY} 저장값(두 키만)`).toEqual(SIX_TWO_WEEKS_SAVED);
  await page.reload({ waitUntil: "networkidle" });
  await expectInputs(calc, SIX_TWO_WEEKS, "새로 고친 뒤");

  await peopleOf(calc).fill("");
  await expect(calc.getByText(INVALID).first(), "빈칸 안내").toBeVisible();
  await page.waitForTimeout(LATE_SAVE_MS); // 기다릴 사건이 없어(저장하지 않아야 정상) 시간으로 기다린다
  expect.soft(await storedCalc(page), "빈칸은 저장하지 않음(마지막 바른 값 그대로)").toEqual(SIX_TWO_WEEKS_SAVED);
  await page.reload({ waitUntil: "networkidle" });
  await expectInputs(calc, SIX_TWO_WEEKS, "빈칸에서 새로 고친 뒤(마지막 바른 값)");

  for (const { label, raw } of BAD_SAVED) {
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [CALC_KEY, raw]);
    await page.reload({ waitUntil: "networkidle" });
    await expectInputs(calc, FOUR_WEEK, `저장값 ${label}`);
  }
});

test("키보드: Tab 순서 줄이기 → 숫자 칸 → 늘리기 → 기간 칩, 포커스 표시가 보임, Enter·Space 로 −/+ 동작", async ({ page }) => {
  await open(page);
  const calc = calcOf(page);
  const { dec, inc } = await steppersOf(calc);
  await calculate(calc, FOUR_WEEK);
  await dec.focus();
  await page.keyboard.press("Tab");
  await expect.soft(peopleOf(calc), "줄이기 다음 Tab: 숫자 칸").toBeFocused();
  await page.keyboard.press("Tab");
  await expect.soft(inc, "숫자 칸 다음 Tab: 늘리기").toBeFocused();
  expect.soft(await focusRingShown(page), "늘리기 포커스 표시").toBe(true);
  await page.keyboard.press("Tab");
  const onChip = await periodsOf(calc).getByRole("radio").evaluateAll((radios) => radios.some((r) => r === document.activeElement));
  expect.soft(onChip, "늘리기 다음 Tab: 기간 칩").toBe(true);
  expect.soft(await focusRingShown(page), "기간 칩 포커스 표시").toBe(true);
  for (let n = 0; n < 3; n++) await page.keyboard.press("Shift+Tab"); // 칩 → 늘리기 → 숫자 칸 → 줄이기
  await expect.soft(dec, "Shift+Tab 세 번: 줄이기").toBeFocused();
  expect.soft(await focusRingShown(page), "줄이기 포커스 표시").toBe(true);

  // 4 → 5 → 6 → 5 → 4
  const presses = [[inc, INC, "Enter", "5"], [inc, INC, "Space", "6"], [dec, DEC, "Enter", "5"], [dec, DEC, "Space", "4"]] as const;
  for (const [button, name, key, value] of presses) {
    await button.focus();
    await page.keyboard.press(key);
    await expect.soft(peopleOf(calc), `${name} ${key}: ${value}명`).toHaveValue(value);
  }
  await expectResult(calc, FOUR_WEEK);
});

test("입력·저장하는 동안 네트워크 요청 0건(−/+·기간 칩·숫자 칸·잘못된 값 맞추기)", async ({ page }) => {
  await open(page);
  const calc = calcOf(page);
  const { dec, inc } = await steppersOf(calc);
  const requests: string[] = [];
  page.on("request", (r) => {
    if (!DEV_ONLY.test(r.url()) && !FONT_FILE.test(r.url())) requests.push(`${r.method()} ${r.url()}`);
  });
  await inc.click();
  await dec.click();
  await chipOf(calc, FOUR_TWO_WEEKS.period).click();
  await expectResult(calc, FOUR_TWO_WEEKS);
  await peopleOf(calc).fill("");
  await expect(calc.getByText(INVALID).first(), "빈칸 안내").toBeVisible();
  await inc.click(); // 빈칸 → 1
  await expect(peopleOf(calc), "빈칸에서 늘리기").toHaveValue("1");
  await expect.soft.poll(() => storedCalc(page), "저장까지 기다림").toEqual({ people: 1, period: "stock14" });
  // 기다릴 사건이 없어(요청이 없어야 정상) 시간으로 기다린다
  await page.waitForTimeout(LATE_REQUEST_MS);
  expect(requests, "입력·저장 중 보낸 요청").toEqual([]);
});

for (const width of WIDTHS) {
  const wide = width >= MD;
  test(`${width}px: −/+ 44×44px·기간 칩 높이 40px 이상, 20명·14일 결과가 입력(−/+ 포함) ${wide ? "오른쪽 한 줄" : "아래"}·가로 넘침 없음, 저장값(6명·14일)으로 열어도 콘솔 오류(하이드레이션 포함) 0건`, async ({ page }) => {
    const errors = trackErrors(page);
    await open(page, width);
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [CALC_KEY, JSON.stringify(SIX_TWO_WEEKS_SAVED)]);
    await page.reload({ waitUntil: "networkidle" });
    const calc = calcOf(page);
    const { dec, inc } = await steppersOf(calc);
    await expect.soft(peopleOf(calc), "저장값(6명)으로 열림").toHaveValue(SIX_TWO_WEEKS.people);
    for (const [name, button] of [[DEC, dec], [INC, inc]] as const) {
      const b = await box(button);
      expect.soft(b.width, `${name} 가로`).toBeGreaterThanOrEqual(TARGET_MIN_PX);
      expect.soft(b.height, `${name} 세로`).toBeGreaterThanOrEqual(TARGET_MIN_PX);
    }
    for (const p of KIT_PERIODS) {
      expect.soft((await box(chipOf(calc, p.label))).height, `칩 "${p.label}" 높이`).toBeGreaterThanOrEqual(CHIP_MIN_PX);
    }

    await calculate(calc, MAX_TWO_WEEKS);
    await expectResult(calc, MAX_TWO_WEEKS);
    await settle(page);
    await expectNoOverflow(page, `${MAX_TWO_WEEKS.people}명·${MAX_TWO_WEEKS.period}`);
    const inputs = await Promise.all([dec, peopleOf(calc), inc, periodsOf(calc)].map(box));
    const result = await box(liveOf(calc));
    const top = Math.min(...inputs.map((b) => b.y));
    const bottom = Math.max(...inputs.map((b) => b.bottom));
    const right = Math.max(...inputs.map((b) => b.right));
    if (wide) {
      expect.soft(result.y < bottom && top < result.bottom, "입력과 결과 한 줄").toBe(true);
      expect.soft(result.x, "결과가 입력 오른쪽").toBeGreaterThanOrEqual(right - TOLERANCE_PX);
    } else {
      expect.soft(result.y, "결과가 입력 아래").toBeGreaterThanOrEqual(bottom - TOLERANCE_PX);
    }
    expect.soft(errors, "콘솔 오류(하이드레이션 포함)").toEqual([]);
  });
}
