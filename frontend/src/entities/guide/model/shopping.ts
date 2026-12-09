// 장보기 목록(v9 품목)과 산 표시·준비 정도 계산(docs/plan/emergency-v9/design.md 5·6절). 묶음 구성·수량은 이 사이트가 정한 기준이다.
// node --test 로 바로 돌리므로 별칭(@/) import 없이 같은 폴더 ./kit.ts 만 import 한다. 가격·브랜드·쇼핑몰은 넣지 않는다.
// 저장소(localStorage) 읽고 쓰기는 화면이 한다. 여기 함수는 원문·값을 받아 돌려주기만 한다.
import { KIT_PERIODS, KIT_SOURCES, MEALS_PER_PERSON_DAY, supplies, WATER_L_PER_PERSON_DAY } from "./kit.ts";

/** 품목 키. 산 표시 저장 키라 바꾸면 기존 산 표시가 풀린다 */
export const ITEM_KEYS = ["water", "b500", "tuna", "ham", "dry", "nuts", "curry", "rice", "ramen", "stove", "butane"] as const;
export type ItemKey = (typeof ITEM_KEYS)[number];

export interface ShoppingItem {
  key: ItemKey;
  name: string;
  qty: number; // 필요 수량(unit 기준)
  unit: string;
  per: number; // 판매 단위 하나에 든 수
  sale: string; // 판매 단위 이름. per 가 1 이면 ""
  meal?: 0 | 1 | 2; // 식량 묶음(MEAL_GROUPS 순서). 식량이 아니면 없음
  unitL?: number; // 판매 단위 하나의 물 L. 물 품목만
  units: number; // 살 판매 단위 수 = ⌈qty ÷ per⌉
  spare: number; // 판매 단위로 올려 남는 양 = units × per − qty
}

export interface ShoppingList {
  kind: "stock" | "bag"; // 7·14일 집 비축, 3일 가방
  waterL: number; // 필요 물(L)
  meals: number; // 필요 끼니
  groups: { name: string; items: ShoppingItem[] }[]; // 마트 코너 순서
  memo: string; // 목록 아래 기준 문구
}

/** 산 표시 저장 값: 품목 키 → 산 판매 단위 수(1 이상 정수). 안 샀으면 키가 없다 */
export type Bought = Partial<Record<ItemKey, number>>;
export type BoughtState = "none" | "partial" | "done";

export interface Readiness {
  water: { got: number; need: number }; // L. got 은 need 까지만
  meals: { name: string; got: number; need: number }[]; // 식량 묶음별 끼니
  shop: { total: number; done: number }; // 품목 수, 다 산 품목 수
}

const BOTTLE_L = 2; // 물 1L ≈ 1kg 라 병 무게도 약 2kg
const PACK_BOTTLES = 6;
const PACK_L = BOTTLE_L * PACK_BOTTLES;
/** 물 묶음 단위 이름. 품목 이름이자 화면(첫 화면 물 카드)이 같은 글자를 쓴다 */
export const WATER_PACK = `${BOTTLE_L}L 생수 ${PACK_BOTTLES}병 묶음`;
const BAG_WATER_L_PER_PERSON = 2; // 국민안전24 비상대비 "성인 기준 하루 약 2L" × 가방에 1일분(농림수산성 가이드), Q6 결정 A
const BAG_BOTTLE_L = 0.5;
const BAG_MEALS_PER_PERSON = 9; // 3일 × 하루 세 끼, 모두 바로 먹는 것
const BAG_NUTS_PER_PERSON = 3;
const BUTANE_PER_PERSON_WEEK = 6; // 일본 농림수산성 가정 비축 예(어른 2명·1주 12개) ÷ 2
const STOVES = 1; // 휴대용 가스레인지는 가구당 1대
/** 식량 묶음 이름. 7·14일은 끼니를 세 묶음에 1/3씩, 3일은 첫 묶음 하나에 다 */
const MEAL_GROUPS = ["바로 먹는 것", "데우면 좋은 것", "물·불이 있을 때"];

const STOCK_MEMO =
  "통조림·조리 없이 먹는 식품은 한국·일본·미국·유럽 기관이 공통으로 권장합니다. 라면은 물과 불이 있을 때만 먹을 수 있어 비중을 줄였습니다. 묶음별 수량은 이 사이트가 정한 기준입니다.";
const BAG_MEMO = `가방에는 한 사람당 마실 물 ${BAG_WATER_L_PER_PERSON}L(500mL ${BAG_WATER_L_PER_PERSON / BAG_BOTTLE_L}병)와 바로 먹는 것 ${BAG_MEALS_PER_PERSON}끼(통조림과 건빵·크래커), 견과 ${BAG_NUTS_PER_PERSON}봉을 넣고, 나머지 물은 집에 둡니다. 묶음별 수량은 이 사이트가 정한 기준입니다.`;

type ItemSpec = Omit<ShoppingItem, "units" | "spare">;

/** 판매 단위 수·여유를 붙인다 */
function item(spec: Omit<ItemSpec, "per" | "sale"> & Partial<Pick<ItemSpec, "per" | "sale">>): ShoppingItem {
  const it = { per: 1, sale: "", ...spec };
  const units = Math.ceil(it.qty / it.per);
  return { ...it, units, spare: units * it.per - it.qty };
}

const waterItem = (liters: number) => item({ key: "water", name: WATER_PACK, qty: Math.ceil(liters / PACK_L), unit: "팩", unitL: PACK_L });

/** 바로 먹는 것(조리 없음): meals 끼니를 참치·햄이 반씩, 건빵 meals 봉, 견과 nuts 봉 */
const readyItems = (meals: number, nuts: number) => [
  item({ key: "tuna", name: "참치캔(손으로 따는 캔)", qty: Math.ceil(meals / 2), unit: "캔", per: 3, sale: "3캔 묶음", meal: 0 }),
  item({ key: "ham", name: "햄캔(손으로 따는 캔)", qty: Math.floor(meals / 2), unit: "캔", per: 3, sale: "3캔 묶음", meal: 0 }),
  item({ key: "dry", name: "건빵 또는 크래커", qty: meals, unit: "봉", meal: 0 }),
  item({ key: "nuts", name: "견과 소포장", qty: nuts, unit: "봉", meal: 0 }),
];

/** 가구원 수·기간 id → 장보기 목록. 가구원이 1~MAX_PEOPLE 정수가 아니거나 기간 id 가 KIT_PERIODS 에 없으면 null(supplies 검증 그대로) */
export function shoppingList(people: number, periodId: string): ShoppingList | null {
  const period = KIT_PERIODS.find((p) => p.id === periodId);
  const total = period ? supplies(people, period.days) : null;
  if (!period || !total) return null;
  const { waterL, meals } = total;
  if (period.id === "bag") {
    const bagL = people * BAG_WATER_L_PER_PERSON;
    const b500 = item({ key: "b500", name: "500mL 생수", qty: bagL / BAG_BOTTLE_L, unit: "병", unitL: BAG_BOTTLE_L });
    return {
      kind: "bag",
      waterL,
      meals,
      groups: [
        { name: "가방에 넣을 몫", items: [b500, ...readyItems(people * BAG_MEALS_PER_PERSON, people * BAG_NUTS_PER_PERSON)] },
        { name: "집에 둘 몫", items: [waterItem(waterL - bagL)] },
      ],
      memo: BAG_MEMO,
    };
  }
  const n = people * period.days; // 묶음 하나의 끼니 = 전체 끼니의 1/3
  return {
    kind: "stock",
    waterL,
    meals,
    groups: [
      { name: "물", items: [waterItem(waterL)] },
      { name: "바로 먹는 것 · 조리 없음", items: readyItems(n, n) },
      {
        name: "데우면 좋은 것",
        items: [
          item({ key: "curry", name: "레토르트(3분 카레·짜장)", qty: n, unit: "개", meal: 1 }),
          item({ key: "rice", name: "즉석밥", qty: n, unit: "개", per: 3, sale: "3개입", meal: 1 }),
        ],
      },
      { name: "물·불이 있을 때", items: [item({ key: "ramen", name: "봉지라면", qty: n, unit: "개", per: 5, sale: "5개입 묶음", meal: 2 })] },
      {
        name: "생활용품",
        items: [
          item({ key: "stove", name: "휴대용 가스레인지", qty: STOVES, unit: "대" }),
          // 7·14일이라 정수
          item({ key: "butane", name: "부탄가스", qty: (BUTANE_PER_PERSON_WEEK * n) / 7, unit: "개", per: 4, sale: "4개 묶음" }),
        ],
      },
    ],
    memo: STOCK_MEMO,
  };
}

/** 품목 한 줄 글자(산 표시 없음). 물은 "2L 생수 6병 묶음 7팩(42병, 약 84kg)", 그 밖은 "참치캔(…) 15캔(1캔 여유) · 3캔 묶음 5개" */
export function itemText(it: ShoppingItem): string {
  if (it.key === "water") return `${it.name} ${it.units}${it.unit}(${it.units * PACK_BOTTLES}병, 약 ${it.units * PACK_L}kg)`;
  const got = it.units * it.per;
  return `${it.name} ${got}${it.unit}` + (it.spare > 0 ? `(${it.spare}${it.unit} 여유)` : "") + (it.per > 1 ? ` · ${it.sale} ${it.units}개` : "");
}

/** 복사용 여러 줄 글자(줄 구분 "\n"): 묶음 이름과 품목·수량, 기준 문구, 출처. 산 표시는 넣지 않는다. 잘못된 입력이면 null */
export function shoppingText(people: number, periodId: string): string | null {
  const list = shoppingList(people, periodId);
  if (!list) return null;
  const title = `${people}명 · ${KIT_PERIODS.find((p) => p.id === periodId)?.label}`;
  const sources = list.kind === "bag" ? [KIT_SOURCES["mois-emergency"], KIT_SOURCES["maff-carry"]] : [KIT_SOURCES.maff];
  return [
    `${list.kind === "bag" ? "비상 가방" : "비상 비축"} 장보기 목록 (${title})`,
    ...list.groups.flatMap((g) => [`[${g.name}]`, ...g.items.map((it) => `- ${itemText(it)}`)]),
    list.memo,
    `기준: 1인 1일 물 ${WATER_L_PER_PERSON_DAY}L·${MEALS_PER_PERSON_DAY}끼`,
    ...sources.map((s) => `출처: ${s.url}`),
  ].join("\n");
}

/** 산 표시 저장값(localStorage 원문) → 품목 키별 산 판매 단위 수. 깨진 JSON·객체 아님은 빈 값, 모르는 키·1 이상 정수가 아닌 칸은 버린다 */
export function readBought(raw: string | null): Bought {
  let v: unknown;
  try {
    v = JSON.parse(raw ?? "null");
  } catch {
    return {};
  }
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const saved = v as Record<string, unknown>;
  return Object.fromEntries(
    ITEM_KEYS.filter((k) => Object.hasOwn(saved, k)).flatMap((k) => {
      const n = saved[k];
      return Number.isInteger(n) && (n as number) > 0 ? [[k, n]] : [];
    }),
  );
}

/** 품목의 산 상태. 저장된 수가 지금 필요한 판매 단위 수 이상이면 done(인원·기간이 줄어도), 모자라면 partial */
export function boughtState(it: ShoppingItem, saved: Bought): { state: BoughtState; bought: number } {
  const bought = saved[it.key] ?? 0;
  return { state: bought >= it.units ? "done" : bought > 0 ? "partial" : "none", bought };
}

/** 품목 줄을 눌렀을 때 새 저장 값(원본 불변). 다 샀으면 지우고, 안 샀거나 모자라면 지금 필요한 판매 단위 수를 적는다 */
export function toggleBought(saved: Bought, it: ShoppingItem): Bought {
  const next = { ...saved };
  if (boughtState(it, saved).state === "done") delete next[it.key];
  else next[it.key] = it.units;
  return next;
}

/** 준비 정도. 물은 산 L(품목마다 필요한 판매 단위 수까지, 합은 필요 L 까지), 식량은 묶음 끼니 × 그 묶음에서 다 산 품목 비율 */
export function readiness(list: ShoppingList, saved: Bought): Readiness {
  const items = list.groups.flatMap((g) => g.items);
  const done = (it: ShoppingItem) => boughtState(it, saved).state === "done";
  const waterGot = items.reduce((sum, it) => sum + (it.unitL ? Math.min(saved[it.key] ?? 0, it.units) * it.unitL : 0), 0);
  const groups = list.kind === "bag" ? MEAL_GROUPS.slice(0, 1) : MEAL_GROUPS;
  const share = list.meals / groups.length;
  return {
    water: { got: Math.min(waterGot, list.waterL), need: list.waterL },
    meals: groups.map((name, i) => {
      const inGroup = items.filter((it) => it.meal === i);
      return { name, got: inGroup.length ? (share * inGroup.filter(done).length) / inGroup.length : 0, need: share };
    }),
    shop: { total: items.length, done: items.filter(done).length },
  };
}
