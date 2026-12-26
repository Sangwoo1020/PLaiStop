import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSizes, getTiresAtSize, type SizeResponse, type TireAtSize } from "@/lib/api";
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

function gradeText(grades: number[]) {
  if (grades.length === 0) return "등급 없음";
  if (grades.length === 1) return `${grades[0]}등급`;
  return `${grades[0]}~${grades[grades.length - 1]}등급`;
}

function summary(label: string, tires: TireAtSize[]) {
  const best = tires.map((t) => t.wetGrades[0]).filter((g) => g !== undefined);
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
        <h1>{label}</h1>
        <p className="error" role="alert">
          지금 등급 자료를 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.
        </p>
      </>
    );
  }

  if (data.tires.length === 0) {
    return (
      <>
        <h1>{label}</h1>
        <p className="lead">
          이 규격으로 등록된 AI 추천 타이어의 공식 등급 자료가 없습니다. 옆면의 숫자를 다시 확인하거나 다른 규격을 넣어 보세요.
        </p>
        <p className="note">공식 등급은 한국에너지공단 {data.keaAsOf} 기준이며, 그 뒤에 나온 타이어는 들어 있지 않습니다.</p>
      </>
    );
  }

  return (
    <>
      <h1>{label}</h1>
      <p className="lead">{summary(label, data.tires)}</p>

      {SEASONS.map(({ key, note }) => {
        const tires = data.tires
          .filter((t) => t.season === key)
          .sort((a, b) => (a.wetGrades[0] ?? 9) - (b.wetGrades[0] ?? 9) || a.name.localeCompare(b.name, "ko"));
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
                  <span className="tire-name">{t.name}</span>
                  <span className="tire-grade">
                    <span className="grade-label">젖은 노면</span> <strong>{gradeText(t.wetGrades)}</strong>
                    {t.wetGrades.length > 1 ? <span className="grade-note">제품에 따라 다름</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <p className="note" style={{ marginTop: 32 }}>
        젖은 노면 등급은 한국에너지공단에 등록된 값입니다({data.keaAsOf} 기준). 1등급이 가장 짧게 멈춥니다.
        사계절용과 여름용은 쓰임이 달라 따로 묶었습니다.
      </p>
    </>
  );
}
