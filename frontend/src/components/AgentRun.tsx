"use client";

import { useEffect, useRef, useState } from "react";

export type RunStep = {
  /** 단계 이름: 읽기, 대조, 계산 … */
  name: string;
  /** 일하는 동안 보이는 말. 없으면 결과를 한 글자씩 받아 적는다. */
  work?: string;
  /** 끝난 뒤 남는 결과 한 줄. */
  done: string;
};
export type Run = { steps: RunStep[] };

const TYPE_MS = 24;
const WORK_MS = 1100;
const REST_MS = 450;
const HOLD_MS = 5200;

/**
 * 답을 찾아가는 과정을 한 단계씩 다시 보여 준다. 한 건이 끝나면 다음 건으로 넘어간다.
 * 내용은 모두 미리 계산해 둔 실제 값이고, 여기서는 순서대로 펼치기만 한다.
 * 화면에 보일 때만 움직이고, 움직임 줄이기 설정이면 끝난 모습만 둔다.
 */
export function AgentRun({ runs, title, head }: { runs: Run[]; title: string; head?: string }) {
  const [index, setIndex] = useState(0);
  // 지금 하는 단계. 단계 수와 같으면 다 끝난 것이다.
  const [step, setStep] = useState(Infinity);
  const [typed, setTyped] = useState(0);
  const [live, setLive] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const run = runs[index];
  const count = run?.steps.length ?? 0;
  const at = Math.min(step, count);

  useEffect(() => {
    const el = box.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => setLive(e.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // 화면에 들어오면 처음부터 다시 시작한다.
  useEffect(() => {
    if (!live) return;
    const t = setTimeout(() => {
      setStep(0);
      setTyped(0);
    }, 0);
    return () => clearTimeout(t);
  }, [live]);

  useEffect(() => {
    if (!live || !run) return;
    let t: ReturnType<typeof setTimeout>;
    const next = () => {
      setTyped(0);
      setStep(at + 1);
    };
    if (at >= count) {
      // 한 건뿐이면 끝난 모습으로 둔다.
      if (runs.length < 2) return;
      t = setTimeout(() => {
        setIndex((i) => (i + 1) % runs.length);
        setTyped(0);
        setStep(0);
      }, HOLD_MS);
    } else {
      const s = run.steps[at];
      if (s.work) t = setTimeout(next, WORK_MS);
      else if (typed < s.done.length) t = setTimeout(() => setTyped((n) => n + 2), TYPE_MS);
      else t = setTimeout(next, REST_MS);
    }
    return () => clearTimeout(t);
  }, [live, run, runs.length, at, count, typed]);

  if (!run) return null;
  const finished = at >= count;

  return (
    <div className="run" ref={box}>
      <p className="run-head">
        <span className={live && !finished ? "pulse" : finished ? "ok" : undefined} aria-hidden="true" />
        <b>{title}</b>
        <em>
          {head ? `${head} · ` : ""}
          {finished ? "완료" : `${at + 1}/${count} 단계`}
          {runs.length > 1 ? ` · ${index + 1}/${runs.length}건` : ""}
        </em>
      </p>
      <ol aria-live="off">
        {run.steps.map((s, i) => {
          const state = i < at ? "done" : i === at ? "on" : "wait";
          return (
            <li key={i} className={state}>
              <span className="run-no" aria-hidden="true">{state === "done" ? "✓" : String(i + 1).padStart(2, "0")}</span>
              <b>{s.name}</b>
              <span className="run-text">
                {state === "done" ? (
                  s.done
                ) : state === "on" ? (
                  s.work ? (
                    <>
                      {s.work}
                      <i className="dots" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      {s.done.slice(0, typed)}
                      <i className="caret" aria-hidden="true" />
                    </>
                  )
                ) : null}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
