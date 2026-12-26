"use client";

import { useState } from "react";

export function CopyLink() {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn ghost"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(window.location.href);
          setDone(true);
        } catch {
          setDone(false);
        }
      }}
    >
      {done ? "링크를 복사했습니다" : "이 비교 링크 복사"}
    </button>
  );
}
