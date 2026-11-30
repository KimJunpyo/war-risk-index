"""M16 이슈 #88(4-2 색 토큰 전환 2: 지도·차트·등급·상태 색) 프론트 소스 인수 테스트.

계약 (구현은 이 계약을 따른다)
- frontend/src 의 .ts/.tsx(주석 제외)에 hex 색(#fff·#07090d 등, HTML 문자 참조 &#...; 는 제외)과 rgb(·rgba( 가 0건.
  단위 테스트 파일(*.test.ts)은 화면 색이 아니고 이슈 번호("#106")를 문자열에 쓰므로 뺀다.
- 아래 CONVERTED 파일(주석 제외)에 팔레트 색 클래스 0건. 패턴은 4-1(#87)과 같다:
  `(text|bg|border|ring|divide|decoration|fill|stroke|accent|placeholder)-(white|black|neutral|gray|zinc|slate|stone|red|rose|amber|emerald|fuchsia|sky|blue|orange|violet)`.
  변형 접두사(hover: 등)·투명도(/15)가 붙어도 같은 패턴으로 잡는다. 임의 값 hex(bg-[#05080e])는 위 hex 검사가 잡는다.
- frontend/app/globals.css 의 @theme inline 에 DATAVIZ_TOKENS 가 모두 `--color-<토큰>` 으로 정의돼 있다(토큰 유틸리티가 생기는 매핑).

화면 실측: frontend/e2e/theme-tokens.spec.ts(Firefox·WebKit, 다크). 토큰 클래스 다크 계산값 = 원래 hex·팔레트 값,
지도 나라 채움·등급 배지 4종·상태 점 5종·차트 선의 계산된 색 = 바꾸기 전 값, 가이드 모달 "지도 상태" 범례 점 = 지도 점.
"""

import re
from pathlib import Path

FRONTEND = Path(__file__).resolve().parents[1] / "frontend"
SRC = FRONTEND / "src"
GLOBALS_CSS = FRONTEND / "app" / "globals.css"
CONVERTED = [
    SRC / "widgets" / "world-map" / "ui" / "WorldMap.tsx",
    SRC / "entities" / "risk-index" / "ui" / "RiskChart.tsx",
    SRC / "shared" / "lib" / "grade.ts",
    SRC / "entities" / "country" / "model" / "types.ts",
    SRC / "entities" / "catalyst" / "ui" / "CatalystBars.tsx",
    SRC / "entities" / "catalyst" / "ui" / "CatalystItem.tsx",
    SRC / "entities" / "guide" / "model" / "guide.ts",
]
BLOCK_COMMENT = re.compile(r"/\*.*?\*/", re.S)
LINE_COMMENT = re.compile(r"(?<![:\"'`])//.*")
# 앞뒤로 붙은 변형 접두사·투명도까지 클래스 한 덩어리로 잡아 메시지에 남긴다
PALETTE = re.compile(
    r"[^\s\"'`{}]*(?:text|bg|border|ring|divide|decoration|fill|stroke|accent|placeholder)-"
    r"(?:white|black|neutral|gray|zinc|slate|stone|red|rose|amber|emerald|fuchsia|sky|blue|orange|violet)(?![a-z])[^\s\"'`{}]*"
)
HEX = re.compile(r"(?<!&)#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])")
RGB_FN = re.compile(r"\brgba?\(")
DECLARATION = re.compile(r"(--[\w-]+)\s*:\s*([^;{}]+)")
# globals.css "데이터 시각화 색 토큰" 블록, frontend/e2e/theme-tokens.spec.ts DATAVIZ_TOKENS 와 같은 목록
GRADES = ["calm", "tension", "high", "war"]
STATUSES = ["war", "civil-war", "armed-clash", "ceasefire", "defense-issue"]
CATALYST_TYPES = ["ultimatum", "threat", "show-of-force"]
DATAVIZ_TOKENS = (
    [f"grade-{g}{s}" for s in ("", "-fg", "-badge") for g in GRADES]
    + [f"status-{t}{s}" for s in ("", "-fg", "-badge") for t in STATUSES]
    + [f"map-{n}" for n in (
        "bg", "ocean-center", "ocean-edge", "sphere", "graticule", "highlight", "border", "no-data",
        "score-n25", "score-25", "score-50", "score-100", "score-150", "label", "label-muted",
        "tooltip", "control", "control-hover")]
    + [f"chart-{n}" for n in (
        "war", "high", "grid", "daily", "weekly", "blended", "cursor",
        "war-key", "high-key", "daily-key", "weekly-key", "blended-key")]
    + ["catalyst-bar", "catalyst-bar-hover"]
    + [f"catalyst-{t}{s}" for t in CATALYST_TYPES for s in ("-badge", "-fg")]
    + [f"band-{b}" for b in ("extreme", "high", "tension", "calm")]
    + ["chip", "row-hover", "row-selected"]
)


def _code(path: Path) -> str:
    """주석을 뺀 소스."""
    assert path.exists(), f"없음: {path.relative_to(FRONTEND)}"
    text = BLOCK_COMMENT.sub("", path.read_text(encoding="utf-8"))
    return text if path.suffix == ".css" else LINE_COMMENT.sub("", text)


def _theme_inline(css: str) -> str:
    """@theme inline 블록 본문(중괄호 짝 맞춤)."""
    m = re.search(r"@theme\s+inline\s*\{", css)
    assert m, "@theme inline 블록 없음"
    depth, i = 1, m.end()
    while depth and i < len(css):
        depth += {"{": 1, "}": -1}.get(css[i], 0)
        i += 1
    return css[m.end():i - 1]


def test_no_hex_or_rgb_in_src() -> None:
    files = [p for p in SRC.rglob("*") if p.suffix in {".ts", ".tsx"} and not p.name.endswith(".test.ts")]
    assert files, "frontend/src 소스 파일을 찾지 못함"
    offenders = [f"{p.relative_to(FRONTEND).as_posix()}:{n}: {m.group(0)}"
                 for p in files for n, line in enumerate(_code(p).splitlines(), 1)
                 for m in [*HEX.finditer(line), *RGB_FN.finditer(line)]]
    assert offenders == [], f"hex·rgb 색 {len(offenders)}건\n" + "\n".join(offenders)


def test_no_palette_color_in_converted_files() -> None:
    offenders = [f"{p.relative_to(FRONTEND).as_posix()}: {m.group(0)}"
                 for p in CONVERTED for m in PALETTE.finditer(_code(p))]
    assert offenders == [], f"팔레트 색 클래스 {len(offenders)}건\n" + "\n".join(offenders)


def test_dataviz_tokens_mapped_in_theme_inline() -> None:
    defined = {k for k, _ in DECLARATION.findall(_theme_inline(_code(GLOBALS_CSS)))}
    missing = [t for t in DATAVIZ_TOKENS if f"--color-{t}" not in defined]
    assert missing == [], f"@theme inline 에 없는 토큰 {len(missing)}개: " + ", ".join(missing)
