"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "규격 비교", on: (p: string) => p === "/" || p.startsWith("/size") || p.startsWith("/compare") || p.startsWith("/tire") },
  { href: "/question", label: "AI가 한 말", on: (p: string) => p.startsWith("/question") },
  { href: "/shops", label: "전문점", on: (p: string) => p.startsWith("/shops") },
  { href: "/method", label: "근거와 한계", on: (p: string) => p.startsWith("/method") },
];

/** 휴대폰에서 엄지가 닿는 아래쪽에 두는 이동 막대. 넓은 화면에서는 머리글의 메뉴가 대신한다. */
export default function MobileDock() {
  const path = usePathname();
  return (
    <nav className="dock" aria-label="주요 화면">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} aria-current={t.on(path) ? "page" : undefined}>
          <span aria-hidden="true" />
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
