"""위협·경고 사건(촉매)에 대표 기사 주소(GDELT SOURCEURL)를 남기는지 확인한다.

대표 기사 = 같은 묶음(날짜·누가·누구에게·종류) 안에서 언급이 가장 많은 사건의 SOURCEURL.
"""

import csv
from pathlib import Path

import pandas as pd

import country_collect
import gdelt_collect
from backend.app import main
from gdelt_collect import COL_A1, COL_A2, COL_CODE, COL_MENTIONS, COL_QUAD, COL_ROOT, COL_URL


def _events(rows: list[tuple[str, str, str, str, str, str]]) -> pd.DataFrame:
    """(행위자1, 행위자2, 코드, 루트, 언급 수, 주소) → load_events 와 같은 모양의 표."""
    return pd.DataFrame({COL_A1: [r[0] for r in rows], COL_A2: [r[1] for r in rows],
                         COL_CODE: [r[2] for r in rows], COL_ROOT: [r[3] for r in rows],
                         COL_QUAD: ["3"] * len(rows), COL_MENTIONS: [r[4] for r in rows],
                         COL_URL: [r[5] for r in rows]})


def test_country_aggregate_keeps_url_of_most_mentioned_event() -> None:
    df = _events([("KOR", "PRK", "138", "13", "3", "https://a.example/1"),
                  ("KOR", "PRK", "1381", "13", "9", "https://b.example/2"),
                  ("USA", "", "139", "13", "2", "https://c.example/3")])
    _, cats = country_collect.aggregate(df, "20261202")
    by = {(c["src"], c["dst"], c["type"]): c for c in cats}
    assert by[("KOR", "PRK", "군사력 위협")]["url"] == "https://b.example/2"
    assert by[("KOR", "PRK", "군사력 위협")]["mentions"] == 12
    assert by[("USA", "", "최후통첩")]["url"] == "https://c.example/3"
    assert "url" in country_collect.CAT_FIELDS


def test_aggregate_without_url_column_leaves_url_empty() -> None:
    # 2013년 이전 월별 파일처럼 SOURCEURL 열이 없는 표
    df = _events([("KOR", "PRK", "138", "13", "3", "")]).drop(columns=[COL_URL])
    _, cats = country_collect.aggregate(df, "201201")
    assert cats[0]["url"] == ""


def test_url_column_position_by_file_kind() -> None:
    # 1.0 일별 58열(SOURCEURL 57), 2.0 15분 61열(SOURCEURL 60), 1.0 월별(2013-04 이전)은 열 없음
    assert gdelt_collect.url_column(gdelt_collect.url_for("20261202")) == 57
    assert gdelt_collect.url_column("https://data.gdeltproject.org/gdeltv2/20261203071500.export.CSV.zip") == 60
    assert gdelt_collect.url_column(gdelt_collect.url_for("201201")) is None


def test_old_csv_gets_empty_url_column(tmp_path: Path) -> None:
    path = tmp_path / "cat.csv"
    path.write_text("key,src,dst,type,mentions,events\n20261201,KOR,PRK,최후통첩,4,1\n", encoding="utf-8")
    gdelt_collect.ensure_columns(path, country_collect.CAT_FIELDS)
    with open(path, encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
    assert list(rows[0]) == country_collect.CAT_FIELDS
    assert rows[0]["url"] == "" and rows[0]["mentions"] == "4"
    before = path.read_bytes()
    gdelt_collect.ensure_columns(path, country_collect.CAT_FIELDS)  # 이미 있으면 그대로
    assert path.read_bytes() == before


def test_catalyst_response_has_url_of_most_mentioned_row() -> None:
    # 일별 행과 15분 행이 같은 날·같은 묶음으로 합쳐질 때도 언급이 많은 쪽 주소
    cat = pd.DataFrame({"key": ["20261202", "20261202000000", "20261201"],
                        "src": ["KOR", "KOR", "PRK"], "dst": ["PRK", "PRK", "KOR"],
                        "type": ["무력 시위"] * 3, "mentions": [2, 7, 1], "events": [1, 1, 1],
                        "url": ["https://a.example", "https://b.example", ""]})
    ev = main._catalyst_response(cat, 90)["events"]
    assert ev[0]["url"] == "https://b.example" and ev[0]["mentions"] == 9
    assert ev[1]["url"] is None  # 주소가 없으면 null


def test_catalyst_response_without_url_column() -> None:
    cat = pd.DataFrame({"key": ["20261202"], "src": ["KOR"], "dst": ["PRK"], "type": ["무력 시위"],
                        "mentions": [2], "events": [1]})
    assert main._catalyst_response(cat, 90)["events"][0]["url"] is None


def test_url_falls_back_to_next_row_when_top_has_none() -> None:
    # 언급 최다 행에 주소가 없으면 주소가 있는 다음 행
    df = _events([("KOR", "PRK", "138", "13", "9", ""), ("KOR", "PRK", "138", "13", "5", "https://b.example")])
    _, cats = country_collect.aggregate(df, "20261202")
    assert cats[0]["url"] == "https://b.example"
    cat = pd.DataFrame({"key": ["20261202", "20261202"], "src": ["KOR"] * 2, "dst": ["PRK"] * 2,
                        "type": ["무력 시위"] * 2, "mentions": [9, 5], "events": [1, 1], "url": ["", "https://b.example"]})
    assert main._catalyst_response(cat, 90)["events"][0]["url"] == "https://b.example"


def test_empty_csv_left_alone(tmp_path: Path) -> None:
    path = tmp_path / "cat.csv"
    path.write_bytes(b"")
    gdelt_collect.ensure_columns(path, country_collect.CAT_FIELDS)  # 0바이트 파일에서 죽지 않는다
    assert path.read_bytes() == b""
