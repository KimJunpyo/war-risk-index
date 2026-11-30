import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import { getCountries, pageCountry } from "@/views/country";

// 나라 상세 링크 공유 미리보기(#85). 루트 opengraph-image 와 같은 모양, 기본 글꼴에 한글이 없어 영문 나라 이름으로 표기.
// 점수·상태는 공유 서비스 캐시에 낡은 채 남으므로 넣지 않는다(Q10)
export const alt = "War Risk Index — 나라별 전쟁 가능성 지수";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const EN_NAMES = new Intl.DisplayNames(["en"], { type: "region" });

export default async function OpengraphImage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  // 페이지와 같은 대상 판정: 대상 밖 코드는 404
  const c = pageCountry(await getCountries(), code) ?? notFound();
  return new ImageResponse(
    (
      <div style={{
        width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center",
        padding: 80, background: "linear-gradient(135deg, #0b1220 0%, #111a2e 100%)", color: "#fff",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <svg viewBox="0 0 64 64" width={96} height={96}>
            <circle cx="32" cy="32" r="21" fill="none" stroke="#1e3a5f" strokeWidth="3" />
            <ellipse cx="32" cy="32" rx="9" ry="21" fill="none" stroke="#1e3a5f" strokeWidth="2.5" />
            <path d="M14 44l10-9 8 5 9-12 9-6" fill="none" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="50" cy="22" r="6" fill="#f43f5e" />
          </svg>
          <div style={{ fontSize: 48, fontWeight: 700, color: "#cbd5e1" }}>War Risk Index</div>
        </div>
        <div style={{ marginTop: 32, fontSize: 88, fontWeight: 700 }}>{EN_NAMES.of(c.iso2) ?? c.code}</div>
        <div style={{ marginTop: 16, fontSize: 28, color: "#94a3b8" }}>
          GDELT news events · UCDP armed conflict · travel advisories
        </div>
      </div>
    ),
    size,
  );
}
