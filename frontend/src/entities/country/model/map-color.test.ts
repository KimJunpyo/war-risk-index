// 세계 지도 점수 색(#148) 단위 테스트.
// 실행(저장소 루트): node --test frontend/src/**/*.test.ts  (Node 24 타입 스트리핑, 별칭 import 불가)
import assert from "node:assert/strict";
import { test } from "node:test";

import { MAP_NO_DATA, MAP_SCORE_RAMP, mapScoreColor } from "./map-color.ts";

test("기준점 점수는 그 토큰 그대로, 점수 없음은 --map-no-data", () => {
  for (const s of [0, 50, 75, 100, 150]) assert.equal(mapScoreColor(s), `var(--map-score-${s})`);
  assert.equal(mapScoreColor(null), MAP_NO_DATA);
  assert.equal(mapScoreColor(undefined), MAP_NO_DATA);
});

test("기준점 사이는 두 토큰을 섞고, 범위 밖은 끝 색", () => {
  assert.equal(mapScoreColor(25), "color-mix(in srgb, var(--map-score-0), var(--map-score-50) 50%)");
  assert.equal(mapScoreColor(125), "color-mix(in srgb, var(--map-score-100), var(--map-score-150) 50%)");
  assert.equal(mapScoreColor(-10), "var(--map-score-0)");
  assert.equal(mapScoreColor(400), "var(--map-score-150)");
});

test("색 띠는 0~150 을 0~100% 에 놓는다", () => {
  assert.ok(MAP_SCORE_RAMP.includes("var(--map-score-50) 33.33"));
  assert.ok(MAP_SCORE_RAMP.includes("var(--map-score-150) 100%"));
});
