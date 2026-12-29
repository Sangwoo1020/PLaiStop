"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { JEJU, MAINLAND, REGION_AT } from "@/lib/korea";

export type MapRegion = { slug: string; name: string; hasAnswers: boolean };

const K = 2.1;
const px = (lon: number) => (lon - 127.75) * 0.81 * K;
const pz = (lat: number) => -(lat - 36.0) * K;

function Pillar({ r, on, onHover, onPick }: { r: MapRegion; on: boolean; onHover: (slug: string | null) => void; onPick: (slug: string) => void }) {
  const at = REGION_AT[r.slug];
  const beam = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const base = useRef<THREE.MeshBasicMaterial>(null);
  const h = r.hasAnswers ? 2.6 : 0.9;
  const color = r.hasAnswers ? "#f2c230" : "#cfd6e2";
  const seed = useMemo(() => (at[0] * 13.7 + at[1] * 7.3) % 6.28, [at]);
  useFrame((state, dt) => {
    const b = beam.current;
    const m = mat.current;
    const g = base.current;
    if (!b || !m || !g) return;
    const rise = Math.min(1, Math.max(0, (state.clock.elapsedTime - 0.3 - seed * 0.12) / 0.9));
    const ease = 1 - Math.pow(1 - rise, 3);
    const target = ease * (on ? 1.5 : 1) * (1 + Math.sin(state.clock.elapsedTime * 1.6 + seed) * 0.05);
    b.scale.y += (Math.max(0.001, target) - b.scale.y) * Math.min(1, dt * 8);
    m.opacity += ((on ? 0.95 : r.hasAnswers ? 0.7 : 0.3) - m.opacity) * Math.min(1, dt * 8);
    g.opacity += ((on ? 0.9 : r.hasAnswers ? 0.55 : 0.25) - g.opacity) * Math.min(1, dt * 8);
  });
  const over = (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); onHover(r.slug); };
  return (
    <group position={[px(at[0]), 0.13, pz(at[1])]}>
      <mesh ref={beam} scale={[1, 0.001, 1]}>
        <cylinderGeometry args={[on ? 0.06 : 0.035, on ? 0.075 : 0.05, h, 8, 1, true]} onUpdate={(g) => g.translate(0, h / 2, 0)} />
        <meshBasicMaterial ref={mat} color={color} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <circleGeometry args={[on ? 0.2 : 0.11, 20]} />
        <meshBasicMaterial ref={base} color={color} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      {/* 닿는 범위는 빛기둥보다 넉넉하게 */}
      <mesh position={[0, 0.5, 0]} onPointerOver={over} onPointerMove={over} onClick={(e) => { e.stopPropagation(); onPick(r.slug); }}>
        <cylinderGeometry args={[0.16, 0.16, 1.2, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

function Rig() {
  const { camera, size, pointer } = useThree();
  const pos = useMemo(() => new THREE.Vector3(), []);
  useFrame((state) => {
    // 세로로 긴 땅이 들어오도록 좁은 화면에서는 물러난다.
    const back = Math.max(1.62, 1.32 / (size.width / size.height));
    const t = state.clock.elapsedTime;
    pos.set(1.8 + pointer.x * 1.2 + Math.sin(t * 0.2) * 0.6, (7.4 + pointer.y * 0.6) * back, 7.6 * back);
    camera.position.lerp(pos, 0.05);
    camera.lookAt(0.1, 0, 1.25);
  });
  return null;
}

/** 지역을 고르는 3D 지도. 빛기둥 하나가 지역 하나이고, 이번 주에 AI 답변이 기록된 지역은 노랗고 높다. */
export default function ShopsMapScene({
  regions, hover, active, onHover, onPick,
}: {
  regions: MapRegion[]; hover: string | null; active: boolean; onHover: (slug: string | null) => void; onPick: (slug: string) => void;
}) {
  const land = useMemo(() => {
    const main = new THREE.Shape(MAINLAND.map(([lon, lat]) => new THREE.Vector2(px(lon), -pz(lat))));
    const jeju = new THREE.Shape();
    jeju.absellipse(px(JEJU.lon), -pz(JEJU.lat), JEJU.rx * 0.81 * K, JEJU.ry * K, 0, Math.PI * 2);
    const geo = new THREE.ExtrudeGeometry([main, jeju], { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
    geo.rotateX(-Math.PI / 2);
    return { geo, edges: new THREE.EdgesGeometry(geo, 30) };
  }, []);
  useEffect(() => () => { land.geo.dispose(); land.edges.dispose(); }, [land]);
  const shown = regions.filter((r) => REGION_AT[r.slug]);
  return (
    <Canvas dpr={[1, 1.75]} frameloop={active ? "always" : "never"} camera={{ fov: 36, near: 0.1, far: 80, position: [1.8, 12, 12.3] }} gl={{ antialias: true, alpha: true }} onPointerMissed={() => onHover(null)}>
      <Rig />
      <ambientLight intensity={0.6} />
      <directionalLight position={[-4, 8, 5]} intensity={1.6} color="#cfdcf5" />
      <mesh geometry={land.geo}>
        <meshStandardMaterial color="#2b323d" roughness={0.6} metalness={0.25} />
      </mesh>
      <lineSegments geometry={land.edges} position={[0, 0.002, 0]}>
        <lineBasicMaterial color="#9aa4b4" transparent opacity={0.9} />
      </lineSegments>
      <gridHelper args={[40, 80, "#1b2028", "#141820"]} position={[0, -0.02, 0]} />
      {shown.map((r) => (
        <Pillar key={r.slug} r={r} on={hover === r.slug} onHover={onHover} onPick={onPick} />
      ))}
    </Canvas>
  );
}
