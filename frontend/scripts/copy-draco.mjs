// three 패키지에 든 Draco 디코더를 public/draco/ 로 복사한다(#171). 모델(public/models/*.glb)이 Draco 압축이라 필요하다.
// CDN 대신 사이트 안에 두어 오프라인에서도 열리게 한다. 복사본은 커밋하지 않는다(.gitignore). three 버전이 바뀌면 같이 바뀐다.
// 실행: npm run dev·build 앞에 자동(predev·prebuild). 직접: node scripts/copy-draco.mjs
import { cpSync, rmSync } from "node:fs";

const SRC = new URL("../node_modules/three/examples/jsm/libs/draco/gltf/", import.meta.url);
const OUT = new URL("../public/draco/", import.meta.url);

// 이전 three 버전의 파일이 남지 않게 비우고 복사한다
rmSync(OUT, { recursive: true, force: true });
cpSync(SRC, OUT, { recursive: true });
