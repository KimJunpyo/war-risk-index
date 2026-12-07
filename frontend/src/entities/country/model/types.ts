import type { Grade, LiveScore } from "@/shared/lib";

// 백엔드 build_country_index 의 상태 문자열과 일치해야 함
export type CountryStatus = "전쟁 중" | "내전 중" | "무력 충돌" | "휴전·소강" | "잦은 국방 이슈";

/** 백엔드 travel_advisory.by_iso3 와 일치. 영국 FCDO 단계는 alert_status 를 1~4로 자체 환산한 값 */
/** 외교부 일부 지역 경보의 summary 머리말 (백엔드 travel_advisory.MOFA_PARTIAL 과 일치) */
export const MOFA_PARTIAL = "일부 지역";

export interface Advisory {
  source: "kr_mofa" | "us_state" | "uk_fcdo";
  name: string; // 출처 표시명 (예: 미 국무부)
  level: number;
  max_level: number;
  label: string;
  date: string | null;
  summary: string | null;
  url: string | null;
}

export interface Country {
  code: string; // GDELT(CAMEO) 국가 코드
  iso2: string;
  numeric: string; // ISO 3166 숫자 코드 = world-atlas 지도 id
  latest: {
    date: string;
    daily: number | null;
    weekly: number | null; // v1 (GDELT 1.0) 7일
    v2_weekly: number | null; // v2 (GDELT 2.0) 7일
    blended: number | null; // 종합 (v1·v2 가중 결합)
    grade: Grade | null;
  };
  week_ago: { date: string; blended: number | null } | null; // latest.date − 7일 종합 (그 날 행이 없으면 null)
  live: LiveScore | null;
  status: CountryStatus | null;
  status_reason: string | null;
  opponents: string[]; // 교전 상대국 ISO alpha-2 (UCDP·등록 전쟁)
  armed_groups: string[]; // 교전 상대 무장단체 (UCDP 원문 이름)
  ucdp: { state_12m: number | null; all_12m: number | null; as_of: string | null };
  advisory: Advisory[]; // 정부 여행경보 (출처별, 점수에는 미반영)
  pairs: string[];
  wars: { start: string; end: string | null; pair: string }[];
  low_mentions: boolean | null; // 최근 1년 하루 평균 언급이 기준 미만(판정은 build_country_index). 열이 생기기 전 데이터면 null
}

// color: 상태 색(CSS 변수). #148 부터 지도·가이드 범례는 이 색 대신 빨간 점(--alarm, map-color.ts)을 쓴다, badge: 상태 배지 클래스. 색은 globals.css 의 --status-* 토큰
export const STATUS_STYLE: Record<CountryStatus, { color: string; badge: string }> = {
  "전쟁 중": { color: "var(--status-war)", badge: "bg-status-war-badge/20 text-status-war-fg ring-status-war-badge/40" },
  "내전 중": { color: "var(--status-civil-war)", badge: "bg-status-civil-war-badge/20 text-status-civil-war-fg ring-status-civil-war-badge/40" },
  "무력 충돌": { color: "var(--status-armed-clash)", badge: "bg-status-armed-clash-badge/15 text-status-armed-clash-fg ring-status-armed-clash-badge/30" },
  "휴전·소강": { color: "var(--status-ceasefire)", badge: "bg-status-ceasefire-badge/15 text-status-ceasefire-fg ring-status-ceasefire-badge/30" },
  "잦은 국방 이슈": { color: "var(--status-defense-issue)", badge: "bg-status-defense-issue-badge/15 text-status-defense-issue-fg ring-status-defense-issue-badge/30" },
};
