# 위협·경고 사건 한 줄 새 형식

기준 코드: `a413ab0`(`main`, 2026-12-04)

## 목표

사건 한 줄만 읽어도 누가 누구에게 무엇을 했는지 알게 한다. 사건 종류마다 쉬운 말 풀이를 붙이고, 상대를 모르면 "특정 안 됨"으로 쓰고, 대표 기사 제목으로 바로 가게 한다. 이번 개편의 핵심이다.

## 배경

- **사용자 피드백(설계 1절):** "군사력 위협·무력 시위·최후통첩"과 "국적 미상"만 보여 어디에 무슨 위협을 했는지 모른다.
- **지금 상태(`frontend/src/entities/catalyst/ui/CatalystItem.tsx`):**
  - 한 줄에 날짜, 종류 배지, `A → B`(이름이 없으면 "국적 미상"), 같은 나라면 "국내" 이름표, "보도 N건", 대표 기사 링크 "기사"(도메인은 `title`·`aria-label`에만)가 있다.
  - 종류 색은 `--catalyst-*-badge`·`--catalyst-*-fg` 토큰이다.
  - 홈 `CatalystPanel`(목록 최대 10줄)이 쓴다.
- **설계 5-5 형식:**
  ```
  12.03  특정 안 됨 → 한국
         ■ 무력 시위: 병력·무기를 움직여 힘을 과시
         보도 언급 12회 · 사건 3건
         The guardian view on china and north korea a crowded …   ← 대표 기사(밑줄, 새 창)
         theguardian.com
  ```
- **"보도 언급 N회"(설계 8절 작성자 판단):** `mentions`는 서로 다른 기사 수가 아니라 GDELT 언급 수다.

## 범위

- **포함:**
  - `CatalystItem`을 위 형식(날짜 열 + 4줄)으로 다시 짠다.
    - 날짜는 `MM.DD`
    - 누가 → 누구에게: 한국어 이름(`src_name`/`dst_name`), 없으면 ISO2를 `Intl.DisplayNames("ko")`로(지금 `countryName`이 하는 일), 둘 다 없으면 흐린 글씨 **"특정 안 됨"**
    - 같은 나라(`src`가 비지 않고 `src === dst`): "<나라> 안에서(정부와 국내 세력 사이)"
    - 종류 표식(사각형) + 종류 이름 + ": " + 고정 풀이. 최후통첩(빨강) "요구를 들어주지 않으면 강제 조치를 하겠다고 경고", 군사력 위협(주황) "군사 행동을 하겠다고 위협", 무력 시위(남색) "병력·무기를 움직여 힘을 과시"
    - "보도 언급 N회 · 사건 N건"(N은 천 단위 쉼표)
    - 대표 기사: #143의 `articleLink`로 `url`이 `http`/`https`일 때만. 제목이 있으면 제목(밑줄, 한 줄 말줄임) + 아래 도메인, 없으면 도메인만 밑줄 링크. `target="_blank"`, `rel="noopener noreferrer"`, 접근 이름 "대표 기사 열기: <도메인> (새 창)", 누를 자리 높이·너비 24px 이상
  - 기사 링크를 숨기는 prop(이름 제안 `withLink`, 기본 true). 요약 패널 3줄(#147)이 끈다.
  - 사건 종류 색 토큰 값을 시안 계열(빨강·주황·남색)로 바꾼다. 라이트·다크 모두
  - `articleHost`를 더 쓰지 않으면 지우고 테스트도 `articleLink` 쪽으로 옮긴다.
- **하지 않을 것:**
  - `CatalystPanel`의 설명 문구·14일 막대·90일 막대 제거(#145). 이 이슈 동안 패널 아래 설명의 "국적 미상" 문구는 #145이 바꾼다. 줄과 설명이 잠깐 어긋나지 않게 **설명 한 줄의 "국적 미상"→"특정 안 됨" 치환만** 이 이슈에서 한다.
  - API·`CatalystEvent` 타입 변경

## 인수 조건

- [ ] 모의 응답(`page.route`)으로 `src_name: null, src_iso2: null, src: ""`, `dst_name: "한국"`, `type: "무력 시위"`, `mentions: 12, events: 3`인 사건을 주면, 그 줄에 "특정 안 됨 → 한국", "무력 시위: 병력·무기를 움직여 힘을 과시", "보도 언급 12회 · 사건 3건"이 보인다. [테스트]
- [ ] 이름이 없고 ISO2만 있는 나라(`dst_iso2: "JP"`)는 "일본"으로 보인다. [테스트]
- [ ] `src`와 `dst`가 같은 사건은 "<나라> 안에서(정부와 국내 세력 사이)"로 보이고 "→"가 없다. [테스트]
- [ ] 세 종류의 풀이 문구가 설계 5-5와 글자 그대로 같다(pytest 소스 검사). [테스트]
- [ ] `url`이 `https://www.theguardian.com/world/2026/dec/03/the-guardian-view-on-china-and-north-korea`이면 링크 글자에 "The guardian view on china and north korea"와 "theguardian.com"이 있고, `href`가 그 주소, `target="_blank"`, `rel`에 `noopener`·`noreferrer`, 접근 이름이 "대표 기사 열기: theguardian.com (새 창)"이다. [테스트]
- [ ] 제목을 못 뽑는 주소(`…/1234567.html`)면 도메인만 링크 글자로 보인다. `url`이 `null`이거나 `javascript:`면 링크가 DOM에 없다. [테스트]
- [ ] 기사 링크의 바운딩 박스가 가로·세로 24px 이상이다(360·1440). [테스트]
- [ ] 360px에서 긴 제목(80자) 링크가 한 줄로 말줄임되고 가로 넘침이 없다. [테스트]
- [ ] `CatalystItem`이 기사 링크를 끄는 prop을 받는다(기본은 켜짐). 꺼진 상태의 화면 확인은 첫 사용처인 #147에서 한다. [명령]
- [ ] 홈 화면 글자에 "국적 미상"이 0건이다. [테스트]
- [ ] 라이트·다크 모두 `contrast.spec.ts` 기본 홈 상태(사건 줄 포함)가 4폭에서 통과한다. 종류 표식 사각형은 그래픽 3:1 탐침에 넣는다. [테스트]
- [ ] 360·1440px 사건 목록 화면 사진(바꾸기 전·후)이 PR 본문에 있다. [수동]
- [ ] 공통 검증을 통과한다: pytest 전부, `npx tsc --noEmit`·`npm run lint` 오류 0건, `node --test frontend/src/**/*.test.ts` 통과, `npm run e2e` 통과. [명령]

## 바꿀 파일

- `frontend/src/entities/catalyst/ui/CatalystItem.tsx`
- `frontend/src/entities/catalyst/model/article-link.ts`·`article-link.test.ts`(`articleHost` 정리 시)
- `frontend/src/widgets/catalyst-panel/ui/CatalystPanel.tsx`(설명 한 줄 치환만)
- `frontend/app/globals.css`(`--catalyst-*` 값, 라이트 두 블록·다크)
- `frontend/e2e/body-sections.spec.ts` 또는 새 spec(이름 제안 `frontend/e2e/catalyst-row.spec.ts`)
- `frontend/e2e/contrast.spec.ts`, `frontend/e2e/theme-tokens.spec.ts`(사건 종류 색 계산값)
- `tests/test_m2_frontend.py`

## 깨질 테스트(명세 변경)

- `tests/test_m2_frontend.py::test_item_shows_report_count`: "보도 {event.mentions}건" → "보도 언급 N회"(설계 8절)
- `tests/test_m2_frontend.py::test_type_badges_unchanged`: 배지 클래스 → 종류 표식 + 풀이(설계 5-5)
- `e2e/theme-tokens.spec.ts`의 촉매 색 계산값 비교(값이 바뀜)

## 관련 시안

`docs/plan/home-redesign/mockup/home-v2.html`의 `evRow()`·`TYPE`, `mockup/mobile-events.jpg`

## 선행 이슈

- #143(제목 함수), #141(토큰)
- #146·#148과 병렬 가능

## 설계 근거

설계 5-5, 8절 작성자 판단("보도 언급 N회")

## 라벨

`enhancement`
