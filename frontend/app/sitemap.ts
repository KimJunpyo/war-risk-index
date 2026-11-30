import type { MetadataRoute } from "next";
import { CIVIL_ALERTS } from "@/entities/guide";
import { SITE_URL } from "@/shared/config/env";
import { getCountries, pageCountries } from "@/views/country";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return [
    { url: SITE_URL, changeFrequency: "hourly", priority: 1 },
    { url: `${SITE_URL}/emergency`, changeFrequency: "monthly", priority: 0.8 },
    // 경보 상세(1-5)
    ...CIVIL_ALERTS.map((a) => ({ url: `${SITE_URL}/emergency/${a.id}`, changeFrequency: "monthly" as const, priority: 0.7 })),
    // 나라 상세(#85): 상세 페이지 대상과 같은 나라만(0개일 때 페이지 쪽 자리표시는 넣지 않음), 기준일 = 그 나라 최신 점수 날짜
    ...pageCountries(await getCountries()).map((c) => ({
      url: `${SITE_URL}/countries/${c.code}`, lastModified: c.latest.date, changeFrequency: "daily" as const, priority: 0.6,
    })),
    { url: `${SITE_URL}/llms.txt`, changeFrequency: "monthly", priority: 0.3 },
  ];
}
