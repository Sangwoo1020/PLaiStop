"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** 스크롤해 내려가면 나타나는 것들. 처음부터 보이는 것은 건드리지 않는다. */
const REVEAL = [
  ".statement > *", ".tire-step > *", ".agent-copy > *", ".trace", ".page > h2", ".page > p", ".page > section > h2", ".tire-list > li", "ul.plain > li",
  "tbody > tr", "blockquote", "details", ".page > section", ".chips > li",
].join(",");

function countUp(el: HTMLElement) {
  const target = Number(el.textContent);
  if (!Number.isFinite(target) || target <= 0) return;
  const t0 = performance.now();
  const span = 900;
  const step = (now: number) => {
    const k = Math.min(1, (now - t0) / span);
    el.textContent = String(Math.round(target * (1 - Math.pow(1 - k, 3))));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/**
 * 화면 전체의 움직임을 맡는다. 화면이 바뀔 때마다 아래쪽에 있는 요소를 숨겨 두었다가
 * 보이는 순간 차례로 올리고, 숫자는 0부터 세어 올린다. 움직임 줄이기 설정이면 아무것도 하지 않는다.
 */
export function Motion() {
  const pathname = usePathname();
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const counted = new WeakSet<Element>();
    const count = (root: Element) => {
      const list = root.matches("[data-count]") ? [root] : [...root.querySelectorAll("[data-count]")];
      for (const c of list) {
        if (counted.has(c)) continue;
        counted.add(c);
        countUp(c as HTMLElement);
      }
    };
    const io = new IntersectionObserver(
      (entries) => {
        let order = 0;
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          io.unobserve(el);
          el.style.setProperty("--d", `${Math.min(order++, 8) * 55}ms`);
          el.classList.remove("pre");
          el.classList.add("shown");
          count(el);
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    const hidden: HTMLElement[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(REVEAL)) {
      if (el.closest(".hero")) continue;
      if (el.getBoundingClientRect().top < window.innerHeight * 0.92) {
        count(el);
        continue;
      }
      el.classList.add("pre");
      hidden.push(el);
      io.observe(el);
    }
    return () => {
      io.disconnect();
      for (const el of hidden) el.classList.remove("pre");
    };
  }, [pathname]);

  return <div className="scroll-line" aria-hidden="true" />;
}
