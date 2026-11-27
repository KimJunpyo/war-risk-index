import { cacheLife } from "next/cache";
import { getJson } from "@/shared/api";
import type { EmbassyBundle } from "@/widgets/embassy-contacts";
import { COUNTRY_PAGE_LIFE, NO_FETCH_CACHE } from "./get-countries";

/** 재외공관 묶음(GET /api/embassies)을 서버에서 받는다(#76 응답, /emergency 의 #77 과 같은 방식).
 *  나라 상세와 같은 수명이라 재생성 1회에 Worker 요청은 나라 목록과 이것 2건(plan.md 8절).
 *  못 받으면 그대로 던져 빌드를 멈춘다: 연락처가 빠진 페이지를 배포하지 않는다 */
export async function getEmbassies(): Promise<EmbassyBundle> {
  "use cache";
  cacheLife(COUNTRY_PAGE_LIFE);
  try {
    return await getJson<EmbassyBundle>("/api/embassies", undefined, NO_FETCH_CACHE);
  } catch (e) {
    throw new Error(`재외공관 묶음 응답(/api/embassies) 실패: ${e instanceof Error ? e.message : e}`, { cause: e });
  }
}
