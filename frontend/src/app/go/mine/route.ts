import { NextResponse, type NextRequest } from "next/server";
import { getTiresAtSize } from "@/lib/api";
import { parseTireSize, sizeSlug } from "@/lib/tireSize";

/**
 * "내 타이어" 하나만 고르면, 같은 규격에서 AI가 가장 많이 말한 다른 타이어와 바로 비교하는 주소로 보낸다.
 * 쓰임이 같은 것끼리 비교하도록 같은 계절용을 먼저 찾는다.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const size = parseTireSize(params.get("size") ?? "");
  const mine = params.get("t") ?? "";
  if (!size) return NextResponse.redirect(new URL("/", request.url), 303);
  const base = `/size/${sizeSlug(size)}`;
  if (!/^[a-z0-9-]+$/.test(mine)) return NextResponse.redirect(new URL(base, request.url), 303);

  const data = await getTiresAtSize(sizeSlug(size)).catch(() => null);
  const me = data?.tires.find((t) => t.slug === mine);
  const others = (data?.tires ?? []).filter((t) => t.slug !== mine && t.rank !== null);
  const byRank = (list: typeof others) => [...list].sort((a, b) => a.rank! - b.rank!)[0];
  const rival = me ? (byRank(others.filter((t) => t.season === me.season)) ?? byRank(others)) : undefined;
  const target = me && rival ? `/compare/${sizeSlug(size)}/${mine}-vs-${rival.slug}` : `${base}#list`;
  return NextResponse.redirect(new URL(target, request.url), 303);
}
