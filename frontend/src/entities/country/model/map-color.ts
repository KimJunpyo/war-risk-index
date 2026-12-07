import type { CountryStatus } from "./types";

// 세계 지도 색(설계 5-2): 종합 점수(7일) → 색. 지도(WorldMap)와 가이드 범례(GuideModal)가 같이 쓴다. 색은 globals.css 의 --map-* 토큰
export const MAP_NO_DATA = "var(--map-no-data)";
// 0 회색 → 50 평소(회청) → 75 연주황 → 100 주황 → 150 진한 주황
export const MAP_SCORE_STOPS: [number, string][] = [
  [0, "var(--map-score-0)"], [50, "var(--map-score-50)"], [75, "var(--map-score-75)"],
  [100, "var(--map-score-100)"], [150, "var(--map-score-150)"],
];
const MAX = MAP_SCORE_STOPS.at(-1)![0];
// 색 띠 눈금(왼쪽 끝 0, 오른쪽 끝 150, 띠 위에 고르게 놓음)
export const MAP_SCORE_TICKS = ["0", "50 평소", "100", "150"];
export const MAP_SCORE_RAMP = `linear-gradient(90deg, ${MAP_SCORE_STOPS.map(([s, c]) => `${c} ${(s / MAX) * 100}%`).join(",")})`;
// 지도 가운데에 빨간 점과 퍼지는 고리로 표시하는 상태
export const MAP_PING_STATUSES: CountryStatus[] = ["전쟁 중", "내전 중"];

/** 점수 → 색(연속). 점수 없음은 MAP_NO_DATA */
export function mapScoreColor(score: number | null | undefined): string {
  if (score === null || score === undefined) return MAP_NO_DATA;
  const v = Math.max(MAP_SCORE_STOPS[0][0], Math.min(MAX, score));
  const i = Math.max(0, MAP_SCORE_STOPS.findIndex(([s]) => s >= v) - 1);
  const [s0, c0] = MAP_SCORE_STOPS[i];
  const [s1, c1] = MAP_SCORE_STOPS[Math.min(i + 1, MAP_SCORE_STOPS.length - 1)];
  const t = s1 === s0 ? 0 : (v - s0) / (s1 - s0);
  // 두 기준점 색을 sRGB 에서 선형으로 섞음(채널별 보간과 같은 식). 기준점 위면 그 토큰 그대로
  return t === 0 ? c0 : t === 1 ? c1 : `color-mix(in srgb, ${c0}, ${c1} ${t * 100}%)`;
}
