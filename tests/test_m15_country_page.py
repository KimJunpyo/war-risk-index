"""M15 이슈 #83(3-2 나라 상세 페이지 서버 렌더) 프론트 소스 인수 테스트.

계약 (구현은 이 계약을 따른다)
- 새 화면 소스: frontend/app/countries/** 와 frontend/src/views/country/** 의 .ts/.tsx(테스트 파일 제외). 두 폴더 모두 하나 이상 있다.
- 서버 컴포넌트·캐시 함수: 위 소스(주석 제외)에 "use client" 없음. 현재 시각(Date.now·인자 없는 new Date()·useNow)과
  cookies()·headers() 를 읽지 않는다(재생성마다 출력이 바뀌면 ISR 쓰기가 생김, plan.md 8절).
- 색은 #71(1-1) 의미 색 토큰만 쓴다: 팔레트 색 클래스·hex 색·색 함수 0건(tests/test_m13_emergency.py 와 같은 패턴).
  예외: opengraph-image.tsx(#85, ImageResponse 는 CSS 변수를 못 써 루트 OG 이미지처럼 색 값을 직접 씀).
- 캐시 함수(views/country/api/*.ts)는 "use cache" 와 사용자 정의 cacheLife(COUNTRY_PAGE_LIFE: stale 5분·revalidate 6시간·expire 2일, Q9)를 쓴다.

화면 실측: frontend/e2e/country-page.spec.ts(자바스크립트 실행 전 HTML·404·메타데이터·영역 숨김·넘침·콘솔 오류),
명도 대비: frontend/e2e/contrast.spec.ts 의 "나라 상세 기본(우크라이나)" 상태. 대상·영역 판정 단위 테스트는 country-page.test.ts.
"""

import re
from pathlib import Path

FRONTEND = Path(__file__).resolve().parents[1] / "frontend"
APP_COUNTRIES = FRONTEND / "app" / "countries"
VIEW_COUNTRY = FRONTEND / "src" / "views" / "country"
API = VIEW_COUNTRY / "api"
BLOCK_COMMENT = re.compile(r"/\*.*?\*/", re.S)
LINE_COMMENT = re.compile(r"(?<![:\"'`])//.*")
UTILITY = r"(?:text|bg|border(?:-[xytrblse])?|ring(?:-offset)?|divide|decoration|fill|stroke|outline|from|to|via|shadow|accent|caret|placeholder)"
PALETTE_NAME = (
    r"(?:white|black|neutral|gray|zinc|slate|stone|red|rose|amber|emerald|fuchsia|sky|blue|orange|violet"
    r"|yellow|green|lime|teal|cyan|indigo|purple|pink)"
)
PALETTE = re.compile(r"[^\s\"'`{}]*" + UTILITY + "-" + PALETTE_NAME + r"(?![a-z])[^\s\"'`{}]*")
HEX = re.compile(r"(?<!&)#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])")
COLOR_FN = re.compile(r"\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(")
USE_CLIENT = re.compile(r"[\"']use client[\"']")
# 인자 없는 new Date() 만 잡는다(new Date(iso) 같은 고정 값 변환은 현재 시각이 아님)
NOW = re.compile(r"\bDate\.now\b|\bnew\s+Date\s*\(\s*\)|\buseNow\b|\bcookies\s*\(|\bheaders\s*\(")
CACHE_LIFE = re.compile(r"cacheLife\(\s*COUNTRY_PAGE_LIFE\s*\)")
USE_CACHE = re.compile(r"[\"']use cache[\"']")


def _code(path: Path) -> str:
    """주석을 뺀 소스."""
    return LINE_COMMENT.sub("", BLOCK_COMMENT.sub("", path.read_text(encoding="utf-8")))


def _sources() -> list[Path]:
    """새 화면 소스(.ts/.tsx, 테스트 제외). 폴더마다 하나 이상 있어야 한다(검사할 파일이 없어 통과하는 것을 막음)."""
    files: list[Path] = []
    for d in (APP_COUNTRIES, VIEW_COUNTRY):
        found = [p for p in sorted(d.rglob("*.ts*")) if p.suffix in (".ts", ".tsx") and not p.name.endswith(".test.ts")]
        assert found, f"소스 없음: {d.relative_to(FRONTEND).as_posix()}"
        files += found
    return files


def _offenders(pattern: re.Pattern[str], skip: tuple[str, ...] = ()) -> list[str]:
    """위반 위치: '파일: 일치한 글자'. skip 은 빼고 볼 파일 이름."""
    return [f"{p.relative_to(FRONTEND).as_posix()}: {m.group(0)}"
            for p in _sources() if p.name not in skip for m in pattern.finditer(_code(p))]


def test_server_only_without_current_time() -> None:
    assert _offenders(USE_CLIENT) == []
    assert _offenders(NOW) == []


def test_now_pattern_self_check() -> None:
    assert NOW.search("const t = Date.now();") and NOW.search("new Date()") and NOW.search("useNow(")
    assert not NOW.search('new Date("2026-11-10")')


# 나라별 OG 이미지(#85)는 CSS 변수를 못 쓰는 ImageResponse 라 루트 opengraph-image 처럼 색 값을 직접 쓴다(색 검사 예외)
OG_IMAGE = ("opengraph-image.tsx",)


def test_token_colors_only() -> None:
    assert _offenders(PALETTE, OG_IMAGE) == []
    assert _offenders(HEX, OG_IMAGE) == []
    assert _offenders(COLOR_FN, OG_IMAGE) == []


def test_cache_functions_use_custom_life() -> None:
    files = sorted(API.glob("*.ts"))
    assert files, "캐시 함수 없음"
    for p in files:
        code = _code(p)
        assert USE_CACHE.search(code) and CACHE_LIFE.search(code), p.name
    life = _code(API / "get-countries.ts")
    assert re.search(r"stale:\s*5\s*\*\s*60\b", life)
    assert re.search(r"revalidate:\s*6\s*\*\s*60\s*\*\s*60\b", life)
    assert re.search(r"expire:\s*2\s*\*\s*24\s*\*\s*60\s*\*\s*60\b", life)
