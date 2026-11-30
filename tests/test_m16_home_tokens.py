"""M16 이슈 #87(4-1 색 토큰 전환 1: 공용 UI·홈 골격) 프론트 소스 인수 테스트.

계약 (구현은 이 계약을 따른다)
- 아래 CONVERTED 파일(주석 제외)에 팔레트 색 클래스
  `(text|bg|border|ring|divide|decoration|fill|stroke|accent|placeholder)-(white|black|neutral|gray|zinc|slate|stone|red|rose|amber|emerald|fuchsia|sky|blue|orange|violet)`
  0건. 변형 접두사(hover: 등)·투명도(/10, /[0.04])가 붙어도 같은 패턴으로 잡는다.
- frontend/app/globals.css 의 body 규칙은 색을 변수로만 쓴다(hex·rgb()·rgba() 0건, --page-glow·--background·--foreground 사용).
  스크롤바 thumb 변수(--scrollbar-thumb·-hover)는 이미 변수라 값은 그대로 둔다(tests/test_m13_tokens.py 가 값을 고정).
- 이번에 더한 토큰(page-glow 등)의 @theme inline 매핑은 tests/test_m13_tokens.py TOKENS 가 확인한다.

화면 실측: frontend/e2e/theme-tokens.spec.ts(Firefox·WebKit, 다크). 토큰 다크 계산값 = 원래 클래스, body 배경 = 바꾸기 전 값.
"""

import re
from pathlib import Path

FRONTEND = Path(__file__).resolve().parents[1] / "frontend"
SRC = FRONTEND / "src"
GLOBALS_CSS = FRONTEND / "app" / "globals.css"
CONVERTED = [
    SRC / "views" / "home" / "ui" / "HomePage.tsx",
    SRC / "entities" / "live" / "ui" / "LiveBadge.tsx",
    SRC / "features" / "select-pair" / "ui" / "PairTabs.tsx",
    SRC / "widgets" / "weekly-movers" / "ui" / "WeeklyMovers.tsx",
    SRC / "widgets" / "site-footer" / "ui" / "SiteFooter.tsx",
    SRC / "entities" / "news" / "ui" / "NewsCard.tsx",
    SRC / "entities" / "country" / "ui" / "Opponents.tsx",
    SRC / "entities" / "pair" / "ui" / "GradeBadge.tsx",
]
BLOCK_COMMENT = re.compile(r"/\*.*?\*/", re.S)
LINE_COMMENT = re.compile(r"(?<![:\"'`])//.*")
# 앞뒤로 붙은 변형 접두사·투명도까지 클래스 한 덩어리로 잡아 메시지에 남긴다
PALETTE = re.compile(
    r"[^\s\"'`{}]*(?:text|bg|border|ring|divide|decoration|fill|stroke|accent|placeholder)-"
    r"(?:white|black|neutral|gray|zinc|slate|stone|red|rose|amber|emerald|fuchsia|sky|blue|orange|violet)(?![a-z])[^\s\"'`{}]*"
)
COLOR_LITERAL = re.compile(r"#[0-9a-fA-F]{3,8}\b|\brgba?\(")


def _code(path: Path) -> str:
    """주석을 뺀 소스."""
    assert path.exists(), f"없음: {path.relative_to(FRONTEND)}"
    text = BLOCK_COMMENT.sub("", path.read_text(encoding="utf-8"))
    return text if path.suffix == ".css" else LINE_COMMENT.sub("", text)


def test_no_palette_color_in_converted_files() -> None:
    offenders = [f"{p.relative_to(FRONTEND).as_posix()}: {m.group(0)}"
                 for p in CONVERTED for m in PALETTE.finditer(_code(p))]
    assert offenders == [], f"팔레트 색 클래스 {len(offenders)}건\n" + "\n".join(offenders)


def test_body_colors_are_variables() -> None:
    m = re.search(r"(?m)^body\s*\{([^}]*)\}", _code(GLOBALS_CSS))
    assert m, "globals.css 에 body 규칙 없음"
    body = m.group(1)
    assert COLOR_LITERAL.findall(body) == [], "body 에 색 값이 직접 있음"
    for var in ("var(--page-glow)", "var(--background)", "var(--foreground)"):
        assert var in body, f"body 에 {var} 없음"
