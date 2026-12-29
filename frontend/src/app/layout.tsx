import MobileDock from "@/components/MobileDock";
import type { Metadata } from "next";
import Link from "next/link";
import { Motion } from "@/components/Motion";
import { SITE } from "@/lib/site";
// 글꼴은 패키지에 든 파일을 쓴다. 빌드할 때 바깥 글꼴 서버에 가지 않는다.
import "@fontsource/gothic-a1/400.css";
import "@fontsource/gothic-a1/700.css";
import "@fontsource/gothic-a1/900.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name} | AI 추천 타이어의 젖은 노면 등급`, template: `%s | ${SITE.name}` },
  description: SITE.description,
  openGraph: { siteName: SITE.name, locale: "ko_KR", type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <Motion />
        <header className="site-head">
          <div className="wrap">
            <Link href="/" className="site-name" transitionTypes={["nav-back"]}>
              <span className="mark" aria-hidden="true" />
              {SITE.name}
            </Link>
            <nav>
              <Link href="/question">AI가 한 말</Link>
              <Link href="/shops">전문점</Link>
              <Link href="/method">근거와 한계</Link>
            </nav>
          </div>
        </header>
        <main className="wrap">{children}</main>
        <MobileDock />
        <footer className="site-foot">
          <div className="wrap">
            <p>
              출처: <a href="https://www.genrank.com">GenRank.com</a> (AI 추천 순위와 AI 답변)
            </p>
            <p>한국에너지공단 타이어 효율등급, {SITE.keaAsOf} 기준</p>
            <p>AI 추천 순위는 AI가 답변에서 언급한 기록이며, 품질이나 판매 순위가 아닙니다.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
