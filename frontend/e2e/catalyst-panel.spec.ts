import { expect, test, type Page } from "@playwright/test";
import type { CatalystData, CatalystEvent, CatalystType } from "../src/entities/catalyst/model/types";

// 이슈 #145(설계 5-5·6절) 위협·경고 사건 영역: 최근 14일 종류별 요약 막대, 목록(최대 10줄), 읽는 법 설명.
// 로컬 사건 데이터는 오래돼 최근 14일 사건이 없을 수 있어 사건 응답(/api/.../catalysts)을 모의 응답으로 바꾼다.
// 소스 쪽 문구·CatalystBars 삭제 검사는 tests/test_m2_frontend.py
const HEIGHT = 900;
const DATA_TIMEOUT_MS = 30_000;
const THREATS = "위협·경고 사건";
const BAR_NAME = /^최근 14일 종류별 사건 수/;
const BAR_H_PX = 28;
const RATIO_TOLERANCE_PX = 2;
const LIST_LIMIT = 10;
const TEXT_MIN = 4.5; // 칸 글자 / 칸 바탕(WCAG 1.4.3, 12px 글자)
const GRAPHIC_MIN = 3; // 칸 바탕 / 패널 면(WCAG 1.4.11)
const DATE = "2026-12-03"; // 마지막 하루 = 14일 기준일
const FIRST_DAY = "2026-11-20"; // 14일 안 첫날(DATE 포함 14일)
const OUTSIDE_DAY = "2026-11-19"; // 14일 밖

const DST = ["KOR", "JPN", "CHN", "USA", "RUS", "UKR", "ISR", "IRN", "SYR", "TWN", "IND", "PAK", "TUR"];
/** i 번째 줄: 받는 나라만 바꿔 줄 키(날짜-보낸-받은-종류)가 겹치지 않게 한다 */
const ev = (i: number, type: CatalystType, date = DATE, mentions = 10): CatalystEvent => ({
  date, type, mentions, events: 1, url: null,
  src: "PRK", dst: DST[i], src_name: "북한", dst_name: null, src_iso2: "KP", dst_iso2: null,
});
const data = (events: CatalystEvent[]): CatalystData => ({ events, daily: [{ date: DATE, mentions: 50 }] });

// 최후통첩 1 · 군사력 위협 4 · 무력 시위 2(순서를 섞어 둔다)
const MIXED = [
  ev(0, "군사력 위협"), ev(1, "무력 시위"), ev(2, "군사력 위협"), ev(3, "최후통첩"),
  ev(4, "군사력 위협"), ev(5, "무력 시위"), ev(6, "군사력 위협"),
];

const panel = (page: Page) => page.getByRole("heading", { name: THREATS, exact: true }).locator("xpath=ancestor::section[1]");
const bar = (page: Page) => panel(page).getByRole("img", { name: BAR_NAME });
const cells = (page: Page) => bar(page).locator(":scope > span");
const gloss = (page: Page) => panel(page).getByText("원문 제목과 다를 수 있습니다");

async function open(page: Page, events: CatalystEvent[], width = 1440) {
  await page.setViewportSize({ width, height: HEIGHT });
  await page.route((url) => url.pathname.endsWith("/catalysts"), (route) =>
    route.fulfill({ json: data(events), headers: { "access-control-allow-origin": "*" } }));
  await page.goto("/");
  await expect(gloss(page)).toBeVisible({ timeout: DATA_TIMEOUT_MS });
}

for (const width of [360, 1440]) {
  test(`요약 막대 ${width}px: 높이 28px, 칸 너비 1:4:2, 칸 글자·접근 이름`, async ({ page }) => {
    await open(page, MIXED, width);
    await expect(bar(page)).toHaveAttribute("aria-label", "최근 14일 종류별 사건 수: 최후통첩 1, 군사력 위협 4, 무력 시위 2");
    await expect(cells(page)).toHaveText(["최후통첩 1", "군사력 위협 4", "무력 시위 2"]);
    expect((await bar(page).boundingBox())!.height).toBeCloseTo(BAR_H_PX, 0);
    const [u, t, s] = await Promise.all((await cells(page).all()).map(async (c) => (await c.boundingBox())!.width));
    expect(Math.abs(t - 4 * u)).toBeLessThanOrEqual(RATIO_TOLERANCE_PX);
    expect(Math.abs(s - 2 * u)).toBeLessThanOrEqual(RATIO_TOLERANCE_PX);
    // 가로 넘침 없음
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test("0건 종류는 칸이 없다", async ({ page }) => {
  await open(page, MIXED.filter((e) => e.type !== "최후통첩"));
  await expect(cells(page)).toHaveText(["군사력 위협 4", "무력 시위 2"]);
  await expect(bar(page)).toHaveAttribute("aria-label", "최근 14일 종류별 사건 수: 군사력 위협 4, 무력 시위 2");
});

test("14일 사건이 0건이면 막대 없이 빈 문구", async ({ page }) => {
  await open(page, [ev(0, "최후통첩", OUTSIDE_DAY)]); // 14일 밖 사건만
  await expect(panel(page).getByText("최근 14일 동안 보도된 사건이 없습니다.")).toBeVisible();
  await expect(bar(page)).toHaveCount(0);
  await expect(panel(page).getByRole("listitem")).toHaveCount(0);
});

test("목록: 14일 안만, 날짜 내림차순·같은 날 언급 내림차순, 최대 10줄", async ({ page }) => {
  // 14일 안 12줄(첫날 1줄 + 기준일 11줄, 언급 1~11) + 14일 밖 1줄
  const inside = [ev(0, "무력 시위", FIRST_DAY, 99), ...Array.from({ length: 11 }, (_, i) => ev(i + 1, "군사력 위협", DATE, i + 1))];
  await open(page, [ev(12, "최후통첩", OUTSIDE_DAY, 500), ...inside]);
  const rows = panel(page).getByRole("listitem");
  await expect(rows).toHaveCount(LIST_LIMIT);
  // 기준일 줄이 언급 많은 순(11 → 2)으로 먼저 온다. 첫날 줄(언급 99)·14일 밖 줄은 10줄에 없다
  const mentions = await rows.evaluateAll((els) => els.map((el) => Number(el.textContent!.match(/보도 언급 (\d+)회/)![1])));
  expect(mentions).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  // 막대는 목록 10줄이 아니라 14일 안 줄 전부(12줄)를 센다. 14일 밖 최후통첩은 세지 않는다
  await expect(bar(page)).toHaveAttribute("aria-label", "최근 14일 종류별 사건 수: 군사력 위협 11, 무력 시위 1");
});

test("설명 문구가 있고 90일 막대·최후통첩 알림 문구가 없다", async ({ page }) => {
  await open(page, MIXED);
  const p = panel(page);
  await expect(p).toContainText("뉴스에 보도된 사건을 \"누가 누구에게, 무엇을\"으로 적었습니다. 보도가 많다고 전쟁이 난다는 뜻은 아닙니다.");
  await expect(p).toContainText("특정 안 됨: 기사에서 나라를 알아낼 수 없는 경우입니다(무장단체·시위대이거나 기사에 상대가 없음).");
  await expect(p).toContainText("밑줄 친 글은 그 사건을 가장 많이 다룬 기사입니다.");
  await expect(p).toContainText("제목은 기사 주소에서 뽑은 것이라 원문 제목과 다를 수 있습니다.");
  await expect(p).toContainText("A → B = A가 B를 향해 한 행동");
  await expect(p.getByText("최근 14일", { exact: true })).toBeVisible();
  const body = page.locator("body");
  await expect(body).not.toContainText("최근 90일 하루별 보도량");
  await expect(body).not.toContainText(/최후통첩 보도가 \d+건/);
});

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`막대 칸 대비(${colorScheme})`, () => {
    test.use({ colorScheme });
    test("칸 글자 / 칸 바탕 4.5:1, 칸 바탕 / 패널 면 3:1", async ({ page }) => {
      await open(page, MIXED);
      await expect(cells(page)).toHaveCount(3);
      const section = await panel(page).elementHandle();
      const result = await cells(page).evaluateAll((els, sec) => {
        const cv = document.createElement("canvas");
        cv.width = cv.height = 1;
        const ctx = cv.getContext("2d", { willReadFrequently: true })!;
        // 계산된 색(oklch 등 포함)을 칠해 sRGB 로 읽는다
        const rgb = (c: string) => {
          ctx.clearRect(0, 0, 1, 1);
          ctx.fillStyle = c;
          ctx.fillRect(0, 0, 1, 1);
          return Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3);
        };
        const lum = (c: string) => {
          const [r, g, b] = rgb(c).map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
        const surface = getComputedStyle(sec as Element).backgroundColor;
        return els.map((el) => {
          const bg = getComputedStyle(el).backgroundColor;
          return { text: el.textContent, glyph: ratio(getComputedStyle(el.firstElementChild!).color, bg), graphic: ratio(bg, surface) };
        });
      }, section);
      for (const r of result) {
        expect(r.glyph, `${r.text} 글자`).toBeGreaterThanOrEqual(TEXT_MIN);
        expect(r.graphic, `${r.text} 칸`).toBeGreaterThanOrEqual(GRAPHIC_MIN);
      }
    });
  });
}
