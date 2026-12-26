import Link from "next/link";
import { SizeForm } from "@/components/SizeForm";

export default function NotFound() {
  return (
    <>
      <h1>찾는 페이지가 없습니다</h1>
      <p className="lead">주소가 바뀌었거나, 이 규격에 그 타이어의 등급 자료가 없습니다. 규격을 다시 넣어 보세요.</p>
      <SizeForm />
      <p style={{ marginTop: 24 }}>
        <Link href="/">첫 화면으로</Link>
      </p>
    </>
  );
}
