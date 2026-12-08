import Link from "next/link";
import { CountryLive, MOFA_PARTIAL, Opponents, StatusBadge, type Advisory, type Country } from "@/entities/country";
import { GradeBadge } from "@/entities/pair";
import { ThemeSwitch } from "@/features/switch-theme";
import { countryName, formatScore, GRADE_STYLE, newsKeywords } from "@/shared/lib";
import { EMBASSY_SOURCE, telHref } from "@/widgets/embassy-contacts";
import { NewsFeed } from "@/widgets/news-feed";
import { RiskHistory } from "@/widgets/risk-history";
import { SiteFooter } from "@/widgets/site-footer";
import { getEmbassies } from "../api/get-embassies";
import { embassiesOf, sortedAdvisory, weekChange } from "../model/country-page";

const SECTION_TITLE = "mb-3 text-sm font-semibold tracking-wide text-fg-soft";
const LINK = "underline decoration-link-line hover:text-fg";
const CARD = "rounded-2xl border border-line bg-surface";
const BACK_HREF = "/"; // 전체 지도(홈)
// 홈 패널 격자와 같은 열 폭(오른쪽 뉴스 lg 360px, xl 400px, plan.md 7-4). 옆 패널이 하나뿐이라 각자 내용 높이(lg:items-start)
const PANEL_GRID = "lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start xl:grid-cols-[minmax(0,1fr)_400px]";
// 점수 출처(GDELT 뉴스 이벤트·UCDP 교전 기록). 이름·주소는 푸터 DATA_SOURCES 와 같은 곳
const SCORE_SOURCES = [
  { name: "GDELT", url: "https://www.gdeltproject.org/" },
  { name: "UCDP", url: "https://ucdp.uu.se/" },
];

function Tel({ text }: { text: string | null }) {
  const href = text && telHref(text);
  return href ? <a href={href} className={LINK}>{text}</a> : <>{text ?? "–"}</>;
}

/** 1주 전 대비: +3 / −3 / 0 (점수와 같이 정수로 반올림) */
function signed(v: number) {
  const n = Math.round(v);
  return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0";
}

/** 여행경보 기관 하나: 기관(링크) N/M단계 (단계 이름, 발표일). 홈 요약의 표기와 같다 */
function AdvisoryItem({ advisory: a }: { advisory: Advisory }) {
  return (
    <>
      {a.url ? <a href={a.url} target="_blank" rel="noreferrer" className={LINK}>{a.name}</a> : a.name}{" "}
      <b className={a.level >= a.max_level ? "text-danger" : "text-fg"}>{a.level}/{a.max_level}단계</b>
      {" "}({a.label}{a.source === "kr_mofa" && a.summary?.startsWith(MOFA_PARTIAL) && ` · ${MOFA_PARTIAL}`}
      {/* 외교부는 발표일이 오지 않아 빈 날짜를 표시하지 않음 */}
      {a.date ? `, ${a.date}` : a.source === "kr_mofa" ? "" : ", 날짜 없음"})
    </>
  );
}

/** 나라 상세(/countries/[code], #83): 머리말(← 전체 지도·h1·상태 또는 등급 배지·기준일·종합 7일·1주 전 대비)
 *  → 요약(상태 근거·교전 상대·점수 설명) → 여행경보(있을 때만) → 추이·뉴스 → 재외공관(대한민국 제외) → 출처 줄 → 푸터.
 *  추이·뉴스·실시간 밖은 서버에서 그린다(6시간마다 다시 생성, plan.md Q9). 재생성마다 같은 내용이면 ISR 쓰기가 없도록 현재 시각에 따라 바뀌는 값은 넣지 않는다.
 *  추이·뉴스·실시간 24시간은 브라우저 영역(#84, 기존 클라이언트 위젯): 자주 바뀌거나 커서 서버 HTML 에 넣지 않는다.
 *  브라우저 API 요청은 추이 1건·뉴스 2건(24시간·7일)·나라 목록(실시간) 1건 = 4건 */
export async function CountryPage({ country: c }: { country: Country }) {
  const name = countryName(c.iso2, c.code);
  const basePath = `/api/countries/${c.code}`; // 홈 요약과 같은 경로·뉴스 검색어
  const score = c.latest.blended ?? c.latest.weekly;
  const change = weekChange(c);
  const advisory = sortedAdvisory(c.advisory ?? []);
  const embassy = embassiesOf(await getEmbassies(), c);
  const cc = embassy?.call_center;
  return (
    <main className="mx-auto w-full max-w-page px-4 py-6 md:px-6 md:py-8 lg:px-8">
      <header className="mb-8">
        <Link href={BACK_HREF} className="text-sm text-fg-muted hover:text-fg">
          <span aria-hidden="true">←</span> 전체 지도
        </Link>
        {/* 테마 전환(#91): 뒤로 링크 줄 오른쪽 */}
        <ThemeSwitch className="float-right ml-3" />
        {/* plan.md 7-4: md 미만은 이름 블록 아래 점수 줄, md 이상은 이름 왼쪽·점수 오른쪽(홈 요약과 같음) */}
        <div className="mt-3 flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-6">
          <div className="min-w-0">
            {/* 배지는 h1 접근 이름에 넣지 않으려고 h1 밖 같은 줄에 둔다 */}
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-fg-strong md:text-2xl">{name} 전쟁 가능성 지수</h1>
              {c.status ? <StatusBadge status={c.status} /> : <GradeBadge grade={c.latest.grade} />}
            </div>
            <p className="mt-1 text-xs text-fg-muted">기준일 {c.latest.date}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="text-xs text-fg-muted">종합 7일</span>
            <span className={`text-4xl font-semibold tabular-nums ${c.latest.grade ? GRADE_STYLE[c.latest.grade].text : "text-fg-soft"}`}>
              {formatScore(score)}
            </span>
            <CountryLive code={c.code} />
            {change !== null && (
              <span className="text-xs text-fg-muted">
                1주 전 대비 <b className="font-semibold tabular-nums text-fg">{signed(change)}</b>
              </span>
            )}
          </div>
        </div>
        <div className="mt-3 space-y-1 text-xs text-fg-muted">
          {c.status_reason && <p>{c.status_reason}</p>}
          <Opponents country={c} className="block" />
          <p>100점 = 평시 대비 +2σ. 높은 점수는 위험이 크다는 뜻이며 개전 예측이 아닙니다.</p>
        </div>
      </header>

      {advisory.length > 0 && (
        <section id="advisory" aria-labelledby="advisory-title">
          <h2 id="advisory-title" className={SECTION_TITLE}>정부 여행경보(점수 미반영)</h2>
          {/* plan.md 7-4: md 미만은 기관마다 한 줄, md 이상은 한 문단으로 이어 쓴다 */}
          <ul className={`${CARD} px-4 py-3 text-sm text-fg-soft md:flex md:flex-wrap md:gap-x-4 md:gap-y-1`}>
            {advisory.map((a) => <li key={a.source}><AdvisoryItem advisory={a} /></li>)}
          </ul>
        </section>
      )}

      {/* 뉴스는 0건이거나 오류면 NewsFeed 가 스스로 숨는다 */}
      <div className={`mt-8 grid gap-6 ${PANEL_GRID}`}>
        <RiskHistory basePath={basePath} />
        <NewsFeed newsPath={`${basePath}/news?name=${encodeURIComponent(name)}`} keywords={newsKeywords(c.iso2)} className="lg:row-span-2" />
      </div>

      {embassy && cc && (
        <section id="embassies" aria-labelledby="embassies-title" className="mt-8">
          <h2 id="embassies-title" className={SECTION_TITLE}>현지 긴급 연락처</h2>
          <div className={`${CARD} px-4 py-3 text-sm text-fg-soft`}>
            <p>
              <span className="font-semibold text-fg-strong">영사콜센터</span> 국내 <a href={`tel:${cc.tel}`} className={LINK}>{cc.tel}</a>
              {" "}· 해외 <Tel text={cc.tel_overseas} />
              {" "}(<a href={cc.source} target="_blank" rel="noreferrer" className={LINK}>외교부 영사콜센터</a>)
            </p>
            {embassy.embassies.length > 0 && (
              // 홈 EmbassyContacts 와 같은 배치: md 이상 2열
              <ul className="mt-3 grid gap-x-6 gap-y-3 border-t border-line pt-3 md:grid-cols-2">
                {embassy.embassies.map((e, i) => (
                  <li key={`${e.name}-${i}`} className="break-words">
                    <span className="text-fg">{e.name}</span>
                    {e.kind && <> · {e.kind}</>}
                    {e.address && <span className="block">{e.address}</span>}
                    <span className="block">대표 <Tel text={e.tel} /> · 긴급 <Tel text={e.emergency_tel} /></span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      <p className="mt-8 text-xs leading-relaxed text-fg-muted">
        출처: 점수·상태{" "}
        {SCORE_SOURCES.map((s, i) => (
          <span key={s.name}>
            {i > 0 && "·"}
            <a href={s.url} target="_blank" rel="noreferrer" className={LINK}>{s.name}</a>
          </span>
        ))}
        {advisory.length > 0 && <> · 여행경보 {advisory.map((a) => a.name).join("·")}</>}
        {embassy && embassy.embassies.length > 0 && (
          <>
            {" "}· <a href={EMBASSY_SOURCE.url} target="_blank" rel="noreferrer" className={LINK}>{EMBASSY_SOURCE.name}</a>
            {" "}(수집일 {embassy.as_of ?? "–"})
          </>
        )}
      </p>

      <SiteFooter />
    </main>
  );
}
