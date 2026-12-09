import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import type { Country } from "../src/entities/country/model/types";

// 이슈 #153(2-11) 홈 움직임 표(설계 5-7)와 동작 줄이기 실측.
// 근거: docs/plan/home-redesign/design.md 5-7·3절 반목표, 명세 docs/plan/home-redesign/issues/2-11-motion.md
// - 한국 → 일본: 350ms(±100ms) 때 점수·바늘이 두 값 사이, 800ms 뒤 일본 값. 바늘 전환 700ms
// - 90일 선 900ms, 패널 내용 420ms·시작 translateY 8px("자세히" 카드도 420ms)
// - 목록 줄 지연 min(n, 9) × 30ms(첫 화면·모드 전환), 다른 나라를 고를 때는 줄 애니메이션 0개. 변화량 막대 600ms
// - 첫 화면 300ms 안에 주목 국가 첫 줄을 누를 수 있음
// - 다 그려진 뒤 3초 동안 무한 반복 애니메이션은 ping 뿐
// - 동작 줄이기: 다음 프레임에 점수·바늘·패널·지도 변환이 최종 값, 실행 중 애니메이션 남은 시간 50ms 이하(ping 포함)
// 점수는 /api/countries 를 모의로 고쳐 고정한다(한국 20 → 일본 120: 350ms 때 반올림해도 두 값 사이)
const DESKTOP = { width: 1440, height: 900 };
const DATA_TIMEOUT_MS = 30_000;
const MAP_NAME = "국가별 전쟁 가능성 지수 세계 지도";
const HOME = { code: "KOR", title: "대한민국", score: 20 };
const JAPAN = { code: "JPN", numeric: "392", title: "일본", score: 120 };
const MID_MS = 350; // 중간을 재는 시각
const MID_TOLERANCE_MS = 100; // 전환이 끝나기 이만큼 전까지는 '중간'으로 봄
const END_MS = 800; // 이 뒤에는 새 값
const COUNT_MS = 700; // 점수 올라가기·바늘(설계 5-7)
const SPARK_MS = 900; // 90일 선
const SWAP_MS = 420; // 패널·자세히 나타남
const SWAP_FROM = /translateY\(8px\)|matrix\(1, 0, 0, 1, 0, 8\)/; // 시작 위치(아래 8px)
const ROW_STAGGER_MS = 30;
const ROW_STAGGER_MAX = 9; // 10번째 줄(0부터 9)부터 같은 지연
const BAR_MS = 600; // 변화량 막대
const CLICK_WITHIN_MS = 300; // 첫 화면에서 주목 국가 첫 줄을 누를 수 있기까지
const LOOP_WATCH_MS = 3000; // 무한 반복 애니메이션을 지켜보는 시간
const LOOP_SAMPLE_MS = 250;
const REDUCED_LEFT_MS = 50; // 동작 줄이기에서 실행 중 애니메이션의 남은 시간 상한
const FINAL_WAIT_MS = 1000; // "최종 값"을 확인하려고 더 기다리는 시간
const PING_CLASS = "animate-ping-slow";

const sheet = (page: Page) => page.locator("[data-sheet]");
const name = (page: Page) => sheet(page).getByRole("heading", { level: 2 });
const panel = (page: Page) => name(page).locator("xpath=ancestor::section[1]");
const listRows = (page: Page, title: string) =>
  page.getByRole("heading", { level: 3, name: title, exact: true }).locator("../..").locator("ul").first().locator(":scope > li");
const modeButton = (page: Page, label: string) =>
  page.getByRole("group", { name: "지도에서 볼 것" }).getByRole("button", { name: label, exact: true });
const mapLayer = (page: Page) => page.getByRole("img", { name: MAP_NAME }).locator(":scope > g");

/** 등장 애니메이션(유한 반복)이 끝날 때까지. 무한 반복(ping)은 제외 */
const settle = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations()
  .filter((a) => a.effect?.getTiming().iterations !== Infinity)
  .map((a) => a.finished.catch(() => null))));

/** 다음 애니메이션 프레임(rAF 안에서 바뀐 상태가 그려진 뒤)까지 */
const nextFrame = (page: Page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

interface AnimInfo { name: string; duration: number; delay: number; iterations: number; from: string | null }
/** 요소 자신의 애니메이션(CSS 애니메이션은 이름, 전환은 속성) */
const animsOf = (l: Locator) => l.evaluate((el): AnimInfo[] => el.getAnimations().map((a) => {
  const t = a.effect!.getTiming();
  const kf = (a.effect as KeyframeEffect).getKeyframes();
  return {
    name: "animationName" in a ? String(a.animationName) : "transitionProperty" in a ? String(a.transitionProperty) : "",
    duration: Number(t.duration),
    delay: Number(t.delay ?? 0),
    iterations: Number(t.iterations ?? 1),
    from: kf[0]?.transform ? String(kf[0].transform) : null,
  };
}));

/** 한국·일본 점수를 고정한 모의 응답 */
async function mockScores(page: Page) {
  await page.route((url) => url.pathname === "/api/countries", async (route: Route) => {
    const res = await route.fetch();
    const list: Country[] = await res.json();
    for (const t of [HOME, JAPAN]) {
      const c = list.find((x) => x.code === t.code)!;
      c.latest = { ...c.latest, blended: t.score };
    }
    await route.fulfill({ response: res, json: list });
  });
}

async function open(page: Page) {
  await page.setViewportSize(DESKTOP);
  await page.goto("/");
  await expect(name(page)).toHaveText(HOME.title, { timeout: DATA_TIMEOUT_MS });
  await expect(page.getByText("불러오는 중")).toHaveCount(0, { timeout: DATA_TIMEOUT_MS });
  await expect(panel(page).locator("svg[data-spark]")).toBeVisible({ timeout: DATA_TIMEOUT_MS });
  await settle(page);
}

/** 지도에서 일본을 누른다(날지 않고 고르기만) */
const clickJapan = (page: Page) => page.locator(`svg path.cursor-pointer[data-n="${JAPAN.numeric}"]`).dispatchEvent("click");

/** 고르지 않은 첫 줄의 번호 */
const firstUnselected = (rows: Locator) => rows.evaluateAll((els) => els.findIndex((el) => !el.querySelector("button[aria-current]")));

const scoreText = (page: Page) => panel(page).locator("[data-score]").innerText();
const needleX = (page: Page) => panel(page).locator("[data-needle]").evaluate((el) => el.getBoundingClientRect().x);

test.afterEach(async ({ page }) => { await page.unrouteAll({ behavior: "ignoreErrors" }); });

test("한국 → 일본: 350ms 때 점수·바늘이 두 값 사이, 800ms 뒤 일본 값, 바늘 전환 700ms", async ({ page }) => {
  await mockScores(page);
  await open(page);
  expect(await scoreText(page)).toBe(String(HOME.score));
  const x0 = await needleX(page);
  // 누르기와 재기를 한 번에 페이지 안에서: 왕복 시간이 재는 시각을 흐리지 않게
  const mid = await page.evaluate(async ({ numeric, ms }) => {
    const land = document.querySelector(`svg path.cursor-pointer[data-n="${numeric}"]`)!;
    const t0 = performance.now();
    land.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    const needle = document.querySelector<HTMLElement>("[data-sheet] [data-needle]")!;
    await new Promise<void>((done) => {
      const tick = () => (performance.now() - t0 >= ms ? done() : requestAnimationFrame(tick));
      requestAnimationFrame(tick);
    });
    return {
      at: performance.now() - t0,
      score: document.querySelector<HTMLElement>("[data-sheet] [data-score]")!.innerText,
      x: needle.getBoundingClientRect().x,
      // 중간(350ms)에는 700ms 전환이 아직 돈다
      anims: needle.getAnimations().map((a) => Number(a.effect!.getTiming().duration)),
    };
  }, { numeric: JAPAN.numeric, ms: MID_MS });
  // 클릭 뒤 첫 프레임이 WebKit 에서 100~200ms 늘어질 수 있어, 전환 도중이기만 하면 됨
  expect(mid.at >= MID_MS && mid.at <= COUNT_MS - MID_TOLERANCE_MS, `잰 시각 ${mid.at}ms`).toBe(true);
  await expect(name(page)).toHaveText(JAPAN.title);
  const s = Number(mid.score);
  expect.soft(s > HOME.score && s < JAPAN.score, `${mid.at.toFixed(0)}ms 점수 ${mid.score}`).toBe(true);
  expect.soft(mid.anims, "바늘 전환 길이").toEqual([COUNT_MS]);
  await page.waitForTimeout(END_MS - mid.at);
  expect(await scoreText(page), `${END_MS}ms 뒤 점수`).toBe(String(JAPAN.score));
  const x1 = await needleX(page);
  expect.soft(mid.x > x0 && mid.x < x1, `바늘 x ${x0} → ${mid.x} → ${x1}`).toBe(true);
});

test("대상이 바뀌면 90일 선 900ms, 패널 내용·자세히 카드 420ms·아래 8px 에서 나타남", async ({ page }) => {
  await open(page);
  await clickJapan(page);
  await expect(name(page)).toHaveText(JAPAN.title);
  const swap = await animsOf(panel(page));
  expect.soft(swap.map((a) => a.duration), "패널 내용 나타남 길이").toEqual([SWAP_MS]);
  expect.soft(swap[0]?.from ?? "", "패널 시작 transform").toMatch(SWAP_FROM);
  // 90일 선은 일본 추이를 받은 뒤 다시 붙어 그려진다
  const line = panel(page).locator("svg[data-spark] path");
  await expect(line).toBeVisible({ timeout: DATA_TIMEOUT_MS });
  expect.soft((await animsOf(line)).map((a) => a.duration), "90일 선 그려짐 길이").toEqual([SPARK_MS]);
  // "자세히" 카드(위협·경고 사건 | 뉴스)는 대상마다 새로 그려진다. 데이터를 받기 전에 재야 해서 카드 테두리(section)만 본다
  const cards = page.locator("#detail section");
  await expect(cards.first()).toBeVisible();
  for (const a of await cards.first().evaluate((el) => el.getAnimations().map((x) => Number(x.effect!.getTiming().duration)))) {
    expect.soft(a, "자세히 카드 나타남 길이").toBe(SWAP_MS);
  }
});

test("첫 화면 주목 국가 줄 지연 min(n, 9)×30ms, 다른 나라를 골라도 줄 애니메이션 다시 없음", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto("/");
  const rows = listRows(page, "주목 국가");
  await expect(rows.first()).toBeAttached({ timeout: DATA_TIMEOUT_MS });
  const delays = await rows.evaluateAll((els) => els.map((el) => getComputedStyle(el).animationDelay));
  expect(delays.length, "주목 국가 줄 수").toBeGreaterThan(1);
  delays.forEach((d, n) => expect.soft(d, `${n}번째 줄 지연`).toBe(`${(Math.min(n, ROW_STAGGER_MAX) * ROW_STAGGER_MS) / 1000}s`));
  await settle(page);
  // 고르지 않은 줄을 누른다(번호로 잡아 둔다: 누른 뒤에는 그 줄에 aria-current 가 붙는다)
  const pick = rows.nth(await firstUnselected(rows));
  await pick.getByRole("button").click();
  await expect(pick.getByRole("button")).toHaveAttribute("aria-current", "true");
  const counts = await rows.evaluateAll((els) => els.map((el) => el.getAnimations().length));
  expect(counts, "줄마다 애니메이션 수").toEqual(counts.map(() => 0));
});

test("모드를 바꾸면 줄 지연이 다시 적용되고 변화량 막대가 600ms 로 자람", async ({ page }) => {
  await open(page);
  await modeButton(page, "분쟁 쌍").click();
  const rows = listRows(page, "분쟁 쌍");
  await expect(rows.first()).toBeAttached();
  const info = await rows.evaluateAll((els) => els.map((el) => ({
    delay: getComputedStyle(el).animationDelay,
    running: el.getAnimations().length,
  })));
  info.forEach(({ delay, running }, n) => {
    expect.soft(delay, `분쟁 쌍 ${n}번째 줄 지연`).toBe(`${(Math.min(n, ROW_STAGGER_MAX) * ROW_STAGGER_MS) / 1000}s`);
    expect.soft(running, `분쟁 쌍 ${n}번째 줄 애니메이션`).toBe(1);
  });
  const bars = page.locator("span.animate-grow");
  await expect(bars.first()).toBeAttached();
  const durations = await bars.evaluateAll((els) => els.map((el) => el.getAnimations().map((a) => Number(a.effect!.getTiming().duration))));
  expect(durations.length, "변화량 막대 수").toBeGreaterThan(0);
  durations.forEach((d, i) => expect.soft(d, `막대 ${i}`).toEqual([BAR_MS]));
});

test("첫 화면 300ms 안에 주목 국가 첫 줄을 누를 수 있음", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  // 첫 줄 단추가 생긴 시각과, 그 단추가 누른 점에 맞는지(가려지지 않음)를 페이지 안에서 잰다
  await page.addInitScript(() => {
    const w = window as unknown as { __row?: { at: number; x: number; y: number; hit: boolean }; __clickAt?: number };
    const poll = () => {
      const h = [...document.querySelectorAll("h3")].find((e) => e.textContent === "주목 국가");
      const btn = h?.parentElement?.parentElement?.querySelector<HTMLElement>("ul > li button");
      if (!btn) return requestAnimationFrame(poll);
      const r = btn.getBoundingClientRect();
      const x = r.x + r.width / 2;
      const y = r.y + r.height / 2;
      w.__row = { at: performance.now(), x, y, hit: btn.contains(document.elementFromPoint(x, y)) };
      btn.addEventListener("click", () => { w.__clickAt ??= performance.now(); }, { once: true });
    };
    requestAnimationFrame(poll);
  });
  await page.goto("/");
  const handle = await page.waitForFunction(() => (window as unknown as { __row?: unknown }).__row, null, { timeout: DATA_TIMEOUT_MS });
  const row = (await handle.jsonValue()) as { at: number; x: number; y: number; hit: boolean };
  await page.mouse.click(row.x, row.y);
  const clickAt = await page.evaluate(() => (window as unknown as { __clickAt?: number }).__clickAt);
  expect(row.hit, "첫 줄 가운데가 그 단추에 맞음").toBe(true);
  expect(clickAt, "첫 줄 단추가 눌림").toBeDefined();
  expect(clickAt! - row.at, "첫 줄이 생긴 뒤 누르기까지(ms)").toBeLessThanOrEqual(CLICK_WITHIN_MS);
  const first = listRows(page, "주목 국가").first();
  const label = (await first.locator("button > span").first().locator("span").first().innerText()).trim();
  await expect(name(page), "누른 줄의 나라가 패널에").toHaveText(label, { timeout: DATA_TIMEOUT_MS });
  await expect(first.getByRole("button")).toHaveAttribute("aria-current", "true");
});

test("첫 화면이 다 그려진 뒤 3초 동안 무한 반복 애니메이션은 ping 뿐", async ({ page }) => {
  await open(page);
  const others = await page.evaluate(({ ms, step, ping }) => new Promise<string[]>((done) => {
    const bad = new Set<string>();
    const end = performance.now() + ms;
    const check = () => {
      for (const a of document.getAnimations()) {
        if (a.effect?.getTiming().iterations !== Infinity) continue;
        const el = (a.effect as KeyframeEffect).target;
        if (!el?.classList.contains(ping)) bad.add(`${el?.tagName}.${el?.getAttribute("class")}`);
      }
      if (performance.now() < end) setTimeout(check, step); else done([...bad]);
    };
    check();
  }), { ms: LOOP_WATCH_MS, step: LOOP_SAMPLE_MS, ping: PING_CLASS });
  expect(others, "ping 이 아닌 무한 반복 애니메이션").toEqual([]);
});

test.describe("동작 줄이기", () => {
  test.beforeEach(async ({ page }) => { await page.emulateMedia({ reducedMotion: "reduce" }); });

  /** 실행 중인 애니메이션의 남은 시간(ms) 최댓값과 그 대상 */
  const longestLeft = (page: Page) => page.evaluate(() => document.getAnimations()
    .filter((a) => a.playState === "running")
    .map((a) => {
      const c = a.effect!.getComputedTiming();
      return { left: Number(c.endTime) - Number(a.currentTime ?? 0), what: (a.effect as KeyframeEffect).target?.getAttribute("class") ?? "" };
    })
    .sort((x, y) => y.left - x.left)[0] ?? { left: 0, what: "" });

  test("대상을 바꾸면 다음 프레임에 점수·바늘·패널 내용이 최종 상태, 남은 애니메이션 50ms 이하(ping 포함)", async ({ page }) => {
    await mockScores(page);
    await open(page);
    await clickJapan(page);
    await nextFrame(page);
    const look = () => Promise.all([
      scoreText(page),
      needleX(page),
      panel(page).evaluate((el) => { const s = getComputedStyle(el); return `${s.opacity} ${s.transform}`; }),
    ]);
    const now = await look();
    const left = await longestLeft(page);
    expect.soft(left.left, `남은 시간이 가장 긴 애니메이션: ${left.what}`).toBeLessThanOrEqual(REDUCED_LEFT_MS);
    expect.soft(now[0], "점수").toBe(String(JAPAN.score));
    expect.soft(now[2], "패널 내용(불투명도·이동)").toBe("1 none");
    await page.waitForTimeout(FINAL_WAIT_MS);
    expect(now, "다음 프레임 값이 1초 뒤와 같음(최종 상태)").toEqual(await look());
  });

  test("목록에서 고르면 다음 프레임에 지도 변환이 최종 값", async ({ page }) => {
    await open(page);
    const before = await mapLayer(page).getAttribute("transform");
    const rows = listRows(page, "주목 국가");
    const row = rows.nth(await firstUnselected(rows));
    await row.getByRole("button").click();
    await nextFrame(page);
    const now = await mapLayer(page).getAttribute("transform");
    expect(now, "지도가 그 나라로 옮겨 감").not.toBe(before);
    const left = await longestLeft(page);
    expect.soft(left.left, `남은 시간이 가장 긴 애니메이션: ${left.what}`).toBeLessThanOrEqual(REDUCED_LEFT_MS);
    await page.waitForTimeout(FINAL_WAIT_MS);
    expect(await mapLayer(page).getAttribute("transform"), "다음 프레임 값이 1초 뒤와 같음").toBe(now);
  });
});
