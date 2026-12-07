// 휴대폰 경계 상수(#148) 단위 테스트: src 의 임의 폭 변형(max-[Npx]:·min-[Npx]:)이 모두 PHONE_MAX_PX 와 같다.
// 실행(저장소 루트): node --test frontend/src/**/*.test.ts  (Node 24 타입 스트리핑, 별칭 import 불가)
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { PHONE_MAX_PX } from "./layout.ts";

const SRC = join(import.meta.dirname, "..", "..");
const VARIANT = /\b(?:max|min)-\[(\d+)px\]:/g;

test("src 의 max-[…px]:·min-[…px]: 변형 폭은 PHONE_MAX_PX 하나뿐이다", () => {
  const files = (readdirSync(SRC, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts"));
  const widths = files.flatMap((f) => [...readFileSync(join(SRC, f), "utf8").matchAll(VARIANT)].map((m) => `${f}: ${m[1]}`));
  assert.ok(widths.length > 0, "변형을 하나도 못 찾음(검사가 헛돈다)");
  assert.deepEqual(widths.filter((w) => !w.endsWith(`: ${PHONE_MAX_PX}`)), []);
});
