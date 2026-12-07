# 글꼴 IBM Plex Sans KR 전환

기준 코드: `a413ab0`(`main`, 2026-12-04)

## 목표

사이트 본문 글꼴을 Geist에서 IBM Plex Sans KR로 바꾼다. 무게는 400·600·700 세 가지만 받는다.

## 배경

- **결정(설계 8절 Q1 가, 7절 글꼴):** 시안 글꼴 IBM Plex Sans KR을 `next/font/google`로 받는다(새 패키지 아님). 한글 웹폰트는 크므로 무게를 400·600·700으로 줄이고, 오프라인 캐시가 통과하는지 본다(작성자 판단).
- **지금 상태:**
  - `frontend/app/layout.tsx`가 `Geist`(`--font-geist-sans`)·`Geist_Mono`(`--font-geist-mono`)를 `latin` 부분집합으로 받는다.
  - `globals.css`의 `@theme`에 `--font-sans: var(--font-geist-sans)`, `body`에 `font-family: var(--font-geist-sans), "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`가 있다. 지금 한글은 시스템 글꼴로 그려진다.
  - 서비스 워커(`frontend/public/sw.js`)는 `/_next/static/` 아래를 캐시한다. next/font 파일도 그 아래(`/_next/static/media/`)에 놓인다.

## 범위

- **포함:**
  - `layout.tsx`: `IBM_Plex_Sans_KR`(`weight: ["400", "600", "700"]`)을 받아 CSS 변수로 붙인다. 부분집합(`subsets`)·`preload` 설정은 next/font 문서대로 정한다(한국어 부분집합 지정 가능 여부는 확실하지 않음, `node_modules/next/dist/docs/`에서 확인).
  - `globals.css`: `--font-sans`와 `body` `font-family`의 첫 글꼴을 새 변수로 바꾼다. 대체 글꼴 순서는 `"Malgun Gothic"`, `"Apple SD Gothic Neo"`, `system-ui`, `sans-serif`.
  - `Geist_Mono`(날짜 `font-mono`)는 그대로 둔다.
  - 바꾸기 전·후의 첫 화면 글꼴 전송량과 `.next/static/media` 파일 수·전체 크기를 PR에 적는다.
- **하지 않을 것:**
  - 글자 크기·줄 간격·굵기 클래스 조정(M2 각 이슈)
  - 색·모서리(#141)
  - `Geist_Mono` 교체

## 인수 조건

- [ ] `/`·`/countries/UKR`·`/emergency`에서 `getComputedStyle(document.body).fontFamily`의 첫 글꼴 이름에 "IBM Plex Sans KR"이 들어 있다. [테스트]
- [ ] 페이지가 불러온 `@font-face` 중 IBM Plex Sans KR의 `font-weight` 값 집합이 {400, 600, 700}이다(`document.fonts`로 확인). [테스트]
- [ ] 홈 첫 로딩에서 내려받은 글꼴 파일 수와 전체 크기를 바꾸기 전·후로 PR 본문에 적는다(Playwright `response` 계측 또는 브라우저 개발자 도구). [명령]
- [ ] `e2e/offline.spec.ts`(`npm run e2e:offline`)와 `e2e/service-worker.spec.ts`가 바꾸지 않고 통과한다. 오프라인 `/emergency` 새로 고침에서 글자가 보인다. [테스트]
- [ ] `frontend/package.json`·`package-lock.json`이 바뀌지 않았다. [명령]
- [ ] 4폭에서 가로 스크롤 0, 콘솔 오류 0건(글꼴 로딩 경고 포함)이다. [테스트]
- [ ] 360·1440px 홈 화면 사진(바꾸기 전·후)이 PR 본문에 있다. [수동]
- [ ] 공통 검증을 통과한다: pytest 전부, `npx tsc --noEmit`·`npm run lint` 오류 0건, `node --test frontend/src/**/*.test.ts` 통과, `npm run e2e` 통과, `npm run build` 성공. [명령]

## 바꿀 파일

- `frontend/app/layout.tsx`
- `frontend/app/globals.css`(`@theme`의 `--font-sans`, `body` `font-family`)
- 글꼴 검사 e2e(이름 제안 `frontend/e2e/font.spec.ts`, 신규)

## 깨질 테스트(명세 변경)

- 없음 예상. 글자 폭이 바뀌어 `top-sections.spec.ts`(헤더 한 줄)·`guide-modal.spec.ts`(단계 이름 한 줄)가 깨지면, 고치지 말고 이슈 코멘트로 알린다(M2 #146가 헤더를 다시 짠다).

## 관련 시안

`docs/plan/home-redesign/mockup/home-v2.html`의 `--font`

## 선행 이슈

- 없음(#141·#143과 병렬 가능)

## 설계 근거

설계 7절(글꼴), 8절 Q1

## 라벨

`enhancement`
