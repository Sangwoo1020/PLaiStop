"use client";

import { useEffect, useState } from "react";

/** 실제 건물 자료가 있는 지역. 자료는 public/city/{slug}.json (© OpenStreetMap 기여자, ODbL). */
export const CITY_SLUGS = new Set(["busan", "busan-haeundae", "asan"]);

/**
 * 미터 단위 좌표(동쪽 x, 북쪽 y). 각 줄 앞머리:
 * b 건물 = 높이, 쓰임새(0 모름, 1 주거, 2 상업, 3 학교·공공, 4 공장·창고) / r 도로 = 폭 /
 * w 물 = 폭(0이면 면) / g 녹지 = 종류(0 공원·풀밭, 1 숲, 2 모래, 3 운동장)
 */
export type City = { label: string; half: number; b: number[][]; r: number[][]; w: number[][]; g: number[][] };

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
