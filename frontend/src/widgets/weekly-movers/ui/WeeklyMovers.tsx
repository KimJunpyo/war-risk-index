"use client";

import { type Country } from "@/entities/country";
import { countryName } from "@/shared/lib";
import { weeklyMovers, type Mover } from "../model/movers";

// 주목 국가 줄과 같은 모양(고른 줄: 왼쪽 남색 선 + 옅은 배경)
const ROW = "flex w-full items-center gap-3 border-l-2 border-transparent px-2 py-1.5 text-left text-sm transition hover:bg-row-hover aria-[current=true]:border-accent aria-[current=true]:bg-row-selected";
// 오른 나라 주황·내린 나라 회청(설계 5-4). 주황 채움(signal)은 막대만, 글자는 대비를 맞춘 토큰
const TONE = {
  up: { bar: "bg-signal", text: "text-mover-up" },
  down: { bar: "bg-mover-down", text: "text-mover-down" },
};

/** 7일 전 대비 종합 점수가 많이 오른·내린 나라 (기존 /api/countries 응답만 사용) */
export function WeeklyMovers({ countries, selected, onSelect }: {
  countries: Country[];
  selected: string | null; // 선택된 국가 code
  onSelect: (c: Country) => void;
}) {
  const { up, down } = weeklyMovers(countries);
  if (up.length === 0 && down.length === 0) return null;
  // 막대 100% = 열 줄 가운데 가장 큰 |변화량|
  const max = Math.max(...[...up, ...down].map((m) => Math.abs(m.delta)));

  return (
    <div className="p-5">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-1.5">
        <h3 className="text-sm font-semibold text-fg-strong">이번 주 변화</h3>
        <small className="text-xs text-fg-muted">7일 전과 비교한 종합 점수</small>
      </div>
      {/* 휴대폰 경계(shared/config/layout.ts PHONE_MAX_PX) 이상에서 오른 나라 | 내린 나라 두 열 */}
      <div className="grid gap-x-5 gap-y-4 min-[860px]:grid-cols-2">
        {up.length > 0 && <MoverList title="오른 나라" items={up} max={max} tone={TONE.up} selected={selected} onSelect={onSelect} />}
        {down.length > 0 && <MoverList title="내린 나라" items={down} max={max} tone={TONE.down} selected={selected} onSelect={onSelect} />}
      </div>
    </div>
  );
}

function MoverList({ title, items, max, tone, selected, onSelect }: {
  title: string;
  items: Mover<Country>[];
  max: number;
  tone: (typeof TONE)["up"];
  selected: string | null;
  onSelect: (c: Country) => void;
}) {
  return (
    <div>
      <h4 className="mb-1 text-xs font-semibold text-fg-muted">{title}</h4>
      <ul className="divide-y divide-line-soft">
        {items.map(({ country: c, delta }) => (
          <li key={c.code}>
            <button onClick={() => onSelect(c)} aria-current={c.code === selected ? "true" : undefined} className={ROW}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-fg">{countryName(c.iso2, c.code)}</span>
                {/* 막대는 왼쪽에서 자란다(설계 5-7). 첫 화면·모드 전환 때만: 홈이 모드마다 이 위젯을 새로 그린다 */}
                <span className={`mt-1 block h-1 origin-left animate-grow ${tone.bar}`} style={{ width: `${(Math.abs(delta) / max) * 100}%` }} />
              </span>
              <span className={`shrink-0 font-semibold tabular-nums ${tone.text}`}>{formatDelta(delta)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** +12.3 / −8.0 (빼기 기호는 U+2212) */
function formatDelta(v: number): string {
  return `${v > 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}`;
}
