# 마일스톤

- **설계:** `docs/plan/home-redesign/design.md`(2026-12-04 확정. Q1 가·Q2 가·Q4 가, "작성자 판단" 포함)
- **확정 시안:** `docs/plan/home-redesign/mockup/home-v2.html`, 화면 사진 `mockup/desktop-pair.jpg`·`mockup/mobile-events.jpg`. 시안 데이터 `home-data.js`는 저장소에 없다(설계 7절).
- **이슈 본문:** `docs/plan/home-redesign/issues/`
- **기준 코드:** `a413ab0`(`main`, 2026-12-04)
- **번호:**
  - 아래 M1·M2는 이 기획 안의 순번이다. GitHub에는 M1~M17이 있고 M12·M14·M15·M16이 열려 있다.
  - GitHub 마일스톤 이름 제안: M1 → **"M18. 사이트 색·모서리·글꼴 토큰 전환"**, M2 → **"M19. 홈 화면 개편: 지도 옆 요약과 읽히는 위협 사건"**. 만드는 것은 메인 세션이 한다.
  - 이슈 번호(예: 2-3)도 기획 안의 순번이다. GitHub 이슈 번호는 등록한 뒤 각 목록에 적는다.
- **왜 둘로 나누나:** 토큰 전환(M1)은 홈만이 아니라 사이트 전체(나라 상세, 지금의 비상 대비 화면)를 바꾸고, 따로 설계 중인 비상 대비 개편(시안 `emergency-v9`)이 같은 토큰을 쓴다. M1만 끝나도 비상 대비 개편이 그 위에서 시작할 수 있다.

## 공통 검증 (모든 이슈의 인수 조건에 포함)

- **pytest:**
  - 루트에서 `.venv\Scripts\python.exe -m pytest tests`가 전부 통과한다.
  - 새 파일(테스트의 예시 주소 포함)도 아래 두 테스트에 걸리지 않는다.
    - `test_no_key_like_strings_in_repo`: 영숫자나 `%XX`가 32자 이상 이어지면 실패한다. `docs/`·`*.test.ts`도 검사한다. 예시 기사 주소는 하이픈으로 끊긴 짧은 slug만 쓴다.
    - `test_no_threat_references_in_repo`
- **프론트 검사(프론트를 바꾼 이슈):**
  - `frontend`에서 `npx tsc --noEmit`, `npm run lint` 오류 0건
  - 루트에서 `node --test frontend/src/**/*.test.ts` 통과
- **e2e(화면을 바꾼 이슈):**
  - `frontend`에서 `npm run e2e`(Firefox·WebKit)가 통과한다.
  - 새 화면과 새 상태는 `e2e/contrast.spec.ts`에도 넣는다. 라이트·다크 두 테마 모두 통과한다.
- **프로덕션 빌드(글꼴·레이아웃·정적 생성을 다룬 이슈):**
  - `frontend`에서 `npm run build`가 성공하고, 경로 표에서 `/`·`/emergency`·`/countries/[code]`의 표시(○·●·ƒ)가 바꾸기 전과 같다.
  - 환경변수는 셸에서 넣고 `frontend/.env*` 파일로 남기지 않는다. 예:
    ```powershell
    $env:NEXT_PUBLIC_SITE_URL='https://example.com'; $env:NEXT_PUBLIC_API_BASE_URL='http://localhost:8000'; npm run build
    ```
- **브라우저 확인:** 폭 360/768/1080/1440(높이 800 또는 900)에서 다음을 본다.
  - `document.documentElement.scrollWidth <= window.innerWidth`가 true
  - 콘솔 오류 0건(하이드레이션 포함)
- **인수 조건 표시:** 각 인수 조건 끝에 확인 방법을 붙인다.
  - `[테스트]`: 자동 테스트(pytest, `node --test`, Playwright)
  - `[명령]`: 명령을 실행해 결과로 확인한다. PR 본문에 명령과 결과 요약을 적는다.
  - `[수동]`: 문서화된 절차로 사람이 확인한다. PR 본문에 날짜와 결과를 적는다.
- **0원과 의존성:**
  - 유료 API·유료 플랜은 0개다.
  - 새 npm·Python 패키지는 0개다. `frontend/package.json`·`package-lock.json`이 바뀌지 않는다. 글꼴은 이미 쓰는 `next/font/google`로 받는다(새 패키지 아님, 설계 7절).
- **색:**
  - `frontend/src`에는 색 리터럴(hex, `rgb(`, `hsl(`)과 팔레트 색 클래스(`text-neutral-400` 등)를 쓰지 않는다(`tests/test_m16_dataviz_tokens.py`·`tests/test_m8_contrast.py`). 시안 색은 `frontend/app/globals.css`의 토큰으로만 옮긴다.
  - 라이트 토큰을 더하면 라이트 블록 두 곳(시스템 설정·`data-theme="light"`)에 글자 그대로 같이 넣는다(`tests/test_m16_light_theme.py`).
  - 주황 `#E8590C`는 채움·막대·점에만 쓰고, 글씨와 흰 글씨를 얹는 버튼 바탕은 더 진한 주황 토큰을 쓴다(설계 7절 "주황 대비").
  - 대비: `e2e/contrast.spec.ts`의 글자 4.5:1(큰 글자 3:1)·밑줄과 그래픽 3:1을 라이트·다크 모두 통과한다.
- **반응형:** `md`·`lg`·`xl`만 쓴다(`sm:`·`2xl:` 금지, `tests/test_m5_breakpoints.py`). 예외는 설계 5-3의 휴대폰 경계 860px 하나다. 이 값은 모듈 상수 하나로 두고 CSS(임의 변형 `max-[860px]:`·`min-[860px]:`)와 JS(`matchMedia`)가 같은 값을 쓴다.
- **움직임:** 저절로 도는 움직임은 전쟁 중 표시 고리(ping) 하나뿐이다. `prefers-reduced-motion: reduce`이면 모든 움직임이 꺼진다(설계 5-7).
- **문구 보존:** 머리말과 사건 설명에 "전쟁 예측이 아님" 뜻의 문구가 남는다(설계 3절 반목표).
- **배포:**
  - `main` 머지는 곧 운영 배포다(Vercel 자동 배포).
  - PR 하나가 혼자 배포돼도 깨진 화면이 나가지 않는다. 중간 배치(예: 요약 패널이 아직 지도 아래에 있음)는 허용하지만, 영역이 사라지거나 누를 수 없는 상태는 안 된다.
- **기존 테스트 변경:** 각 이슈의 "깨질 테스트" 목록은 명세가 바뀌어 고치는 것이다. 바꾼 이유를 PR 본문에 적는다. 목록에 없는 테스트가 깨지면 고치지 말고 이슈 코멘트로 먼저 알린다.
- **같은 파일을 고치는 이슈:** 먼저 머지한 쪽 위에 다시 맞춘다. 충돌이 잦은 파일은 다음과 같다.
  - `frontend/src/views/home/ui/HomePage.tsx`(2-4·2-5·2-7·2-8·2-9·2-10·2-11)
  - `frontend/src/widgets/world-map/ui/WorldMap.tsx`(2-6·2-7·2-8·2-9·2-11)
  - `frontend/app/globals.css`(1-1·1-2·2-2·2-6·2-11)
  - `frontend/e2e/contrast.spec.ts`(상태 목록), `e2e/top-sections.spec.ts`, `e2e/body-sections.spec.ts`
- **커밋:**
  - Conventional Commits 형식으로 쓴다.
  - 이슈별 브랜치를 쓴다(예: `feat/<이슈번호>-<slug>`).
  - 커밋 제목 끝에 `(#이슈번호)`를 붙인다.
  - `main`에 직접 커밋하지 않는다.

---

## M1. 사이트 색·모서리·글꼴 토큰 전환

- **만드는 것:**
  - 시안 토큰(설계 7절: 바탕·종이·글자·흐린 글자·선·옅은 칸·남색·주황·안전 녹색·빨강)을 사이트 전체의 의미 색 토큰 값으로 옮긴다. 라이트는 시안 값, 다크는 만드는 사람이 정하고 화면 사진으로 검토받는다(Q1 가).
  - 모서리를 각지게 바꾼다(둥근 모서리 없음. 점·고리처럼 원인 것은 그대로).
  - 글꼴을 IBM Plex Sans KR(400·600·700)로 바꾼다.
- **재사용:** M16의 토큰 체계(`globals.css` 대응표, `@theme inline` 매핑, 라이트 두 블록), `ThemeSwitch`, `contrast.spec.ts`
- **독립 확인:** 이 마일스톤만 끝나도 홈·나라 상세·비상 대비가 새 색·각진 모서리·새 글꼴로 보이고, 라이트·다크 전환과 대비 검사가 그대로 된다. 홈 배치는 아직 바뀌지 않는다.
- **알림:** 비상 대비 개편(`emergency-v9`)은 이 마일스톤의 토큰을 쓴다. 그쪽 설계가 새 토큰 이름을 요구하면 1-1의 토큰 이름표를 기준으로 맞춘다.

**완료 조건**
- 라이트에서 `body` 바탕의 계산값이 `#EEF0F2`, 패널(`Panel`) 바탕이 `#FFFFFF`, 본문 글자가 `#15212B`다.
- `/`·`/countries/UKR`·`/emergency`에서 `Panel`·버튼·입력 칸의 계산된 `border-radius`가 `0px`이다.
- `body`의 계산된 `font-family` 첫 글꼴이 IBM Plex Sans KR(next/font가 붙인 이름)이다.
- 라이트·다크 모두 `e2e/contrast.spec.ts`가 4폭에서 통과한다.
- 다크 화면 사진(홈·나라 상세·비상 대비, 360·1440)이 PR에 있고, 사용자 검토 결과가 PR 본문에 있다.
- 오프라인 캐시(`offline.spec`·`service-worker.spec`)가 통과한다.
- 공통 검증을 통과한다.

**이슈**
- 1-1 색·모서리 토큰 전환(라이트·다크) (`issues/1-1-color-radius-tokens.md`)
- 1-2 글꼴 IBM Plex Sans KR 전환 (`issues/1-2-plex-font.md`)

---

## M2. 홈 화면 개편: 지도 옆 요약과 읽히는 위협 사건

- **만드는 것:**
  - 홈을 "지도 + 옆 요약 패널 → 주목 국가·이번 주 변화 → ○○ 자세히" 세 층으로 바꾼다(설계 5-1).
  - 지도에서 나라를 누르면 스크롤 없이 옆 패널(휴대폰은 아래 시트)이 바뀐다. 목록에서 고르면 지도가 그 나라로 날아간다.
  - 위협·경고 사건 한 줄이 "누가 → 누구에게, 무엇을"과 대표 기사 제목을 보인다(설계 5-5).
  - [나라 | 분쟁 쌍] 전환으로 지금의 국가 쌍 탭을 대신한다.
  - 움직임을 설계 5-7 표에 맞추고, 동작 줄이기에서 모두 끈다.
- **재사용:** `WorldMap`(확대·날아가기 값), `watchList`, `weeklyMovers`, `AnimatedNumber`, `useCountries`·`usePairs`·`useCatalysts`·`useRiskIndex`·`useBlendWeights`, `NewsFeed`, `ActionGuide`·`NearbyShelters`·`EmbassyContacts`·`PastCases`·`RiskHistory`, `GuideModal`, `articleHost`(설계 4-2 가)
- **독립 확인:** M1 위에서 이 마일스톤만 끝나면 설계 2절의 관찰 가능한 목표를 모두 해 볼 수 있다. API·배치는 바꾸지 않는다.

**완료 조건**
- **첫 화면:** 1440×900에서 스크롤 0일 때 지도, 요약 패널의 점수·바늘·90일 추이, 주목 국가 첫 줄이 모두 화면 안에 있다.
- **지도 누름:** 지도에서 나라를 누르면 `window.scrollY`가 그대로이고 요약 패널의 나라 이름이 1초 안에 바뀐다.
- **목록 고름:** 주목 국가·이번 주 변화·분쟁 쌍 목록에서 고르면 지도 변환이 700ms 동안 바뀌어 그 나라(쌍은 두 나라 범위)가 지도 폭·높이 중 큰 쪽의 60%(최대 5배)를 차지한다.
- **휴대폰:** 360×800에서 아래 시트의 접힌 높이가 170px이고 지도 영역과 겹치지 않으며, 손잡이를 누르면 높이가 화면의 82%가 된다.
- **사건 줄:** 상대를 모르는 사건 줄에 "특정 안 됨"이 있고, 같은 영역 안에 "기사에서 나라를 알아낼 수 없는 경우입니다" 설명이 있다. 국적 미상이라는 글자는 홈에 없다.
- **움직임:** 동작 줄이기를 켜면 대상을 바꾼 직후 첫 프레임에 점수·바늘·패널이 최종 상태다.
- **정적·품질:** 4폭에서 가로 스크롤 0, 콘솔 오류 0건, `contrast.spec.ts`(새 상태 포함) 통과
- 공통 검증을 통과한다.

**이슈**
- 2-1 대표 기사 제목 뽑기 함수 (`issues/2-1-article-title.md`)
- 2-2 위협·경고 사건 한 줄 새 형식 (`issues/2-2-catalyst-row.md`)
- 2-3 위협·경고 사건 영역: 14일 요약 막대와 설명 (`issues/2-3-catalyst-panel.md`)
- 2-4 홈 머리말: 비상 대비·점수 읽는 법 버튼 (`issues/2-4-home-header.md`)
- 2-5 선택 대상 요약 패널 (`issues/2-5-summary-panel.md`)
- 2-6 세계 지도 개편: 색·표식·누름 규칙·작은 나라 고리 (`issues/2-6-world-map.md`)
- 2-7 주목 국가·이번 주 변화 묶음을 지도 아래로 (`issues/2-7-watch-movers.md`)
- 2-8 무대 배치: 지도 옆 패널과 휴대폰 아래 시트 (`issues/2-8-stage-sheet.md`)
- 2-9 [나라 | 분쟁 쌍] 전환과 분쟁 쌍 모드 (`issues/2-9-pair-mode.md`)
- 2-10 "○○ 자세히"와 아래 영역 정리 (`issues/2-10-details-sections.md`)
- 2-11 움직임 표 맞추기와 동작 줄이기 (`issues/2-11-motion.md`)

---

## 이슈 의존 관계

```
1-1 → 2-2, 2-4, 2-5, 2-6      (새 토큰 위에서 화면을 바꾼다)
1-2 → 2-8                     (첫 화면 높이 측정이 글꼴 크기에 달림)
2-1 → 2-2                     (기사 제목 함수)
2-2 → 2-3, 2-5                (사건 한 줄 컴포넌트)
2-6 → 2-7                     (같은 WorldMap.tsx. 지도 개편 먼저, 그다음 주목 국가를 떼어 냄)
2-4, 2-5, 2-7 → 2-8           (머리말·패널·아래 묶음이 있어야 무대를 짠다)
2-8 → 2-9, 2-10               (무대와 "자세히" 이동 대상)
2-3 → 2-10                    (자세히의 사건 영역)
2-9, 2-10 → 2-11              (움직임은 마지막에 화면 전체를 맞춘다)
```

**병렬 진행:**
- 1-1, 1-2, 2-1은 동시에 시작할 수 있다(2-1은 순수 함수라 토큰과 무관).
- 1-1 뒤 2-2(2-1 뒤)·2-4·2-6을 동시에 할 수 있다(파일이 겹치지 않음: `CatalystItem.tsx` / `HomePage.tsx` 머리말 / `WorldMap.tsx`). `globals.css`는 2-2(사건 종류 색)와 2-6(지도 색)이 다른 줄을 고친다.
- 2-3·2-5·2-7은 동시에 할 수 있다. 2-5와 2-7은 `HomePage.tsx`의 다른 영역(요약 블록 / 지도 아래)을 고치므로 먼저 머지한 쪽 위에 맞춘다.
- 2-8은 혼자 한다(`HomePage.tsx`·`WorldMap.tsx`를 크게 고침).
- 2-9와 2-10은 동시에 할 수 있다(무대·목록 영역 / "자세히" 아래 영역). 같은 `HomePage.tsx`라 먼저 머지한 쪽 위에 맞춘다.
- 2-11이 마지막이다.

---

## 열린 질문

- 없음. 설계 8절의 결정과 "작성자 판단"을 그대로 나눴다. 설계에 적히지 않아 나누면서 정한 것은 각 이슈의 "나누며 정한 것"에 적었다. 바꿔야 하면 해당 이슈 코멘트로 알린다.
