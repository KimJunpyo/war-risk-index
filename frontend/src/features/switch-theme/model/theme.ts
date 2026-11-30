// 테마 선택(시스템·라이트·다크) 저장 규칙과 첫 화면 인라인 스크립트(#91, plan.md 7-3).
// node --test 로 바로 돌리므로 별칭(@/) import 없이 단일 파일로 둔다.

export type ThemeChoice = "system" | "light" | "dark";

/** 이 브라우저에만 두는 테마 선택. 값은 light·dark 뿐이고, 시스템을 고르면 키를 지운다 */
export const THEME_STORAGE_KEY = "war-risk:theme:v1";

/** 저장소 원문 → 선택. 없거나 이상한 값은 시스템 */
export const parseTheme = (raw: string | null): ThemeChoice => (raw === "light" || raw === "dark" ? raw : "system");

/** 루트 레이아웃 <head> 인라인 스크립트: 그리기 전에 저장된 테마를 <html data-theme> 로 붙인다(깜빡임 방지).
 *  저장소 접근이 막히거나 값이 이상하면 아무것도 하지 않아 시스템 설정을 따른다 */
export const THEME_SCRIPT = `try{var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`;
