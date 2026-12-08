import { expect, test, type Locator, type Page } from "@playwright/test";
import world from "world-atlas/countries-50m.json";
import { STATUS_STYLE, type Country, type CountryStatus } from "../src/entities/country/model/types";
import { API_BASE_URL } from "../src/shared/config/env";
import { GRADE_STYLE, type Grade } from "../src/shared/lib/grade";

// 이슈 #71(1-1) 의미 색 토큰의 다크 값 실측. 토큰 클래스와 원래 팔레트 클래스를 붙인 탐침 요소의 계산값(getComputedStyle 문자열)이
// 같은지 본다. 계산값이 같아야 토큰으로 바꿔도 화면이 바뀌지 않는다. 비교 속성은 글자·배경·테두리(위)·밑줄 색.
// 다크 값만 잰다(시스템 설정을 다크로 흉내 냄). M4(4-4, #90)에서 라이트 값이 들어와 이 검사는 다크 쪽 검사로 남는다.
// 라이트 쪽은 맨 아래 탐침(시스템 설정·data-theme 강제·color-scheme·theme-color 메타)만 보고, 라이트 대비는 contrast.spec.ts 가 잰다.
// Tailwind v4 는 소스에 글자 그대로 있는 클래스만 만들어서 클래스 이름을 조립하지 않고 전체를 적는다.
// 이 파일도 스캔 대상이라(기준 폴더 frontend, .gitignore 경로 제외) 여기 적은 클래스는 개발·배포 CSS 에 함께 들어간다.
// 소스 쪽 계약(토큰 정의·Panel·SegmentedControl 팔레트 색 0건)은 tests/test_m13_tokens.py
// #141(홈 개편 Q1 가, 명세 변경): 바탕·면·글자·선 토큰은 시안 값으로 바꿔 "원래 클래스와 같다" 계약이 끝났다.
// 그 토큰들의 짝은 원래 팔레트 클래스 대신 새 값표(globals.css 다크 :root 의 hex)를 임의 값 클래스로 적는다. 나머지 짝은 그대로다.
// 라이트 값표·모서리(radius 0)도 아래에서 잰다.

// [토큰 클래스, 원래 클래스]. 두 목록은 같은 순서(글자·배경·테두리·밑줄)로 쓴다.
// 이슈 표 24개 + track(SegmentedControl 바탕)·selected(선택된 버튼 바탕)·error(StatusText 오류 문구)
// + 4-1(#87): page-glow(body 배경 빛)·pill·live-on·live-stale·card-hover·card-selected·line-selected·delta-up·delta-down
// + 4-3(#89): checkbox·backdrop·chip-strong·case-*(과거 사례).
// tests/test_m13_tokens.py TOKENS 와 같은 목록
const TOKENS: [token: string, original: string][] = [
  ["text-page bg-page border-page decoration-page", "text-background bg-background border-background decoration-background"],
  ["text-fg-strong bg-fg-strong border-fg-strong decoration-fg-strong", "text-[#f5f7f9] bg-[#f5f7f9] border-[#f5f7f9] decoration-[#f5f7f9]"],
  ["text-fg-bright bg-fg-bright border-fg-bright decoration-fg-bright", "text-[#edf1f4] bg-[#edf1f4] border-[#edf1f4] decoration-[#edf1f4]"],
  ["text-fg bg-fg border-fg decoration-fg", "text-[#e5e7eb] bg-[#e5e7eb] border-[#e5e7eb] decoration-[#e5e7eb]"],
  ["text-fg-soft bg-fg-soft border-fg-soft decoration-fg-soft", "text-[#c3cbd3] bg-[#c3cbd3] border-[#c3cbd3] decoration-[#c3cbd3]"],
  ["text-fg-muted bg-fg-muted border-fg-muted decoration-fg-muted", "text-[#a8b3bd] bg-[#a8b3bd] border-[#a8b3bd] decoration-[#a8b3bd]"],
  ["text-link-line bg-link-line border-link-line decoration-link-line", "text-[#6b7783] bg-[#6b7783] border-[#6b7783] decoration-[#6b7783]"],
  ["text-surface bg-surface border-surface decoration-surface", "text-[#161e26] bg-[#161e26] border-[#161e26] decoration-[#161e26]"],
  ["text-surface-inner bg-surface-inner border-surface-inner decoration-surface-inner", "text-[#1b242d] bg-[#1b242d] border-[#1b242d] decoration-[#1b242d]"],
  ["text-surface-hover bg-surface-hover border-surface-hover decoration-surface-hover", "text-white/10 bg-white/10 border-white/10 decoration-white/10"],
  ["text-field bg-field border-field decoration-field", "text-[#111820] bg-[#111820] border-[#111820] decoration-[#111820]"],
  ["text-overlay bg-overlay border-overlay decoration-overlay", "text-[#161e26] bg-[#161e26] border-[#161e26] decoration-[#161e26]"],
  ["text-line bg-line border-line decoration-line", "text-[#2f3a45] bg-[#2f3a45] border-[#2f3a45] decoration-[#2f3a45]"],
  ["text-line-strong bg-line-strong border-line-strong decoration-line-strong", "text-[#46535f] bg-[#46535f] border-[#46535f] decoration-[#46535f]"],
  ["text-line-soft bg-line-soft border-line-soft decoration-line-soft", "text-[#232c35] bg-[#232c35] border-[#232c35] decoration-[#232c35]"],
  ["text-danger bg-danger border-danger decoration-danger", "text-rose-300 bg-rose-300 border-rose-300 decoration-rose-300"],
  ["text-warning bg-warning border-warning decoration-warning", "text-amber-300 bg-amber-300 border-amber-300 decoration-amber-300"],
  ["text-success bg-success border-success decoration-success", "text-emerald-300 bg-emerald-300 border-emerald-300 decoration-emerald-300"],
  ["text-info bg-info border-info decoration-info", "text-sky-300 bg-sky-300 border-sky-300 decoration-sky-300"],
  ["text-alert-alert bg-alert-alert border-alert-alert decoration-alert-alert", "text-amber-300 bg-amber-300 border-amber-300 decoration-amber-300"],
  ["text-alert-air-raid bg-alert-air-raid border-alert-air-raid decoration-alert-air-raid", "text-red-300 bg-red-300 border-red-300 decoration-red-300"],
  ["text-alert-cbr bg-alert-cbr border-alert-cbr decoration-alert-cbr", "text-violet-200 bg-violet-200 border-violet-200 decoration-violet-200"],
  ["text-alert-nuclear bg-alert-nuclear border-alert-nuclear decoration-alert-nuclear", "text-fuchsia-300 bg-fuchsia-300 border-fuchsia-300 decoration-fuchsia-300"],
  ["text-alert-all-clear bg-alert-all-clear border-alert-all-clear decoration-alert-all-clear", "text-emerald-300 bg-emerald-300 border-emerald-300 decoration-emerald-300"],
  ["text-track bg-track border-track decoration-track", "text-white/5 bg-white/5 border-white/5 decoration-white/5"],
  ["text-selected bg-selected border-selected decoration-selected", "text-white/15 bg-white/15 border-white/15 decoration-white/15"],
  ["text-error bg-error border-error decoration-error", "text-red-400 bg-red-400 border-red-400 decoration-red-400"],
  // page-glow 는 #141 부터 투명이라 바탕 탐침이 클래스 없는 탐침과 같아 "적용 안 됨"으로 보인다. 아래 "body 배경 그라데이션 빛" 테스트가 잰다
  ["text-pill bg-pill border-pill decoration-pill", "text-white/[0.04] bg-white/[0.04] border-white/[0.04] decoration-white/[0.04]"],
  ["text-live-on bg-live-on border-live-on decoration-live-on", "text-red-500 bg-red-500 border-red-500 decoration-red-500"],
  ["text-live-stale bg-live-stale border-live-stale decoration-live-stale", "text-amber-400 bg-amber-400 border-amber-400 decoration-amber-400"],
  ["text-card-hover bg-card-hover border-card-hover decoration-card-hover", "text-white/[0.05] bg-white/[0.05] border-white/[0.05] decoration-white/[0.05]"],
  ["text-card-selected bg-card-selected border-card-selected decoration-card-selected", "text-white/[0.08] bg-white/[0.08] border-white/[0.08] decoration-white/[0.08]"],
  ["text-line-selected bg-line-selected border-line-selected decoration-line-selected", "text-white/30 bg-white/30 border-white/30 decoration-white/30"],
  ["text-delta-up bg-delta-up border-delta-up decoration-delta-up", "text-rose-300 bg-rose-300 border-rose-300 decoration-rose-300"],
  ["text-delta-down bg-delta-down border-delta-down decoration-delta-down", "text-sky-300 bg-sky-300 border-sky-300 decoration-sky-300"],
  ["text-checkbox bg-checkbox border-checkbox decoration-checkbox", "text-neutral-400 bg-neutral-400 border-neutral-400 decoration-neutral-400"],
  ["text-backdrop bg-backdrop border-backdrop decoration-backdrop", "text-black/70 bg-black/70 border-black/70 decoration-black/70"],
  ["text-chip-strong bg-chip-strong border-chip-strong decoration-chip-strong", "text-white/10 bg-white/10 border-white/10 decoration-white/10"],
  ["text-case-now-bar bg-case-now-bar border-case-now-bar decoration-case-now-bar", "text-white bg-white border-white decoration-white"],
  ["text-case-war-bar bg-case-war-bar border-case-war-bar decoration-case-war-bar", "text-rose-400 bg-rose-400 border-rose-400 decoration-rose-400"],
  ["text-case-calm-bar bg-case-calm-bar border-case-calm-bar decoration-case-calm-bar", "text-sky-400 bg-sky-400 border-sky-400 decoration-sky-400"],
  ["text-case-war-badge bg-case-war-badge border-case-war-badge decoration-case-war-badge", "text-rose-500 bg-rose-500 border-rose-500 decoration-rose-500"],
  ["text-case-war-fg bg-case-war-fg border-case-war-fg decoration-case-war-fg", "text-rose-300 bg-rose-300 border-rose-300 decoration-rose-300"],
  ["text-case-calm-badge bg-case-calm-badge border-case-calm-badge decoration-case-calm-badge", "text-sky-500 bg-sky-500 border-sky-500 decoration-sky-500"],
  ["text-case-calm-fg bg-case-calm-fg border-case-calm-fg decoration-case-calm-fg", "text-sky-300 bg-sky-300 border-sky-300 decoration-sky-300"],
  ["text-case-same bg-case-same border-case-same decoration-case-same", "text-amber-500 bg-amber-500 border-amber-500 decoration-amber-500"],
  // #141 새 토큰(시안 강조색)
  ["text-accent bg-accent border-accent decoration-accent", "text-[#8eb2e8] bg-[#8eb2e8] border-[#8eb2e8] decoration-[#8eb2e8]"],
  ["text-signal bg-signal border-signal decoration-signal", "text-[#e8590c] bg-[#e8590c] border-[#e8590c] decoration-[#e8590c]"],
  ["text-signal-strong bg-signal-strong border-signal-strong decoration-signal-strong", "text-[#c2410c] bg-[#c2410c] border-[#c2410c] decoration-[#c2410c]"],
  ["text-safe bg-safe border-safe decoration-safe", "text-[#4cc38a] bg-[#4cc38a] border-[#4cc38a] decoration-[#4cc38a]"],
  ["text-alarm bg-alarm border-alarm decoration-alarm", "text-[#f47a6a] bg-[#f47a6a] border-[#f47a6a] decoration-[#f47a6a]"],
];
// #141 라이트 값표(시안 hex, 설계 7절). 바탕·종이·글자·흐린 글자·선·옅은 칸과 새 토큰
const LIGHT_TOKENS: [token: string, original: string][] = [
  ["text-page bg-page border-page decoration-page", "text-[#eef0f2] bg-[#eef0f2] border-[#eef0f2] decoration-[#eef0f2]"],
  ["text-surface bg-surface border-surface decoration-surface", "text-[#ffffff] bg-[#ffffff] border-[#ffffff] decoration-[#ffffff]"],
  ["text-fg bg-fg border-fg decoration-fg", "text-[#15212b] bg-[#15212b] border-[#15212b] decoration-[#15212b]"],
  ["text-fg-strong bg-fg-strong border-fg-strong decoration-fg-strong", "text-[#15212b] bg-[#15212b] border-[#15212b] decoration-[#15212b]"],
  ["text-fg-muted bg-fg-muted border-fg-muted decoration-fg-muted", "text-[#55616b] bg-[#55616b] border-[#55616b] decoration-[#55616b]"],
  ["text-line bg-line border-line decoration-line", "text-[#c9ced3] bg-[#c9ced3] border-[#c9ced3] decoration-[#c9ced3]"],
  ["text-surface-inner bg-surface-inner border-surface-inner decoration-surface-inner", "text-[#f1f3f5] bg-[#f1f3f5] border-[#f1f3f5] decoration-[#f1f3f5]"],
  ["text-accent bg-accent border-accent decoration-accent", "text-[#1b3a6b] bg-[#1b3a6b] border-[#1b3a6b] decoration-[#1b3a6b]"],
  ["text-signal bg-signal border-signal decoration-signal", "text-[#e8590c] bg-[#e8590c] border-[#e8590c] decoration-[#e8590c]"],
  ["text-signal-strong bg-signal-strong border-signal-strong decoration-signal-strong", "text-[#c2410c] bg-[#c2410c] border-[#c2410c] decoration-[#c2410c]"],
  ["text-safe bg-safe border-safe decoration-safe", "text-[#1e7a46] bg-[#1e7a46] border-[#1e7a46] decoration-[#1e7a46]"],
  ["text-alarm bg-alarm border-alarm decoration-alarm", "text-[#b42318] bg-[#b42318] border-[#b42318] decoration-[#b42318]"],
];
// 이슈 #88(4-2) 데이터 시각화 토큰. 원래 값이 TS hex 였던 토큰은 임의 값 클래스(text-[#e879f9])와 비교한다.
// tests/test_m16_dataviz_tokens.py DATAVIZ_TOKENS 와 같은 목록(globals.css "데이터 시각화 색 토큰" 블록 순서)
const DATAVIZ_TOKENS: [token: string, original: string][] = [
  ["text-grade-calm bg-grade-calm border-grade-calm decoration-grade-calm", "text-emerald-400 bg-emerald-400 border-emerald-400 decoration-emerald-400"],
  ["text-grade-tension bg-grade-tension border-grade-tension decoration-grade-tension", "text-amber-400 bg-amber-400 border-amber-400 decoration-amber-400"],
  ["text-grade-high bg-grade-high border-grade-high decoration-grade-high", "text-red-400 bg-red-400 border-red-400 decoration-red-400"],
  ["text-grade-war bg-grade-war border-grade-war decoration-grade-war", "text-fuchsia-400 bg-fuchsia-400 border-fuchsia-400 decoration-fuchsia-400"],
  ["text-grade-calm-fg bg-grade-calm-fg border-grade-calm-fg decoration-grade-calm-fg", "text-emerald-300 bg-emerald-300 border-emerald-300 decoration-emerald-300"],
  ["text-grade-tension-fg bg-grade-tension-fg border-grade-tension-fg decoration-grade-tension-fg", "text-amber-300 bg-amber-300 border-amber-300 decoration-amber-300"],
  ["text-grade-high-fg bg-grade-high-fg border-grade-high-fg decoration-grade-high-fg", "text-red-300 bg-red-300 border-red-300 decoration-red-300"],
  ["text-grade-war-fg bg-grade-war-fg border-grade-war-fg decoration-grade-war-fg", "text-fuchsia-200 bg-fuchsia-200 border-fuchsia-200 decoration-fuchsia-200"],
  ["text-grade-calm-badge bg-grade-calm-badge border-grade-calm-badge decoration-grade-calm-badge", "text-emerald-500 bg-emerald-500 border-emerald-500 decoration-emerald-500"],
  ["text-grade-tension-badge bg-grade-tension-badge border-grade-tension-badge decoration-grade-tension-badge", "text-amber-500 bg-amber-500 border-amber-500 decoration-amber-500"],
  ["text-grade-high-badge bg-grade-high-badge border-grade-high-badge decoration-grade-high-badge", "text-red-500 bg-red-500 border-red-500 decoration-red-500"],
  ["text-grade-war-badge bg-grade-war-badge border-grade-war-badge decoration-grade-war-badge", "text-fuchsia-500 bg-fuchsia-500 border-fuchsia-500 decoration-fuchsia-500"],
  ["text-status-war bg-status-war border-status-war decoration-status-war", "text-[#e879f9] bg-[#e879f9] border-[#e879f9] decoration-[#e879f9]"],
  ["text-status-civil-war bg-status-civil-war border-status-civil-war decoration-status-civil-war", "text-[#a78bfa] bg-[#a78bfa] border-[#a78bfa] decoration-[#a78bfa]"],
  ["text-status-armed-clash bg-status-armed-clash border-status-armed-clash decoration-status-armed-clash", "text-[#fb7185] bg-[#fb7185] border-[#fb7185] decoration-[#fb7185]"],
  ["text-status-ceasefire bg-status-ceasefire border-status-ceasefire decoration-status-ceasefire", "text-[#38bdf8] bg-[#38bdf8] border-[#38bdf8] decoration-[#38bdf8]"],
  ["text-status-defense-issue bg-status-defense-issue border-status-defense-issue decoration-status-defense-issue", "text-[#fb923c] bg-[#fb923c] border-[#fb923c] decoration-[#fb923c]"],
  ["text-status-war-fg bg-status-war-fg border-status-war-fg decoration-status-war-fg", "text-fuchsia-200 bg-fuchsia-200 border-fuchsia-200 decoration-fuchsia-200"],
  ["text-status-civil-war-fg bg-status-civil-war-fg border-status-civil-war-fg decoration-status-civil-war-fg", "text-violet-200 bg-violet-200 border-violet-200 decoration-violet-200"],
  ["text-status-armed-clash-fg bg-status-armed-clash-fg border-status-armed-clash-fg decoration-status-armed-clash-fg", "text-rose-300 bg-rose-300 border-rose-300 decoration-rose-300"],
  ["text-status-ceasefire-fg bg-status-ceasefire-fg border-status-ceasefire-fg decoration-status-ceasefire-fg", "text-sky-300 bg-sky-300 border-sky-300 decoration-sky-300"],
  ["text-status-defense-issue-fg bg-status-defense-issue-fg border-status-defense-issue-fg decoration-status-defense-issue-fg", "text-orange-300 bg-orange-300 border-orange-300 decoration-orange-300"],
  ["text-status-war-badge bg-status-war-badge border-status-war-badge decoration-status-war-badge", "text-fuchsia-500 bg-fuchsia-500 border-fuchsia-500 decoration-fuchsia-500"],
  ["text-status-civil-war-badge bg-status-civil-war-badge border-status-civil-war-badge decoration-status-civil-war-badge", "text-violet-500 bg-violet-500 border-violet-500 decoration-violet-500"],
  ["text-status-armed-clash-badge bg-status-armed-clash-badge border-status-armed-clash-badge decoration-status-armed-clash-badge", "text-rose-500 bg-rose-500 border-rose-500 decoration-rose-500"],
  ["text-status-ceasefire-badge bg-status-ceasefire-badge border-status-ceasefire-badge decoration-status-ceasefire-badge", "text-sky-500 bg-sky-500 border-sky-500 decoration-sky-500"],
  ["text-status-defense-issue-badge bg-status-defense-issue-badge border-status-defense-issue-badge decoration-status-defense-issue-badge", "text-orange-500 bg-orange-500 border-orange-500 decoration-orange-500"],
  ["text-map-bg bg-map-bg border-map-bg decoration-map-bg", "text-[#05080e] bg-[#05080e] border-[#05080e] decoration-[#05080e]"],
  ["text-map-ocean-center bg-map-ocean-center border-map-ocean-center decoration-map-ocean-center", "text-[#0f1e33] bg-[#0f1e33] border-[#0f1e33] decoration-[#0f1e33]"],
  ["text-map-ocean-edge bg-map-ocean-edge border-map-ocean-edge decoration-map-ocean-edge", "text-[#060a12] bg-[#060a12] border-[#060a12] decoration-[#060a12]"],
  ["text-map-sphere bg-map-sphere border-map-sphere decoration-map-sphere", "text-[#1d3554] bg-[#1d3554] border-[#1d3554] decoration-[#1d3554]"],
  ["text-map-graticule bg-map-graticule border-map-graticule decoration-map-graticule", "text-[#ffffff] bg-[#ffffff] border-[#ffffff] decoration-[#ffffff]"],
  ["text-map-highlight bg-map-highlight border-map-highlight decoration-map-highlight", "text-[#ffffff] bg-[#ffffff] border-[#ffffff] decoration-[#ffffff]"],
  ["text-map-border bg-map-border border-map-border decoration-map-border", "text-[#0a0f18] bg-[#0a0f18] border-[#0a0f18] decoration-[#0a0f18]"],
  // #148(명세 변경): 점수 없음·점수 기준점(0·50·75·100·150)은 시안 계열 다크 값
  ["text-map-no-data bg-map-no-data border-map-no-data decoration-map-no-data", "text-[#141b26] bg-[#141b26] border-[#141b26] decoration-[#141b26]"],
  ["text-map-score-0 bg-map-score-0 border-map-score-0 decoration-map-score-0", "text-[#2a3440] bg-[#2a3440] border-[#2a3440] decoration-[#2a3440]"],
  ["text-map-score-50 bg-map-score-50 border-map-score-50 decoration-map-score-50", "text-[#3d4a57] bg-[#3d4a57] border-[#3d4a57] decoration-[#3d4a57]"],
  ["text-map-score-75 bg-map-score-75 border-map-score-75 decoration-map-score-75", "text-[#a3683a] bg-[#a3683a] border-[#a3683a] decoration-[#a3683a]"],
  ["text-map-score-100 bg-map-score-100 border-map-score-100 decoration-map-score-100", "text-[#e8590c] bg-[#e8590c] border-[#e8590c] decoration-[#e8590c]"],
  ["text-map-score-150 bg-map-score-150 border-map-score-150 decoration-map-score-150", "text-[#ff9a5c] bg-[#ff9a5c] border-[#ff9a5c] decoration-[#ff9a5c]"],
  ["text-map-label bg-map-label border-map-label decoration-map-label", "text-[#e5e7eb] bg-[#e5e7eb] border-[#e5e7eb] decoration-[#e5e7eb]"],
  ["text-map-label-muted bg-map-label-muted border-map-label-muted decoration-map-label-muted", "text-[#9ca3af] bg-[#9ca3af] border-[#9ca3af] decoration-[#9ca3af]"],
  ["text-map-tooltip bg-map-tooltip border-map-tooltip decoration-map-tooltip", "text-neutral-900 bg-neutral-900 border-neutral-900 decoration-neutral-900"],
  ["text-map-control bg-map-control border-map-control decoration-map-control", "text-neutral-900 bg-neutral-900 border-neutral-900 decoration-neutral-900"],
  ["text-map-control-hover bg-map-control-hover border-map-control-hover decoration-map-control-hover", "text-neutral-800 bg-neutral-800 border-neutral-800 decoration-neutral-800"],
  ["text-chart-war bg-chart-war border-chart-war decoration-chart-war", "text-[#e879f9] bg-[#e879f9] border-[#e879f9] decoration-[#e879f9]"],
  ["text-chart-high bg-chart-high border-chart-high decoration-chart-high", "text-[#f87171] bg-[#f87171] border-[#f87171] decoration-[#f87171]"],
  ["text-chart-grid bg-chart-grid border-chart-grid decoration-chart-grid", "text-[#ffffff] bg-[#ffffff] border-[#ffffff] decoration-[#ffffff]"],
  ["text-chart-daily bg-chart-daily border-chart-daily decoration-chart-daily", "text-[#94a3b8] bg-[#94a3b8] border-[#94a3b8] decoration-[#94a3b8]"],
  ["text-chart-weekly bg-chart-weekly border-chart-weekly decoration-chart-weekly", "text-[#60a5fa] bg-[#60a5fa] border-[#60a5fa] decoration-[#60a5fa]"],
  ["text-chart-blended bg-chart-blended border-chart-blended decoration-chart-blended", "text-[#fbbf24] bg-[#fbbf24] border-[#fbbf24] decoration-[#fbbf24]"],
  ["text-chart-cursor bg-chart-cursor border-chart-cursor decoration-chart-cursor", "text-[#fff] bg-[#fff] border-[#fff] decoration-[#fff]"],
  ["text-chart-war-key bg-chart-war-key border-chart-war-key decoration-chart-war-key", "text-fuchsia-400 bg-fuchsia-400 border-fuchsia-400 decoration-fuchsia-400"],
  ["text-chart-high-key bg-chart-high-key border-chart-high-key decoration-chart-high-key", "text-red-400 bg-red-400 border-red-400 decoration-red-400"],
  ["text-chart-daily-key bg-chart-daily-key border-chart-daily-key decoration-chart-daily-key", "text-slate-400 bg-slate-400 border-slate-400 decoration-slate-400"],
  ["text-chart-weekly-key bg-chart-weekly-key border-chart-weekly-key decoration-chart-weekly-key", "text-blue-400 bg-blue-400 border-blue-400 decoration-blue-400"],
  ["text-chart-blended-key bg-chart-blended-key border-chart-blended-key decoration-chart-blended-key", "text-amber-400 bg-amber-400 border-amber-400 decoration-amber-400"],
  ["text-catalyst-bar bg-catalyst-bar border-catalyst-bar decoration-catalyst-bar", "text-orange-400 bg-orange-400 border-orange-400 decoration-orange-400"],
  ["text-catalyst-bar-hover bg-catalyst-bar-hover border-catalyst-bar-hover decoration-catalyst-bar-hover", "text-orange-300 bg-orange-300 border-orange-300 decoration-orange-300"],
  ["text-catalyst-ultimatum-badge bg-catalyst-ultimatum-badge border-catalyst-ultimatum-badge decoration-catalyst-ultimatum-badge", "text-[#f47a6a] bg-[#f47a6a] border-[#f47a6a] decoration-[#f47a6a]"],
  ["text-catalyst-ultimatum-fg bg-catalyst-ultimatum-fg border-catalyst-ultimatum-fg decoration-catalyst-ultimatum-fg", "text-[#f47a6a] bg-[#f47a6a] border-[#f47a6a] decoration-[#f47a6a]"],
  ["text-catalyst-threat-badge bg-catalyst-threat-badge border-catalyst-threat-badge decoration-catalyst-threat-badge", "text-[#e8590c] bg-[#e8590c] border-[#e8590c] decoration-[#e8590c]"],
  ["text-catalyst-threat-fg bg-catalyst-threat-fg border-catalyst-threat-fg decoration-catalyst-threat-fg", "text-orange-300 bg-orange-300 border-orange-300 decoration-orange-300"],
  ["text-catalyst-show-of-force-badge bg-catalyst-show-of-force-badge border-catalyst-show-of-force-badge decoration-catalyst-show-of-force-badge", "text-[#8eb2e8] bg-[#8eb2e8] border-[#8eb2e8] decoration-[#8eb2e8]"],
  ["text-catalyst-show-of-force-fg bg-catalyst-show-of-force-fg border-catalyst-show-of-force-fg decoration-catalyst-show-of-force-fg", "text-[#8eb2e8] bg-[#8eb2e8] border-[#8eb2e8] decoration-[#8eb2e8]"],
  ["text-band-extreme bg-band-extreme border-band-extreme decoration-band-extreme", "text-fuchsia-300 bg-fuchsia-300 border-fuchsia-300 decoration-fuchsia-300"],
  ["text-band-high bg-band-high border-band-high decoration-band-high", "text-red-300 bg-red-300 border-red-300 decoration-red-300"],
  ["text-band-tension bg-band-tension border-band-tension decoration-band-tension", "text-amber-300 bg-amber-300 border-amber-300 decoration-amber-300"],
  ["text-band-calm bg-band-calm border-band-calm decoration-band-calm", "text-emerald-300 bg-emerald-300 border-emerald-300 decoration-emerald-300"],
  ["text-chip bg-chip border-chip decoration-chip", "text-white/5 bg-white/5 border-white/5 decoration-white/5"],
  ["text-row-hover bg-row-hover border-row-hover decoration-row-hover", "text-white/5 bg-white/5 border-white/5 decoration-white/5"],
  ["text-row-selected bg-row-selected border-row-selected decoration-row-selected", "text-white/10 bg-white/10 border-white/10 decoration-white/10"],
];
// 투명도 수식어를 붙여 쓰는 곳(바꾸기 전 클래스와 짝). 등급·상태 배지는 아래 "등급·상태 배지" 테스트가 소스 상수째 잰다
const DATAVIZ_MODIFIED: [token: string, original: string][] = [
  // #144: 종류 배지(-badge/15)는 표식 사각형(불투명)으로 바뀌어 짝을 뺐다
  ["bg-catalyst-bar/60", "bg-orange-400/60"],
  ["bg-chart-daily-key/40 bg-chart-war-key/30 bg-map-tooltip/95 bg-map-control/80",
    "bg-slate-400/40 bg-fuchsia-400/30 bg-neutral-900/95 bg-neutral-900/80"],
];
// 4-3(#89) 투명도 수식어를 붙여 쓰는 곳(바꾸기 전 클래스와 짝).
// #141: bg-overlay/95 짝은 뺐다. overlay 값이 hex 가 되어 짝을 hex 임의 값으로 적으면 Tailwind 가 빌드 때 lab() 으로 바꿔
// 계산값 문자열(토큰 쪽은 oklab())이 달라진다. overlay 값은 TOKENS 가, 투명도 수식어 동작은 나머지 짝이 잰다
const WIDGET_MODIFIED: [token: string, original: string][] = [
  // #144: bg-catalyst-ultimatum-badge/10 짝은 뺐다. 값이 hex(--alarm)가 되어 bg-overlay/95 와 같은 이유(lab() ≠ oklab())로 짝을 적을 수 없다
  ["bg-case-war-bar/70 bg-case-calm-bar/70",
    "bg-rose-400/70 bg-sky-400/70"],
  ["bg-case-same/10 border-case-same/30 bg-case-war-badge/15 border-case-war-badge/30 bg-case-calm-badge/15 border-case-calm-badge/30",
    "bg-amber-500/10 border-amber-500/30 bg-rose-500/15 border-rose-500/30 bg-sky-500/15 border-sky-500/30"],
];
const PROPS = ["color", "background-color", "border-top-color", "text-decoration-color"];
// 탐침을 담는 상자의 글자 색. 어떤 토큰 값과도 달라서 클래스 없는 탐침의 글자·테두리·밑줄 색(currentcolor)이 토큰 값과 겹치지 않는다
const CONTROL_COLOR = "rgb(1, 2, 3)";

/** 브라우저 안에서 실행: 클래스 하나만 붙인 탐침마다 props 계산값을 읽는다. control 은 클래스 없는 탐침.
 *  글자 색 클래스를 테두리·밑줄 클래스와 한 요소에 두면, 테두리·밑줄 토큰이 없어도 currentcolor(글자 색)로 같게 나와 헛통과한다 */
function computedInPage({ classes, props, color }: { classes: string[]; props: string[]; color: string }) {
  const box = document.body.appendChild(document.createElement("div"));
  box.style.color = color;
  const read = (cls: string) => {
    const el = box.appendChild(document.createElement("span"));
    el.className = cls;
    el.textContent = "probe";
    const cs = getComputedStyle(el);
    return props.map((p) => cs.getPropertyValue(p));
  };
  const out = { control: read(""), values: Object.fromEntries(classes.map((c) => [c, read(c)])) };
  box.remove();
  return out;
}

// M4 에서 시스템 설정(prefers-color-scheme)을 따르게 되므로 다크를 흉내 내 다크 값을 잰다
test.use({ colorScheme: "dark" });

/** rows 의 [토큰 클래스, 원래 클래스] 쌍마다 PROPS 계산값이 같은지 본다(헛통과 막기 포함) */
async function expectSameAsOriginal(page: Page, rows: [token: string, original: string][]) {
  const pairs = rows.flatMap(([token, original]) => {
    const o = original.split(" ");
    return token.split(" ").map((t, i) => [t, o[i]]);
  });
  const { control, values } = await page.evaluate(computedInPage, { classes: pairs.flat(), props: PROPS, color: CONTROL_COLOR });
  // 계산값이 클래스 없는 탐침과 모두 같으면 적용되지 않은 클래스(CSS 에 없거나 변수 값이 무효)
  const unapplied = (cls: string) => values[cls].every((v, i) => v === control[i]);
  // 헛통과 막기: 원래 클래스까지 없으면 토큰 클래스가 없을 때 둘 다 기본값이라 같게 나온다
  expect(pairs.map(([, o]) => o).filter(unapplied), "적용되지 않은 원래 클래스(Tailwind 가 이 파일을 스캔하는지 확인)").toEqual([]);
  expect.soft(pairs.map(([t]) => t).filter(unapplied), "적용되지 않은 토큰 클래스(CSS 에 없거나 변수 값이 무효)").toEqual([]);
  const diffs = pairs.filter(([t]) => !unapplied(t)).flatMap(([t, o]) => PROPS.flatMap((p, i) =>
    values[t][i] === values[o][i] ? [] : [`${t} / ${o} · ${p}: ${values[t][i]} ≠ ${values[o][i]}`]));
  expect.soft(diffs, "계산값이 다른 쌍(토큰 / 원래 · 속성: 토큰 값 ≠ 원래 값)").toEqual([]);
}

test("토큰 클래스의 다크 계산값 = 원래 팔레트 클래스·#141 값표(글자·배경·테두리·밑줄 색)", async ({ page }) => {
  await page.goto("/");
  await page.locator("main").waitFor();
  await expectSameAsOriginal(page, [...TOKENS, ...WIDGET_MODIFIED]);
});

test.describe("라이트 값표(#141)", () => {
  test.use({ colorScheme: "light" });
  test("토큰 클래스의 라이트 계산값 = 시안 hex, body 바탕·글자와 Panel 면", async ({ page }) => {
    await page.goto("/");
    await page.locator("main").waitFor();
    await expectSameAsOriginal(page, LIGHT_TOKENS);
    // 공용 Panel(shared/ui Panel.tsx)은 section.bg-surface. 데이터를 받은 뒤 그려진다
    const panel = page.locator("main section.bg-surface").first();
    await panel.waitFor({ timeout: DATA_TIMEOUT_MS });
    const look = await page.evaluate(() => ({
      bg: getComputedStyle(document.body).backgroundColor,
      color: getComputedStyle(document.body).color,
    }));
    expect(look).toEqual({ bg: "rgb(238, 240, 242)", color: "rgb(21, 33, 43)" });
    expect(await panel.evaluate((e) => getComputedStyle(e).backgroundColor), "Panel 면").toBe("rgb(255, 255, 255)");
  });
});

// #141 모서리: rounded-xs~4xl·rounded 를 0 으로 덮어써 Panel·버튼·입력 칸·배지가 각지다. rounded-full(점·고리)만 둥글다.
// 화면의 모든 요소를 보고, 계산된 모서리가 0 이 아닌 요소는 rounded-full 을 단 것뿐이어야 한다
const RADIUS_PATHS = ["/", "/countries/UKR", "/emergency"];
for (const path of RADIUS_PATHS) {
  test(`모서리 0(rounded-full 만 둥긂): ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.locator("main").waitFor();
    await expect(page.getByText("불러오는 중")).toHaveCount(0, { timeout: DATA_TIMEOUT_MS });
    const r = await page.evaluate(() => {
      const els = [...document.querySelectorAll("body *")].filter((e) => !(e instanceof SVGElement));
      const round = (e: Element) => {
        const cs = getComputedStyle(e);
        return [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius]
          .some((v) => parseFloat(v) > 0);
      };
      const full = (e: Element) => e.classList.contains("rounded-full");
      // rounded-full 이 아닌 rounded 계열 클래스(rounded, rounded-lg, rounded-t-sm …)
      const themed = (e: Element) => [...e.classList].some((c) => /^(?:[\w-]+:)*rounded(?:-|$)/.test(c) && !/rounded-(?:full|none)$/.test(c));
      const name = (e: Element) => `${e.tagName.toLowerCase()}.${[...e.classList].join(".")}`.slice(0, 120);
      return {
        rounded: els.filter((e) => round(e) && !full(e)).map(name),
        themed: els.filter(themed).length,
        flatFull: els.filter((e) => full(e) && !round(e) && e.getBoundingClientRect().width > 0).map(name),
        full: els.filter(full).length,
      };
    });
    expect(r.themed, "rounded 계열 클래스를 단 요소(0건이면 헛통과)").toBeGreaterThan(0);
    expect.soft(r.rounded, "모서리가 0 이 아닌 요소(rounded-full 제외)").toEqual([]);
    if (path === "/") expect(r.full, "rounded-full 요소(LIVE 점 등)").toBeGreaterThan(0);
    expect.soft(r.flatFull, "모서리가 0 인 rounded-full 요소").toEqual([]);
  });
}

test("데이터 시각화 토큰의 다크 계산값 = 바꾸기 전 hex·팔레트 값(#88)", async ({ page }) => {
  await page.goto("/");
  await page.locator("main").waitFor();
  await expectSameAsOriginal(page, [...DATAVIZ_TOKENS, ...DATAVIZ_MODIFIED]);
});

// --- #88 요소 계산값: 기대값은 바꾸기 전(52276b9) 소스의 hex·팔레트 값 ---

// 바꾸기 전 등급·상태 배지 클래스(shared/lib/grade.ts GRADE_STYLE, entities/country STATUS_STYLE)
const GRADE_BEFORE: Record<Grade, { text: string; badge: string }> = {
  안정: { text: "text-emerald-400", badge: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30" },
  긴장: { text: "text-amber-400", badge: "bg-amber-500/15 text-amber-300 ring-amber-500/30" },
  고위험: { text: "text-red-400", badge: "bg-red-500/15 text-red-300 ring-red-500/30" },
  "전쟁 중": { text: "text-fuchsia-400", badge: "bg-fuchsia-500/20 text-fuchsia-200 ring-fuchsia-500/40" },
};
const STATUS_BADGE_BEFORE: Record<CountryStatus, string> = {
  "전쟁 중": "bg-fuchsia-500/20 text-fuchsia-200 ring-fuchsia-500/40",
  "내전 중": "bg-violet-500/20 text-violet-200 ring-violet-500/40",
  "무력 충돌": "bg-rose-500/15 text-rose-300 ring-rose-500/30",
  "휴전·소강": "bg-sky-500/15 text-sky-300 ring-sky-500/30",
  "잦은 국방 이슈": "bg-orange-500/15 text-orange-300 ring-orange-500/30",
};
// #148(명세 변경, 설계 5-2): 지도 색은 종합 점수 0·50·75·100·150 기준점(globals.css 다크 --map-score-*)이고,
// 상태 표식은 전쟁 중·내전 중의 빨간 점(다크 --alarm)뿐이다(빗금·다른 상태 점 없음)
const MAP_STOPS: [number, number[]][] = [
  [0, [42, 52, 64]], [50, [61, 74, 87]], [75, [163, 104, 58]], [100, [232, 89, 12]], [150, [255, 154, 92]],
];
const MAP_NO_DATA = "#141b26";
const MAP_DOT = "#f47a6a";
const PING_STATUSES = ["전쟁 중", "내전 중"];
// 바꾸기 전 차트 선 hex(RiskChart): 24시간·일별 7일·종합, 100 기준선
const CHART_BEFORE = { daily: "#94a3b8", weekly: "#60a5fa", blended: "#fbbf24", high: "#f87171" };
const MAP_NAME = "국가별 전쟁 가능성 지수 세계 지도";
const CHART_NAME = "전쟁 가능성 지수 추이";
const GUIDE_BUTTON = "점수 읽는 법";
const KOREA_NUMERIC = "410"; // 첫 화면 기본 선택 나라(점수가 있음)
const DATA_TIMEOUT_MS = 30_000;
// 지도 채움 허용 차: 기대값은 채널을 정수로 반올림하고 color-mix 는 반올림하지 않는다(최대 0.5)
const MIX_TOLERANCE = 0.5 + 1e-6;
// 차트 선은 굵기(stroke-width)로 가린다
const WIDTH_BLENDED = 1.8;
const WIDTH_WEEKLY = 1.6;
const WIDTH_DAILY = 1;
const RING = "ring-1"; // ring 색은 굵기가 있어야 box-shadow 에 나온다

const hexRgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;

/** 지도 점수 색 기대값(점수 → [r,g,b] 정수, 기준점 사이 sRGB 선형 보간) */
function scoreColorExpected(score: number): number[] {
  const v = Math.max(MAP_STOPS[0][0], Math.min(MAP_STOPS.at(-1)![0], score));
  const i = Math.max(0, MAP_STOPS.findIndex(([s]) => s >= v) - 1);
  const [s0, c0] = MAP_STOPS[i];
  const [s1, c1] = MAP_STOPS[Math.min(i + 1, MAP_STOPS.length - 1)];
  const t = s1 === s0 ? 0 : (v - s0) / (s1 - s0);
  return c0.map((c, k) => Math.round(c + (c1[k] - c) * t));
}

/** 계산된 색 문자열(rgb(…) 또는 color-mix 결과 color(srgb …))을 0~255 채널로 */
function channels(color: string): number[] | null {
  const rgb = color.match(/^rgba?\(([\d.]+),?\s*([\d.]+),?\s*([\d.]+)/);
  if (rgb) return rgb.slice(1, 4).map(Number);
  const srgb = color.match(/^color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)/);
  return srgb ? srgb.slice(1, 4).map((v) => Number(v) * 255) : null;
}

async function openHome(page: Page) {
  await page.goto("/");
  await page.locator("main").waitFor();
  await expect(page.getByText("불러오는 중")).toHaveCount(0, { timeout: DATA_TIMEOUT_MS });
}

/** 지도 위 상태 점(퍼지는 고리 뒤의 채운 원) [상태, 계산된 fill] */
const pointerFills = (page: Page) => page.getByRole("img", { name: MAP_NAME }).locator("g[data-status] circle:last-child")
  .evaluateAll((els) => els.map((e) => [e.parentElement!.dataset.status!, getComputedStyle(e).fill] as [string, string]));

test("등급·상태 배지 계산값 = 바꾸기 전 클래스(글자·바탕·테두리 링, #88)", async ({ page }) => {
  await page.goto("/");
  await page.locator("main").waitFor();
  const rows: [string, string][] = [
    ...(Object.keys(GRADE_BEFORE) as Grade[]).flatMap((g): [string, string][] => [
      [GRADE_STYLE[g].text, GRADE_BEFORE[g].text], [`${GRADE_STYLE[g].badge} ${RING}`, `${GRADE_BEFORE[g].badge} ${RING}`]]),
    ...(Object.keys(STATUS_BADGE_BEFORE) as CountryStatus[]).map((s): [string, string] =>
      [`${STATUS_STYLE[s].badge} ${RING}`, `${STATUS_BADGE_BEFORE[s]} ${RING}`]),
  ];
  const props = ["color", "background-color", "box-shadow"];
  const { values } = await page.evaluate(computedInPage, { classes: rows.flat(), props, color: CONTROL_COLOR });
  const diffs = rows.flatMap(([t, o]) => props.flatMap((p, i) =>
    values[t][i] === values[o][i] ? [] : [`${t} / ${o} · ${p}: ${values[t][i]} ≠ ${values[o][i]}`]));
  expect(diffs, "계산값이 다른 배지(지금 / 바꾸기 전 · 속성)").toEqual([]);
});

test("지도 나라 채움·전쟁·내전 점(#148)·차트 선 계산값(#88)", async ({ page }) => {
  const countries: Country[] = await (await page.request.get(`${API_BASE_URL}/api/countries`)).json();
  const korea = countries.find((c) => c.numeric === KOREA_NUMERIC);
  const score = korea?.latest.blended ?? korea?.latest.weekly;
  expect(score, "대한민국 종합 점수").toEqual(expect.any(Number));
  await openHome(page);

  // 지도 나라 면: world-atlas 도형 순서대로 그려진다(WorldMap SHAPES). 색 전환(0.7초)이 끝날 때까지 다시 읽는다
  const index = (world.objects.countries.geometries as { id?: string }[]).findIndex((g) => g.id === KOREA_NUMERIC);
  const map = page.getByRole("img", { name: MAP_NAME });
  const lands = map.locator(":scope > g > g > path:first-child");
  const expected = scoreColorExpected(score!);
  await expect.poll(async () => {
    const got = channels(await lands.nth(index).evaluate((el) => getComputedStyle(el).fill));
    return got ? Math.max(...got.map((v, i) => Math.abs(v - expected[i]))) : Infinity;
  }, { message: `대한민국(점수 ${score}) 채움 ≈ rgb(${expected.join(", ")})` }).toBeLessThanOrEqual(MIX_TOLERANCE);
  // 점수 없는 나라 면: --map-no-data 와 정확히 같다
  const noData = await lands.evaluateAll((els, want) =>
    els.filter((e) => getComputedStyle(e).fill === want).length, hexRgb(MAP_NO_DATA));
  expect(noData, `점수 없는 나라 채움 = ${hexRgb(MAP_NO_DATA)}`).toBeGreaterThan(0);

  // 표식: 전쟁 중·내전 중 나라에만 점이 있고, 지도 범례 점과 지도 위 점이 모두 --alarm
  const legendDot = await map.locator("xpath=..").locator("[data-legend] i.rounded-full")
    .evaluate((e) => getComputedStyle(e).backgroundColor);
  expect.soft(legendDot, "지도 범례 점").toBe(hexRgb(MAP_DOT));
  const pointers = await pointerFills(page);
  expect(pointers.length, "지도 위 상태 점").toBeGreaterThan(0);
  for (const [s, fill] of pointers) {
    expect.soft(PING_STATUSES, `점이 있는 상태 ${s}`).toContain(s);
    expect.soft(fill, `지도 위 점 ${s}`).toBe(hexRgb(MAP_DOT));
  }

  // 차트 선(종합은 v2 기간이 있을 때만 그려짐)과 100 기준선(점선).
  // #152(명세 변경, 설계 Q2 가): 홈 추이 차트는 국가 쌍에만 있어 첫 국가 쌍을 골라 잰다
  // #151: 지도 위 [분쟁 쌍] 전환이면 첫 쌍(한국이 낀 쌍 우선)이 골라진다
  await page.getByRole("group", { name: "지도에서 볼 것" }).getByRole("button", { name: "분쟁 쌍", exact: true }).click();
  const chart = page.getByRole("img", { name: CHART_NAME });
  await expect(chart.locator("path.animate-draw").first(), "국가 쌍 추이 차트").toBeVisible({ timeout: DATA_TIMEOUT_MS });
  const lines = await chart.locator("path.animate-draw").evaluateAll((els) =>
    els.map((e) => [Number(e.getAttribute("stroke-width")), getComputedStyle(e).stroke] as [number, string]));
  const strokeOf = (w: number) => lines.find(([sw]) => sw === w)?.[1];
  expect.soft(strokeOf(WIDTH_WEEKLY), "일별 7일 선").toBe(hexRgb(CHART_BEFORE.weekly));
  expect.soft(strokeOf(WIDTH_DAILY), "24시간 선").toBe(hexRgb(CHART_BEFORE.daily));
  if (strokeOf(WIDTH_BLENDED)) expect.soft(strokeOf(WIDTH_BLENDED), "종합 선").toBe(hexRgb(CHART_BEFORE.blended));
  const high = await chart.locator('line[stroke-dasharray="6 4"]').evaluate((e) => getComputedStyle(e).stroke);
  expect.soft(high, "100 기준선").toBe(hexRgb(CHART_BEFORE.high));
});

// #148(명세 변경): 가이드 범례도 새 지도 표식(점수 색 띠, 전쟁·내전 빨간 점)을 쓴다
test("가이드 모달 '지도 상태' 범례 = 지도 범례 색 띠·지도 위 점 색(#148)", async ({ page }) => {
  await openHome(page);
  const pointer = (await pointerFills(page))[0]?.[1];
  expect(pointer, "지도 위 상태 점").toBeTruthy();
  const ramp = (root: Locator) => root.locator("div[style]").first().evaluate((e) => getComputedStyle(e).backgroundImage);
  const mapRamp = await ramp(page.getByRole("img", { name: MAP_NAME }).locator("xpath=..").locator("[data-legend]"));
  expect(mapRamp, "지도 범례 색 띠").toMatch(/^linear-gradient/);
  await page.getByRole("button", { name: GUIDE_BUTTON, exact: true }).click();
  const section = page.getByRole("dialog").locator("section", { has: page.getByRole("heading", { name: "지도 상태" }) });
  expect.soft(await ramp(section), "가이드 색 띠 = 지도 범례 색 띠").toBe(mapRamp);
  const dots: Record<string, string> = Object.fromEntries(await section.locator("li").evaluateAll((els) =>
    els.map((li) => [li.querySelector("b")!.textContent!, getComputedStyle(li.querySelector("i")!).backgroundColor])));
  for (const s of Object.keys(dots)) {
    if (PING_STATUSES.includes(s)) expect.soft(dots[s], `가이드 범례 점 ${s} = 지도 위 점`).toBe(pointer);
    else expect.soft(dots[s], `가이드 범례 ${s}: 점 없음`).toMatch(/^(transparent|rgba\(0, 0, 0, 0\))$/);
  }
  expect(Object.keys(dots), "가이드 상태 목록").toEqual(expect.arrayContaining(PING_STATUSES));
});

// #87(4-1): body 배경 빛을 --page-glow 토큰으로 옮겼다. #141(명세 변경): 시안 바탕은 단색이라 빛을 투명으로 바꿨다.
// 그라데이션의 색 멈춤이 모두 알파 0 이어야 한다(투명은 브라우저에 따라 transparent 또는 rgba(…, 0)로 나온다)
const COLOR_STOP = /rgba?\([^)]*\)|transparent/g;
const transparentStop = (c: string) => c === "transparent" || /,\s*0\)$/.test(c);

test("body 배경 그라데이션 빛 = 투명(#141)", async ({ page }) => {
  await page.goto("/");
  await page.locator("main").waitFor();
  const image = await page.evaluate(() => getComputedStyle(document.body).backgroundImage);
  const stops = image.match(COLOR_STOP) ?? [];
  expect(stops.length, `body background-image 색 멈춤: ${image}`).toBeGreaterThan(0);
  expect(stops.filter((c) => !transparentStop(c)), `body background-image: ${image}`).toEqual([]);
});

// --- #90(4-4) 라이트 쪽 탐침: 시스템 설정을 따르고, data-theme 이 그것을 이긴다 ---
const DARK_PAGE = "rgb(7, 9, 13)"; // 다크 페이지 바탕 #07090d(바꾸기 전 값 그대로)
const LIGHT_PAGE_CLASS = "bg-[#eef0f2]"; // 라이트 페이지 바탕(globals.css 라이트 블록 --background, #141 값표)

/** body 바탕색·html color-scheme 계산값과, 라이트 페이지 바탕 클래스를 붙인 탐침의 바탕색 */
const themeLook = (page: Page) => page.evaluate((cls) => {
  const probe = document.body.appendChild(document.createElement("span"));
  probe.className = cls;
  const light = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return {
    body: getComputedStyle(document.body).backgroundColor,
    scheme: getComputedStyle(document.documentElement).colorScheme,
    light,
  };
}, LIGHT_PAGE_CLASS);

/** data-theme 을 붙였다 뗀다(전환 UI 는 4-5). 붙인 뒤 계산값을 읽는다 */
const withTheme = (page: Page, theme: string | null) => page.evaluate((t) => {
  if (t) document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
}, theme);

for (const [system, forced, expected] of [
  ["light", null, "light"], ["dark", null, "dark"], ["light", "dark", "dark"], ["dark", "light", "light"],
] as const) {
  test.describe(`시스템 ${system}${forced ? ` + data-theme="${forced}"` : ""}`, () => {
    test.use({ colorScheme: system });
    test(`body 바탕·color-scheme 이 ${expected}`, async ({ page }) => {
      await page.goto("/");
      await page.locator("main").waitFor();
      await withTheme(page, forced);
      const look = await themeLook(page);
      expect(look.scheme, "html color-scheme").toBe(expected);
      if (expected === "dark") expect(look.body, "body 바탕 = 다크 페이지 색(지금과 같음)").toBe(DARK_PAGE);
      else expect(look.body, `body 바탕 = 라이트 페이지 색(${LIGHT_PAGE_CLASS})`).toBe(look.light);
    });
  });
}

test("theme-color 메타가 라이트·다크 media 로 둘(#90), 값은 페이지 바탕(#141)", async ({ page }) => {
  await page.goto("/");
  const metas = await page.locator('meta[name="theme-color"]').evaluateAll((els) =>
    els.map((e) => [e.getAttribute("media"), e.getAttribute("content")?.toLowerCase()]));
  expect(metas.sort()).toEqual([["(prefers-color-scheme: dark)", "#07090d"], ["(prefers-color-scheme: light)", "#eef0f2"]]);
});
