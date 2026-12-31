"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import CityModel from "./CityModel";
import type { City } from "./useCity";
import { HALLA, LAND, REGION_AT, RIDGES, RIVERS, ROADS } from "@/lib/korea";

export type MapRegion = { slug: string; name: string; level: string; hasAnswers: boolean };

const K = 2.1;
const px = (lon: number) => (lon - 127.75) * 0.81 * K;
const pz = (lat: number) => -(lat - 36.0) * K;
const TOP = 0.16;
/** 이름표가 서로 가리지 않게 가까운 지역끼리 높이를 다르게 둔다. */
const SIGN_H: Record<string, number> = { busan: 2.5, "busan-haeundae": 1.55, ulsan: 0.7, asan: 1.35, incheon: 2.0, sejong: 1.25, daejeon: 0.6, daegu: 0.95, gwangju: 0.8, jeju: 0.7 };

/** 같은 씨앗이면 같은 수열을 내는 난수. 그릴 때마다 모형이 달라지지 않게 한다. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function inside(lon: number, lat: number, ring: [number, number][]) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
const onLand = (lon: number, lat: number) => LAND.some((ring) => inside(lon, lat, ring));

function plate(text: string, bg: string, fg = "#ffffff") {
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  const font = '700 44px "Gothic A1", "Apple SD Gothic Neo", sans-serif';
  g.font = font;
  const w = Math.ceil(g.measureText(text).width) + 44;
  c.width = w;
  c.height = 76;
  g.font = font;
  g.fillStyle = bg;
  g.fillRect(0, 0, w, 76);
  g.fillStyle = fg;
  g.textBaseline = "middle";
  g.fillText(text, 22, 41);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { tex, ratio: w / 76 };
}

/** 기둥 위에 세운 이름표. */
function Sign({ x, z, height, text, bg, size = 0.3 }: { x: number; z: number; height: number; text: string; bg: string; size?: number }) {
  const p = useMemo(() => plate(text, bg), [text, bg]);
  useEffect(() => () => p.tex.dispose(), [p]);
  return (
    <group position={[x, TOP, z]}>
      <mesh position={[0, height / 2, 0]}>
        <cylinderGeometry args={[0.022, 0.022, height, 6]} />
        <meshBasicMaterial color={bg} />
      </mesh>
      <sprite position={[0, height + size / 2, 0]} scale={[size * p.ratio, size, 1]} renderOrder={5}>
        <spriteMaterial map={p.tex} depthTest={false} />
      </sprite>
    </group>
  );
}

function Spot({ r, on, onHover }: { r: MapRegion; on: boolean; onHover: (slug: string | null) => void }) {
  const at = REGION_AT[r.slug];
  const ring = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ring.current) return;
    const k = on ? 1.25 + Math.sin(state.clock.elapsedTime * 5) * 0.12 : 1;
    ring.current.scale.setScalar(k);
  });
  const over = (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); onHover(r.slug); };
  const color = on ? "#14233f" : r.hasAnswers ? "#e2483d" : "#2f6fb5";
  return (
    <group position={[px(at[0]), TOP + 0.012, pz(at[1])]}>
      {r.hasAnswers ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.52, 40]} />
          <meshBasicMaterial color="#e2483d" transparent opacity={0.34} depthWrite={false} />
        </mesh>
      ) : null}
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
        <ringGeometry args={[0.07, 0.115, 24]} />
        <meshBasicMaterial color={color} />
      </mesh>
      {/* 닿는 범위는 표시보다 넉넉하게 */}
      <mesh position={[0, 0.3, 0]} onPointerOver={over} onPointerMove={over} onPointerDown={over}>
        <cylinderGeometry args={[0.17, 0.17, 0.7, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** 지역마다 모여 선 건물과, 땅 위에 흩어진 나무. */
function Model({ regions }: { regions: MapRegion[] }) {
  const blocks = useRef<THREE.InstancedMesh>(null);
  const trees = useRef<THREE.InstancedMesh>(null);
  const data = useMemo(() => {
    const rand = rng(827);
    const b: { x: number; z: number; w: number; d: number; h: number; c: THREE.Color }[] = [];
    for (const r of regions) {
      const at = REGION_AT[r.slug];
      const big = r.level === "sido";
      const n = big ? 34 : 15;
      for (let i = 0; i < n; i++) {
        const ang = rand() * Math.PI * 2;
        const rad = Math.sqrt(rand()) * (big ? 0.2 : 0.13);
        const lon = at[0] + Math.cos(ang) * rad;
        const lat = at[1] + Math.sin(ang) * rad * 0.81;
        if (!onLand(lon, lat)) continue;
        const tall = rand() < 0.3;
        const shade = 0.7 + rand() * 0.2;
        b.push({
          x: px(lon), z: pz(lat), w: 0.045 + rand() * 0.05, d: 0.045 + rand() * 0.05,
          h: (tall ? 0.16 + rand() * 0.2 : 0.04 + rand() * 0.07) * (big ? 1.25 : 1),
          c: r.hasAnswers ? new THREE.Color(0.95 * shade, 0.62 * shade, 0.56 * shade) : new THREE.Color(shade * 0.95, shade * 0.97, shade * 1.03),
        });
      }
    }
    const t: { x: number; z: number; s: number; c: THREE.Color }[] = [];
    while (t.length < 900) {
      const lon = 126 + rand() * 3.7;
      const lat = 33.1 + rand() * 5.6;
      if (!onLand(lon, lat)) continue;
      // 동쪽 산줄기 쪽에 숲이 더 짙다.
      if (rand() > 0.35 + (lon - 126) * 0.2) continue;
      t.push({ x: px(lon), z: pz(lat), s: 0.035 + rand() * 0.035, c: new THREE.Color().setHSL(0.3 + rand() * 0.05, 0.38, 0.4 + rand() * 0.14) });
    }
    const h: { x: number; z: number; r: number; h: number; c: THREE.Color }[] = [];
    const near = (lon: number, lat: number) => regions.some((r) => Math.hypot(REGION_AT[r.slug][0] - lon, REGION_AT[r.slug][1] - lat) < 0.13);
    for (const ridge of RIDGES) {
      for (let i = 0; i < ridge.length - 1; i++) {
        for (let k = 0; k < 16; k++) {
          const u = rand();
          const lon = ridge[i][0] + (ridge[i + 1][0] - ridge[i][0]) * u + (rand() - 0.5) * 0.34;
          const lat = ridge[i][1] + (ridge[i + 1][1] - ridge[i][1]) * u + (rand() - 0.5) * 0.3;
          if (!onLand(lon, lat) || near(lon, lat)) continue;
          const big = rand();
          h.push({ x: px(lon), z: pz(lat), r: 0.1 + big * 0.13, h: 0.1 + big * 0.3, c: new THREE.Color().setHSL(0.27 + rand() * 0.04, 0.2, 0.52 + big * 0.14) });
        }
      }
    }
    h.push({ x: px(HALLA[0]), z: pz(HALLA[1]), r: 0.3, h: 0.36, c: new THREE.Color().setHSL(0.28, 0.2, 0.62) });
    return { b, t, h };
  }, [regions]);
  const hills = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const bm = blocks.current;
    if (bm) {
      data.b.forEach((o, i) => {
        m.compose(new THREE.Vector3(o.x, TOP + o.h / 2, o.z), q, new THREE.Vector3(o.w, o.h, o.d));
        bm.setMatrixAt(i, m);
        bm.setColorAt(i, o.c);
      });
      bm.instanceMatrix.needsUpdate = true;
      if (bm.instanceColor) bm.instanceColor.needsUpdate = true;
    }
    const hm = hills.current;
    if (hm) {
      data.h.forEach((o, i) => {
        m.compose(new THREE.Vector3(o.x, TOP + o.h / 2 - 0.005, o.z), q, new THREE.Vector3(o.r, o.h, o.r));
        hm.setMatrixAt(i, m);
        hm.setColorAt(i, o.c);
      });
      hm.instanceMatrix.needsUpdate = true;
      if (hm.instanceColor) hm.instanceColor.needsUpdate = true;
    }
    const tm = trees.current;
    if (tm) {
      data.t.forEach((o, i) => {
        m.compose(new THREE.Vector3(o.x, TOP + o.s * 0.6, o.z), q, new THREE.Vector3(o.s, o.s * 1.2, o.s));
        tm.setMatrixAt(i, m);
        tm.setColorAt(i, o.c);
      });
      tm.instanceMatrix.needsUpdate = true;
      if (tm.instanceColor) tm.instanceColor.needsUpdate = true;
    }
  }, [data]);
  return (
    <>
      <instancedMesh ref={hills} args={[undefined, undefined, data.h.length]} key={`h${data.h.length}`} castShadow receiveShadow>
        <coneGeometry args={[1, 1, 7]} />
        <meshStandardMaterial roughness={0.95} flatShading />
      </instancedMesh>
      <instancedMesh ref={blocks} args={[undefined, undefined, data.b.length]} key={`b${data.b.length}`} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.75} />
      </instancedMesh>
      <instancedMesh ref={trees} args={[undefined, undefined, data.t.length]} key={`t${data.t.length}`} castShadow>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial roughness={0.9} flatShading />
      </instancedMesh>
    </>
  );
}

/** 강(푸른 띠)과 큰 도로(주황 선). */
function Lines() {
  const geo = useMemo(() => {
    const tube = (pts: [number, number][], y: number, radius: number) =>
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([lon, lat]) => new THREE.Vector3(px(lon), y, pz(lat)))), pts.length * 14, radius, 5).scale(1, 0.25, 1).translate(0, y * 0.75, 0);
    return {
      rivers: RIVERS.map((r) => tube(r, TOP + 0.012, 0.03)),
      roads: ROADS.map((r) => tube(r.map((slug) => REGION_AT[slug]), TOP + 0.02, 0.014)),
    };
  }, []);
  useEffect(() => () => { [...geo.rivers, ...geo.roads].forEach((g) => g.dispose()); }, [geo]);
  return (
    <>
      {geo.rivers.map((g, i) => (
        <mesh key={`r${i}`} geometry={g}><meshBasicMaterial color="#5aa9d8" /></mesh>
      ))}
      {geo.roads.map((g, i) => (
        <mesh key={`d${i}`} geometry={g}><meshBasicMaterial color="#f0a43c" /></mesh>
      ))}
    </>
  );
}

function Rig({ focus, city }: { focus: [number, number] | null; city: boolean }) {
  const { camera, size, pointer } = useThree();
  const pos = useMemo(() => new THREE.Vector3(), []);
  const aim = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(0.1, 0, 1.2), []);
  useFrame((state) => {
    // 세로로 긴 땅이 들어오도록 좁은 화면에서는 물러난다.
    const back = Math.max(1.55, 1.25 / (size.width / size.height));
    const t = state.clock.elapsedTime;
    // 화면 전체를 쓰는 넓은 창에서는 왼쪽에 목록이 겹치므로, 땅이 오른쪽에 오도록 옆으로 선다.
    const off = size.width >= 1000 ? 2.3 : 0;
    if (city) {
      // 실제 건물 모형: 한가운데를 보며 둘레를 천천히 돈다.
      const a = t * 0.12 + pointer.x * 0.25;
      pos.set(-off * 0.9 + Math.sin(a) * 10.5, 6.6 + pointer.y * 0.5, Math.cos(a) * 10.5);
      aim.set(-off * 0.9, 0.3, 0);
    } else if (focus) {
      // 고른 지역으로 다가가 그 둘레를 천천히 돈다.
      const fx = px(focus[0]);
      const fz = pz(focus[1]);
      pos.set(fx - off * 0.45 + 1.1 + Math.sin(t * 0.3) * 0.5 + pointer.x * 0.4, 3.3 + pointer.y * 0.3, fz + 3.7);
      aim.set(fx - off * 0.45, 0.3, fz);
    } else {
      pos.set(1.8 - off + pointer.x * 1.2 + Math.sin(t * 0.2) * 0.6, (7.4 + pointer.y * 0.6) * back, 7.6 * back);
      aim.set(0.1 - off, 0, 1.2);
    }
    camera.position.lerp(pos, 0.05);
    look.lerp(aim, 0.06);
    camera.lookAt(look);
  });
  return null;
}

/**
 * 지역을 고르는 3D 모형 지도. 밝은 땅 위에 지역마다 건물이 모여 있고,
 * 이번 주에 AI 답변이 기록된 지역은 붉은 구역과 이름표로 표시한다.
 */
export default function ShopsMapScene({
  regions, hover, picked, active, lite = false, city = null, onHover,
}: {
  /** 고른 지역의 실제 건물 자료. 있으면 전국 지도 대신 그 지역 모형을 보여 준다. */
  city?: City | null;
  regions: MapRegion[]; hover: string | null; picked: string | null; active: boolean;
  /** 휴대폰처럼 좁은 화면: 그림자를 끄고 해상도를 낮춰 가볍게 그린다. */
  lite?: boolean;
  onHover: (slug: string | null) => void;
}) {
  const land = useMemo(() => {
    const shapes = LAND.map((ring) => new THREE.Shape(ring.map(([lon, lat]) => new THREE.Vector2(px(lon), -pz(lat)))));
    const geo = new THREE.ExtrudeGeometry(shapes, { depth: TOP, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);
  useEffect(() => () => land.dispose(), [land]);
  const shown = useMemo(() => regions.filter((r) => REGION_AT[r.slug]), [regions]);
  const cur = picked ? undefined : shown.find((r) => r.slug === hover);
  const sel = shown.find((r) => r.slug === picked);
  const signs = shown.filter((r) => r.hasAnswers || r.level === "sido");
  return (
    <Canvas dpr={lite ? [1, 1.4] : [1, 1.75]} frameloop={active ? "always" : "never"} camera={{ fov: 36, near: 0.1, far: 80, position: [1.8, 11.1, 11.4] }} gl={{ antialias: true, alpha: true }} shadows={!lite}>
      <Rig focus={sel ? REGION_AT[sel.slug] : null} city={Boolean(city && sel)} />
      <ambientLight intensity={1.35} />
      <directionalLight position={[-5, 9, 4]} intensity={2.3} color="#fff6e4" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004}>
        <orthographicCamera attach="shadow-camera" args={[-7, 7, 8, -8, 0.5, 30]} />
      </directionalLight>
      <directionalLight position={[6, 4, -6]} intensity={0.5} color="#bcd6ff" />
      {city && sel ? (
        <>
          <CityModel city={city} />
          <Sign x={0} z={0} height={2.1} text={`${sel.name} · ${city.label}`} bg="#14233f" size={0.34} />
        </>
      ) : (
        <>
        {/* 땅: 윗면은 연한 풀빛, 옆면은 흙빛 */}
        <mesh geometry={land} receiveShadow>
          <meshStandardMaterial attach="material-0" color="#e3ead6" roughness={0.95} />
          <meshStandardMaterial attach="material-1" color="#a9b7a4" roughness={0.95} />
        </mesh>
        <Lines />
        <Model regions={shown} />
        {shown.map((r) => (
          <Spot key={r.slug} r={r} on={hover === r.slug || picked === r.slug} onHover={onHover} />
        ))}
        {signs.map((r, i) => {
          // 다가간 동안에는 다른 이름표가 화면을 가리므로 치운다.
          if (picked || r.slug === hover) return null;
          const at = REGION_AT[r.slug];
          return (
            <Sign
              key={r.slug}
              x={px(at[0])}
              z={pz(at[1])}
              height={SIGN_H[r.slug] ?? (r.hasAnswers ? 1.4 : 0.7 + (i % 2) * 0.28)}
              text={r.hasAnswers ? `${r.name} · AI 답변 기록` : r.name}
              bg={r.hasAnswers ? "#d93a30" : "#1f8a55"}
            />
          );
        })}
        {cur ? (
          <Sign key={`cur-${cur.slug}`} x={px(REGION_AT[cur.slug][0])} z={pz(REGION_AT[cur.slug][1])} height={1.1} text={cur.name} bg="#14233f" size={0.4} />
        ) : null}
        {sel ? (
          <Sign key={`sel-${sel.slug}`} x={px(REGION_AT[sel.slug][0])} z={pz(REGION_AT[sel.slug][1])} height={0.75} text={sel.name} bg="#14233f" size={0.2} />
        ) : null}
        </>
      )}
    </Canvas>
  );
}
