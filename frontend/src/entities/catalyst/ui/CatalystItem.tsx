import { countryName } from "@/shared/lib";
import { articleLink } from "../model/article-link";
import type { CatalystEvent, CatalystType } from "../model/types";

// GDELT 가 행위자의 나라를 특정하지 못한 사건(무장단체·시위대·기사에 상대가 없음 등). 흐린 글씨로 보인다
const UNKNOWN_ACTOR = "특정 안 됨";
/** 한국어 이름 → ISO2 의 Intl 이름 → 없으면 null */
const actor = (name: string | null, iso2: string | null) => name ?? (countryName(iso2) || null);
const Unknown = () => <span className="font-normal text-fg-muted">{UNKNOWN_ACTOR}</span>;
const count = (n: number) => n.toLocaleString("ko-KR");

// 종류 표식(사각형) 색과 고정 풀이(설계 5-5)
const TYPE_INFO: Record<CatalystType, { mark: string; meaning: string }> = {
  최후통첩: { mark: "bg-catalyst-ultimatum-badge", meaning: "요구를 들어주지 않으면 강제 조치를 하겠다고 경고" },
  "군사력 위협": { mark: "bg-catalyst-threat-badge", meaning: "군사 행동을 하겠다고 위협" },
  "무력 시위": { mark: "bg-catalyst-show-of-force-badge", meaning: "병력·무기를 움직여 힘을 과시" },
};

/** withLink: 대표 기사 링크를 보일지(요약 패널 3줄은 끈다) */
export function CatalystItem({ event, withLink = true }: { event: CatalystEvent; withLink?: boolean }) {
  // 같은 나라끼리 = 정부와 국내 세력(반군·야당 등) 사이의 국내 사건
  const domestic = event.src !== "" && event.src === event.dst;
  const src = actor(event.src_name, event.src_iso2);
  const dst = actor(event.dst_name, event.dst_iso2);
  const type = TYPE_INFO[event.type];
  // 대표 기사 = 이 묶음에서 가장 많이 보도된 사건의 기사. 주소를 모으기 전 기록·http(s) 아닌 주소는 링크 없음
  const link = withLink ? articleLink(event.url) : null;
  return (
    <li className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-3 py-2.5">
      <time dateTime={event.date} className="pt-0.5 text-xs tabular-nums text-fg-muted">
        {event.date.slice(5).replace("-", ".")}
      </time>
      <div className="min-w-0">
        <p className="font-semibold text-fg">
          {domestic ? (
            <>
              {src ?? <Unknown />} <span className="font-normal text-fg-muted">안에서(정부와 국내 세력 사이)</span>
            </>
          ) : (
            <>
              {src ?? <Unknown />} → {dst ?? <Unknown />}
            </>
          )}
        </p>
        <p className="text-sm text-fg">
          <span aria-hidden="true" className={`mr-1.5 inline-block size-2.5 ${type.mark}`} />
          <b className="font-semibold">{event.type}</b>: {type.meaning}
        </p>
        <p className="text-xs text-fg-muted">
          보도 언급 {count(event.mentions)}회 · 사건 {count(event.events)}건
        </p>
        {link && (
          <a
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`대표 기사 열기: ${link.host} (새 창)`}
            // 누를 자리 24px 이상(min-h-6, 폭은 열 전체)
            className="group mt-1 flex min-h-6 flex-col justify-center py-0.5 text-xs text-fg-muted"
          >
            <span className="truncate text-fg underline decoration-link-line underline-offset-2 group-hover:decoration-current">
              {link.title ?? link.host}
            </span>
            {link.title && <span className="truncate">{link.host}</span>}
          </a>
        )}
      </div>
    </li>
  );
}
