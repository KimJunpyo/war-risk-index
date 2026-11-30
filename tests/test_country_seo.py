"""M15 이슈 #85(나라 상세 sitemap·나라별 OG 이미지·llms.txt) 소스 인수 테스트.

계약 (구현은 이 계약을 따른다)
- frontend/app/sitemap.ts 는 상세 페이지 대상 함수(pageCountries, #83)와 나라 목록(getCountries)으로 /countries/<코드> 를 넣고,
  lastModified 는 그 나라 기준일(latest.date)이다. 대상 0개일 때 페이지 쪽 자리표시("_")는 넣지 않는다.
- frontend/app/countries/[code]/opengraph-image.tsx 는 영문 나라 이름(Intl.DisplayNames "en")과 "War Risk Index" 를 그린다.
  점수·상태 필드(blended·weekly·live·status)를 읽는 코드가 0건이다(공유 서비스 캐시에 낡은 값이 남음, Q10).
  한글 글꼴을 넣지 않는다(fonts 옵션 없음, ImageResponse 500KB 번들 제한).
- frontend/public/llms.txt 에 /countries/{코드} 주소 형식과 담긴 정보(점수·추이·여행경보·공관)를 적은 줄이 있다.

빌드 결과 실측(sitemap.xml loc 수·도메인·lastmod, og:image 200·image/png·1200×630)은 next build + next start 로 확인한다(PR 본문).
"""

import re
from pathlib import Path

FRONTEND = Path(__file__).resolve().parents[1] / "frontend"
SITEMAP = FRONTEND / "app" / "sitemap.ts"
OG = FRONTEND / "app" / "countries" / "[code]" / "opengraph-image.tsx"
LLMS = FRONTEND / "public" / "llms.txt"
BLOCK_COMMENT = re.compile(r"/\*.*?\*/", re.S)
LINE_COMMENT = re.compile(r"(?<![:\"'`])//.*")
# 점수·상태 필드 읽기: c.latest.blended, ?.weekly, ["live"], { status } 구조 분해 등(이슈의 네 이름, 단어 단위)
SCORE_FIELD = re.compile(r"\b(?:blended|weekly|live|status)\b")
LLMS_PATH = re.compile(r"/countries/\{코드\}")
LLMS_INFO = ["점수", "추이", "여행경보", "공관"]


def _code(path: Path) -> str:
    """주석을 뺀 소스."""
    return LINE_COMMENT.sub("", BLOCK_COMMENT.sub("", path.read_text(encoding="utf-8")))


def test_sitemap_has_country_pages() -> None:
    code = _code(SITEMAP)
    assert re.search(r"\bpageCountries\s*\(\s*await\s+getCountries\s*\(\s*\)\s*\)", code), "sitemap.ts 가 pageCountries(await getCountries()) 를 쓰지 않음"
    assert re.search(r"/countries/\$\{\s*c\.code\s*\}", code), "sitemap.ts 에 /countries/${c.code} 주소 없음"
    assert re.search(r"lastModified\s*:\s*c\.latest\.date\b", code), "나라 주소 lastModified 가 latest.date 가 아님"
    assert not re.search(r"/countries/_", code), "자리표시 /countries/_ 가 sitemap 에 있음"


def test_og_image_without_score_or_status() -> None:
    code = _code(OG)
    assert re.search(r"Intl\.DisplayNames\(\s*\[\s*[\"']en[\"']\s*\]", code), "영문 나라 이름(Intl.DisplayNames en) 없음"
    assert "War Risk Index" in code
    assert SCORE_FIELD.findall(code) == []
    assert not re.search(r"\bfonts\s*:", code), "글꼴 파일을 넣지 않는다(한글 OG 제외, Q10)"


def test_score_field_pattern_self_check() -> None:
    hits = ["c.latest.blended", "c.weekly", "x.live?.score", "{ status }", 'c["weekly"]']
    misses = ["c.latest.date", "c.iso2", "deliver", "statusText"]
    assert all(SCORE_FIELD.search(s) for s in hits)
    assert not any(SCORE_FIELD.search(s) for s in misses)


def test_llms_has_country_page_line() -> None:
    lines = [line for line in LLMS.read_text(encoding="utf-8").splitlines() if LLMS_PATH.search(line)]
    assert lines, "llms.txt 에 /countries/{코드} 줄 없음"
    assert any(all(w in line for w in LLMS_INFO) for line in lines), f"한 줄에 {LLMS_INFO} 가 다 있어야 함: {lines}"
