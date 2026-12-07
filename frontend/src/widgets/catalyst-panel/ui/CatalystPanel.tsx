"use client";

import { CatalystItem, useCatalysts, type CatalystEvent, type CatalystType } from "@/entities/catalyst";
import { Panel, StatusText } from "@/shared/ui";

const LIST_DAYS = 14;
const LIST_LIMIT = 10;

// 14일 요약 막대 칸 순서와 색(#144 종류 색 토큰). 칸 글자(text-surface)가 두 테마 모두 4.5:1 이상인 바탕을 고른다:
// 군사력 위협은 signal(주황)에 흰 글씨가 4.5:1 미만이라 라이트는 진한 주황, 다크는 밝은 주황인 threat-fg 를 쓴다
const SUMMARY: { type: CatalystType; bg: string }[] = [
  { type: "최후통첩", bg: "bg-catalyst-ultimatum-badge" },
  { type: "군사력 위협", bg: "bg-catalyst-threat-fg" },
  { type: "무력 시위", bg: "bg-catalyst-show-of-force-badge" },
];

/** 최근 14일 종류별 사건 줄 수의 비율 막대. 0건 종류는 칸이 없다(건수 = events 합이 아니라 줄 수) */
function SummaryBar({ events }: { events: CatalystEvent[] }) {
  const cells = SUMMARY.map((s) => ({ ...s, n: events.filter((e) => e.type === s.type).length })).filter((c) => c.n > 0);
  const label = `최근 ${LIST_DAYS}일 종류별 사건 수: ${cells.map((c) => `${c.type} ${c.n}`).join(", ")}`;
  return (
    <div role="img" aria-label={label} className="mb-2 flex h-7 border border-fg">
      {cells.map((c) => (
        // 칸 너비 = 건수 비율. 안쪽 여백은 글자에 둬서 비율이 어긋나지 않게 한다
        <span key={c.type} style={{ flexGrow: c.n }} className={`flex min-w-0 basis-0 items-center overflow-hidden ${c.bg}`}>
          <span className="whitespace-nowrap px-2 text-xs text-surface">
            {c.type} {c.n}
          </span>
        </span>
      ))}
    </div>
  );
}

/** basePath: 국가 쌍(/api/pairs/{id}) 또는 국가(/api/countries/{code}) */
export function CatalystPanel({ basePath }: { basePath: string }) {
  const { data, loading, error } = useCatalysts(basePath, 90);
  const lastDate = data?.daily.at(-1)?.date;
  const since = lastDate ? new Date(Date.parse(lastDate) - (LIST_DAYS - 1) * 86_400_000).toISOString().slice(0, 10) : "";
  // 최근 14일, 최신 날짜 순 (같은 날은 언급 많은 순)
  const recent = (data?.events ?? [])
    .filter((e) => e.date >= since)
    .sort((a, b) => b.date.localeCompare(a.date) || b.mentions - a.mentions);
  const top = recent.slice(0, LIST_LIMIT);

  return (
    <Panel title="위협·경고 사건" action={<span className="text-xs text-fg-muted">최근 {LIST_DAYS}일</span>}>
      <p className="mb-3 text-xs text-fg-muted">
        뉴스에 보도된 사건을 &quot;누가 누구에게, 무엇을&quot;으로 적었습니다. 보도가 많다고 전쟁이 난다는 뜻은 아닙니다.
      </p>
      <StatusText loading={loading} error={error} />
      {data && (
        <>
          {top.length === 0 ? (
            <p className="text-sm text-fg-muted">최근 {LIST_DAYS}일 동안 보도된 사건이 없습니다.</p>
          ) : (
            <>
              <SummaryBar events={recent} />
              <ul className="divide-y divide-line-soft">
                {top.map((e) => <CatalystItem key={`${e.date}-${e.src}-${e.dst}-${e.type}`} event={e} />)}
              </ul>
            </>
          )}
          <div className="mt-2 space-y-1 text-[11px] leading-relaxed text-fg-muted">
            <p>A → B = A가 B를 향해 한 행동</p>
            <p>
              <b className="text-fg-soft">특정 안 됨</b>: 기사에서 나라를 알아낼 수 없는 경우입니다(무장단체·시위대이거나
              기사에 상대가 없음).
            </p>
            <p>밑줄 친 글은 그 사건을 가장 많이 다룬 기사입니다.</p>
            <p>제목은 기사 주소에서 뽑은 것이라 원문 제목과 다를 수 있습니다.</p>
          </div>
        </>
      )}
    </Panel>
  );
}
