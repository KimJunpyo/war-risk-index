import { cacheLife } from "next/cache";
import type { Country } from "@/entities/country";
import { getJson } from "@/shared/api";

// 'use cache' 안의 fetch 는 따로 fetch 캐시(.next/cache/fetch-cache, 기본 15분)에도 남아, 그 안에 다시 빌드하면 낡은 응답으로 그린다
// (빌드에서 대상 목록은 새 값인데 페이지는 옛 값이라 모두 404 가 된 것을 확인함). 캐시는 이 함수의 'use cache' 하나로 둔다
export const NO_FETCH_CACHE: RequestCache = "no-store";

/** 나라 상세(#83) 캐시 수명(plan.md Q9): 하루 한 번 바뀌는 값이라 6시간마다 다시 만든다.
 *  stale 5분(브라우저가 서버에 묻지 않고 쓰는 시간), expire 2일(그동안 요청이 없으면 다음 요청은 새 값을 기다림) */
export const COUNTRY_PAGE_LIFE = { stale: 5 * 60, revalidate: 6 * 60 * 60, expire: 2 * 24 * 60 * 60 };

/** 나라 목록(GET /api/countries)을 서버에서 받는다(정적 생성 대상·머리말·요약·여행경보).
 *  못 받으면 그대로 던져 빌드를 멈춘다: 빈 나라 페이지를 배포하지 않는다(Vercel 은 이전 배포를 그대로 둠) */
export async function getCountries(): Promise<Country[]> {
  "use cache";
  cacheLife(COUNTRY_PAGE_LIFE);
  try {
    return await getJson<Country[]>("/api/countries", undefined, NO_FETCH_CACHE);
  } catch (e) {
    throw new Error(`나라 목록 응답(/api/countries) 실패: ${e instanceof Error ? e.message : e}`, { cause: e });
  }
}
