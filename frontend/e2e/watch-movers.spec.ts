import { expect, test, type Locator, type Page } from "@playwright/test";
import type { Country } from "../src/entities/country/model/types";

// 이슈 #149(2-7) 지도 아래 묶음(주목 국가 | 이번 주 변화) 실측.
// 근거: docs/plan/home-redesign/design.md 5-1(4번)·5-4·2절·8절, 명세 docs/plan/home-redesign/issues/2-7-watch-movers.md
// - 묶음에 h3 "주목 국가"·"이번 주 변화". 1080px 이상 두 칸 같은 윗변(2px)·나란히, 360px 위아래
// - 주목 국가 줄 수 = min(8, watchList 길이), 점수 내림차순, 이유는 " · "로 이은 한 줄(모의 응답)
// - 고른 줄만 aria-current="true", 왼쪽 테두리 = --accent·2px 이상
// - 이번 주 변화 오른·내린 나라 각 최대 5줄, 막대 너비 ∝ |변화량|(가장 큰 줄 100%, 2px)
// - 1440px 목록에서 고르면 지도 transform 이 700ms(±150ms) 바뀐 뒤 멈춤, 나라가 지도의 60%(5%p), scrollY 그대로
// - 360px 지도가 화면 밖일 때 고르면 1.5초 안에 지도 윗변이 화면 안 + 그 나라로 날아가 있음
// - 날아가는 중 지도를 끌면 멈춤(놓은 뒤 300ms 동안 transform 그대로)
const HEIGHT = 900;
const DATA_TIMEOUT_MS = 30_000;
const MAP_NAME = "국가별 전쟁 가능성 지수 세계 지도";
const COUNTRIES_API = "**/api/countries";
const WIDE_WIDTHS = [1080, 1440];
const PHONE_W = 360;
const DESKTOP_W = 1440;
const SAME_TOP_PX = 2;
const BAR_TOLERANCE_PX = 2;
const WATCH_N = 8;
const MOVER_N = 5;
const MOCK_WATCH = 12; // 모의 응답에서 주목 국가 사유를 줄 나라 수(8 보다 많게)
const LOW_SCORE = 40; // 사유가 생기지 않는 점수(종합 고위험 100 미만)
// 첫 줄(점수 가장 높음): 전쟁 중 + 미 국무부 4단계
const TOP_REASONS = "전쟁 중 · 여행경보 최고 단계";
const MOVER_DELTAS = [40, 30, 20, 10, 5, -20, -15, -10, -5, -2]; // 모의 변화량(가장 큰 |변화량| 40)
// 날아가기: 본토와 섬까지 든 범위가 같고(1% 안) 배율이 5배 한도 안인 나라 = 브라질(배율 약 2.5)
const FLY_NUMERIC = "076";
const FLY_MS = 700;
const FLY_MS_TOLERANCE = 150;
const FLY_FILL = 0.6;
const FILL_TOLERANCE = 0.05;
const SETTLE_MS = 1_500; // 날아가기가 끝나기를 기다리는 시간(명세 "1.5초 안에")
const RECORD_MS = 4_000; // 프레임 기록 시간(누르기까지 걸린 시간 + 날아가기를 덮음)
const DRAG_AFTER_MS = 200; // 날아가는 중 끌기 시작 시각
const DRAG_PX = 60;
const DRAG_STEPS = 4;
const STILL_MS = 300;

/** 모든 나라의 사유·변화를 지우고 edit 로 원하는 나라만 고친 모의 응답 */
async function mockCountries(page: Page, edit: (cs: Country[]) => void) {
  await page.route(COUNTRIES_API, async (route) => {
    const response = await route.fetch();
    const cs: Country[] = await response.json();
    for (const c of cs) {
      c.status = null;
      c.live = null;
      c.advisory = [];
      c.latest = { ...c.latest, blended: LOW_SCORE, weekly: LOW_SCORE };
      c.week_ago = null;
    }
    edit(cs);
    await route.fulfill({ response, json: cs });
  });
}

/** 브라질을 주목 국가 첫 줄·오른 나라 첫 줄로 만든다 */
const mockFlyTarget = (page: Page) => mockCountries(page, (cs) => {
  const c = cs.find((x) => x.numeric === FLY_NUMERIC)!;
  c.status = "전쟁 중";
  c.latest = { ...c.latest, blended: 150 };
  c.week_ago = { date: c.latest.date, blended: 0 };
});

async function open(page: Page, width: number) {
  await page.setViewportSize({ width, height: HEIGHT });
  await page.goto("/");
  await page.locator("main").waitFor();
  await expect(page.getByText("불러오는 중")).toHaveCount(0, { timeout: DATA_TIMEOUT_MS });
  await expect(page.getByRole("heading", { level: 3, name: "주목 국가", exact: true })).toBeVisible();
}

/** 묶음의 한 칸(제목 h3 의 조부모: h3 와 설명을 묶은 줄의 부모) */
const block = (page: Page, name: string) => page.getByRole("heading", { level: 3, name, exact: true }).locator("../..");
const watchRows = (page: Page) => block(page, "주목 국가").locator("li button");
const map = (page: Page) => page.getByRole("img", { name: MAP_NAME });
const transform = (page: Page) => map(page).locator(":scope > g").first().getAttribute("transform");

async function rect(l: Locator) {
  const b = await l.boundingBox();
  expect(b, "요소가 화면에 없음").not.toBeNull();
  return { ...b!, right: b!.x + b!.width, bottom: b!.y + b!.height };
}

/** 누른 시각(window.__click)과 프레임마다 [시각, 지도 transform](window.__frames)을 recordMs 동안 모은다 */
const recordFrames = (page: Page, recordMs: number) => map(page).evaluate((svg, ms) => {
  const w = window as unknown as { __frames: [number, string | null][]; __click: number; __recorded: boolean };
  const g = svg.querySelector(":scope > g")!;
  w.__frames = [];
  w.__recorded = false;
  document.addEventListener("click", () => { w.__click = performance.now(); }, { capture: true, once: true });
  const t0 = performance.now();
  const tick = (now: number) => {
    w.__frames.push([now, g.getAttribute("transform")]);
    if (now - t0 < ms) requestAnimationFrame(tick);
    else w.__recorded = true;
  };
  requestAnimationFrame(tick);
}, recordMs);

/** 날아간 시간의 범위 [min, max]. transform 은 프레임 사이에서만 보이고, 개발 서버에서는 누른 뒤 요약이 다시 그려지느라
 *  프레임·React 반영이 200~500ms 씩 늦기도 해(WebKit·Firefox) 한 점으로 재면 날아가기와 무관하게 흔들린다.
 *  max = 마지막 변경 − 누른 시각(시작은 누른 뒤), min = 마지막 변경 앞 프레임 − 처음 변경(끝은 그 프레임 뒤, 시작은 처음 변경 전) */
const flyDuration = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { __frames: [number, string | null][]; __click: number };
  const f = w.__frames;
  const first = f.findIndex(([, tf]) => tf !== f[0][1]);
  const last = f.findLastIndex(([, tf], i) => i > 0 && tf !== f[i - 1][1]);
  // 실패 메시지용: 누른 시각 기준 프레임 시각, 바뀐 프레임은 *
  const trace = f.map(([t, tf], i) => `${Math.round(t - w.__click)}${i > 0 && tf !== f[i - 1][1] ? "*" : ""}`).join(" ");
  return first < 1 ? null : { min: f[last - 1][0] - f[first][0], max: f[last][0] - w.__click, trace };
});

/** 고른 나라(맨 위 굵은 테두리)가 지도에서 차지하는 비율(가로·세로 중 큰 쪽) */
const fill = (page: Page) => map(page).evaluate((svg, n) => {
  const s = svg.getBoundingClientRect();
  const r = svg.querySelector(`path[data-n="${n}"][filter="url(#glow)"]`)!.getBoundingClientRect();
  return Math.max(r.width / s.width, r.height / s.height);
}, FLY_NUMERIC);

for (const width of [PHONE_W, ...WIDE_WIDTHS]) {
  test(`${width}px: 지도 아래 묶음 h3 두 칸, ${width >= WIDE_WIDTHS[0] ? "같은 윗변·나란히" : "위아래"}`, async ({ page }) => {
    await open(page, width);
    const [w, m] = await Promise.all([rect(block(page, "주목 국가")), rect(block(page, "이번 주 변화"))]);
    expect(w.y, "묶음이 지도 아래").toBeGreaterThanOrEqual((await rect(map(page))).bottom);
    if (width >= WIDE_WIDTHS[0]) {
      expect(Math.abs(w.y - m.y), "두 칸 윗변 차이").toBeLessThanOrEqual(SAME_TOP_PX);
      expect(m.x, "이번 주 변화가 주목 국가 오른쪽").toBeGreaterThanOrEqual(w.right - SAME_TOP_PX);
    } else {
      expect(m.y, "이번 주 변화가 주목 국가 아래").toBeGreaterThanOrEqual(w.bottom - SAME_TOP_PX);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "가로 넘침 없음").toBe(true);
  });
}

test("주목 국가: 모의 12개국 → 8줄, 점수 내림차순, 이유는 ' · ' 한 줄", async ({ page }) => {
  await mockCountries(page, (cs) => {
    cs.filter((c) => c.code !== "KOR").slice(0, MOCK_WATCH).forEach((c, i) => {
      c.status = "무력 충돌";
      c.latest = { ...c.latest, blended: 90 - i, weekly: 90 - i };
      if (i === 0) {
        c.status = "전쟁 중";
        c.advisory = [{ source: "us_state", name: "미 국무부", level: 4, max_level: 4, label: "여행 금지", date: null, summary: null, url: null }];
      }
    });
  });
  await open(page, DESKTOP_W);
  const rows = watchRows(page);
  await expect(rows).toHaveCount(WATCH_N);
  const scores = await rows.evaluateAll((els) => els.map((e) => Number(e.lastElementChild!.textContent)));
  expect(scores, "점수 내림차순").toEqual([...scores].sort((a, b) => b - a));
  await expect(rows.first()).toContainText(TOP_REASONS);
});

test("고른 줄: aria-current, 왼쪽 테두리 --accent·2px 이상, 다른 줄에는 없음", async ({ page }) => {
  await open(page, DESKTOP_W);
  const rows = watchRows(page);
  const row = rows.nth(1);
  await row.click();
  await expect(row).toHaveAttribute("aria-current", "true");
  // 줄 색 전환(transition 150ms)이 끝난 뒤 잰다
  await row.evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
  const r = await rows.evaluateAll((els) => {
    const probe = document.body.appendChild(document.createElement("span"));
    probe.style.color = "var(--accent)";
    const accent = getComputedStyle(probe).color;
    probe.remove();
    return els.map((e) => ({
      current: e.getAttribute("aria-current"),
      color: getComputedStyle(e).borderLeftColor,
      width: parseFloat(getComputedStyle(e).borderLeftWidth),
      accent,
    }));
  });
  expect(r.filter((x) => x.current === "true"), "고른 줄 하나").toHaveLength(1);
  expect(r[1].color, "고른 줄 왼쪽 테두리 = --accent").toBe(r[1].accent);
  expect(r[1].width).toBeGreaterThanOrEqual(2);
  expect(r.filter((x, i) => i !== 1 && (x.current !== null || x.color === x.accent)), "다른 줄은 고른 표시 없음").toEqual([]);
});

test("이번 주 변화: 각 최대 5줄, 막대 너비 ∝ |변화량|(가장 큰 줄 100%)", async ({ page }) => {
  await mockCountries(page, (cs) => {
    cs.slice(0, MOVER_DELTAS.length).forEach((c, i) => {
      c.week_ago = { date: c.latest.date, blended: LOW_SCORE - MOVER_DELTAS[i] };
    });
  });
  await open(page, DESKTOP_W);
  const max = Math.max(...MOVER_DELTAS.map(Math.abs));
  for (const title of ["오른 나라", "내린 나라"]) {
    const rows = block(page, "이번 주 변화").getByRole("heading", { level: 4, name: title }).locator("..").locator("li button");
    await expect(rows).toHaveCount(MOVER_N);
    const bars = await rows.evaluateAll((els) => els.map((e) => {
      const track = e.firstElementChild!;
      return {
        delta: Number(e.lastElementChild!.textContent!.replace("−", "-")),
        bar: track.lastElementChild!.getBoundingClientRect().width,
        track: track.getBoundingClientRect().width,
      };
    }));
    for (const b of bars) {
      expect(Math.abs(b.bar - (Math.abs(b.delta) / max) * b.track), `${title} ${b.delta} 막대 ${b.bar}px / ${b.track}px`)
        .toBeLessThanOrEqual(BAR_TOLERANCE_PX);
    }
  }
});

for (const list of ["주목 국가", "이번 주 변화"]) {
  test(`1440px: ${list} 줄을 누르면 지도가 700ms 동안 그 나라로 날아가고 scrollY 그대로`, async ({ page }) => {
    await mockFlyTarget(page);
    await open(page, DESKTOP_W);
    const row = block(page, list).locator("li button").first();
    await row.scrollIntoViewIfNeeded();
    const scrollY = await page.evaluate(() => window.scrollY);
    await recordFrames(page, RECORD_MS);
    await row.click();
    await page.waitForTimeout(SETTLE_MS);
    // 누르기까지 걸린 시간이 길어도 기록이 날아가기 끝을 덮도록, 기록이 끝날 때까지 기다린다
    await page.waitForFunction(() => (window as unknown as { __recorded: boolean }).__recorded);
    const fly = await flyDuration(page);
    expect(fly, "transform 이 바뀜").not.toBeNull();
    // 가능한 범위 [min, max] 가 700ms(±150ms) 와 겹치면 통과
    const msg = `날아간 시간 ${fly!.min.toFixed(0)}~${fly!.max.toFixed(0)}ms (프레임 ${fly!.trace})`;
    expect(fly!.max, msg).toBeGreaterThanOrEqual(FLY_MS - FLY_MS_TOLERANCE);
    expect(fly!.min, msg).toBeLessThanOrEqual(FLY_MS + FLY_MS_TOLERANCE);
    const before = await transform(page);
    await page.waitForTimeout(STILL_MS);
    expect(await transform(page), "멈춤").toBe(before);
    expect(Math.abs((await fill(page)) - FLY_FILL), "나라가 지도에서 차지하는 비율").toBeLessThanOrEqual(FILL_TOLERANCE);
    expect(await page.evaluate(() => window.scrollY), "scrollY 그대로").toBe(scrollY);
  });
}

test("360px: 지도가 화면 밖일 때 목록에서 고르면 1.5초 안에 지도 윗변이 화면 안, 그 나라로 날아가 있음", async ({ page }) => {
  await mockFlyTarget(page);
  await open(page, PHONE_W);
  const row = watchRows(page).first();
  await row.evaluate((e) => e.scrollIntoView({ block: "start" }));
  expect((await rect(map(page))).y, "누르기 전 지도 윗변이 화면 위로 나감").toBeLessThan(0);
  await row.click();
  await page.waitForTimeout(SETTLE_MS);
  const top = (await rect(map(page))).y;
  expect(top >= 0 && top < HEIGHT, `지도 윗변 ${top}px`).toBe(true);
  expect(Math.abs((await fill(page)) - FLY_FILL), "나라가 지도에서 차지하는 비율").toBeLessThanOrEqual(FILL_TOLERANCE);
});

test("날아가는 중 지도를 끌면 날아가기가 멈춘다", async ({ page }) => {
  await mockFlyTarget(page);
  await open(page, DESKTOP_W);
  const row = watchRows(page).first();
  await row.scrollIntoViewIfNeeded();
  await row.click();
  await page.waitForTimeout(DRAG_AFTER_MS);
  // 끌기 전에 지도를 화면으로(지도 스크롤은 날아가기와 무관)
  const m = await rect(map(page).locator(".."));
  const visibleTop = Math.max(m.y, 0);
  const y = (visibleTop + Math.min(m.bottom, HEIGHT)) / 2;
  const x = m.x + m.width / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + DRAG_PX, y, { steps: DRAG_STEPS });
  await page.mouse.up();
  // WebKit 은 끌기 이벤트를 늦게 처리하기도 해, 두 프레임 기다린 뒤의 위치를 "끈 위치"로 본다
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const after = await transform(page);
  await page.waitForTimeout(STILL_MS);
  expect(await transform(page), "끈 뒤 transform 그대로").toBe(after);
});
