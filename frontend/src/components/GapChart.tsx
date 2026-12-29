"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { canAnimate } from "./HeroStage";

const GapScene = dynamic(() => import("./GapScene"), { ssr: false });
const never = () => () => {};

export type GapItem = {
  slug: string;
  name: string;
  season: string;
  rank: number;
  /** 등급별 등록 제품 수(1~4등급) */
  grades: [number, number, number, number];
  total: number;
  /** 제품 수로 가중한 평균 등급(1~4) */
  avg: number;
};

const W = 1000;
const H = 452;
const LEFT = 86;
const RIGHT = 24;
const TOP = 58;
const BOTTOM = 54;
const laneY = (grade: number) => TOP + ((grade - 1) / 3) * (H - TOP - BOTTOM);

const SEASONS = ["전체", "사계절", "여름", "올웨더"] as const;
type Filter = (typeof SEASONS)[number];
const COLOR: Record<string, string> = { 사계절: "#e9eaec", 여름: "#f2c230", 올웨더: "#e8703a" };

/**
 * AI가 많이 말한 순서(가로)와 공식 젖은 노면 등급(세로)을 한 그림에 놓는다.
 * 점 하나가 타이어 하나다. 등급은 규격마다 달라서, 등록 제품 수로 가중한 평균 자리에 찍는다.
 * 브랜드를 줄 세우려는 그림이 아니므로 이름은 점을 고를 때만 보여 준다.
 */
export function GapChart({ items }: { items: GapItem[] }) {
  const [filter, setFilter] = useState<Filter>("전체");
  const [picked, setPicked] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [active, setActive] = useState(false);
  // 3D를 켤 수 있으면 도로 장면으로, 아니면 아래의 평면 그림으로 보여 준다.
  const three = useSyncExternalStore<boolean | null>(never, canAnimate, () => null) === true;
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setLive(true);
        io.disconnect();
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    const near = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { rootMargin: "15% 0px" });
    near.observe(el);
    return () => {
      io.disconnect();
      near.disconnect();
    };
  }, []);

  const seasons = SEASONS.filter((s) => s === "전체" || items.some((t) => t.season === s));
  const n = items.length;
  const x = (order: number) => LEFT + (n > 1 ? order / (n - 1) : 0.5) * (W - LEFT - RIGHT);
  const tenth = Math.min(10, n);
  const sel = items.find((t) => t.slug === picked) ?? null;
  const selOrder = sel ? items.indexOf(sel) : -1;

  return (
    <div className={live ? "gap live" : "gap"} ref={box}>
      <div className="gap-filter" role="group" aria-label="계절별로 보기">
        {seasons.map((s) => (
          <button key={s} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)}>
            {s !== "전체" ? <i style={{ background: COLOR[s] }} /> : null}
            {s}
            <span>{s === "전체" ? n : items.filter((t) => t.season === s).length}</span>
          </button>
        ))}
      </div>
      {three ? (
        <div className="gap-scroll">
          <div className="gap-stage" aria-hidden="true" onPointerLeave={(e) => { if (e.pointerType === "mouse") setPicked(null); }}>
            <GapScene items={items} filter={filter} picked={picked} live={live} active={active} onPick={setPicked} />
          </div>
        </div>
      ) : null}
      <div className={three ? "gap-scroll gap-flat" : "gap-scroll"}>
        <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="AI가 많이 말한 순서와 공식 젖은 노면 등급">
          <rect x={x(0) - 14} y={TOP - 22} width={x(tenth - 1) - x(0) + 28} height={H - TOP - BOTTOM + 44} rx="8" className="gap-zone" />
          <text x={x(0) - 6} y={TOP - 30} className="gap-zone-label">AI 추천 10위 안</text>
          {[1, 2, 3, 4].map((g) => (
            <g key={g}>
              <line x1={LEFT - 26} x2={W - RIGHT + 8} y1={laneY(g)} y2={laneY(g)} className="gap-lane" />
              <text x={LEFT - 36} y={laneY(g) + 5} textAnchor="end" className="gap-grade">{g}등급</text>
            </g>
          ))}
          <text x={8} y={laneY(1) - 16} className="gap-axis">짧게 멈춤</text>
          <text x={8} y={laneY(4) + 28} className="gap-axis">길게 멈춤</text>
          <text x={x(0)} y={H - 14} className="gap-axis">AI가 가장 많이 말한 타이어</text>
          <text x={W - RIGHT} y={H - 14} textAnchor="end" className="gap-axis">덜 말한 타이어 →</text>
          {sel ? <line x1={x(selOrder)} x2={x(selOrder)} y1={TOP - 10} y2={H - BOTTOM + 10} className="gap-pick-line" /> : null}
          {items.map((t, i) => {
            const off = filter !== "전체" && t.season !== filter;
            const on = t.slug === picked;
            return (
              <circle
                key={t.slug}
                cx={x(i)}
                cy={laneY(t.avg)}
                r={on ? 11 : 7.5}
                fill={COLOR[t.season] ?? "#e9eaec"}
                className={`gap-dot${off ? " off" : ""}${on ? " on" : ""}`}
                style={{ ["--i" as string]: i }}
                tabIndex={off ? -1 : 0}
                role="button"
                aria-label={`${t.name}, AI 추천 ${t.rank}위, 젖은 노면 평균 ${t.avg.toFixed(1)}등급`}
                onPointerEnter={(e) => { if (e.pointerType === "mouse") setPicked(t.slug); }}
                onClick={() => setPicked(t.slug)}
                onFocus={() => setPicked(t.slug)}
              />
            );
          })}
        </svg>
      </div>
      {three ? <p className="gap-hint">앞쪽이 AI가 가장 많이 말한 타이어이고, 멀수록 덜 말한 타이어입니다.</p> : <p className="gap-hint">옆으로 밀면 덜 말한 타이어까지 볼 수 있습니다.</p>}
      <p className="gap-detail" aria-live="polite">
        {sel ? (
          <>
            <b>AI 추천 {sel.rank}위</b>
            <Link href={`/tire/${sel.slug}`}>{sel.name}</Link>
            <span>
              {sel.season} · 젖은 노면{" "}
              {sel.grades.map((c, g) => (c > 0 ? `${g + 1}등급 ${c}개` : null)).filter(Boolean).join(", ")}
            </span>
          </>
        ) : (
          <span>점을 고르면 어떤 타이어인지 보여 줍니다. 점 하나가 타이어 하나입니다.</span>
        )}
      </p>
    </div>
  );
}
