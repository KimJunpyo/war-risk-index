"use client";

import { GO_BAG_ITEMS, KIT_PERIODS, readiness, shoppingList, STOCK_ITEMS, supplies } from "@/entities/guide";
import { useKitBought } from "../model/kit-bought";
import { useKitChecked } from "../model/kit-checked";
import { useKitCalc } from "../model/use-kit-calc";

// 가방 줄: 아래 가방 영역(KitChecklist) 탭과 같은 이름·순서
const BAG_ROWS = [
  { name: "들고 나갈 가방", items: GO_BAG_ITEMS },
  { name: "집에 둘 비축", items: STOCK_ITEMS },
];

// 인원·기간이 늘어 모자라게 된 품목은 다 산 수에 넣지 않는다(readiness)
const shopValue = ({ total, done }: { total: number; done: number }) => `${total}개 중 ${done}개 삼`;

/** 우리 집 준비 상태(#173): 들고 나갈 가방 n/7 · 집에 둘 비축 n/8 · 필요한 물(계산기 입력 기준) · 장보기 "{품목 수}개 중 {다 산 수}개 삼"(#175).
 *  360 2열, md 이상 4열.
 *  아래 가방 타일·계산기·장보기 영수증과 같은 저장 상태(useKitChecked·useKitCalc·useKitBought)를 읽어 같은 탭에서 바꾸면 바로 따라간다.
 *  서버 렌더·하이드레이션 때는 기본값(0/7·0/8, 4명·7일 비축)이고 저장값은 그 뒤에 들어온다 */
export function KitSummary() {
  const checked = useKitChecked();
  const [calc] = useKitCalc();
  const bought = useKitBought();
  const days = KIT_PERIODS.find((p) => p.id === calc.period)?.days ?? NaN;
  const total = supplies(calc.people, days);
  const list = shoppingList(calc.people, calc.period);
  // useKitCalc 는 바른 값만 준다(readKitCalc·계산기가 검사)
  const rows = [
    ...BAG_ROWS.map(({ name, items }) => ({ name, value: `${items.filter((it) => checked.includes(it.id)).length}/${items.length}` })),
    { name: "필요한 물", value: total ? `${total.waterL}L` : "–" },
    { name: "장보기", value: list ? shopValue(readiness(list, bought).shop) : "–" },
  ];
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-4">
      {rows.map(({ name, value }) => (
        <div key={name} className="bg-surface px-4 py-3">
          <dt className="text-xs text-fg-soft">{name}</dt>
          {/* 숫자 폭이 바뀌어도 칸이 흔들리지 않게 고정 폭 숫자 */}
          <dd className="mt-0.5 text-lg font-semibold tabular-nums text-fg-strong">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
