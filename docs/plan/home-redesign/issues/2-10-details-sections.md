# "○○ 자세히"와 아래 영역 정리

기준 코드: `a413ab0`(`main`, 2026-12-04)

## 목표

지도 아래 묶음 다음에 "○○ 자세히" 영역(왼쪽 위협·경고 사건, 오른쪽 최근 뉴스)을 두고, 그 아래 지금 홈 요소를 설계 6절 표대로 정리한다. 나라의 큰 추이 그래프는 빼고(요약 패널 90일 선이 대신), 분쟁 쌍에만 남긴다.

## 배경

- **설계 5-1의 5·6번:** "○○ 자세히": 왼쪽 위협·경고 사건(최근 14일), 오른쪽 최근 뉴스. 그 아래는 6절 결정을 따른다.
- **설계 5-6:** 최근 뉴스는 지금 `NewsFeed`와 같은 자료. 제목(새 창), 언론사·날짜.
- **설계 6절·Q2 가·Q4 가:**
  - `ActionGuide`·`NearbyShelters`·`EmbassyContacts`는 "자세히" 아래에 지금처럼(한국이면 대피소, 해외면 공관)
  - `PastCases`(쌍만)는 "자세히" 아래
  - `RiskHistory`: 나라는 요약 패널 90일 선으로 대신하고 장기 추이는 나라 페이지로. 분쟁 쌍은 "자세히" 아래에 남긴다
  - FAQ, `SiteFooter`는 맨 아래 그대로
- **설계 5-3의 7번:** 요약 패널 [○○ 자세히]는 이 영역으로 이동한다(사용자가 누른 것이라 스크롤 허용).
- **지금 상태(#150 뒤):** 요약 패널 아래에 있던 `ActionGuide`+대피소/공관 묶음과 추이·뉴스·사건 그리드(`PANEL_GRID`: lg 360px·xl 400px 오른쪽 열, 뉴스 `lg:row-span-2`)가 지도 아래 묶음 뒤에 남아 있다. `#shelters` 바로가기(`shelter-anchor.spec.ts`)가 대피소 영역으로 스크롤한다.

## 범위

- **포함:**
  - "자세히" 영역: `section`(`aria-labelledby`), h2 "<대상 이름> 자세히", 860px 이상 두 칸(왼쪽 `CatalystPanel`, 오른쪽 `NewsFeed`), 미만 한 칸. 요약 패널의 [○○ 자세히]가 이 h2로 스크롤한다
  - 그 아래 순서: 행동 요령 + 대피소(한국·한국이 낀 쌍)/재외공관(해외 나라) → 과거 사례(쌍) → 지수 추이(쌍) → FAQ → 푸터
  - 나라 대상에서 `RiskHistory`를 그리지 않는다
  - `PANEL_GRID`와 거기에만 쓰던 상수·주석을 지운다
  - `NewsFeed`는 자료·필터·기간 전환을 그대로 쓴다. 나라 상세(`CountryPage`)의 모양이 바뀌지 않게, 홈 배치용 클래스는 홈에서 준다
- **하지 않을 것:**
  - `NewsFeed`·`ActionGuide`·`NearbyShelters`·`EmbassyContacts`·`PastCases`·`RiskHistory`의 내용 변경
  - 행동 요령·대피소를 비상 대비 화면으로 옮기기(Q4 나 기각)
  - FAQ 문구 변경

## 인수 조건

- [ ] 한국에서 h2 "대한민국 자세히"가 있고, 1080px 이상에서 그 아래 "위협·경고 사건"이 왼쪽, 뉴스가 오른쪽(같은 윗변 오차 2px), 360px에서 위아래다. [테스트]
- [ ] 요약 패널의 [대한민국 자세히]를 누르면 1초 안에 h2 "대한민국 자세히"의 윗변이 화면 위쪽 절반 안에 있다. [테스트]
- [ ] 나라 대상(한국·일본)에서 "지수 추이" 패널이 홈에 없고, 분쟁 쌍 대상에서는 "자세히" 아래에 있으며 기간 전환(1년)을 누르면 차트가 바뀐다. [테스트]
- [ ] 한국에서 행동 요령과 "내 주변 대피소"가 "자세히" 영역 아래에 있고 재외공관이 없다. 일본에서 재외공관이 있고 대피소가 없다. [테스트]
- [ ] 분쟁 쌍에서 과거 사례가 "자세히" 아래에 있다(일별 7일 값이 없으면 지금처럼 없음). [테스트]
- [ ] DOM 순서가 무대 → 지도 아래 묶음 → 자세히 → 행동 요령 → (쌍: 과거 사례 → 지수 추이) → FAQ → 푸터다. [테스트]
- [ ] `e2e/shelter-anchor.spec.ts`(`/#shelters` 스크롤·포커스·위치 요청 0건, `/`에서 `scrollY` 0)가 바꾸지 않고 통과한다. [테스트]
- [ ] `/countries/UKR`의 뉴스 패널 위치·높이가 바꾸기 전과 같다(`country-page.spec.ts` 통과). [테스트]
- [ ] 라이트·다크 모두 `contrast.spec.ts`가 4폭에서 통과한다. 기본 홈의 데이터 대기 조건을 "지수 추이" 대신 "자세히" 영역 사건·뉴스로 바꾼다. [테스트]
- [ ] 4폭에서 가로 스크롤 0, 콘솔 오류 0건이다(한국·일본·쌍 세 대상). [테스트]
- [ ] 360·1440px "자세히"와 아래 영역 화면 사진이 PR 본문에 있다. [수동]
- [ ] 공통 검증을 통과한다: pytest 전부, `npx tsc --noEmit`·`npm run lint` 오류 0건, `node --test frontend/src/**/*.test.ts` 통과, `npm run e2e` 통과. [명령]

## 바꿀 파일

- `frontend/src/views/home/ui/HomePage.tsx`
- `frontend/src/widgets/news-feed/ui/NewsFeed.tsx`(`lg:row-span-2`를 밖에서 주게 바꿀 때만)
- `frontend/e2e/body-sections.spec.ts`, `frontend/e2e/contrast.spec.ts`
- `tests/test_m6_body_sections.py`

## 깨질 테스트(명세 변경)

- `e2e/body-sections.spec.ts` "패널 그리드: 추이·위협 사건 왼쪽 열, 뉴스 두 행·오른쪽 열 폭", "과거 사례(국가 쌍): 그리드 두 열 전체 폭", "한국: 추이·뉴스 기간 전환, 대피소 찾기, 체크 저장"의 추이 부분(설계 Q2 가: 나라 추이 뺌)
- `e2e/contrast.spec.ts`의 데이터 대기(`panel(page, "지수 추이")` 차트)와 "기본 홈" 상태
- `tests/test_m6_body_sections.py::test_panel_grid_right_column_widths`(`PANEL_GRID` 삭제). `test_catalyst_panel_not_spanning_two_columns`·`test_action_guide_columns_adjustable`은 통과해야 한다

## 나누며 정한 것

- 뉴스 영역은 `NewsFeed`를 그대로 쓴다. 제목("국방 뉴스")·24시간/7일 전환·목록 길이도 그대로다. 시안의 "최근 뉴스" 제목과 5건은 시안 데이터 모양일 뿐이고, 같은 위젯을 쓰는 나라 상세와 어긋나지 않게 하기 위함이다.

## 관련 시안

`docs/plan/home-redesign/mockup/home-v2.html`의 `section.detail`, `mockup/mobile-events.jpg`

## 선행 이슈

- #145(사건 영역), #150(무대·[자세히] 버튼 자리)
- #151와 병렬 가능(`HomePage.tsx` 다른 영역, 먼저 머지한 쪽 위에 맞춘다)

## 설계 근거

설계 5-1(5·6번), 5-3(7번), 5-6, 6절 표, 8절 Q2 가·Q4 가

## 라벨

`enhancement`
