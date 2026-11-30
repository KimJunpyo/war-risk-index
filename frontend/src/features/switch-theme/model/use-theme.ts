"use client";

import { useSyncExternalStore } from "react";
import { parseTheme, THEME_STORAGE_KEY, type ThemeChoice } from "./theme";

// 테마 선택 상태(THEME_STORAGE_KEY). 화면 색은 <html data-theme> 만 보고(globals.css), 이 상태는 전환 컴포넌트의 선택 표시용이다

const listeners = new Set<() => void>();
let choice: ThemeChoice | null = null; // 이 탭의 선택. 저장소를 처음 읽기 전에는 null

/** 저장된 선택. 저장소 접근이 막혀도(사생활 보호 모드 등) 시스템 */
export function loadTheme(): ThemeChoice {
  try {
    return parseTheme(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

/** 선택을 <html> 에 반영한다. 시스템이면 data-theme 을 떼어 prefers-color-scheme 을 따르게 한다 */
export function applyTheme(t: ThemeChoice) {
  if (t === "system") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", t);
}

const emit = () => listeners.forEach((l) => l());

// 다른 탭에서 바꾸거나 저장소를 비우면(key null) 다시 읽어 이 탭에도 반영한다. 같은 탭에서 바꾼 것은 storage 사건이 오지 않아 emit 으로 알린다
function onStorage(e: StorageEvent) {
  if (e.key !== THEME_STORAGE_KEY && e.key !== null) return;
  choice = loadTheme();
  applyTheme(choice);
  emit();
}

function subscribe(onChange: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

const getSnapshot = () => (choice ??= loadTheme());
const getServerSnapshot = (): ThemeChoice => "system";

/** 지금 선택. 서버 렌더·하이드레이션 때는 시스템이고, 저장값은 하이드레이션 뒤에 반영된다(불일치 없음) */
export const useThemeChoice = (): ThemeChoice => useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

/** 선택을 바꾸고 저장한다(시스템이면 키를 지움). 저장에 실패해도 이 탭의 화면은 바뀐다 */
export function setThemeChoice(t: ThemeChoice) {
  choice = t;
  try {
    if (t === "system") localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, t);
  } catch { /* 저장 실패해도 화면 상태는 유지 */ }
  applyTheme(t);
  emit();
}
