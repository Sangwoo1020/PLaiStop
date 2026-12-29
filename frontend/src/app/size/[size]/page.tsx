import { ViewTransition } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PickTwo } from "@/components/PickTwo";
import { Source } from "@/components/Source";
import { getSizes, getTiresAtSize, type SizeResponse, type Tire } from "@/lib/api";
import { genrank, gradeText, topicCount } from "@/lib/format";
import { COMMON_SIZES } from "@/lib/site";
import { parseTireSize, sizeLabel, sizeSlug } from "@/lib/tireSize";

// 본문 전체가 첫 HTML에 들어가도록 조각내어 흘려보내지 않는다(검색 노출).
export const instant = false;

// 자료가 있는 규격은 빌드 때 미리 만든다. 백엔드가 꺼져 있으면 자주 찾는 규격만.
export async function generateStaticParams() {
  const labels = await getSizes()
    .then((sizes) => sizes.map((s) => s.size))
    .catch(() => COMMON_SIZES);
  return labels.map((label) => ({ size: label.replace("/", "-") }));
}

type Props = { params: Promise<{ size: string }> };

const SEASONS = [
  { key: "사계절", note: "한 해 내내 쓰는 타이어입니다. 국내 승용차 교체용의 대부분입니다." },
  { key: "올웨더", note: "사계절용에 눈길 인증을 더한 타이어입니다." },
  { key: "여름", note: "따뜻한 계절의 마른 길과 젖은 길에 맞춘 타이어입니다. 겨울에는 맞지 않습니다." },
] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const size = parseTireSize(decodeURIComponent((await params).size));
  if (!size) return {};
  const label = sizeLabel(size);
  return {
    title: `${label} AI 추천 타이어의 젖은 노면 등급`,
    description: `${label} 규격으로 나오는 AI 추천 타이어를 한국에너지공단 젖은 노면 제동력 등급으로 비교합니다.`,
    alternates: { canonical: `/size/${sizeSlug(size)}` },
  };
}

function summary(label: string, tires: Tire[]) {
  const best = tires.map((t) => t.wetGrades?.[0]).filter((g) => g !== undefined);
  const count = (g: number) => best.filter((x) => x === g).length;
  return `${label}로 나오는 AI 추천 타이어 ${tires.length}개 가운데 젖은 노면 1등급은 ${count(1)}개, 4등급은 ${count(4)}개입니다.`;
}

export default async function SizePage({ params }: Props) {
  const size = parseTireSize(decodeURIComponent((await params).size));
  if (!size) notFound();
  const label = sizeLabel(size);

  let data: SizeResponse | null = null;
  try {
    data = await getTiresAtSize(sizeSlug(size));
  } catch {
    data = null;
  }

  if (!data) {
    return (
      <>
        <h1 className="plate">{label}</h1>
        <p className="error" role="alert">
          지금 등급 자료를 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.
        </p>
      </>
    );
  }

  if (data.tires.length === 0) {
    return (
      <>
        <h1 className="plate">{label}</h1>
        <p className="lead">
          이 규격으로 등록된 AI 추천 타이어의 공식 등급 자료가 없습니다. 옆면의 숫자를 다시 확인하거나 다른 규격을 넣어 보세요.
        </p>
        <p className="note">공식 등급은 한국에너지공단 {data.keaAsOf} 기준이며, 그 뒤에 나온 타이어는 들어 있지 않습니다.</p>
        <p>
          <Link href="/">규격 다시 넣기</Link>
        </p>
      </>
    );
  }

  const week = data.tires.find((t) => t.week)?.week ?? null;
  const answers = data.topics.answers ?? 0;

  return (
    <>
      <ViewTransition name={`plate-${label.replace("/", "-")}`} share="morph" default="none">
        <h1 className="plate">{label}</h1>
      </ViewTransition>
      <p className="lead">{summary(label, data.tires)}</p>

      <p className="how-pick">
        <b>내 타이어가 여기 있나요?</b> 이름 아래 “내 타이어로 보기”를 누르면, 이 규격에서 AI가 가장 많이 말한 타이어와 바로 비교합니다.
        두 개를 직접 골라 비교할 수도 있습니다.
      </p>

      <form action="/go/compare" method="get" id="list">
        <input type="hidden" name="size" value={sizeSlug(size)} />
        {SEASONS.map(({ key, note }) => {
          const tires = data.tires.filter((t) => t.season === key);
          if (tires.length === 0) return null;
          return (
            <section key={key} aria-labelledby={`season-${key}`}>
              <h2 id={`season-${key}`}>
                {key} <span className="count">{tires.length}개</span>
              </h2>
              <p className="note">{note}</p>
              <ul className="tire-list">
                {tires.map((t) => (
                  <li key={t.slug}>
                    <label className="tire-pick">
                      <input type="checkbox" name="t" value={t.slug} />
                      <ViewTransition name={`tire-${t.slug}`} share="morph" default="none">
                        <span className="tire-name">{t.name}</span>
                      </ViewTransition>
                    </label>
                    <span className="tire-grade">
                      <span className="grade-label">젖은 노면</span> <strong>{gradeText(t.wetGrades)}</strong>
                      <span className="meter" aria-hidden="true">
                        {[1, 2, 3, 4].map((g) => (
                          <i key={g} className={t.wetGrades?.includes(g) ? "on" : undefined} />
                        ))}
                      </span>
                      {(t.wetGrades?.length ?? 0) > 1 ? <span className="grade-note">제품에 따라 다름</span> : null}
                    </span>
                    <span className="tire-meta">
                      {t.rank && t.genrankSlug ? (
                        <a href={genrank.entity(t.genrankSlug)}>AI 추천 {t.rank}위</a>
                      ) : (
                        <span>이번 주 AI 추천 순위 없음</span>
                      )}
                      {" · "}
                      <Link href={`/tire/${t.slug}`}>규격별 등급</Link>
                      {" · "}
                      <a className="mine" href={`/go/mine?size=${sizeSlug(size)}&t=${t.slug}`}>내 타이어로 보기</a>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        <PickTwo />
      </form>

      <Source week={week} href={genrank.category("products-vehicles-tires")} label="타이어 순위" kea={data.keaAsOf} />
      <p className="note">
        AI 추천 순위는 AI가 답변에서 언급한 기록이며, 품질이나 판매 순위가 아닙니다. 사계절용과 여름용은 쓰임이 달라
        따로 묶었습니다. 1등급이 젖은 길에서 가장 짧게 멈춥니다.
      </p>
      {answers > 0 ? (
        <p className="fact">
          타이어를 묻는 질문에 AI가 내놓은 답변 {answers}편 가운데 젖은 노면을 말한 것은 {topicCount(data.topics, "wet")}편,
          확인할 수 있는 효율등급을 말한 것은 {topicCount(data.topics, "label")}편입니다. <Link href="/question">AI가 한 말 보기</Link>
        </p>
      ) : null}
    </>
  );
}
