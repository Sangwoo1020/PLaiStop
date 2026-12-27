"use client";

import dynamic from "next/dynamic";
import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";

const StopScene = dynamic(() => import("./StopScene"), { ssr: false });

const never = () => () => {};

let animateCache: boolean | null = null;

/** 3D를 그릴 수 있고, 움직임 줄이기 설정이 아닐 때만 장면을 켠다. 확인은 한 번만 한다(확인할 때마다 그래픽 자원을 하나씩 쓰기 때문). */
function canAnimate() {
  if (animateCache !== null) return animateCache;
  animateCache = false;
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      animateCache = Boolean(gl);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      animateCache = false;
    }
  }
  return animateCache;
}

/** 막대 전체가 나타내는 거리(100 기준의 배수). StopScene의 값과 같아야 한다. */
const SCALE = 1.6;

const WIDE = "(min-width: 1100px)";
function watchWide(onChange: () => void) {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/**
 * 화면을 가득 채우는 제동 장면 위에 글(children)과 수치판을 얹는다.
 * 장면을 켤 수 없으면 서버가 그린 정지 그림(fallback)을 같은 자리에 둔다.
 */
export function HeroStage({
  min, max, better, worse, note, loop = false, compact = false, fallback, children,
}: {
  /** 제목이 긴 화면에서 글을 작게. */
  compact?: boolean;
  min: number;
  max: number | null;
  better: string;
  worse: string;
  note?: string;
  loop?: boolean;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const animate = useSyncExternalStore(never, canAnimate, () => false);
  const wide = useSyncExternalStore(watchWide, () => window.matchMedia(WIDE).matches, () => false);
  const [still, setStill] = useState(false);
  const [view, setView] = useState<"side" | "top">("side");
  const [runId, setRunId] = useState(0);
  const hudA = useRef<HTMLElement>(null);
  const hudB = useRef<HTMLElement>(null);

  const same = min === 0 && max === 0;
  const lo = Math.round(100 + min * 100);
  const range = same ? "100" : max === null ? `${lo} 이상` : `${lo}~${Math.round(100 + max * 100)}`;
  const label = same
    ? "같은 자리"
    : max === null
      ? `적어도 약 ${Math.round(min * 100)}% 더 김`
      : `약 ${Math.round(min * 100)}~${Math.round(max * 100)}% 더 김`;
  const playing = animate && !still;

  return (
    <section className={compact ? "hero compact" : "hero"}>
      <div className="hero-canvas">
        {playing ? (
          <div className="hero-scene" role="img" aria-label={`비 오는 도로에서 두 차가 같은 선에서 제동하는 장면. ${worse}의 차: ${label}.`}>
            <StopScene
              min={min}
              max={max}
              view={view}
              runId={runId}
              hudA={hudA}
              hudB={hudB}
              finalB={same ? undefined : range}
              loop={loop}
              shift={wide && view === "side" ? 0.14 : 0}
            />
          </div>
        ) : (
          <div className="hero-fallback">{fallback}</div>
        )}
      </div>
      <div className="hero-scrim" />
      <div className="hero-inner">
        <div className="hero-copy">{children}</div>
        <aside className="hero-panel" aria-label="제동 뒤 간 거리">
          <p className="panel-title">제동 뒤 간 거리 <span>100 = {same ? "두 차가" : "흰 차가"} 멈춘 자리</span></p>
          <ul>
            <li>
              <span className="swatch" style={{ background: "#e9eaec" }} />
              <span className="who">{better}</span>
              <strong ref={hudA}>100</strong>
              <span className="track" aria-hidden="true"><i /></span>
            </li>
            <li
              className="worse"
              style={{
                ["--from" as string]: `${((1 + min) / SCALE) * 100}%`,
                ["--to" as string]: `${(Math.min(1 + (max ?? SCALE), SCALE) / SCALE) * 100}%`,
              }}
            >
              <span className="swatch" style={{ background: "#f2c230" }} />
              <span className="who">{worse}</span>
              <strong ref={hudB}>{range}</strong>
              <span className="track" aria-hidden="true">{same ? null : <b />}<i /></span>
            </li>
          </ul>
          <p className="panel-note">
            {same ? "두 차가" : `${better}의 차가`} 멈춘 자리를 100으로 둡니다. 길이는 비율만 나타냅니다.
          </p>
          {note ? <p className="panel-note">{note}</p> : null}
          {animate ? (
            <div className="panel-controls">
              {still ? (
                <button type="button" onClick={() => { setStill(false); setRunId((n) => n + 1); }}>장면 재생</button>
              ) : (
                <>
                  <button type="button" onClick={() => setRunId((n) => n + 1)}>다시 보기</button>
                  <button type="button" onClick={() => setView((v) => (v === "side" ? "top" : "side"))}>
                    {view === "side" ? "위에서 보기" : "옆에서 보기"}
                  </button>
                  <button type="button" onClick={() => setStill(true)}>멈춤</button>
                </>
              )}
            </div>
          ) : null}
        </aside>
      </div>
    </section>
  );
}
