"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { MOFA_PARTIAL, Opponents, StatusBadge, useCountries, type Advisory, type Country } from "@/entities/country";
import { ActionGuide, FAQ } from "@/entities/guide";
import { LiveBadge } from "@/entities/live";
import { GradeBadge, usePairs, type Pair } from "@/entities/pair";
import { useBlendWeights } from "@/entities/risk-index";
import { PairTabs } from "@/features/select-pair";
import { ThemeSwitch } from "@/features/switch-theme";
import { countryName, formatScore, GRADE_STYLE, newsKeywords, type Grade, type LiveScore } from "@/shared/lib";
import { AnimatedNumber, StatusText } from "@/shared/ui";
import { CatalystPanel } from "@/widgets/catalyst-panel";
import { EmbassyContacts } from "@/widgets/embassy-contacts";
import { GuideModal } from "@/widgets/guide-modal";
import { NearbyShelters } from "@/widgets/nearby-shelters";
import { NewsFeed } from "@/widgets/news-feed";
import { PastCases } from "@/widgets/past-cases";
import { RiskHistory } from "@/widgets/risk-history";
import { SiteFooter } from "@/widgets/site-footer";
import { WatchList } from "@/widgets/watch-list";
import { WeeklyMovers } from "@/widgets/weekly-movers";
import { WorldMap, type WorldMapHandle } from "@/widgets/world-map";

// 첫 접속 시 기본으로 보여줄 나라 (GDELT/CAMEO 코드)
const DEFAULT_COUNTRY = "KOR";
const PANEL_GRID = "lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]"; // 오른쪽(뉴스) 열 폭 lg 360px, xl 400px

// 국가는 code 로 들고 있다가 매번 최신 목록에서 찾음 (5분마다 실시간 점수 갱신)
type Target = { kind: "pair"; id: string } | { kind: "country"; code: string };

interface Summary {
  title: string;
  basePath: string;
  newsPath: string;
  newsKeywords: string[]; // 뉴스 제목 필터 키워드
  blended: number | null | undefined; // 종합
  daily7: number | null | undefined; // 일별 뉴스 집계(GDELT 1.0) 7일
  min15: number | null | undefined; // 15분 뉴스 집계(GDELT 2.0) 7일
  reason: string | null; // 상태 근거
  grade: Grade | null | undefined;
  live: LiveScore | null | undefined;
  status: Country["status"];
  date: string | undefined;
  advisory: Advisory[]; // 정부 여행경보 (국가만, 외교부 맨 앞)
  country: Country | null;
}

export function HomePage() {
  const pairs = usePairs();
  const countries = useCountries();
  const [picked, setPicked] = useState<Target | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const target = picked ?? defaultTarget(countries.data, pairs.data);
  const summary = target && summarize(target, pairs.data ?? [], countries.data ?? []);
  const weights = useBlendWeights().data;
  // 한국 또는 한국이 낀 국가 쌍 (국내 대피소 표시 조건)
  const korea = target?.kind === "country" ? target.code === DEFAULT_COUNTRY : !!target?.id.split("-").includes(DEFAULT_COUNTRY);
  // 재외공관은 해외 나라만 (한국·국가 쌍에서는 없음)
  const embassyCode = summary?.country && summary.country.code !== DEFAULT_COUNTRY ? summary.country.code : null;

  const mapRef = useRef<WorldMapHandle>(null);
  const selectedCode = target?.kind === "country" ? target.code : null;
  const pickCountry = (c: Country) => setPicked({ kind: "country", code: c.code });
  // 목록(주목 국가·이번 주 변화)에서 고르면 지도가 날아감, 지도에서 누르면 고르기만
  const pickFromList = (c: Country) => {
    pickCountry(c);
    mapRef.current?.flyTo(c);
  };

  return (
    <main className="mx-auto w-full max-w-page px-4 py-6 md:px-6 md:py-8 lg:px-8">
      {/* 머리말(#146, 시안 header.top): lg 미만은 제목·설명 아래 버튼 줄, lg 이상은 버튼 줄을 오른쪽 아래에 맞춤. 아래 2px 글자색 선 */}
      <header className="mb-6 flex animate-fade-up flex-col gap-3 border-b-2 border-fg pb-3.5 lg:flex-row lg:items-end lg:gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 md:gap-3">
            <h1 className="shrink-0 text-2xl font-bold tracking-tight text-fg-strong md:text-3xl">전쟁 가능성 지수</h1>
            <LiveBadge />
          </div>
          {/* 시안은 좁은 폭에서 숨기지만 "전쟁 예측이 아님"을 남기려고 모든 폭에서 보인다(설계 3절 반목표) */}
          <p className="mt-1 max-w-prose text-sm text-fg-muted">
            나라마다 갈등 뉴스가 평소보다 얼마나 늘었는지 점수로 보여 줍니다. 50점이 평소, 100점은 평소보다 크게 많은 상태이며
            전쟁 예측은 아닙니다.
          </p>
        </div>
        {/* 버튼은 모든 폭에서 높이 40px(손가락 크기). 테마 전환(#91)은 버튼 옆, 좁은 폭에서 자리가 모자라면 다음 줄로 */}
        <div className="flex shrink-0 flex-wrap items-center gap-2 lg:ml-auto">
          <Link
            href="/emergency"
            className="inline-flex h-10 items-center border border-signal-strong bg-signal-strong px-3.5 text-sm font-semibold text-on-signal transition hover:opacity-90"
          >
            비상 대비
          </Link>
          <button
            onClick={() => setGuideOpen(true)}
            className="inline-flex h-10 items-center border border-fg bg-surface px-3.5 text-sm font-semibold text-fg transition hover:bg-surface-hover"
          >
            점수 읽는 법
          </button>
          <ThemeSwitch />
        </div>
      </header>
      <GuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />

      <StatusText loading={countries.loading} error={countries.error} />
      {countries.data && countries.data.length > 0 && (
        <>
          <WorldMap
            ref={mapRef}
            countries={countries.data}
            selected={selectedCode}
            onSelect={pickCountry}
          />
          {/* 지도 아래 묶음(설계 5-1의 4번): 휴대폰 경계(PHONE_MAX_PX) 이상 두 칸, 미만 한 칸. 목록에서 고르면 지도가 그 나라로 날아감 */}
          <section
            aria-label="주목 국가와 이번 주 변화"
            className="mt-4 grid animate-fade-up divide-y divide-line rounded-2xl border border-line bg-surface min-[860px]:grid-cols-2 min-[860px]:divide-x min-[860px]:divide-y-0"
          >
            <WatchList countries={countries.data} selected={selectedCode} onSelect={pickFromList} />
            <WeeklyMovers countries={countries.data} selected={selectedCode} onSelect={pickFromList} />
          </section>
        </>
      )}

      <h2 className="mb-3 mt-8 text-sm font-semibold tracking-wide text-fg-soft">주요 분쟁 쌍</h2>
      <StatusText loading={pairs.loading} error={pairs.error} />
      {pairs.data && (
        <PairTabs
          pairs={pairs.data}
          selected={target?.kind === "pair" ? target.id : null}
          onSelect={(id) => setPicked({ kind: "pair", id })}
        />
      )}

      {summary && (
        // key: 대상이 바뀌면 패널 애니메이션을 다시 재생
        <section key={summary.basePath} className="mt-8">
          <div className="mb-4 space-y-2 animate-fade-up">
            {/* 제목·점수: md 미만은 이름 블록 아래 점수 줄, md 이상은 이름 블록 왼쪽·점수 오른쪽 같은 줄 */}
            <div className="flex flex-col gap-2 md:flex-row md:items-start md:gap-6">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {/* 제목 줄은 그대로 두고 링크로 감싼다(나라 상세가 있는 나라만) */}
                  <DetailLink country={summary.country}>
                  <h2 className="text-xl font-semibold text-fg-strong">{summary.title}</h2>
                  </DetailLink>
                  {summary.status ? <StatusBadge status={summary.status} /> : <GradeBadge grade={summary.grade ?? null} />}
                </div>
                <p className="text-xs text-fg-muted">
                  기준일 {summary.date ?? "–"}{summary.reason && <> · {summary.reason}</>}
                </p>
                {summary.country && <Opponents country={summary.country} className="text-xs text-fg-muted" />}
              </div>
              <div className="flex shrink-0 flex-wrap items-baseline gap-x-6 gap-y-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-xs text-fg-muted">종합 7일</span>
                  <AnimatedNumber
                    value={summary.blended ?? summary.daily7}
                    className={`text-4xl font-semibold tabular-nums ${summary.grade ? GRADE_STYLE[summary.grade].text : "text-fg-soft"}`}
                  />
                </div>
                {summary.live && (
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs text-fg-muted">실시간 24시간</span>
                    <AnimatedNumber value={summary.live.score} className="text-2xl font-semibold tabular-nums text-fg" />
                  </div>
                )}
              </div>
            </div>
            <p className="text-[11px] text-fg-muted">
              종합 점수 구성: 일별 뉴스 집계 {formatScore(summary.daily7)} · 15분 뉴스 집계 {formatScore(summary.min15)}
              {weights && (
                <> (결합 비율 {Math.round(weights.w1 * 100)} : {Math.round(weights.w2 * 100)}
                  {weights.estimated
                    ? ` · 두 집계의 흔들림 크기로 추정, ${weights.entities}개국·상관 ${weights.median_corr})`
                    : " · 임시값)"}</>
              )}
            </p>
            {summary.advisory.length > 0 && (
              <div className="text-[11px] text-fg-muted">
                {/* md 이상은 기관까지 한 문단으로 이어 쓰고, md 미만은 기관마다 한 줄(아래 목록) */}
                <p>
                  여행경보(점수 미반영)
                  <span className="hidden md:inline">
                    {summary.advisory.map((a) => <span key={a.source}> · <AdvisoryItem advisory={a} /></span>)}
                  </span>
                  {" "}<button onClick={() => setGuideOpen(true)} className="underline decoration-link-line hover:text-fg-soft">단계 설명</button>
                </p>
                <ul className="md:hidden">
                  {summary.advisory.map((a) => <li key={a.source}><AdvisoryItem advisory={a} /></li>)}
                </ul>
              </div>
            )}
            {/* 체크리스트 + 옆 영역(대피소 또는 재외공관): lg 미만은 위아래 전체 폭, lg 이상은 1:1로 나란히(옆 영역이 없으면 체크리스트 전체 폭).
                카드는 각자 내용 높이(items-start): 공관이 많을 때 체크리스트 카드 안이 크게 비지 않게 */}
            <div className="grid gap-x-4 gap-y-2 lg:auto-cols-fr lg:grid-flow-col lg:items-start">
              <ActionGuide
                score={summary.blended ?? summary.daily7}
                status={summary.status}
                onMore={() => setGuideOpen(true)}
                beside={korea || embassyCode !== null}
              />
              {/* 국내 대피소: 한국 또는 한국이 낀 국가 쌍일 때 */}
              {korea && <NearbyShelters />}
              {/* 해외 나라만 (한국·국가 쌍에서는 DOM 없음) */}
              {embassyCode && <EmbassyContacts code={embassyCode} />}
            </div>
          </div>
          <div className={`grid gap-6 ${PANEL_GRID}`}>
            <RiskHistory basePath={summary.basePath} />
            <NewsFeed newsPath={summary.newsPath} keywords={summary.newsKeywords} />
            {/* lg 이상 왼쪽 열 둘째 행 (뉴스가 오른쪽 열 두 행을 차지) */}
            <CatalystPanel basePath={summary.basePath} />
            {/* 국가 쌍만 (국가 단위 비교는 범위 밖). 같은 기준인 일별 뉴스 집계 7일 값이 없으면 숨김 */}
            {target?.kind === "pair" && summary.daily7 != null && (
              <PastCases pairId={target.id} pairName={summary.title} current={summary.daily7} />
            )}
          </div>
        </section>
      )}

      <section className="mt-10" aria-labelledby="faq-title">
        <h2 id="faq-title" className="mb-3 text-sm font-semibold tracking-wide text-fg-soft">자주 묻는 질문</h2>
        <div className="divide-y divide-line-soft rounded-xl border border-line">
          {FAQ.map(({ q, a }) => (
            <details key={q} className="group px-4 py-3">
              <summary className="cursor-pointer select-none text-sm text-fg">{q}</summary>
              <p className="mt-2 text-xs leading-relaxed text-fg-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}

/** 첫 화면: 한국이 있으면 한국, 없으면 첫 국가 쌍 */
function defaultTarget(countries: Country[] | undefined, pairs: Pair[] | undefined): Target | null {
  if (countries?.some((c) => c.code === DEFAULT_COUNTRY)) return { kind: "country", code: DEFAULT_COUNTRY };
  if (!countries) return null; // 국가 목록이 오기 전에는 기다림 (쌍으로 잠깐 바뀌는 깜빡임 방지)
  return pairs?.[0] ? { kind: "pair", id: pairs[0].id } : null;
}

function summarize(target: Target, pairs: Pair[], countries: Country[]): Summary | null {
  if (target.kind === "country") {
    const c = countries.find((x) => x.code === target.code);
    if (!c) return null;
    const name = countryName(c.iso2, c.code);
    const basePath = `/api/countries/${c.code}`;
    return {
      title: name, basePath, newsPath: `${basePath}/news?name=${encodeURIComponent(name)}`, newsKeywords: newsKeywords(c.iso2),
      blended: c.latest.blended, daily7: c.latest.weekly, min15: c.latest.v2_weekly, reason: c.status_reason,
      grade: c.latest.grade, live: c.live, status: c.status, date: c.latest.date, country: c,
      advisory: [...(c.advisory ?? [])].sort((a, b) => Number(b.source === "kr_mofa") - Number(a.source === "kr_mofa")), // 외교부 맨 앞
    };
  }
  const p = pairs.find((x) => x.id === target.id);
  if (!p) return null;
  const basePath = `/api/pairs/${p.id}`;
  // 쌍 id(KOR-PRK)의 각 코드를 국가 목록에서 찾아 두 나라 키워드 합집합 (목록에 없는 나라는 p.countries 한국어 이름만)
  const keywords = p.id.split("-").flatMap((code) => {
    const c = countries.find((x) => x.code === code);
    return c ? newsKeywords(c.iso2) : [];
  });
  return {
    title: p.name, basePath, newsPath: `${basePath}/news`, newsKeywords: [...new Set([...keywords, ...p.countries])],
    blended: p.latest?.blended, daily7: p.latest?.weekly, min15: p.latest?.v2_weekly, reason: null,
    grade: p.latest?.grade, live: p.live, status: null, date: p.latest?.date, advisory: [], country: null,
  };
}

/** 나라 상세(/countries/<코드>)가 있는 나라(low_mentions === false)면 링크로 감싸고, 국가 쌍·그 밖의 나라는 그대로(#84) */
function DetailLink({ country, children }: { country: Country | null; children: ReactNode }) {
  if (country?.low_mentions !== false) return children;
  return (
    <Link href={`/countries/${country.code}`} className="underline decoration-link-line underline-offset-4 hover:decoration-current">
      {children}
    </Link>
  );
}

/** 여행경보 기관 하나: 기관(링크) N/M단계 (단계 이름, 발표일) */
function AdvisoryItem({ advisory: a }: { advisory: Advisory }) {
  return (
    <>
      {a.url ? <a href={a.url} target="_blank" rel="noreferrer" className="underline decoration-link-line hover:text-fg-soft">{a.name}</a> : a.name}{" "}
      <b className={a.level >= a.max_level ? "text-danger" : "text-fg-soft"}>{a.level}/{a.max_level}단계</b>
      {" "}({a.label}{a.source === "kr_mofa" && a.summary?.startsWith(MOFA_PARTIAL) && ` · ${MOFA_PARTIAL}`}
      {/* 외교부는 발표일이 오지 않아 빈 날짜를 표시하지 않음 */}
      {a.date ? `, ${a.date}` : a.source === "kr_mofa" ? "" : ", 날짜 없음"})
    </>
  );
}
