import type { Metadata } from "next";
import Link from "next/link";
import { StopFigure } from "@/components/StopFigure";
import { StopStage } from "@/components/StopStage";
import { SizeForm } from "@/components/SizeForm";
import { Source } from "@/components/Source";
import { getMeta, getSizes } from "@/lib/api";
import { countsText, genrank, josa, topicCount } from "@/lib/format";
import { COMMON_SIZES } from "@/lib/site";

export const instant = false;

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const [meta, sizes] = await Promise.all([getMeta().catch(() => null), getSizes().catch(() => null)]);
  const common = sizes ? sizes.slice(0, 6).map((s) => s.size) : COMMON_SIZES;
  const answers = meta?.topics.answers ?? 0;

  return (
    <>
      <h1>AI가 추천한 타이어, 빗길에서 어디서 멈출까요</h1>
      <p className="lead">타이어 옆면의 숫자를 넣으면 공식 젖은 노면 등급으로 비교합니다.</p>
      <SizeForm />

      <StopStage
        min={0.13}
        max={0.4}
        better="젖은 노면 2등급 타이어"
        worse="4등급 타이어"
        note="예시입니다. 같은 선에서 제동하면 4등급 타이어는 2등급보다 약 13~40% 더 가서 멈출 수 있습니다. 길이는 비율만 나타냅니다."
      >
        <StopFigure
          verdict={{ kind: "different", better: "a", worse: "b", minPercent: 13, maxPercent: 40 }}
          better="젖은 노면 2등급 타이어"
          worse="4등급 타이어"
        />
      </StopStage>

      <h2>자주 찾는 규격</h2>
      <ul className="chips">
        {common.map((label) => (
          <li key={label}>
            <Link href={`/size/${label.replace("/", "-")}`}>{label}</Link>
          </li>
        ))}
      </ul>

      {meta?.top ? (
        <>
          <h2>이번 주</h2>
          <p className="fact">
            AI 추천 1위 타이어 <Link href={`/tire/${meta.top.slug}`}>{meta.top.name}</Link>
            {josa(meta.top.name, "은", "는")} 공식 젖은 노면 등급이 {countsText(meta.top)}입니다.
          </p>
          {answers > 0 ? (
            <p className="fact">
              타이어를 묻는 질문의 AI 답변 {answers}편 가운데 {topicCount(meta.topics, "wet")}편이 젖은 노면을 말했고, 그것을 확인할 효율등급을
              알려 준 것은 {topicCount(meta.topics, "label")}편입니다. <Link href="/question">AI가 한 말 보기</Link>
            </p>
          ) : null}
          <Source week={meta.week} href={genrank.category("products-vehicles-tires")} label="타이어 순위" kea={meta.keaAsOf} />
        </>
      ) : null}

      <h2>어디서 교체할까</h2>
      <p>
        <Link href="/shops">지역별 AI 추천 타이어 전문점</Link>
      </p>
    </>
  );
}
