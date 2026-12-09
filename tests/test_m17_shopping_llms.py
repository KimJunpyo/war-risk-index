"""M17 이슈 #102(1-3 장보기 단위 환산 모델과 출처) llms.txt "## 비상 대비" 절 인수 테스트.

계약 (구현은 이 계약을 따른다)
- 절 범위는 tests/test_m13_llms.py 와 같다("## 비상 대비" 제목 다음 줄부터 다음 "## " 제목 전까지).
- 장보기 기준 한 줄(M20 #172에서 v9 품목으로 바뀜, docs/plan/emergency-v9/design.md 6절):
  한 줄 안에 "장보기"·"바로 먹는 것"·"데우면 좋은 것"·"물·불"·"1/3"·"이 사이트가 정한 기준"이 모두 있다.
  예: "- 장보기 기준(7일·14일 비축): 끼니를 바로 먹는 것·데우면 좋은 것·물·불이 있을 때 세 묶음에 1/3씩 나눔 … 묶음별 수량은 이 사이트가 정한 기준"
- 옛 기준 문구("어른 2명·1주"를 "한국 품목으로 바꿈")는 더 사실이 아니라 남아 있으면 안 된다.
- 새 출처(kit.ts KIT_SOURCES 에 더한 농림수산성 출처) 이름은 tests/test_m13_llms.py 의 test_section_has_source_names 가 확인한다.
"""

import re
from pathlib import Path

LLMS = Path(__file__).resolve().parents[1] / "frontend" / "public" / "llms.txt"
SECTION = re.compile(r"^## 비상 대비[ \t]*\n(.*?)(?=^## |\Z)", re.M | re.S)  # test_m13_llms.py 와 같은 절 범위
# 장보기 기준(v9, M20 설계 6절): 한 줄에 모두
SHOPPING_BASIS = [re.compile(p) for p in ("장보기", "바로 먹는 것", "데우면 좋은 것", "물·불", "1/3", "이 사이트가 정한 기준")]
OLD_BASIS = "한국 품목으로 바꿈"


def test_section_has_shopping_basis() -> None:
    section = SECTION.search(LLMS.read_text(encoding="utf-8"))
    assert section, "llms.txt 에 '## 비상 대비' 절 없음"
    lines = section.group(1).splitlines()
    assert any(all(p.search(line) for p in SHOPPING_BASIS) for line in lines), (
        "한 줄에 '장보기'·'바로 먹는 것'·'데우면 좋은 것'·'물·불'·'1/3'·'이 사이트가 정한 기준'이 있는 장보기 기준 없음"
    )


def test_section_has_no_old_shopping_basis() -> None:
    assert OLD_BASIS not in LLMS.read_text(encoding="utf-8"), "옛 장보기 기준(농림수산성 품목을 한국 품목으로 바꿈) 문구가 남아 있음"
