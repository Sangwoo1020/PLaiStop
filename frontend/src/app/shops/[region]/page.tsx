import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import RegionMap from "@/components/RegionMap";
import { Source } from "@/components/Source";
import { getNationalShops, getRegions, getRegionShops } from "@/lib/api";
import { genrank } from "@/lib/format";

export const instant = false;

export async function generateStaticParams() {
  const regions = await getRegions().catch(() => []);
  return regions.length ? regions.map((r) => ({ region: r.slug })) : [{ region: "busan" }];
}

type Props = { params: Promise<{ region: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await getRegionShops((await params).region).catch(() => null);
  if (!r) return {};
  return {
    title: `${r.name} AI 추천 타이어 전문점`,
    description: `${r.name}에서 타이어 교체할 곳을 물었을 때 AI가 답한 전문점 ${r.shops.length}곳을 GenRank.com 지역 지수로 봅니다.`,
    alternates: { canonical: `/shops/${r.slug}` },
  };
}

export default async function RegionShopsPage({ params }: Props) {
  const { region } = await params;
  let r, national;
  try {
    r = await getRegionShops(region);
    national = r && r.shops.length === 0 ? await getNationalShops() : null;
  } catch {
    return (
      <>
        <h1>타이어 전문점</h1>
        <p className="error" role="alert">지금 자료를 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p>
      </>
    );
  }
  if (!r) notFound();
  const regions = await getRegions().catch(() => []);

  return (
    <div className="region-layout">
      <div>
      <p className="note"><Link href="/shops" transitionTypes={["nav-back"]}>다른 지역</Link></p>
      <h1>{r.name} 타이어 전문점</h1>
      {r.shops.length > 0 && r.question ? (
        <>
          <p className="lead">“{r.question.text}”에 AI 서비스 {r.question.answers}곳이 답한 전문점입니다. 여러 AI가 함께 말한 곳부터 적었습니다.</p>
          <ul className="plain ranked">
            {r.shops.map((s) => (
              <li key={s.slug}>
                <a href={genrank.entity(s.slug)}>{s.name}</a>
                <div className="tire-meta">AI 서비스 {s.mentions}곳이 언급: {s.models?.join(", ")}</div>
              </li>
            ))}
          </ul>
          <Source week={r.question.week} href={genrank.region(r.slug)} label={`${r.name} 지역 지수`} />
        </>
      ) : (
        <>
          <p className="lead">이 지역의 답변을 아직 받아 오지 못했습니다. 대신 전국에서 AI가 많이 말한 타이어 전문점을 보여 드립니다.</p>
          <ul className="plain ranked">
            {national?.shops.map((s) => (
              <li key={s.slug}>
                <a href={genrank.entity(s.slug)}>{s.name}</a>
                <span className="tire-meta">AI 추천 {s.rank}위</span>
              </li>
            ))}
          </ul>
          <Source week={national?.week} href={genrank.category("services-auto-tires")} label="타이어 전문점 순위" />
        </>
      )}
      <p className="note">
        AI가 답변에서 언급한 기록이며, 품질이나 가격을 보증하지 않습니다. 영업 여부와 재고는 방문 전에 확인하세요.
      </p>
      </div>
      <RegionMap
        regions={regions.map((x) => ({ slug: x.slug, name: x.name, level: x.level, hasAnswers: x.hasAnswers }))}
        slug={r.slug}
        name={r.name}
      />
    </div>
  );
}
