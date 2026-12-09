import Link from "next/link";
import { ThemeSwitch } from "@/features/switch-theme";
import { KitCalculator, KitChecklist, KitSummary } from "@/widgets/emergency-kit";
import { SavedShelters } from "@/widgets/nearby-shelters";
import { OfflineStatus } from "@/widgets/offline-status";
import { SiteFooter } from "@/widgets/site-footer";
import { AlertList } from "./AlertList";
import { EmbassyDirectory } from "./EmbassyDirectory";

// 영역 제목(#173 v9): 경보 상세의 "지금 할 일 3가지"와 같은 크기. 준비 상태는 요약 칸이라 작은 제목
const SECTION_TITLE = "mb-1 text-lg font-semibold text-fg-strong";
const SMALL_TITLE = "mb-2 text-sm font-semibold tracking-wide text-fg-soft";
const LEDE = "mb-4 max-w-prose text-sm text-fg-soft";
// 영역 id. 홈 체크리스트 카드(/emergency#kit)·홈 대피소 저장 안내(/emergency#saved-shelters, SavedShelters 안)가 이 id 로 온다
const READINESS = { id: "readiness", name: "우리 집 준비 상태" };
const KIT = { id: "kit", name: "비상 가방과 집 비축" };
const CALC = { id: "calc", name: "물과 식량, 그리고 장보기" };
const ALERTS = { id: "alerts", name: "경보가 울리면" };
const EMBASSY = { id: "embassies", name: "해외에서 연락할 곳" };
const SHELTERS = { id: "offline-shelters", name: "인터넷 없이 볼 대피소" };
// 아이폰 안내 출처: "7-Day Cap on All Script-Writeable Storage"·"Home Screen Web Application Domain Exempt From ITP" 절
const WEBKIT_STORAGE_DOC = "https://webkit.org/tracking-prevention/";

/** 비상 대비 안내 첫 화면(#173 v9 배치, 설계 3절): 머리말(오프라인 안내) → 우리 집 준비 상태 → 비상 가방과 집 비축(무대·탭)
 *  → 물과 식량, 그리고 장보기(계산기·장보기 목록) → 경보가 울리면(5줄 → 경보 상세) → 해외에서 연락할 곳 → 인터넷 없이 볼 대피소 → 푸터.
 *  행동요령 문장·출처는 상세의 "더 보기"에 있다. 정적 페이지라 API 를 부르는 위젯(홈 데이터 위젯 등)은 두지 않는다
 *  (준비 상태·가방 담기·계산기는 브라우저 안에서만 동작하는 클라이언트 위젯, 푸터는 정적 출처 목록만 그림).
 *  재외공관만 서버에서 받아 HTML 에 넣고 하루 단위로 다시 만든다(#77, 브라우저 요청 없음). 저장한 대피소는 Cache Storage 에서만 읽는다 */
export function EmergencyPage() {
  return (
    <main className="mx-auto w-full max-w-page px-4 py-6 md:px-6 md:py-8 lg:px-8">
      <header className="mb-6">
        <Link href="/" className="text-sm text-fg-muted hover:text-fg">
          <span aria-hidden="true">←</span> 전체 지도
        </Link>
        {/* 테마 전환(#91): 뒤로 링크 줄 오른쪽 */}
        <ThemeSwitch className="float-right ml-3" />
        <h1 className="mt-3 text-xl font-bold tracking-tight text-fg-strong md:text-2xl">비상 대비 안내</h1>
        <p className="mt-3 rounded-xl border border-line px-4 py-3 text-xs text-fg-soft">
          개인이 만든 참고용 안내입니다. 정부·민방위의 공식 경보와 안내가 항상 우선합니다.
        </p>
        <OfflineStatus />
        {/* Safari 는 7일 동안 쓰지 않은 사이트의 서비스 워커·Cache Storage 를 지울 수 있고 홈 화면 웹 앱은 예외(plan.md 사실 6) */}
        <p className="mt-2 text-xs leading-relaxed text-fg-muted">
          아이폰·아이패드 Safari는 7일 넘게 이 사이트를 열지 않으면 저장본을 지울 수 있습니다. 공유 → 홈 화면에 추가하면 유지됩니다.{" "}
          <a href={WEBKIT_STORAGE_DOC} target="_blank" rel="noreferrer" className="underline decoration-link-line hover:text-fg">
            WebKit 추적 방지 문서
          </a>
        </p>
      </header>

      <section id={READINESS.id} aria-labelledby={`${READINESS.id}-title`}>
        <h2 id={`${READINESS.id}-title`} className={SMALL_TITLE}>{READINESS.name}</h2>
        <KitSummary />
      </section>

      <section id={KIT.id} aria-labelledby={`${KIT.id}-title`} className="mt-10">
        <h2 id={`${KIT.id}-title`} className={`${SECTION_TITLE} mb-3`}>{KIT.name}</h2>
        <KitChecklist />
      </section>

      <section id={CALC.id} aria-labelledby={`${CALC.id}-title`} className="mt-10">
        <h2 id={`${CALC.id}-title`} className={SECTION_TITLE}>{CALC.name}</h2>
        <p className={LEDE}>함께 사는 사람 수와 버틸 날을 고르면 필요한 물·식량과 장보기 목록이 바뀝니다.</p>
        <KitCalculator />
      </section>

      <section id={ALERTS.id} aria-labelledby={`${ALERTS.id}-title`} className="mt-10">
        <h2 id={`${ALERTS.id}-title`} className={SECTION_TITLE}>{ALERTS.name}</h2>
        <p className={LEDE}>울린 경보를 누르면 해야 할 일을 차례대로 보여 드립니다. 사이렌이 울리는 건 공습경보와 핵경보뿐입니다.</p>
        <AlertList />
      </section>

      <section id={EMBASSY.id} aria-labelledby={`${EMBASSY.id}-title`} className="mt-10">
        <h2 id={`${EMBASSY.id}-title`} className={SECTION_TITLE}>{EMBASSY.name}</h2>
        <p className={LEDE}>해외에서 사건·사고를 당하면 먼저 영사콜센터로 전화하세요. 나라를 펼치면 그 나라의 대사관·총영사관 번호가 나옵니다.</p>
        <EmbassyDirectory />
      </section>

      <section id={SHELTERS.id} aria-labelledby={`${SHELTERS.id}-title`} className="mt-10">
        <h2 id={`${SHELTERS.id}-title`} className={SECTION_TITLE}>{SHELTERS.name}</h2>
        <p className={LEDE}>홈에서 우리 동네 대피소를 찾은 뒤 이 기기에 저장하면, 인터넷이 끊겨도 여기서 볼 수 있습니다.</p>
        <SavedShelters />
      </section>

      <SiteFooter />
    </main>
  );
}
