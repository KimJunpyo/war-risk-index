import { expect, test, type Locator, type Page } from "@playwright/test";
import { KIT_BOUGHT_STORAGE_KEY, KIT_CALC_STORAGE_KEY, KIT_SOURCES, type KitSourceKey, MAX_PEOPLE } from "../src/entities/guide/model/kit";
import { itemText, shoppingList, shoppingText } from "../src/entities/guide/model/shopping";

// 이슈 #107(1-8), #172(v9 품목으로 바꿈), #175(영수증·산 표시·물·식량 막대·공유) /emergency#calc 장보기 목록 실측. 기준 화면 폭(360·768·1080·1440)
// 목록 줄과 복사 글자는 이슈 #102(1-3) 모델(shopping.ts shoppingList·shoppingText)과 비교하고, 인수 조건의 글자는 그대로 쓴다.
// 계산기 입력·결과는 emergency-kit.spec.ts, 명도 대비는 contrast.spec.ts 의 장보기·산 표시·복사 상태,
// llms.txt 는 tests/test_m17_shopping_list_llms.py, 복사 아이콘 고지는 tests/test_m17_shopping_icons.py.
// 클립보드·공유: Playwright 의 클립보드 권한은 Firefox·WebKit 이 달라 실제 클립보드를 읽지 않는다. addInitScript 로
// navigator.clipboard·navigator.share 를 바꿔 받은 글자를 기록한다. 메모 앱에 붙여 넣어 줄바꿈 보기·휴대폰 공유 창은 이슈의 [수동] 항목
//
// 화면 선택자 계약 (구현은 이 계약을 따른다. emergency-kit.spec.ts "계산기 영역" 계약 위에 더한다)
// - (#175 명세 변경) 장보기 영역: #calc 안 접근 이름이 정확히 "장보기 목록"인 region(aria-labelledby 로 이름을 단 section) 하나.
//   결과 live 영역(#calc 안 첫 aria-live="polite")과 서로 품지 않는다. md 미만은 결과 아래, md 이상은 입력 오른쪽·결과 아래(plan.md 7-7)
//   가구원 수가 잘못된 값(0·21·1.5·빈칸)이면 장보기 영역·버튼이 보이지 않고, 바른 값으로 고치면 다시 보인다
// - (#175 명세 변경) 묶음 제목은 장보기 영역 안 h3(묶음 순서 그대로). 영역 안 h3 는 묶음 제목뿐이다
// - 줄: 품목마다 button[aria-pressed] 하나(묶음·품목 순서). 글자에 itemText 글자(공백·기호 그대로, 이름·수량을 다른 요소로 나눠도 글자는 이대로).
//   예 물 "2L 생수 6병 묶음 {팩}팩({병}병, 약 {kg}kg)", "참치캔(손으로 따는 캔) 15캔(1캔 여유) · 3캔 묶음 5개"
//   - 산 표시(#175): 누르면 1초 안에 aria-pressed 가 바뀐다. 안 샀거나 모자라면 지금 필요한 판매 단위 수를 저장하고 다 산 것(true),
//     다 산 것을 누르면 지운다(false). 저장은 localStorage KIT_BOUGHT_STORAGE_KEY(shopping.ts readBought·toggleBought 형식), 새로 고쳐도 남는다.
//     저장된 수가 지금 필요한 수보다 적으면 aria-pressed="false"이고 줄 글자에 "{필요}개 중 {산}개 샀음". 깨진 저장값은 아무것도 안 산 상태(콘솔 오류 없음)
//   - "산 표시는 이 브라우저에만 남습니다" 글자
//   - 목록 아래 조리용 물 안내("데우기·설거지 물은 따로" 글자)와 기준 문구(list.memo)
// - 막대(#175): 장보기 영역 안 role="img" 둘. 물 접근 이름 "물 {필요}L 중 {산}L 준비", 식량 접근 이름이 "식량 {필요}끼 중 {산}끼 준비"로 시작
//   (산 L·끼는 shopping.ts readiness, 끼는 반올림)
// - 우리 집 준비 상태(section#readiness) 장보기 칸: "{품목 수}개 중 {다 산 품목 수}개 삼"
// - 3일 가방: 보이는 글자 순서가 "가방에 넣을 몫" → 가방 몫(500mL 생수·참치캔·견과 줄) → "집에 둘 몫"
//   → 집 몫("{팩}팩({병}병, 약 {kg}kg)"). 국민안전24 "2~3일분" 안내와 "7일 비축" 겹침 안내가 있고, 가스레인지·비축에만 있는 품목 이름은 없다
// - 출처: 비축이면 KIT_SOURCES.maff, 3일 가방이면 mois-emergency·maff-carry 의 a[href=url](target="_blank", rel 에 noreferrer)와 확인일.
//   장보기 영역 안 링크는 모두 maff.go.jp·safekorea.go.kr(하위 도메인 포함)이고, 보이는 글자·복사 글자에 숫자 뒤 "원"(가격)이 없다
// - (#175 명세 변경) 버튼: 장보기 영역 안 접근 이름이 정확히 "문자·카톡으로 보내기"·"목록 복사"인 button 하나씩, 4폭에서 높이 44px 이상.
//   복사 버튼 안의 아이콘 svg 하나는 aria-hidden="true"(그림 widgets/emergency-kit/ui/shopping-icons.tsx, lucide copy)
//   - 목록 복사: navigator.clipboard.writeText(shoppingText(지금 가구원 수, 지금 기간 id)) 한 번. navigator.clipboard 는 누를 때 읽는다
//   - 보내기: navigator.share 가 있으면 navigator.share({ text: 같은 글자 }) 한 번. 취소(AbortError)면 아무것도 하지 않는다(안내·복사 없음).
//     navigator.share 가 없으면 목록 복사와 똑같이 동작한다
//   - 안내: 장보기 영역 안 aria-live="polite" 요소 하나. 누르기 전부터 DOM 에 있고 글자는 비어 있다. 복사 성공이면 1초 안에 COPIED,
//     writeText 가 거절(reject)되거나 navigator.clipboard 가 없으면 1초 안에 COPY_FAILED(다른 복사 방법으로 대신하지 않는다). 콘솔 오류 없음
// - 목록을 보고 산 표시·공유·복사하는 동안 네트워크 요청 0건(지연 로딩 청크 포함)
// - 키보드: Tab 으로 줄에 목록 순서대로 닿고 Enter·Space 로 산 표시를 바꾼다
const WIDTHS = [360, 768, 1080, 1440];
const HEIGHT = 900;
const MD = 768;
const WIDE = 1440; // 폭과 무관한 동작은 한 폭에서만 본다
const TOLERANCE_PX = 1;
const TEST_TIMEOUT_MS = 60_000; // 개발 서버 첫 컴파일이 길 때가 있어 기본(30초)보다 길게
const RESULT_TIMEOUT_MS = 1_000; // 입력·누름부터 목록·안내가 보이기까지 한도(인수 조건 "1초 안에")
const LATE_REQUEST_MS = 1_000; // 복사 뒤 늦게 나가는 요청까지 기다리는 시간
const TARGET_MIN_PX = 44; // 복사 버튼 높이 최소(plan.md 7-8)

const PATH = "/emergency";
const CALC = "#calc";
const PEOPLE = "가구원 수";
const PERIOD = "기간";
const INC = "가구원 수 늘리기";
const POLITE = '[aria-live="polite"]';
const REGION = "장보기 목록"; // 장보기 영역(region) 접근 이름(#175)
const COPY = "목록 복사";
const SHARE = "문자·카톡으로 보내기";
const BOUGHT_NOTE = "산 표시는 이 브라우저에만 남습니다";
const READINESS = "section#readiness";
const COPIED = "복사했습니다";
const COPY_FAILED = "복사하지 못했습니다. 목록을 길게 눌러 직접 복사해 주세요.";
const COOKING_NOTE = "데우기·설거지 물은 따로";
const MEMO = "묶음별 수량은 이 사이트가 정한 기준입니다"; // 기준 문구(list.memo) 끝 문장
const BAG_SHARE = "가방에 넣을 몫";
const HOME_SHARE = "집에 둘 몫";
const BAG_NOTES = ["2~3일분", "7일 비축"]; // 국민안전24 생존배낭 안내, 7일 비축과 겹침 안내
const INVALID_PEOPLE = ["0", "21", "1.5", ""]; // emergency-kit.spec.ts 와 같은 잘못된 값
const PRICE = /\d\s*원/; // 숫자 뒤 "원"(가격)
const LINK_DOMAINS = ["maff.go.jp", "safekorea.go.kr"];
const NOREFERRER = /(^|\s)noreferrer(\s|$)/;
// 개발 서버 도구(오류 오버레이·devtools 의 /__nextjs_*)와 HMR 요청은 운영에 없어 세지 않는다
const DEV_ONLY = /\/(?:__nextjs|_next\/webpack-hmr)/;
// 한글 글꼴(woff2)은 화면에 새 글자가 나올 때 그 조각을 받는다. 사이트 정적 파일이라 "입력이 밖으로 안 나감" 검사에서 뺀다(#142)
const FONT_FILE = /\/_next\/static\/media\/[^/?]+\.woff2(?:\?|$)/;

type Input = { people: number; period: string; id: string }; // period: 기간 칩 글자, id: KIT_PERIODS id
const FOUR_WEEK: Input = { people: 4, period: "7일 비축", id: "stock7" };
const FIVE_WEEK: Input = { people: 5, period: "7일 비축", id: "stock7" };
const FOUR_TWO_WEEKS: Input = { people: 4, period: "14일 비축", id: "stock14" };
const FOUR_BAG: Input = { people: 4, period: "3일 가방", id: "bag" };
// 폭별 확인용: 가장 긴 목록, 가장 큰 가방 몫
const MAX_TWO_WEEKS: Input = { people: MAX_PEOPLE, period: "14일 비축", id: "stock14" };
const MAX_BAG: Input = { people: MAX_PEOPLE, period: "3일 가방", id: "bag" };
// 인수 조건 글자 그대로(#172 4명·7일: 판매 단위로 올린 수와 여유)
const FOUR_WEEK_TEXTS = [
  "2L 생수 6병 묶음 7팩(42병, 약 84kg)",
  "참치캔(손으로 따는 캔) 15캔(1캔 여유) · 3캔 묶음 5개",
  "햄캔(손으로 따는 캔) 15캔(1캔 여유) · 3캔 묶음 5개",
  "건빵 또는 크래커 28봉",
  "견과 소포장 28봉",
  "레토르트(3분 카레·짜장) 28개",
  "즉석밥 30개(2개 여유) · 3개입 10개",
  "봉지라면 30개(2개 여유) · 5개입 묶음 6개",
  "휴대용 가스레인지 1대",
  "부탄가스 24개 · 4개 묶음 6개",
];
const CHANGES = [
  { input: FIVE_WEEK, texts: ["2L 생수 6병 묶음 9팩(54병, 약 108kg)", "부탄가스 32개(2개 여유) · 4개 묶음 8개"] },
  { input: FOUR_TWO_WEEKS, texts: ["14팩(84병, 약 168kg)", "부탄가스 48개 · 4개 묶음 12개"] },
];
const FOUR_BAG_TEXTS = {
  bag: ["500mL 생수 16병", "참치캔(손으로 따는 캔) 18캔 · 3캔 묶음 6개", "견과 소포장 12봉"],
  home: ["3팩(18병, 약 36kg)"],
};

type Box = { x: number; y: number; width: number; height: number; bottom: number; right: number };

async function box(l: Locator): Promise<Box> {
  const b = await l.boundingBox();
  expect(b, "요소가 화면에 없음").not.toBeNull();
  return { ...b!, bottom: b!.y + b!.height, right: b!.x + b!.width };
}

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

/** /emergency 를 연다. 하이드레이션 끝을 알리는 요소가 없어 네트워크가 잠잠해질 때까지 기다린다(emergency-kit.spec.ts 와 같음) */
async function open(page: Page, width = WIDE) {
  await page.setViewportSize({ width, height: HEIGHT });
  await page.goto(PATH, { waitUntil: "networkidle" });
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

/** 가짜 클립보드(페이지를 열기 전에 부른다). ok: writeText 가 받은 글자를 window.__copied 에 쌓고 성공,
 *  reject: 쌓고 NotAllowedError 로 거절(권한 거부와 같음), missing: navigator.clipboard 가 없음(보안 출처가 아닐 때와 같음) */
type ClipboardMode = "ok" | "reject" | "missing";
const stubClipboard = (page: Page, mode: ClipboardMode) => page.addInitScript((mode) => {
  const w = window as unknown as { __copied: string[] };
  w.__copied = [];
  const writeText = (text: string) => {
    w.__copied.push(text);
    return mode === "ok" ? Promise.resolve() : Promise.reject(new DOMException("Write permission denied.", "NotAllowedError"));
  };
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: mode === "missing" ? undefined : { writeText } });
}, mode);
/** 가짜 공유(페이지를 열기 전에 부른다). ok: share 가 받은 글자를 window.__shared 에 쌓고 성공,
 *  abort: 쌓고 AbortError 로 거절(사용자가 공유 창을 닫음), missing: navigator.share 가 없음(주로 PC 브라우저) */
type ShareMode = "ok" | "abort" | "missing";
const stubShare = (page: Page, mode: ShareMode) => page.addInitScript((mode) => {
  const w = window as unknown as { __shared: string[] };
  w.__shared = [];
  const share = (data: ShareData) => {
    w.__shared.push(data.text ?? "");
    return mode === "ok" ? Promise.resolve() : Promise.reject(new DOMException("Share canceled", "AbortError"));
  };
  Object.defineProperty(navigator, "share", { configurable: true, value: mode === "missing" ? undefined : share });
}, mode);
const sharedTexts = (page: Page) => page.evaluate(() => (window as unknown as { __shared?: string[] }).__shared);
/** writeText 가 받은 글자(부른 순서). 가짜 클립보드가 없으면 undefined */
const copiedTexts = (page: Page) => page.evaluate(() => (window as unknown as { __copied?: string[] }).__copied);

const calcOf = (page: Page) => page.locator(CALC);
const peopleOf = (calc: Locator) => calc.getByRole("spinbutton", { name: PEOPLE, exact: true });
const periodsOf = (calc: Locator) => calc.getByRole("radiogroup", { name: PERIOD, exact: true });
const chipOf = (calc: Locator, label: string) => periodsOf(calc).getByRole("radio", { name: label, exact: true });
/** 결과 live 영역(emergency-kit.spec.ts liveOf 와 같음) */
const resultOf = (calc: Locator) => calc.locator(POLITE).first();
/** 장보기 영역(#175 명세 변경: h3 제목의 조상 대신 이름 붙은 region). 역할·이름은 shopIn 이 확인한다.
 *  getByRole("region", { name }) 로 찾은 뒤 evaluateAll 을 부르면 Firefox 페이지가 죽어(실측) #calc 안 이름 붙은 section 으로 찾는다 */
const shopOf = (calc: Locator) => calc.locator("section[aria-labelledby]");
const copyOf = (scope: Locator) => scope.getByRole("button", { name: COPY, exact: true });
const shareOf = (scope: Locator) => scope.getByRole("button", { name: SHARE, exact: true });
/** 품목 줄 버튼(aria-pressed). 글자가 itemText 를 품은 줄 */
const rowsOf = (shop: Locator) => shop.locator("button[aria-pressed]");
const rowOf = (shop: Locator, text: string) => rowsOf(shop).filter({ hasText: text });
const waterBarOf = (shop: Locator) => shop.getByRole("img", { name: /^물 \d+L 중 \d+L 준비$/ });
const mealBarOf = (shop: Locator) => shop.getByRole("img", { name: /^식량 \d+끼 중 \d+끼 준비/ });
const statusOf = (shop: Locator) => shop.locator(POLITE);

/** 기간을 고르고 가구원 수를 넣는다(가구원 수가 마지막 입력. emergency-kit.spec.ts calculate 와 같은 순서) */
async function setInput(calc: Locator, c: Input) {
  await chipOf(calc, c.period).click();
  await peopleOf(calc).fill(String(c.people));
}

/** 장보기 영역. 하나가 아니면 바로 멈춘다(없는 영역 안을 찾느라 테스트 제한 시간까지 기다리지 않게) */
async function shopIn(calc: Locator, label: string) {
  const shop = shopOf(calc);
  await expect(shop, `${label}: 장보기 영역(region "${REGION}") 하나`).toHaveCount(1);
  await expect(shop, `${label}: 장보기 영역 역할`).toHaveRole("region");
  await expect(shop, `${label}: 장보기 영역 이름`).toHaveAccessibleName(REGION);
  return shop;
}

/** 복사 버튼을 누른다. 하나가 아니면 바로 멈춘다 */
async function clickCopy(shop: Locator) {
  const button = copyOf(shop);
  await expect(button, `"${COPY}" 버튼 하나`).toHaveCount(1);
  await button.click();
}

/** 비축 목록(shoppingList). 3일 가방·잘못된 입력이면 테스트 자체 오류 */
function stockOf(c: Input) {
  const list = shoppingList(c.people, c.id);
  if (list?.kind !== "stock") throw new Error(`${c.people}명·${c.id}: 비축 목록이 아님`);
  return list;
}

/** 비축 목록 줄 글자: 묶음 순서대로 품목마다 itemText(첫 줄이 물) */
function stockTexts(c: Input): string[] {
  return stockOf(c).groups.flatMap((g) => g.items.map(itemText));
}
// 3일 가방에 없어야 하는 이름: 가스레인지와 비축에만 있는 품목(참치·건빵 같은 바로 먹는 것은 가방에도 있다)
const BAG_NAMES = new Set(shoppingList(FOUR_BAG.people, FOUR_BAG.id)?.groups.flatMap((g) => g.items.map((it) => it.name)));
const STOCK_NAMES = stockOf(FOUR_WEEK).groups.flatMap((g) => g.items.map((it) => it.name)).filter((name) => !BAG_NAMES.has(name));

/** 비축이면 물 줄, 3일 가방이면 "집에 둘 몫"이 보일 때까지(입력을 바꾼 뒤 목록이 새로 그려진 것) */
async function expectListFor(shop: Locator, c: Input) {
  const text = c.id === "bag" ? HOME_SHARE : stockTexts(c)[0];
  await expect(shop.getByText(text).first(), `${c.people}명·${c.period}: "${text}"`).toBeVisible();
}

const shownText = (scope: Locator) => scope.evaluate((el) => (el as HTMLElement).innerText);

/** 보이는 글자(innerText) 순서: 모든 글자가 있고, 앞 묶음의 글자가 다음 묶음의 글자보다 먼저 나온다(묶음 안 순서는 따지지 않음) */
async function expectOrder(scope: Locator, groups: string[][], label: string) {
  const shown = (await shownText(scope)).replace(/\s+/g, " ");
  const at = (t: string) => shown.indexOf(t);
  expect.soft(groups.flat().filter((t) => at(t) < 0), `${label}: 보이는 글자에 없음`).toEqual([]);
  const late = groups.slice(1).flatMap((next, k) => groups[k].flatMap((a) => next
    .filter((b) => at(a) >= 0 && at(b) >= 0 && at(a) > at(b))
    .map((b) => `"${a}" 가 "${b}" 보다 뒤`)));
  expect.soft(late, `${label}: 글자 순서`).toEqual([]);
}

/** 출처: keys 마다 a[href=url] 하나 이상(새 탭·noreferrer)과 확인일 */
async function expectSources(shop: Locator, keys: KitSourceKey[], label: string) {
  for (const key of keys) {
    const s = KIT_SOURCES[key];
    const links = shop.locator(`a[href="${s.url}"]`);
    await expect.soft(links, `${label}: 출처 ${key} 링크`).not.toHaveCount(0);
    for (const a of await links.all()) {
      await expect.soft(a, `${label}: 출처 ${key} 새 탭`).toHaveAttribute("target", "_blank");
      await expect.soft(a, `${label}: 출처 ${key} rel`).toHaveAttribute("rel", NOREFERRER);
    }
    await expect.soft(shop, `${label}: 출처 ${key} 확인일`).toContainText(s.checkedAt);
  }
}

/** 장보기 영역 안 링크 중 maff.go.jp·safekorea.go.kr(하위 도메인 포함)이 아닌 것의 주소 */
const foreignLinks = (shop: Locator) => shop.locator("a[href]").evaluateAll((links, domains) => links
  .map((a) => (a as HTMLAnchorElement).href)
  .filter((href) => {
    const host = new URL(href).hostname;
    return !domains.some((d) => host === d || host.endsWith(`.${d}`));
  }), LINK_DOMAINS);

// 내용 단언은 expect.soft 라 한 번 실행으로 어긋난 조건을 모두 보여 준다(요소가 있는지 같은 전제만 바로 멈춤)
test.describe.configure({ timeout: TEST_TIMEOUT_MS });

test("장보기 목록(4명·7일 비축): #calc 안 h3 아래 shoppingList(4, stock7) 줄 모두, 목록 아래 조리용 물·주식 안내, 근거·출처 maff, 결과 live 영역과 따로", async ({ page }) => {
  const errors = trackErrors(page);
  await open(page);
  const calc = calcOf(page);
  await setInput(calc, FOUR_WEEK);
  const shop = await shopIn(calc, "4명·7일");
  const lines = stockTexts(FOUR_WEEK);
  for (const t of new Set([...lines, ...FOUR_WEEK_TEXTS])) {
    await expect.soft(shop.getByText(t).first(), `줄 "${t}"`).toBeVisible();
  }
  await expect.soft(shop.getByText(COOKING_NOTE).first(), "조리용 물 안내").toBeVisible();
  await expect.soft(shop.getByText(MEMO).first(), "기준 문구").toBeVisible();
  // 제목 → 목록 줄 → 조리용 물 안내(보이는 글자 순서)
  await expectOrder(shop, [["장보기 목록"], lines, [COOKING_NOTE]], "4명·7일");
  await expectSources(shop, ["maff"], "4명·7일");
  // 결과 live 영역(aria-atomic, 입력마다 읽음)과 복사 안내 live 영역은 따로: 서로 품지 않는다
  await expect.soft(shop.locator(`xpath=ancestor-or-self::*[@aria-live="polite"]`), "장보기 영역이 결과 live 영역 안").toHaveCount(0);
  await expect.soft(statusOf(shop), "장보기 영역 안 aria-live=polite 하나(복사 안내. 결과 live 영역을 품지 않음)").toHaveCount(1);
  expect.soft(errors, "콘솔 오류").toEqual([]);
});

test("입력을 바꾸면 1초 안에 목록이 바뀜: 5명·7일 9팩(54병, 약 108kg)·부탄가스 32개, 4명·14일 14팩(84병, 약 168kg)·부탄가스 48개, 조리용 물 안내·기준 문구 그대로", async ({ page }) => {
  await open(page);
  const calc = calcOf(page);
  await setInput(calc, FOUR_WEEK);
  const shop = await shopIn(calc, "4명·7일");
  await expectListFor(shop, FOUR_WEEK);
  let before = FOUR_WEEK_TEXTS[0];
  for (const { input, texts } of CHANGES) {
    const label = `${input.people}명·${input.period}`;
    await setInput(calc, input);
    for (const t of texts) {
      await expect.soft(shop.getByText(t).first(), `${label}: 1초 안에 "${t}"`).toBeVisible({ timeout: RESULT_TIMEOUT_MS });
    }
    await expect.soft(shop.getByText(before), `${label}: 앞 목록의 "${before}" 사라짐`).toHaveCount(0);
    await expect.soft(shop.getByText(COOKING_NOTE).first(), `${label}: 조리용 물 안내`).toBeVisible();
    await expect.soft(shop.getByText(MEMO).first(), `${label}: 기준 문구`).toBeVisible();
    before = texts[0];
  }
});

test("3일 가방·4명: 가방에 넣을 몫(500mL 생수 16병·참치캔 18캔·견과 12봉)과 집에 둘 몫(3팩(18병, 약 36kg))이 따로, 2~3일분·7일 비축 안내, 가스레인지·비축에만 있는 품목 없음, 출처 mois-emergency·maff-carry", async ({ page }) => {
  const errors = trackErrors(page);
  await open(page);
  const calc = calcOf(page);
  await setInput(calc, FOUR_BAG);
  const shop = await shopIn(calc, "3일 가방·4명");
  await expectListFor(shop, FOUR_BAG);
  await expectOrder(shop, [[BAG_SHARE], FOUR_BAG_TEXTS.bag, [HOME_SHARE], FOUR_BAG_TEXTS.home], "3일 가방·4명");
  // 보이는 글자(innerText)로 본다: 숨긴 요소에 남은 글자는 치지 않는다
  for (const t of BAG_NOTES) await expect.soft(shop, `안내 "${t}"`).toContainText(t, { useInnerText: true });
  for (const name of STOCK_NAMES) await expect.soft(shop, `3일 가방에 "${name}" 없음`).not.toContainText(name, { useInnerText: true });
  await expectSources(shop, ["mois-emergency", "maff-carry"], "3일 가방·4명");
  expect.soft(errors, "콘솔 오류").toEqual([]);
});

for (const c of [FOUR_WEEK, FOUR_BAG]) {
  const label = `${c.people}명·${c.period}`;
  test(`복사(${label}): "${COPY}"(아이콘 aria-hidden)를 누르면 writeText 글자 = shoppingText(${c.people}, "${c.id}") 한 번, 1초 안에 장보기 영역 aria-live 에 "${COPIED}"`, async ({ page }) => {
    const errors = trackErrors(page);
    await stubClipboard(page, "ok");
    await open(page);
    expect(await copiedTexts(page), "가짜 클립보드(addInitScript)").toEqual([]);
    const calc = calcOf(page);
    await setInput(calc, c);
    const shop = await shopIn(calc, label);
    await expectListFor(shop, c); // 바뀐 목록이 그려진 뒤 누른다
    const button = copyOf(shop);
    await expect(button, `"${COPY}" 버튼 하나`).toHaveCount(1);
    await expect.soft(button.locator("svg"), "아이콘 svg 하나").toHaveCount(1);
    await expect.soft(button.locator('svg[aria-hidden="true"]'), '아이콘 aria-hidden="true"').toHaveCount(1);
    const status = statusOf(shop);
    await expect(status, "누르기 전부터 장보기 영역 안 aria-live=polite 하나").toHaveCount(1);
    await expect.soft(status, "누르기 전 안내는 비어 있음").toHaveText("");
    await button.click();
    await expect.soft(status, `1초 안에 "${COPIED}"`).toContainText(COPIED, { timeout: RESULT_TIMEOUT_MS });
    await expect.soft(status, "안내가 보임").toBeVisible();
    await expect.soft.poll(() => copiedTexts(page), "writeText 가 받은 글자(한 번)").toEqual([shoppingText(c.people, c.id)]);
    expect.soft(errors, "콘솔 오류").toEqual([]);
  });
}

for (const mode of ["reject", "missing"] as const) {
  const what = mode === "reject" ? "writeText 가 거절(reject)" : "navigator.clipboard 없음";
  test(`복사 실패(${what}): 1초 안에 "${COPY_FAILED}", "${COPIED}" 없음, 콘솔 오류 0건`, async ({ page }) => {
    const errors = trackErrors(page);
    await stubClipboard(page, mode);
    await open(page);
    expect(await page.evaluate(() => typeof navigator.clipboard?.writeText), "가짜 클립보드(addInitScript)")
      .toBe(mode === "missing" ? "undefined" : "function");
    const calc = calcOf(page);
    await setInput(calc, FOUR_WEEK);
    const shop = await shopIn(calc, "4명·7일");
    await expectListFor(shop, FOUR_WEEK);
    await clickCopy(shop);
    const status = statusOf(shop);
    await expect.soft(status, `1초 안에 실패 안내`).toContainText(COPY_FAILED, { timeout: RESULT_TIMEOUT_MS });
    await expect.soft(status, "안내가 보임").toBeVisible();
    await expect.soft(status, `"${COPIED}" 없음`).not.toContainText(COPIED);
    if (mode === "reject") expect.soft(await copiedTexts(page), "거절되기 전에 넘긴 글자").toEqual([shoppingText(4, "stock7")]);
    expect.soft(errors, "콘솔 오류(잡지 않은 거절·없는 clipboard 호출 등)").toEqual([]);
  });
}

test("가구원 수 0·21·1.5·빈칸이면 장보기 영역·보내기·복사 버튼이 보이지 않고, 4명으로 고치면 다시 보임", async ({ page }) => {
  await open(page);
  const calc = calcOf(page);
  await setInput(calc, FOUR_WEEK);
  await shopIn(calc, "4명·7일");
  for (const value of INVALID_PEOPLE) {
    const label = value === "" ? "빈칸" : value;
    await peopleOf(calc).fill(value);
    await expect.soft(shopOf(calc), `${label}: 장보기 영역`).toHaveCount(0);
    await expect.soft(shareOf(calc), `${label}: 보내기 버튼`).toHaveCount(0);
    await expect.soft(copyOf(calc), `${label}: 복사 버튼`).toHaveCount(0);
    await expect.soft(calc.getByText("6병 묶음").filter({ visible: true }), `${label}: 보이는 물 묶음 줄`).toHaveCount(0);
    await peopleOf(calc).fill(String(FOUR_WEEK.people));
    await expect.soft(shopOf(calc), `${label} 뒤 4명: 장보기 영역`).toBeVisible();
    await expect.soft(shareOf(calc), `${label} 뒤 4명: 보내기 버튼`).toBeVisible();
    await expect.soft(copyOf(calc), `${label} 뒤 4명: 복사 버튼`).toBeVisible();
  }
});

test("가격·링크: 4명·7일 비축과 3일 가방·4명의 보이는 장보기 글자·복사 글자에 숫자 뒤 원 0건, 장보기 영역 링크는 maff.go.jp·safekorea.go.kr 뿐", async ({ page }) => {
  await stubClipboard(page, "ok");
  await open(page);
  const calc = calcOf(page);
  const cases = [FOUR_WEEK, FOUR_BAG];
  for (const c of cases) {
    const label = `${c.people}명·${c.period}`;
    await setInput(calc, c);
    const shop = await shopIn(calc, label);
    await expectListFor(shop, c);
    await clickCopy(shop);
    expect.soft(await shownText(shop), `${label}: 보이는 글자의 가격`).not.toMatch(PRICE);
    await expect.soft(shop.locator("a[href]"), `${label}: 링크`).not.toHaveCount(0);
    expect.soft(await foreignLinks(shop), `${label}: 허용 도메인 밖 링크`).toEqual([]);
  }
  await expect.soft.poll(async () => (await copiedTexts(page))?.length, "복사한 횟수").toBe(cases.length);
  expect.soft(((await copiedTexts(page)) ?? []).filter((t) => PRICE.test(t)), "가격이 든 복사 글자").toEqual([]);
});

test("목록을 보고 산 표시·보내기·복사하는 동안 네트워크 요청 0건(5명·7일 → 3일 가방, 줄 누르기·보내기·복사 두 번씩)", async ({ page }) => {
  await stubClipboard(page, "ok");
  await stubShare(page, "ok");
  await open(page);
  const requests: string[] = [];
  page.on("request", (r) => {
    if (!DEV_ONLY.test(r.url()) && !FONT_FILE.test(r.url())) requests.push(`${r.method()} ${r.url()}`);
  });
  const calc = calcOf(page);
  for (const c of [FIVE_WEEK, FOUR_BAG]) {
    await setInput(calc, c);
    const shop = await shopIn(calc, `${c.people}명·${c.period}`);
    await expectListFor(shop, c);
    const row = rowsOf(shop).first();
    await row.click();
    await expect(row, "산 표시").toHaveAttribute("aria-pressed", "true");
    await shareOf(shop).click();
    await clickCopy(shop);
    await expect(statusOf(shop), "복사 안내").toContainText(COPIED);
  }
  await expect.poll(async () => (await sharedTexts(page))?.length, "보낸 횟수").toBe(2);
  // 기다릴 사건이 없어(요청이 없어야 정상) 시간으로 기다린다
  await page.waitForTimeout(LATE_REQUEST_MS);
  expect(requests, "목록·복사 중 보낸 요청").toEqual([]);
});

// 묶음 제목 순서(설계 6절, 4명·7일 비축)
const STOCK_GROUPS = ["물", "바로 먹는 것 · 조리 없음", "데우면 좋은 것", "물·불이 있을 때", "생활용품"];
const WATER = FOUR_WEEK_TEXTS[0];
const SIX_WEEK: Input = { people: 6, period: "7일 비축", id: "stock7" };
// 깨진 산 표시 저장값: JSON 아님, 배열, 문자열, 숫자 아닌 칸, 0·소수·음수·모르는 키
const BROKEN_BOUGHT = ["{", "[1,2]", '"water"', '{"water":"7"}', '{"water":0,"tuna":1.5,"ham":-1,"cola":3}'];

/** 우리 집 준비 상태 장보기 칸 "{전체}개 중 {산}개 삼" */
const shopSummary = (total: number, done: number) => new RegExp(`장보기\\s*${total}개 중 ${done}개 삼`);

test("영수증(4명·7일 비축): 장보기 영역 안 h3 = 묶음 순서, 줄은 품목마다 button[aria-pressed=false] 하나이고 글자가 itemText, 산 표시 안내, 막대 0", async ({ page }) => {
  const errors = trackErrors(page);
  await open(page);
  const calc = calcOf(page);
  await setInput(calc, FOUR_WEEK);
  const shop = await shopIn(calc, "4명·7일");
  await expect.soft(shop.getByRole("heading", { level: 3 }), "묶음 h3 순서").toHaveText(STOCK_GROUPS);
  const lines = stockTexts(FOUR_WEEK);
  const rows = rowsOf(shop);
  await expect.soft(rows, "줄 수 = 품목 수").toHaveCount(lines.length);
  for (const [i, t] of lines.entries()) {
    await expect.soft(rows.nth(i), `줄 ${i + 1} 글자`).toContainText(t);
    await expect.soft(rows.nth(i), `줄 ${i + 1} 안 삼`).toHaveAttribute("aria-pressed", "false");
  }
  await expect.soft(shop.getByText(BOUGHT_NOTE).first(), "산 표시 안내").toBeVisible();
  await expect.soft(waterBarOf(shop), "물 막대").toHaveAccessibleName("물 84L 중 0L 준비");
  await expect.soft(mealBarOf(shop), "식량 막대 하나").toHaveCount(1);
  await expect.soft(mealBarOf(shop), "식량 막대 0끼").toHaveAccessibleName(/^식량 84끼 중 0끼 준비/);
  await expect.soft(page.locator(READINESS), "준비 상태 장보기").toContainText(shopSummary(lines.length, 0));
  expect.soft(errors, "콘솔 오류").toEqual([]);
});

test("산 표시: 물 줄을 누르면 1초 안에 aria-pressed=true·물 막대 끝까지·준비 상태 1개 삼, 참치캔은 식량 막대 7끼, 새로 고쳐도 남고, 다시 누르면 풀림", async ({ page }) => {
  const errors = trackErrors(page);
  await open(page);
  const calc = calcOf(page);
  await setInput(calc, FOUR_WEEK);
  const shop = await shopIn(calc, "4명·7일");
  const total = stockTexts(FOUR_WEEK).length;
  const water = rowOf(shop, WATER);
  await expect(water, "물 줄 하나").toHaveCount(1);
  await water.click();
  await expect.soft(water, "1초 안에 산 것").toHaveAttribute("aria-pressed", "true", { timeout: RESULT_TIMEOUT_MS });
  await expect.soft(waterBarOf(shop), "물 막대 끝까지").toHaveAccessibleName("물 84L 중 84L 준비", { timeout: RESULT_TIMEOUT_MS });
  await expect.soft(page.locator(READINESS), "준비 상태 1개 삼").toContainText(shopSummary(total, 1), { timeout: RESULT_TIMEOUT_MS });
  await rowOf(shop, "참치캔").click();
  await expect.soft(mealBarOf(shop), "식량 막대: 바로 먹는 것 28끼 중 1/4").toHaveAccessibleName(/^식량 84끼 중 7끼 준비/);
  expect.soft(await page.evaluate((k) => localStorage.getItem(k), KIT_BOUGHT_STORAGE_KEY), "저장값").toBe('{"water":7,"tuna":5}');
  await page.reload({ waitUntil: "networkidle" });
  const again = await shopIn(calcOf(page), "새로 고친 뒤");
  await expect.soft(rowOf(again, WATER), "새로 고친 뒤 물 산 것").toHaveAttribute("aria-pressed", "true");
  await expect.soft(rowOf(again, "참치캔"), "새로 고친 뒤 참치캔 산 것").toHaveAttribute("aria-pressed", "true");
  await expect.soft(page.locator(READINESS), "새로 고친 뒤 준비 상태 2개 삼").toContainText(shopSummary(total, 2));
  await rowOf(again, WATER).click();
  await expect.soft(rowOf(again, WATER), "다시 누르면 풀림").toHaveAttribute("aria-pressed", "false", { timeout: RESULT_TIMEOUT_MS });
  await expect.soft(waterBarOf(again), "풀면 물 막대 0").toHaveAccessibleName("물 84L 중 0L 준비");
  expect.soft(errors, "콘솔 오류(하이드레이션 포함)").toEqual([]);
});

test("산 표시 뒤 6명으로 늘리면 물 줄이 11개 중 7개 샀음·aria-pressed=false·막대 84L, 다시 누르면 다 산 것(126L)", async ({ page }) => {
  await open(page);
  const calc = calcOf(page);
  await setInput(calc, FOUR_WEEK);
  const shop = await shopIn(calc, "4명·7일");
  await rowOf(shop, WATER).click();
  await expect(rowOf(shop, WATER), "4명 물 산 것").toHaveAttribute("aria-pressed", "true");
  await setInput(calc, SIX_WEEK);
  const water = rowOf(shop, "2L 생수 6병 묶음 11팩");
  await expect.soft(water, "6명 물 줄: 11개 중 7개 샀음").toContainText("11개 중 7개 샀음", { timeout: RESULT_TIMEOUT_MS });
  await expect.soft(water, "모자라면 산 것 아님").toHaveAttribute("aria-pressed", "false");
  // 막대는 산 L 기준(readiness): 7팩 × 12L = 84L / 126L
  await expect.soft(waterBarOf(shop), "막대는 산 7팩(84L)만큼").toHaveAccessibleName("물 126L 중 84L 준비");
  await water.click();
  await expect.soft(water, "다시 누르면 다 산 것").toHaveAttribute("aria-pressed", "true", { timeout: RESULT_TIMEOUT_MS });
  await expect.soft(water, "샀음 글자 사라짐").not.toContainText("샀음");
  await expect.soft(waterBarOf(shop), "막대 끝까지").toHaveAccessibleName("물 126L 중 126L 준비");
});

for (const raw of BROKEN_BOUGHT) {
  test(`깨진 산 표시 저장값 ${raw}: 아무것도 안 산 상태, 콘솔 오류 0건`, async ({ page }) => {
    const errors = trackErrors(page);
    await page.addInitScript(([k, v, calcKey]) => {
      localStorage.setItem(k, v);
      localStorage.setItem(calcKey, '{"people":4,"period":"stock7"}');
    }, [KIT_BOUGHT_STORAGE_KEY, raw, KIT_CALC_STORAGE_KEY]);
    await open(page);
    const shop = await shopIn(calcOf(page), raw);
    const total = stockTexts(FOUR_WEEK).length;
    await expect.soft(rowsOf(shop), "줄 수").toHaveCount(total);
    await expect.soft(shop.locator('button[aria-pressed="true"]'), "산 줄").toHaveCount(0);
    await expect.soft(shop.getByText("샀음"), "샀음 글자").toHaveCount(0);
    await expect.soft(waterBarOf(shop), "물 막대 0").toHaveAccessibleName("물 84L 중 0L 준비");
    await expect.soft(page.locator(READINESS), "준비 상태 0개 삼").toContainText(shopSummary(total, 0));
    expect.soft(errors, "콘솔 오류").toEqual([]);
  });
}

for (const c of [FOUR_WEEK, FOUR_BAG]) {
  const label = `${c.people}명·${c.period}`;
  test(`보내기(${label}): navigator.share 가 있으면 share({ text }) 글자 = shoppingText 한 번, 복사·안내 없음`, async ({ page }) => {
    const errors = trackErrors(page);
    await stubClipboard(page, "ok");
    await stubShare(page, "ok");
    await open(page);
    const calc = calcOf(page);
    await setInput(calc, c);
    const shop = await shopIn(calc, label);
    await expectListFor(shop, c);
    await shareOf(shop).click();
    await expect.soft.poll(() => sharedTexts(page), "share 가 받은 글자(한 번)").toEqual([shoppingText(c.people, c.id)]);
    expect.soft(await copiedTexts(page), "복사하지 않음").toEqual([]);
    await expect.soft(statusOf(shop), "안내 없음").toHaveText("");
    expect.soft(errors, "콘솔 오류").toEqual([]);
  });
}

test("보내기 취소(AbortError): 아무것도 하지 않음(복사·안내 없음), 콘솔 오류 0건", async ({ page }) => {
  const errors = trackErrors(page);
  await stubClipboard(page, "ok");
  await stubShare(page, "abort");
  await open(page);
  const calc = calcOf(page);
  await setInput(calc, FOUR_WEEK);
  const shop = await shopIn(calc, "4명·7일");
  await shareOf(shop).click();
  await expect.poll(() => sharedTexts(page), "share 한 번").toEqual([shoppingText(4, "stock7")]);
  await page.waitForTimeout(LATE_REQUEST_MS); // 취소 뒤 복사·안내가 늦게 나오지 않는지
  expect.soft(await copiedTexts(page), "복사하지 않음").toEqual([]);
  await expect.soft(statusOf(shop), "안내 없음").toHaveText("");
  expect.soft(errors, "콘솔 오류(잡지 않은 거절)").toEqual([]);
});

test(`보내기(navigator.share 없음): 클립보드에 shoppingText 가 들어가고 1초 안에 "${COPIED}"`, async ({ page }) => {
  const errors = trackErrors(page);
  await stubClipboard(page, "ok");
  await stubShare(page, "missing");
  await open(page);
  const calc = calcOf(page);
  await setInput(calc, FOUR_WEEK);
  const shop = await shopIn(calc, "4명·7일");
  await shareOf(shop).click();
  await expect.soft(statusOf(shop), `1초 안에 "${COPIED}"`).toContainText(COPIED, { timeout: RESULT_TIMEOUT_MS });
  await expect.soft.poll(() => copiedTexts(page), "writeText 가 받은 글자(한 번)").toEqual([shoppingText(4, "stock7")]);
  expect.soft(errors, "콘솔 오류").toEqual([]);
});

test("키보드: Tab 으로 줄에 목록 순서대로 닿고, Space·Enter 로 산 표시를 바꿈", async ({ page }) => {
  await open(page);
  const calc = calcOf(page);
  await setInput(calc, FOUR_WEEK);
  const shop = await shopIn(calc, "4명·7일");
  const rows = rowsOf(shop);
  const count = stockTexts(FOUR_WEEK).length;
  await rows.first().focus();
  for (let i = 0; i < count; i++) {
    const key = i % 2 ? "Enter" : "Space";
    await expect.soft(rows.nth(i), `줄 ${i + 1}에 포커스`).toBeFocused();
    await page.keyboard.press(key);
    await expect.soft(rows.nth(i), `줄 ${i + 1} ${key}로 산 것`).toHaveAttribute("aria-pressed", "true", { timeout: RESULT_TIMEOUT_MS });
    if (i < count - 1) await page.keyboard.press("Tab");
  }
  await expect.soft(page.locator(READINESS), "모두 삼").toContainText(shopSummary(count, count));
  await page.keyboard.press("Space");
  await expect.soft(rows.last(), "다시 Space 로 풀림").toHaveAttribute("aria-pressed", "false", { timeout: RESULT_TIMEOUT_MS });
});


for (const width of WIDTHS) {
  const wide = width >= MD;
  test(`${width}px: 20명·14일 비축(가장 긴 목록)·20명 3일 가방에서 가로 넘침 없음·콘솔 오류 0건, 보내기·복사 버튼 높이 44px 이상, 장보기가 결과 아래${wide ? "·입력 오른쪽" : ""}`, async ({ page }, info) => {
    const errors = trackErrors(page);
    await open(page, width);
    const calc = calcOf(page);
    for (const c of [MAX_TWO_WEEKS, MAX_BAG]) {
      const label = `${c.people}명·${c.period}`;
      await setInput(calc, c);
      const shop = await shopIn(calc, label);
      await expectListFor(shop, c);
      await settle(page);
      await expectNoOverflow(page, label);
      for (const button of [copyOf(shop), shareOf(shop)]) {
        await expect(button, `${label}: 버튼 하나`).toHaveCount(1);
        expect.soft((await box(button)).height, `${label}: 버튼 높이`).toBeGreaterThanOrEqual(TARGET_MIN_PX);
      }
      const [result, area] = await Promise.all([resultOf(calc), shop].map(box));
      expect.soft(area.y, `${label}: 장보기가 결과 아래`).toBeGreaterThanOrEqual(result.bottom - TOLERANCE_PX);
      if (wide) {
        // 입력 묶음(가구원 수 −/+·숫자 칸, 기간 칩)의 오른쪽 끝보다 오른쪽 = 결과와 같은 오른쪽 열(plan.md 7-7)
        const inputs = await Promise.all([peopleOf(calc), calc.getByRole("button", { name: INC, exact: true }), periodsOf(calc)].map(box));
        expect.soft(area.x, `${label}: 장보기가 입력 오른쪽`).toBeGreaterThanOrEqual(Math.max(...inputs.map((b) => b.right)) - TOLERANCE_PX);
      }
    }
    await info.attach(`${width}px`, { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
    expect.soft(errors, "콘솔 오류(하이드레이션 포함)").toEqual([]);
  });
}
