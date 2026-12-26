import { genrank, weekText } from "@/lib/format";

/** 데이터 묶음 아래에 붙이는 출처 줄. 측정 주와 해당 GenRank 페이지를 함께 적는다. */
export function Source({ week, href, label, kea }: { week?: string | null; href?: string; label?: string; kea?: string }) {
  return (
    <p className="source">
      출처: <a href={href ?? genrank.home}>GenRank.com{label ? ` ${label}` : ""}</a>
      {week ? `, ${weekText(week)} 측정` : ""}
      {kea ? ` · 젖은 노면 등급: 한국에너지공단, ${kea} 기준` : ""}
    </p>
  );
}
