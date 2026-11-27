"""M16 이슈 #90(4-4 라이트 테마 값·시스템 설정 따르기) 프론트 소스 인수 테스트.

계약 (구현은 이 계약을 따른다)
- frontend/app/globals.css 에 라이트 블록이 둘 있다.
  (1) `@media (prefers-color-scheme: light) { :root:where(:not([data-theme="dark"])) { … } }` — 시스템 라이트(다크 강제 제외)
  (2) `:root:where([data-theme="light"]) { … }` — 라이트 강제
  두 블록 본문(주석·공백 제외)은 같다. CSS 는 미디어 조건을 선택자로 묶을 수 없어 같은 목록을 두 번 적기 때문이다.
- 라이트 블록은 `color-scheme: light` 를 두고, 다크 :root 블록의 색 변수를 모두 덮어쓴다(스크롤바 크기 변수는 테마와 무관해 뺀다).
- 강제 색 블록(@media (forced-colors: active))은 라이트 블록보다 뒤에 있다. 우선순위가 같아(:where) 뒤에 오는 쪽이
  스크롤바 thumb 를 시스템 색으로 정한다.

화면 실측: frontend/e2e/contrast.spec.ts(라이트·다크 × 4폭 대비, 라이트 그래픽 3:1),
frontend/e2e/theme-tokens.spec.ts(다크 계산값 그대로, 라이트 적용·강제 규칙, theme-color 메타 둘).
"""

import re
from pathlib import Path

FRONTEND = Path(__file__).resolve().parents[1] / "frontend"
GLOBALS_CSS = FRONTEND / "app" / "globals.css"
BLOCK_COMMENT = re.compile(r"/\*.*?\*/", re.S)
DECLARATION = re.compile(r"(--[\w-]+|color-scheme)\s*:\s*([^;]+);")
SYSTEM_LIGHT = re.compile(r"@media\s*\(\s*prefers-color-scheme\s*:\s*light\s*\)\s*\{\s*:root:where\(:not\(\[data-theme=\"dark\"\]\)\)\s*\{")
FORCED_LIGHT = re.compile(r"(?m)^:root:where\(\[data-theme=\"light\"\]\)\s*\{")
FORCED_COLORS = re.compile(r"@media\s*\(\s*forced-colors\s*:\s*active\s*\)")
THEME_FREE = {"--scrollbar-size", "--scrollbar-size-hover", "--scrollbar-inset"}


def _css() -> str:
    return BLOCK_COMMENT.sub("", GLOBALS_CSS.read_text(encoding="utf-8"))


def _body(css: str, start: int) -> str:
    """start(여는 중괄호 바로 뒤)부터 짝이 맞는 닫는 중괄호까지."""
    depth, i = 1, start
    while depth:
        depth += {"{": 1, "}": -1}.get(css[i], 0)
        i += 1
    return css[start:i - 1]


def _decls(body: str) -> dict[str, str]:
    return {k: v.strip() for k, v in DECLARATION.findall(body)}


def _light_blocks(css: str) -> tuple[str, str]:
    system, forced = SYSTEM_LIGHT.search(css), FORCED_LIGHT.search(css)
    assert system, "시스템 라이트 블록 없음"
    assert forced, 'data-theme="light" 블록 없음'
    return _body(css, system.end()), _body(css, forced.end())


def _dark_vars(css: str) -> set[str]:
    """맨 위 :root 블록들(다크 값)의 변수 이름."""
    return {k for m in re.finditer(r"(?m)^:root\s*\{", css) for k in _decls(_body(css, m.end())) if k.startswith("--")}


def test_two_light_blocks_are_identical() -> None:
    system, forced = _light_blocks(_css())
    assert _decls(system) == _decls(forced), "시스템 라이트 블록과 data-theme=\"light\" 블록 값이 다름"
    assert " ".join(system.split()) == " ".join(forced.split()), "두 라이트 블록의 선언 순서·내용이 다름"


def test_light_block_overrides_every_color_variable() -> None:
    css = _css()
    light = _decls(_light_blocks(css)[0])
    assert light.get("color-scheme") == "light"
    missing = sorted(_dark_vars(css) - THEME_FREE - light.keys())
    assert missing == [], f"라이트 값이 없는 변수 {len(missing)}개: " + ", ".join(missing)


def test_forced_colors_block_after_light_blocks() -> None:
    css = _css()
    forced_colors = FORCED_COLORS.search(css)
    assert forced_colors, "강제 색 블록 없음"
    assert forced_colors.start() > max(SYSTEM_LIGHT.search(css).start(), FORCED_LIGHT.search(css).start()), \
        "강제 색 블록이 라이트 블록보다 앞에 있어 라이트 thumb 값이 이긴다"
