import { NextResponse, type NextRequest } from "next/server";
import { parseTireSize, sizeSlug } from "@/lib/tireSize";

/** 규격 입력을 받아 규격 주소로 보낸다. 읽을 수 없으면 다시 입력하는 화면으로. */
export function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q") ?? "";
  const size = parseTireSize(q);
  const target = size ? `/size/${sizeSlug(size)}` : `/size?q=${encodeURIComponent(q)}`;
  return NextResponse.redirect(new URL(target, request.url), 303);
}
