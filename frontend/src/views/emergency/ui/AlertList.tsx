import Link from "next/link";
import { CIVIL_ALERTS, SirenWave } from "@/entities/guide";
import { ALERT_BAND } from "./alert-color";

const DETAIL_BASE = "/emergency"; // 경보 상세(1-5) 주소는 /emergency/{경보 id}

/** "경보가 울리면" 목록(#173): CIVIL_ALERTS 순서 5줄. 줄 전체가 /emergency/<id> 링크이고 색 띠·경보 이름과 발령 상황·
 *  알리는 방법(사이렌 모양은 공습·핵만)·가장 먼저 할 일(keyActions[0])·› 가 한 줄(860px 미만은 이름 아래로 쌓음) */
export function AlertList() {
  return (
    <ol className="overflow-hidden rounded-2xl border border-line bg-surface">
      {CIVIL_ALERTS.map((a) => (
        <li key={a.id} className="border-t border-line first:border-t-0">
          <Link
            href={`${DETAIL_BASE}/${a.id}`}
            className="flex items-stretch gap-4 pr-4 transition hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-fg-soft"
          >
            {/* 색 띠는 장식이라 숨긴다(경보 이름이 글자로 있음) */}
            <span aria-hidden="true" className={`w-1.5 shrink-0 ${ALERT_BAND[a.id]}`} />
            <span className="grid min-w-0 flex-1 gap-1.5 py-3.5 min-[860px]:grid-cols-[minmax(0,15rem)_minmax(0,12rem)_minmax(0,1fr)] min-[860px]:items-center min-[860px]:gap-5">
              <span>
                <span className="block font-semibold text-fg-strong">{a.name}</span>
                <span className="block text-xs leading-snug text-fg-soft">{a.when}</span>
              </span>
              <span className="text-xs leading-snug text-fg-soft">
                {a.siren && <SirenWave className="mb-0.5 block h-5 w-36" />}
                {a.siren ? "사이렌 1분, 5초 오르고 3초 내림" : "음성방송·경보문자·TV 자막"}
              </span>
              <span className="text-sm font-semibold text-fg">
                <span className="block text-xs font-normal text-fg-soft">가장 먼저</span>
                {a.keyActions[0].text}
              </span>
            </span>
            <span aria-hidden="true" className="self-center text-lg text-fg-soft">›</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
