"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { CatalystItem, useCatalysts } from "@/entities/catalyst";
import { MAP_PING_STATUSES, MAP_SCORE_TICKS, MOFA_PARTIAL, Opponents, type Advisory, type Country } from "@/entities/country";
import { useBlendWeights, useRiskIndex } from "@/entities/risk-index";
import { formatScore, type Grade, type LiveScore } from "@/shared/lib";
import { AnimatedNumber } from "@/shared/ui";
import { asOf, meaning, needlePercent, recentValues, signed, topEvents, weekAgoValue } from "../model/summary";

const CATALYST_DAYS = 90; // 사건 응답 기간(사건 영역과 같은 주소라 같은 값)
const TOP_DAYS = 14; // 사건 3줄을 고르는 기간
const SPARK_W = 340; // 90일 선 viewBox 폭·높이(시안 spark())
const SPARK_H = 70;
const SPARK_MIN_MAX = 110; // 세로 축 최대값의 하한(100 점선이 위 끝에 붙지 않게)
// 바늘은 이전 자리에서 새 자리로 0.7초(설계 5-7, 시안 .gauge i). 동작 줄이기면 globals.css 가 전환을 끈다
const NEEDLE_MOTION = "transition-[left] duration-700 ease-[cubic-bezier(0.2,0.7,0.2,1)]";

/** 홈 summarize() 가 만드는 값 중 패널이 쓰는 것 */
export interface SummaryInput {
  title: string;
  basePath: string;
  blended: number | null | undefined; // 종합
  daily7: number | null | undefined; // 일별 뉴스 집계 7일
  min15: number | null | undefined; // 15분 뉴스 집계 7일
  reason: string | null; // 상태 근거
  grade: Grade | null | undefined;
  live: LiveScore | null | undefined;
  status: Country["status"];
  date: string | undefined;
  advisory: Advisory[]; // 외교부 맨 앞
  country: Country | null; // 분쟁 쌍이면 null
}

/** 선택 대상 요약 패널(설계 5-3·6절): 이름·상태, 점수와 뜻, 0~150 눈금, 90일 선, 여행경보(나라만), 사건 3줄, 버튼.
 *  detailId: [○○ 자세히]가 스크롤해 갈 "자세히" 영역의 id. onGuide: 여행경보 단계 설명(가이드)을 연다 */
export function SummaryPanel({ summary: s, detailId, onGuide }: { summary: SummaryInput; detailId: string; onGuide: () => void }) {
  const titleId = useId();
  const rootRef = useRef<HTMLElement>(null);
  const weights = useBlendWeights().data;
  const index = useRiskIndex(s.basePath).data ?? [];
  const catalysts = useCatalysts(s.basePath, CATALYST_DAYS).data;
  const pair = s.country === null;
  const score = s.blended ?? s.daily7;
  const [label, detail] = meaning(score);
  // 지난주 값: 나라는 목록의 week_ago, 쌍은 추이 응답의 7일 전 종합
  const prev = pair ? weekAgoValue(index, s.date) : s.country?.week_ago?.blended ?? null;
  const delta = score != null && prev != null ? score - prev : null;
  const tag = s.status ?? (s.grade === "전쟁 중" ? s.grade : null); // 쌍은 등급이 "전쟁 중"일 때만
  const spark = recentValues(index);
  const events = catalysts ? topEvents(catalysts.events, catalysts.daily.at(-1)?.date, 3, TOP_DAYS) : null;

  // 대상이 바뀌면 패널 내용이 아래 8px 에서 다시 올라온다(animate-swap). 요소는 그대로 둬(aria-live·점수 이어 가기)
  // 같은 CSS 애니메이션을 껐다 켜 처음부터 다시 재생한다. 길이는 CSS 값이라 동작 줄이기 규칙도 그대로 먹는다
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    el.style.animationName = "none";
    void el.offsetWidth; // 스타일을 한 번 계산시켜야 다시 켤 때 새 애니메이션으로 시작한다
    el.style.animationName = "";
  }, [s.basePath]);

  const toDetail = () => {
    // 이 버튼만 스크롤을 일으킨다(사용자가 누른 것). 동작 줄이기면 바로 이동
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(detailId)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  return (
    // 테두리는 무대(지도 | 요약)가 두른다. 휴대폰 시트는 손잡이 바로 아래라 위 여백을 줄인다
    <section ref={rootRef} aria-labelledby={titleId} className="flex animate-swap flex-col gap-3.5 bg-surface p-5 max-[860px]:px-4 max-[860px]:pt-1">
      <div>
        {/* 대상이 바뀌면 이름(·꼬리표)을 화면 읽기에 알린다. 패널은 다시 그리지 않고 같은 요소의 글자만 바뀐다 */}
        <div aria-live="polite" className="flex flex-wrap items-center gap-2.5">
          <h2 id={titleId} className="text-2xl font-bold tracking-tight text-fg-strong">{s.title}</h2>
          {tag && (
            // 전쟁·내전은 빨강(지도 빨간 점과 같은 상태), 그 밖은 흐린 글자
            <span className={`border border-current px-1.5 text-xs font-semibold ${(MAP_PING_STATUSES as string[]).includes(tag) ? "text-alarm" : "text-fg-muted"}`}>
              {tag}
            </span>
          )}
        </div>
        <p className="text-xs text-fg-muted">
          {s.date ? asOf(s.date) : "기준일 –"}{s.reason && <> · {s.reason}</>}
        </p>
        {s.country && <Opponents country={s.country} className="text-xs text-fg-muted" />}
      </div>

      <div>
        <div className="flex items-end gap-3.5">
          {/* 휴대폰(860px 미만) 42px, 그 위 56px(시안 .scoreline b) */}
          <span data-score className="text-[42px] font-bold leading-none tracking-tight tabular-nums text-fg-strong min-[860px]:text-[56px]">
            <AnimatedNumber value={score} />
          </span>
          <div className="min-w-0">
            <p className="text-[15px] font-semibold text-fg">{label}</p>
            <p className="text-[13px] text-fg-muted">
              {detail}{delta !== null && <>, 지난주보다 {signed(delta)}</>}
            </p>
          </div>
        </div>
        {/* 실시간 24시간·종합 점수 구성(설계 6절 Q2 가): 점수 아래 작은 글씨 한 줄 */}
        <p className="mt-2 text-[11px] text-fg-muted">
          {s.live && <>실시간 24시간 <b className="font-semibold text-fg">{formatScore(s.live.score)}</b> · </>}
          종합 점수 구성: 일별 뉴스 집계 {formatScore(s.daily7)} · 15분 뉴스 집계 {formatScore(s.min15)}
          {weights && (
            <> (결합 비율 {Math.round(weights.w1 * 100)} : {Math.round(weights.w2 * 100)}
              {weights.estimated
                ? ` · 두 집계의 흔들림 크기로 추정, ${weights.entities}개국·상관 ${weights.median_corr})`
                : " · 임시값)"}</>
          )}
        </p>
      </div>

      <div>
        {/* 0~50 회색·50~100 연주황·100~150 주황(지도 색 띠 토큰). 칸 색은 뜻을 돕는 장식이고 위치는 바늘과 눈금 글자로 읽는다 */}
        <div data-gauge role="img" aria-label={`0~150 눈금에서 ${formatScore(score)}점 위치`} className="relative flex h-2.5">
          <span className="flex-1 bg-map-score-0" />
          <span className="flex-1 bg-map-score-75" />
          <span className="flex-1 bg-signal" />
          {score != null && (
            <span data-needle className={`absolute -top-[5px] h-5 w-[3px] bg-fg-strong ${NEEDLE_MOTION}`} style={{ left: `calc(${needlePercent(score)}% - 1.5px)` }} />
          )}
        </div>
        <div aria-hidden="true" className="mt-0.5 flex justify-between text-[11px] text-fg-muted">
          {MAP_SCORE_TICKS.map((t) => <span key={t}>{t}</span>)}
        </div>
      </div>

      {spark.length > 1 && (
        <div>
          <Spark values={spark} />
          <p className="text-xs text-fg-muted">최근 90일. 점선은 50(평소)과 100</p>
        </div>
      )}

      {/* 쌍에는 여행경보가 없다 */}
      {!pair && (
        <div className="text-xs text-fg-muted">
          <p>
            <b className="text-sm font-semibold text-fg-soft">여행경보</b>(점수 미반영){" "}
            <button onClick={onGuide} className="underline decoration-link-line hover:text-fg-soft">단계 설명</button>
          </p>
          {/* 외교부 줄이 먼저(summarize 가 정렬), 다른 기관은 그 아래 줄 */}
          {s.advisory.length > 0 ? (
            <ul>{s.advisory.map((a) => <li key={a.source}><AdvisoryItem advisory={a} /></li>)}</ul>
          ) : (
            <p>없음</p>
          )}
        </div>
      )}

      {events && (
        <div>
          <h3 className="text-sm font-semibold text-fg-soft">최근 {TOP_DAYS}일 많이 보도된 위협·경고 사건</h3>
          {events.length === 0 ? (
            <p className="mt-1 text-xs text-fg-muted">최근 {TOP_DAYS}일 동안 보도된 사건이 없습니다.</p>
          ) : (
            <ul className="divide-y divide-line-soft">
              {events.map((e) => <CatalystItem key={`${e.date}-${e.src}-${e.dst}-${e.type}`} event={e} withLink={false} />)}
            </ul>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button onClick={toDetail} className="inline-flex h-10 items-center bg-accent px-3.5 text-sm font-semibold text-surface transition hover:opacity-90">
          {s.title} 자세히
        </button>
        {/* 나라 상세(/countries/<코드>)가 있는 나라만(#84) */}
        {s.country?.low_mentions === false && (
          <Link
            href={`/countries/${s.country.code}`}
            className="inline-flex h-10 items-center border border-accent px-3.5 text-sm font-semibold text-accent transition hover:bg-surface-hover"
          >
            나라 페이지
          </Link>
        )}
      </div>
    </section>
  );
}

/** 최근 90일 종합 선(시안 spark()). 장식 그림이라 화면 읽기에서 숨기고 아래 글자로 설명한다 */
function Spark({ values }: { values: number[] }) {
  const max = Math.max(SPARK_MIN_MAX, ...values);
  const x = (i: number) => (i / (values.length - 1)) * SPARK_W;
  const y = (v: number) => SPARK_H - (v / max) * (SPARK_H - 6) - 2;
  const d = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  return (
    <svg data-spark viewBox={`0 0 ${SPARK_W} ${SPARK_H}`} preserveAspectRatio="none" aria-hidden="true" className="block h-[70px] w-full">
      <line x1={0} x2={SPARK_W} y1={y(50)} y2={y(50)} className="stroke-fg-muted" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
      <line x1={0} x2={SPARK_W} y1={y(100)} y2={y(100)} className="stroke-signal" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
      {/* 대상이 바뀌면 새 데이터를 받는 동안 선이 빠졌다가 다시 붙어 0.9초 동안 처음부터 그려진다(pathLength=1 기준 dash) */}
      <path d={d} fill="none" className="animate-draw-spark stroke-fg-strong" strokeWidth={1.6} vectorEffect="non-scaling-stroke"
        pathLength={1} strokeDasharray="1" />
    </svg>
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
