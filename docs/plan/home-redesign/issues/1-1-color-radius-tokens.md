# 색·모서리 토큰 전환(라이트·다크)

기준 코드: `a413ab0`(`main`, 2026-12-04)

## 목표

사이트 전체의 의미 색 토큰을 시안(민방위 표지 계열) 값으로 바꾸고, 모서리를 각지게 한다. 화면 구조와 문구는 바꾸지 않는다. 이 토큰은 홈 개편(M2)과 따로 설계 중인 비상 대비 개편(`emergency-v9`)이 같이 쓴다.

## 배경

- **결정(설계 8절 Q1 가):** 홈만이 아니라 사이트 전체 토큰을 바꾼다. 다크 값은 만드는 사람이 정한 뒤 화면 사진으로 검토받는다.
- **시안 토큰(라이트, 설계 7절):** 바탕 `#EEF0F2`, 종이 `#FFFFFF`, 글자 `#15212B`, 흐린 글자 `#55616B`, 선 `#C9CED3`, 옅은 칸 `#F1F3F5`, 남색 `#1B3A6B`, 주황 `#E8590C`, 안전 녹색 `#1E7A46`, 빨강 `#B42318`. 모서리 없음.
- **주황 대비(설계 7절 작성자 판단):** `#E8590C`는 흰 바탕 3.58:1이라 글씨에 못 쓴다. 채움·막대·점에만 쓰고, 글씨와 흰 글씨를 얹는 버튼 바탕은 더 진한 주황(예: `#C2410C`, 흰 바탕 5.18:1)을 쓴다.
- **지금 상태:**
  - `frontend/app/globals.css`에 의미 색 토큰(`--fg-*`, `--surface*`, `--line*`, `--link-line` 등)과 라이트 두 블록이 있다. 다크 값은 M16에서 "원래 팔레트 클래스와 계산값이 같다"는 계약으로 옮긴 값이다.
  - 모서리는 각 컴포넌트의 `rounded-*` 클래스(28개 파일)로 그린다. 공용 `Panel`도 `rounded-*`를 쓴다.
  - `frontend/app/layout.tsx`의 `viewport.themeColor`는 라이트 `#f5f5f5`, 다크 `#0b1220` hex다(색 메타 태그라 hex 허용, `tests/test_m8_contrast.py` 제외 대상).

## 범위

- **포함:**
  - 시안 색을 기존 의미 토큰에 대응시킨 표를 `globals.css` 주석으로 남긴다(예: `--background`→바탕, `--surface`→종이, `--fg`·`--fg-strong`→글자, `--fg-muted`→흐린 글자, `--line`→선, `--surface-inner`→옅은 칸). 기존 토큰 이름은 지우지 않는다.
  - 새 토큰(이름 제안, 최종은 PR에서): `--accent`(남색), `--orange`(주황 채움), `--orange-strong`(글씨·흰 글씨 버튼 바탕), `--safe`(안전 녹색), `--alarm`(빨강). `@theme inline`에 매핑하고 라이트 두 블록·다크 `:root`에 모두 값을 둔다.
  - 다크 값: 같은 계열(어두운 남회색 바탕, 밝은 글자)로 만드는 사람이 정한다. 대비 근거(대비비 표)를 PR에 적는다.
  - 모서리: `@theme`의 `--radius-*` 값을 0으로 덮어써 `rounded-sm`~`rounded-3xl`이 각지게 한다(방법 제안. Tailwind v4에서 접미사 없는 `rounded`가 어느 변수를 쓰는지는 확실하지 않음, 구현에서 확인). `rounded-full`(점·고리·LIVE 점)은 그대로 원이다.
  - `layout.tsx`의 `themeColor`를 새 바탕 값으로 바꾼다.
  - `e2e/theme-tokens.spec.ts`의 "다크 계산값 = 원래 팔레트 클래스" 비교를 새 값표 비교로 바꾼다.
  - 화면 사진: 홈·`/countries/UKR`·`/emergency`, 라이트·다크, 360·1440
- **하지 않을 것:**
  - 데이터 시각화 토큰 값(`--map-*`는 #148, `--catalyst-*`는 #144). 등급·상태·차트·경보 색(`--grade-*`, `--status-*`, `--chart-*`, `--alert-*`)도 그대로 둔다. 새 바탕에서 대비가 모자라면 그 토큰만 고치고 PR에 적는다.
  - 글꼴(#142), 홈 배치·문구(M2)
  - 다크 테마 삭제(Q1 다 기각)

## 인수 조건

- [ ] 라이트(`data-theme="light"`)에서 `body` 바탕 `#EEF0F2`, `Panel` 바탕 `#FFFFFF`, 본문 글자 `#15212B`, 흐린 글자(`text-fg-muted`) `#55616B`, 기본 선(`border-line`) `#C9CED3`가 계산값으로 나온다. [테스트]
- [ ] 새 토큰 5개(`accent`·`orange`·`orange-strong`·`safe`·`alarm`, 이름은 PR 확정값)가 `@theme inline`에 매핑되어 있고, 라이트 두 블록과 다크 `:root`에 모두 값이 있다. `tests/test_m16_light_theme.py`가 바꾸지 않고 통과한다. [테스트]
- [ ] `orange-strong` 위 흰 글자, 흰 바탕 위 `orange-strong` 글자가 라이트·다크 모두 4.5:1 이상이다(`contrast.spec.ts`에 탐침 추가). [테스트]
- [ ] `/`·`/countries/UKR`·`/emergency`에서 `Panel`·버튼·입력 칸·배지의 계산된 `border-radius`가 `0px`이고, LIVE 점처럼 `rounded-full`인 요소는 `0px`이 아니다. [테스트]
- [ ] `frontend/src`에 hex·`rgb(`·팔레트 색 클래스가 0건이다(`tests/test_m16_dataviz_tokens.py`·`tests/test_m8_contrast.py`). [테스트]
- [ ] `meta[name="theme-color"]`가 라이트·다크 두 개이고, 라이트 값이 새 바탕 값이다. [테스트]
- [ ] 라이트·다크 모두 `e2e/contrast.spec.ts`의 기존 상태가 4폭에서 통과한다. [테스트]
- [ ] `e2e/theme.spec.ts`(전환·저장·깜빡임 없음)가 바꾸지 않고 통과한다. [테스트]
- [ ] 다크 화면 사진 6장(3화면 × 360·1440)과 라이트 6장이 PR 본문에 있고, 사용자 검토 결과(날짜·승인 여부)가 PR 본문에 있다. [수동]
- [ ] `frontend/package.json`·`package-lock.json`이 바뀌지 않았다. [명령]
- [ ] 공통 검증을 통과한다: pytest 전부, `npx tsc --noEmit`·`npm run lint` 오류 0건, `node --test frontend/src/**/*.test.ts` 통과, `npm run e2e` 통과, `npm run build` 성공. [명령]

## 바꿀 파일

- `frontend/app/globals.css`(토큰 값·새 토큰·`--radius-*`·대응표 주석)
- `frontend/app/layout.tsx`(`themeColor`)
- `frontend/e2e/theme-tokens.spec.ts`(다크 계산값 비교 → 새 값표)
- `frontend/e2e/contrast.spec.ts`(새 토큰 탐침)
- `tests/test_m13_tokens.py`·`tests/test_m16_home_tokens.py`: 기존 변수 이름 유지 검사라 통과해야 한다. 값 비교가 있으면 새 값으로 고치고 이유를 PR에 적는다.

## 깨질 테스트(명세 변경)

- `e2e/theme-tokens.spec.ts`: "토큰 클래스의 다크 계산값 = 원래 팔레트 클래스", "body 배경 그라데이션 빛 = 바꾸기 전 값"(시안 바탕은 단색이라 `--page-glow`를 투명으로 바꿀 수 있음). M16의 "바꾸기 전과 같다" 계약이 Q1 결정으로 끝났기 때문이다.
- 시각 크기·간격을 재는 e2e(`top-sections`·`body-sections`·`footer`)는 모서리만 바뀌어 통과해야 한다. 깨지면 고치지 말고 알린다.

## 나누며 정한 것

- 데이터 시각화 토큰(지도·사건 종류)은 그 화면을 바꾸는 이슈(#148·#144)가 바꾼다. 이 이슈의 diff를 의미 토큰에 묶어 리뷰 크기를 줄이기 위함이다.

## 관련 시안

`docs/plan/home-redesign/mockup/home-v2.html`의 `:root` 토큰, `mockup/desktop-pair.jpg`

## 선행 이슈

- 없음(#142·#143과 병렬 가능. `globals.css`·`layout.tsx`는 #142와 다른 줄을 고친다)

## 설계 근거

설계 7절(색·시안 토큰·주황 대비·검증), 8절 Q1

## 라벨

`enhancement`
