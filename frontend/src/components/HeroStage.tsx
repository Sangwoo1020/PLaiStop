"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { preload } from "react-dom";
import { CAR_MODEL_URL, DRACO_FILES } from "@/lib/assets";
import type { DriveResult } from "./StopScene";
import { AgentRun, type Run } from "./AgentRun";

const StopScene = dynamic(() => import("./StopScene"), { ssr: false });

const never = () => () => {};

let animateCache: boolean | null = null;

/** 3D를 그릴 수 있고, 움직임 줄이기 설정이 아닐 때만 장면을 켠다. 확인은 한 번만 한다(확인할 때마다 그래픽 자원을 하나씩 쓰기 때문). */
export function canAnimate() {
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

const BEST_KEY = "brake-best";

const WIDE = "(min-width: 1100px)";
function watchWide(onChange: () => void) {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/** 직접 밟은 결과를 문장으로. 거리는 비율만 맞춘 연출이므로 정지선과의 앞뒤만 말한다. */
function resultText(r: DriveResult, same: boolean) {
  const when = r.auto
    ? "브레이크를 밟지 않아 횡단보도를 지난 뒤 자동으로 제동했습니다."
    : r.reaction < 0
      ? "노란불이 켜지기 전에 밟았습니다."
      : `노란불이 켜지고 ${r.reaction.toFixed(2)}초 뒤에 밟았습니다.`;
  let where: string;
  if (same) where = r.betterOver ? "두 차 모두 정지선을 넘어 같은 자리에 섰습니다." : "두 차 모두 정지선 앞 같은 자리에 섰습니다.";
  else if (r.betterOver) where = "두 차 모두 정지선을 넘었고, 노란 차가 더 멀리 갔습니다.";
  else if (r.band === "before") where = "두 차 모두 정지선 앞에 섰습니다. 노란 차가 정지선에 더 가깝습니다.";
  else if (r.band === "over") where = "흰 차는 정지선 앞에 섰고, 노란 차는 정지선을 넘었습니다.";
  else where = "흰 차는 정지선 앞에 섰습니다. 노란 차가 멈출 수 있는 구간은 정지선에 걸쳐 있습니다.";
  return { when, where };
}

/**
 * 화면을 가득 채우는 제동 장면 위에 글(children)과 수치판을 얹는다.
 * 장면을 켤 수 없으면 서버가 그린 정지 그림(fallback)을 같은 자리에 둔다.
 */
export function HeroStage({
  min, max, better, worse, note, loop = false, compact = false, runs, runHead, fallback, children,
}: {
  /** 수치판 위에 펼쳐 보이는, 답을 찾아간 과정. */
  runs?: Run[];
  runHead?: string;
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
  // 서버에서는 아직 모른다(null). 그동안은 흐린 밤거리 그림만 깔아 둔다.
  const animate = useSyncExternalStore<boolean | null>(never, canAnimate, () => null);
  const wide = useSyncExternalStore(watchWide, () => window.matchMedia(WIDE).matches, () => false);
  const [still, setStill] = useState(false);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<"side" | "top">("side");
  const [runId, setRunId] = useState(0);
  const [drive, setDrive] = useState(false);
  const [brakeTick, setBrakeTick] = useState(0);
  const [pressed, setPressed] = useState(false);
  const [result, setResult] = useState<DriveResult | null>(null);
  const [best, setBest] = useState<{ value: number; fresh: boolean } | null>(null);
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
  const playing = animate === true && !still;

  // 장면이 뜨기 전에 차 모델과 해독기를 먼저 받기 시작한다.
  if (animate !== false) {
    preload(CAR_MODEL_URL, { as: "fetch", crossOrigin: "anonymous" });
    for (const f of DRACO_FILES) preload(f, { as: "fetch", crossOrigin: "anonymous" });
  }
  const driving = playing && drive;

  const restart = useCallback(() => {
    setPressed(false);
    setResult(null);
    setRunId((n) => n + 1);
  }, []);
  const brake = useCallback(() => {
    setPressed(true);
    setBrakeTick((n) => n + 1);
  }, []);

  // 직접 밟기에서는 스페이스바도 브레이크다. 글을 입력하는 중에는 건드리지 않는다.
  useEffect(() => {
    if (!driving || pressed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "BUTTON" || el.isContentEditable)) return;
      e.preventDefault();
      brake();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [driving, pressed, brake]);

  // 제때 밟은 기록만 이 브라우저에 남겨 다음 번과 견준다.
  const onResult = useCallback((r: DriveResult) => {
    setResult(r);
    if (r.auto || r.reaction < 0) return;
    try {
      const prev = Number(window.localStorage.getItem(BEST_KEY)) || Infinity;
      const value = Math.min(prev, r.reaction);
      window.localStorage.setItem(BEST_KEY, String(value));
      setBest({ value, fresh: r.reaction < prev && prev !== Infinity });
    } catch {
      // 저장할 수 없는 브라우저에서는 기록 없이 둔다.
    }
  }, []);

  const onReady = useCallback(() => {
    setReady(true);
    restart();
  }, [restart]);

  const told = result ? resultText(result, same) : null;

  return (
    <section className={compact ? "hero compact" : "hero"}>
      <div className="hero-canvas">
        <div className={playing ? "hero-poster" : "hero-poster dim"} aria-hidden="true" />
        {playing ? (
          <div className={ready ? "hero-scene on" : "hero-scene"} role="img" aria-label={`비 오는 도로에서 두 차가 같은 선에서 제동하는 장면. ${worse}의 차: ${label}.`}>
            <StopScene
              min={min}
              max={max}
              view={view}
              runId={runId}
              hudA={hudA}
              hudB={hudB}
              finalB={same ? undefined : range}
              loop={loop && !drive}
              drive={drive}
              brakeTick={brakeTick}
              onResult={onResult}
              onAutoBrake={() => setPressed(true)}
              onReady={onReady}
              shift={wide ? 0.17 : 0}
              lift={wide ? 0.17 : 0.12}
            />
          </div>
        ) : (
          <div className={animate === null ? "hero-fallback wait" : "hero-fallback"}>{fallback}</div>
        )}
      </div>
      <div className="hero-scrim" />
      {driving && !pressed ? (
        <button type="button" className="brake" onPointerDown={brake} onClick={(e) => { if (e.detail === 0) brake(); }}>
          브레이크
          <span>노란불이 켜지면 밟으세요 · 스페이스바</span>
        </button>
      ) : null}
      {playing && ready && !drive ? (
        <button type="button" className="drive-cta" onClick={() => { setDrive(true); restart(); }}>
          <b>직접 밟아 보기</b>
          <span>노란불이 켜지면 브레이크. 반응 시간을 잽니다</span>
        </button>
      ) : null}
      {driving && result && told ? (
        <div className="drive-result">
          <p className="dr-label">{result.auto ? "밟지 않았습니다" : result.reaction < 0 ? "노란불보다 먼저 밟았습니다" : "노란불 뒤 반응 시간"}</p>
          {!result.auto && result.reaction >= 0 ? (
            <p className="dr-num">{result.reaction.toFixed(2)}<span>초</span></p>
          ) : null}
          <p className="dr-where">{told.where}</p>
          {best && !result.auto && result.reaction >= 0 ? (
            <p className="dr-best">{best.fresh ? "새 기록입니다. " : ""}내 최고 {best.value.toFixed(2)}초</p>
          ) : null}
          <button type="button" onClick={restart}>다시 밟기</button>
        </div>
      ) : null}
      <div className="hero-inner">
        <div className="hero-copy">{children}</div>
        <aside className="hero-panel" aria-label="제동 뒤 간 거리">
          {runs && runs.length > 0 ? <AgentRun runs={runs} title="대조 과정" head={runHead} /> : null}
          <p className={runs && runs.length > 0 ? "panel-title after-run" : "panel-title"}>
            제동 뒤 간 거리 <span>100 = {same ? "두 차가" : "흰 차가"} 멈춘 자리</span>
          </p>
          <ul className={runs && runs.length > 0 ? "tight" : undefined}>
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
            길이는 비율만 나타내고, 정지선과 신호는 연출입니다.{note ? ` ${note}` : ""}
          </p>
          {driving ? (
            <p className="panel-result" role="status">
              {told ? (
                <>
                  <strong>{told.where}</strong> {told.when}
                </>
              ) : pressed ? (
                "제동 중입니다."
              ) : (
                "신호를 보고 직접 밟아 보세요. 같은 순간에 밟아도 두 차가 서는 자리가 다릅니다."
              )}
            </p>
          ) : null}
          {animate ? (
            <div className="panel-controls">
              {still ? (
                <button type="button" onClick={() => { setStill(false); restart(); }}>장면 재생</button>
              ) : drive ? (
                <>
                  <button type="button" className="primary" onClick={restart}>다시 밟기</button>
                  <button type="button" onClick={() => { setDrive(false); restart(); }}>자동 재생</button>
                  <button type="button" onClick={() => setView((v) => (v === "side" ? "top" : "side"))}>
                    {view === "side" ? "위에서 보기" : "옆에서 보기"}
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="primary big" onClick={() => { setDrive(true); restart(); }}>
                    직접 밟아 보기
                    <span>노란불이 켜지면 브레이크. 반응 시간을 잽니다</span>
                  </button>
                  <button type="button" onClick={restart}>다시 보기</button>
                  <button type="button" onClick={() => setView((v) => (v === "side" ? "top" : "side"))}>
                    {view === "side" ? "위에서 보기" : "옆에서 보기"}
                  </button>
                  <button type="button" onClick={() => { setStill(true); setReady(false); }}>멈춤</button>
                </>
              )}
            </div>
          ) : null}
        </aside>
      </div>
    </section>
  );
}
