// 위협·경고 사건의 대표 기사 링크(GDELT SOURCEURL) 판정 단위 테스트.
// 실행(저장소 루트): node --test frontend/src/**/*.test.ts  (Node 24 타입 스트리핑, 별칭 import 불가)
import assert from "node:assert/strict";
import { test } from "node:test";

import { articleHost, articleLink } from "./article-link.ts";

test("http·https 주소는 언론사 도메인(www. 뺌)을 돌려준다", () => {
  assert.equal(articleHost("https://www.aol.com/articles/house-votes"), "aol.com");
  assert.equal(articleHost("http://whbl.com/2026/12/03/osce"), "whbl.com");
});

test("주소가 없거나 http·https 가 아니면 링크를 만들지 않는다", () => {
  assert.equal(articleHost(null), null);
  assert.equal(articleHost(""), null);
  assert.equal(articleHost("javascript:alert(1)"), null); // 외부 입력이라 스킴을 거른다
  assert.equal(articleHost("data:text/html,hi"), null);
  assert.equal(articleHost("not a url"), null);
});

test("주소 경로(slug)에서 기사 제목을 뽑는다", () => {
  assert.deepEqual(articleLink("https://www.theguardian.com/world/2026/dec/03/the-guardian-view-on-china-and-north-korea"), {
    href: "https://www.theguardian.com/world/2026/dec/03/the-guardian-view-on-china-and-north-korea",
    host: "theguardian.com",
    title: "The guardian view on china and north korea",
  });
});

test("세 단어 조각이 없으면 제목 없이 도메인만 돌려준다", () => {
  const link = articleLink("https://www.hani.co.kr/arti/politics/1234567.html");
  assert.equal(link?.title, null);
  assert.equal(link?.host, "hani.co.kr");
});

test("앞쪽 날짜·6자리 이상 숫자·확장자를 지운다", () => {
  assert.equal(articleLink("http://example.com/2026-12-03-army-moves-troops-near-border")?.title, "Army moves troops near border");
  assert.equal(articleLink("https://example.com/news/navy-drill-held-near-strait-20261203.php")?.title, "Navy drill held near strait");
});

test("밑줄·+도 띄어쓰기가 된다", () => {
  assert.equal(articleLink("https://example.com/a/missile_test+draws_protest")?.title, "Missile test draws protest");
});

test("뒤 조각이 단어 3개 미만이면 앞 조각을 쓴다", () => {
  assert.equal(articleLink("https://example.com/troops-mass-on-border/index.html")?.title, "Troops mass on border");
});

test("한글 slug도 단어로 센다", () => {
  assert.equal(articleLink("https://example.com/%EB%B6%81%ED%95%9C-%EB%AF%B8%EC%82%AC%EC%9D%BC-%EB%B0%9C%EC%82%AC")?.title, "북한 미사일 발사");
});

test("깨진 퍼센트 인코딩 조각은 예외 없이 건너뛴다", () => {
  assert.equal(articleLink("https://example.com/army-moves-troops/%E0%A4-bad")?.title, "Army moves troops");
});

test("쿼리 문자열의 단어는 제목에 넣지 않는다", () => {
  assert.equal(articleLink("https://example.com/x?title=big-army-news-today")?.title, null);
});

test("주소가 없거나 http·https 가 아니면 null", () => {
  for (const url of [null, "", "javascript:alert(1)", "data:text/html,hi", "not a url"]) {
    assert.equal(articleLink(url), null);
  }
});
