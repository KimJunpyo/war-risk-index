# 대표 기사 제목 뽑기 함수

기준 코드: `a413ab0`(`main`, 2026-12-04)

## 목표

사건 대표 기사 주소(GDELT `SOURCEURL`)에서 화면에 보일 기사 제목을 뽑는 순수 함수를 만든다. GDELT는 제목을 주지 않으므로 주소 경로(slug)에서 뽑는다. 화면은 바꾸지 않는다(#144가 쓴다).

## 배경

- **설계 5-5(대표 기사):** 주소 경로의 마지막부터 거꾸로 보며, 글자 단어가 3개 이상인 조각을 제목으로 쓴다. 이때 6자리 이상 숫자, 앞쪽 날짜(`2026 12 03`), 확장자는 지우고, 하이픈·밑줄은 띄어쓰기로 바꾸고, 첫 글자를 대문자로 한다(시안 `article()` 함수). 제목을 뽑지 못하면 도메인만 보인다(시안 데이터 130건 중 24건).
- **지금 상태:**
  - `frontend/src/entities/catalyst/model/article-link.ts`에 `articleHost(url)`가 있다. `http:`·`https:`만 받아 `www.`를 뺀 도메인을 돌려주고, 아니면 `null`이다.
  - 단위 테스트 `article-link.test.ts`가 있다. 별칭(`@/`) import 없이 `node --test`로 돈다(Node 24 타입 스트리핑).
  - 시안 `article()`은 깨진 퍼센트 인코딩(`%E0%A4` 같은 반쪽 문자)이면 `decodeURIComponent`가 예외를 던진다. 운영 함수는 던지지 않아야 한다.

## 범위

- **포함:**
  - `article-link.ts`에 함수 하나를 더한다. 이름·모양 제안: `articleLink(url: string | null): { href: string; host: string; title: string | null } | null`
    - 스킴 검사·도메인은 `articleHost`와 같은 규칙. `href`는 `URL`이 정규화한 주소
    - 경로 조각을 뒤에서부터 보며, 조각마다 디코딩 → 확장자(`.html` 등 끝의 `.\w+`) 제거 → 6자리 이상 숫자를 공백으로 → `-`·`_`·`+`를 공백으로 → 공백 정리 → 앞쪽 날짜(`YYYY M D `) 제거
    - 2자 이상 글자 단어(`A–Z`, `a–z`, 한글)가 3개 이상인 첫 조각을 제목으로. 첫 글자만 대문자
    - 디코딩이 실패한 조각은 건너뛴다(예외 없음)
    - 쿼리(`?`)·조각(`#`)은 보지 않는다
  - `articleHost`는 그대로 둔다(지금 `CatalystItem`이 쓴다. #144 뒤에 안 쓰이면 #144가 지운다).
  - `article-link.test.ts`에 사례를 더한다.
- **하지 않을 것:**
  - 화면(`CatalystItem`) 변경(#144)
  - 기사 페이지를 받아 진짜 제목을 읽는 것(API·배치 변경, 설계 3절 비목표)
  - 제목 길이 자르기(화면에서 CSS로 자른다, #144)

## 인수 조건

- [ ] `https://www.theguardian.com/world/2026/dec/03/the-guardian-view-on-china-and-north-korea`이면 `{ host: "theguardian.com", title: "The guardian view on china and north korea" }`다. [테스트]
- [ ] `https://www.hani.co.kr/arti/politics/1234567.html`처럼 3단어 조각이 없으면 `title`이 `null`이고 `host`는 `"hani.co.kr"`다. [테스트]
- [ ] 앞쪽 날짜를 지운다: `http://example.com/2026-12-03-army-moves-troops-near-border` → `"Army moves troops near border"`. [테스트]
- [ ] 6자리 이상 숫자와 확장자를 지운다: `https://example.com/news/navy-drill-held-near-strait-20261203.php` → `"Navy drill held near strait"`. [테스트]
- [ ] 밑줄·`+`도 띄어쓰기가 된다: `https://example.com/a/missile_test+draws_protest` → `"Missile test draws protest"`. [테스트]
- [ ] 뒤 조각이 단어 3개 미만이면 앞 조각을 쓴다: `https://example.com/troops-mass-on-border/index.html` → `"Troops mass on border"`. [테스트]
- [ ] 한글 slug도 단어로 센다: `https://example.com/%EB%B6%81%ED%95%9C-%EB%AF%B8%EC%82%AC%EC%9D%BC-%EB%B0%9C%EC%82%AC` → `"북한 미사일 발사"`(인코딩이 32자를 넘지 않게 하이픈으로 끊긴 짧은 예시를 쓴다). [테스트]
- [ ] 깨진 퍼센트 인코딩 조각이 있어도 예외를 던지지 않고, 그 조각은 건너뛴다. [테스트]
- [ ] 쿼리 문자열의 단어는 제목에 들어가지 않는다(`https://example.com/x?title=big-army-news-today` → `title` `null`). [테스트]
- [ ] `null`, `""`, `javascript:alert(1)`, `data:text/html,hi`, `not a url`이면 `null`이다. 기존 `articleHost` 테스트가 바꾸지 않고 통과한다. [테스트]
- [ ] `article-link.ts`·`article-link.test.ts`에 별칭(`@/`) import가 없고, 루트에서 `node --test frontend/src/**/*.test.ts`가 통과한다. [명령]
- [ ] 두 파일에 영숫자·`%XX`가 32자 이상 이어지는 문자열이 없다(`test_no_key_like_strings_in_repo`). [테스트]
- [ ] 공통 검증을 통과한다: pytest 전부, `npx tsc --noEmit`·`npm run lint` 오류 0건, `node --test frontend/src/**/*.test.ts` 통과. [명령]

## 바꿀 파일

- `frontend/src/entities/catalyst/model/article-link.ts`
- `frontend/src/entities/catalyst/model/article-link.test.ts`

## 깨질 테스트(명세 변경)

- 없음

## 나누며 정한 것

- "글자 단어"는 시안 `article()`처럼 2자 이상 연속 글자(`[A-Za-z가-힣]{2,}`)로 센다. 그래서 `a`·`1` 같은 한 글자는 단어 수에 들지 않는다(제목에는 남는다).
- 시안과 달리 디코딩 실패 조각은 건너뛴다(시안은 예외로 목록 전체가 그려지지 않을 수 있다).

## 관련 시안

`docs/plan/home-redesign/mockup/home-v2.html`의 `article()` 함수, `mockup/mobile-events.jpg`(기사 줄)

## 선행 이슈

- 없음(M1과 병렬 가능)
- 기존: #139·#140(사건 `url`과 `articleHost`)

## 설계 근거

설계 5-5(대표 기사)

## 라벨

`enhancement`
