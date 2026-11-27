"""이슈 #82 나라 상세 대상 표시(low_mentions) 회귀 테스트.

build_country_index.main() 은 합성 입력·tmp 출력으로 돌려 country_meta.csv 의 열을 보고(실제 out/ 은 건드리지 않음),
/api/countries 는 M12 픽스처(열이 없는 옛 csv)와 열을 더한 사본으로 본다.
"""

from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

import build_country_index as bci
import live
import ucdp
from backend.app import main

FIX = Path(__file__).resolve().parent / "fixtures" / "m12"
HISTORY_DAYS = 800  # 주간 점수 기준선(364일 이상) + 최근 1년이 들어갈 길이
LOW, ENOUGH = "MLI", "FRA"  # 하루 평균 언급 999(무력 충돌로 목록에 남음) / 1000


def _run_main(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> pd.DataFrame:
    days = pd.date_range(end="2026-11-10", periods=HISTORY_DAYS)
    rng = np.random.default_rng(0)
    rows = [{"key": d.strftime("%Y%m%d"), "country": code, "mentions": mentions,
             "conflict_mentions": int(rng.integers(50, 150)), "total_mentions": 100_000}
            for d in days for code, mentions in ((LOW, bci.MIN_AVG_MENTIONS - 1), (ENOUGH, bci.MIN_AVG_MENTIONS))]
    country_file = tmp_path / "country.csv"
    pd.DataFrame(rows).to_csv(country_file, index=False)
    monthly = pd.DataFrame({"iso3": [LOW], "month": ["2026-09"], "type": ["state"], "deaths": [100], "events": [5]})
    monkeypatch.setattr(bci, "COUNTRY_FILE", country_file)
    monkeypatch.setattr(bci, "COUNTRY_INDEX_FILE", tmp_path / "country_index.csv")
    monkeypatch.setattr(bci, "COUNTRY_META_FILE", tmp_path / "country_meta.csv")
    monkeypatch.setattr(ucdp, "load", lambda: (monthly, "2026-10-04"))
    monkeypatch.setattr(ucdp, "load_opponents", lambda: pd.DataFrame(
        columns=["iso3", "month", "opponent", "opponent_iso3", "deaths"]))
    monkeypatch.setattr(live, "V2_DAILY_COUNTRY", tmp_path / "missing_v2.csv")  # 종합 가중치 저장(blend.save)을 건너뜀
    bci.main()
    return pd.read_csv(tmp_path / "country_meta.csv").set_index("code")


def test_meta_low_mentions_boundary(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    meta = _run_main(tmp_path, monkeypatch)
    assert set(meta.index) == {LOW, ENOUGH}
    assert meta.loc[LOW, "low_mentions"] is np.True_  # 999 → 기준 미만
    assert meta.loc[ENOUGH, "low_mentions"] is np.False_  # 1000 → 기준 이상


def _countries(monkeypatch: pytest.MonkeyPatch, meta_file: Path) -> list[dict]:
    monkeypatch.setattr(main, "ROOT", FIX)
    monkeypatch.setattr(main, "COUNTRY_INDEX_FILE", FIX / "out" / "country_index.csv")
    monkeypatch.setattr(main, "COUNTRY_META_FILE", meta_file)
    res = TestClient(main.app).get("/api/countries")
    assert res.status_code == 200
    return res.json()


def test_api_low_mentions_null_for_old_meta(monkeypatch: pytest.MonkeyPatch) -> None:
    meta_file = FIX / "out" / "country_meta.csv"
    assert "low_mentions" not in pd.read_csv(meta_file, nrows=0).columns  # 픽스처는 열이 생기기 전 형식
    body = _countries(monkeypatch, meta_file)
    assert body and all(c["low_mentions"] is None for c in body)


def test_api_low_mentions_bool(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    meta = pd.read_csv(FIX / "out" / "country_meta.csv", dtype={"numeric": str})
    meta["low_mentions"] = [i == 0 for i in range(len(meta))]
    meta_file = tmp_path / "country_meta.csv"
    meta.to_csv(meta_file, index=False, encoding="utf-8")
    body = _countries(monkeypatch, meta_file)
    assert [c["low_mentions"] for c in body] == [True] + [False] * (len(meta) - 1)
