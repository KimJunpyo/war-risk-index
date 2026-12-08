"use client";

import { useEffect, useState, type CSSProperties, type FocusEvent, type ReactNode, type RefObject } from "react";
import { SHEET_OPEN_VH, SHEET_PEEK_PX } from "@/shared/config/layout";
import { ScrollArea } from "@/shared/ui";

// 시트 높이는 CSS 변수로 넘겨 휴대폰 변형(max-[860px]:)에서만 쓴다
const SHEET_VARS = { "--sheet-peek": `${SHEET_PEEK_PX}px`, "--sheet-open": `${SHEET_OPEN_VH}vh` } as CSSProperties;
const PANEL_MAX_H = "min-[860px]:max-h-[600px]"; // PC 칸 최대 높이(설계 5-3)
// 펼침·숨김 전환 0.25초. 동작 줄이기면 globals.css 가 모든 전환을 끈다
const SHEET_MOTION = "max-[860px]:transition-[height,translate] max-[860px]:duration-250";

/** 무대(지도 | 요약)의 요약 칸(설계 5-3).
 *  휴대폰 경계(860px) 이상: 지도 오른쪽 칸, 최대 높이 600px 이고 넘치면 칸 안에서 스크롤.
 *  미만: 화면 아래 고정 시트. 손잡이로 접힘(170px)·펼침(82vh), 무대가 화면에 보일 때만 올라온다(설계 8절).
 *  stage: 보이는지 볼 무대 요소(시트 자신은 fixed 라 무대 크기에 들지 않음) */
export function SummarySheet({ stage, children }: { stage: RefObject<HTMLElement | null>; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [onStage, setOnStage] = useState(true); // 첫 화면은 무대가 보이므로 참으로 시작(서버 렌더와 같게)
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    // 접힌 시트가 덮는 아래 띠를 빼고 본다: 무대가 시트 뒤에만 남으면 시트가 무대를 가리므로 내린다
    const io = new IntersectionObserver(([e]) => setOnStage(e.isIntersecting), { rootMargin: `0px 0px -${SHEET_PEEK_PX}px 0px` });
    io.observe(el);
    return () => io.disconnect();
  }, [stage]);

  // 키보드로 시트 안에 들어오면 무대가 화면 밖이어도 올린다(포커스가 화면 밖에 숨지 않게). 누르기로 생긴 포커스는 제외
  const onFocus = (e: FocusEvent<HTMLDivElement>) => setFocused(e.target.matches(":focus-visible"));
  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
  };
  const shown = onStage || focused;

  return (
    <div
      data-sheet=""
      style={SHEET_VARS}
      onFocus={onFocus}
      onBlur={onBlur}
      // 휴대폰 시트. 숨길 때는 화면 아래로 내린다(접근성 트리·문서 순서는 그대로)
      className={`bg-surface max-[860px]:fixed max-[860px]:inset-x-0 max-[860px]:bottom-0 max-[860px]:z-40 max-[860px]:flex max-[860px]:flex-col max-[860px]:border-t-2 max-[860px]:border-fg ${SHEET_MOTION} ${
        open ? "max-[860px]:h-(--sheet-open)" : "max-[860px]:h-(--sheet-peek)"
      } ${shown ? "" : "max-[860px]:translate-y-full"}`}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? "요약 접기" : "요약 펼치기"}
        onClick={() => setOpen((o) => !o)}
        className="flex h-6 w-full shrink-0 items-center justify-center min-[860px]:hidden"
      >
        <span aria-hidden="true" className="h-1 w-10 bg-fg-muted" />
      </button>
      <ScrollArea className="min-h-0 flex-1" viewportClassName={`max-[860px]:h-full ${PANEL_MAX_H}`}>
        {children}
      </ScrollArea>
    </div>
  );
}
