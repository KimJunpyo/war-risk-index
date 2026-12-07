"use client";

import { geoArea, geoCentroid, geoGraticule10, geoNaturalEarth1, geoPath } from "d3-geo";
import { select } from "d3-selection";
import { zoom, zoomIdentity, type ZoomBehavior } from "d3-zoom";
import type { Feature, MultiPolygon, Polygon } from "geojson";
import { useEffect, useMemo, useRef, useState } from "react";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-50m.json";
import {
  MAP_PING_STATUSES, MAP_SCORE_RAMP, MAP_SCORE_TICKS, Opponents, StatusBadge, WATCH_CRITERIA, WATCH_REASONS,
  mapScoreColor, watchList, type Country,
} from "@/entities/country";
import { countryName, formatScore, iso2FromNumeric } from "@/shared/lib";
import { Panel, ScrollArea } from "@/shared/ui";

const W = 960;
const H = 500;
const MARGIN = 6;
const MAX_ZOOM = 12;
const ZOOM_STEP = 1.6;
const FLY_MS = 700;
const FLY_MAX_ZOOM = 5;
const FLY_FILL = 0.6; // 날아간 뒤 나라가 화면에서 차지하는 비율
const LABEL_FONT = 10;
const LABEL_CHAR_W = 9; // 한글 한 글자 폭(지도 좌표). 나라 폭에 이름이 들어가면 표시 → 확대할수록 작은 나라도 나타남
// 점·고리 반지름은 확대해도 그대로. 점은 지도 단위(k=1 기준, 시안과 같아 휴대폰 지도에서는 작아짐), 작은 나라 고리는 화면 px
const DOT_R = 3; // 전쟁·내전 빨간 점
const PING_R = 4; // 퍼지는 고리(처음 크기)
const SEL_RING_R = 9; // 작은 나라를 고를 때 더 그리는 고리(화면 px)
const SMALL_SEL = 14; // 나라 전체 bounds 가로·세로가 모두 이보다 작으면(지도 단위) 작은 나라
const CLICK_PX = 5; // 누른 뒤 이보다 많이 움직였다 놓으면 끌기(누름 아님)
const TOOLTIP_W = 220;
// 지도 + 주목 국가 배치(plan.md 5-2). Tailwind 가 소스에서 클래스를 찾으므로 숫자는 클래스 문자열째 상수로 둔다
const MAP_GRID = "lg:grid-cols-[minmax(0,1fr)_260px] xl:grid-cols-[minmax(0,1fr)_300px]"; // 오른쪽 목록 폭 lg 260px, xl 300px
const WATCH_MAX_H = "max-h-[320px] lg:max-h-none"; // lg 미만 목록 최대 높이(lg 이상은 지도 높이에 맞춤)
const CRITERIA_MAX_H = "lg:max-h-32"; // lg 이상 "주목 국가 기준" 최대 높이(128px). 펼쳐도 목록이 남고 영역 밖으로 안 넘침, lg 미만은 다 펼침
// 휴대폰 경계(shared/config/layout.ts PHONE_MAX_PX) 미만: 범례는 지도 아래로, 확대 버튼은 손가락 크기(40px).
// 휴대폰 지도는 높이가 150px 남짓이라 40px 버튼 셋을 세로로 쌓으면 위쪽 절반을 넘어 가로로 놓는다
const LEGEND_PHONE = "max-[860px]:static";
const ZOOM_GROUP_PHONE = "max-[860px]:flex-row";
const ZOOM_BUTTON_PHONE = "max-[860px]:h-10 max-[860px]:w-10";
// 지도 데이터에 ISO 숫자 코드가 없는 지역
const UNCODED_NAMES: Record<string, string> = {
  Somaliland: "소말릴란드", Kosovo: "코소보", "N. Cyprus": "북키프로스",
  "Indian Ocean Ter.": "인도양 지역(호주령)", "Siachen Glacier": "시아첸 빙하",
};
const ZOOM_BUTTONS = [
  { label: "+", aria: "확대", factor: ZOOM_STEP },
  { label: "−", aria: "축소", factor: 1 / ZOOM_STEP },
  { label: "⟲", aria: "처음 위치로", factor: null }, // null = 초기화
];

// 지도 색·주목 국가 점수·정렬 = 종합(설계 6절: 색 기준 전환은 뺌)
const score = (c: Country) => c.latest.blended ?? c.latest.weekly;

// 지도 도형은 모듈 로드 시 한 번만 투영 (50m 해상도, 241개 지역)
const topo = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
const projection = geoNaturalEarth1().fitExtent([[MARGIN, MARGIN], [W - MARGIN, H - MARGIN]], { type: "Sphere" });
const toPath = geoPath(projection);

/** 해외 영토가 있는 나라(프랑스 등)는 가장 큰 땅덩이 기준으로 중심·범위를 잡음 */
function mainPart(f: Feature<Polygon | MultiPolygon>): Polygon {
  const g = f.geometry;
  return g.type === "MultiPolygon"
    ? g.coordinates.map((c) => ({ type: "Polygon" as const, coordinates: c }))
      .reduce((a, b) => (geoArea(b) > geoArea(a) ? b : a))
    : g;
}

const SHAPES = feature(topo, topo.objects.countries).features.map((f, i) => {
  const main = mainPart(f as Feature<Polygon | MultiPolygon>);
  const id = f.id === undefined ? "" : String(f.id);
  return {
    id,
    key: `${id}-${i}`, // 50m 지도는 같은 숫자 코드를 쓰는 부속 지역이 있음(예: 호주 036)
    area: geoArea(f),
    name: countryName(iso2FromNumeric(id), UNCODED_NAMES[f.properties.name] ?? f.properties.name),
    d: toPath(f) ?? "",
    center: projection(geoCentroid(main)),
    bounds: toPath.bounds(main),
    // 딸린 섬까지 든 전체 범위. 작은 나라 판정·고리 중심(시안 SMALL_SEL 과 같은 기준: 본토만 재면 한국(9.7×13)도 작은 나라가 됨)
    whole: toPath.bounds(f),
  };
});
const isSmall = ({ whole: [[x0, y0], [x1, y1]] }: (typeof SHAPES)[number]) => x1 - x0 < SMALL_SEL && y1 - y0 < SMALL_SEL;
// 같은 코드가 여럿이면 가장 큰 땅(본토)을 대표로: 면적 오름차순으로 넣어 큰 것이 덮어씀
const SHAPE_BY_ID = new Map(SHAPES.filter((s) => s.id).sort((a, b) => a.area - b.area).map((s) => [s.id, s]));
// 이름표: 나라마다 하나(본토 기준), 나라 폭과 이름 길이를 미리 계산
const LABELS = [...SHAPE_BY_ID.values()].filter((s) => s.center).map((s) => ({
  ...s, width: s.bounds[1][0] - s.bounds[0][0], textW: s.name.length * LABEL_CHAR_W,
}));
const SPHERE = toPath({ type: "Sphere" }) ?? "";
const GRATICULE = toPath(geoGraticule10()) ?? "";

interface Props {
  countries: Country[];
  selected: string | null; // 선택된 국가 code
  onSelect: (c: Country) => void;
}

/** 드래그·휠로 움직이는 세계 지도. 국가 색 = 종합 점수, 빨간 점·퍼지는 고리 = 전쟁·내전 */
export function WorldMap({ countries, selected, onSelect }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const flyRef = useRef(0);
  const [t, setT] = useState({ k: 1, x: 0, y: 0 });
  const [px, setPx] = useState(1); // 화면 1px = 지도 몇 단위(k=1 기준). 작은 나라 고리를 화면 px 로 그릴 때 씀
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);

  const byNumeric = useMemo(() => new Map(countries.map((c) => [c.numeric, c])), [countries]);
  const watch = useMemo(() => watchList(countries, score), [countries]);
  const flagged = useMemo(() => countries.filter((c) =>
    c.status && MAP_PING_STATUSES.includes(c.status) && SHAPE_BY_ID.get(c.numeric)?.center), [countries]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const z = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, MAX_ZOOM])
      .translateExtent([[0, 0], [W, H]])
      .clickDistance(CLICK_PX) // 기본 0 이면 1px 만 흔들려도 누름이 사라짐
      .on("start", () => cancelAnimationFrame(flyRef.current)) // 사용자가 잡으면 비행 중단
      .on("zoom", (e) => setT({ k: e.transform.k, x: e.transform.x, y: e.transform.y }));
    zoomRef.current = z;
    const sel = select(svg).call(z).on("dblclick.zoom", null);
    const ro = new ResizeObserver(([e]) => e.contentRect.width && setPx(W / e.contentRect.width));
    ro.observe(svg);
    return () => {
      cancelAnimationFrame(flyRef.current);
      sel.on(".zoom", null);
      ro.disconnect();
    };
  }, []);

  const apply = (k: number, x: number, y: number) =>
    svgRef.current && zoomRef.current?.transform(select(svgRef.current), zoomIdentity.translate(x, y).scale(k));
  const zoomBy = (f: number) => svgRef.current && zoomRef.current?.scaleBy(select(svgRef.current), f);

  /** 현재 위치에서 목표까지 부드럽게 이동 (d3-transition 없이 requestAnimationFrame 으로) */
  const flyTo = (target: { k: number; x: number; y: number }) => {
    cancelAnimationFrame(flyRef.current);
    const from = t;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let start: number | null = null; // 첫 프레임 시각
    const step = (now: number) => {
      start ??= now;
      const p = reduce ? 1 : Math.min(1, (now - start) / FLY_MS);
      const e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
      apply(from.k + (target.k - from.k) * e, from.x + (target.x - from.x) * e, from.y + (target.y - from.y) * e);
      if (p < 1) flyRef.current = requestAnimationFrame(step);
    };
    flyRef.current = requestAnimationFrame(step);
  };

  const flyToCountry = (c: Country) => {
    const s = SHAPE_BY_ID.get(c.numeric);
    if (!s) return;
    const [[x0, y0], [x1, y1]] = s.bounds;
    const k = Math.min(FLY_MAX_ZOOM, FLY_FILL / Math.max((x1 - x0) / W, (y1 - y0) / H));
    flyTo({ k, x: W / 2 - k * (x0 + x1) / 2, y: H / 2 - k * (y0 + y1) / 2 });
  };

  const pick = (c: Country, fly: boolean) => {
    onSelect(c);
    if (fly) flyToCountry(c);
  };

  // 나라 면은 확대·호버와 무관 → 메모해서 이동 중 다시 그리지 않음
  const land = useMemo(() => SHAPES.map((s) => {
    const c = byNumeric.get(s.id);
    return (
      <g key={s.key}>
        <path
          d={s.d}
          data-n={s.id}
          style={{ fill: mapScoreColor(c && score(c)) }}
          strokeWidth={0.4}
          vectorEffect="non-scaling-stroke"
          className={`stroke-map-border transition-[fill] duration-700 ${c ? "cursor-pointer" : ""}`}
          onMouseMove={(e) => {
            const r = boxRef.current?.getBoundingClientRect();
            if (r) setHover({ id: s.key, x: Math.min(e.clientX - r.left + 14, r.width - TOOLTIP_W), y: e.clientY - r.top + 14 });
          }}
          onClick={() => c && pick(c, false)} // 지도에서 누르면 날지 않고 고르기만(설계 5-2)
        />
      </g>
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps -- pick 은 onSelect 만 바뀌면 됨
  }), [byNumeric, onSelect]);

  const hovered = hover ? SHAPES.find((s) => s.key === hover.id) : null;
  const hc = hovered ? byNumeric.get(hovered.id) : undefined;
  const sel = countries.find((c) => c.code === selected);
  const selShape = sel ? SHAPE_BY_ID.get(sel.numeric) : undefined;

  return (
    <Panel title="세계 지도">
      <div className={`grid gap-4 ${MAP_GRID}`}>
        <div ref={boxRef} className="relative overflow-hidden rounded-xl bg-map-bg ring-1 ring-line-soft">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            className="h-auto w-full cursor-grab touch-none select-none active:cursor-grabbing"
            role="img"
            aria-label="국가별 전쟁 가능성 지수 세계 지도"
            onMouseLeave={() => setHover(null)}
          >
            <defs>
              <radialGradient id="ocean" cx="50%" cy="45%" r="65%">
                <stop offset="0%" style={{ stopColor: "var(--map-ocean-center)" }} />
                <stop offset="100%" style={{ stopColor: "var(--map-ocean-edge)" }} />
              </radialGradient>
              <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="2.5" result="b" />
                <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>
            <g transform={`translate(${t.x},${t.y}) scale(${t.k})`}>
              <path d={SPHERE} fill="url(#ocean)" strokeWidth={1} vectorEffect="non-scaling-stroke" className="stroke-map-sphere" />
              <path d={GRATICULE} fill="none" strokeOpacity={0.05} strokeWidth={0.5}
                vectorEffect="non-scaling-stroke" className="pointer-events-none stroke-map-graticule" />
              {land}
              {hovered && hovered !== selShape && (
                <path d={hovered.d} fill="none" strokeOpacity={0.7} strokeWidth={1}
                  vectorEffect="non-scaling-stroke" className="pointer-events-none stroke-map-highlight" />
              )}
              {/* 고른 나라: 나라 면들 위(맨 위)에 굵은 테두리를 한 번 더 그림. 면 순서는 그대로 둬 나라 g 의 순번이 바뀌지 않게 함 */}
              {selShape && (
                <path d={selShape.d} data-n={selShape.id} fill="none" strokeWidth={1.8} filter="url(#glow)"
                  vectorEffect="non-scaling-stroke" className="pointer-events-none stroke-map-highlight" />
              )}
              {/* 작은 나라는 테두리만으로 안 보여 고리를 더함(설계 5-2) */}
              {selShape && isSmall(selShape) && (
                <circle cx={(selShape.whole[0][0] + selShape.whole[1][0]) / 2} cy={(selShape.whole[0][1] + selShape.whole[1][1]) / 2}
                  r={(SEL_RING_R * px) / t.k} fill="none" strokeWidth={1.8} vectorEffect="non-scaling-stroke"
                  data-ring="" className="pointer-events-none stroke-map-highlight" />
              )}
              {flagged.map((c) => {
                const s = SHAPE_BY_ID.get(c.numeric)!;
                return (
                  <g key={c.code} transform={`translate(${s.center![0]},${s.center![1]}) scale(${1 / t.k})`}
                    className="pointer-events-none" data-status={c.status}>
                    <circle r={PING_R} strokeWidth={1.5} vectorEffect="non-scaling-stroke"
                      className="animate-ping-slow fill-none stroke-alarm" style={{ transformBox: "fill-box", transformOrigin: "center" }} />
                    <circle r={DOT_R} className="fill-alarm" />
                  </g>
                );
              })}
              {LABELS.map((s) => {
                const c = byNumeric.get(s.id);
                // 화면에서 나라 폭이 이름보다 넓을 때만 (선택한 나라는 항상)
                if (s !== selShape && s.width * t.k < s.textW) return null;
                const r = c?.status && MAP_PING_STATUSES.includes(c.status) ? DOT_R + 4 : 0; // 점이 있으면 그 위에
                return (
                  <text key={s.key} transform={`translate(${s.center![0]},${s.center![1]}) scale(${1 / t.k})`}
                    y={r ? -r : LABEL_FONT / 3} textAnchor="middle" fontSize={LABEL_FONT}
                    strokeWidth={3} paintOrder="stroke"
                    className={`pointer-events-none stroke-map-bg font-medium ${c ? "fill-map-label" : "fill-map-label-muted"}`}>
                    {s.name}
                  </text>
                );
              })}
            </g>
          </svg>

          {hovered && (
            <div
              className="pointer-events-none absolute z-10 rounded-lg border border-line bg-map-tooltip/95 px-3 py-2 text-xs shadow-xl backdrop-blur"
              style={{ left: hover!.x, top: hover!.y, width: TOOLTIP_W - 8 }}
            >
              <div className="mb-1 flex items-center gap-2 font-medium text-fg-bright">
                {hovered.name}
                {hc && <StatusBadge status={hc.status} />}
              </div>
              {hc ? (
                <div className="space-y-0.5 text-fg-muted">
                  <div>종합 <b className="text-fg-bright">{formatScore(hc.latest.blended ?? hc.latest.weekly)}</b></div>
                  <div>실시간 24시간 <b className="text-fg-bright">{formatScore(hc.live?.score)}</b></div>
                  {(hc.ucdp.all_12m ?? 0) > 0 && (
                    <div>UCDP 12개월 사망 <b className="text-fg-bright">{hc.ucdp.all_12m!.toLocaleString()}</b>명</div>
                  )}
                  {hc.advisory?.length > 0 && (
                    <div>여행경보 {hc.advisory.map((a, i) => (
                      <span key={a.source}>{i > 0 && " · "}{a.name} <b className="text-fg-bright">{a.level}</b>/{a.max_level}</span>
                    ))}</div>
                  )}
                  <Opponents country={hc} className="block" />
                  {hc.status_reason && <div className="pt-1 text-[11px]">{hc.status_reason}</div>}
                </div>
              ) : (
                <div className="text-fg-muted">데이터 없음 (언급량 부족)</div>
              )}
            </div>
          )}

          <div role="group" aria-label="지도 확대" className={`absolute right-2 top-2 flex flex-col gap-1 ${ZOOM_GROUP_PHONE}`}>
            {ZOOM_BUTTONS.map((b) => (
              <button key={b.aria} aria-label={b.aria} onClick={() => (b.factor ? zoomBy(b.factor) : flyTo({ k: 1, x: 0, y: 0 }))}
                className={`h-7 w-7 rounded-md border border-line bg-map-control/80 text-sm text-fg-soft backdrop-blur hover:bg-map-control-hover ${ZOOM_BUTTON_PHONE}`}>
                {b.label}
              </button>
            ))}
          </div>

          {/* 범례: 지도 왼쪽 아래에 겹침, 휴대폰은 지도 아래 */}
          <div data-legend="" className={`absolute bottom-2 left-2 bg-map-bg/90 px-2 py-1.5 text-[11px] text-fg-muted ${LEGEND_PHONE}`}>
            <div>종합 점수(7일)</div>
            <div className="mb-0.5 mt-1 h-2 w-48" style={{ background: MAP_SCORE_RAMP }} />
            <div className="flex w-48 justify-between text-[10px]">
              {MAP_SCORE_TICKS.map((v) => <span key={v}>{v}</span>)}
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <i className="inline-block h-2 w-2 rounded-full bg-alarm" />
              {MAP_PING_STATUSES.join("·")}
            </div>
          </div>
        </div>

        {/* lg 이상: 안쪽을 absolute 로 띄워 목록이 행 높이에 영향을 주지 않게 → 행 높이 = 지도 높이 */}
        <aside className="lg:relative">
          <div className="flex flex-col lg:absolute lg:inset-0">
            <div className="mb-2 flex items-baseline justify-between">
              <h3 className="text-xs font-semibold text-fg-muted">주목 국가</h3>
              <span className="text-[11px] text-fg-muted">{watch.length}개국</span>
            </div>
            <ScrollArea className="lg:min-h-0 lg:flex-1" viewportClassName={`${WATCH_MAX_H} pr-1 lg:h-full`}>
              {/* md~lg 미만에서 2열 */}
              <ul className="grid gap-0.5 md:grid-cols-2 lg:grid-cols-1">
                {watch.map(({ country: c, reasons }, i) => (
                  <li key={c.code} className="animate-fade-up" style={{ animationDelay: `${Math.min(i, 15) * 30}ms` }}>
                    <button
                      onClick={() => pick(c, true)}
                      className={`w-full rounded-lg px-2 py-1.5 text-left transition hover:bg-row-hover ${c.code === selected ? "bg-row-selected" : ""}`}
                    >
                      <div className="flex items-center gap-2 text-sm">
                        <span className="truncate text-fg">{countryName(c.iso2, c.code)}</span>
                        <span className="ml-auto tabular-nums text-fg-soft">{formatScore(score(c))}</span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap gap-1">
                        {reasons.map((r) => (
                          <span key={r} className="rounded bg-chip px-1.5 text-[10px] text-fg-muted">{r}</span>
                        ))}
                      </div>
                    </button>
                  </li>
                ))}
                {watch.length === 0 && <li className="text-sm text-fg-muted">없음</li>}
              </ul>
            </ScrollArea>
            <details className="mt-2 text-[11px] text-fg-muted">
              <summary className="cursor-pointer select-none">주목 국가 기준</summary>
              {/* label: 안에 포커스 받을 요소가 없어 스크롤 영역이 Tab 포커스를 받아야 키보드로 스크롤됨 */}
              <ScrollArea className="mt-1" viewportClassName={`${CRITERIA_MAX_H} lg:pr-1`} label="주목 국가 기준">
                <ul className="space-y-1">
                  {WATCH_REASONS.map((r) => <li key={r}><b className="text-fg-soft">{r}</b> · {WATCH_CRITERIA[r]}</li>)}
                </ul>
              </ScrollArea>
            </details>
          </div>
        </aside>
      </div>
    </Panel>
  );
}
