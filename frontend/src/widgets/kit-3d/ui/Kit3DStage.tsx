"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

// three.js 는 이 조각에만 들어간다(첫 화면 JS 에 없음). 조각을 못 받으면(오프라인 등) 아무것도 그리지 않고 정지 이미지가 남는다
const Kit3DScene = dynamic(() => import("./Kit3DScene").catch(() => () => null), { ssr: false });

// 장면별 정지 이미지(#171, 960×720). 같은 그림을 #174 3D 가 못 뜰 때도 쓴다
const STILL = {
  bag: { src: "/models/bag_full.webp", alt: "비상용품을 모두 담은 가방 그림" },
  stock: { src: "/models/shelf_full.webp", alt: "비축품을 모두 올린 선반 그림" },
};
const STILL_W = 960;
const STILL_H = 720;

export type KitScene = keyof typeof STILL;

/** WebGL2 가 되는지(three.js 는 WebGL2 만 쓴다). 시험용 컨텍스트는 바로 놓는다 */
function hasWebGL2() {
  const gl = document.createElement("canvas").getContext("webgl2");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return !!gl;
}

/** 비상 가방·집 비축 무대(#173·#174). 처음과 3D 를 못 쓸 때는 장면의 정지 이미지, 무대가 화면에 들어오면 3D(Kit3DScene)를 불러와 뜨면 바꾼다.
 *  scene: 보일 장면, shown: 목록별 체크된 항목 번호(GO_BAG_ITEMS·STOCK_ITEMS 순서, 0부터). 체크 상태는 저장하지 않는다(저장은 체크리스트).
 *  루트의 data-scene·data-shown(보이는 장면의 번호를 쉼표로, 예 "0,2")은 e2e 와 3D 가 같이 쓰는 계약이다.
 *  data-mode: 3D 가 그려지면 "3d", 그 전과 못 쓸 때(WebGL 없음·조각·모델·디코더 실패·노드 수 다름)는 "image".
 *  높이: 860px 미만은 그림 비율(4:3)이되 화면 높이의 절반 이하, 이상은 옆 목록 높이를 따른다(최소 30rem) */
export function Kit3DStage({ scene, shown }: { scene: KitScene; shown: { bag: number[]; stock: number[] } }) {
  const ref = useRef<HTMLDivElement>(null);
  // far: 아직 화면 밖, load: 3D 를 불러오는 중, 3d: 그려짐, image: 못 씀
  const [phase, setPhase] = useState<"far" | "load" | "3d" | "image">("far");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      setPhase(hasWebGL2() ? "load" : "image");
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const is3d = phase === "3d";
  return (
    <div
      ref={ref}
      data-scene={scene}
      data-mode={is3d ? "3d" : "image"}
      data-shown={shown[scene].join(",")}
      className="relative aspect-[4/3] max-h-[50vh] w-full overflow-hidden bg-surface-inner min-[860px]:aspect-auto min-[860px]:h-full min-[860px]:max-h-none min-[860px]:min-h-[30rem]"
    >
      {/* 두 장면 그림을 처음부터 받아 두고 고른 것만 보인다(탭을 바꿀 때 요청이 나가지 않고 오프라인에서도 바로 바뀜).
          next/image 를 쓰지 않는다: 최적화 주소(/_next/image)는 오프라인 저장(#176)에서 따로 받아야 해 public 파일을 그대로 쓴다 */}
      {(Object.keys(STILL) as KitScene[]).map((k) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={k} src={STILL[k].src} alt={STILL[k].alt} width={STILL_W} height={STILL_H} hidden={k !== scene || is3d} className="absolute inset-0 h-full w-full object-contain" />
      ))}
      {(phase === "load" || is3d) && <Kit3DScene scene={scene} shown={shown} onMode={setPhase} />}
    </div>
  );
}
