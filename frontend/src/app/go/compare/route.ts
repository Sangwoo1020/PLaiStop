import { NextResponse, type NextRequest } from "next/server";
import { parseTireSize, sizeSlug } from "@/lib/tireSize";

/** 규격 화면에서 고른 두 타이어를 비교 주소로 보낸다. 두 개가 아니면 규격 화면으로 되돌린다. */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const size = parseTireSize(params.get("size") ?? "");
  if (!size) return NextResponse.redirect(new URL("/", request.url), 303);
  const picked = [...new Set(params.getAll("t"))].filter((s) => /^[a-z0-9-]+$/.test(s));
  const base = `/size/${sizeSlug(size)}`;
  const target = picked.length === 2 ? `/compare/${sizeSlug(size)}/${picked[0]}-vs-${picked[1]}` : `${base}?pick=2#list`;
  return NextResponse.redirect(new URL(target, request.url), 303);
}
