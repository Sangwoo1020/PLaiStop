import { Count } from "@/components/Count";
import { ViewTransition } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Claims } from "@/components/Claims";
import { Source } from "@/components/Source";
import { getQuestions } from "@/lib/api";
import { genrank, topicCount, weekText } from "@/lib/format";

export const instant = false;

export const metadata: Metadata = {
  title: "AI가 타이어를 추천하며 한 말과 하지 않은 말",
  description: "타이어를 묻는 질문에 AI가 내놓은 답변 원문에서 젖은 노면, 효율등급, 가격, 제조일자를 말했는지 세었습니다.",
  alternates: { canonical: "/question" },
};

export default async function QuestionsPage() {
  let data;
  try {
    data = await getQuestions();
  } catch {
    return (
      <>
        <h1>AI가 한 말</h1>
        <p className="error" role="alert">지금 자료를 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p>
      </>
    );
  }
  const { topics, questions, claims } = data;
  const answers = topics.answers ?? 0;
  const period = topics.fromWeek === topics.toWeek ? weekText(topics.toWeek) : `${weekText(topics.fromWeek)}부터 ${weekText(topics.toWeek)}까지`;

  return (
    <>
      <h1>AI는 빗길을 말하지만, 확인할 등급은 말하지 않습니다</h1>
      <p className="lead">
        타이어를 묻는 질문 {questions.length}개에 AI 서비스들이 내놓은 답변 {answers}편을 읽고, 무엇을 말했는지 낱말로 세었습니다.
      </p>
      <ViewTransition name="answers-count" share="morph" default="none">
        <p className="big"><Count value={topicCount(topics, "label")} /> / <Count value={answers} /></p>
      </ViewTransition>
      <p>
        젖은 노면이나 빗길을 말한 답변은 {topicCount(topics, "wet")}편입니다. 그런데 그 말을 확인할 수 있는 공식 효율등급을 알려 준 답변은{" "}
        {topicCount(topics, "label")}편입니다.
      </p>

      <h2>주제별로 말한 답변 수</h2>
      <table>
        <thead>
          <tr><th>주제</th><th>말한 답변</th></tr>
        </thead>
        <tbody>
          {topics.items.map((t) => (
            <tr key={t.key} className={t.key === "label" ? "hot" : undefined}>
              <td>{t.label}</td>
              <td className="bar-cell">
                <span className="bar" style={{ width: `${answers ? (t.mentioned / answers) * 100 : 0}%` }} />
                <span className="bar-num">{t.mentioned} / {answers}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Source week={topics.toWeek} href={genrank.category("products-vehicles-tires")} label="타이어 질문" />
      <p className="note">측정 기간: {period}. 세는 방법과 낱말 목록은 <Link href="/method">근거와 한계</Link>에 있습니다.</p>

      <h2>질문별</h2>
      <ul className="plain">
        {questions.map((q) => (
          <li key={q.slug}>
            <Link href={`/question/${q.slug}`}>{q.text}</Link>
            <div className="tire-meta">
              답변 {q.answers}편 중 젖은 노면 {q.wet}편, 효율등급 {q.label}편
            </div>
          </li>
        ))}
      </ul>

      <h2>AI가 빗길을 말하며 부른 타이어와 공식 등급</h2>
      <p className="note">
        같은 문장 안에 빗길 표현과 타이어 이름이 함께 나온 경우입니다. 공식 등급은 평가가 아니라 등록된 값을 그대로 옮긴 것입니다.
      </p>
      {claims.length > 0 ? <Claims claims={claims} withGrades /> : <p className="note">해당하는 문장이 없습니다.</p>}
    </>
  );
}
