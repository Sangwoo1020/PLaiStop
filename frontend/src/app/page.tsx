import { Count } from "@/components/Count";
import { ViewTransition } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { StopFigure } from "@/components/StopFigure";
import { HeroStage } from "@/components/HeroStage";
import { TireStory } from "@/components/TireStory";
import { AgentTrace, type TraceItem } from "@/components/AgentTrace";
import type { Run } from "@/components/AgentRun";
import { SizeForm } from "@/components/SizeForm";
import { Source } from "@/components/Source";
import { GapChart, type GapItem } from "@/components/GapChart";
import { getMeta, getModels, getQuestions, getRegions, getSizes } from "@/lib/api";
import { countsText, genrank, topicCount, weekText } from "@/lib/format";
import { COMMON_SIZES } from "@/lib/site";

export const instant = false;

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** 타이어 장면 옆면에 새기는 규격. 설명용 예시다. */
const EXAMPLE = "225/55R17";

export default async function Home() {
  const [meta, sizes, questions, models, regions] = await Promise.all([
    getMeta().catch(() => null),
    getSizes().catch(() => null),
    getQuestions().catch(() => null),
    getModels().catch(() => null),
    getRegions().catch(() => null),
  ]);
  // AI가 많이 말한 순서대로 놓고, 타이어마다 공식 등급의 평균 자리를 구한다.
  const gap: GapItem[] = (models ?? [])
    .filter((m) => m.rank && m.total)
    .sort((a, b) => a.rank! - b.rank!)
    .map((m) => {
      const grades: GapItem["grades"] = [m.g1 ?? 0, m.g2 ?? 0, m.g3 ?? 0, m.g4 ?? 0];
      return {
        slug: m.slug, name: m.name, season: m.season, rank: m.rank!, grades, total: m.total!,
        avg: grades.reduce((sum, c, g) => sum + c * (g + 1), 0) / m.total!,
      };
    });
  const mainGrade = (t: GapItem) => t.grades.indexOf(Math.max(...t.grades)) + 1;
  const gapTop = gap.slice(0, 10);
  const gapTopGood = gapTop.filter((t) => mainGrade(t) <= 2).length;
  const gapFirst = gap.filter((t) => mainGrade(t) === 1);
  const gapSeasons = [...new Set(gapTop.map((t) => t.season))];
  // 공식 자료와 맞춰진 문장만 골라 한 건씩 보여 준다.
  const trace: TraceItem[] = (questions?.claims ?? [])
    .filter((c) => c.tireSlug && c.tireName && c.total)
    .slice(0, 6)
    .map((c) => ({
      question: c.question,
      model: c.model ?? "AI",
      quote: c.quote,
      source: genrank.question(c.questionSlug),
      tireName: c.tireName!,
      tireSlug: c.tireSlug!,
      grades: [c.g1 ?? 0, c.g2 ?? 0, c.g3 ?? 0, c.g4 ?? 0],
      total: c.total!,
    }));
  // 첫 화면 수치판에 펼치는 과정. 앞의 네 단계는 실제 기록이고, 마지막 계산은 장면에 쓴 예시(2등급과 4등급)다.
  const runs: Run[] = trace.slice(0, 4).map((t) => {
    const top = t.grades.indexOf(Math.max(...t.grades));
    const quote = t.quote.length > 44 ? `${t.quote.slice(0, 44)}…` : t.quote;
    return {
      steps: [
        { name: "읽기", done: `${t.model} 답변 “${quote}”` },
        { name: "추출", done: `타이어 이름 → ${t.tireName}` },
        { name: "대조", work: "한국에너지공단 등록 자료에서 찾는 중", done: `등록 제품 ${t.total}개와 일치` },
        { name: "등급", done: `젖은 노면 ${top + 1}등급이 ${t.grades[top]}개로 가장 많음` },
        { name: "계산", done: "예 2등급÷4등급: 1.40÷1.24~1.54÷1.10 → 113~140" },
      ],
    };
  });
  const common = sizes ? sizes.slice(0, 6).map((s) => s.size) : COMMON_SIZES;
  const answers = meta?.topics.answers ?? 0;

  return (
    <>
      <HeroStage
        min={0.13}
        max={0.4}
        better="젖은 노면 2등급 타이어"
        worse="4등급 타이어"
        note="장면은 예시입니다. 규격을 넣으면 실제 타이어로 비교합니다."
        runs={runs}
        loop
        fallback={
          <StopFigure
            verdict={{ kind: "different", better: "a", worse: "b", minPercent: 13, maxPercent: 40 }}
            better="젖은 노면 2등급 타이어"
            worse="4등급 타이어"
          />
        }
      >
        <p className="eyebrow">GenRank.com AI 추천 × 한국에너지공단 공식 등급</p>
        <h1>
          AI가 추천한 타이어,
          <br />
          <em>빗길에서 어디서 멈출까요</em>
        </h1>
        <p className="lead">타이어 옆면의 숫자를 넣으면 공식 젖은 노면 등급으로 비교합니다.</p>
        <SizeForm />
        <ul className="chips">
          {common.map((label) => (
            <li key={label}>
              <Link href={`/size/${label.replace("/", "-")}`}>
                <ViewTransition name={`plate-${label.replace("/", "-")}`} share="morph" default="none">
                  <span>{label}</span>
                </ViewTransition>
              </Link>
            </li>
          ))}
        </ul>
      </HeroStage>

      {meta && trace.length > 0 ? (
        <section className="agent" id="how">
          <div className="agent-copy">
            <p className="kicker">이 사이트가 하는 일</p>
            <h2 className="agent-title">AI가 한 말을 읽고, 공식 등급과 맞춰 봅니다</h2>
            <p className="statement-text">
              이 사이트는 타이어를 추천하지 않습니다. GenRank.com이 기록한 AI 답변을 그대로 읽어, 한국에너지공단 등록 자료와 한 줄씩 맞춥니다.
            </p>
            <ul className="agent-stats">
              <li><Count value={questions?.questions.length ?? 0} /><span>질문</span></li>
              <li><Count value={answers} /><span>AI 답변</span></li>
              <li><Count value={meta.models} /><span>타이어</span></li>
              <li><Count value={meta.sizes} /><span>규격</span></li>
            </ul>
          </div>
          <AgentTrace items={trace} week={weekText(meta.week)} />
        </section>
      ) : null}

      {gap.length >= 20 ? (
        <section className="gap-section" id="gap">
          <div className="gap-copy">
            <p className="kicker">맞춰 보니</p>
            <h2 className="agent-title">AI가 많이 말한 순서와 공식 등급은 따로 갑니다</h2>
            <p className="big-num gap-num">
              <Count value={gapTopGood} />
              <span>/{gapTop.length}</span>
            </p>
            <p className="statement-text">
              AI가 가장 많이 말한 타이어 {gapTop.length}개 가운데 <strong>젖은 노면 1·2등급 제품이 가장 많은 타이어는 {gapTopGood}개</strong>입니다.
              {gapFirst.length > 0 ? (
                <> 1등급 제품이 가장 많은 타이어 {gapFirst.length}개 가운데 AI 추천 순위가 가장 높은 것은 {gapFirst[0].rank}위입니다.</>
              ) : null}
            </p>
            <p className="note">
              어느 쪽이 틀렸다는 뜻이 아닙니다. AI 추천 순위는 답변에 나온 횟수이고, 등급은 시험으로 매긴 값입니다.
              {gapSeasons.length === 1 ? ` 앞의 ${gapTop.length}개는 모두 ${gapSeasons[0]}용이고, ${gapSeasons[0]}용은 여름용보다 젖은 노면 등급이 낮게 나오는 편이라 계절별로 나눠 볼 수 있게 했습니다.` : " 계절에 따라 등급이 나오는 범위가 달라 계절별로 나눠 볼 수 있게 했습니다."}
            </p>
          </div>
          <GapChart items={gap} />
          {meta ? <Source week={meta.week} href={genrank.category("products-vehicles-tires")} label="타이어 순위" kea={meta.keaAsOf} /> : null}
        </section>
      ) : null}

      <TireStory label={EXAMPLE}>
        <section className="tire-step">
          <p className="kicker">타이어 옆면의 숫자</p>
          <p className="size-read" aria-label={EXAMPLE}>
            <b>225</b>/<b>55</b>R<b>17</b>
          </p>
          <dl className="size-parts">
            <div><dt>225</dt><dd>단면 폭, 밀리미터</dd></div>
            <div><dt>55</dt><dd>편평비: 폭에 대한 옆면 높이의 비율(%)</dd></div>
            <div><dt>R</dt><dd>레이디얼 구조</dd></div>
            <div><dt>17</dt><dd>맞는 휠의 지름, 인치</dd></div>
          </dl>
          <p className="statement-text">
            같은 이름의 타이어도 이 숫자에 따라 공식 등급이 다릅니다. 그래서 규격부터 맞추고 비교합니다.
          </p>
          <Link className="arrow" href={`/size/${EXAMPLE.replace("/", "-")}`}>{EXAMPLE} 타이어 보기</Link>
        </section>

        {meta && answers > 0 ? (
          <section className="tire-step">
            <p className="kicker">이번 주 AI가 한 말</p>
            <ViewTransition name="answers-count" share="morph" default="none">
              <p className="big-num">
                <Count value={topicCount(meta.topics, "label")} />
                <span>/<Count as="i" value={answers} /></span>
              </p>
            </ViewTransition>
            <p className="statement-text">
              타이어를 묻는 질문의 AI 답변 {answers}편 가운데 <strong>{topicCount(meta.topics, "wet")}편이 젖은 노면을 말했습니다.</strong>{" "}
              그런데 그 말을 확인할 수 있는 효율등급을 알려 준 답변은 {topicCount(meta.topics, "label")}편입니다.
            </p>
            <ul className="topic-bars" aria-label="AI 답변이 꺼낸 이야기">
              {[...meta.topics.items].sort((a, b) => b.mentioned - a.mentioned).slice(0, 6).map((t) => (
                <li key={t.key} className={t.key === "label" ? "hot" : undefined}>
                  <span>{t.label}</span>
                  <i style={{ ["--w" as string]: `${(t.mentioned / answers) * 100}%` }} />
                  <b>{t.mentioned}</b>
                </li>
              ))}
            </ul>
            <p className="note">답변 {answers}편이 꺼낸 이야기를 낱말로 센 것입니다. 규격과 마모는 대부분 말하지만, 등급 라벨은 거의 말하지 않습니다.</p>
            <Link className="arrow" href="/question">AI가 한 말과 공식 등급 나란히 보기</Link>
          </section>
        ) : null}

        {meta?.top ? (
          <section className="tire-step">
            <p className="kicker">이번 주 AI 추천 1위</p>
            <p className="statement-title">
              <Link href={`/tire/${meta.top.slug}`}>{meta.top.name}</Link>
            </p>
            <p className="statement-text">
              공식 젖은 노면 등급은 {countsText(meta.top)}입니다. AI 추천 순위는 AI가 답변에서 언급한 기록이고, 등급은 시험으로 매긴
              값입니다. 둘은 서로 다른 이야기를 합니다.
            </p>
            <Source week={meta.week} href={genrank.category("products-vehicles-tires")} label="타이어 순위" kea={meta.keaAsOf} />
          </section>
        ) : null}

        <section className="tire-step">
          <p className="kicker">타이어를 골랐다면</p>
          <p className="statement-title">
            <Link href="/shops">어디서 교체할까</Link>
          </p>
          <p className="statement-text">지역마다 AI가 추천한 타이어 전문점을 GenRank.com 지역 지수로 보여 줍니다.</p>
          {regions && regions.length > 0 ? (
            <>
              <p className="big-num region-num">
                <Count value={regions.filter((r) => r.hasAnswers).length} />
                <span>/<Count as="i" value={regions.length} /></span>
              </p>
              <p className="statement-text">
                지역 {regions.length}곳 가운데 “타이어 교체 잘하는 곳”을 물은 AI 답변이 이번 주에 기록된 곳은{" "}
                <strong>{regions.filter((r) => r.hasAnswers).length}곳</strong>입니다. 나머지 지역은 전국 기록을 함께 보여 줍니다.
              </p>
              <ul className="chips region-chips">
                {[...regions].sort((a, b) => Number(b.hasAnswers) - Number(a.hasAnswers)).slice(0, 9).map((r) => (
                  <li key={r.slug} className={r.hasAnswers ? "has" : undefined}>
                    <Link href={`/shops/${r.slug}`}>{r.name}</Link>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <Link className="arrow" href="/shops">지역별 타이어 전문점 보기</Link>
        </section>
      </TireStory>
    </>
  );
}
