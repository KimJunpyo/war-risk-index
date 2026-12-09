"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { GO_BAG_ITEMS, KIT_SOURCES, STOCK_ITEMS } from "@/entities/guide";
import { Icon } from "@/shared/ui";
import { Kit3DStage, type KitScene } from "@/widgets/kit-3d";
import { toggleKitItem, useKitChecked } from "../model/kit-checked";
import { CHECK_ICON, KIT_ITEM_ICON } from "./kit-item-icons";
import { SourceLinks } from "./SourceLinks";

// 탭 순서 = 무대 장면. note 는 탭마다 목록 위 안내(시안 v9 문구)
const LISTS: { scene: KitScene; title: string; note: string; items: typeof GO_BAG_ITEMS }[] = [
  { scene: "bag", title: "들고 나갈 가방", note: "챙긴 것을 누르면 가방에 들어갑니다. 한 사람에 가방 하나, 3일 동안 쓸 양입니다.", items: GO_BAG_ITEMS },
  { scene: "stock", title: "집에 둘 비축", note: "갖춘 것을 누르면 선반에 올라갑니다. 집에서 7일 동안 버틸 양입니다.", items: STOCK_ITEMS },
];
// 목록마다 항목이 가리키는 출처만 처음 나온 순서로. KIT_SOURCES 의 다른 출처(장보기 환산 근거 등)는 이 영역에 두지 않는다
const sourcesOf = (items: typeof GO_BAG_ITEMS) => [...new Set(items.flatMap((it) => it.sources))].map((k) => KIT_SOURCES[k]);
const LABEL = "text-xs text-fg-muted";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg-soft";

/** 비상 가방과 집 비축(#173): 왼쪽 무대(widgets/kit-3d), 오른쪽 탭 둘(들고 나갈 가방 n/7 · 집에 둘 비축 n/8)과 고른 탭의 아이콘 타일, 목록 아래 남은 수와 출처.
 *  860px 미만은 무대가 위, 목록이 아래. 탭을 바꾸면 무대 장면도 바뀐다. 탭은 ←·→·Home·End 로 옮기고 고르며(고른 탭만 Tab 대상), Tab 으로 목록에 들어간다.
 *  고르지 않은 탭의 목록은 hidden 으로 DOM 에 남긴다(서버 HTML 에도 두 목록이 있음).
 *  타일을 누르면 담기고(aria-pressed) 두 목록을 KIT_STORAGE_KEY 하나에 브라우저에만 저장(model/kit-checked, 형식은 그대로) */
export function KitChecklist() {
  const id = useId();
  const checked = useKitChecked();
  const [tab, setTab] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  // 목록마다 담은 항목 번호(모델 순서). 무대 data-shown 계약
  const [bag, stock] = LISTS.map(({ items }) => items.flatMap((it, i) => (checked.includes(it.id) ? [i] : [])));

  const select = (i: number) => {
    setTab(i);
    tabRefs.current[i]?.focus();
  };
  const onKey = (e: KeyboardEvent) => {
    const last = LISTS.length - 1;
    const next = { ArrowRight: tab === last ? 0 : tab + 1, ArrowLeft: tab === 0 ? last : tab - 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    select(next);
  };

  return (
    <div className="grid overflow-hidden rounded-2xl border border-line bg-surface min-[860px]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="border-b border-line min-[860px]:border-b-0 min-[860px]:border-r">
        <Kit3DStage scene={LISTS[tab].scene} shown={{ bag, stock }} />
      </div>
      <div className="min-w-0">
        <div role="tablist" aria-label="비상 가방 목록" onKeyDown={onKey} className="flex border-b border-line">
          {LISTS.map(({ title, items }, i) => {
            const on = i === tab;
            const done = (i === 0 ? bag : stock).length;
            return (
              <button
                key={title}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`${id}-tab-${i}`}
                aria-selected={on}
                aria-controls={`${id}-panel-${i}`}
                tabIndex={on ? 0 : -1}
                onClick={() => setTab(i)}
                // 고른 탭은 굵은 글자와 아래 선(색만으로 구분하지 않음)
                className={`flex-1 border-b-2 px-3 py-3 text-sm transition ${FOCUS} focus-visible:-outline-offset-2 ${
                  on ? "border-fg-strong font-semibold text-fg-strong" : "border-transparent text-fg-soft hover:text-fg"
                }`}
              >
                {title} <span className="font-normal tabular-nums text-fg-soft">{done}/{items.length}</span>
              </button>
            );
          })}
        </div>
        {LISTS.map(({ title, note, items }, i) => {
          const left = items.length - (i === 0 ? bag : stock).length;
          return (
            <div key={title} role="tabpanel" id={`${id}-panel-${i}`} aria-labelledby={`${id}-tab-${i}`} hidden={i !== tab} className="p-4">
              <p className="text-sm text-fg-soft">{note}</p>
              <p className={`mt-1 ${LABEL}`}>담은 항목은 이 브라우저에만 저장됩니다.</p>
              <ul className="mt-3 grid grid-cols-2 gap-2">
                {items.map((it) => {
                  const on = checked.includes(it.id);
                  return (
                    <li key={it.id}>
                      {/* 담으면 채운 바탕과 체크 표시(plan.md Q9, 색만으로 구분하지 않음). 높이 64px 이상(plan.md 7-8) */}
                      <button
                        aria-pressed={on}
                        onClick={() => toggleKitItem(it.id)}
                        className={`relative flex h-full min-h-16 w-full flex-col items-start gap-2 rounded-xl border p-3 text-left text-sm ${FOCUS} ${
                          on ? "border-success/40 bg-success/10 text-fg-strong" : "border-line bg-surface text-fg-soft hover:bg-surface-hover"
                        }`}
                      >
                        <Icon className={`h-5 w-5 shrink-0 ${on ? "text-success" : "text-fg-muted"}`}>{KIT_ITEM_ICON[it.id]()}</Icon>
                        {on && <Icon className="absolute right-3 top-3 h-4 w-4 text-success">{CHECK_ICON()}</Icon>}
                        <span>{it.text}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-sm tabular-nums text-fg-soft">{left}개 남음</p>
              <p className={`mt-3 ${LABEL}`}>출처 · 문구는 자체 작성</p>
              <SourceLinks sources={sourcesOf(items)} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
