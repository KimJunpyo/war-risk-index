const SAFE_PROTOCOLS = new Set(["http:", "https:"]);

/** 대표 기사 주소(GDELT SOURCEURL) → 링크에 보일 언론사 도메인. 외부 입력이라 http·https 만 링크로 만든다(아니면 null). */
export function articleHost(url: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return SAFE_PROTOCOLS.has(u.protocol) ? u.hostname.replace(/^www\./, "") : null;
  } catch {
    return null; // 주소 모양이 아님
  }
}
