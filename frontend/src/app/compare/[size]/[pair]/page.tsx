import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Claims } from "@/components/Claims";
import { CopyLink } from "@/components/CopyLink";
import { Source } from "@/components/Source";
import { StopFigure } from "@/components/StopFigure";
import { HeroStage } from "@/components/HeroStage";
import type { Run } from "@/components/AgentRun";
import { getCompare, getRegions, type CompareResponse, type Region } from "@/lib/api";
import { genrank, gradeText, josa, topicCount } from "@/lib/format";
import { parseTireSize, sizeLabel, sizeSlug } from "@/lib/tireSize";

export const instant = false;

// 조합이 많아 요청 때 만든다. 빌드 검증용으로 하나만 미리 만든다.
export function generateStaticParams() {
  return [{ size: "225-55R17", pair: "kumho-majesty-x-solus-ta92-vs-hankook-dynapro-hp3-ra55" }];
}

type Props = { params: Promise<{ size: string; pair: string }> };

async function load(props: Props) {
  const { size: rawSize, pair } = await props.params;
  const size = parseTireSize(decodeURIComponent(rawSize));
  const [a, b, ...rest] = pair.split("-vs-");
  if (!size || !a || !b || rest.length > 0) return null;
  const data = await getCompare(sizeSlug(size), a, b);
  return data ? { size, data } : null;
}

function sentences(d: CompareResponse): { main: string; tail?: string } {
  const v = d.verdict;
  const ga = gradeText(d.a.wetGrades);
  const gb = gradeText(d.b.wetGrades);
  const head = `${d.size}에서 ${d.a.name}${josa(d.a.name, "은", "는")} ${ga}, ${d.b.name}${josa(d.b.name, "은", "는")} ${gb}입니다.`;
  if (v.kind === "same") {
    return { main: `${d.a.name}${josa(d.a.name, "과", "와")} ${d.b.name}${josa(d.b.name, "은", "는")} 이 규격에서 모두 젖은 노면 ${v.grade}등급입니다.`, tail: "같은 등급 안의 차이는 이 자료로 알 수 없습니다." };
  }
  if (v.kind === "overlap") {
    return { main: head, tail: "두 타이어의 등급 범위가 겹칩니다. 같은 규격이라도 제품(하중지수, 속도기호, 제품 코드)에 따라 순서가 달라지므로, 살 제품의 라벨을 확인해야 합니다." };
  }
  if (v.kind === "unknown") {
    return { main: head, tail: "한쪽의 등급 자료가 없어 비교할 수 없습니다." };
  }
  const worse = v.worse === d.a.slug ? d.a : d.b;
  if (v.maxPercent === null) {
    return { main: head, tail: `같은 조건이면 ${worse.name}의 젖은 노면 제동거리가 적어도 약 ${v.minPercent}% 길 수 있습니다.` };
  }
  if (v.minPercent <= 1) {
    return { main: head, tail: `같은 조건에서 두 타이어의 젖은 노면 제동거리는 차이가 거의 없을 수도, ${worse.name} 쪽이 약 ${v.maxPercent}%까지 길 수도 있습니다.` };
  }
  return { main: head, tail: `같은 조건이면 ${worse.name}의 젖은 노면 제동거리가 약 ${v.minPercent}~${v.maxPercent}% 길 수 있습니다.` };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const loaded = await load(props).catch(() => null);
  if (!loaded) return {};
  const { data } = loaded;
  const s = sentences(data);
  return {
    title: `${data.a.name} 대 ${data.b.name}, ${data.size} 젖은 노면 등급 비교`,
    description: `${s.main} ${s.tail ?? ""}`.trim(),
    alternates: { canonical: `/compare/${sizeSlug(loaded.size)}/${data.a.slug}-vs-${data.b.slug}` },
  };
}

export default async function ComparePage(props: Props) {
  let loaded: Awaited<ReturnType<typeof load>>;
  let regions: Region[] = [];
  try {
    loaded = await load(props);
    regions = await getRegions().catch(() => []);
  } catch {
    return (
      <>
        <h1>비교</h1>
        <p className="error" role="alert">지금 자료를 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p>
      </>
    );
  }
  if (!loaded) notFound();
  const { size, data } = loaded;
  const s = sentences(data);
  const v = data.verdict;
  const better = v.kind === "different" && v.better === data.b.slug ? data.b : data.a;
  const worse = better === data.a ? data.b : data.a;
  const claims = [...data.a.claims, ...data.b.claims];
  const answers = data.topics.answers ?? 0;

  // 이 비교가 나온 과정. 모두 이 화면의 실제 값이다.
  const runs: Run[] = [
    {
      steps: [
        { name: "규격", done: `${sizeLabel(size)}로 등록된 제품만 추림` },
        { name: "대조", work: "한국에너지공단 등록 자료에서 찾는 중", done: `${data.a.name} → ${gradeText(data.a.wetGrades)}` },
        { name: "대조", work: "한국에너지공단 등록 자료에서 찾는 중", done: `${data.b.name} → ${gradeText(data.b.wetGrades)}` },
        {
          name: "계산",
          done:
            v.kind === "different"
              ? v.maxPercent === null
                ? `지수 구간의 비 → 적어도 약 ${v.minPercent}% 더 김`
                : `지수 구간의 비 → 약 ${v.minPercent}~${v.maxPercent}% 더 김`
              : "같은 등급 → 같은 자리",
        },
        {
          name: "인용",
          done: claims.length > 0 ? `두 타이어를 말한 AI 문장 ${claims.length}건을 아래에 붙임` : "두 타이어의 빗길을 말한 AI 문장은 찾지 못함",
        },
      ],
    },
  ];

  const head = (
    <>
      <p className="note">
        <Link href={`/size/${sizeSlug(size)}`} transitionTypes={["nav-back"]}>{sizeLabel(size)} 목록으로</Link>
      </p>
      <h1>
        {data.a.name} 대 {data.b.name}
      </h1>
      {data.seasonsDiffer ? (
        <p className="advice">
          {data.a.season}용과 {data.b.season}용은 쓰임이 다릅니다. 젖은 노면 등급만으로 고르기보다 타는 계절을 먼저 정하세요.
        </p>
      ) : null}
      <p className="verdict">{s.main}</p>
      {s.tail ? <p className="verdict"><strong>{s.tail}</strong></p> : null}
    </>
  );

  return (
    <>
      {v.kind === "different" || v.kind === "same" ? (
        <HeroStage
          min={v.kind === "different" ? v.minPercent / 100 : 0}
          max={v.kind === "different" ? (v.maxPercent === null ? null : v.maxPercent / 100) : 0}
          better={better.name}
          worse={worse.name}
          compact
          runs={runs}
          note={
            v.kind === "same"
              ? "같은 등급이라 같은 자리에 세웠습니다."
              : "노란 차는 띠의 가운데에 세웠지만, 실제로는 띠 안 어디서든 멈출 수 있습니다."
          }
          fallback={<StopFigure verdict={v} better={better.name} worse={worse.name} />}
        >
          {head}
        </HeroStage>
      ) : (
        head
      )}

      <ul className="pair">
        {[data.a, data.b].map((t) => (
          <li key={t.slug}>
            <div className="who">
              <Link href={`/tire/${t.slug}`}>{t.name}</Link>
            </div>
            <div className="line">
              젖은 노면 <strong>{gradeText(t.wetGrades)}</strong>
              {(t.wetGrades?.length ?? 0) > 1 ? " (제품에 따라 다름)" : ""} · 회전저항 {gradeText(t.rollingGrades)} · {t.season}
            </div>
            <div className="line">
              {t.rank && t.genrankSlug ? (
                <a href={genrank.entity(t.genrankSlug)}>GenRank.com AI 추천 {t.rank}위</a>
              ) : (
                "이번 주 AI 추천 순위 없음"
              )}
            </div>
          </li>
        ))}
      </ul>
      <Source week={data.a.week ?? data.b.week} href={genrank.category("products-vehicles-tires")} label="타이어 순위" kea={data.keaAsOf} />

      <h2>AI는 이 타이어를 이렇게 말했습니다</h2>
      {claims.length > 0 ? (
        <Claims claims={claims} />
      ) : (
        <p className="note">이번 주 AI 답변에서 두 타이어를 빗길과 함께 말한 문장은 없었습니다.</p>
      )}
      {answers > 0 ? (
        <p className="fact">
          타이어를 묻는 질문의 AI 답변 {answers}편 가운데 확인할 수 있는 효율등급을 말한 것은 {topicCount(data.topics, "label")}편입니다.{" "}
          <Link href="/question">AI가 한 말 보기</Link>
        </p>
      ) : null}

      <details>
        <summary>이 숫자를 계산한 방법</summary>
        <p>
          젖은 노면 등급은 제동력 지수의 구간입니다. 제동거리가 지수에 반비례한다고 보고, 두 등급 구간의 비율에서 최소와 최대를 구했습니다.
        </p>
        <table>
          <thead>
            <tr><th>등급</th><th>제동력 지수</th></tr>
          </thead>
          <tbody>
            <tr><td>1등급</td><td>1.55 이상</td></tr>
            <tr><td>2등급</td><td>1.40~1.54</td></tr>
            <tr><td>3등급</td><td>1.25~1.39</td></tr>
            <tr><td>4등급</td><td>1.10~1.24</td></tr>
          </tbody>
        </table>
        <p>
          예: 2등급과 4등급이면 최소 1.40÷1.24−1 = 13%, 최대 1.54÷1.10−1 = 40%. 1등급은 위쪽 한계가 없어 최대를 정하지 않습니다.
          실제 제동거리는 속도, 노면, 마모, 공기압에 따라 달라집니다. <Link href="/method">근거와 한계</Link>
        </p>
      </details>

      <h2>어디서 교체할까</h2>
      <p className="note">지역을 고르면 그 지역에서 AI가 추천한 타이어 전문점을 보여 줍니다.</p>
      <ul className="chips">
        {regions.map((r) => (
          <li key={r.slug}>
            <Link href={`/shops/${r.slug}`}>{r.name}</Link>
          </li>
        ))}
      </ul>

      <div className="actions">
        <CopyLink />
        <Link className="btn ghost" href={`/size/${sizeSlug(size)}`}>다른 타이어와 비교</Link>
      </div>
    </>
  );
}
