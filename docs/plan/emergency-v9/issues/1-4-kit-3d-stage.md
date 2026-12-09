# 3D 무대: 가방·선반에 물건 넣고 빼기

기준 코드: `10475cd`(`main`, 2026-12-09). #173 머지 뒤에 시작한다.

## 목표

#173의 `Kit3DStage` 안을 three.js 3D로 바꾼다. 체크한 물건이 가방·선반에 떨어져 들어가고, 풀면 올라가며 빠진다. 3D를 못 쓰면 #173의 정지 이미지가 그대로 보인다.

## 배경

- 설계 4절이 기준이다. 시안 코드(`emergency-v9.html` 628~730행 부근)의 값:
  - `DROP = 2.6`(떨어지기 전 높이), `LIFT = 2.8`(사라질 때 올라가는 높이)
  - 장면: 가방 `target [0, 0.8, 0]`, `cam [2.4, 7.2, 4.6]`, `radius 2.0` / 선반 `target [0.45, 1.4, 0]`, `cam [4.2, 3.6, 7.4]`, `radius 2.5`
  - 조명: 반구광 `0xffffff`/`0x8a96a3` 2.3, 방향광 2.6(그림자 1024), 바닥 그림자 `ShadowMaterial` 0.18
  - 모델이 뜨기 전에 체크된 것은 뜬 뒤 움직임 없이 제자리
- #173이 정한 계약: props `{ scene, shown }`, 루트 `data-scene`·`data-shown`

## 범위

- **포함:**
  - `Kit3DStage`가 `next/dynamic`(`ssr: false`)으로 3D 부분을 불러온다. 무대가 화면에 들어올 때(IntersectionObserver)만 불러오고, 그 전과 실패 때는 정지 이미지
  - 3D 부분: renderer·scene·camera·OrbitControls, `GLTFLoader` + `DRACOLoader`(디코더 경로 `/draco/`), 모델 `/models/bag.glb`·`/models/shelf.glb`
  - 물건 넣기·빼기 움직임과 장면 전환, 화면에 맞추기(가로세로 비율이 바뀌어도 장면이 잘리지 않게 거리만 맞춤)
  - 대체: WebGL 없음, 모델·디코더 실패, 노드 수가 목록 수와 다름 → 정지 이미지. 루트에 `data-mode="3d" | "image"`를 단다
  - 동작 줄이기면 움직임 없이 바로 넣고 뺀다
  - 휴대폰: 캔버스 `touch-action: pan-y`, 터치는 가로 회전만, 확대 끔
  - 화면 밖이거나 탭이 숨으면 그리기를 멈추고, 무대가 사라지면(언마운트) renderer·geometry·material·texture를 정리한다
  - 다크 테마: 캔버스 바탕 투명, 필요하면 조명 세기만 테마에 맞춤(화면 사진으로 판단)
  - 캔버스 접근 이름 "3D 모델. 끌어서 돌려 볼 수 있습니다"
- **하지 않을 것:** 장보기 3D, 오프라인 저장(#176)

## 인수 조건

- [ ] 무대가 화면 밖일 때 `/emergency`를 열면 three.js 조각·`/models/`·`/draco/` 요청이 0건이고, 무대로 스크롤하면 요청이 생기고 `data-mode="3d"`가 된다(WebGL이 되는 브라우저에서). [테스트]
- [ ] `/models/bag.glb` 요청을 막으면 `data-mode="image"`이고 정지 이미지가 보이며, 체크는 그대로 된다. [테스트]
- [ ] WebGL을 끈 상태(`HTMLCanvasElement.prototype.getContext`가 `webgl`·`webgl2`에 `null`)에서도 `data-mode="image"`, 콘솔 오류 0. [테스트]
- [ ] 가방에서 0·2번을 체크하면 `data-shown="0,2"`, 2번을 풀면 `"0"`. 비축 탭이면 `data-scene="stock"`. [테스트]
- [ ] 동작 줄이기에서 체크하면 다음 프레임에 물건이 제자리다(3D 장면의 해당 노드 y = 제자리 y, 테스트용으로 노출한 값 또는 `data-` 속성으로 잰다). [테스트]
- [ ] 360px 터치 에뮬레이션에서 무대 위를 세로로 끌면 페이지가 스크롤된다. [테스트]
- [ ] 무대 언마운트 뒤 WebGL 컨텍스트가 남지 않는다(`renderer.dispose`, `forceContextLoss` 호출을 확인). [테스트 또는 수동]
- [ ] 1440·360px, 라이트·다크 화면 사진과 넣기·빼기 녹화가 PR 본문에 있다. [수동]
- [ ] 공통 검증을 통과한다(첫 HTML이 가리키는 JS에 three 없음 포함). [명령]

## 바꿀 파일

- `frontend/src/widgets/kit-3d/`(3D 부분, 무대)
- `frontend/e2e/`(새 spec, 이름 제안 `emergency-3d.spec.ts`), `contrast.spec.ts`(무대 상태가 대비 측정을 흔들면 `data-mode="image"`로 고정해 잼, PR에 적음)

## 깨질 테스트(명세 변경)

- 없음(#173이 무대 계약을 정했다). 목록에 없는 테스트가 깨지면 고치지 말고 이슈 코멘트로 먼저 알린다.

## 선행 이슈

- #171(`three`, 디코더, 모델), #173(무대 자리와 계약)
