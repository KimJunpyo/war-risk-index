import { API_BASE_URL } from "../config/env";

/** cache: 서버 캐시 함수('use cache')에서 "no-store" 를 주면 fetch 응답이 따로 fetch 캐시에 남지 않는다(캐시는 그 함수 하나만, #83) */
export async function getJson<T>(path: string, signal?: AbortSignal, cache?: RequestCache): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, { signal, cache });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.detail ?? `요청 실패 (${res.status})`);
  }
  return res.json() as Promise<T>;
}
