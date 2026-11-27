"""M8 이슈 #31(1-1 보조 글자 명도 대비 4.5:1)·#32(1-2 링크 밑줄 대비 3:1) 프론트 소스 인수 테스트.
M16 이슈 #89(4-3)에서 계약을 바꿨다.

계약 변경(#89): "어두운 회색 글자·밑줄 금지"에서 "팔레트 색·hex 금지, 색은 토큰만"으로.
- 이유: 라이트 테마에서는 어두운 글자가 필요하다. 그래서 옛 계약(text-neutral-500 이상 어두운 회색 금지)이 맞지 않는다.
  색은 토큰(frontend/app/globals.css 대응표)으로만 쓰고, 테마별 값과 대비는 토큰에서 지킨다.
- 옛 계약 셋(어두운 회색 글자·채움, 옛 지도 회색 #6b7280, 어두운 밑줄)은 아래 계약이 모두 포함한다(팔레트 클래스·hex 전부 금지).

계약 (구현은 이 계약을 따른다)
- frontend/src 와 frontend/app 의 .ts/.tsx 전체(glob, 주석 제외, 단위 테스트 *.test.ts 제외)에
  - 팔레트 색 클래스 `(text|bg|border|ring|divide|decoration|fill|stroke|outline|from|to|via|shadow|accent|caret|placeholder)-`
    `(white|black|neutral|gray|zinc|slate|stone|red|rose|amber|emerald|fuchsia|sky|blue|orange|violet|yellow|green|lime|teal|`
    `cyan|indigo|purple|pink)` 0건. 변형 접두사(hover:·backdrop: 등)·투명도(/50)·방향(border-t-)이 붙어도 같은 패턴으로 잡는다.
  - hex 색(HTML 문자 참조 &#...; 는 제외)과 rgb()·hsl()·oklch() 같은 색 함수 0건.
  파일 목록이 아니라 폴더 전체라 새 화면(예: 나라 상세 /countries/[code])도 들어오는 대로 검사된다.
- 계약에서 빼는 것(다크 브랜드 색을 그대로 둠): 아이콘·OG·manifest 파일(app/**/apple-icon.tsx, app/**/opengraph-image.tsx,
  app/manifest.ts; app/icon.svg 는 .ts/.tsx 가 아님)과 app/layout.tsx 의 viewport.themeColor 값
  (브라우저 UI 색 메타 태그라 CSS 변수를 쓸 수 없고, 4-4 에서 라이트·다크 hex 두 개가 들어간다).

화면 실측: frontend/e2e/contrast.spec.ts(Firefox·WebKit, 폭 360/768/1080/1440 × 상태별 보이는 글자 전부,
기준 4.5:1·큰 글자 3:1, 밑줄 3:1·같은 요소의 글자 대비 이하)와 토큰 단위 대비(text-fg-muted 4.5:1, decoration-link-line 3:1).
토큰 다크 계산값 = 원래 클래스는 frontend/e2e/theme-tokens.spec.ts.
"""

import re
from pathlib import Path

FRONTEND = Path(__file__).resolve().parents[1] / "frontend"
SRC = FRONTEND / "src"
APP = FRONTEND / "app"
BLOCK_COMMENT = re.compile(r"/\*.*?\*/", re.S)
LINE_COMMENT = re.compile(r"(?<![:\"'`])//.*")
UTILITY = r"(?:text|bg|border(?:-[xytrblse])?|ring(?:-offset)?|divide|decoration|fill|stroke|outline|from|to|via|shadow|accent|caret|placeholder)"
PALETTE_NAME = (
    r"(?:white|black|neutral|gray|zinc|slate|stone|red|rose|amber|emerald|fuchsia|sky|blue|orange|violet"
    r"|yellow|green|lime|teal|cyan|indigo|purple|pink)"
)
# 앞뒤로 붙은 변형 접두사·투명도(/50)까지 클래스 한 덩어리로 잡아 메시지에 남긴다
PALETTE = re.compile(r"[^\s\"'`{}]*" + UTILITY + "-" + PALETTE_NAME + r"(?![a-z])[^\s\"'`{}]*")
HEX = re.compile(r"(?<!&)#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])")
COLOR_FN = re.compile(r"\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(")
# 계약에서 빼는 파일(app 아래 어느 폴더든 이 이름이면 뺌)
EXCLUDED_NAMES = {"apple-icon.tsx", "opengraph-image.tsx"}
EXCLUDED_FILES = {APP / "manifest.ts"}
LAYOUT = APP / "layout.tsx"
THEME_COLOR = re.compile(r"themeColor\s*:\s*(?:\"[^\"]*\"|'[^']*'|\[[^\]]*\])")


def _code(path: Path) -> str:
    """주석을 뺀 소스(layout.tsx 는 themeColor 값도 뺌)."""
    text = LINE_COMMENT.sub("", BLOCK_COMMENT.sub("", path.read_text(encoding="utf-8")))
    return THEME_COLOR.sub("themeColor: _", text) if path == LAYOUT else text


def _files() -> list[Path]:
    files = [p for d in (SRC, APP) for p in sorted(d.rglob("*"))
             if p.suffix in (".ts", ".tsx") and not p.name.endswith(".test.ts")
             and not (p.is_relative_to(APP) and p.name in EXCLUDED_NAMES) and p not in EXCLUDED_FILES]
    assert files, "검사할 소스를 찾지 못함"
    return files


def _offenders(*patterns: re.Pattern[str]) -> list[str]:
    """위반 위치: '파일:줄: 클래스(또는 값)'."""
    return [f"{p.relative_to(FRONTEND).as_posix()}:{n}: {m.group(0)}"
            for p in _files() for n, line in enumerate(_code(p).splitlines(), 1)
            for pat in patterns for m in pat.finditer(line)]


def test_no_palette_color_class() -> None:
    offenders = _offenders(PALETTE)
    assert offenders == [], f"팔레트 색 클래스 {len(offenders)}건(토큰만 쓴다)\n" + "\n".join(offenders)


def test_no_hex_or_color_function() -> None:
    offenders = _offenders(HEX, COLOR_FN)
    assert offenders == [], f"hex·색 함수 {len(offenders)}건(토큰만 쓴다)\n" + "\n".join(offenders)


def test_exclusions_still_exist() -> None:
    # 빼는 파일이 없어지거나 이름이 바뀌면 이 예외 목록을 다시 본다
    for p in [APP / "apple-icon.tsx", APP / "opengraph-image.tsx", *EXCLUDED_FILES, LAYOUT]:
        assert p.exists(), f"없음: {p.relative_to(FRONTEND).as_posix()}"
    assert THEME_COLOR.search(LAYOUT.read_text(encoding="utf-8")), "layout.tsx 에 themeColor 없음"
