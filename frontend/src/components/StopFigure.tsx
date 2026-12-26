import type { Verdict } from "@/lib/api";

/**
 * 두 차가 같은 선에서 제동했을 때 멈추는 자리를 위에서 본 그림.
 * 등급은 한 점이 아니라 구간이므로, 낮은 등급 쪽은 멈출 수 있는 구간을 띠로 그린다.
 * 길이는 비율만 나타낸다(미터 아님).
 */
export function StopFigure({ verdict, better, worse }: { verdict: Verdict; better: string; worse: string }) {
  if (verdict.kind !== "different") return null;
  const W = 420;
  const start = 24;
  const unit = 230; // 좋은 등급 차의 제동거리를 330으로 둔다
  const stopA = start + unit;
  const min = verdict.minPercent / 100;
  const max = verdict.maxPercent === null ? null : verdict.maxPercent / 100;
  const bandFrom = start + unit * (1 + min);
  const bandTo = max === null ? W - 20 : start + unit * (1 + max);
  const label =
    max === null ? `적어도 약 ${verdict.minPercent}% 더 김` : `약 ${verdict.minPercent}~${verdict.maxPercent}% 더 김`;

  return (
    <figure className="stop-figure">
      <svg viewBox={`0 0 ${W} 210`} role="img" aria-label={`${better}보다 ${worse}의 제동거리가 ${label}`}>
        <rect x="0" y="20" width={W} height="170" fill="#1f2226" />
        <line x1="0" y1="105" x2={W} y2="105" stroke="#eceae4" strokeWidth="2" strokeDasharray="18 14" opacity="0.5" />
        <line x1={start} y1="20" x2={start} y2="190" stroke="#eceae4" strokeWidth="3" />
        <text x={start + 6} y="14" fill="#9a9c9f" fontSize="12">제동 시작</text>

        {/* 좋은 등급: 멈추는 자리 */}
        <line x1={start} y1="62" x2={stopA} y2="62" stroke="#9a9c9f" strokeWidth="1" />
        <rect x={stopA - 44} y="46" width="44" height="32" rx="5" fill="#eceae4" />
        <text x={start + 8} y="42" fill="#eceae4" fontSize="13">{better}</text>

        {/* 낮은 등급: 멈출 수 있는 구간 */}
        <line x1={start} y1="148" x2={bandFrom} y2="148" stroke="#9a9c9f" strokeWidth="1" />
        <rect x={bandFrom} y="130" width={Math.max(bandTo - bandFrom, 6)} height="36" fill="#f2c230" opacity="0.35" />
        <line x1={bandFrom} y1="126" x2={bandFrom} y2="170" stroke="#f2c230" strokeWidth="2" />
        {max === null ? null : <line x1={bandTo} y1="126" x2={bandTo} y2="170" stroke="#f2c230" strokeWidth="2" />}
        <rect x={(bandFrom + bandTo) / 2 - 22} y="132" width="44" height="32" rx="5" fill="#f2c230" />
        <text x={start + 8} y="128" fill="#eceae4" fontSize="13">{worse}</text>
        <text x={Math.min(bandFrom, W - 150)} y="186" fill="#f2c230" fontSize="13">{label}</text>

        <line x1={stopA} y1="20" x2={stopA} y2="190" stroke="#eceae4" strokeWidth="1" strokeDasharray="3 5" opacity="0.6" />
      </svg>
      <figcaption>
        같은 선에서 제동을 시작했을 때를 위에서 본 그림입니다. 노란 띠는 {worse}의 차가 멈출 수 있는 구간이며, 길이는
        비율만 나타냅니다.
      </figcaption>
    </figure>
  );
}
