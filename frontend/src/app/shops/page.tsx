import type { Metadata } from "next";
import Link from "next/link";
import { Source } from "@/components/Source";
import { getNationalShops, getRegions } from "@/lib/api";
import { genrank } from "@/lib/format";

export const instant = false;

export const metadata: Metadata = {
  title: "지역별 AI 추천 타이어 전문점",
  description: "타이어를 어디서 교체할지, 지역마다 AI가 추천한 타이어 전문점을 GenRank.com 지역 지수로 봅니다.",
  alternates: { canonical: "/shops" },
};

export default async function ShopsPage() {
  let regions, national;
  try {
    [regions, national] = await Promise.all([getRegions(), getNationalShops()]);
  } catch {
    return (
      <>
        <h1>타이어 전문점</h1>
        <p className="error" role="alert">지금 자료를 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p>
      </>
    );
  }
  return (
    <>
      <h1>어디서 교체할까</h1>
      <p className="lead">지역을 고르면 “그 지역 타이어 교체 잘하는 곳”을 물었을 때 AI가 답한 전문점을 보여 줍니다.</p>
      <ul className="chips">
        {regions.map((r) => (
          <li key={r.slug}><Link href={`/shops/${r.slug}`}>{r.name}</Link></li>
        ))}
      </ul>
      <Source href={`${genrank.home}/ko-kr/r`} label="지역 지수" />

      <h2>전국에서 AI가 많이 말한 타이어 전문점</h2>
      <ul className="plain ranked">
        {national.shops.map((s) => (
          <li key={s.slug}>
            <a href={genrank.entity(s.slug)}>{s.name}</a>
            <span className="tire-meta">AI 추천 {s.rank}위</span>
          </li>
        ))}
      </ul>
      <Source week={national.week} href={genrank.category("services-auto-tires")} label="타이어 전문점 순위" />
      <p className="note">AI 추천 순위는 AI가 답변에서 언급한 기록이며, 품질이나 판매 순위가 아닙니다.</p>
    </>
  );
}
