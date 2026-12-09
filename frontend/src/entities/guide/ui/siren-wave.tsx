// 사이렌 울림 모양(#173 경보 목록). 아이콘 묶음에서 옮긴 그림이 아니라 이 사이트가 그린 선이다(lucide 고지 대상 아님).
// 5초 오르고 3초 내림을 1분 동안(국민안전24 민방위 경보 기준): 8초 주기 하나를 가로 20, 7주기를 그린다
const W = 150;
const H = 22;
const PERIOD = 20;
const RISE = 12.5; // 주기 안에서 오르는 몫(5/8)
const TOP = 3;
const BOTTOM = 20;
const COUNT = 7;
const PATH = `M0 ${BOTTOM}` + Array.from({ length: COUNT }, (_, k) => ` L${k * PERIOD + RISE} ${TOP} L${(k + 1) * PERIOD} ${BOTTOM}`).join("");

/** 사이렌 모양 선. 색은 currentColor, 크기는 className. 옆 글자가 같은 내용을 말하므로 보조 기술에서는 숨긴다 */
export function SirenWave({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${W} ${H}`} className={className}>
      <path d={PATH} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
    </svg>
  );
}
