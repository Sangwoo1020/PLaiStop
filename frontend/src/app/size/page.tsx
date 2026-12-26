import type { Metadata } from "next";
import { SizeForm } from "@/components/SizeForm";

export const metadata: Metadata = { title: "규격 입력", robots: { index: false } };

// 입력값에 따라 달라지는 화면이라 요청 때 만든다.
export const instant = false;

export default async function SizeEntry({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = (await searchParams).q ?? "";

  return (
    <>
      <h1>규격을 다시 확인해 주세요</h1>
      <p className="lead">폭 세 자리, 편평비 두 자리, 림 지름 두 자리가 필요합니다.</p>
      <SizeForm
        defaultValue={q}
        error={q ? `"${q}"은(는) 타이어 규격으로 읽을 수 없습니다. 예: 225/55R17` : undefined}
      />
    </>
  );
}
