"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import { canAnimate } from "./HeroStage";
import type { MapRegion } from "./ShopsMapScene";
import { useCity } from "./useCity";

const Scene = dynamic(() => import("./ShopsMapScene"), { ssr: false });
const never = () => () => {};
const nothing = () => {};

/** 지역 화면 옆에 두는 지도. 그 지역으로 다가간 모습을 보여 주기만 하고, 고르는 기능은 없다. */
export default function RegionMap({ regions, slug, name }: { regions: MapRegion[]; slug: string; name: string }) {
  const three = useSyncExternalStore<boolean | null>(never, canAnimate, () => null) === true;
  const lite = useSyncExternalStore(never, () => window.innerWidth < 720, () => false);
  const city = useCity(slug);
  if (!three) return null;
  return (
    <div className="shops-map region-map" aria-hidden="true">
      <Scene regions={regions} hover={null} picked={slug} active lite={lite} city={city} onHover={nothing} />
      <p className="shops-map-tag">{name}</p>
      {city ? <p className="shops-map-key">{city.label}의 실제 건물과 도로 · © OpenStreetMap 기여자</p> : null}
    </div>
  );
}
