import { expect, test, type Page } from "@playwright/test";

// 이슈 #31(1-1) 보조 글자 명도 대비·#32(1-2) 링크 밑줄 대비 실측. 기준 화면 폭(360·768·1080·1440)마다 상태별로 보이는 글자·밑줄을 모두 잰다.
// 기준(WCAG 2.2 AA 1.4.3): 4.5:1, 큰 글자(24px 이상 또는 18.66px 이상·굵기 700 이상) 3:1, SVG 글자는 크기와 관계없이 4.5:1.
// 밑줄(WCAG 1.4.11): 계산된 text-decoration-line 에 underline 이 있는 요소의 text-decoration-color 와 배경 3:1 이상,
// 같은 요소의 글자 대비 이하(밑줄이 글자보다 튀지 않게). 포인터를 치운 기본 상태만 잰다(hover·focus 색은 재지 않음).
// 재지 않는 것(plan.md 7절 한계): background-image(그라데이션)·조상 opacity·가상 요소 글자·input 값과 placeholder·option,
// aria-hidden·비활성 컨트롤 안쪽. 지도 hover 툴팁은 SVG hover 가 불안정해 앱 브라우저에서 수동 확인(이슈 할 일 5).
// 이슈 #90(4-4): 시스템 설정(prefers-color-scheme)을 따르므로 라이트·다크 두 테마에서 모두 잰다(THEMES × WIDTHS × STATES).
// 상태는 홈 기준이고, path 가 있는 상태는 그 경로를 잰다(이슈 #74 /emergency, 정적 페이지라 데이터를 기다리지 않음).
// /emergency 동작 상태(이슈 #75 가방 체크·계산 결과·잘못된 입력 안내)는 하이드레이션 뒤에 동작하고, 동작 뒤에도 홈 데이터를 기다리지 않는다.
// 소스 쪽 계약은 tests/test_m8_contrast.py
const WIDTHS = [360, 768, 1080, 1440];
const THEMES = ["light", "dark"] as const;
const HEIGHT = 900;
const TEST_TIMEOUT_MS = 60_000; // 데이터 대기(최대 30초) 뒤에 다른 대상을 골라 다시 기다리는 상태가 있어 기본(30초)보다 길게
const DATA_TIMEOUT_MS = 30_000; // 데이터가 들어와 위젯이 그려지기를 기다리는 시간
const SEOUL = { latitude: 37.5665, longitude: 126.978 }; // 위치로 대피소 찾기용 좌표(서울시청)
const PAIR_NAME = "중국 · 대만"; // 분쟁 쌍 모드(#151)에서 고를 쌍. 큰 나라와 작은 나라(고리)가 함께, 쌍에 없는 나라는 흐림
const HOME_COUNTRY = "대한민국"; // 첫 화면 기본 대상. 재외공관은 이 나라가 아닐 때만 나옴
const TAIWAN_NUMERIC = "158"; // 작은 나라 고리 상태(#148)에서 지도로 고를 나라(ISO 숫자 코드)
const GUIDE_NAME = "점수 읽는 법";
const THEME_LABELS = ["시스템", "라이트", "다크"]; // 머리말 테마 전환 버튼 글자(#91)
const CHART_NAME = "전쟁 가능성 지수 추이";
const DETAIL = "#detail"; // 홈 "○○ 자세히" 영역(#152)
const KIT_PEOPLE = "4"; // 비상 대비 계산 결과 상태의 가구원 수. 합계 무게(약 36kg)와 가방 1인분 무게(약 9kg)가 달라 둘 다 보인다
// 체크리스트 항목 글자: 체크한 것·체크 안 한 것
const CHECKED_ITEM = 'label:has(input[type="checkbox"]:checked) > span';
const UNCHECKED_ITEM = 'label:has(input[type="checkbox"]:not(:checked)) > span';
// 측정 코드 자체 확인: 대비 함수가 plan.md 5-2 표 값을 내는지, Tailwind 색의 계산값(lab()·oklch() 등)을 canvas 가 sRGB 로 읽는지
const SELF_CHECK: { pair: [string, string]; ratio: number }[] = [
  { pair: ["#a1a1a1", "#07090d"], ratio: 7.71 }, // neutral-400 / 페이지 배경
  { pair: ["#737373", "#07090d"], ratio: 4.2 }, // neutral-500 / 페이지 배경
];
const RATIO_TOLERANCE = 0.01;
const NEUTRAL_400 = "#a1a1a1"; // Tailwind 4.3.4 neutral-400(oklch 70.8% 0 0)의 sRGB 8비트
const CHANNEL_TOLERANCE = 1;
const PROBE_ID = "contrast-probe";
const UNDERLINE_MIN = 3; // 밑줄 대비 기준(WCAG 1.4.11 비텍스트)

type Measured = { text: string; fg: string; bg: string; ratio: number; min: number; underline: string; underlineRatio: number };
// widths: 그 폭에서만 재는 상태(없으면 모든 폭)
type State = { name: string; path?: string; root?: string; widths?: number[]; act?: (page: Page) => Promise<void> };

/** 브라우저 안에서 실행하는 측정 코드(Chromium 앱 브라우저에서 먼저 검증). Playwright 는 함수 본문만 보내므로 도우미를 모두 안에 둔다.
 *  items: root 아래 보이는 글자 요소 전부, underlines: 보이는 밑줄 요소 전부, picked: 선택자마다 첫 요소, ratios: 색 쌍의 대비(자체 확인용) */
function contrastInPage({ root, picked, pairs }: { root: string; picked: string[]; pairs: [string, string][] }) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 1;
  const ctx = cv.getContext("2d", { willReadFrequently: true })!;
  const px = () => Array.from(ctx.getImageData(0, 0, 1, 1).data);
  // 색 문자열(oklch 포함)을 칠해 [r,g,b,a]로 읽음. 못 읽는 값이면 앞의 #000이 남음
  const parse = (c: string) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#000";
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
    return px();
  };
  // 바닥부터 색을 겹쳐 칠한 결과(알파 합성은 canvas가 함)
  const paint = (layers: string[]) => {
    ctx.clearRect(0, 0, 1, 1);
    for (const c of layers) {
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 1, 1);
    }
    return px();
  };
  const lum = ([r, g, b]: number[]) => {
    const f = (v: number) => {
      v /= 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a: number[], b: number[]) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  // 자기부터 조상으로 올라가며 배경색을 모으고, 불투명한 배경에서 멈춤(background-image 그라데이션은 무시)
  const bgLayers = (el: Element) => {
    const out: string[] = [];
    for (let n: Element | null = el; n; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor;
      const a = parse(c)[3];
      if (a > 0) out.unshift(c);
      if (a === 255) break;
    }
    return out;
  };
  const hex = (c: number[]) => `#${c.slice(0, 3).map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  const measure = (el: Element): Measured => {
    const cs = getComputedStyle(el);
    const layers = bgLayers(el);
    const bg = paint(layers);
    const svg = el instanceof SVGElement;
    const fg = paint([...layers, svg ? cs.fill : cs.color]);
    const deco = paint([...layers, cs.textDecorationColor]); // 밑줄 색. 지정이 없으면 currentcolor(글자 색)
    const size = parseFloat(cs.fontSize);
    const weight = parseInt(cs.fontWeight);
    const min = !svg && (size >= 24 || (size >= 18.66 && weight >= 700)) ? 3 : 4.5; // SVG는 viewBox 배율 때문에 늘 4.5
    const text = (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 20);
    return { text, fg: hex(fg), bg: hex(bg), ratio: ratio(fg, bg), min, underline: hex(deco), underlineRatio: ratio(deco, bg) };
  };

  const items: Measured[] = [];
  const underlines: Measured[] = [];
  for (const el of document.querySelector(root)?.querySelectorAll("*") ?? []) {
    if (el.closest('[aria-hidden="true"], :disabled, [aria-disabled="true"], option')) continue;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    // sr-only·display:none. 접힌 details 안쪽은 Firefox·WebKit 에서 크기가 있어 여기서 빠지지 않는다(펼치지 않아도 잼)
    if (r.width <= 1 || r.height <= 1 || cs.visibility !== "visible") continue;
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim()); // 직접 글자가 있는 요소
    const underlined = cs.textDecorationLine.includes("underline"); // 밑줄은 글자가 자식 요소에만 있어도 잰다
    if (!hasText && !underlined) continue;
    const m = measure(el);
    if (hasText) items.push(m);
    if (underlined) underlines.push(m);
  }
  return {
    items,
    underlines,
    picked: picked.map((s) => {
      const el = document.querySelector(s);
      return el && measure(el);
    }),
    ratios: pairs.map(([a, b]) => ratio(parse(a), parse(b))),
  };
}

const audit = (page: Page, root: string, picked: string[] = [], pairs: [string, string][] = []) =>
  page.evaluate(contrastInPage, { root, picked, pairs });

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** 실패 한 줄: 글자 앞 20자 · 글자 색 / 합성한 배경색 · 대비 < 기준 */
const line = (m: Measured) => `${m.text} · ${m.fg} / ${m.bg} · ${m.ratio.toFixed(2)} < ${m.min}`;
/** 밑줄 실패 한 줄: 글자 앞 20자 · 밑줄 색 / 합성한 배경색 · 대비 < 3 */
const underlineLine = (m: Measured) => `${m.text} · ${m.underline} / ${m.bg} · ${m.underlineRatio.toFixed(2)} < ${UNDERLINE_MIN}`;

/** 패널·카드: 제목(heading)에서 가장 가까운 section.
 *  getByRole("region") 아래 요소에 evaluateAll 을 쓰면 Firefox 페이지가 죽어서(Playwright 1.65) 제목으로 찾는다 */
const panel = (page: Page, title: string) =>
  page.getByRole("heading", { name: title, exact: true }).locator("xpath=ancestor::section[1]");

/** 데이터가 다 그려질 때까지: LIVE 배지, "자세히" 영역 제목·위협 사건·뉴스 패널 내용, "불러오는 중" 없음.
 *  "불러오는 중"이 없어도 아직 비어 있는 위젯이 있어 내용으로 확인한다(body-sections.spec.ts waitPanels).
 *  #152(명세 변경, 설계 Q2 가): 나라 대상(기본 홈)에는 지수 추이가 없어 "자세히" 영역으로 기다린다 */
async function waitData(page: Page) {
  const badge = page.locator("main header").first().locator("span", { hasText: /LIVE|지연/ }).first();
  await expect(badge, "LIVE 배지(실시간 데이터)").toBeVisible({ timeout: DATA_TIMEOUT_MS });
  await expect(page.locator(DETAIL).getByRole("heading", { level: 2, name: /자세히$/ }), "자세히 영역").toBeVisible({ timeout: DATA_TIMEOUT_MS });
  await expect(panel(page, "국방 뉴스").getByRole("listitem").first()).toBeVisible({ timeout: DATA_TIMEOUT_MS });
  await expect(panel(page, "위협·경고 사건").getByText("원문 제목과 다를 수 있습니다")).toBeVisible({ timeout: DATA_TIMEOUT_MS });
  await expect(page.getByText("불러오는 중")).toHaveCount(0, { timeout: DATA_TIMEOUT_MS });
}

/** 등장 애니메이션(fade-up 등 유한 반복)이 끝날 때까지 기다린다. 무한 반복(ping·blink)은 제외 */
const settle = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations()
  .filter((a) => a.effect?.getTiming().iterations !== Infinity)
  .map((a) => a.finished.catch(() => null))));

const HOME: State = { name: "기본 홈" };
const CHECK_ONE: State = { name: "체크리스트 항목 하나 체크", act: (page) => page.getByRole("checkbox").first().check() };

/** /emergency 동작 전: 하이드레이션 끝을 알리는 요소가 없어 네트워크가 잠잠해질 때까지 기다린다(그 전 입력은 React 가 받지 못함) */
const hydrated = (page: Page) => page.waitForLoadState("networkidle");
const calcOf = (page: Page) => page.locator("#calc");
const peopleOf = (page: Page) => calcOf(page).getByRole("spinbutton", { name: "가구원 수", exact: true });
// 이슈 #105 가방 타일: 담은 타일은 채운 바탕·체크 아이콘으로 강조한다(plan.md Q9). 그래서 "체크한 항목이 더 흐리다"
// 위계 검사(CHECK_STATES)에서 이 상태를 뺐다(명세 변경). 홈 체크리스트 상태(CHECK_ONE)에는 남긴다
const KIT_CHECK: State = {
  name: "가방 타일 담음",
  path: "/emergency",
  act: async (page) => {
    await hydrated(page);
    // #173 명세 변경: 두 목록이 탭이라 가방 탭 첫 타일을 담고, 비축 탭으로 바꿔 첫 타일을 담은 화면(비축 목록·무대 stock)을 잰다
    for (const tab of [/^들고 나갈 가방/, /^집에 둘 비축/]) {
      await page.locator("#kit").getByRole("tab", { name: tab }).click();
      const tile = page.locator("#kit").getByRole("tabpanel").locator("button[aria-pressed]").first();
      await expect(tile, `${tab} 첫 타일`).toHaveCount(1);
      await tile.click();
      await expect(tile, `${tab} 첫 타일 담음`).toHaveAttribute("aria-pressed", "true");
    }
  },
};
// 체크한 항목·체크 안 한 항목 글자를 따로 재 위계를 보는 상태
const CHECK_STATES = [CHECK_ONE];

const STATES: State[] = [
  HOME,
  {
    name: "가이드 모달 열림",
    root: "dialog[open]", // 바깥은 inert 이고 backdrop 에 덮여 모달 안쪽만 잰다
    act: async (page) => {
      await page.getByRole("button", { name: GUIDE_NAME, exact: true }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
    },
  },
  {
    // 접힌 내용도 크기가 있어 다른 상태에서 이미 잰다(측정 수가 기본 홈과 같음). 펼친 화면 그대로 한 번 더 잰다
    name: "주목 국가 기준 펼침",
    act: async (page) => {
      // #149: 주목 국가는 지도 아래 묶음(제목 h3 의 조부모 칸)
      const details = page.getByRole("heading", { level: 3, name: "주목 국가", exact: true }).locator("../..").locator("details");
      await details.locator("summary").click();
      await expect(details).toHaveAttribute("open");
    },
  },
  CHECK_ONE,
  {
    // #151(명세 변경): 국가 쌍 탭 줄 대신 지도 위 [분쟁 쌍] 전환. 흐린 나라 위 이름표·범례·전환 버튼(고른 쪽 글자색 바탕)·분쟁 쌍 목록 글자를 잰다
    name: "분쟁 쌍 모드(중국·대만)",
    act: async (page) => {
      await page.getByRole("group", { name: "지도에서 볼 것" }).getByRole("button", { name: "분쟁 쌍", exact: true }).click();
      const row = page.getByRole("heading", { level: 3, name: "분쟁 쌍", exact: true }).locator("../..")
        .locator("li button", { hasText: PAIR_NAME });
      await row.click();
      await expect(row, "고른 줄 표시").toHaveAttribute("aria-current", "true");
      await expect(page.locator("circle[data-ring]"), "대만 고리").toHaveCount(1);
      // 과거 위기 사례는 국가 쌍일 때만 나옴. 이것이 보이면 새 대상의 패널이 붙은 것
      await expect(panel(page, "과거 위기 때 점수").getByRole("listitem").first()).toBeVisible({ timeout: DATA_TIMEOUT_MS });
    },
  },
  {
    name: "대피소 위치 조회 결과",
    act: async (page) => {
      const shelters = panel(page, "내 주변 대피소");
      await shelters.getByRole("button", { name: "내 주변 대피소 찾기", exact: true }).click();
      await expect(shelters.getByRole("listitem").first(), "대피소 결과").toBeVisible({ timeout: DATA_TIMEOUT_MS });
    },
  },
  {
    // 재외공관 연락처(EmbassyContacts)는 해외 나라를 골랐을 때만 나와 위 상태에서는 잴 수 없다.
    // #149: 고른 줄(aria-current, 옅은 배경) 글자도 이 상태에서 잰다
    name: "주목 국가에서 외국 선택(재외공관)",
    act: async (page) => {
      const row = page.getByRole("heading", { level: 3, name: "주목 국가", exact: true }).locator("../..")
        .locator("li button").filter({ hasNotText: HOME_COUNTRY }).first();
      await row.click();
      await expect(row, "고른 줄 표시").toHaveAttribute("aria-current", "true");
      const embassy = page.getByText("현지 긴급 연락처", { exact: true })
        .locator("xpath=ancestor::*[.//a[starts-with(@href,'tel:')]][1]");
      await expect(embassy.locator("li").first(), "공관 목록이 있는 나라여야 재외공관 글자를 잴 수 있음")
        .toBeVisible({ timeout: DATA_TIMEOUT_MS });
    },
  },
  {
    // #148: 작은 나라를 지도에서 고르면 고리를 더 그린다. 고른 뒤 바뀐 글자(요약·이름표)를 잰다(고리 색은 아래 그래픽 대비)
    name: "작은 나라 고리(대만)",
    act: async (page) => {
      await page.locator(`path[data-n="${TAIWAN_NUMERIC}"]`).first().dispatchEvent("click");
      await expect(page.locator("circle[data-ring]"), "작은 나라 고리").toHaveCount(1);
    },
  },
  {
    // #150: 휴대폰 아래 시트를 펼쳐 시트 안 글자를 시트 면 위에서 잰다(펼치기 손잡이는 휴대폰 경계 860px 미만에만 있음)
    name: "아래 시트 펼침(360px)",
    widths: [360],
    act: async (page) => {
      const grab = page.getByRole("button", { name: /^요약 (펼치기|접기)$/ }); // 누르면 이름이 "요약 접기"로 바뀜
      await grab.click();
      await expect(grab).toHaveAttribute("aria-expanded", "true");
    },
  },
  // 경보 상세(이슈 #104 /emergency/[alert]): 정적 페이지라 데이터를 기다리지 않는다. 사이렌 표시·대피소 링크가 있는 공습경보를 기본으로 잰다.
  // 접힌 "더 보기" 안쪽도 크기가 있어 기본 상태에서 이미 잰다. 펼친 화면은 행동요령이 가장 긴 핵경보로 한 번 더 잰다
  { name: "경보 상세 기본(공습경보)", path: "/emergency/air-raid" },
  // 나라 상세(이슈 #83 /countries/[code]): 여행경보·공관·교전 상대가 모두 있는 우크라이나를 잰다.
  // 서버 렌더 영역에 더해 브라우저 영역(이슈 #84 추이 차트·뉴스)이 그려진 뒤의 글자까지 잰다
  {
    name: "나라 상세 기본(우크라이나)",
    path: "/countries/UKR",
    act: async (page) => {
      await expect(panel(page, "지수 추이").getByRole("img", { name: CHART_NAME, exact: true })).toBeVisible({ timeout: DATA_TIMEOUT_MS });
      await expect(panel(page, "국방 뉴스").getByRole("listitem").first()).toBeVisible({ timeout: DATA_TIMEOUT_MS });
      await expect(page.getByText("불러오는 중")).toHaveCount(0, { timeout: DATA_TIMEOUT_MS });
    },
  },
  {
    name: "경보 상세 더 보기 펼침(핵경보)",
    path: "/emergency/nuclear",
    act: async (page) => {
      await hydrated(page);
      const details = page.locator("main details");
      await details.locator("summary").click();
      await expect(details).toHaveAttribute("open");
    },
  },
  // 이슈 #173 v9 배치(준비 상태·가방 탭과 무대·경보 목록·저장 전 대피소)는 기본 상태가 잰다(저장값이 없어 0/7·0/8, 4명·7일 비축).
  // 준비 상태가 저장값(가방 두 목록에서 하나씩 2개 담음, 6명·14일 비축)을 그린 화면을 한 번 더 잰다. 저장값은 하이드레이션 뒤에 들어온다
  { name: "비상 대비 페이지 기본", path: "/emergency" },
  {
    // 이슈 #79 저장 상태 줄: 개발 서버에는 서비스 워커가 없어 Cache Storage 에 저장본을 넣고(WebKit 은 이동하면 항목이 사라져 init 스크립트로)
    // 오프라인으로 바꿔 오프라인 안내가 보인 화면을 잰다(계약은 emergency.spec.ts)
    name: "오프라인 안내",
    path: "/emergency",
    act: async (page) => {
      await page.addInitScript(() => {
        void caches.open("wri-emergency-v1").then((cache) =>
          cache.put("/emergency", new Response("<!doctype html>", { headers: { date: "Fri, 27 Nov 2026 05:04:00 GMT" } })));
      });
      await page.reload();
      await hydrated(page);
      await page.context().setOffline(true);
      await expect(page.getByText("오프라인: 저장된 안내입니다", { exact: false }), "오프라인 안내").toBeVisible();
    },
  },
  {
    // 이슈 #77 재외공관: 접힌 나라 안쪽은 크기가 없어 기본 상태에서 재지 않는다. 공관이 많은 일본을 펼쳐 공관 이름·주소·전화 링크를 잰다
    name: "재외공관 일본 펼침",
    path: "/emergency",
    act: async (page) => {
      await hydrated(page);
      const japan = page.locator("section#embassies details").filter({ has: page.locator("summary", { hasText: /^일본$/ }) });
      await expect(japan, "일본 접기(공관 데이터가 있어야 잴 수 있음)").toHaveCount(1);
      await japan.locator("summary").click();
      await expect(japan.locator('a[href^="tel:"]').first(), "일본 공관 전화").toBeVisible();
    },
  },
  {
    name: "준비 상태 진행 중",
    path: "/emergency",
    act: async (page) => {
      await hydrated(page);
      await page.evaluate(() => {
        localStorage.setItem("war-risk:kit:v1", '["bag-water-food","stock-water"]');
        localStorage.setItem("war-risk:kit-calc:v1", '{"people":6,"period":"stock14"}');
      });
      await page.reload();
      await hydrated(page);
      // #173 명세 변경: 준비 카드(a[href="#kit"]·a[href="#calc"]) 대신 우리 집 준비 상태
      await expect(page.locator("section#readiness"), "준비 상태 1/8").toContainText(/집에 둘 비축\s*1\/8/);
      await expect(page.locator("section#readiness"), "준비 상태 252L").toContainText("252L");
    },
  },
  KIT_CHECK,
  {
    name: "비상 대비 계산 결과(3일 가방)",
    path: "/emergency",
    act: async (page) => {
      await hydrated(page);
      const calc = calcOf(page);
      await calc.getByRole("radiogroup", { name: "기간", exact: true }).getByRole("radio", { name: "3일 가방", exact: true }).click();
      await peopleOf(page).fill(KIT_PEOPLE);
      // #106 새 입력부: −/+ 버튼을 한 번씩 눌러 다시 KIT_PEOPLE 명(버튼이 있는 화면을 잰다)
      for (const name of ["가구원 수 늘리기", "가구원 수 줄이기"]) {
        const button = calc.getByRole("button", { name, exact: true });
        await expect(button, name).toBeVisible();
        await button.click();
      }
      // 결과·가방 안내·1인당 물 무게가 다 보인 뒤 잰다
      for (const text of ["물 36L(약 36kg) · 식량 36끼", "가방은 한 사람에 하나", "약 9kg"]) {
        await expect(calc.getByText(text).first(), text).toBeVisible();
      }
    },
  },
  {
    name: "비상 대비 계산 잘못된 입력 안내",
    path: "/emergency",
    act: async (page) => {
      await hydrated(page);
      // #106 새 입력부: 늘리기(+)로 바른 값을 만든 뒤 숫자 칸을 지워 빈칸 안내를 띄운다(처음부터 빈칸이어도 입력 사건이 일어나게)
      const inc = calcOf(page).getByRole("button", { name: "가구원 수 늘리기", exact: true });
      await expect(inc, "가구원 수 늘리기").toBeVisible();
      await inc.click();
      await peopleOf(page).fill("");
      await expect(calcOf(page).getByText("1~20 사이 정수로 입력해 주세요").first(), "빈칸 안내").toBeVisible();
    },
  },
  {
    // #107 장보기 목록: 목록·안내·근거·출처가 다 보인 뒤 잰다(계약은 emergency-shopping.spec.ts)
    name: "장보기 목록(4명·7일)",
    path: "/emergency",
    act: async (page) => {
      await hydrated(page);
      await calcOf(page).getByRole("radiogroup", { name: "기간", exact: true }).getByRole("radio", { name: "7일 비축", exact: true }).click();
      await peopleOf(page).fill(KIT_PEOPLE);
      await expect(calcOf(page).getByText("2L 생수 6병 묶음 7팩(42병, 약 84kg)").first(), "4명·7일 장보기 목록").toBeVisible();
    },
  },
  {
    name: "장보기 목록(3일 가방)",
    path: "/emergency",
    act: async (page) => {
      await hydrated(page);
      await calcOf(page).getByRole("radiogroup", { name: "기간", exact: true }).getByRole("radio", { name: "3일 가방", exact: true }).click();
      await peopleOf(page).fill(KIT_PEOPLE);
      for (const text of ["가방에 넣을 몫", "집에 둘 몫"]) await expect(calcOf(page).getByText(text).first(), text).toBeVisible();
    },
  },
  {
    // #175 산 표시: 다 산 줄(물·참치캔: 체크·취소선), 모자란 줄(4명에 산 햄캔을 6명으로 늘려 "n개 중 m개 샀음"), 막대가 찬 화면을 잰다
    name: "장보기 산 표시",
    path: "/emergency",
    act: async (page) => {
      await hydrated(page);
      await page.evaluate(() => {
        localStorage.setItem("war-risk:kit-calc:v1", '{"people":6,"period":"stock7"}');
        localStorage.setItem("war-risk:kit-bought:v1", '{"water":11,"tuna":7,"ham":5}');
      });
      await page.reload();
      await hydrated(page);
      const shop = calcOf(page).locator("section[aria-labelledby]"); // 장보기 영역(emergency-shopping.spec.ts shopOf 와 같음)
      await expect(shop.locator('button[aria-pressed="true"]'), "산 줄 둘").toHaveCount(2);
      await expect(shop.getByText("7개 중 5개 샀음"), "모자란 줄").toBeVisible();
    },
  },
  {
    // #107 복사 안내(기본 4명·7일). 가짜 클립보드는 누르기 직전에 넣는다(navigator.clipboard 는 누를 때 읽는 계약)
    name: "복사 안내",
    path: "/emergency",
    act: async (page) => {
      await hydrated(page);
      await page.evaluate(() => {
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: () => Promise.resolve() } });
      });
      const copy = calcOf(page).getByRole("button", { name: "목록 복사", exact: true }); // #175 명세 변경: "장보기 목록 복사" → "목록 복사"
      await expect(copy, "목록 복사").toBeVisible();
      await copy.click();
      await expect(calcOf(page).getByText("복사했습니다").first(), "복사 안내").toBeVisible();
    },
  },
  {
    // 실패 안내는 성공 안내와 글자 색이 다를 수 있어 따로 잰다(navigator.clipboard 없음)
    name: "복사 실패 안내",
    path: "/emergency",
    act: async (page) => {
      await hydrated(page);
      await page.evaluate(() => {
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
      });
      const copy = calcOf(page).getByRole("button", { name: "목록 복사", exact: true }); // #175 명세 변경: "장보기 목록 복사" → "목록 복사"
      await expect(copy, "목록 복사").toBeVisible();
      await copy.click();
      await expect(calcOf(page).getByText("복사하지 못했습니다").first(), "복사 실패 안내").toBeVisible();
    },
  },
];

// 측정 단언은 expect.soft 라 한 번 실행으로 어긋난 조건을 모두 보여 준다(요소가 있는지 같은 전제만 바로 멈춤)
test.describe.configure({ timeout: TEST_TIMEOUT_MS });
// 대피소 위치 조회용. 위치는 버튼을 눌렀을 때만 묻으므로 다른 상태에는 영향이 없다
test.use({ geolocation: SEOUL, permissions: ["geolocation"] });

test("측정 코드 자체 확인: 대비 7.71·4.20 재현, text-neutral-400 을 canvas 로 읽으면 #a1a1a1", async ({ page }) => {
  await page.goto("/");
  await page.locator("main").waitFor();
  // 임시 요소에 text-neutral-400 을 붙여 계산된 색(빌드 CSS 의 @supports 값이라 Firefox·WebKit 모두 lab() 문자열)을 canvas 가 sRGB 로 읽는지 본다
  const color = await page.evaluate((id) => {
    const s = document.body.appendChild(document.createElement("span"));
    s.id = id;
    s.className = "text-neutral-400";
    s.textContent = "probe";
    return getComputedStyle(s).color;
  }, PROBE_ID);
  test.info().annotations.push({ type: "text-neutral-400 계산된 색", description: color });
  const r = await audit(page, `#${PROBE_ID}`, [`#${PROBE_ID}`], SELF_CHECK.map((c) => c.pair));
  SELF_CHECK.forEach((c, i) => {
    expect.soft(Math.abs(r.ratios[i] - c.ratio), `대비 ${c.pair.join(" / ")} = ${r.ratios[i].toFixed(3)}, 기대 ${c.ratio}`)
      .toBeLessThanOrEqual(RATIO_TOLERANCE);
  });
  const probe = r.picked[0];
  expect(probe, "임시 요소").not.toBeNull();
  const diff = rgb(probe!.fg).map((v, i) => Math.abs(v - rgb(NEUTRAL_400)[i]));
  expect(Math.max(...diff), `text-neutral-400(${color}) → canvas ${probe!.fg}, 기대 ${NEUTRAL_400}`).toBeLessThanOrEqual(CHANNEL_TOLERANCE);
});

// 이슈 #89(4-3): 대비 계약을 토큰 단위로도 지킨다. 페이지 배경(bg-page) 위 보조 글자 토큰 4.5:1, 밑줄 토큰 3:1 이상(#90 부터 두 테마)
const TOKEN_PROBE_ID = "contrast-token-probe";
const MUTED_MIN = 4.5;
for (const theme of THEMES) test.describe(`토큰 대비(${theme})`, () => {
  test.use({ colorScheme: theme });
  test("text-fg-muted / bg-page 4.5:1 이상, decoration-link-line / bg-page 3:1 이상", async ({ page }) => {
    await page.goto("/");
    await page.locator("main").waitFor();
    await page.evaluate((id) => {
      const s = document.body.appendChild(document.createElement("span"));
      s.id = id;
      s.className = "bg-page text-fg-muted underline decoration-link-line";
      s.textContent = "probe";
    }, TOKEN_PROBE_ID);
    const probe = (await audit(page, `#${TOKEN_PROBE_ID}`, [`#${TOKEN_PROBE_ID}`])).picked[0];
    expect(probe, "임시 요소").not.toBeNull();
    expect(probe!.ratio, `text-fg-muted ${probe!.fg} / bg-page ${probe!.bg}`).toBeGreaterThanOrEqual(MUTED_MIN);
    expect(probe!.underlineRatio, `decoration-link-line ${probe!.underline} / bg-page ${probe!.bg}`).toBeGreaterThanOrEqual(UNDERLINE_MIN);
  });
});

// 이슈 #141: 시안 강조색 토큰 대비(두 테마). 진한 주황(signal-strong)은 흰 글씨 버튼 바탕이자 흰 바탕 위 글씨라 흰색과 4.5:1,
// 남색·안전 녹색·빨강 글자는 페이지·패널 면 위 4.5:1, 주황 채움(signal)은 그래픽이라 3:1.
// 다크에서 signal-strong 글씨를 어두운 면에 얹는 것은 재지 않는다(흰색과 4.5:1 인 주황은 어두운 면과 4.5:1 이 될 수 없음, PR 표)
const ACCENT_PROBE_ID = "accent-probes";
const ACCENT_GRAPHIC_MIN = 3; // 그래픽(채움) 대비 기준(WCAG 1.4.11)
const ACCENT_PROBES: { layers: string[]; cls: string; min: number }[] = [
  { layers: ["bg-signal-strong"], cls: "text-white", min: MUTED_MIN },
  { layers: ["bg-white"], cls: "text-signal-strong", min: MUTED_MIN },
  ...["text-accent", "text-safe", "text-alarm"].flatMap((cls) => [
    { layers: ["bg-page"], cls, min: MUTED_MIN }, { layers: ["bg-page", "bg-surface"], cls, min: MUTED_MIN }]),
  { layers: ["bg-page"], cls: "text-signal", min: ACCENT_GRAPHIC_MIN },
  { layers: ["bg-page", "bg-surface"], cls: "text-signal", min: ACCENT_GRAPHIC_MIN },
];
for (const theme of THEMES) test.describe(`강조색 토큰 대비(${theme}, #141)`, () => {
  test.use({ colorScheme: theme });
  test("signal-strong 과 흰색 4.5:1, accent·safe·alarm 글자 4.5:1, signal 채움 3:1", async ({ page }) => {
    await page.goto("/");
    await page.locator("main").waitFor();
    const { picked, unapplied } = await page.evaluate(({ id, probes }) => {
      const root = document.body.appendChild(document.createElement("div"));
      root.id = id;
      const inherited = getComputedStyle(root).color;
      const unapplied: string[] = [];
      const picked = probes.map(({ layers, cls }, i) => {
        const box = layers.reduce<HTMLElement>((parent, c) => {
          const d = parent.appendChild(document.createElement("div"));
          d.className = c;
          if (getComputedStyle(d).backgroundColor === "rgba(0, 0, 0, 0)") unapplied.push(c);
          return d;
        }, root);
        const s = box.appendChild(document.createElement("span"));
        s.id = `${id}-${i}`;
        s.className = cls;
        s.textContent = "probe";
        if (getComputedStyle(s).color === inherited) unapplied.push(cls);
        return `#${s.id}`;
      });
      return { picked, unapplied: [...new Set(unapplied)] };
    }, { id: ACCENT_PROBE_ID, probes: ACCENT_PROBES });
    // 칠해지지 않은 탐침(CSS 에 없는 클래스)은 body 색이 되어 헛통과한다
    expect(unapplied, "적용되지 않은 토큰 클래스").toEqual([]);
    const r = await audit(page, `#${ACCENT_PROBE_ID}`, picked);
    expect(r.picked.every(Boolean), "탐침 요소").toBe(true);
    const failures = r.picked.flatMap((m, i) => {
      const p = ACCENT_PROBES[i];
      return m!.ratio >= p.min ? [] : [`${p.cls} / ${p.layers.join(">")} · ${m!.fg} / ${m!.bg} · ${m!.ratio.toFixed(2)} < ${p.min}`];
    });
    expect(failures, "기준 미달(토큰 / 바탕 · 색 / 합성한 바탕 · 대비 < 기준)").toEqual([]);
  });
});

// 이슈 #90(4-4): 라이트에서 그래픽 색이 바탕과 3:1 이상(WCAG 1.4.11). 지도 표식·등급 글자 4개·차트 선 4개(일별 7일·종합·24시간·100 기준선).
// #148(명세 변경): 지도 표식은 전쟁·내전 빨간 점과 퍼지는 고리(alarm), 고른 나라 테두리·작은 나라 고리(map-highlight),
// 점수 색 띠의 높은 쪽(100·150). 띠의 0·50(평소)은 일부러 바탕에 묻히는 색이라 재지 않는다.
// 토큰 색 자체를 잰다(SVG 속성 투명도는 빼고: 24시간 선 0.25·100 기준선 0.6 은 일부러 옅게 그린 보조 선).
// 바탕: 페이지, 패널 면(페이지 위 bg-surface), 대화상자(가이드 모달 범례), 지도 바탕(지도 위 점의 테두리·이름표 바탕)
const GRAPHIC_MIN = 3;
const GRAPHIC_PROBE_ID = "graphic-probes";
const GRAPHICS = [
  "text-alarm", "text-map-highlight", "text-map-score-100", "text-map-score-150",
  "text-grade-calm", "text-grade-tension", "text-grade-high", "text-grade-war",
  "text-chart-weekly", "text-chart-blended", "text-chart-daily", "text-chart-high",
];
const GRAPHIC_BACKGROUNDS = [["bg-page"], ["bg-page", "bg-surface"], ["bg-overlay"], ["bg-map-bg"]];
test.describe("그래픽 색 대비(light)", () => {
  test.use({ colorScheme: "light" });
  test("지도 표식 색·등급 색·차트 선 색 / 페이지·패널·대화상자·지도 바탕 3:1 이상", async ({ page }) => {
    await page.goto("/");
    await page.locator("main").waitFor();
    // 바탕 묶음마다 겹친 div 안에 토큰 글자 색 탐침을 하나씩 둔다. 측정은 글자 대비와 같은 함수(조상 배경 합성)
    const { picked, unapplied } = await page.evaluate(({ id, graphics, backgrounds }) => {
      const root = document.body.appendChild(document.createElement("div"));
      root.id = id;
      // 토큰이 안 붙은 탐침의 글자 색. map-highlight(라이트)가 body 글자 색과 같아 헛판정하지 않게 어떤 토큰과도 다른 색을 준다(#148)
      root.style.color = "rgb(1, 2, 3)";
      const inherited = getComputedStyle(root).color;
      const spans = backgrounds.flatMap((layers, b) => {
        const box = layers.reduce<HTMLElement>((parent, cls) => {
          const d = parent.appendChild(document.createElement("div"));
          d.className = cls;
          return d;
        }, root);
        return graphics.map((cls, g) => {
          const s = box.appendChild(document.createElement("span"));
          s.id = `${id}-${b}-${g}`;
          s.className = cls;
          s.textContent = "probe";
          return s;
        });
      });
      return {
        picked: spans.map((s) => `#${s.id}`),
        unapplied: [...new Set(spans.filter((s) => getComputedStyle(s).color === inherited).map((s) => s.className))],
      };
    }, { id: GRAPHIC_PROBE_ID, graphics: GRAPHICS, backgrounds: GRAPHIC_BACKGROUNDS });
    // 칠해지지 않은 탐침(CSS 에 없는 클래스)은 body 글자 색이 되어 헛통과한다
    expect(unapplied, "적용되지 않은 토큰 클래스").toEqual([]);
    const r = await audit(page, `#${GRAPHIC_PROBE_ID}`, picked);
    expect(r.picked.every(Boolean), "탐침 요소").toBe(true);
    const rows = r.picked.map((m, i) => ({
      name: `${GRAPHICS[i % GRAPHICS.length]} / ${GRAPHIC_BACKGROUNDS[Math.floor(i / GRAPHICS.length)].join(">")}`, m: m!,
    }));
    test.info().annotations.push({ type: "최저 대비", description: Math.min(...rows.map((x) => x.m.ratio)).toFixed(2) });
    const failures = rows.filter(({ m }) => m.ratio < GRAPHIC_MIN).map(({ name, m }) => `${name} · ${m.fg} / ${m.bg} · ${m.ratio.toFixed(2)}`);
    expect.soft(failures, "3:1 미달 그래픽 색(토큰 / 바탕 · 색 / 합성한 바탕 · 대비)").toEqual([]);
  });
});

for (const theme of THEMES) for (const width of WIDTHS) {
  test.describe(`${theme} ${width}px`, () => {
    test.use({ colorScheme: theme });
    for (const state of STATES.filter((s) => !s.widths || s.widths.includes(width))) {
      test(`${state.name}: 보이는 글자 대비 4.5:1(큰 글자 3:1)·밑줄 3:1 이상`, async ({ page }) => {
        // 동작 줄이기: fade-up·pulse 등 애니메이션이 끝난 상태에서 잰다
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize({ width, height: HEIGHT });
        await page.goto(state.path ?? "/");
        await page.locator("main").waitFor();
        if (!state.path) await waitData(page); // 데이터(LIVE 배지·패널)는 홈에만 있다
        if (state.act) {
          await state.act(page);
          if (!state.path) await waitData(page);
        }
        // 방금 누른 요소의 hover 색이 아니라 평소 색을 잰다. 포인터를 치운 뒤의 전환(Firefox)까지 settle 이 기다리도록 먼저 옮긴다
        await page.mouse.move(0, 0);
        await settle(page);

        const r = await audit(page, state.root ?? "body", CHECK_STATES.includes(state) ? [CHECKED_ITEM, UNCHECKED_ITEM] : []);
        const failures = r.items.filter((m) => m.ratio < m.min).map(line);
        const underlineFailures = r.underlines.filter((m) => m.underlineRatio < UNDERLINE_MIN).map(underlineLine);
        const louder = r.underlines.filter((m) => m.underlineRatio > m.ratio)
          .map((m) => `${m.text} · 밑줄 ${m.underlineRatio.toFixed(2)} > 글자 ${m.ratio.toFixed(2)}`);
        const lowest = r.underlines.length ? Math.min(...r.underlines.map((m) => m.underlineRatio)).toFixed(2) : "–";
        test.info().annotations.push(
          { type: "측정 요소 수", description: `${r.items.length}(기준 미달 ${failures.length})` },
          { type: "밑줄 요소 수", description: `${r.underlines.length}(최저 ${lowest}, 3:1 미달 ${underlineFailures.length})` },
        );
        expect(r.items.length, "측정한 글자 요소 수(수집이 깨져 0건으로 통과하는 것을 막음)").toBeGreaterThan(0);
        if (state === HOME) expect(r.underlines.length, "기본 홈에서 잰 밑줄 요소 수(푸터 링크는 늘 보임)").toBeGreaterThan(0);
        // #91: 머리말 테마 전환(선택된 "시스템"·안 고른 두 버튼)도 잰다
        if (state === HOME) expect(r.items.map((m) => m.text), "테마 전환 버튼").toEqual(expect.arrayContaining(THEME_LABELS));
        expect.soft(failures, "기준 미달 글자(글자 · 글자 색 / 합성한 배경색 · 대비 < 기준)").toEqual([]);
        expect.soft(underlineFailures, "3:1 미달 밑줄(글자 · 밑줄 색 / 합성한 배경색 · 대비 < 3)").toEqual([]);
        // 위계: 밑줄은 같은 요소의 글자보다 옅다
        expect.soft(louder, "밑줄 대비가 같은 요소의 글자 대비보다 높음").toEqual([]);

        if (CHECK_STATES.includes(state)) {
          // 위계: 체크한 항목(취소선)이 체크 안 한 항목보다 흐리다
          const [checked, unchecked] = r.picked;
          expect(checked && unchecked, "체크한 항목·체크 안 한 항목 글자").toBeTruthy();
          test.info().annotations.push({ type: "체크 항목 대비", description: `체크 ${checked!.ratio.toFixed(2)} / 안 함 ${unchecked!.ratio.toFixed(2)}` });
          expect.soft(checked!.ratio, `체크한 항목 대비 < 체크 안 한 항목 대비(${unchecked!.ratio.toFixed(2)})`)
            .toBeLessThan(unchecked!.ratio);
        }
      });
    }
  });
}
