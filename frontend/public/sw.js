// /emergency 오프라인 저장용 서비스 워커(이슈 #78, plan.md 7-1). 라이브러리 없이 직접 쓴다.
// 위치에서 나온 정보와 API 응답은 저장하지 않는다: 다른 출처·/api/·좌표가 든 주소는 respondWith 를 부르지 않는다.

// 내용을 바꾸면 버전을 올린다. activate 에서 이 이름과 SAVED 가 아닌 캐시는 지운다(영숫자 32자 이상 해시 금지)
// v2(#81): activate 가 저장한 대피소(SAVED)를 남기게 바뀌어 올린다. 규칙대로 v1 캐시(예전 정적 파일)는 이 activate 가 지운다
// v3(#176): 3D 무대 자산(three.js 조각·모델·정지 이미지·Draco 디코더)을 미리 저장하고, /emergency 화면이 받은 정적 파일도 저장한다
// v4(#176): Vercel 의 조각 경로(static/immutable/chunks/)도 미리 저장한다
const CACHE = "wri-emergency-v4";
// 사용자가 "이 기기에 저장"으로 남긴 지역 대피소(widgets/nearby-shelters/model/saved.ts 의 SAVED_CACHE, 이슈 #81).
// 버전을 붙이지 않고 activate 가 지우지 않는다: 지우면 다음 버전 서비스 워커가 사용자가 저장한 데이터를 없앤다.
// 화면이 caches 로 직접 읽고 쓰며 fetch 로 부르지 않는다(키 /saved-shelters/... 는 아래 fetch 의 저장본 경로에 걸리지 않음)
const SAVED = "wri-saved-shelters";
const PAGE = "/emergency";
// 설치 때 같이 저장할 파일. 3D 무대(widgets/kit-3d)의 모델·정지 이미지와 Draco 디코더(scripts/copy-draco.mjs 가 복사, WebAssembly 판)
const EXTRA = [
  "/manifest.webmanifest",
  "/icon.svg",
  "/models/bag.glb",
  "/models/shelf.glb",
  "/models/bag_full.webp",
  "/models/shelf_full.webp",
  "/draco/draco_wasm_wrapper.js",
  "/draco/draco_decoder.wasm",
];
// /emergency 화면이 받으면 저장하는 경로. 3D 조각은 무대가 화면에 들어올 때 따로 불러와 HTML 에 없다
const LATE = ["/_next/static/", "/models/", "/draco/"];
// HTML 이 가리키는 정적 파일(JS·CSS·글꼴). 인라인 RSC 데이터의 \" 이스케이프 앞에서 끊는다
const STATIC_REF = /\/_next\/static\/[^"'\s)\\]+/g;
// 화면 JS 가 나중에 불러오는 조각(3D 무대의 three.js 등)은 HTML 에 없고, 그 JS 안에 "static/chunks/..." 로(/_next/ 없이) 적혀 있다.
// Vercel 빌드는 "static/immutable/chunks/..." 로 적는다
const LAZY_REF = /static\/(?:immutable\/)?chunks\/[^"'\s\\]+\.js/g;

/** /emergency 응답을 저장하고, 그 HTML 이 가리키는 정적 파일도 저장한다 */
async function savePage(cache, res) {
  const html = await res.clone().text();
  await cache.put(PAGE, res);
  const refs = [...new Set(html.match(STATIC_REF) ?? [])];
  // 한 파일이 실패해도 나머지는 저장한다
  await Promise.allSettled(refs.map((ref) => cache.add(ref)));
  // 저장한 JS 가 가리키는 조각도 한 단계만 더 저장한다. 여기서 못 찾은 조각은 화면이 받을 때 저장한다(fetchLate)
  const lazy = new Set();
  for (const ref of refs.filter((r) => r.endsWith(".js"))) {
    const saved = await cache.match(ref);
    for (const m of (saved ? await saved.text() : "").match(LAZY_REF) ?? []) lazy.add(`/_next/${m}`);
  }
  await Promise.allSettled([...lazy].filter((ref) => !refs.includes(ref)).map((ref) => cache.add(ref)));
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const res = await fetch(PAGE, { cache: "reload" });
    if (!res.ok) throw new Error(`${PAGE} ${res.status}`);
    await savePage(cache, res);
    await cache.addAll(EXTRA);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE && key !== SAVED) await caches.delete(key);
    await self.clients.claim();
  })());
});

/** 이동: /emergency 는 네트워크 먼저(성공하면 저장본 교체), 실패하면 저장본. 그 밖의 페이지는 실패하면 /emergency 로 보낸다 */
async function navigate(event, url) {
  const { request } = event;
  if (url.pathname === PAGE) {
    try {
      const res = await fetch(request);
      // 저장은 응답을 늦추지 않게 뒤에서 한다. 복제는 지금 해야 한다(돌려준 뒤에는 본문이 이미 읽혀 clone 이 실패)
      if (res.ok) {
        const copy = res.clone();
        event.waitUntil(caches.open(CACHE).then((cache) => savePage(cache, copy)));
      }
      return res;
    } catch (err) {
      const saved = await caches.match(PAGE);
      if (saved) return saved;
      throw err;
    }
  }
  try {
    return await fetch(request);
  } catch {
    return Response.redirect(PAGE, 302);
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || /[?&](lat|lon|lng)=/.test(url.search)) return;
  if (request.mode === "navigate") {
    event.respondWith(navigate(event, url));
    return;
  }
  // 저장 대상 경로만 저장본 먼저. 저장본이 없으면 네트워크로 받고, /emergency 화면의 요청일 때만 저장한다
  if (LATE.some((p) => url.pathname.startsWith(p)) || EXTRA.includes(url.pathname)) {
    event.respondWith(caches.match(request).then((saved) => saved ?? fetchLate(event)));
  }
});

/** 저장본이 없는 정적 파일을 받는다. /emergency 화면(event.clientId)이 부른 것이면 저장해 다음에 오프라인에서도 쓴다 */
async function fetchLate(event) {
  const res = await fetch(event.request);
  const client = event.clientId ? await self.clients.get(event.clientId) : null;
  if (res.ok && client && new URL(client.url).pathname === PAGE) {
    // 복제는 돌려주기 전에 해야 한다(navigate 와 같음)
    const copy = res.clone();
    event.waitUntil(caches.open(CACHE).then((cache) => cache.put(event.request, copy)));
  }
  return res;
}
