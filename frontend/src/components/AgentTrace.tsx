"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export type TraceItem = {
  question: string;
  model: string;
  quote: string;
  source: string;
  tireName: string;
  tireSlug: string;
  /** 1~4등급별 등록 제품 수 */
  grades: [number, number, number, number];
  total: number;
};

const STEPS = [
  { key: "read", name: "읽기", text: "GenRank.com이 기록한 타이어 질문의 AI 답변을 가져옵니다." },
  { key: "find", name: "찾기", text: "답변에서 빗길을 말한 문장과 타이어 이름을 찾습니다." },
  { key: "match", name: "대조", text: "한국에너지공단 등록 자료에서 같은 타이어를 찾습니다." },
  { key: "result", name: "결과", text: "공식 젖은 노면 등급을 그 문장 옆에 둡니다." },
] as const;

/** 단계: 0 질문을 읽음, 1 문장을 받아 적는 중, 2 대조하는 중, 3 결과 */
type Phase = 0 | 1 | 2 | 3;

/**
 * 이 사이트가 하는 일을 한 건씩 다시 보여 준다: AI 답변을 읽고, 빗길을 말한 문장을 찾고,
 * 공식 자료와 맞춰, 등급을 옆에 둔다. 화면에 보일 때만 움직이고, 움직임 줄이기 설정이면 결과만 둔다.
 */
export function AgentTrace({ items, week }: { items: TraceItem[]; week: string }) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>(3);
  const [typed, setTyped] = useState(Infinity);
  const [live, setLive] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const item = items[index];

  useEffect(() => {
    const el = box.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => setLive(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // 화면에 들어오면 첫 건부터 다시 시작한다.
  useEffect(() => {
    if (!live) return;
    const t = setTimeout(() => {
      setPhase(0);
      setTyped(0);
    }, 0);
    return () => clearTimeout(t);
  }, [live]);

  useEffect(() => {
    if (!live || !item) return;
    let t: ReturnType<typeof setTimeout>;
    if (phase === 0) t = setTimeout(() => setPhase(1), 900);
    else if (phase === 1) {
      if (typed < item.quote.length) t = setTimeout(() => setTyped((n) => n + 2), 26);
      else t = setTimeout(() => setPhase(2), 500);
    } else if (phase === 2) t = setTimeout(() => setPhase(3), 1300);
    else
      t = setTimeout(() => {
        setIndex((i) => (i + 1) % items.length);
        setTyped(0);
        setPhase(0);
      }, 4200);
    return () => clearTimeout(t);
  }, [live, phase, typed, item, items.length]);

  if (!item) return null;
  const quote = item.quote.slice(0, typed);
  const top = Math.max(...item.grades);

  return (
    <div className="trace" ref={box}>
      <ol className="trace-steps">
        {STEPS.map((s, i) => (
          <li key={s.key} className={i === phase ? "on" : i < phase ? "done" : undefined}>
            <span className="dot" aria-hidden="true" />
            <strong>{s.name}</strong>
            <span>{s.text}</span>
          </li>
        ))}
      </ol>

      <div className="trace-log" aria-live="off">
        <p className="trace-head">
          <span className={live ? "pulse" : undefined} aria-hidden="true" />
          {week} 측정 · {index + 1}/{items.length}
        </p>
        <p className="trace-line">
          <b>질문</b>
          <span>“{item.question}”</span>
        </p>
        <p className={phase >= 1 ? "trace-line" : "trace-line wait"}>
          <b>답변</b>
          <span>
            <em>{item.model}</em>
            {phase >= 1 ? (
              <>
                “{quote}
                {phase === 1 ? <i className="caret" aria-hidden="true" /> : "”"}
              </>
            ) : null}
          </span>
        </p>
        <p className={phase >= 2 ? "trace-line" : "trace-line wait"}>
          <b>대조</b>
          <span>
            {phase === 2 ? (
              <>한국에너지공단 등록 자료에서 찾는 중<i className="dots" aria-hidden="true" /></>
            ) : phase === 3 ? (
              <>
                <Link href={`/tire/${item.tireSlug}`}>{item.tireName}</Link>, 등록 제품 {item.total}개
              </>
            ) : null}
          </span>
        </p>
        <div className={phase === 3 ? "trace-line result" : "trace-line result wait"}>
          <b>결과</b>
          <div className="trace-grades">
            {item.grades.map((n, g) => (
              <div key={g} className={phase === 3 && n === top ? "top" : undefined}>
                <span>{g + 1}등급</span>
                <i style={{ width: phase === 3 ? `${(n / item.total) * 100}%` : "0%" }} />
                <em>{phase === 3 ? n : ""}</em>
              </div>
            ))}
          </div>
        </div>
        <p className="trace-foot">
          <a href={item.source}>GenRank.com 원문</a> · AI가 한 말은 인용이고, 등급은 공식 등록값입니다.
        </p>
      </div>
    </div>
  );
}
