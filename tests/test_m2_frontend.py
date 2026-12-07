"""M2 이슈 #3(2-1)·#4(2-2)·#5(2-3) 인수 테스트.

자동화 가능한 조건만 소스 grep 으로 확인한다. 제목 매칭 로직은
frontend/src/shared/lib/news-match.test.ts (node --test) 에서 확인.
화면 DOM·disabled·502·폭·콘솔 확인과 tsc·lint 는 브라우저 수동.
"""

import re
from pathlib import Path

import pytest

FRONTEND = Path(__file__).resolve().parents[1] / "frontend"
SRC = FRONTEND / "src"
SOURCE_SUFFIXES = {".ts", ".tsx"}
# 주석 제거: 블록 주석(/* */, JSX {/* */} 포함)과 줄 주석. "http://" 같은 문자열은 남김
BLOCK_COMMENT = re.compile(r"/\*.*?\*/", re.S)
LINE_COMMENT = re.compile(r"(?<![:\"'`])//.*")

CATALYST_PANEL = SRC / "widgets" / "catalyst-panel" / "ui" / "CatalystPanel.tsx"
CATALYST_ITEM = SRC / "entities" / "catalyst" / "ui" / "CatalystItem.tsx"
CATALYST_BARS = SRC / "entities" / "catalyst" / "ui" / "CatalystBars.tsx"
NEWS_MATCH = SRC / "shared" / "lib" / "news-match.ts"
LIB_INDEX = SRC / "shared" / "lib" / "index.ts"


def _code(path: Path) -> str:
    """주석을 뺀 소스 (화면 문구 검사용)."""
    text = path.read_text(encoding="utf-8")
    return LINE_COMMENT.sub("", BLOCK_COMMENT.sub("", text))


def _src_files() -> list[Path]:
    files = [p for p in SRC.rglob("*") if p.is_file() and p.suffix in SOURCE_SUFFIXES]
    assert files, "frontend/src 소스 파일을 찾지 못함"
    return files


def _grep(pattern: str, comments: bool) -> list[str]:
    hits = []
    for p in _src_files():
        body = p.read_text(encoding="utf-8") if comments else _code(p)
        hits += [f"{p.relative_to(FRONTEND)}:{n}: {line.strip()}"
                 for n, line in enumerate(body.splitlines(), 1) if pattern in line]
    return hits


# --- #3 (2-1) 뉴스 제목 필터 ---

def test_news_empty_message_removed() -> None:
    hits = _grep("해당 기간 뉴스가 없습니다.", comments=True)
    assert not hits, "\n".join(hits)


def test_news_match_module_is_alias_free() -> None:
    # node --test 가 @/ 별칭을 못 풀므로 단일 파일 계약
    assert NEWS_MATCH.exists(), f"없음: {NEWS_MATCH.relative_to(FRONTEND)}"
    code = _code(NEWS_MATCH)
    assert re.search(r"export\s+(function|const)\s+titleMentions\b", code), "titleMentions export 없음"
    assert not re.search(r"from\s+[\"']@/", code), "@/ 별칭 import 사용"


def test_title_mentions_exported_from_lib_index() -> None:
    assert "titleMentions" in _code(LIB_INDEX), "shared/lib/index.ts 에서 titleMentions 를 내보내지 않음"


# --- #4 (2-2) 실시간 칸 숨김 ---

def test_baseline_pending_text_removed() -> None:
    hits = _grep("기준선 준비 중", comments=True)
    assert not hits, "\n".join(hits)


# --- #5 (2-3) 위협·경고 사건 문구 ---

def test_no_catalyst_word_in_screen_text() -> None:
    # 코드 주석은 범위 밖이라 제외
    hits = _grep("촉매", comments=False)
    assert not hits, "\n".join(hits)


# (파일, 화면에 있어야 할 문구). 숫자 보간(LIST_DAYS 등) 위치는 구현에 맡기고 고정 부분만 확인
# #145(설계 5-5·6절): 제목 "⚡"·90일 하루별 막대(CatalystBars)·최후통첩 알림을 빼고 14일 요약 막대와 설명 문구로 바꿈
PROPOSED_TEXT = [
    (CATALYST_PANEL, "위협·경고 사건"),
    (CATALYST_PANEL, "보도가 많다고 전쟁이 난다는 뜻은 아닙니다."),
    (CATALYST_PANEL, "일 동안 보도된 사건이 없습니다."),
    (CATALYST_PANEL, "종류별 사건 수: "),
    (CATALYST_PANEL, "A → B = A가 B를 향해 한 행동"),
    (CATALYST_PANEL, "기사에서 나라를 알아낼 수 없는 경우입니다(무장단체·시위대이거나"),
    (CATALYST_PANEL, "밑줄 친 글은 그 사건을 가장 많이 다룬 기사입니다."),
    (CATALYST_PANEL, "제목은 기사 주소에서 뽑은 것이라 원문 제목과 다를 수 있습니다."),
]


@pytest.mark.parametrize(("path", "text"), PROPOSED_TEXT, ids=[t for _, t in PROPOSED_TEXT])
def test_proposed_text_present(path: Path, text: str) -> None:
    assert text in _code(path), f"{path.name} 에 문구 없음: {text}"


@pytest.mark.parametrize("text", ["⚡ 위협·경고 사건", "하루별 보도량", "최후통첩 보도가", "CatalystBars"])
def test_removed_catalyst_text_absent(text: str) -> None:
    # #145: 90일 하루별 막대·최후통첩 알림·옛 제목이 소스(주석 제외)에 남지 않음
    hits = _grep(text, comments=False)
    assert not hits, "\n".join(hits)


def test_catalyst_bars_removed() -> None:
    assert not CATALYST_BARS.exists(), f"남아 있음: {CATALYST_BARS.relative_to(FRONTEND)}"


def test_item_shows_report_count() -> None:
    # #144(설계 8절): mentions 는 기사 수가 아니라 GDELT 언급 수라 "보도 언급 N회 · 사건 N건"(N 은 천 단위 쉼표 함수를 거쳐도 됨)
    code = _code(CATALYST_ITEM)
    assert re.search(r"보도 언급 \{[^}]*event\.mentions[^}]*\}회 · 사건 \{[^}]*event\.events[^}]*\}건", code), \
        "'보도 언급 {event.mentions}회 · 사건 {event.events}건' 형식 아님"
    assert not re.search(r"보도\s*\{event\.mentions\}\s*건", code), "옛 '보도 N건' 형식이 남음"


# 국적 미상: #144 에서 "특정 안 됨"으로 바뀜. CatalystBars 는 #145 에서 지움(test_catalyst_bars_removed)
OLD_TEXT = ["최근 90일 일별 언급량", "주요 사건", "최후통첩 신호가", "위협 · 최후통첩 · 무력 시위<", "국적 미상"]


@pytest.mark.parametrize("text", OLD_TEXT)
def test_old_catalyst_text_removed(text: str) -> None:
    hits = [f"{p.name}: {text}" for p in (CATALYST_PANEL, CATALYST_ITEM) if text in _code(p)]
    assert not hits, "\n".join(hits)


# #144(설계 5-5, 명세 변경): 유형 배지 → 종류 표식(사각형, 토큰 색) + 종류 이름 + 고정 풀이. 풀이는 설계와 글자 그대로
TYPE_INFO_LINES = [
    '최후통첩: { mark: "bg-catalyst-ultimatum-badge", meaning: "요구를 들어주지 않으면 강제 조치를 하겠다고 경고" }',
    '"군사력 위협": { mark: "bg-catalyst-threat-badge", meaning: "군사 행동을 하겠다고 위협" }',
    '"무력 시위": { mark: "bg-catalyst-show-of-force-badge", meaning: "병력·무기를 움직여 힘을 과시" }',
]


@pytest.mark.parametrize("line", TYPE_INFO_LINES)
def test_type_marks_and_meanings(line: str) -> None:
    assert line in _code(CATALYST_ITEM)
