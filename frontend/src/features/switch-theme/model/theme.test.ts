// 이슈 #91(4-5) 테마 저장 규칙·첫 화면 인라인 스크립트 단위 테스트.
// 실행(저장소 루트): node --test "frontend/src/**/*.test.ts"  (Node 24 타입 스트리핑, 별칭 import 불가)

import assert from "node:assert/strict";
import { test } from "node:test";

import { parseTheme, THEME_SCRIPT, THEME_STORAGE_KEY } from "./theme.ts";

test("저장 키", () => {
  assert.equal(THEME_STORAGE_KEY, "war-risk:theme:v1");
});

test("parseTheme: light·dark 만 그대로, 나머지는 시스템", () => {
  assert.equal(parseTheme("light"), "light");
  assert.equal(parseTheme("dark"), "dark");
  for (const raw of [null, "", "system", "LIGHT", "blue", '"dark"']) assert.equal(parseTheme(raw), "system", String(raw));
});

/** 인라인 스크립트를 가짜 localStorage·document 로 실행하고 붙인 data-theme 을 돌려준다(없으면 null) */
function runScript(getItem: (key: string) => string | null): string | null {
  let theme: string | null = null;
  const document = { documentElement: { setAttribute: (name: string, value: string) => { if (name === "data-theme") theme = value; } } };
  new Function("localStorage", "document", THEME_SCRIPT)({ getItem }, document);
  return theme;
}

test("인라인 스크립트: 저장된 light·dark 를 data-theme 으로 붙인다", () => {
  for (const t of ["light", "dark"]) assert.equal(runScript((k) => (k === THEME_STORAGE_KEY ? t : null)), t);
});

test("인라인 스크립트: 저장값이 없거나 이상하면 붙이지 않는다(시스템)", () => {
  for (const raw of [null, "", "system", "<x>"]) assert.equal(runScript(() => raw), null, String(raw));
});

test("인라인 스크립트: 저장소 접근이 예외를 던져도 오류 없이 시스템", () => {
  assert.equal(runScript(() => { throw new Error("SecurityError"); }), null);
});
