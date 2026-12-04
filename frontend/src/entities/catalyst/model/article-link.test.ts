// 위협·경고 사건의 대표 기사 링크(GDELT SOURCEURL) 판정 단위 테스트.
// 실행(저장소 루트): node --test frontend/src/**/*.test.ts  (Node 24 타입 스트리핑, 별칭 import 불가)
import assert from "node:assert/strict";
import { test } from "node:test";

import { articleHost } from "./article-link.ts";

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
