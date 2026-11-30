// 이슈 #83(3-2) 나라 상세 대상·영역 판정. 실행(저장소 루트): node --test frontend/src/**/*.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";

import type { Advisory, Country } from "@/entities/country";
import type { EmbassyBundle } from "@/widgets/embassy-contacts";
import { embassiesOf, pageCountries, pageCountry, sortedAdvisory, weekChange } from "./country-page.ts";

const country = (code: string, iso2: string, low_mentions: boolean | null, extra: Partial<Country> = {}) =>
  ({ code, iso2, low_mentions, latest: { blended: 50 }, week_ago: null, ...extra }) as Country;
const advisory = (source: Advisory["source"]) => ({ source, name: source, level: 1, max_level: 4 }) as Advisory;
const CALL = { tel: "02-3210-0404", tel_overseas: "+82-2-3210-0404", source: "https://www.0404.go.kr" };
const EMB = { name: "주우크라이나 대사관", kind: "대사관", address: null, tel: null, emergency_tel: null };
const bundle = (available: boolean): EmbassyBundle => ({
  available, as_of: "2026-11-13", call_center: CALL, countries: [{ iso2: "UA", embassies: [EMB] }],
});

test("low_mentions false 인 나라만 대상, null·true 는 제외", () => {
  const list = [country("UKR", "UA", false), country("BEN", "BJ", true), country("VAT", "VA", null)];
  assert.deepEqual(pageCountries(list).map((c) => c.code), ["UKR"]);
  assert.equal(pageCountry(list, "UKR")?.code, "UKR");
  assert.equal(pageCountry(list, "ukr"), undefined); // 소문자
  assert.equal(pageCountry(list, "BEN"), undefined); // 언급 적음
  assert.equal(pageCountry(list, "VAT"), undefined); // 판정 전(null)
  assert.equal(pageCountry(list, "XXX"), undefined); // 없는 코드
});

test("여행경보는 외교부 맨 앞, 나머지 순서 유지", () => {
  const sorted = sortedAdvisory([advisory("us_state"), advisory("uk_fcdo"), advisory("kr_mofa")]);
  assert.deepEqual(sorted.map((a) => a.source), ["kr_mofa", "us_state", "uk_fcdo"]);
});

test("1주 전 대비: 두 값이 있을 때만", () => {
  assert.equal(weekChange(country("UKR", "UA", false, { week_ago: { date: "2026-11-03", blended: 40 } })), 10);
  assert.equal(weekChange(country("UKR", "UA", false)), null);
  assert.equal(weekChange(country("UKR", "UA", false, { week_ago: { date: "2026-11-03", blended: null } })), null);
});

test("재외공관: 대한민국은 영역 없음, 공관 0곳·데이터 없음은 영사콜센터만", () => {
  assert.equal(embassiesOf(bundle(true), { code: "KOR", iso2: "KR" }), null);
  assert.deepEqual(embassiesOf(bundle(true), { code: "UKR", iso2: "UA" })?.embassies, [EMB]);
  assert.deepEqual(embassiesOf(bundle(true), { code: "VAT", iso2: "VA" })?.embassies, []);
  assert.deepEqual(embassiesOf(bundle(false), { code: "UKR", iso2: "UA" })?.embassies, []);
  assert.equal(embassiesOf(bundle(true), { code: "VAT", iso2: "VA" })?.call_center.tel, CALL.tel);
});
