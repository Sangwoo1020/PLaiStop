import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { COMMON_SIZES } from "@/lib/site";
import { parseTireSize, sizeLabel } from "@/lib/tireSize";

// 본문 전체가 첫 HTML에 들어가도록 조각내어 흘려보내지 않는다(검색 노출).
export const instant = false;

// 빌드 때 미리 만들 규격. TODO(12/31): 백엔드의 규격 목록으로 바꾼다.
export function generateStaticParams() {
  return COMMON_SIZES.map((s) => ({ size: s.replace("/", "-") }));
}

type Props = { params: Promise<{ size: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const size = parseTireSize(decodeURIComponent((await params).size));
  if (!size) return {};
  const label = sizeLabel(size);
  return {
    title: `${label} AI 추천 타이어의 젖은 노면 등급`,
    description: `${label} 규격으로 나오는 AI 추천 타이어를 한국에너지공단 젖은 노면 제동력 등급으로 비교합니다.`,
    alternates: { canonical: `/size/${size.width}-${size.aspect}R${size.rim}` },
  };
}

export default async function SizePage({ params }: Props) {
  const size = parseTireSize(decodeURIComponent((await params).size));
  if (!size) notFound();
  const label = sizeLabel(size);

  return (
    <>
      <h1>{label}</h1>
      <p className="lead">이 규격으로 나오는 AI 추천 타이어와 공식 젖은 노면 등급.</p>
      {/* TODO(12/31): 백엔드 GET /api/sizes/{size} 연결. 지금은 데이터가 없다. */}
      <p className="note">아직 데이터가 연결되지 않았습니다. 목록은 곧 이 자리에 나옵니다.</p>
    </>
  );
}
