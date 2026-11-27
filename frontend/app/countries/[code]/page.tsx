import type { Metadata, ResolvingMetadata } from "next";
import { notFound } from "next/navigation";
import { countryName, formatScore } from "@/shared/lib";
import { CountryPage, getCountries, HOME_CODE, pageCountries, pageCountry } from "@/views/country";

type Props = PageProps<"/countries/[code]">;

// /emergency/[alert] 와 같은 방식: 목록 밖 코드도 응답 전에 정적 결과를 다 만들게 해 notFound() 가 스트리밍 전에 불려 404 가 된다.
// 빌드 뒤 대상이 된 나라(운영 첫 재계산으로 low_mentions 가 생긴 경우 등)는 첫 요청 때 만들어진다
export const ensureStatic = "navigation";
// 404 를 위해 params 를 Suspense 밖에서 읽으므로 앱 안 이동은 정적 내용이 올 때까지 기다린다. 그래서 즉시 이동 검사를 끈다
export const instant = false;
// Cache Components 는 generateStaticParams 가 빈 배열이면 빌드 오류라, 대상이 0개일 때(low_mentions 가 전부 null 인 데이터) 넣는 404 자리표시.
// 나라 코드(대문자 3자)와 겹치지 않는다
const NO_COUNTRY = "_";

/** 빌드 때 만드는 나라: low_mentions === false 인 나라만(Q7, null·true 제외) */
export async function generateStaticParams() {
  const codes = pageCountries(await getCountries()).map((c) => ({ code: c.code }));
  return codes.length > 0 ? codes : [{ code: NO_COUNTRY }];
}

/** 주소의 나라(코드 대소문자까지 글자 그대로, Q8). 대상 밖·없는 코드·소문자는 404 */
async function countryOf({ params }: Props) {
  const { code } = await params;
  return pageCountry(await getCountries(), code) ?? notFound();
}

// openGraph·twitter 는 얕게 합쳐져 루트 값(사이트 이름·파일 기반 이미지)이 빠지므로 이어 받고 주소·제목·설명만 바꾼다(/emergency 와 같음).
// 제목은 루트 템플릿("… | 전쟁 가능성 지수")을 쓰면 같은 말이 두 번 나와 absolute 로 둔다
export async function generateMetadata(props: Props, parent: ResolvingMetadata): Promise<Metadata> {
  const c = await countryOf(props);
  const { openGraph, twitter } = await parent;
  const name = countryName(c.iso2, c.code);
  const path = `/countries/${c.code}`;
  const title = `${name} 전쟁 가능성 지수`;
  // 화면에 있는 영역만 적는다(여행경보는 있을 때만, 재외공관은 대한민국 제외)
  const extras = [c.advisory?.length ? "정부 여행경보" : "", c.code === HOME_CODE ? "" : "현지 대한민국 재외공관 연락처"].filter(Boolean);
  const description = `${name}의 갈등 뉴스가 평소보다 얼마나 늘었는지 보여 주는 점수(종합 7일 ${formatScore(c.latest.blended ?? c.latest.weekly)}점, ${c.latest.date} 기준)와 상태${extras.map((x) => `, ${x}`).join("")}. GDELT 뉴스 이벤트·UCDP 교전 기록 기반, 개전 예측 아님.`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: { ...openGraph, url: path, title, description },
    twitter: { ...twitter, title, description },
  };
}

export default async function Page(props: Props) {
  return <CountryPage country={await countryOf(props)} />;
}
