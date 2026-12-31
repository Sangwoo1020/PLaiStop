"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { genrank } from "@/lib/format";
import { canAnimate } from "./HeroStage";
import type { MapRegion } from "./ShopsMapScene";
import { useCity } from "./useCity";

const Scene = dynamic(() => import("./ShopsMapScene"), { ssr: false });
const never = () => () => {};

/** 지역 고르기: 왼쪽 목록과 오른쪽 3D 모형 지도. 둘은 같은 지역을 함께 가리킨다. */
export type PickShops = { question: string; answers: number; shops: { name: string; slug: string; mentions: number }[] };

export default function ShopsMap({
  regions, byRegion, national,
}: {
  regions: MapRegion[]; byRegion: Record<string, PickShops>; national: { name: string; slug: string; rank: number }[];
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const three = useSyncExternalStore<boolean | null>(never, canAnimate, () => null) === true;
  const lite = useSyncExternalStore(never, () => window.innerWidth < 720, () => false);
  const [hover, setHover] = useState<string | null>(null);
  const [active, setActive] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { rootMargin: "10% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const withAnswers = regions.filter((r) => r.hasAnswers);
  const rest = regions.filter((r) => !r.hasAnswers);
  const sel = regions.find((r) => r.slug === picked);
  const city = useCity(picked);
  const own = sel ? byRegion[sel.slug] : undefined;
  const point = (slug: string) => ({ onPointerEnter: () => setHover(slug), onFocus: () => setHover(slug) });
  return (
    <div className={three ? "shops-pick three" : "shops-pick"} ref={box}>
      <div className="shops-side">
        <h1>어디서 교체할까</h1>
        <p className="lead">지역을 고르면 “그 지역 타이어 교체 잘하는 곳”을 물었을 때 AI가 답한 전문점을 보여 줍니다.</p>
        {sel ? (
          <section className="shops-picked" aria-live="polite">
            <p className="shops-side-kicker">고른 지역</p>
            <h2 className="shops-side-title">{sel.name}</h2>
            {own ? (
              <>
                <p className="shops-side-text">“{own.question}”에 AI 서비스 {own.answers}곳이 답한 전문점입니다.</p>
                <ol className="shops-rows small">
                  {own.shops.map((s, i) => (
                    <li key={s.slug}>
                      <a href={genrank.entity(s.slug)}><i>{i + 1}</i><b>{s.name}</b><span>AI {s.mentions}곳이 언급</span></a>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <>
                <p className="shops-side-text">이 지역은 이번 주에 기록된 답변이 없어, 전국에서 AI가 많이 말한 전문점을 보여 줍니다.</p>
                <ol className="shops-rows small">
                  {national.map((s, i) => (
                    <li key={s.slug}>
                      <a href={genrank.entity(s.slug)}><i>{i + 1}</i><b>{s.name}</b><span>전국 기록</span></a>
                    </li>
                  ))}
                </ol>
              </>
            )}
            <p className="shops-picked-go">
              <Link className="arrow" href={`/shops/${sel.slug}`}>{sel.name} 전체 보기</Link>
              <button type="button" onClick={() => setPicked(null)}>전체 지도로</button>
            </p>
          </section>
        ) : null}
        <p className="shops-side-kicker">이번 주 · 지역 {regions.length}곳</p>
        <h2 className="shops-side-title">AI 답변이 기록된 지역</h2>
        <p className="shops-side-text">
          “그 지역 타이어 교체 잘하는 곳”을 물은 AI 답변이 이번 주에 기록된 곳은 {withAnswers.length}곳입니다. 나머지 지역은 전국 기록을 함께 보여 줍니다.
        </p>
        <ol className="shops-rows">
          {withAnswers.map((r, i) => (
            <li key={r.slug} className={hover === r.slug ? "on" : undefined}>
              <Link href={`/shops/${r.slug}`} {...point(r.slug)}>
                <i>{i + 1}</i>
                <b>{r.name}</b>
                <span>AI 답변 기록 있음</span>
              </Link>
            </li>
          ))}
        </ol>
        <h3 className="shops-side-sub">그 밖의 지역 {rest.length}곳</h3>
        <ul className="chips">
          {rest.map((r) => (
            <li key={r.slug} className={hover === r.slug ? "on" : undefined}>
              <Link href={`/shops/${r.slug}`} {...point(r.slug)}>{r.name}</Link>
            </li>
          ))}
        </ul>
      </div>
      {three ? (
        <div
          className="shops-map"
          aria-hidden="true"
          style={{ cursor: hover ? "pointer" : "default" }}
          // 가리키고 있는 지역을 고른다. 손가락으로는 닿는 순간 가리킨 것이 되므로 한 번 눌러 고른다.
          onClick={() => { if (hover) setPicked(hover); }}
        >
          <Scene regions={regions} hover={hover} picked={picked} active={active} lite={lite} city={city} onHover={setHover} />
          <p className="shops-map-tag">{sel ? `${sel.name} · 옆에 전문점이 나옵니다` : "지역을 누르면 다가갑니다"}</p>
          {city ? (
            <p className="shops-map-key">{city.label}의 실제 건물과 도로 · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 기여자</p>
          ) : (
            <p className="shops-map-key">
              <i className="has" /> AI 답변 기록 지역
              <i className="sido" /> 광역시·도
              <i /> 그 밖
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
