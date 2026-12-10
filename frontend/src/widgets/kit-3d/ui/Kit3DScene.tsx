"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { GO_BAG_ITEMS, STOCK_ITEMS } from "@/entities/guide";
import type { KitScene } from "./Kit3DStage";

// 모델(#171): 원점 = 바닥 가운데, 물건은 item_bag_N·item_stock_N 노드의 제자리. 번호는 GO_BAG_ITEMS·STOCK_ITEMS 순서
const MODELS: Record<KitScene, string> = { bag: "/models/bag.glb", stock: "/models/shelf.glb" };
const ITEM_PREFIX: Record<KitScene, string> = { bag: "item_bag_", stock: "item_stock_" };
const COUNT: Record<KitScene, number> = { bag: GO_BAG_ITEMS.length, stock: STOCK_ITEMS.length };
const DRACO_PATH = "/draco/"; // scripts/copy-draco.mjs 가 three 패키지에서 복사
const SCENES = Object.keys(MODELS) as KitScene[];
// 장면: target 은 바라보는 점, cam 은 바라보는 방향(거리는 fit 이 맞춤), radius 는 장면이 다 들어오는 반지름(시안 값)
const VIEWS: Record<KitScene, { target: [number, number, number]; cam: [number, number, number]; radius: number }> = {
  bag: { target: [0, 0.8, 0], cam: [2.4, 7.2, 4.6], radius: 2.0 },
  stock: { target: [0.45, 1.4, 0], cam: [4.2, 3.6, 7.4], radius: 2.5 },
};
const DROP = 2.6; // 떨어지기 전 높이(제자리 위)
const LIFT = 2.8; // 빠질 때 올라가는 높이
const MOVE_MS = 600;
// 가방 뚜껑(bag_lid): 가방 물건을 넣고 빼는 동안 열어 보여 주고 잠시 뒤 닫는다(시안 값)
const LID = "bag_lid";
const LID_OPEN = -1.95; // 열린 각도(x 축 회전, 라디안)
const LID_HOLD_MS = 1500;
const LID_EASE = 0.12; // 프레임마다 목표 각도로 다가가는 비율
const FOV = 34;
const MIN_DISTANCE = 4.5;
const MAX_DISTANCE = 13;
const MAX_DISTANCE_RATIO = 1.4; // 맞춘 거리보다 이만큼 더 멀리까지 휠로 물러날 수 있다
const MAX_POLAR = Math.PI * 0.49; // 바닥 밑으로 돌아가지 않게
const MAX_PIXEL_RATIO = 2;
// 조명·바닥 그림자(시안 값)
const SKY = 0xffffff;
const GROUND = 0x8a96a3;
const HEMI = 2.3;
const SUN = 2.6;
const SUN_POS: [number, number, number] = [4, 9, 6];
const SHADOW_MAP = 1024;
const SHADOW_EXTENT = 5;
const FLOOR_RADIUS = 7;
const FLOOR_SEGMENTS = 48;
const FLOOR_SHADOW = 0.18;
const REDUCE = "(prefers-reduced-motion: reduce)";
const COARSE = "(pointer: coarse)";
export const CANVAS_LABEL = "3D 모델. 끌어서 돌려 볼 수 있습니다";

/** e2e 가 canvas.kit3d 로 읽는 값(테스트용). item: 물건의 지금 y·제자리 y·장면에 있는지, disposed: 언마운트 뒤 정리 끝 */
export type Kit3DProbe = {
  item: (list: KitScene, i: number) => { y: number; rest: number; inScene: boolean };
  disposed: boolean;
};
type Move = { y0: number; y1: number; t0: number; dir: 1 | -1 };
type Shown = Record<KitScene, number[]>;

/** 3D 무대 안(#174). Kit3DStage 가 무대가 화면에 들어오고 WebGL2 가 될 때만 next/dynamic 으로 불러온다(three.js 는 이 조각에만).
 *  모델 둘을 받아 물건 노드를 떼어 두고, shown 에 들어오면 DROP 위에서 떨어뜨리고 빠지면 LIFT 만큼 올리며 없앤다(동작 줄이기면 바로).
 *  뜨기 전에 체크된 것은 뜬 뒤 움직임 없이 제자리. 다 뜨면 onMode("3d"), 모델·디코더 실패·노드 수가 목록과 다르면 onMode("image").
 *  화면 밖이거나 탭이 숨으면 그리지 않고, 언마운트하면 GPU 자원을 정리하고 컨텍스트를 놓는다 */
export default function Kit3DScene({ scene, shown, onMode }: { scene: KitScene; shown: Shown; onMode: (mode: "3d" | "image") => void }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const api = useRef<{ show: (s: KitScene) => void; sync: (s: Shown) => void } | null>(null);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    // canvas 는 effect 마다 새로 만든다. 개발 모드 StrictMode 가 정리(forceContextLoss) 뒤 다시 붙을 때 잃은 컨텍스트를 다시 쓰지 않게
    const canvas = document.createElement("canvas");
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", CANVAS_LABEL);
    canvas.className = "absolute inset-0 h-full w-full";
    box.append(canvas);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap; // 0.187 에서 PCFSoftShadowMap 은 없어지고 PCF 가 그 자리를 대신한다
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const world = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = MIN_DISTANCE;
    controls.maxPolarAngle = MAX_POLAR;
    // 휴대폰: 세로로 끌면 페이지 스크롤(OrbitControls 가 none 으로 바꾼 것을 되돌림), 확대 끔, 터치는 가로 회전만(누르는 동안 위아래 각도 고정)
    canvas.style.touchAction = "pan-y";
    controls.enableZoom = !matchMedia(COARSE).matches;
    const lockPolar = (e: PointerEvent) => {
      if (e.pointerType === "touch") controls.minPolarAngle = controls.maxPolarAngle = controls.getPolarAngle();
    };
    const unlockPolar = () => {
      controls.minPolarAngle = 0;
      controls.maxPolarAngle = MAX_POLAR;
    };
    canvas.addEventListener("pointerdown", lockPolar);
    canvas.addEventListener("pointerup", unlockPolar);
    canvas.addEventListener("pointercancel", unlockPolar);

    world.add(new THREE.HemisphereLight(SKY, GROUND, HEMI));
    const sun = new THREE.DirectionalLight(SKY, SUN);
    sun.position.set(...SUN_POS);
    sun.castShadow = true;
    sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
    Object.assign(sun.shadow.camera, { left: -SHADOW_EXTENT, right: SHADOW_EXTENT, top: SHADOW_EXTENT, bottom: -SHADOW_EXTENT });
    world.add(sun);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(FLOOR_RADIUS, FLOOR_SEGMENTS), new THREE.ShadowMaterial({ opacity: FLOOR_SHADOW }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    world.add(floor);

    const roots = { bag: new THREE.Group(), stock: new THREE.Group() };
    SCENES.forEach((k) => world.add(roots[k]));
    const items: Record<KitScene, THREE.Object3D[]> = { bag: [], stock: [] };
    const want: Record<KitScene, Set<number>> = { bag: new Set(), stock: new Set() }; // 지금 체크된 번호(뜨기 전에도 받아 둔다)
    let lid: THREE.Object3D | undefined;
    let lidOpenUntil = 0;
    let cur: KitScene = "bag";
    let ready = false;
    let disposed = false;

    // 세로로 긴 화면에서도 잘리지 않게, 보는 방향은 두고 거리만 맞춘다
    const fit = () => {
      const vfov = THREE.MathUtils.degToRad(camera.fov);
      const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
      const dist = VIEWS[cur].radius / Math.sin(Math.min(vfov, hfov) / 2);
      camera.position.sub(controls.target).setLength(dist).add(controls.target);
      controls.maxDistance = Math.max(MAX_DISTANCE, dist * MAX_DISTANCE_RATIO);
      controls.update();
    };
    const show = (name: KitScene) => {
      cur = name;
      SCENES.forEach((k) => (roots[k].visible = k === name));
      controls.target.set(...VIEWS[name].target);
      camera.position.set(...VIEWS[name].cam);
      fit();
    };
    // 물건 넣기(on)·빼기. animate=false 면 바로 제자리·바로 없앰
    const place = (list: KitScene, i: number, on: boolean, animate: boolean) => {
      const it = items[list][i];
      if (!it) return;
      const rest: number = it.userData.rest;
      const inScene = it.parent === roots[list];
      if (on) {
        if (!inScene) {
          it.position.y = rest + DROP;
          roots[list].add(it);
        }
        it.userData.move = animate ? ({ y0: it.position.y, y1: rest, t0: performance.now(), dir: 1 } satisfies Move) : null;
        if (!animate) it.position.y = rest;
      } else if (inScene) {
        it.userData.move = animate ? ({ y0: it.position.y, y1: rest + LIFT, t0: performance.now(), dir: -1 } satisfies Move) : null;
        if (!animate) roots[list].remove(it);
      }
    };
    const sync = (next: Shown) => {
      const animate = ready && !matchMedia(REDUCE).matches;
      for (const list of SCENES) {
        const n = new Set(next[list]);
        if (ready && list === "bag" && (n.size !== want.bag.size || [...n].some((i) => !want.bag.has(i)))) lidOpenUntil = performance.now() + LID_HOLD_MS;
        n.forEach((i) => !want[list].has(i) && place(list, i, true, animate));
        want[list].forEach((i) => !n.has(i) && place(list, i, false, animate));
        want[list] = n;
      }
    };

    const frame = (now: number) => {
      if (lid) {
        const target = now < lidOpenUntil ? LID_OPEN : 0;
        lid.rotation.x += (target - lid.rotation.x) * (matchMedia(REDUCE).matches ? 1 : LID_EASE);
      }
      for (const list of SCENES)
        for (const it of items[list]) {
          const m: Move | null = it.userData.move;
          if (!m) continue;
          const p = Math.min(1, (now - m.t0) / MOVE_MS);
          const ease = m.dir > 0 ? 1 - Math.pow(1 - p, 3) : p * p;
          it.position.y = m.y0 + (m.y1 - m.y0) * ease;
          if (p < 1) continue;
          it.userData.move = null;
          if (m.dir < 0) roots[list].remove(it);
        }
      controls.update();
      renderer.render(world, camera);
    };
    // 화면 안이고 탭이 보일 때만 그린다
    let inView = false;
    const run = () => renderer.setAnimationLoop(ready && inView && !document.hidden ? frame : null);
    const io = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      run();
    });
    io.observe(box);
    document.addEventListener("visibilitychange", run);
    const resize = () => {
      const { width, height } = box.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      fit();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(box);

    // 물건 노드를 떼어 두고(제자리 y 는 userData.rest) 나머지를 장면에 넣는다. 노드 수가 목록 수와 다르면 false
    const adopt = (list: KitScene, gltf: GLTF) => {
      const s = gltf.scene;
      s.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
      });
      for (let i = 0, it; (it = s.getObjectByName(ITEM_PREFIX[list] + i)); i++) {
        it.userData.rest = it.position.y;
        items[list].push(it);
      }
      if (items[list].length !== COUNT[list] || s.getObjectByName(ITEM_PREFIX[list] + COUNT[list])) return false;
      items[list].forEach((it) => it.removeFromParent());
      roots[list].add(s);
      return true;
    };
    const draco = new DRACOLoader().setDecoderPath(DRACO_PATH);
    const loader = new GLTFLoader().setDRACOLoader(draco);
    Promise.all(SCENES.map((k) => loader.loadAsync(MODELS[k])))
      .then((gltfs) => {
        if (disposed) return;
        if (!SCENES.every((k, i) => adopt(k, gltfs[i]))) return onMode("image");
        SCENES.forEach((k) => want[k].forEach((i) => place(k, i, true, false)));
        lid = gltfs[SCENES.indexOf("bag")].scene.getObjectByName(LID);
        ready = true;
        show(cur);
        frame(performance.now());
        run();
        onMode("3d");
      })
      .catch((err) => {
        if (disposed) return;
        console.warn("3D 모델을 불러오지 못해 정지 이미지를 씁니다", err);
        onMode("image");
      });

    const probe: Kit3DProbe = {
      item: (list, i) => {
        const it = items[list][i];
        return { y: it.position.y, rest: it.userData.rest, inScene: it.parent === roots[list] };
      },
      disposed: false,
    };
    Object.assign(canvas, { kit3d: probe });
    api.current = { show, sync };
    resize();
    show(cur);

    return () => {
      disposed = true;
      api.current = null;
      renderer.setAnimationLoop(null);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", run);
      controls.dispose();
      draco.dispose();
      // 장면에서 빠져 있는 물건도 같이 정리한다
      for (const o of [world, ...items.bag, ...items.stock])
        o.traverse((m) => {
          const mesh = m as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.geometry.dispose();
          for (const mat of [mesh.material].flat()) {
            Object.values(mat).forEach((v) => v instanceof THREE.Texture && v.dispose());
            mat.dispose();
          }
        });
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      probe.disposed = true;
    };
  }, [onMode]);

  useEffect(() => api.current?.show(scene), [scene]);
  useEffect(() => api.current?.sync(shown), [shown]);

  return <div ref={boxRef} className="absolute inset-0" />;
}
