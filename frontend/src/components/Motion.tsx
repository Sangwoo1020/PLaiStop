"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** 스크롤해 내려가면 나타나는 것들. 처음부터 보이는 것은 건드리지 않는다. */
const REVEAL = [
  ".statement > *", ".tire-step > *", ".agent-copy > *", ".trace", ".page > h2", ".page > p", ".page > section > h2", ".tire-list > li", "ul.plain > li",
  "tbody > tr", "blockquote", "details", ".page > section", ".chips > li",
].join(",");

/**
 * 화면 전체의 움직임을 맡는다. 화면이 바뀔 때마다 아래쪽에 있는 요소를 숨겨 두었다가
 * 보이는 순간 차례로 올린다(숫자 세기는 Count가 한다). 움직임 줄이기 설정이면 아무것도 하지 않는다.
 */
export function Motion() {
  const pathname = usePathname();
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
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
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    const hidden: HTMLElement[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(REVEAL)) {
      if (el.closest(".hero")) continue;
      if (el.getBoundingClientRect().top < window.innerHeight * 0.92) continue;
      el.classList.add("pre");
      hidden.push(el);
      io.observe(el);
    }
    return () => {
      io.disconnect();
      for (const el of hidden) el.classList.remove("pre");
    };
  }, [pathname]);

  // 한가할 때 3D 장면 코드와 차 모델을 미리 받아 둔다. 비교 화면으로 넘어가면 바로 뜬다.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const id = window.setTimeout(() => {
      import("./StopScene").then((m) => m.loadCarModel()).catch(() => {});
    }, 2500);
    return () => window.clearTimeout(id);
  }, []);

  return <div className="scroll-line" aria-hidden="true" />;
}
