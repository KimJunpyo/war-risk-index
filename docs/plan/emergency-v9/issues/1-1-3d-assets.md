# 3D 자산: three 의존성·Draco 디코더·모델·Blender 스크립트·정지 이미지

기준 코드: `10475cd`(`main`, 2026-12-09)

## 목표

3D 무대(#174)와 화면 배치(#173)가 쓸 파일을 저장소에 들인다. 화면은 바꾸지 않는다.

## 배경

- 설계 4절 "파일": 모델은 `bag.glb`(약 45KB, `item_bag_0..6`)·`shelf.glb`(약 56KB, `item_stock_0..7`), Draco 압축이다. 노드 순서는 `GO_BAG_ITEMS`(7)·`STOCK_ITEMS`(8)와 같다(설계 검토 때 확인).
- 시안은 디코더를 CDN(jsdelivr)에서 받는다. 이 사이트는 오프라인에서도 열려야 하므로 사이트 안에 둔다.
- 모델은 시안 작업 폴더의 Blender 스크립트(`kit_lib.py`, `kit_bag.py`, `kit_shelf.py`, `kit_scenes.py`, `kit_render.py` 등)로 만든다.

## 범위

- **포함:**
  - `frontend`에 `three` 추가(시안과 같은 0.170 계열 또는 설치 시점 최신 안정판. PR에 버전과 이유를 적는다). 타입(`@types/three`)이 필요하면 devDependency로 같이 더하고 PR에 적는다.
  - Draco 디코더: `three` 패키지의 `examples/jsm/libs/draco/gltf/` 파일을 `frontend/public/draco/`로 복사하는 스크립트(`npm` 설치 뒤 또는 `predev`·`prebuild`). 복사본은 저장소에 넣지 않고 `.gitignore`한다. `three` 버전이 바뀌면 같이 바뀐다.
  - 모델 `frontend/public/models/bag.glb`·`shelf.glb`(시안 파일 그대로)
  - Blender 스크립트를 `tools/kit-models/`(이름 제안)에 옮기고, 다시 만드는 방법을 README 몇 줄로 적는다. 스크립트 안의 로컬 절대 경로는 상대 경로로 바꾼다.
  - 정지 이미지: 가방 가득·선반 가득 각 1장(라이트 바탕에 맞춤, `webp`, 긴 변 960px 이하 제안)을 `frontend/public/models/`에 둔다. 같은 스크립트로 만든다.
  - 모델 노드 검사 테스트: pytest로 두 `.glb`의 JSON 덩어리를 읽어 `item_bag_0..6`·`item_stock_0..7`이 있고 그 수가 `kit.ts`의 두 목록 길이와 같은지 확인한다.
- **하지 않을 것:** 화면 변경, 장보기 3D 모델(`tuna_3.glb` 등 — 설계 비목표)

## 인수 조건

- [ ] `frontend/package.json`의 새 의존성은 `three`(와 필요하면 `@types/three`)뿐이다. `tests/test_m5_scrollbar.py` 스냅샷을 그만큼만 고쳤다. [테스트]
- [ ] `npm run build` 뒤 `public/draco/`에 디코더(`draco_decoder.wasm`, `draco_wasm_wrapper.js` 등)가 있고, git에는 올라가지 않는다(`git status` 깨끗). [명령]
- [ ] 모델 노드 검사 테스트가 통과한다. 목록 길이를 바꾸면 실패한다. [테스트]
- [ ] `tools/kit-models/` README대로 Blender에서 두 모델을 다시 만들면 노드 이름이 같다. [수동]
- [ ] 저장소 검사(`test_no_key_like_strings_in_repo`·`test_no_threat_references_in_repo`)가 새 파일(스크립트·README)에서 통과한다. 바이너리(`.glb`·`.webp`)가 검사에 걸리면 그 확장자만 검사 대상에서 빼고 PR에 적는다. [테스트]
- [ ] 공통 검증을 통과한다. [명령]

## 바꿀 파일

- `frontend/package.json`, `frontend/package-lock.json`
- `frontend/.gitignore`(`public/draco/`)
- 디코더 복사 스크립트(예: `frontend/scripts/copy-draco.mjs`)
- `frontend/public/models/`(모델 2개, 정지 이미지 2장)
- `tools/kit-models/`(Blender 스크립트, README)
- `tests/test_m5_scrollbar.py`(스냅샷), 새 pytest(모델 노드 검사)

## 깨질 테스트(명세 변경)

- `tests/test_m5_scrollbar.py::test_package_dependencies_unchanged`: `three`를 더한 스냅샷으로 고친다(설계 4절).

## 선행 이슈

없음
