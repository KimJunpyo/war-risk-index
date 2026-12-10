"use client";

import { useId, useState } from "react";
import { boughtState, itemText, KIT_PERIODS, KIT_SOURCES, readiness, type ShoppingItem, shoppingList, shoppingText } from "@/entities/guide";
import { Icon } from "@/shared/ui";
import { toggleKitBought, useKitBought } from "../model/kit-bought";
import { CHECK_ICON } from "./kit-item-icons";
import { SHOPPING_ICON } from "./shopping-icons";
import { SourceLinks } from "./SourceLinks";

const TITLE = "장보기 목록";
const COPIED = "복사했습니다";
const COPY_FAILED = "복사하지 못했습니다. 목록을 길게 눌러 직접 복사해 주세요.";
// 안내를 비운 뒤 다시 채우기까지. writeText 가 바로 끝나면 비움·채움이 한 프레임에 합쳐져 스크린리더가 바뀐 줄 모르므로 틈을 둔다.
// 인수 조건 "1초 안에 안내"보다 충분히 짧게
const REFILL_MS = 100;
// 비축: 품목 묶음·수량은 이 사이트 기준(v9, 부탄가스만 농림수산성 가정 비축 예), 데우기·설거지 물 안내는 농림수산성 식품 비축 가이드: 물.
// 3일 가방: 2~3일분·성인 하루 식수 약 2L 는 국민안전24, 가방에 1일분은 농림수산성 재해 발생 당일
const STOCK_SOURCES = [KIT_SOURCES.maff, KIT_SOURCES["maff-water"]];
const BAG_SOURCES = [KIT_SOURCES["mois-emergency"], KIT_SOURCES["maff-carry"]];
// 식량 막대 칸 색(묶음 순서, 시안 v9: 주황·남색·회색). 물 막대는 안내색
const MEAL_COLORS = ["bg-signal", "bg-accent", "bg-fg-muted"];
const WATER_COLOR = "bg-info";
const NOTE = "mt-2 text-sm text-fg-soft";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg-soft";
// 높이 44px(plan.md 7-8). 보내기는 채운 버튼(SummaryPanel 버튼과 같은 색), 복사는 계산기 −/+ 버튼과 같은 테두리·hover
const BUTTON = `inline-flex h-11 items-center gap-2 rounded-md px-4 text-sm transition ${FOCUS}`;
const SHARE_BUTTON = `${BUTTON} bg-accent font-semibold text-surface hover:opacity-90`;
const COPY_BUTTON = `${BUTTON} border border-line-strong text-fg hover:bg-surface-hover`;

/** 줄 글자에서 이름 뒤 수량 부분. itemText 는 늘 "{이름} {수량…}" 꼴이라 이름과 공백 한 칸을 떼면 된다 */
const qtyText = (it: ShoppingItem) => itemText(it).slice(it.name.length + 1);

/** 준비 막대 한 줄: 이름 · 칸(parts 마다 찬 비율 0~1) · 숫자. 접근 이름은 label 하나로 읽는다(role="img") */
function ReadyBar({ name, label, parts, value }: { name: string; label: string; parts: { ratio: number; color: string }[]; value: string }) {
  return (
    <div role="img" aria-label={label} className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-2 text-xs">
      <span className="text-fg-muted">{name}</span>
      <span className="flex gap-0.5">
        {parts.map(({ ratio, color }, i) => (
          <span key={i} className="relative h-4 flex-1 overflow-hidden rounded-sm border border-line bg-surface-inner">
            {/* 산 만큼 너비만 바꿔 차오른다. 동작 줄이기면 바로 */}
            <span className={`absolute inset-y-0 left-0 ${color} transition-[width] duration-300 motion-reduce:transition-none`} style={{ width: `${ratio * 100}%` }} />
          </span>
        ))}
      </span>
      <span className="tabular-nums text-fg-soft">{value}</span>
    </div>
  );
}

/** 계산 결과 아래 장보기 영수증(#175, 설계 3·6절): 물·식량 준비 막대, 묶음(h3)별 품목 줄, 문자·카톡으로 보내기·목록 복사.
 *  줄을 누르면 산 것으로 표시하고(aria-pressed, model/kit-bought 에 저장) 다시 누르면 푼다. 인원·기간이 늘어 모자라면 "n개 중 m개 샀음".
 *  보내기는 navigator.share 에 복사 글자(shoppingText)를 넘기고, 없으면 복사로 대신한다. 가구원 수·기간이 잘못되면 그리지 않는다 */
export function KitShoppingList({ people, period }: { people: number; period: string }) {
  const id = useId();
  const bought = useKitBought();
  // 마지막으로 복사를 시도한 글자와 결과. 지금 목록 글자와 다르면(입력을 바꿈) 안내를 비워 지난 결과가 남지 않게 한다
  const [copied, setCopied] = useState<{ text: string; ok: boolean } | null>(null);
  const list = shoppingList(people, period);
  const text = shoppingText(people, period);
  if (!list || !text) return null;

  const copy = async () => {
    setCopied(null); // 같은 입력으로 다시 눌러도 스크린리더가 다시 읽게 안내를 한 번 비운다
    let ok = true;
    try {
      // 누를 때 읽는다. clipboard 가 없으면(보안 출처가 아님 등) TypeError, 권한이 없으면 거절이라 둘 다 catch
      await navigator.clipboard.writeText(text);
    } catch {
      ok = false;
    }
    setTimeout(() => setCopied({ text, ok }), REFILL_MS);
  };
  const share = async () => {
    // 누를 때 읽는다. 공유를 지원하지 않는 기기(주로 PC)는 복사로 대신한다(설계 3절)
    if (typeof navigator.share !== "function") return copy();
    setCopied(null);
    try {
      await navigator.share({ text });
    } catch (e) {
      // 공유 창을 닫으면(AbortError) 아무것도 하지 않는다. 그 밖의 실패(권한 등)는 복사로 대신한다
      if (!(e instanceof DOMException && e.name === "AbortError")) await copy();
    }
  };
  const status = copied?.text === text ? copied : null;

  const { water, meals } = readiness(list, bought);
  const mealGot = Math.round(meals.reduce((sum, m) => sum + m.got, 0));
  const mealDetail = meals.length > 1 ? `(${meals.map((m) => `${m.name} ${m.need}끼 중 ${Math.round(m.got)}끼`).join(", ")})` : "";
  const periodLabel = KIT_PERIODS.find((p) => p.id === period)?.label;

  return (
    // break-keep: 좁은 폭에서 "48개"·"먹는" 같은 낱말 가운데서 줄을 바꾸지 않게(띄어쓰기에서만)
    <section aria-labelledby={`${id}-title`} className="mt-4 break-keep border-t border-line pt-4">
      <p id={`${id}-title`} className="font-semibold text-fg">{TITLE}</p>
      <p className="mt-1 text-sm text-fg-soft">
        {people}명 · {periodLabel} 기준입니다. 마트 코너 순서로 묶었고, 산 것을 누르면 표시되고 아래 막대가 찹니다.
      </p>
      <div className="mt-3 space-y-2">
        <ReadyBar
          name="물"
          label={`물 ${water.need}L 중 ${water.got}L 준비`}
          parts={[{ ratio: water.got / water.need, color: WATER_COLOR }]}
          value={`${water.got}/${water.need}L`}
        />
        <ReadyBar
          name="식량"
          label={`식량 ${list.meals}끼 중 ${mealGot}끼 준비${mealDetail}`}
          parts={meals.map((m, i) => ({ ratio: m.got / m.need, color: MEAL_COLORS[i] }))}
          value={`${mealGot}/${list.meals}끼`}
        />
        <p className="text-xs leading-relaxed text-fg-muted">
          {list.kind === "stock"
            ? `식량 칸은 왼쪽부터 ${meals.map((m) => m.name).join(" · ")}입니다. 한 사람이 하루에 세 묶음에서 한 끼씩 먹는다고 보고 ${list.meals}끼를 1/3씩 나눴고, 묶음 안 품목마다 같은 몫으로 셉니다.`
            : `가방 식량은 조리 없이 먹는 통조림과 건빵·크래커로, 한 사람 ${list.meals / people}끼씩입니다. 묶음 안 품목을 다 사면 막대가 끝까지 찹니다.`}
        </p>
      </div>
      {/* 영수증: 묶음 제목(h3)과 품목 줄. 줄 글자는 모델(itemText) 그대로이고, 모자란 품목만 "n개 중 m개 샀음"을 더한다 */}
      <div className="mt-4 overflow-hidden rounded-xl border border-line bg-surface-inner">
        {list.groups.map((g) => (
          <div key={g.name} className="border-b border-line-soft last:border-b-0">
            <h3 className="px-3 pb-1 pt-3 text-xs font-semibold text-fg-soft">{g.name}</h3>
            <ul>
              {g.items.map((it) => {
                const { state, bought: got } = boughtState(it, bought);
                const done = state === "done";
                return (
                  <li key={it.key}>
                    <button
                      type="button"
                      aria-pressed={done}
                      onClick={() => toggleKitBought(it)}
                      className={`grid w-full grid-cols-[1.25rem_minmax(0,1fr)] items-start gap-x-3 px-3 py-2.5 text-left text-sm hover:bg-row-hover ${FOCUS} focus-visible:-outline-offset-2`}
                    >
                      {/* 상자: 다 사면 채운 바탕과 체크(색만으로 구분하지 않음, 이름에 취소선도) */}
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded-sm border-2 ${done ? "border-success bg-success text-surface" : "border-line-strong"}`}
                      >
                        {done && <Icon className="h-3.5 w-3.5">{CHECK_ICON()}</Icon>}
                      </span>
                      <span className="flex flex-wrap justify-between gap-x-3">
                        <span className={done ? "text-fg-muted line-through" : "text-fg"}>{it.name}</span>{" "}
                        <span className="font-semibold tabular-nums text-fg-strong">{qtyText(it)}</span>
                      </span>
                      {state === "partial" && (
                        <span className="col-start-2 text-xs text-warning">{it.units}개 중 {got}개 샀음</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-fg-muted">산 표시는 이 브라우저에만 남습니다.</p>
      {list.kind === "stock" ? (
        <p className={NOTE}>조리용 물은 위 물에 들어 있습니다. 데우기·설거지 물은 따로 준비하세요.</p>
      ) : (
        <>
          <p className={NOTE}>국민안전24는 생존배낭에 2~3일분을 가방·캐리어 등으로 준비하라고 안내합니다. 들 수 있으면 더 넣으세요.</p>
          <p className={NOTE}>7일 비축을 준비했다면 집에 둘 몫은 그 안에 들어 있습니다.</p>
        </>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <button type="button" onClick={share} className={SHARE_BUTTON}>
          문자·카톡으로 보내기
        </button>
        <button type="button" onClick={copy} className={COPY_BUTTON}>
          <Icon className="h-4 w-4">{SHOPPING_ICON.copy()}</Icon>
          목록 복사
        </button>
        {/* 안내 live 영역은 누르기 전부터 비워 둔다(새로 붙는 live 영역은 읽지 않는 스크린리더가 많음) */}
        <p aria-live="polite" className={`text-sm ${status?.ok ? "text-success" : "text-warning"}`}>
          {status ? (status.ok ? COPIED : COPY_FAILED) : ""}
        </p>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-fg-muted">{list.memo}</p>
      <SourceLinks sources={list.kind === "stock" ? STOCK_SOURCES : BAG_SOURCES} />
    </section>
  );
}
