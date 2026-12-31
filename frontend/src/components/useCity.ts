"use client";

import { useEffect, useState } from "react";

/** 실제 건물 자료가 있는 지역. 자료는 public/city/{slug}.json (© OpenStreetMap 기여자, ODbL). */
export const CITY_SLUGS = new Set(["busan", "busan-haeundae", "asan"]);

/** 미터 단위 좌표(동쪽 x, 북쪽 y). 각 줄의 첫 값은 건물 높이, 도로·물길 폭(0이면 물 면). */
export type City = { label: string; half: number; b: number[][]; r: number[][]; w: number[][] };

const cache = new Map<string, Promise<City | null>>();
const load = (slug: string) => {
  let p = cache.get(slug);
  if (!p) {
    p = fetch(`/city/${slug}.json`).then((r) => (r.ok ? (r.json() as Promise<City>) : null)).catch(() => null);
    cache.set(slug, p);
  }
  return p;
};

/** 고른 지역의 건물 자료. 없거나 아직 받는 중이면 null. */
export function useCity(slug: string | null): City | null {
  const [got, setGot] = useState<{ slug: string; city: City } | null>(null);
  useEffect(() => {
    if (!slug || !CITY_SLUGS.has(slug)) return;
    let live = true;
    load(slug).then((city) => { if (live && city) setGot({ slug, city }); });
    return () => { live = false; };
  }, [slug]);
  return got && got.slug === slug ? got.city : null;
}
