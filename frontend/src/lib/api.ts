import { cacheLife } from "next/cache";

/** 백엔드(Spring Boot) 주소. 서버에서만 부른다. */
const BACKEND = process.env.BACKEND_URL ?? "http://localhost:8080";

export type Variant = {
  loadIndex: string | null;
  speedSymbol: string | null;
  wetGrade: number | null;
  rollingGrade: number | null;
};

export type TireAtSize = {
  slug: string;
  name: string;
  maker: string;
  season: "사계절" | "올웨더" | "여름";
  variants: Variant[];
  wetGrades: number[];
};

export type SizeResponse = { size: string; keaAsOf: string; tires: TireAtSize[] };
export type SizeCount = { size: string; models: number };

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BACKEND}${path}`, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`백엔드 응답 ${res.status}: ${path}`);
  return res.json() as Promise<T>;
}

/** 데이터는 주 1회 바뀌므로 하루 단위로 저장해 두고 쓴다. */
export async function getTiresAtSize(slug: string): Promise<SizeResponse> {
  "use cache";
  cacheLife("days");
  return get<SizeResponse>(`/api/sizes/${encodeURIComponent(slug)}`);
}

export async function getSizes(): Promise<SizeCount[]> {
  "use cache";
  cacheLife("days");
  return get<SizeCount[]>("/api/sizes");
}
