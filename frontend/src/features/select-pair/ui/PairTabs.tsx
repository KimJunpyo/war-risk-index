"use client";

import { GradeBadge, type Pair } from "@/entities/pair";
import { formatScore, GRADE_STYLE } from "@/shared/lib";
import { AnimatedNumber } from "@/shared/ui";

export function PairTabs({ pairs, selected, onSelect }: {
  pairs: Pair[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div role="tablist" aria-label="국가 쌍 선택" className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
      {pairs.map((p) => {
        const active = p.id === selected;
        const grade = p.latest?.grade ?? null;
        return (
          <button
            key={p.id}
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(p.id)}
            className={`rounded-xl border p-4 text-left transition ${
              active ? "border-line-selected bg-card-selected" : "border-line bg-surface-inner hover:bg-card-hover"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="min-w-0 font-medium leading-snug text-fg-bright">{p.name}</span>
              <GradeBadge grade={grade} />
            </div>
            {/* 좁은 폭(md 미만)에서는 보조 문구를 큰 점수 아래 줄로 */}
            <div className="mt-2 flex flex-col md:flex-row md:items-baseline md:gap-2">
              <AnimatedNumber
                value={p.latest?.blended ?? p.latest?.weekly}
                className={`text-3xl font-semibold tabular-nums ${grade ? GRADE_STYLE[grade].text : "text-fg-muted"}`}
              />
              <span className="text-xs text-fg-muted">
                {p.live ? <>실시간 24시간 {formatScore(p.live.score)}</> : <>24시간 {formatScore(p.latest?.daily)}</>}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
