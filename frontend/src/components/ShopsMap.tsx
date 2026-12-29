"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { canAnimate } from "./HeroStage";
import type { MapRegion } from "./ShopsMapScene";

const Scene = dynamic(() => import("./ShopsMapScene"), { ssr: false });
const never = () => () => {};

/** 지역 고르기: 3D 지도(켤 수 있을 때)와 이름 목록. 지도와 목록은 같은 지역을 함께 가리킨다. */
export default function ShopsMap({ regions }: { regions: MapRegion[] }) {
  const three = useSyncExternalStore<boolean | null>(never, canAnimate, () => null) === true;
  const [hover, setHover] = useState<string | null>(null);
  const [active, setActive] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { rootMargin: "10% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const withAnswers = regions.filter((r) => r.hasAnswers);
  const cur = regions.find((r) => r.slug === hover);
  return (
    <div className={three ? "shops-pick three" : "shops-pick"} ref={box}>
      {three ? (
        <div
          className="shops-map"
          aria-hidden="true"
          style={{ cursor: hover ? "pointer" : "default" }}
          // 가리키고 있는 지역을 연다. 손가락으로는 닿는 순간 가리킨 것이 되므로 한 번 눌러 열린다.
          onClick={() => { if (hover) router.push(`/shops/${hover}`); }}
        >
          <Scene regions={regions} hover={hover} active={active} onHover={setHover} />
          <p className="shops-map-tag">
            {cur ? (
              <>
                <b>{cur.name}</b>
                <span>{cur.hasAnswers ? "이번 주 AI 답변 기록 있음" : "전국 기록으로 보여 줍니다"}</span>
              </>
            ) : (
              <span>빛기둥 하나가 지역 하나입니다. 눌러서 그 지역을 엽니다.</span>
            )}
          </p>
          <p className="shops-map-key">
            <i className="has" /> 이번 주 AI 답변이 기록된 지역 {withAnswers.length}곳
            <i /> 그 밖의 지역 {regions.length - withAnswers.length}곳
          </p>
        </div>
      ) : null}
      <ul className="chips">
        {regions.map((r) => (
          <li key={r.slug} className={`${r.hasAnswers ? "has" : ""}${hover === r.slug ? " on" : ""}`}>
            <Link href={`/shops/${r.slug}`} onPointerEnter={() => setHover(r.slug)} onFocus={() => setHover(r.slug)}>{r.name}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
