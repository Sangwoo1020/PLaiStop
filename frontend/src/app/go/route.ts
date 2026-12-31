import { NextResponse, type NextRequest } from "next/server";
import { parseTireSize, sizeSlug } from "@/lib/tireSize";

/** 규격 입력을 받아 규격 주소로 보낸다. 읽을 수 없으면 다시 입력하는 화면으로. */
export function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q") ?? "";
  const size = parseTireSize(q);
  const target = size ? `/size/${sizeSlug(size)}` : `/size?q=${encodeURIComponent(q)}`;
  // 상대 주소로 보낸다. 프록시 뒤에서는 request.url이 컨테이너 안쪽 주소라, 그걸로 만든 주소로 보내면 열리지 않는다.
  return new NextResponse(null, { status: 303, headers: { Location: target } });
}
