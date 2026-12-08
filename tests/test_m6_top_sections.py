"""M6 이슈 #21(2-1 상단 영역 반응형) 프론트 소스 인수 테스트.

계약 (구현은 이 계약을 따른다, plan.md 5-2 헤더~국가 쌍 탭 행)
- HomePage.tsx 헤더: 제목 text-2xl md:text-3xl(#146 시안 24·30px). 가이드 버튼은 모든 폭에서 글자 그대로 "점수 읽는 법"
  (#146 에서 "가이드 · 여행경보 단계"·md 미만 "가이드"만 보이던 계약을 바꿈).
- Panel.tsx: header 가 기본 flex-col(action 이 제목 아래 줄), md:flex-row 로 같은 줄.
- WorldMap.tsx: 주목 국가 목록 마크업이 없다(#149: 목록은 지도 아래 묶음 widgets/watch-list 로 옮김).
- HomePage.tsx 지도 아래 묶음·WeeklyMovers.tsx 오른·내린 나라: 기본 1열, 휴대폰 경계 min-[860px]:grid-cols-2(#149, 설계 5-3).
- PairTabs(국가 쌍 탭 줄)는 없다(#151, 설계 5-1의 2번: 지도 위 [나라 | 분쟁 쌍] 전환으로 대신). frontend/src 에 import 0건.

실측(헤더 한 줄·폭·높이·열 수·넘침)은 frontend/e2e/top-sections.spec.ts.
"""

import re
from pathlib import Path

FRONTEND = Path(__file__).resolve().parents[1] / "frontend"
SRC = FRONTEND / "src"
HOME = SRC / "views" / "home" / "ui" / "HomePage.tsx"
PANEL = SRC / "shared" / "ui" / "Panel.tsx"
WORLD_MAP = SRC / "widgets" / "world-map" / "ui" / "WorldMap.tsx"
WEEKLY = SRC / "widgets" / "weekly-movers" / "ui" / "WeeklyMovers.tsx"
GUIDE_NAME = "점수 읽는 법"
BLOCK_COMMENT = re.compile(r"/\*.*?\*/", re.S)
LINE_COMMENT = re.compile(r"(?<![:\"'`])//.*")
TOKEN = re.compile(r"[\w:\[\]().,/-]+")


def _code(path: Path) -> str:
    """주석을 뺀 소스."""
    assert path.exists(), f"없음: {path.relative_to(FRONTEND)}"
    return LINE_COMMENT.sub("", BLOCK_COMMENT.sub("", path.read_text(encoding="utf-8")))


def _tokens(path: Path) -> set[str]:
    return set(TOKEN.findall(_code(path)))


def _missing(path: Path, classes: list[str]) -> list[str]:
    tokens = _tokens(path)
    return [c for c in classes if c not in tokens]


def _header(code: str) -> str:
    m = re.search(r"<header\b.*?</header>", code, re.S)
    assert m, "HomePage 에 <header> 없음"
    return m.group(0)


def test_header_title_size() -> None:
    h1 = re.search(r"<h1\b[^>]*>", _header(_code(HOME)))
    assert h1, "헤더에 h1 없음"
    assert {"text-2xl", "md:text-3xl"} <= set(TOKEN.findall(h1.group(0)))


def test_header_guide_button_accessible_name() -> None:
    header = _header(_code(HOME))
    # 글자가 곧 접근 이름(모든 폭에서 보임, aria-label 로 덮지 않음)
    assert re.search(r">\s*" + GUIDE_NAME + r"\s*</button>", header)
    assert "aria-label" not in header


def test_panel_action_wraps_below_title() -> None:
    assert _missing(PANEL, ["flex-col", "md:flex-row", "md:items-center", "md:justify-between"]) == []


def test_world_map_has_no_watch_list() -> None:
    code = _code(WORLD_MAP)
    assert not [s for s in ("<aside", "watchList", "주목 국가", "WATCH_CRITERIA") if s in code]


def test_weekly_movers_columns() -> None:
    # 지도 아래 묶음은 HomePage 다른 영역과 섞여 있어 2열 클래스가 있는지만 본다(실측은 e2e/watch-movers.spec.ts)
    assert "min-[860px]:grid-cols-2" in _tokens(HOME)
    tokens = _tokens(WEEKLY)
    assert "min-[860px]:grid-cols-2" in tokens
    assert not {"grid-cols-2", "md:grid-cols-2", "lg:grid-cols-2"} & tokens, "기본 1열, 휴대폰 경계부터 2열"


def test_no_pair_tabs() -> None:
    # #151(명세 변경): 국가 쌍 탭 줄을 지웠다. 열 수 계약(test_pair_tabs_columns)도 함께 지움
    offenders = [p.relative_to(FRONTEND).as_posix() for p in SRC.rglob("*.ts*") if "PairTabs" in _code(p)]
    assert offenders == []
    assert not (SRC / "features" / "select-pair").exists()
