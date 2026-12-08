// 휴대폰 경계(설계 5-3): 이 폭(px) 미만이 휴대폰 배치. md·lg·xl 밖의 유일한 경계이고 값은 여기 하나다.
// - JS 는 이 상수로 matchMedia(`(width < ${PHONE_MAX_PX}px)`)를 만든다.
// - Tailwind 는 소스에서 클래스 글자를 그대로 찾으므로 CSS 는 max-[860px]:·min-[860px]: 를 글자째 쓴다.
//   src 의 임의 폭 변형이 모두 이 값인지는 layout.test.ts 가 본다.
export const PHONE_MAX_PX = 860;

// 휴대폰 아래 요약 시트 높이(설계 5-3). 시트(widgets/summary-panel)와 홈 아래 여백·무대 관찰 범위가 같이 쓴다
export const SHEET_PEEK_PX = 170; // 접힌 높이(이름·점수가 보임)
export const SHEET_OPEN_VH = 82; // 펼친 높이(화면 높이 %)
