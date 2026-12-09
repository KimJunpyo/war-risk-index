"use client";

import Link from "next/link";
import { useRef, useState, type CSSProperties } from "react";
import { useCountries, type Advisory, type Country } from "@/entities/country";
import { ActionGuide, FAQ } from "@/entities/guide";
import { LiveBadge } from "@/entities/live";
import { usePairs, type Pair } from "@/entities/pair";
import { ThemeSwitch } from "@/features/switch-theme";
import { SHEET_PEEK_PX } from "@/shared/config/layout";
import { countryName, newsKeywords, type Grade, type LiveScore } from "@/shared/lib";
import { StatusText } from "@/shared/ui";
import { CatalystPanel } from "@/widgets/catalyst-panel";
import { EmbassyContacts } from "@/widgets/embassy-contacts";
import { GuideModal } from "@/widgets/guide-modal";
import { NearbyShelters } from "@/widgets/nearby-shelters";
import { NewsFeed } from "@/widgets/news-feed";
import { PastCases } from "@/widgets/past-cases";
import { RiskHistory } from "@/widgets/risk-history";
import { SiteFooter } from "@/widgets/site-footer";
import { SummaryPanel, SummarySheet } from "@/widgets/summary-panel";
import { PairList, WatchList } from "@/widgets/watch-list";
import { WeeklyMovers } from "@/widgets/weekly-movers";
import { WorldMap, type WorldMapHandle } from "@/widgets/world-map";

// 첫 접속 시 기본으로 보여줄 나라 (GDELT/CAMEO 코드)
const DEFAULT_COUNTRY = "KOR";
const DETAIL_ID = "detail"; // 요약 패널 [○○ 자세히]가 스크롤해 가는 "자세히"(위협·경고 사건 | 뉴스)
// 휴대폰: 마지막 내용이 아래 시트(접힌 높이)에 가려지지 않게 아래 여백을 시트 높이만큼 더 둔다
const MAIN_VARS = { "--sheet-peek": `${SHEET_PEEK_PX}px` } as CSSProperties;
const MAIN_PHONE_PAD = "max-[860px]:pb-[calc(var(--sheet-peek)+1.5rem)]";
// PC 무대 줄 높이를 요약 칸 최대 높이(600px)로 고정: 고른 나라의 요약이 불러오는 동안 짧아져도 가운데 놓인 지도가 위아래로 튀지 않게
const STAGE_ROW_PC = "min-[860px]:grid-rows-[600px]";
// "자세히" 안 카드(Panel 의 animate-fade-up 0.5초)를 홈 표 값(아래 8px 에서 0.42초, 설계 5-7)으로 맞춘다. 나라 상세 등 다른 화면의 Panel 은 그대로
const DETAIL_SWAP = "[&_.animate-fade-up]:animate-swap";

// 국가는 code 로 들고 있다가 매번 최신 목록에서 찾음 (5분마다 실시간 점수 갱신)
type Target = { kind: "pair"; id: string } | { kind: "country"; code: string };
// 지도 위 [나라 | 분쟁 쌍] 전환(설계 5-1의 2번). 주소에는 남기지 않는다
type Mode = "country" | "pair";
const MODES: { value: Mode; label: string }[] = [{ value: "country", label: "나라" }, { value: "pair", label: "분쟁 쌍" }];
// 쌍 id(KOR-PRK)는 두 나라 code 를 - 로 이음
const pairCodes = (id: string) => id.split("-");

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
  const [mode, setMode] = useState<Mode>("country");
  const [guideOpen, setGuideOpen] = useState(false);
  const target = picked ?? defaultTarget(countries.data, pairs.data);
  const summary = target && summarize(target, pairs.data ?? [], countries.data ?? []);
  // 한국 또는 한국이 낀 국가 쌍 (국내 대피소 표시 조건)
  const korea = target?.kind === "country" ? target.code === DEFAULT_COUNTRY : !!target && pairCodes(target.id).includes(DEFAULT_COUNTRY);
  // 재외공관은 해외 나라만 (한국·국가 쌍에서는 없음)
  const embassyCode = summary?.country && summary.country.code !== DEFAULT_COUNTRY ? summary.country.code : null;

  const mapRef = useRef<WorldMapHandle>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const selectedCode = target?.kind === "country" ? target.code : null;
  const pickCountry = (c: Country) => setPicked({ kind: "country", code: c.code });
  // 목록(주목 국가·이번 주 변화)에서 고르면 지도가 날아감, 지도에서 누르면 고르기만
  const pickFromList = (c: Country) => {
    pickCountry(c);
    mapRef.current?.flyTo([c]);
  };
  // 분쟁 쌍을 고르면 두 나라를 함께 담도록 날아감(목록에 없는 나라는 빼고)
  const pickPair = (p: Pair) => {
    setPicked({ kind: "pair", id: p.id });
    mapRef.current?.flyTo(countries.data?.filter((c) => pairCodes(p.id).includes(c.code)) ?? []);
  };
  // 분쟁 쌍 모드에서 지도를 누르면 그 나라가 든 첫 쌍(API 순서). 든 쌍이 없으면 아무것도 바꾸지 않는다(설계 5-2)
  const pickOnMap = (c: Country) => {
    if (mode === "country") return pickCountry(c);
    const p = pairs.data?.find((x) => pairCodes(x.id).includes(c.code));
    if (p) setPicked({ kind: "pair", id: p.id });
  };
  // 분쟁 쌍 → 한국이 낀 첫 쌍(없으면 첫 쌍)으로 날아감, 나라 → 한국(defaultTarget 규칙)을 고르고 처음 위치로(명세 "나누며 정한 것")
  const switchMode = (m: Mode) => {
    if (m === mode) return;
    setMode(m);
    if (m === "country") {
      setPicked(null);
      mapRef.current?.reset();
      return;
    }
    const p = pairs.data?.find((x) => pairCodes(x.id).includes(DEFAULT_COUNTRY)) ?? pairs.data?.[0];
    if (p) pickPair(p);
  };
  // 지도에서 굵게 그릴 나라(쌍은 두 나라)와, 분쟁 쌍 모드에서 흐리게 하지 않을 나라(어느 쌍에든 든 나라)
  const selectedCodes = target ? (target.kind === "country" ? [target.code] : pairCodes(target.id)) : [];
  const inPairs = mode === "pair" ? new Set(pairs.data?.flatMap((p) => pairCodes(p.id))) : null;

  return (
    <main style={MAIN_VARS} className={`mx-auto w-full max-w-page px-4 py-6 md:px-6 md:py-8 lg:px-8 ${MAIN_PHONE_PAD}`}>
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
      {/* 무대(설계 4-1 A·5-3): 한 테두리 안에 지도 | 요약 칸(380px). 휴대폰 경계(PHONE_MAX_PX) 미만은 지도만 남고 요약은 아래 고정 시트.
          지도에서 눌러도 요약만 바뀌고 스크롤하지 않는다. 시트가 fixed 라 이 요소와 조상에는 transform(등장 움직임)을 두지 않는다 */}
      {/* [나라 | 분쟁 쌍] 전환: 지도 바로 위. 고른 쪽은 글자색 바탕(시안 .switch) */}
      {!!countries.data?.length && (
        <div role="group" aria-label="지도에서 볼 것" className="mb-2.5 inline-flex divide-x divide-fg border border-fg">
          {MODES.map((m) => (
            <button
              key={m.value}
              aria-pressed={mode === m.value}
              onClick={() => switchMode(m.value)}
              className="h-10 bg-surface px-4 text-sm text-fg transition aria-[pressed=false]:hover:bg-surface-hover aria-pressed:bg-fg aria-pressed:font-semibold aria-pressed:text-surface"
            >
              {m.label}
            </button>
          ))}
        </div>
      )}
      {(!!countries.data?.length || summary) && (
        <div ref={stageRef} className={`grid border border-line bg-surface min-[860px]:grid-cols-[minmax(0,1fr)_380px] ${STAGE_ROW_PC}`}>
          {countries.data && countries.data.length > 0 && (
            <WorldMap
              ref={mapRef}
              countries={countries.data}
              selected={selectedCodes}
              dimExcept={inPairs}
              onSelect={pickOnMap}
            />
          )}
          {summary && (
            <SummarySheet stage={stageRef}>
              <SummaryPanel summary={summary} detailId={DETAIL_ID} onGuide={() => setGuideOpen(true)} />
            </SummarySheet>
          )}
        </div>
      )}
      {countries.data && countries.data.length > 0 && (
        <>
          {/* 지도 아래 묶음(설계 5-1의 4번): 휴대폰 경계(PHONE_MAX_PX) 이상 두 칸, 미만 한 칸. 목록에서 고르면 지도가 그 나라로 날아감.
              무대 바로 아래에 붙는다(윗선은 무대 테두리). 분쟁 쌍 모드는 왼쪽이 분쟁 쌍 목록, 이번 주 변화는 나라 기준 그대로(설계 5-4) */}
          <section
            aria-label={mode === "pair" ? "분쟁 쌍과 이번 주 변화" : "주목 국가와 이번 주 변화"}
            className="grid animate-fade-up divide-y divide-line rounded-2xl border border-t-0 border-line bg-surface min-[860px]:grid-cols-2 min-[860px]:divide-x min-[860px]:divide-y-0"
          >
            {mode === "pair" ? (
              <PairList pairs={pairs.data ?? []} selected={target?.kind === "pair" ? target.id : null} onSelect={pickPair} />
            ) : (
              <WatchList countries={countries.data} selected={selectedCode} onSelect={pickFromList} />
            )}
            {/* key: 모드를 바꾸면 새로 그려 변화량 막대가 다시 자란다(설계 5-7). 나라만 고를 때는 그대로 */}
            <WeeklyMovers key={mode} countries={countries.data} selected={selectedCode} onSelect={pickFromList} />
          </section>
        </>
      )}

      {/* 분쟁 쌍 목록은 지도 아래 묶음(분쟁 쌍 모드). 불러오는 중·오류 안내는 그대로 남긴다 */}
      <StatusText loading={pairs.loading} error={pairs.error} />

      {summary && (
        // key: 대상이 바뀌면 아래 위젯(추이 기간 등)을 새로 그린다. 요약 패널은 무대에 있어 다시 그리지 않는다(이름 줄 aria-live 유지)
        <div key={summary.basePath}>
          {/* "○○ 자세히"(설계 5-1의 5·6번): 휴대폰 경계(PHONE_MAX_PX) 이상 두 칸(시안 1.3:1, 왼쪽 위협·경고 사건 | 오른쪽 뉴스), 미만 한 칸 */}
          <section id={DETAIL_ID} aria-labelledby="detail-title" className={`mt-8 scroll-mt-4 ${DETAIL_SWAP}`}>
            <h2 id="detail-title" className="mb-3 text-xl font-bold tracking-tight text-fg-strong">{summary.title} 자세히</h2>
            <div className="grid gap-6 min-[860px]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <CatalystPanel basePath={summary.basePath} />
              <NewsFeed newsPath={summary.newsPath} keywords={summary.newsKeywords} />
            </div>
          </section>
          {/* 대피소의 조상에는 등장 움직임(animate-fade-up)을 두지 않는다. 두면 Firefox 가 스크롤 고정(scroll anchoring)을 끄고,
              /#shelters 로 맞춘 대피소 영역이 늦게 들어오는 내용에 화면 아래로 밀린다(emergency-detail.spec) */}
          <div className="mt-8">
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
          {/* 국가 쌍만 (설계 6절): 과거 사례 → 지수 추이, 각각 전체 폭. 나라 추이는 요약 패널 90일 선이 대신한다(설계 Q2 가).
              그리드가 아니라 flex 라 PastCases 안의 lg:col-span-2 는 영향이 없다 */}
          {target?.kind === "pair" && (
            <div className="mt-8 flex flex-col gap-6">
              {/* 같은 기준인 일별 뉴스 집계 7일 값이 없으면 숨김 */}
              {summary.daily7 != null && <PastCases pairId={target.id} pairName={summary.title} current={summary.daily7} />}
              <RiskHistory basePath={summary.basePath} />
            </div>
          )}
        </div>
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
