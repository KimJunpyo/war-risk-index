import type { CivilAlert } from "@/entities/guide";

// 경보 이름 색(1-1 경보별 토큰). 경보 상세(1-5)가 쓴다.
// Tailwind 는 소스에 적힌 클래스만 만들므로 id 로 조립하지 않고 글자 그대로 둔다
export const ALERT_COLOR: Record<CivilAlert["id"], string> = {
  alert: "text-alert-alert",
  "air-raid": "text-alert-air-raid",
  cbr: "text-alert-cbr",
  nuclear: "text-alert-nuclear",
  "all-clear": "text-alert-all-clear",
};

// 첫 화면 경보 목록 줄의 색 띠(#173): 새 토큰 없이 같은 경보 토큰을 바탕으로. 위와 같은 이유로 글자 그대로
export const ALERT_BAND: Record<CivilAlert["id"], string> = {
  alert: "bg-alert-alert",
  "air-raid": "bg-alert-air-raid",
  cbr: "bg-alert-cbr",
  nuclear: "bg-alert-nuclear",
  "all-clear": "bg-alert-all-clear",
};
