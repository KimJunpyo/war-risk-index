"use client";

import { AnimatedNumber } from "@/shared/ui";
import { useCountries } from "../api/use-countries";

/** 나라 하나의 실시간 24시간 점수. 브라우저에서 나라 목록(/api/countries)을 받아 live 가 있을 때만 보인다(나라 상세 #84, 홈 요약과 같은 표기) */
export function CountryLive({ code }: { code: string }) {
  const live = useCountries().data?.find((c) => c.code === code)?.live;
  if (!live) return null;
  return (
    <span className="flex items-baseline gap-2">
      <span className="text-xs text-fg-muted">실시간 24시간</span>
      <AnimatedNumber value={live.score} className="text-2xl font-semibold tabular-nums text-fg" />
    </span>
  );
}
