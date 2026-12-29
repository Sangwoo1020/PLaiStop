import { NextResponse, type NextRequest } from "next/server";
import { parseTireSize } from "@/lib/tireSize";

/**
 * 없는 타이어·질문·지역·규격 주소에 404를 돌려준다.
 * 화면은 틀부터 먼저 보내기 때문에(200), 화면 안에서 "없음"을 알았을 때는 상태 코드를 바꿀 수 없다.
 * 그래서 화면을 그리기 전에 여기서 이름 목록과 맞춰 본다. 목록을 받지 못하면 그대로 통과시킨다.
 */
const BACKEND = process.env.BACKEND_URL ?? "http://localhost:8080";
const TTL = 10 * 60 * 1000;

type Known = { tires: Set<string>; questions: Set<string>; regions: Set<string>; at: number };
let known: Known | null = null;
let loading: Promise<Known | null> | null = null;

async function list(path: string): Promise<{ slug: string }[]> {
  const res = await fetch(`${BACKEND}${path}`, { signal: AbortSignal.timeout(4000) });
  if (!res.ok) throw new Error(String(res.status));
  const body = (await res.json()) as { slug: string }[] | { questions: { slug: string }[] };
  return Array.isArray(body) ? body : body.questions;
}

async function load(): Promise<Known | null> {
  if (known && Date.now() - known.at < TTL) return known;
  loading ??= Promise.all([list("/api/tires"), list("/api/questions"), list("/api/regions")])
    .then(([tires, questions, regions]) => {
      const slugs = (items: { slug: string }[]) => new Set(items.map((i) => i.slug));
      known = { tires: slugs(tires), questions: slugs(questions), regions: slugs(regions), at: Date.now() };
      return known;
    })
    .catch(() => known)
    .finally(() => {
      loading = null;
    });
  return loading;
}

export async function proxy(request: NextRequest) {
  const [kind, first, second] = request.nextUrl.pathname.split("/").filter(Boolean).map((s) => decodeURIComponent(s));
  if (!first) return NextResponse.next();

  let missing = false;
  if (kind === "size" || kind === "compare") missing = parseTireSize(first) === null;
  if (!missing && kind !== "size") {
    const k = await load();
    if (k) {
      if (kind === "tire") missing = !k.tires.has(first);
      else if (kind === "question") missing = !k.questions.has(first);
      else if (kind === "shops") missing = !k.regions.has(first);
      else if (kind === "compare") {
        const pair = (second ?? "").split("-vs-");
        missing = pair.length !== 2 || !pair.every((slug) => k.tires.has(slug));
      }
    }
  }
  return missing ? NextResponse.rewrite(new URL("/404", request.url), { status: 404 }) : NextResponse.next();
}

export const config = { matcher: ["/size/:path+", "/tire/:path+", "/compare/:path+", "/question/:path+", "/shops/:path+"] };
