// 백엔드 index_v1 의 등급 문자열과 일치해야 함
export type Grade = "안정" | "긴장" | "고위험" | "전쟁 중";

export const HIGH_RISK = 100;
export const TENSION = 50;

// 색은 globals.css 의 --grade-* 토큰
export const GRADE_STYLE: Record<Grade, { text: string; badge: string }> = {
  안정: { text: "text-grade-calm", badge: "bg-grade-calm-badge/15 text-grade-calm-fg ring-grade-calm-badge/30" },
  긴장: { text: "text-grade-tension", badge: "bg-grade-tension-badge/15 text-grade-tension-fg ring-grade-tension-badge/30" },
  고위험: { text: "text-grade-high", badge: "bg-grade-high-badge/15 text-grade-high-fg ring-grade-high-badge/30" },
  "전쟁 중": { text: "text-grade-war", badge: "bg-grade-war-badge/20 text-grade-war-fg ring-grade-war-badge/40" },
};
