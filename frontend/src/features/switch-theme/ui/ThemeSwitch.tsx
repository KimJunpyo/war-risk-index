"use client";

import { useLayoutEffect } from "react";
import { SegmentedControl } from "@/shared/ui";
import type { ThemeChoice } from "../model/theme";
import { applyTheme, loadTheme, setThemeChoice, useThemeChoice } from "../model/use-theme";

const OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: "system", label: "시스템" },
  { value: "light", label: "라이트" },
  { value: "dark", label: "다크" },
];

/** 머리말 오른쪽 테마 전환(시스템·라이트·다크). className: 묶음에 더할 클래스(예: float-right) */
export function ThemeSwitch({ className = "" }: { className?: string }) {
  // 개발 모드 Strict Mode 가 다시 마운트하며 <html> 의 data-theme(인라인 스크립트가 붙임)을 지우므로 그리기 전에 다시 붙인다.
  // 저장값이 있을 때만 붙이고 떼지는 않는다(프로덕션에서는 이미 붙어 있어 아무 변화 없음)
  useLayoutEffect(() => {
    const t = loadTheme();
    if (t !== "system") applyTheme(t);
  }, []);
  return <SegmentedControl label="테마" value={useThemeChoice()} options={OPTIONS} onChange={setThemeChoice} className={className} />;
}
