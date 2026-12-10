import { chromium, expect, test, type Locator, type Page } from "@playwright/test";
import { GO_BAG_ITEMS, KIT_STORAGE_KEY } from "../src/entities/guide/model/kit";
import type { Kit3DProbe } from "../src/widgets/kit-3d/ui/Kit3DScene";

// 이슈 #174 3D 무대(widgets/kit-3d): 무대가 화면에 들어올 때만 three.js·모델·디코더를 받고, 체크하면 물건이 들어가고 빠진다.
// 무대 계약(data-scene·data-shown, 탭·타일)은 emergency-kit.spec.ts(#173), 무대 높이는 emergency.spec.ts.
//
// 화면 선택자 계약 (구현은 이 계약을 따른다. #173 무대 계약 위에 더한다)
// - 무대 루트(#kit 안 [data-scene])에 data-mode="3d" | "image". 3D 가 그려지면 "3d", 그 전·못 쓸 때는 "image"(정지 이미지가 보임)
// - 3D 일 때 무대 안 canvas 하나, 접근 이름 "3D 모델. 끌어서 돌려 볼 수 있습니다". 못 쓰면 canvas 가 없다
// - canvas 의 kit3d 속성(Kit3DProbe, 테스트용): item(목록, 번호) → { y, rest, inScene }, disposed(언마운트 뒤 정리 끝)
// - 360px 터치 기기에서 canvas 는 touch-action: pan-y(세로로 끌면 페이지가 스크롤)
const PATH = "/emergency";
const WIDE = 1440;
const HEIGHT = 900;
const SHORT = 300; // 무대가 첫 화면 밖에 오는 높이(1440 폭에서 무대 위쪽이 약 390px)
const PHONE = 360;
const PHONE_HEIGHT = 780;
const STAGE = "#kit [data-scene]";
const CANVAS_NAME = "3D 모델. 끌어서 돌려 볼 수 있습니다";
const LOAD_TIMEOUT_MS = 30_000; // 개발 서버가 three 조각을 처음 컴파일하는 시간까지
const TEST_TIMEOUT_MS = 90_000;
const SETTLE_MS = 2_000; // 무대가 화면에 들어온 뒤 요청·실패 처리가 끝나기를 기다리는 시간(기다릴 사건이 없는 경우)
const MOVE_DONE_MS = 2_000; // 떨어지기·올라가기(600ms)가 끝나기를 기다리는 한도
const SWIPE_PX = 240; // 무대 위를 세로로 끄는 거리
const SWIPE_STEPS = 8;
const THREE_MARK = "THREE.WebGLRenderer"; // three.js 코드에만 있는 글자(압축해도 남는 경고 문구)
const ASSET = /\/(?:models\/[^/]+\.glb|draco\/)/;

test.describe.configure({ timeout: TEST_TIMEOUT_MS });

type ProbeCanvas = HTMLCanvasElement & { kit3d: Kit3DProbe };

const stageOf = (page: Page) => page.locator(STAGE);
const canvasOf = (page: Page) => stageOf(page).getByRole("img", { name: CANVAS_NAME, exact: true });
const tileOf = (page: Page, i: number) => page.locator("#kit").getByRole("tabpanel").locator("button[aria-pressed]").nth(i);

/** /emergency 를 열고 하이드레이션(계산기 인원 칸이 readOnly 를 벗음)까지 기다린다. 무대는 스크롤하지 않는다 */
async function open(page: Page, width = WIDE, height = HEIGHT) {
  await page.setViewportSize({ width, height });
  await page.goto(PATH, { waitUntil: "networkidle" });
  await expect(page.getByRole("spinbutton", { name: "가구원 수", exact: true })).not.toHaveAttribute("readonly");
}

const hasWebGL = (page: Page) => page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"));

/** 무대로 스크롤하고 3D 가 뜨기를 기다린다 */
async function open3D(page: Page, width = WIDE, height = HEIGHT) {
  await open(page, width, height);
  test.skip(!(await hasWebGL(page)), "이 브라우저는 WebGL2 가 없다");
  await stageOf(page).scrollIntoViewIfNeeded();
  await expect(stageOf(page), "3D 로 바뀜").toHaveAttribute("data-mode", "3d", { timeout: LOAD_TIMEOUT_MS });
}

const item = (canvas: Locator, list: "bag" | "stock", i: number) =>
  canvas.evaluate((c, [l, n]) => (c as ProbeCanvas).kit3d.item(l, n), [list, i] as const);
const nextFrame = (page: Page) => page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));

function consoleErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

test("무대가 화면 밖이면 three.js 조각·/models/·/draco/ 요청 0건, 스크롤하면 요청이 생기고 data-mode=3d", async ({ page }) => {
  const assets: string[] = [];
  const threeChunks: string[] = [];
  page.on("request", (r) => {
    if (ASSET.test(r.url())) assets.push(r.url());
  });
  page.on("response", async (r) => {
    if (!/\.js(?:\?|$)/.test(r.url())) return;
    const body = await r.text().catch(() => "");
    if (body.includes(THREE_MARK)) threeChunks.push(r.url());
  });
  await open(page, WIDE, SHORT);
  const top = await stageOf(page).evaluate((el) => el.getBoundingClientRect().top);
  expect(top, "전제: 처음 화면에서 무대가 화면 밖").toBeGreaterThan(SHORT);
  await page.waitForTimeout(SETTLE_MS);
  expect.soft(assets, "화면 밖: 모델·디코더 요청").toEqual([]);
  expect.soft(threeChunks, "화면 밖: three.js 조각").toEqual([]);
  await expect.soft(stageOf(page), "화면 밖: data-mode").toHaveAttribute("data-mode", "image");

  test.skip(!(await hasWebGL(page)), "이 브라우저는 WebGL2 가 없다");
  await stageOf(page).scrollIntoViewIfNeeded();
  await expect(stageOf(page), "스크롤 뒤 3D").toHaveAttribute("data-mode", "3d", { timeout: LOAD_TIMEOUT_MS });
  expect.soft(assets.some((u) => u.includes("/models/bag.glb")), "bag.glb 요청").toBe(true);
  expect.soft(assets.some((u) => u.includes("/draco/")), "디코더 요청").toBe(true);
  await expect.poll(() => threeChunks.length, { message: "three.js 조각 받음" }).toBeGreaterThan(0);
  await expect(canvasOf(page), "캔버스 접근 이름").toBeVisible();
  await expect(stageOf(page).locator("img:visible"), "3D 일 때 정지 이미지는 숨음").toHaveCount(0);
});

test("/models/bag.glb 를 막으면 data-mode=image·정지 이미지가 보이고 체크는 그대로", async ({ page }) => {
  let blocked = false;
  await page.route("**/models/bag.glb", (r) => {
    blocked = true;
    return r.abort();
  });
  await open(page);
  test.skip(!(await hasWebGL(page)), "이 브라우저는 WebGL2 가 없다");
  await stageOf(page).scrollIntoViewIfNeeded();
  await expect.poll(() => blocked, { message: "bag.glb 요청이 나감", timeout: LOAD_TIMEOUT_MS }).toBe(true);
  await expect(canvasOf(page), "실패하면 캔버스 없음").toHaveCount(0, { timeout: LOAD_TIMEOUT_MS });
  await expect.soft(stageOf(page)).toHaveAttribute("data-mode", "image");
  await expect.soft(stageOf(page).locator("img:visible"), "정지 이미지 하나").toHaveCount(1);
  await tileOf(page, 0).click();
  await expect.soft(tileOf(page, 0), "체크됨").toHaveAttribute("aria-pressed", "true");
  await expect.soft(stageOf(page)).toHaveAttribute("data-shown", "0");
});

test("WebGL 이 없으면 data-mode=image·정지 이미지, 콘솔 오류 0", async ({ page }) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    // webgl·webgl2 만 없는 것처럼(2d 는 그대로)
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (type === "webgl" || type === "webgl2") return null;
      return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof orig;
  });
  const errors = consoleErrors(page);
  await open(page);
  await stageOf(page).scrollIntoViewIfNeeded();
  await page.waitForTimeout(SETTLE_MS);
  await expect.soft(stageOf(page)).toHaveAttribute("data-mode", "image");
  await expect.soft(canvasOf(page), "캔버스 없음").toHaveCount(0);
  await expect.soft(stageOf(page).locator("img:visible"), "정지 이미지 하나").toHaveCount(1);
  await tileOf(page, 0).click();
  await expect.soft(stageOf(page)).toHaveAttribute("data-shown", "0");
  expect(errors, "콘솔 오류").toEqual([]);
});

test("가방에서 0·2번을 체크하면 data-shown=\"0,2\"·물건이 떨어져 제자리, 2번을 풀면 \"0\"·빠짐, 비축 탭이면 data-scene=stock", async ({ page }) => {
  await open3D(page);
  const stage = stageOf(page);
  const canvas = canvasOf(page);
  await tileOf(page, 0).click();
  await tileOf(page, 2).click();
  await expect.soft(stage).toHaveAttribute("data-shown", "0,2");
  const start = await item(canvas, "bag", 2);
  expect.soft(start.inScene, "2번 장면에 들어감").toBe(true);
  expect.soft(start.y, "2번은 제자리보다 위에서 떨어진다").toBeGreaterThan(start.rest);
  await expect.poll(async () => { const s = await item(canvas, "bag", 2); return s.y - s.rest; }, { message: "2번 제자리", timeout: MOVE_DONE_MS }).toBe(0);
  await tileOf(page, 2).click();
  await expect.soft(stage).toHaveAttribute("data-shown", "0");
  await expect.poll(async () => (await item(canvas, "bag", 2)).inScene, { message: "2번 빠짐", timeout: MOVE_DONE_MS }).toBe(false);
  expect.soft((await item(canvas, "bag", 0)).inScene, "0번은 남음").toBe(true);
  await page.locator("#kit").getByRole("tab", { name: /^집에 둘 비축/ }).click();
  await expect.soft(stage).toHaveAttribute("data-scene", "stock");
  await expect.soft(stage, "비축 탭에서도 3D").toHaveAttribute("data-mode", "3d");
});

test("동작 줄이기: 체크하면 다음 프레임에 물건이 제자리, 풀면 바로 빠진다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open3D(page);
  const canvas = canvasOf(page);
  await tileOf(page, 1).click();
  await nextFrame(page);
  const s = await item(canvas, "bag", 1);
  expect.soft(s.inScene, "장면에 들어감").toBe(true);
  expect.soft(s.y, "제자리 y").toBe(s.rest);
  await tileOf(page, 1).click();
  await nextFrame(page);
  expect.soft((await item(canvas, "bag", 1)).inScene, "바로 빠짐").toBe(false);
});

test("모델이 뜨기 전에 체크한 것(저장값)은 뜬 뒤 움직임 없이 제자리", async ({ page }) => {
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [KIT_STORAGE_KEY, JSON.stringify([GO_BAG_ITEMS[3].id])]);
  await open(page, WIDE, SHORT);
  await expect(tileOf(page, 3)).toHaveAttribute("aria-pressed", "true");
  test.skip(!(await hasWebGL(page)), "이 브라우저는 WebGL2 가 없다");
  await stageOf(page).scrollIntoViewIfNeeded();
  await expect(stageOf(page)).toHaveAttribute("data-mode", "3d", { timeout: LOAD_TIMEOUT_MS });
  const s = await item(canvasOf(page), "bag", 3);
  expect.soft(s.inScene).toBe(true);
  expect.soft(s.y, "제자리 y").toBe(s.rest);
});

test("무대가 사라지면(다른 페이지로 이동) WebGL 컨텍스트를 잃고 정리가 끝난다", async ({ page }) => {
  await open3D(page);
  const canvas = await canvasOf(page).elementHandle();
  if (!canvas) throw new Error("캔버스 없음");
  // 렌더러가 쓰는 컨텍스트를 잡아 둔다(같은 캔버스에서 webgl2 를 다시 부르면 같은 컨텍스트)
  await canvas.evaluate((c) => {
    (window as unknown as { kitGl: WebGL2RenderingContext | null }).kitGl = (c as HTMLCanvasElement).getContext("webgl2");
  });
  expect(await page.evaluate(() => (window as unknown as { kitGl: WebGL2RenderingContext }).kitGl.isContextLost()), "처음엔 살아 있음").toBe(false);
  await page.getByRole("link", { name: "전체 지도" }).click();
  await page.waitForURL((u) => u.pathname === "/");
  await expect.poll(() => canvas.evaluate((c) => (c as ProbeCanvas).kit3d.disposed), { message: "renderer.dispose 까지 정리" }).toBe(true);
  expect(await page.evaluate(() => (window as unknown as { kitGl: WebGL2RenderingContext }).kitGl.isContextLost()), "forceContextLoss").toBe(true);
});

// Firefox·WebKit 은 Playwright 에서 터치로 끌기를 못 보내 Chromium 을 따로 띄워 CDP 터치 입력으로 잰다(한 번만 돈다)
test("360px 터치: 무대 위를 세로로 끌면 페이지가 스크롤된다", async ({ browserName, baseURL }) => {
  test.skip(browserName !== "firefox", "Chromium 을 따로 띄우므로 한 프로젝트에서만");
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: PHONE, height: PHONE_HEIGHT }, hasTouch: true, isMobile: true, baseURL });
    const page = await context.newPage();
    await open3D(page, PHONE, PHONE_HEIGHT);
    const box = await canvasOf(page).boundingBox();
    if (!box) throw new Error("캔버스 없음");
    const before = await page.evaluate(() => window.scrollY);
    const cdp = await context.newCDPSession(page);
    const x = box.x + box.width / 2;
    const y0 = box.y + box.height * 0.8;
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", y: number) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    await touch("touchStart", y0);
    for (let i = 1; i <= SWIPE_STEPS; i++) await touch("touchMove", y0 - (SWIPE_PX * i) / SWIPE_STEPS);
    await touch("touchEnd", y0 - SWIPE_PX);
    await expect.poll(() => page.evaluate(() => window.scrollY), { message: "페이지가 아래로 스크롤" }).toBeGreaterThan(before);
    expect.soft(await canvasOf(page).evaluate((c) => getComputedStyle(c).touchAction), "touch-action").toBe("pan-y");
  } finally {
    await browser.close();
  }
});
