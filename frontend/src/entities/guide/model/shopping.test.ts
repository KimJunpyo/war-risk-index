// 이슈 #172 (1-2 장보기 모델: v9 품목과 산 표시 계산) 품목·수량·산 표시·준비 정도·복사 글자 인수 테스트.
// 실행(저장소 루트): node --test "frontend/src/**/*.test.ts"  (Node 24 타입 스트리핑, 별칭 import 불가)
//
// 계약: frontend/src/entities/guide/model/shopping.ts (별칭 import 없는 단일 파일, 같은 폴더 ./kit.ts 만 import)
//   export function shoppingList(people: number, periodId: string): ShoppingList | null
//     { kind: "stock" | "bag"; waterL: 필요 물 L; meals: 필요 끼니; groups: { name; items: ShoppingItem[] }[]; memo: 기준 문구 }
//     ShoppingItem: { key; name; qty(필요 수량); unit; per(판매 단위 하나에 든 수); sale(판매 단위 이름, per 1 이면 "");
//                     meal?: 0 | 1 | 2(식량 묶음); unitL?: 판매 단위 하나의 물 L(물 품목만);
//                     units: ⌈qty ÷ per⌉; spare: units × per − qty }
//     가구원 수가 1~MAX_PEOPLE 정수가 아니거나 periodId 가 KIT_PERIODS 의 id 가 아니면 null (supplies() 와 같은 검증)
//   export function readBought(raw: string | null): { [품목 키]: 산 판매 단위 수 }  // 깨진 값·음수·정수 아님·모르는 키는 버림
//   export function boughtState(item, saved): { state: "none" | "partial" | "done"; bought: number }
//   export function toggleBought(saved, item): 새 저장 값  // 저장(JSON.stringify·localStorage)은 화면이 한다
//   export function readiness(list, saved): { water: { got; need }; meals: { name; got; need }[]; shop: { total; done } }
//   export function shoppingText(people: number, periodId: string): string | null  // 복사용 여러 줄("\n") 글자
// 묶음 이름, 품목 이름 글자, 복사 글자의 문장은 확인하지 않는다(품목 키·수량으로 본다).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { KIT_BOUGHT_STORAGE_KEY, KIT_SOURCES } from "./kit.ts";
import { boughtState, readBought, readiness, shoppingList, shoppingText, toggleBought } from "./shopping.ts";

const NEW_SOURCE_KEYS = ["maff", "maff-water", "maff-carry"]; // 이슈 #102 출처 키 표(KitShoppingList 가 쓴다)

/** 결과. null 이면 실패 */
function listOf(people: number, periodId: string) {
  const list = shoppingList(people, periodId);
  assert.ok(list, `${people}명·${periodId}: null`);
  return list;
}

/** 묶음별 품목을 키 → [필요 수량, 단위, 판매 단위 수, 여유] 로. 묶음 순서·묶음 안 품목 순서대로 */
const groupsOf = (people: number, periodId: string) =>
  listOf(people, periodId).groups.map((g) => g.items.map((it) => [it.key, it.qty, it.unit, it.units, it.spare]));

const itemOf = (people: number, periodId: string, key: string) => {
  const it = listOf(people, periodId).groups.flatMap((g) => g.items).find((x) => x.key === key);
  assert.ok(it, `${people}명·${periodId}: ${key} 없음`);
  return it;
};

/** 목록의 모든 품목을 필요한 판매 단위 수만큼 산 저장 값 */
const allBought = (people: number, periodId: string) =>
  Object.fromEntries(listOf(people, periodId).groups.flatMap((g) => g.items).map((it) => [it.key, it.units]));

test("4명·7일: 물 7팩(84L), 참치·햄 14캔(3캔 묶음 5개, 1캔 여유), 건빵·견과·레토르트 28, 즉석밥 3개입 10개(2개 여유), 라면 5개입 6개(2개 여유), 가스레인지 1대, 부탄가스 24개(4개 묶음 6개)", () => {
  assert.deepEqual(groupsOf(4, "stock7"), [
    [["water", 7, "팩", 7, 0]],
    [["tuna", 14, "캔", 5, 1], ["ham", 14, "캔", 5, 1], ["dry", 28, "봉", 28, 0], ["nuts", 28, "봉", 28, 0]],
    [["curry", 28, "개", 28, 0], ["rice", 28, "개", 10, 2]],
    [["ramen", 28, "개", 6, 2]],
    [["stove", 1, "대", 1, 0], ["butane", 24, "개", 6, 0]],
  ]);
  const list = listOf(4, "stock7");
  assert.equal(list.kind, "stock");
  assert.equal(list.waterL, 84);
  assert.equal(list.meals, 84);
  assert.equal(itemOf(4, "stock7", "water").unitL, 12); // 2L × 6병
  // 판매 단위 이름과 식량 묶음
  const sale = Object.fromEntries(list.groups.flatMap((g) => g.items).map((it) => [it.key, [it.per, it.sale, it.meal]]));
  assert.deepEqual(sale, {
    water: [1, "", undefined],
    tuna: [3, "3캔 묶음", 0], ham: [3, "3캔 묶음", 0], dry: [1, "", 0], nuts: [1, "", 0],
    curry: [1, "", 1], rice: [3, "3개입", 1],
    ramen: [5, "5개입 묶음", 2],
    stove: [1, "", undefined], butane: [4, "4개 묶음", undefined],
  });
});

test("4명·14일: n = 56, 물 14팩(168L), 부탄가스 48개(4개 묶음 12개)", () => {
  assert.equal(itemOf(4, "stock14", "water").units, 14);
  assert.equal(itemOf(4, "stock14", "tuna").qty, 28);
  assert.equal(itemOf(4, "stock14", "ramen").qty, 56);
  assert.deepEqual([itemOf(4, "stock14", "butane").qty, itemOf(4, "stock14", "butane").units], [48, 12]);
});

test("1명·3일: 가방 몫 500mL 4병·참치 5캔·햄 4캔·건빵 9봉·견과 3봉, 집 몫 물 7L → 1팩", () => {
  assert.deepEqual(groupsOf(1, "bag"), [
    [["b500", 4, "병", 4, 0], ["tuna", 5, "캔", 2, 1], ["ham", 4, "캔", 2, 2], ["dry", 9, "봉", 9, 0], ["nuts", 3, "봉", 3, 0]],
    [["water", 1, "팩", 1, 0]],
  ]);
  const list = listOf(1, "bag");
  assert.equal(list.kind, "bag");
  assert.equal(list.waterL, 9);
  assert.equal(list.meals, 9);
  assert.equal(itemOf(1, "bag", "b500").unitL, 0.5);
  // 집 몫 물: 필요 9L − 가방 2L = 7L 를 12L 묶음으로 올림
  assert.equal(list.waterL - 4 * 0.5, 7);
});

test("가구원 수가 0·21·1.5·NaN·-1 이거나 기간 id 가 KIT_PERIODS 에 없으면 shoppingList·shoppingText 모두 null", () => {
  for (const people of [0, -1, 1.5, 21, NaN]) {
    for (const periodId of ["bag", "stock7", "stock14"]) {
      assert.equal(shoppingList(people, periodId), null, `shoppingList ${people}명·${periodId}`);
      assert.equal(shoppingText(people, periodId), null, `shoppingText ${people}명·${periodId}`);
    }
  }
  assert.equal(shoppingList(4, "stock30"), null, "shoppingList stock30");
  assert.equal(shoppingText(4, "stock30"), null, "shoppingText stock30");
});

test("산 표시: 4명·7일에서 물 7팩을 산 뒤 6명·7일(필요 11팩)이면 partial 7, 2명·7일(필요 4팩)이면 done, 안 산 품목은 none", () => {
  const saved = { water: itemOf(4, "stock7", "water").units };
  assert.equal(saved.water, 7);
  const six = itemOf(6, "stock7", "water");
  assert.equal(six.units, 11);
  assert.deepEqual(boughtState(six, saved), { state: "partial", bought: 7 });
  assert.deepEqual(boughtState(itemOf(2, "stock7", "water"), saved), { state: "done", bought: 7 });
  assert.deepEqual(boughtState(itemOf(4, "stock7", "tuna"), saved), { state: "none", bought: 0 });
});

test("toggleBought: 안 샀거나 모자라면 지금 필요한 판매 단위 수를 적고, 다 샀으면 지운다(원본 불변)", () => {
  const six = itemOf(6, "stock7", "water");
  const saved = { water: 7, tuna: 5 };
  assert.deepEqual(toggleBought(saved, six), { water: 11, tuna: 5 }); // partial → 11
  assert.deepEqual(toggleBought({ water: 11, tuna: 5 }, six), { tuna: 5 }); // done → 지움
  assert.deepEqual(toggleBought({}, six), { water: 11 });
  assert.deepEqual(saved, { water: 7, tuna: 5 });
});

test(`저장 값(${KIT_BOUGHT_STORAGE_KEY}) 읽기: 깨진 JSON·음수·정수 아님·null 은 빈 값, 모르는 키는 버림`, () => {
  assert.equal(KIT_BOUGHT_STORAGE_KEY, "war-risk:kit-bought:v1");
  for (const raw of ["{bad", '{"water":-1}', '{"water":1.5}', "null", null, "[1,2]", '"water"', '{"water":"3"}', '{"water":0}']) {
    assert.deepEqual(readBought(raw), {}, `원문 ${raw}`);
  }
  assert.deepEqual(readBought('{"water":7,"tuna":5,"rice-old":2,"__proto__":1}'), { water: 7, tuna: 5 });
  // 한 칸이 틀려도 나머지는 남긴다
  assert.deepEqual(readBought('{"water":7,"tuna":-1}'), { water: 7 });
});

test("readiness: 아무것도 안 샀으면 모두 0, 다 샀으면 물·식량 모두 필요량, 물 3팩만 샀으면 물 36L(필요 84L)", () => {
  const list = listOf(4, "stock7");
  assert.deepEqual(readiness(list, {}), {
    water: { got: 0, need: 84 },
    meals: [{ name: "바로 먹는 것", got: 0, need: 28 }, { name: "데우면 좋은 것", got: 0, need: 28 }, { name: "물·불이 있을 때", got: 0, need: 28 }],
    shop: { total: 10, done: 0 },
  });
  assert.deepEqual(readiness(list, allBought(4, "stock7")), {
    water: { got: 84, need: 84 },
    meals: [{ name: "바로 먹는 것", got: 28, need: 28 }, { name: "데우면 좋은 것", got: 28, need: 28 }, { name: "물·불이 있을 때", got: 28, need: 28 }],
    shop: { total: 10, done: 10 },
  });
  assert.deepEqual(readiness(list, { water: 3 }).water, { got: 36, need: 84 });
  // 묶음 안 품목은 같은 몫: 바로 먹는 것 4품목 중 참치 하나면 28 × 1/4. 모자라게 산 품목(partial)은 치지 않는다
  const some = readiness(list, { tuna: 5, curry: 3 });
  assert.deepEqual(some.meals.map((m) => m.got), [7, 0, 0]);
  assert.deepEqual(some.shop, { total: 10, done: 1 });
});

test("readiness 3일: 바로 먹는 것 한 묶음, 물은 500mL·2L 묶음을 합쳐 필요량까지만", () => {
  const list = listOf(1, "bag");
  assert.deepEqual(readiness(list, {}), { water: { got: 0, need: 9 }, meals: [{ name: "바로 먹는 것", got: 0, need: 9 }], shop: { total: 6, done: 0 } });
  assert.deepEqual(readiness(list, allBought(1, "bag")), { water: { got: 9, need: 9 }, meals: [{ name: "바로 먹는 것", got: 9, need: 9 }], shop: { total: 6, done: 6 } });
  assert.deepEqual(readiness(list, { b500: 4 }).water, { got: 2, need: 9 });
});

test('shoppingText(4, "stock7"): 첫 줄 "4명 · 7일 비축", 묶음 이름과 품목·수량, 기준 문구, 산 표시·가격 없음, 주소는 KIT_SOURCES 뿐', () => {
  const text = shoppingText(4, "stock7");
  assert.ok(text, "null");
  const lines = text.split("\n");
  assert.ok(lines[0].includes("4명 · 7일 비축"), `첫 줄: ${lines[0]}`);
  const list = listOf(4, "stock7");
  for (const want of [...list.groups.map((g) => g.name), list.memo, "7팩(42병, 약 84kg)", "15캔(1캔 여유)", "3캔 묶음 5개", "부탄가스 24개", KIT_SOURCES.maff.url]) {
    assert.ok(lines.some((line) => line.includes(want)), `줄 없음: ${want}`);
  }
  for (const text of [shoppingText(4, "stock7"), shoppingText(4, "bag")]) {
    assert.ok(text);
    assert.doesNotMatch(text, /산 표시|샀/, "산 표시");
    assert.doesNotMatch(text, /\d ?원/, "숫자 뒤 '원'(가격)");
    // KIT_SOURCES url 을 모두 지웠는데 http 가 남으면 다른 주소가 있는 것
    const rest = Object.values(KIT_SOURCES).reduce((t, s) => t.replaceAll(s.url, ""), text);
    assert.doesNotMatch(rest, /http/, "KIT_SOURCES 밖 주소");
  }
});

test('shoppingText(4, "bag"): "가방에 넣을 몫"과 "집에 둘 몫"이 서로 다른 줄에 있다', () => {
  const text = shoppingText(4, "bag");
  assert.ok(text, "null");
  const lines = text.split("\n");
  const bag = lines.findIndex((line) => line.includes("가방에 넣을 몫"));
  const home = lines.findIndex((line) => line.includes("집에 둘 몫"));
  assert.ok(bag >= 0 && home >= 0 && bag < home, `가방 몫 ${bag}번 줄, 집 몫 ${home}번 줄`);
});

test("KIT_SOURCES 에 농림수산성 출처 maff·maff-water·maff-carry 가 https 링크·확인일(YYYY-MM-DD)과 함께 있다", () => {
  const sources = new Map(Object.entries(KIT_SOURCES));
  for (const key of NEW_SOURCE_KEYS) {
    const s = sources.get(key);
    assert.ok(s, `${key} 없음`);
    assert.match(s.url, /^https:\/\//, `${key}: url`);
    assert.match(s.checkedAt, /^\d{4}-\d{2}-\d{2}$/, `${key}: checkedAt`);
  }
});

test("shopping.ts 에 별칭(@/) import 가 없다 (node --test 는 @/ 를 풀지 못한다)", () => {
  const src = readFileSync(new URL("./shopping.ts", import.meta.url), "utf8");
  assert.doesNotMatch(src, /\b(?:from|import)\s*\(?\s*["'`]@\//);
});
