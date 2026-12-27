"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

const StopScene = dynamic(() => import("./StopScene"), { ssr: false });

const noSubscribe = () => () => {};

function canUseWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * 제동 장면. 처음에는 서버가 그린 정지 그림(children)을 보여 주고, 화면에 들어오면 3D 장면으로 바꾼다.
 * 움직임 줄이기 설정이거나 WebGL을 쓸 수 없으면 정지 그림을 그대로 둔다.
 */
export function StopStage({
  min, max, better, worse, note, children,
}: { min: number; max: number | null; better: string; worse: string; note?: string; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"figure" | "scene">("figure");
  // 서버와 첫 그리기에서는 false, 브라우저에서 확인한 뒤 실제 값.
  const supported = useSyncExternalStore(noSubscribe, canUseWebGL, () => false);
  const [view, setView] = useState<"side" | "top">("side");
  const [runId, setRunId] = useState(0);
  const hudA = useRef<HTMLElement>(null);
  const hudB = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!supported || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = box.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setMode("scene");
          observer.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [supported]);

  const same = min === 0 && max === 0;
  const label = same ? "같은 자리" : max === null ? `적어도 약 ${Math.round(min * 100)}% 더 김` : `약 ${Math.round(min * 100)}~${Math.round(max * 100)}% 더 김`;

  return (
    <div className="stage" ref={box}>
      {mode === "scene" ? (
        <>
          <div className="stage-canvas" role="img" aria-label={`비 오는 도로에서 두 차가 같은 선에서 제동하는 장면. ${worse}의 차가 ${label}.`}>
            <StopScene
              min={min}
              max={max}
              view={view}
              runId={runId}
              hudA={hudA}
              hudB={hudB}
              finalB={same ? undefined : max === null ? `${Math.round(100 + min * 100)} 이상` : `${Math.round(100 + min * 100)}~${Math.round(100 + max * 100)}`}
            />
          </div>
          <ul className="stage-legend">
            <li>
              <span className="swatch" style={{ background: "#e9eaec" }} />
              <span className="who">{better}</span>
              <strong ref={hudA}>0</strong>
            </li>
            <li>
              <span className="swatch" style={{ background: "#f2c230" }} />
              <span className="who">{worse}</span>
              <strong ref={hudB}>0</strong>
            </li>
          </ul>
          <p className="stage-scale">
            제동을 시작한 뒤 간 거리입니다. {same ? "두 차가" : `${better}의 차가`} 멈춘 자리를 100으로 둡니다.
            {same ? "" : ` ${worse}: ${label}.`}
          </p>
          <p className="stage-note">
            {note ?? "길이는 비율만 나타냅니다. 노란 차는 띠의 가운데에 세웠지만, 실제로는 띠 안 어디서든 멈출 수 있습니다."}
          </p>
        </>
      ) : (
        children ?? <p className="stage-note">{note}</p>
      )}
      {supported ? (
        <div className="stage-controls">
          {mode === "scene" ? (
            <>
              <button type="button" onClick={() => setRunId((n) => n + 1)}>다시 보기</button>
              <button type="button" onClick={() => setView((v) => (v === "side" ? "top" : "side"))}>
                {view === "side" ? "위에서 보기" : "옆에서 보기"}
              </button>
              {children ? <button type="button" onClick={() => setMode("figure")}>그림으로 보기</button> : null}
            </>
          ) : (
            <button type="button" onClick={() => { setMode("scene"); setRunId((n) => n + 1); }}>움직이는 장면으로 보기</button>
          )}
        </div>
      ) : null}
    </div>
  );
}
