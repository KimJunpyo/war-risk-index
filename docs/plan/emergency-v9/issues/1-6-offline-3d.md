# 오프라인 3D: 서비스 워커가 3D 자산을 저장

기준 코드: `10475cd`(`main`, 2026-12-09). #174 머지 뒤에 시작한다.

## 목표

인터넷이 끊겨도 `/emergency`의 3D 무대가 뜨게 한다. 못 뜨면 정지 이미지다(설계 4절 "오프라인").

## 배경

- 지금 `public/sw.js`(`CACHE = "wri-emergency-v2"`)는 `/emergency` HTML이 가리키는 `/_next/static/*`만 저장한다. 3D 조각은 나중에 따로 불러오므로 HTML에 없고, `/models/`·`/draco/`도 저장 대상이 아니다. `/_next/static/`은 "저장본 먼저, 없으면 네트워크로 받기만"이다.
- 저장하지 않는 것 규칙(위치·API·다른 출처)은 그대로 지킨다.

## 범위

- **포함:**
  - 저장 대상에 3D 조각, `/models/bag.glb`·`/models/shelf.glb`·정지 이미지, `/draco/` 디코더를 더한다.
  - 방법 제안(만드는 사람이 정함, PR에 적음): `/emergency` 화면(`event.clientId`의 주소가 `/emergency`)에서 나간 `/_next/static/`·`/models/`·`/draco/` 요청은 받으면 저장한다. 또는 3D가 뜬 뒤 화면이 쓴 주소 목록을 서비스 워커에 보내 저장한다. 설치 때 모델·디코더·정지 이미지는 미리 저장한다.
  - `CACHE` 버전을 올리고, 지난 버전과 저장한 대피소 캐시 규칙은 지금처럼 둔다.
- **하지 않을 것:** 다른 페이지 오프라인, 3D 코드 변경

## 인수 조건

- [ ] 온라인에서 `/emergency`를 열고 무대가 3D로 뜬 뒤, 오프라인으로 새로 고쳐 무대로 스크롤하면 `data-mode="3d"`이다(WebGL이 되는 브라우저). [테스트]
- [ ] 온라인에서 무대까지 스크롤하지 않고 떠난 뒤 오프라인으로 열면 무대는 3D 또는 정지 이미지이고(빈칸 아님), 체크·계산·장보기가 된다. [테스트]
- [ ] 저장 캐시에 `/api/`·좌표 주소·다른 출처가 없다. [테스트]
- [ ] 서비스 워커 activate 뒤 지난 버전 캐시는 지워지고 `wri-saved-shelters`는 남는다(기존 `offline.spec.ts`). [테스트]
- [ ] 공통 검증을 통과한다. [명령]

## 바꿀 파일

- `frontend/public/sw.js`
- 필요하면 `frontend/src/widgets/kit-3d/`(주소 목록 보내기 방식일 때)
- `frontend/e2e/offline.spec.ts`

## 깨질 테스트(명세 변경)

- `offline.spec.ts`가 캐시 이름(`wri-emergency-v2`)을 단언하면 새 버전으로

## 선행 이슈

- #174
