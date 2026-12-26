"use client";

import { useEffect, useRef, useState } from "react";

/**
 * 목록에서 두 개를 고르면 "비교하기"가 켜지는 고정 막대. 자바스크립트가 없어도 폼은 그대로
 * 제출되고, 개수 확인은 서버(/go/compare)가 한다. 여기서는 셋째를 고르지 못하게만 돕는다.
 */
export function PickTwo() {
  const ref = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(0);

  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const sync = () => {
      const boxes = [...form.querySelectorAll<HTMLInputElement>('input[name="t"]')];
      const picked = boxes.filter((b) => b.checked).length;
      boxes.forEach((b) => (b.disabled = picked >= 2 && !b.checked));
      setCount(picked);
    };
    sync();
    form.addEventListener("change", sync);
    return () => form.removeEventListener("change", sync);
  }, []);

  return (
    <div className="pick-bar" ref={ref}>
      <span aria-live="polite">{count === 2 ? "두 개를 골랐습니다" : `비교할 타이어 두 개를 고르세요 (${count}/2)`}</span>
      <button type="submit" aria-disabled={count !== 2}>
        비교하기
      </button>
    </div>
  );
}
