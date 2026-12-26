import Link from "next/link";
import type { Claim } from "@/lib/api";
import { countsText, genrank, weekText } from "@/lib/format";

/** AI가 빗길을 말하며 타이어를 부른 문장. 대조표에 있는 타이어면 공식 등급 분포를 옆에 적는다. */
export function Claims({ claims, withGrades = false }: { claims: Claim[]; withGrades?: boolean }) {
  return (
    <>
      {claims.map((c, i) => (
        <blockquote key={i}>
          <p>“{c.quote}”</p>
          <footer>
            {c.model ?? "AI"}, “{c.question}” 답변, <a href={genrank.question(c.questionSlug)}>GenRank.com 원문</a> (
            {weekText(c.week)})
          </footer>
          {withGrades ? (
            <footer>
              {c.tireSlug && c.total ? (
                <>
                  공식 젖은 노면 등급: <Link href={`/tire/${c.tireSlug}`}>{c.tireName}</Link>,{" "}
                  {countsText({ g1: c.g1 ?? 0, g2: c.g2 ?? 0, g3: c.g3 ?? 0, g4: c.g4 ?? 0, total: c.total })}
                </>
              ) : (
                <>공식 젖은 노면 등급: {c.entityName}의 등록 자료를 찾지 못했습니다.</>
              )}
            </footer>
          ) : null}
        </blockquote>
      ))}
    </>
  );
}
