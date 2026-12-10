"use client";

import { useSyncExternalStore } from "react";
import { type Bought, KIT_BOUGHT_STORAGE_KEY, readBought, type ShoppingItem, toggleBought } from "@/entities/guide";

// 장보기 산 표시(KIT_BOUGHT_STORAGE_KEY, #175). 장보기 영수증과 우리 집 준비 상태가 같은 값을 받는다(kit-checked.ts 와 같은 구조)

const NONE: Bought = {}; // 서버 렌더·하이드레이션 때 값. 늘 같은 객체여야 React 가 바뀌지 않은 것으로 본다
const listeners = new Set<() => void>();
let bought: Bought | null = null; // 이 탭의 산 표시. 저장소를 처음 읽기 전에는 null

/** 저장소 원문 → 산 표시. 깨진 값은 readBought 가 빈 값으로, 저장소 접근이 막혀도(사생활 보호 모드 등) 빈 값 */
function load(): Bought {
  try {
    return readBought(localStorage.getItem(KIT_BOUGHT_STORAGE_KEY));
  } catch {
    return NONE;
  }
}

const emit = () => listeners.forEach((l) => l());

// 다른 탭에서 바꾸거나 저장소를 비우면(key null) 다시 읽는다. 같은 탭에서 바꾼 것은 storage 사건이 오지 않아 emit 으로 알린다
function onStorage(e: StorageEvent) {
  if (e.key !== KIT_BOUGHT_STORAGE_KEY && e.key !== null) return;
  bought = load();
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

const getSnapshot = () => (bought ??= load());
const getServerSnapshot = () => NONE;

/** 품목 키별 산 판매 단위 수(readBought 형식). 서버 렌더·하이드레이션 때는 빈 값이고, 저장값은 하이드레이션 뒤에 반영된다 */
export const useKitBought = (): Bought => useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

/** 품목 줄 하나의 산 표시를 바꾸고(toggleBought) 저장한다. 저장에 실패해도 이 탭의 화면 상태는 바뀐다 */
export function toggleKitBought(it: ShoppingItem) {
  bought = toggleBought(getSnapshot(), it);
  try {
    localStorage.setItem(KIT_BOUGHT_STORAGE_KEY, JSON.stringify(bought));
  } catch { /* 저장 실패해도 화면 상태는 유지 */ }
  emit();
}
