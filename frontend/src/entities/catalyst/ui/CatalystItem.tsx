import { countryName } from "@/shared/lib";
import { articleHost } from "../model/article-link";
import type { CatalystEvent, CatalystType } from "../model/types";

// GDELT 가 행위자의 나라를 특정하지 못한 사건(무장단체·시위대·익명 소식통 등)
const UNKNOWN_ACTOR = "국적 미상";
const actor = (name: string | null, iso2: string | null, code: string) =>
  name ?? countryName(iso2, code || UNKNOWN_ACTOR);

const TYPE_STYLE: Record<CatalystType, string> = {
  최후통첩: "bg-catalyst-ultimatum-badge/15 text-catalyst-ultimatum-fg",
  "군사력 위협": "bg-catalyst-threat-badge/15 text-catalyst-threat-fg",
  "무력 시위": "bg-catalyst-show-of-force-badge/15 text-catalyst-show-of-force-fg",
};

export function CatalystItem({ event }: { event: CatalystEvent }) {
  // 같은 나라끼리 = 정부와 국내 세력(반군·야당 등) 사이의 국내 사건
  const domestic = event.src !== "" && event.src === event.dst;
  const host = articleHost(event.url);
  return (
    <li className="flex items-center gap-3 py-2 text-sm">
      <span className="w-12 shrink-0 font-mono text-xs text-fg-muted">{event.date.slice(5)}</span>
      <span className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium ${TYPE_STYLE[event.type]}`}>{event.type}</span>
      <span className="truncate text-fg">
        {domestic ? (
          <>
            {actor(event.src_name, event.src_iso2, event.src)}{" "}
            <span className="rounded bg-chip px-1 text-[10px] text-fg-muted">국내</span>
          </>
        ) : (
          <>
            {actor(event.src_name, event.src_iso2, event.src)} <span className="text-fg-muted">→</span>{" "}
            {actor(event.dst_name, event.dst_iso2, event.dst)}
          </>
        )}
      </span>
      <span className="ml-auto shrink-0 text-xs text-fg-muted">보도 {event.mentions}건</span>
      {/* 대표 기사 = 이 묶음에서 가장 많이 보도된 사건의 기사. 주소를 모으기 전 기록은 링크 없음 */}
      {host && (
        <a
          href={event.url!}
          target="_blank"
          rel="noopener noreferrer"
          title={host}
          aria-label={`대표 기사 열기: ${host} (새 창)`}
          // 누를 자리 24px 이상(줄 높이는 그대로)
          className="-my-1 shrink-0 px-1 py-1 text-xs text-fg-soft underline decoration-link-line hover:text-fg"
        >
          기사
        </a>
      )}
    </li>
  );
}
