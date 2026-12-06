# 움직임 표 맞추기와 동작 줄이기

기준 코드: `a413ab0`(`main`, 2026-12-04)

## 목표

홈의 움직임을 설계 5-7 표의 값으로 맞춘다. 모두 "누른 결과"를 보여 주는 움직임이고, 저절로 도는 것은 전쟁 중 표시 고리(ping) 하나뿐이다. 기기의 "동작 줄이기"를 켜면 모두 꺼지고 바로 최종 상태가 보인다.

## 배경

- **설계 5-7 표:**

  | 무엇 | 언제 | 값 |
  |---|---|---|
  | 지도 날아가기 | 목록에서 고름, 처음 위치 | 700ms, ease-in-out cubic |
  | 점수 올라가기 | 대상이 바뀜 | 이전 값→새 값 700ms(`AnimatedNumber`와 같음) |
  | 바늘 미끄러짐 | 대상이 바뀜 | 700ms |
  | 90일 선 그려짐 | 대상이 바뀜 | 900ms |
  | 패널·자세히 바뀜 | 대상이 바뀜 | 아래 8px에서 올라오며 나타남 420ms |
  | 목록 줄 차례로 | 모드 전환·첫 화면 | 줄마다 30ms 늦게(최대 10줄) |
  | 변화량 막대 | 모드 전환·첫 화면 | 왼쪽에서 자람 600ms |
  | 지도 색 | 값이 바뀜 | 700ms |

- **설계 3절 반목표:** 움직임이 정보를 가리면 안 된다(예: 목록이 늦게 떠서 누를 수 없음). 동작 줄이기를 켜면 모두 꺼져야 한다.
- **지금 상태:**
  - 지도 날아가기(700ms, ease-in-out cubic, 동작 줄이기면 바로)와 지도 색 `transition-[fill] duration-700`은 이미 있다.
  - `AnimatedNumber`는 이전 값에서 700ms로 올라가지만, 요약 블록이 대상마다 `key`로 새로 그려지면 이전 값을 잃어 올라가지 않는다(#147 뒤 상태에서 확인 필요).
  - `globals.css`: `animate-fade-up` 0.5s, `animate-draw` 1.2s, `animate-ping-slow` 2s 반복, `animate-blink` 1.6s 반복(LIVE 점). `prefers-reduced-motion: reduce`면 모든 CSS 애니메이션·전환을 0.01ms·1회로 줄인다.
  - 주목 국가 줄은 지금 30ms씩 최대 15줄 늦게 나타난다.

## 범위

- **포함:**
  - 점수: 대상이 바뀌어도 숫자 요소는 새로 만들지 않고 이전 값에서 올라가게 한다
  - 바늘: 이전 자리에서 새 자리로 700ms(`left` 또는 `transform` 전환)
  - 90일 선: 대상이 바뀔 때마다 900ms로 다시 그린다
  - 패널 내용·"자세히" 영역: 대상이 바뀌면 아래 8px에서 420ms로 나타난다
  - 목록 줄(주목 국가·분쟁 쌍): 첫 화면과 모드 전환 때만 줄마다 30ms 늦게, 10번째 줄부터는 같은 지연. 대상만 바뀔 때는 다시 재생하지 않는다
  - 변화량 막대: 첫 화면과 모드 전환 때 왼쪽에서 600ms로 자란다
  - 반복 움직임은 ping 하나만 남긴다. 홈 LIVE 점의 깜빡임(`animate-blink`)은 멈춘다
  - 동작 줄이기: CSS는 지금 전역 규칙으로 꺼지는지 확인하고, JS 움직임(점수·날아가기·바늘·시트)은 `matchMedia`로 끈다. ping도 멈춘다
  - 기존 `animate-fade-up`·`animate-draw` 값을 바꾸면 나라 상세·비상 대비에 미치는 영향을 PR에 적는다. 홈 전용 값이 필요하면 새 유틸리티(`--animate-*`)를 더한다
- **하지 않을 것:**
  - 표에 없는 새 움직임
  - 날아가기·지도 색 값 변경(이미 표와 같음)

## 인수 조건

- [ ] 한국에서 일본으로 바꾼 뒤 350ms(±100ms) 때 점수 숫자가 두 값 사이(양 끝 제외)이고, 800ms 뒤에는 일본 값이다. [테스트]
- [ ] 같은 전환에서 바늘의 `getAnimations()`(또는 전환 시간) 길이가 700ms이고, 350ms 때 바늘 위치가 두 자리 사이다. [테스트]
- [ ] 90일 선 애니메이션 길이가 900ms, 패널 내용 나타남이 420ms이고 시작 `translateY`가 8px다(`getAnimations()`의 `effect.getTiming()`·키프레임). [테스트]
- [ ] 첫 화면에서 주목 국가 n번째 줄(0부터)의 애니메이션 지연이 `min(n, 9) × 30`ms다. 주목 국가에서 다른 나라를 고를 때는 줄 애니메이션이 다시 시작하지 않는다(`getAnimations()` 0개). [테스트]
- [ ] 모드를 바꾸면 줄 지연이 다시 적용되고, 변화량 막대 애니메이션 길이가 600ms다. [테스트]
- [ ] 첫 화면에서 300ms 안에 주목 국가 첫 줄을 누를 수 있다(누르면 패널이 바뀜). [테스트]
- [ ] 첫 화면이 다 그려진 뒤 3초 동안 반복(`iterations: Infinity`) 애니메이션은 ping뿐이다. [테스트]
- [ ] `page.emulateMedia({ reducedMotion: "reduce" })`에서: 대상을 바꾼 뒤 다음 애니메이션 프레임에 점수·바늘·패널 내용이 최종 상태이고, 목록에서 고르면 다음 프레임에 지도 변환이 최종 값이며, 실행 중인 애니메이션의 남은 시간이 모두 50ms 이하다(ping 포함). [테스트]
- [ ] 라이트·다크 모두 `contrast.spec.ts`가 4폭에서 통과한다(움직임이 끝난 뒤 측정). [테스트]
- [ ] 1440px 대상 바꾸기·모드 전환 화면 녹화(또는 연속 사진)가 PR 본문에 있다. [수동]
- [ ] 공통 검증을 통과한다: pytest 전부, `npx tsc --noEmit`·`npm run lint` 오류 0건, `node --test frontend/src/**/*.test.ts` 통과, `npm run e2e` 통과. [명령]

## 바꿀 파일

- `frontend/src/widgets/summary-panel/`(점수·바늘·선·나타남)
- `frontend/src/views/home/ui/HomePage.tsx`(`key` 다시 그림 정리, "자세히" 나타남)
- `frontend/src/widgets/watch-list/`·`frontend/src/widgets/weekly-movers/ui/WeeklyMovers.tsx`(줄 지연·막대)
- `frontend/src/widgets/world-map/ui/WorldMap.tsx`(동작 줄이기에서 ping 멈춤 확인)
- `frontend/src/entities/live/ui/LiveBadge.tsx`(깜빡임 멈춤)
- `frontend/app/globals.css`(애니메이션 값)
- 새 spec(이름 제안 `frontend/e2e/home-motion.spec.ts`)

## 깨질 테스트(명세 변경)

- LIVE 배지 깜빡임을 단언하는 테스트가 있으면 그 부분(설계 5-7: 저절로 도는 것은 ping 하나). 없으면 없음
- `contrast.spec.ts`가 움직임 중에 재서 흔들리면 측정 전 대기를 움직임이 끝난 뒤로 바꾼다(명세 변경 아님, PR에 적음)

## 나누며 정한 것

- 설계 5-7의 "저절로 도는 것은 ping 하나뿐"에 따라 홈 LIVE 점의 깜빡임을 멈춘다. LIVE·지연 표시 글자와 색은 그대로다. `LiveBadge`를 다른 화면도 쓰면 같이 멈춘다.
- "최대 10줄"은 10번째 줄부터 지연이 늘지 않는 것으로 읽는다(시안 `Math.min(i, 10) * 30`과 거의 같음).

## 관련 시안

`docs/plan/home-redesign/mockup/home-v2.html`의 `countTo()`·`.swap`·`.rows li`·`.bar`·`@media (prefers-reduced-motion: reduce)`

## 선행 이슈

- #151, #152(화면 전체가 자리 잡은 뒤)
- 마지막 이슈

## 설계 근거

설계 5-7, 3절 반목표(움직임이 정보를 가림·동작 줄이기)

## 라벨

`enhancement`
