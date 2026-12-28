import { ViewTransition } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Claims } from "@/components/Claims";
import { Source } from "@/components/Source";
import { getModel, getModels } from "@/lib/api";
import { countsText, genrank, gradeText, josa, weekText } from "@/lib/format";

export const instant = false;

export async function generateStaticParams() {
  const models = await getModels().catch(() => []);
  return models.length ? models.map((m) => ({ slug: m.slug })) : [{ slug: "kumho-majesty-x-solus-ta92" }];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const m = await getModel((await params).slug).catch(() => null);
  if (!m) return {};
  return {
    title: `${m.name} 규격별 젖은 노면 등급과 AI 추천 순위`,
    description: `${m.name}${josa(m.name, "은", "는")} ${countsText(m)}입니다. 규격별 등급과 AI가 이 타이어를 말한 질문을 봅니다.`,
    alternates: { canonical: `/tire/${m.slug}` },
  };
}

export default async function TirePage({ params }: Props) {
  const { slug } = await params;
  let m;
  try {
    m = await getModel(slug);
  } catch {
    return (
      <>
        <h1>타이어</h1>
        <p className="error" role="alert">지금 자료를 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p>
      </>
    );
  }
  if (!m) notFound();

  return (
    <>
      <p className="note">{m.season}용 타이어</p>
      <ViewTransition name={`tire-${m.slug}`} share="morph" default="none">
        <h1>{m.name}</h1>
      </ViewTransition>
      <p className="lead">
        {m.rank && m.genrankSlug ? (
          <>
            <a href={genrank.entity(m.genrankSlug)}>GenRank.com AI 추천 {m.rank}위</a> ({weekText(m.week)}).{" "}
          </>
        ) : (
          "이번 주 AI 추천 순위에 없습니다. "
        )}
        공식 젖은 노면 등급은 {countsText(m)}입니다.
      </p>

      <h2>규격별 공식 등급</h2>
      <p className="note">같은 모델도 규격에 따라 등급이 다릅니다. 규격을 누르면 같은 규격의 다른 타이어와 비교할 수 있습니다.</p>
      <div className="scroll-x">
        <table>
          <thead>
            <tr><th>규격</th><th>젖은 노면</th><th>회전저항</th></tr>
          </thead>
          <tbody>
            {m.sizes.map((s) => (
              <tr key={s.size}>
                <td>
                  <Link href={`/size/${s.size.replace("/", "-")}`}>
                    <ViewTransition name={`plate-${s.size.replace("/", "-")}`} share="morph" default="none">
                      <span>{s.size}</span>
                    </ViewTransition>
                  </Link>
                </td>
                <td>{gradeText(s.wetGrades)}</td>
                <td>{gradeText(s.rollingGrades)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="source">출처: 한국에너지공단 타이어 에너지소비효율등급 인증 현황, {m.keaAsOf} 기준</p>

      <h2>AI가 이 타이어를 말한 질문</h2>
      {m.mentions.length > 0 ? (
        <ul className="plain">
          {m.mentions.map((q) => (
            <li key={q.questionSlug}>
              <Link href={`/question/${q.questionSlug}`}>{q.question}</Link>
              <div className="tire-meta">{q.models.join(", ")}</div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="note">이번 주 답변에서는 이 타이어가 나오지 않았습니다.</p>
      )}
      {m.claims.length > 0 ? (
        <>
          <h2>빗길과 함께 말한 문장</h2>
          <Claims claims={m.claims} />
        </>
      ) : null}
      <Source week={m.mentions[0]?.week ?? m.week} href={m.genrankSlug ? genrank.entity(m.genrankSlug) : undefined} label={m.genrankSlug ? "항목 페이지" : undefined} />

      {m.genrankNames.length > 1 ? (
        <>
          <h2>GenRank.com에서 이 타이어를 가리키는 이름</h2>
          <ul className="plain">
            {m.genrankNames.map((n) => (
              <li key={n.slug}>
                <a href={genrank.entity(n.slug)}>{n.name}</a>
                <span className="tire-meta">{n.rank ? `AI 추천 ${n.rank}위` : "이번 주 순위 없음"}</span>
              </li>
            ))}
          </ul>
          <p className="note">AI가 같은 타이어를 여러 이름으로 부르는 경우를 하나로 묶었습니다. 묶은 기준은 <Link href="/method">근거와 한계</Link>에 있습니다.</p>
        </>
      ) : null}
    </>
  );
}
