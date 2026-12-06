# 홈 머리말: 비상 대비·점수 읽는 법 버튼

기준 코드: `a413ab0`(`main`, 2026-12-04)

## 목표

홈 머리말을 시안대로 바꾼다. 제목 옆 실시간 표시, 쉬운 한 줄 설명, 오른쪽 [비상 대비](주황 채움)·[점수 읽는 법](테두리) 버튼, 테마 전환을 둔다.

## 배경

- **설계 5-1의 1번:** 제목 "전쟁 가능성 지수", 한 줄 설명(50점 평소·100점 크게 많음·전쟁 예측 아님), 오른쪽에 [비상 대비](주황 채움) [점수 읽는 법](테두리).
- **설계 6절:** `LiveBadge`는 제목 옆에 남긴다. `ThemeSwitch`는 남긴다. `GuideModal`은 [점수 읽는 법]이 연다.
- **지금 상태(`frontend/src/views/home/ui/HomePage.tsx` 머리말):**
  - 제목 + `LiveBadge` + "비상 대비" 링크(둥근 테두리, 경광등 아이콘, md 미만은 아이콘만) + "가이드 · 여행경보 단계" 버튼(md 미만 "가이드"만)
  - `ThemeSwitch`를 설명 오른쪽에 띄움(`float-right`)
  - 설명: "나라·국가 쌍의 갈등 뉴스가 평소 대비 얼마나 튀었는지를 점수화합니다. 100점 = 평시 대비 +2σ. 높은 점수는 위험이 크다는 뜻이며 개전 예측이 아닙니다."

## 범위

- **포함:**
  - 설명을 시안 문구로: "나라마다 갈등 뉴스가 평소보다 얼마나 늘었는지 점수로 보여 줍니다. 50점이 평소, 100점은 평소보다 크게 많은 상태이며 전쟁 예측은 아닙니다." 모든 폭에서 보인다.
  - [비상 대비]: `/emergency` 링크, 바탕 `orange-strong` 토큰 + 흰 글자, 모든 폭에서 글자가 보인다. 경광등 아이콘은 빼도 된다(PR에서 정함).
  - [점수 읽는 법]: 테두리 버튼, `GuideModal`을 연다. 접근 이름 "점수 읽는 법"
  - 머리말 아래 2px 글자색 선(시안 `border-bottom`)
  - `ThemeSwitch` 자리: 버튼 줄 옆 또는 설명 오른쪽(PR에서 정함). 360px에서 가로 넘침 없음
- **하지 않을 것:**
  - `GuideModal` 내용 변경(지도 범례 부분은 #148)
  - 머리말 아래 영역(지도·패널 등)
  - 나라 상세·비상 대비 화면의 머리말

## 인수 조건

- [ ] 머리말에 h1 "전쟁 가능성 지수"와 LIVE 배지가 같은 줄에 있다(4폭). [테스트]
- [ ] 머리말 설명에 "50점이 평소", "전쟁 예측은 아닙니다"가 있고 360px에서도 보인다(`toBeVisible`). [테스트]
- [ ] 접근 이름 "비상 대비" 링크가 `/emergency`로 가고, 계산된 바탕이 `orange-strong` 토큰 값, 글자가 흰색이며 대비 4.5:1 이상이다(라이트·다크). [테스트]
- [ ] 접근 이름 "점수 읽는 법" 버튼을 누르면 1초 안에 가이드 대화상자가 열리고, Esc로 닫히면 포커스가 그 버튼으로 돌아온다. [테스트]
- [ ] 두 버튼의 바운딩 박스 높이가 360px에서 40px 이상이다. [테스트]
- [ ] 테마 전환(시스템·라이트·다크)이 머리말에 있고 `e2e/theme.spec.ts`의 머리말 검사가 통과한다. [테스트]
- [ ] 4폭에서 머리말 영역 가로 넘침 0, 콘솔 오류 0건이다. [테스트]
- [ ] 라이트·다크 모두 `contrast.spec.ts`의 "기본 홈"·"가이드 모달 열림"이 4폭에서 통과한다. [테스트]
- [ ] 360·1440px 머리말 화면 사진(바꾸기 전·후)이 PR 본문에 있다. [수동]
- [ ] 공통 검증을 통과한다: pytest 전부, `npx tsc --noEmit`·`npm run lint` 오류 0건, `node --test frontend/src/**/*.test.ts` 통과, `npm run e2e` 통과. [명령]

## 바꿀 파일

- `frontend/src/views/home/ui/HomePage.tsx`(머리말 부분만)
- `frontend/e2e/top-sections.spec.ts`(헤더 테스트), `frontend/e2e/guide-modal.spec.ts`(`OPEN_BUTTON`), `frontend/e2e/contrast.spec.ts`(`GUIDE_NAME`), `frontend/e2e/theme-tokens.spec.ts`(`GUIDE_BUTTON`), `frontend/e2e/emergency.spec.ts`(`GUIDE_NAME`을 쓰는 홈 검사)
- `tests/test_m6_top_sections.py`(`test_header_title_size`·`test_header_guide_button_accessible_name`)

## 깨질 테스트(명세 변경)

- 버튼 접근 이름 "가이드 · 여행경보 단계" → "점수 읽는 법"을 쓰는 e2e 5개 파일(위 목록)
- `tests/test_m6_top_sections.py::test_header_guide_button_accessible_name`(md 미만 "가이드"만 보이던 계약), `test_header_title_size`(시안 제목 크기로 바뀌면)
- `e2e/top-sections.spec.ts`의 "헤더: 제목·LiveBadge·가이드 버튼 한 줄"

## 나누며 정한 것

- 시안은 860px 미만에서 설명을 숨기지만, 설계 3절 반목표("머리말에 전쟁 예측이 아님을 남긴다")를 따라 모든 폭에서 보인다.

## 관련 시안

`docs/plan/home-redesign/mockup/home-v2.html`의 `header.top`, `mockup/desktop-pair.jpg`

## 선행 이슈

- #141(`orange-strong` 토큰)
- #144·#148과 병렬 가능. #147·#149과 같은 `HomePage.tsx`지만 다른 영역이라 먼저 머지한 쪽 위에 맞춘다.

## 설계 근거

설계 5-1(1번), 6절(`LiveBadge`·`ThemeSwitch`·`GuideModal`), 3절 반목표, 7절 주황 대비

## 라벨

`enhancement`
