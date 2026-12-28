"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { canAnimate } from "./HeroStage";

const TireScene = dynamic(() => import("./TireScene"), { ssr: false });

const never = () => () => {};
const WIDE = "(min-width: 1000px)";
function watchWide(onChange: () => void) {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/**
 * 스크롤을 따라 구르는 3D 타이어를 배경에 붙여 두고, 그 위로 구역(children)들이 지나간다.
 * 3D를 켤 수 없으면 구역들만 보통 글처럼 쌓는다.
 */
export function TireStory({ label, children }: { label: string; children: ReactNode }) {
  const animate = useSyncExternalStore(never, canAnimate, () => false);
  const wide = useSyncExternalStore(watchWide, () => window.matchMedia(WIDE).matches, () => false);
  const track = useRef<HTMLElement>(null);
  const [active, setActive] = useState(false);

  // 화면에 보일 때만 그린다.
  useEffect(() => {
    const el = track.current;
    if (!el || !animate) return;
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { rootMargin: "20% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [animate]);

  return (
    <section ref={track} id="tire" className={animate ? "tire-story" : "tire-story flat"}>
      {animate ? (
        <div className="tire-canvas" aria-hidden="true">
          <TireScene track={track} label={label} active={active} wide={wide} />
        </div>
      ) : null}
      <div className="tire-steps">{children}</div>
    </section>
  );
}
