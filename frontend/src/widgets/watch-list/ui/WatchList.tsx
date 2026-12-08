"use client";

import { useMemo } from "react";
import { WATCH_CRITERIA, WATCH_REASONS, watchList, type Country } from "@/entities/country";
import { GradeBadge, type Pair } from "@/entities/pair";
import { countryName, formatScore } from "@/shared/lib";

const WATCH_N = 8; // 지도 아래 묶음에 보이는 줄 수(시안 WATCH_N)
// 고른 줄: 왼쪽 남색 선 + 옅은 배경(설계 5-4). 선 자리는 모든 줄에 비워 둬 고를 때 글자가 밀리지 않게 함
const ROW = "flex w-full items-baseline gap-3 border-l-2 border-transparent px-2 py-1.5 text-left text-sm transition hover:bg-row-hover aria-[current=true]:border-accent aria-[current=true]:bg-row-selected";

// 지도 색·정렬과 같은 종합 점수
const score = (c: Country) => c.latest.blended ?? c.latest.weekly;

/** 지도 아래 묶음 왼쪽: 교전·여행경보·점수 기준으로 고른 나라 상위 8개 */
export function WatchList({ countries, selected, onSelect }: {
  countries: Country[];
  selected: string | null; // 선택된 국가 code
  onSelect: (c: Country) => void;
}) {
  const watch = useMemo(() => watchList(countries, score).slice(0, WATCH_N), [countries]);

  return (
    <div className="p-5">
      {/* 설명은 제목 밖에 둬 h3 접근 이름이 "주목 국가" 그대로 */}
      <div className="mb-2 flex flex-wrap items-baseline gap-x-1.5">
        <h3 className="text-sm font-semibold text-fg-strong">주목 국가</h3>
        <small className="text-xs text-fg-muted">교전·여행경보·점수 기준으로 고름</small>
      </div>
      <ul className="divide-y divide-line-soft">
        {watch.map(({ country: c, reasons }) => (
          <li key={c.code}>
            <button onClick={() => onSelect(c)} aria-current={c.code === selected ? "true" : undefined} className={ROW}>
              <span className="min-w-0 flex-1">
                <span className="text-fg">{countryName(c.iso2, c.code)}</span>{" "}
                <span className="text-xs text-fg-muted">{reasons.join(" · ")}</span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums text-fg-soft">{formatScore(score(c))}</span>
            </button>
          </li>
        ))}
        {watch.length === 0 && <li className="py-1.5 text-sm text-fg-muted">없음</li>}
      </ul>
      {/* 시안에는 없지만 기준 설명을 잃지 않게 목록 아래에 남긴다(명세 "나누며 정한 것") */}
      <details className="mt-2 text-[11px] text-fg-muted">
        <summary className="cursor-pointer select-none">주목 국가 기준</summary>
        <ul className="mt-1 space-y-1">
          {WATCH_REASONS.map((r) => <li key={r}><b className="text-fg-soft">{r}</b> · {WATCH_CRITERIA[r]}</li>)}
        </ul>
      </details>
    </div>
  );
}

/** 분쟁 쌍 모드(설계 5-4)의 지도 아래 묶음 왼쪽: 분쟁 쌍 전부(API 순서), 줄마다 이름·등급·점수 */
export function PairList({ pairs, selected, onSelect }: {
  pairs: Pair[];
  selected: string | null; // 선택된 쌍 id
  onSelect: (p: Pair) => void;
}) {
  return (
    <div className="p-5">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-1.5">
        <h3 className="text-sm font-semibold text-fg-strong">분쟁 쌍</h3>
        <small className="text-xs text-fg-muted">두 나라 사이 갈등 뉴스 점수</small>
      </div>
      <ul className="divide-y divide-line-soft">
        {pairs.map((p) => (
          <li key={p.id}>
            <button onClick={() => onSelect(p)} aria-current={p.id === selected ? "true" : undefined} className={ROW}>
              <span className="min-w-0 flex-1 text-fg">{p.name}</span>
              <GradeBadge grade={p.latest?.grade ?? null} />
              <span className="shrink-0 font-semibold tabular-nums text-fg-soft">{formatScore(p.latest?.blended ?? p.latest?.weekly)}</span>
            </button>
          </li>
        ))}
        {pairs.length === 0 && <li className="py-1.5 text-sm text-fg-muted">없음</li>}
      </ul>
    </div>
  );
}
