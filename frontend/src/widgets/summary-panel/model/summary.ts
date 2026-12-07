// node --test 로 바로 실행되도록 별칭(@/) import 없이 상대 경로만 쓴다
import { HIGH_RISK, TENSION } from "../../../shared/lib/grade.ts";

// 눈금 막대 오른쪽 끝 점수(설계 5-3: 0~150)
export const GAUGE_MAX = 150;
const DAY_MS = 86_400_000;

/** 점수 → [뜻, 풀이] (시안 meaning() 과 같은 문구) */
export function meaning(score: number | null | undefined): [string, string] {
  if (score === null || score === undefined) return ["점수 없음", "갈등 뉴스가 적어 점수를 내지 않습니다"];
  if (score >= HIGH_RISK) return ["평소보다 크게 많음", "갈등 뉴스가 평소보다 크게 늘었습니다"];
  if (score >= TENSION) return ["평소보다 많음", "갈등 뉴스가 평소보다 조금 늘었습니다"];
  return ["평소 수준", "갈등 뉴스가 평소와 비슷합니다"];
}

/** 바늘 위치(막대 왼쪽에서 %). 0 미만은 0, 150 초과는 150 자리. 점수 없음은 0 */
export const needlePercent = (score: number | null | undefined) =>
  (Math.max(0, Math.min(GAUGE_MAX, score ?? 0)) / GAUGE_MAX) * 100;

/** YYYY-MM-DD 의 days 일 전 날짜(YYYY-MM-DD) */
export const daysBefore = (date: string, days: number) => new Date(Date.parse(date) - days * DAY_MS).toISOString().slice(0, 10);

/** "2026-12-01" → "12월 1일 기준" */
export const asOf = (date: string) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일 기준`;

/** 소수 첫째 자리까지 부호: +12.3 / −8.0 / 0.0 (빼기 기호는 U+2212, 반올림 뒤 0 이면 부호 없음) */
export function signed(v: number): string {
  const r = Math.round(v * 10) / 10;
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(r).toFixed(1)}`;
}

type IndexPoint = { date: string; blended: number | null; weekly: number | null };
// 종합이 없으면 일별 7일(홈 점수 숫자와 같은 대체)
const valueOf = (p: IndexPoint) => p.blended ?? p.weekly;

/** 마지막 날짜부터 days 일(그날 포함) 종합 값. 빈 값은 뺀다 */
export function recentValues(points: IndexPoint[], days = 90): number[] {
  const last = points.at(-1)?.date;
  if (!last) return [];
  const since = daysBefore(last, days - 1);
  return points.filter((p) => p.date >= since).map(valueOf).filter((v): v is number => v !== null);
}

/** date 의 7일 전 종합 값(분쟁 쌍의 "지난주보다"). 그날 행이나 값이 없으면 null */
export function weekAgoValue(points: IndexPoint[], date: string | undefined): number | null {
  if (!date) return null;
  const day = daysBefore(date, 7);
  const p = points.find((x) => x.date === day);
  return p ? valueOf(p) : null;
}

/** 마지막 날(lastDate)부터 days 일(그날 포함) 사건 중 언급 많은 순 n개 */
export function topEvents<T extends { date: string; mentions: number }>(events: T[], lastDate: string | undefined, n = 3, days = 14): T[] {
  if (!lastDate) return [];
  const since = daysBefore(lastDate, days - 1);
  return events.filter((e) => e.date >= since).sort((a, b) => b.mentions - a.mentions).slice(0, n);
}
