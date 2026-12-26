import Link from "next/link";
import { SizeForm } from "@/components/SizeForm";
import { COMMON_SIZES } from "@/lib/site";

export default function Home() {
  return (
    <>
      <h1>AI가 추천한 타이어, 빗길에서 어디서 멈출까요</h1>
      <p className="lead">타이어 옆면의 숫자를 넣으면 공식 젖은 노면 등급으로 비교합니다.</p>
      <SizeForm />

      <h2>자주 찾는 규격</h2>
      <ul className="size-list">
        {COMMON_SIZES.map((label) => (
          <li key={label}>
            <Link href={`/size/${label.replace("/", "-")}`}>{label}</Link>
          </li>
        ))}
      </ul>
    </>
  );
}
