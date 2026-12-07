const SAFE_PROTOCOLS = new Set(["http:", "https:"]);

/** 제목으로 칠 조각의 최소 단어 수(2자 이상 연속 글자를 단어로 센다) */
const MIN_TITLE_WORDS = 3;
const WORD = /[A-Za-z가-힣]{2,}/g;

export interface ArticleLink {
  href: string;
  host: string;
  /** 주소 경로에서 뽑은 제목. GDELT 는 제목을 주지 않아 slug 로 대신한다(못 뽑으면 null) */
  title: string | null;
}

/** 경로 조각 하나 → 제목 후보(디코딩 실패면 null) */
function slugToText(segment: string): string | null {
  let text: string;
  try {
    text = decodeURIComponent(segment);
  } catch {
    return null; // 깨진 퍼센트 인코딩
  }
  return text
    .replace(/\.\w+$/, "") // 확장자
    .replace(/\d{6,}/g, " ") // 기사 번호·붙은 날짜
    .replace(/[-_+]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\d{4} \d{1,2} \d{1,2} /, ""); // 앞쪽 날짜(2026 12 03)
}

/** 대표 기사 주소(GDELT SOURCEURL) → 링크 주소·언론사 도메인(www. 뺌)·제목. 외부 입력이라 http·https 만 링크로 만든다(아니면 null) */
export function articleLink(url: string | null): ArticleLink | null {
  if (!url) return null;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null; // 주소 모양이 아님
  }
  if (!SAFE_PROTOCOLS.has(u.protocol)) return null;
  const host = u.hostname.replace(/^www\./, "");
  // 쿼리·조각은 보지 않고 경로만 뒤에서부터 본다
  const segments = u.pathname.split("/").filter(Boolean).reverse();
  for (const segment of segments) {
    const text = slugToText(segment);
    if (text && (text.match(WORD)?.length ?? 0) >= MIN_TITLE_WORDS) {
      return { href: u.href, host, title: text.charAt(0).toUpperCase() + text.slice(1) };
    }
  }
  return { href: u.href, host, title: null };
}
