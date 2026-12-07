// 이슈 #147(설계 5-3) 요약 패널 계산 인수 테스트.
// 실행(저장소 루트): node --test frontend/src/**/*.test.ts  (Node 24 타입 스트리핑, 별칭 import 불가)
// 화면 실측은 frontend/e2e/summary-panel.spec.ts
import assert from "node:assert/strict";
import { test } from "node:test";

import { asOf, meaning, needlePercent, recentValues, signed, topEvents, weekAgoValue } from "./summary.ts";

test("뜻: 50 미만 평소 수준, 50 이상 많음, 100 이상 크게 많음, 없음", () => {
  assert.equal(meaning(49.9)[0], "평소 수준");
  assert.equal(meaning(50)[0], "평소보다 많음");
  assert.equal(meaning(99.9)[0], "평소보다 많음");
  assert.equal(meaning(100)[0], "평소보다 크게 많음");
  assert.equal(meaning(null)[0], "점수 없음");
  assert.equal(meaning(undefined)[0], "점수 없음");
});

test("바늘: 0~150 비율, 밖은 끝에 붙임", () => {
  assert.equal(needlePercent(75), 50);
  assert.equal(needlePercent(150), 100);
  assert.equal(needlePercent(200), 100);
  assert.equal(needlePercent(-10), 0);
  assert.equal(needlePercent(null), 0);
});

test("기준일·부호", () => {
  assert.equal(asOf("2026-12-01"), "12월 1일 기준");
  assert.equal(signed(3.04), "+3.0");
  assert.equal(signed(-8), "−8.0");
  assert.equal(signed(-0.04), "0.0");
});

const pt = (date: string, blended: number | null, weekly: number | null = null) => ({ date, blended, weekly });

test("90일 값: 마지막 날 포함 90일, 종합 없으면 일별 7일, 빈 값 제외", () => {
  const points = [pt("2026-09-02", 1), pt("2026-09-03", 2), pt("2026-09-04", null, 3), pt("2026-11-30", null), pt("2026-12-01", 5)];
  assert.deepEqual(recentValues(points), [2, 3, 5]);
  assert.deepEqual(recentValues([]), []);
});

test("7일 전 값: 그날 행이 없으면 null", () => {
  const points = [pt("2026-11-24", 40), pt("2026-12-01", 50)];
  assert.equal(weekAgoValue(points, "2026-12-01"), 40);
  assert.equal(weekAgoValue(points, "2026-12-02"), null);
  assert.equal(weekAgoValue(points, undefined), null);
});

test("사건 3줄: 최근 14일 중 언급 많은 순", () => {
  const ev = (date: string, mentions: number) => ({ date, mentions });
  const events = [ev("2026-11-17", 99), ev("2026-11-18", 5), ev("2026-12-01", 7), ev("2026-11-20", 9), ev("2026-11-25", 1)];
  assert.deepEqual(topEvents(events, "2026-12-01").map((e) => e.mentions), [9, 7, 5]);
  assert.deepEqual(topEvents(events, undefined), []);
});
