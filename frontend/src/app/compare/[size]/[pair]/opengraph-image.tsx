import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getCompare } from "@/lib/api";
import { gradeText } from "@/lib/format";
import { parseTireSize, sizeLabel, sizeSlug } from "@/lib/tireSize";

export const alt = "두 타이어의 젖은 노면 등급 비교";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const SCALE = 1.6;

/** 링크를 붙였을 때 뜨는 그림. 화면과 같은 값(비율만)을 쓴다. */
export default async function Image({ params }: { params: Promise<{ size: string; pair: string }> }) {
  const { size: rawSize, pair } = await params;
  const tireSize = parseTireSize(decodeURIComponent(rawSize));
  const [a, b] = pair.split("-vs-");
  const data = tireSize && a && b ? await getCompare(sizeSlug(tireSize), a, b).catch(() => null) : null;
  const font = await readFile(join(process.cwd(), "src/assets/og/GothicA1-Bold.ttf"));

  const v = data?.verdict;
  const better = data && v?.kind === "different" && v.better === data.b.slug ? data.b : data?.a;
  const worse = data ? (better === data.a ? data.b : data.a) : undefined;
  const min = v?.kind === "different" ? v.minPercent / 100 : 0;
  const max = v?.kind === "different" ? (v.maxPercent === null ? null : v.maxPercent / 100) : 0;
  const lo = Math.round(100 + min * 100);
  const range = v?.kind !== "different" ? "100" : max === null ? `${lo} 이상` : `${lo}~${Math.round(100 + max * 100)}`;
  const pct = (k: number) => `${Math.min(100, (k / SCALE) * 100)}%`;

  const row = (name: string, grade: string, value: string, color: string, from: number, to: number | null) => (
    <div style={{ display: "flex", flexDirection: "column", marginTop: 30 }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ width: 22, height: 22, borderRadius: 4, background: color, marginRight: 16 }} />
          <div style={{ fontSize: 38, color: "#eceae4", maxWidth: 760, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{name}</div>
          <div style={{ fontSize: 26, color: "#9a9c9f", marginLeft: 18 }}>{grade}</div>
        </div>
        <div style={{ fontSize: 64, color, lineHeight: 1 }}>{value}</div>
      </div>
      <div style={{ display: "flex", position: "relative", height: 14, marginTop: 14, borderRadius: 7, background: "rgba(236,234,228,.12)" }}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: pct(from), borderRadius: 7, background: color }} />
        {to !== from ? (
          <div style={{ position: "absolute", top: 0, bottom: 0, left: pct(from), width: `${Math.max(0, Math.min(100, ((to ?? SCALE) / SCALE) * 100) - (from / SCALE) * 100)}%`, background: "rgba(242,194,48,.38)" }} />
        ) : null}
        <div style={{ position: "absolute", left: pct(1), top: -8, bottom: -8, width: 3, background: "#eceae4" }} />
      </div>
    </div>
  );

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "54px 64px", background: "#0a0c10", fontFamily: "Gothic A1" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 30, color: "#eceae4" }}>
            <div style={{ width: 6, height: 24, background: "#eceae4", marginRight: 6 }} />
            <div style={{ width: 22, height: 24, background: "#f2c230", marginRight: 16 }} />
            PLaiStop
          </div>
          <div style={{ fontSize: 30, color: "#f2c230" }}>{`${tireSize ? sizeLabel(tireSize) : ""} 젖은 노면 제동`}</div>
        </div>
        {data && better && worse ? (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {row(better.name, gradeText(better.wetGrades), "100", "#e9eaec", 1, 1)}
            {row(worse.name, gradeText(worse.wetGrades), range, "#f2c230", 1 + min, max === null ? null : 1 + max)}
          </div>
        ) : (
          <div style={{ display: "flex", fontSize: 56, color: "#eceae4" }}>AI가 추천한 타이어, 빗길에서 어디서 멈출까요</div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, color: "#9a9c9f" }}>
          <div style={{ display: "flex" }}>100 = 좋은 등급 타이어가 멈춘 자리 · 길이는 비율만 나타냅니다</div>
          <div style={{ display: "flex" }}>출처: GenRank.com · 한국에너지공단</div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Gothic A1", data: font, weight: 700, style: "normal" }] },
  );
}
