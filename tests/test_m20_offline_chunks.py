"""M20 이슈 #176 오프라인 3D: public/sw.js 의 LAZY_REF 가 나중에 불러오는 조각 경로를 찾는다.

로컬 next build 는 "static/chunks/…", Vercel 빌드는 "static/immutable/chunks/…" 로 적는다.
오프라인 e2e(frontend/e2e/offline.spec.ts)는 로컬 빌드만 보므로 Vercel 형식은 여기서 본다.
"""

import re
from pathlib import Path

import pytest

SW = Path(__file__).resolve().parents[1] / "frontend" / "public" / "sw.js"
CHUNKS = ["static/chunks/09q2u85bjvlr2.js", "static/immutable/chunks/09q2u85bjvlr2.js"]


@pytest.mark.parametrize("chunk", CHUNKS)
def test_lazy_ref_finds_chunk(chunk: str) -> None:
    m = re.search(r"^const LAZY_REF = /(.+)/g;$", SW.read_text(encoding="utf-8"), re.M)
    assert m, "sw.js 에 LAZY_REF 없음"
    assert re.findall(m.group(1), f'Promise.all(["{chunk}"].map(') == [chunk]
