"use client";

import { useEffect, useRef } from "react";

/**
 * 화면에 보이는 순간 0부터 세어 올리는 숫자. 서버가 그린 값이 그대로 남아 있다가
 * 이 컴포넌트가 붙은 뒤에만 글자를 바꾸므로, 서버와 브라우저의 글자가 어긋나지 않는다.
 * 움직임 줄이기 설정이면 값만 둔다.
 */
export function Count({ value, as = "b" }: { value: number; as?: "b" | "i" }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !(value > 0) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const step = (now: number) => {
          const k = Math.min(1, (now - t0) / 900);
          el.textContent = String(Math.round(value * (1 - Math.pow(1 - k, 3))));
          if (k < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      el.textContent = String(value);
    };
  }, [value]);

  return as === "i" ? <i ref={ref}>{value}</i> : <b ref={ref}>{value}</b>;
}
