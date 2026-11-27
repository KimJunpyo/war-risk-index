import type { Advisory, Country } from "@/entities/country";
import type { EmbassyBundle } from "@/widgets/embassy-contacts";

/** 재외공관 영역이 없는 나라(대한민국) */
export const HOME_CODE = "KOR";

/** 상세 페이지를 만드는 나라: low_mentions 가 false 인 나라만(plan.md Q7). null(열이 생기기 전 데이터)·true 는 만들지 않는다 */
export const pageCountries = (countries: Country[]) => countries.filter((c) => c.low_mentions === false);

/** 주소 코드의 나라. 대소문자까지 글자 그대로 맞아야 한다(Q8, 소문자는 404). 대상 밖이면 undefined */
export const pageCountry = (countries: Country[], code: string) => pageCountries(countries).find((c) => c.code === code);

/** 여행경보: 외교부를 맨 앞에 둔다(나머지는 응답 순서) */
export const sortedAdvisory = (advisory: Advisory[]) =>
  [...advisory].sort((a, b) => Number(b.source === "kr_mofa") - Number(a.source === "kr_mofa"));

/** 1주 전 대비 종합 점수 변화. 지금 값이나 1주 전 값이 없으면 null(화면에서 줄을 숨김) */
export function weekChange(c: Country): number | null {
  const now = c.latest.blended;
  const before = c.week_ago?.blended;
  return now == null || before == null ? null : now - before;
}

/** 이 나라 재외공관 영역. 대한민국은 null(영역 없음). 공관이 없거나 데이터가 없으면(available false) 빈 목록 → 영사콜센터만 */
export function embassiesOf(bundle: EmbassyBundle, c: Pick<Country, "code" | "iso2">) {
  if (c.code === HOME_CODE) return null;
  const found = bundle.available ? bundle.countries.find((x) => x.iso2 === c.iso2) : undefined;
  return { as_of: bundle.as_of, call_center: bundle.call_center, embassies: found?.embassies ?? [] };
}
