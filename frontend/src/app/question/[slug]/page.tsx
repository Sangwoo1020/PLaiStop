import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Claims } from "@/components/Claims";
import { Source } from "@/components/Source";
import { getQuestion, getQuestions } from "@/lib/api";
import { genrank, topicCount } from "@/lib/format";

export const instant = false;

export async function generateStaticParams() {
  const data = await getQuestions().catch(() => null);
  return data?.questions.length ? data.questions.map((q) => ({ slug: q.slug })) : [{ slug: "car-tires-ko" }];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const q = await getQuestion((await params).slug).catch(() => null);
  if (!q) return {};
  const n = q.topics.answers ?? 0;
  return {
    title: `“${q.text}”에 AI가 한 말과 하지 않은 말`,
    description: `이 질문의 AI 답변 ${n}편 중 젖은 노면을 말한 것은 ${topicCount(q.topics, "wet")}편, 효율등급을 말한 것은 ${topicCount(q.topics, "label")}편입니다.`,
    alternates: { canonical: `/question/${q.slug}` },
  };
}

export default async function QuestionPage({ params }: Props) {
  const { slug } = await params;
  let q;
  try {
    q = await getQuestion(slug);
  } catch {
    return (
      <>
        <h1>질문</h1>
        <p className="error" role="alert">지금 자료를 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p>
      </>
    );
  }
  if (!q) notFound();
  const answers = q.topics.answers ?? 0;
  const week = q.byModel[0]?.week ?? q.topics.toWeek;

  return (
    <>
      <p className="note"><Link href="/question" transitionTypes={["nav-back"]}>AI가 한 말 전체</Link></p>
      <h1>“{q.text}”</h1>
      <p className="lead">
        이 질문에 AI가 내놓은 답변 {answers}편 가운데 젖은 노면을 말한 것은 {topicCount(q.topics, "wet")}편, 효율등급을 말한 것은{" "}
        {topicCount(q.topics, "label")}편입니다.
      </p>

      <h2>AI 서비스별로 말한 주제</h2>
      <div className="scroll-x">
        <table>
          <thead>
            <tr>
              <th>AI 서비스</th>
              {q.topics.items.map((t) => <th key={t.key}>{t.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {q.byModel.map((m) => (
              <tr key={m.model}>
                <td>{m.model}</td>
                {q.topics.items.map((t) => {
                  const yes = m.mentioned?.includes(t.key) ?? false;
                  return <td key={t.key} className={yes ? "yes" : "no"}>{yes ? "말함" : "없음"}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Source week={week} href={genrank.question(q.slug)} label="질문 페이지(답변 원문)" />

      {q.labelQuotes.length > 0 ? (
        <>
          <h2>효율등급을 말한 문장</h2>
          {q.labelQuotes.map((l, i) => (
            <blockquote key={i}>
              <p>“{l.quote}”</p>
              <footer>{l.model}</footer>
            </blockquote>
          ))}
        </>
      ) : null}

      <h2>빗길을 말하며 부른 타이어와 공식 등급</h2>
      {q.claims.length > 0 ? (
        <Claims claims={q.claims} withGrades />
      ) : (
        <p className="note">이 질문의 답변에는 빗길 표현과 타이어 이름이 같은 문장에 나온 경우가 없었습니다.</p>
      )}
    </>
  );
}
