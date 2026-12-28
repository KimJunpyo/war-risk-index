import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { THEME_SCRIPT } from "@/features/switch-theme";
import { SITE_URL } from "@/shared/config/env";
import { PageScrollbar, ServiceWorkerRegistration } from "@/shared/ui";
import { Geist_Mono, IBM_Plex_Sans_KR } from "next/font/google";
import "./globals.css";

// 본문 글꼴(#142). 무게는 400·600·700만 받는다(한글 웹폰트가 커서). 한글은 unicode-range 조각으로 나뉘어 화면에 쓴 글자의 조각만 받는다.
// next/font 가 이 글꼴에 주는 부분집합은 latin·latin-ext 뿐이라 한글 부분집합은 고를 수 없다.
// preload 는 끈다: Google CSS 의 한글 조각에는 부분집합 주석이 없어 next/font 가 앞 무게의 "latin" 으로 읽고,
// subsets: ["latin"] 이면 600·700 한글 조각 184개까지 미리 받는다(홈 첫 로딩 글꼴 207개)
const plexSans = IBM_Plex_Sans_KR({
  variable: "--font-plex-sans",
  weight: ["400", "600", "700"],
  preload: false,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const TITLE = "전쟁 가능성 지수";
const DESCRIPTION =
  "전 세계 나라·국가 쌍의 갈등 뉴스가 평소보다 얼마나 늘었는지 점수로 보여주는 전쟁 위험 지표. GDELT 뉴스 이벤트와 UCDP 교전 기록, 15분 실시간 갱신, 점수별 행동 권고·여행경보 포함.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: `%s | ${TITLE}` },
  description: DESCRIPTION,
  applicationName: TITLE,
  keywords: ["전쟁 가능성", "전쟁 위험 지수", "지정학 리스크", "분쟁", "국방 뉴스", "여행경보", "GDELT", "UCDP", "war risk index"],
  alternates: { canonical: "/" },
  openGraph: { type: "website", locale: "ko_KR", url: "/", siteName: TITLE, title: TITLE, description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
  robots: { index: true, follow: true },
};

// 브라우저 UI 색은 시스템 설정을 따른다(globals.css 의 라이트·다크 --background 와 같은 값, #141). 색 메타 태그라 CSS 변수를 못 써 hex 로 둔다
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef0f2" },
    { media: "(prefers-color-scheme: dark)", color: "#07090d" },
  ],
  colorScheme: "light dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme 은 아래 인라인 스크립트가 하이드레이션 전에 붙이므로 <html> 속성 불일치 경고를 끈다(#91)
    <html
      lang="ko"
      className={`${plexSans.variable} ${geistMono.variable} no-native-scrollbar h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* 저장된 테마를 그리기 전에 붙인다(첫 화면 깜빡임 방지). 쿠키·헤더를 서버에서 읽지 않아 정적 렌더를 지킨다 */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <PageScrollbar />
        <ServiceWorkerRegistration />
        {/* 방문자 기록(쿠키 없음). 기록 스크립트 /_vercel/insights 는 Vercel 에만 있어 로컬 빌드·e2e 에서는 넣지 않는다 */}
        {process.env.VERCEL && <Analytics />}
      </body>
    </html>
  );
}
