import type { GradeCounts, Topics } from "./api";

const GENRANK = "https://www.genrank.com/ko-kr";
export const genrank = {
  home: "https://www.genrank.com",
  entity: (slug: string) => `${GENRANK}/e/${encodeURIComponent(slug)}`,
  question: (slug: string) => `${GENRANK}/q/${encodeURIComponent(slug)}`,
  category: (key: string) => `${GENRANK}/c/${key}`,
  region: (slug: string) => `${GENRANK}/r/${encodeURIComponent(slug)}`,
};

/** "2026-12-27" → "2026년 12월 27일 주" */
export function weekText(week: string | null | undefined) {
  if (!week) return "측정 주 미상";
  const [y, m, d] = week.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일 주`;
}

export function gradeText(grades: number[] | null | undefined) {
  if (!grades || grades.length === 0) return "등급 없음";
  if (grades.length === 1) return `${grades[0]}등급`;
  return `${grades[0]}~${grades[grades.length - 1]}등급`;
}

/** 모델 전체 규격의 등급 분포를 한 줄로. 예: "54개 규격 중 3등급 49개, 2등급 5개" */
export function countsText(c: GradeCounts) {
  if (!c.total) return "공식 등급 자료 없음";
  const parts = ([1, 2, 3, 4] as const)
    .map((g) => ({ g, n: c[`g${g}`] ?? 0 }))
    .filter((x) => x.n > 0)
    .sort((x, y) => y.n - x.n)
    .map((x) => `${x.g}등급 ${x.n}개`);
  return `등록된 ${c.total}개 제품 중 ${parts.join(", ")}`;
}

export function topicCount(topics: Topics, key: string) {
  return topics.items.find((t) => t.key === key)?.mentioned ?? 0;
}

/** 조사 '은/는', '이/가' 등을 받침에 맞춘다. */
export function josa(word: string, withBatchim: string, without: string) {
  const code = word.charCodeAt(word.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return /[0-9]$/.test(word) ? (/[013678]$/.test(word) ? withBatchim : without) : without;
  return (code - 0xac00) % 28 ? withBatchim : without;
}
