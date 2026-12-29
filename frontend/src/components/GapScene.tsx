"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { GapItem } from "./GapChart";

/** 도로의 가로 길이(AI가 많이 말한 순서)와 차선 간격(등급). */
const ROAD = 22;
const LANE_GAP = 2.3;
const laneZ = (grade: number) => (grade - 2.5) * LANE_GAP;
const COLOR: Record<string, string> = { 사계절: "#e9eaec", 여름: "#f2c230", 올웨더: "#e8703a" };

function label(text: string, color: string, size = 64) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.font = `700 ${size}px "Gothic A1", "Apple SD Gothic Neo", sans-serif`;
  g.fillStyle = color;
  g.textBaseline = "middle";
  g.fillText(text, 8, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const bounce = (u: number) => {
  // 떨어져서 두 번 튀고 선다.
  const n = 7.5625;
  const d = 2.75;
  if (u < 1 / d) return n * u * u;
  if (u < 2 / d) return n * (u -= 1.5 / d) * u + 0.75;
  if (u < 2.5 / d) return n * (u -= 2.25 / d) * u + 0.9375;
  return n * (u -= 2.625 / d) * u + 0.984375;
};

type Shared = {
  tire: THREE.TorusGeometry;
  rim: THREE.CircleGeometry;
  hit: THREE.SphereGeometry;
  glow: THREE.CircleGeometry;
  slit: THREE.BufferGeometry;
  rubber: THREE.MeshStandardMaterial;
  hitMat: THREE.MeshBasicMaterial;
};

function Tire({
  item, x, order, off, on, shared, startRef, onPick,
}: {
  item: GapItem; x: number; order: number; off: boolean; on: boolean; shared: Shared;
  startRef: React.RefObject<number | null>; onPick: (slug: string) => void;
}) {
  const group = useRef<THREE.Group>(null);
  const wheel = useRef<THREE.Group>(null);
  const color = COLOR[item.season] ?? "#e9eaec";
  const rimRef = useRef<THREE.MeshStandardMaterial>(null);
  const glowRef = useRef<THREE.MeshBasicMaterial>(null);
  const z = laneZ(item.avg);
  const scale = useRef(0);

  useFrame((state, dt) => {
    const g = group.current;
    const t0 = startRef.current;
    const rimMat = rimRef.current;
    const glowMat = glowRef.current;
    if (!g || !rimMat || !glowMat || t0 === null) return;
    const u = Math.min(1, Math.max(0, (state.clock.elapsedTime - t0 - order * 0.022) / 1.05));
    const target = u <= 0 ? 0 : off ? 0.6 : on ? 2.3 : 1.35;
    scale.current += (target - scale.current) * Math.min(1, dt * 9);
    const drop = (1 - bounce(u)) * 5.5;
    const idle = Math.sin(state.clock.elapsedTime * 1.4 + order) * 0.03;
    g.position.set(x, 0.43 * scale.current + drop + idle + (on ? 0.25 : 0), z);
    g.scale.setScalar(Math.max(0.0001, scale.current));
    // 세로 화면에서는 카메라가 도로 끝에 서므로 타이어도 그쪽을 본다.
    g.rotation.y = state.size.width / state.size.height < 1.15 ? -Math.PI / 2 : 0;
    rimMat.emissiveIntensity += ((off ? 0.08 : on ? 2.2 : 0.9) - rimMat.emissiveIntensity) * Math.min(1, dt * 8);
    glowMat.opacity += ((off ? 0.01 : on ? 0.4 : 0.1) - glowMat.opacity) * Math.min(1, dt * 8);
    // 서 있는 자리에서도 천천히, 고르면 빠르게 돈다.
    if (wheel.current) wheel.current.rotation.z -= dt * (on ? 7 : 0.9 + (order % 5) * 0.15);
  });

  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (!off) onPick(item.slug);
  };

  return (
    <group ref={group} scale={0.0001}>
      <group ref={wheel}>
        <mesh geometry={shared.tire} material={shared.rubber} />
        <mesh geometry={shared.rim} position={[0, 0, 0.02]}>
          <meshStandardMaterial ref={rimRef} color={color} emissive={color} emissiveIntensity={0.9} roughness={0.4} />
        </mesh>
        <mesh geometry={shared.rim} material={shared.rubber} position={[0, 0, 0.03]} scale={0.3} />
        {[0, 1, 2, 3, 4].map((k) => (
          <mesh key={k} geometry={shared.slit} material={shared.rubber} rotation={[0, 0, (k / 5) * Math.PI * 2]} />
        ))}
      </group>
      <mesh geometry={shared.glow} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.41, 0]}>
        <meshBasicMaterial ref={glowRef} color={color} transparent opacity={0.1} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh geometry={shared.hit} material={shared.hitMat} onPointerOver={over} onClick={over} />
    </group>
  );
}

function Stage({ live, startRef }: { live: boolean; startRef: React.RefObject<number | null> }) {
  const { camera, size, pointer } = useThree();
  useFrame((state) => {
    if (live && startRef.current === null) startRef.current = state.clock.elapsedTime;
    const cam = camera as THREE.PerspectiveCamera;
    const t = state.clock.elapsedTime;
    const aspect = size.width / size.height;
    if (aspect < 1.15) {
      // 세로 화면: AI가 가장 많이 말한 쪽 끝에 서서 도로를 따라 내다본다. 덜 말한 타이어일수록 멀어진다.
      const back = Math.max(1, 1.3 / aspect);
      cam.position.lerp(new THREE.Vector3(-ROAD / 2 - 9.5 * back, 7.4 * back + pointer.y * 0.4, -0.45 + Math.sin(t * 0.25) * 0.4 + pointer.x * 0.8), 0.06);
      cam.lookAt(-ROAD / 2 + 9, 0, -0.45);
      return;
    }
    // 좁은 화면에서는 도로 전체가 들어오도록 물러난다.
    const back = Math.max(1, 2.4 / aspect);
    const px = pointer.x * 1.1 + Math.sin(t * 0.25) * 0.5;
    const py = pointer.y * 0.5;
    cam.position.lerp(new THREE.Vector3(px - 1.5, (10.2 + py) * back, 14.6 * back), 0.06);
    cam.lookAt(-1.3, 0, -2.0);
  });
  return null;
}

/**
 * "맞춰 보니" 그림의 3D 판. 밤의 젖은 도로에 등급 차선 네 개가 있고, 타이어가 하나씩 떨어져
 * AI가 많이 말한 순서(왼쪽부터)와 공식 등급(차선)에 맞는 자리에 선다.
 */
export default function GapScene({
  items, filter, picked, live, active, onPick,
}: {
  items: GapItem[]; filter: string; picked: string | null; live: boolean; active: boolean; onPick: (slug: string) => void;
}) {
  const n = items.length;
  const x = (order: number) => -ROAD / 2 + (n > 1 ? order / (n - 1) : 0.5) * ROAD;
  const startRef = useRef<number | null>(null);
  const shared = useMemo<Shared>(
    () => ({
      tire: new THREE.TorusGeometry(0.3, 0.13, 14, 30),
      rim: new THREE.CircleGeometry(0.2, 24),
      hit: new THREE.SphereGeometry(0.5, 8, 8),
      glow: new THREE.CircleGeometry(0.46, 24),
      // 원점에서 바깥으로 뻗는 좁은 틈. 휠이 도는 것이 보이게 한다.
      slit: new THREE.PlaneGeometry(0.045, 0.13).translate(0, 0.125, 0.035),
      rubber: new THREE.MeshStandardMaterial({ color: "#15171b", roughness: 0.55, metalness: 0.25 }),
      hitMat: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    }),
    [],
  );
  const labels = useMemo(
    () => ({
      grades: [1, 2, 3, 4].map((g) => label(`${g}등급`, "#eceae4")),
      zone: label("AI 추천 10위 안", "#f2c230", 50),
      short: label("짧게 멈춤", "#9a9c9f", 40),
      long: label("길게 멈춤", "#9a9c9f", 40),
      most: label("AI가 가장 많이 말한 타이어", "#9a9c9f", 34),
      less: label("덜 말한 타이어 →", "#9a9c9f", 34),
    }),
    [],
  );
  const lanes = useMemo(() => {
    const mat = new THREE.LineDashedMaterial({ color: "#5a5f68", dashSize: 0.5, gapSize: 0.42 });
    return [1, 2, 3, 4].map((g) => {
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-ROAD / 2 - 1, 0.01, laneZ(g)), new THREE.Vector3(ROAD / 2 + 0.6, 0.01, laneZ(g))]);
      const line = new THREE.Line(geo, mat);
      line.computeLineDistances();
      return line;
    });
  }, []);
  useEffect(
    () => () => {
      shared.tire.dispose(); shared.rim.dispose(); shared.hit.dispose(); shared.glow.dispose(); shared.slit.dispose(); shared.rubber.dispose(); shared.hitMat.dispose();
      Object.values(labels).flat().forEach((t) => t.dispose());
      lanes.forEach((l) => l.geometry.dispose());
      (lanes[0].material as THREE.Material).dispose();
    },
    [shared, labels, lanes],
  );

  const tenth = Math.min(10, n);
  const zoneFrom = x(0) - 0.5;
  const zoneTo = x(tenth - 1) + 0.5;
  const depth = LANE_GAP * 3 + 2.2;
  const zoneBox = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(zoneTo - zoneFrom, 1.1, depth)), [zoneFrom, zoneTo, depth]);
  useEffect(() => () => zoneBox.dispose(), [zoneBox]);
  const sel = items.findIndex((t) => t.slug === picked);

  return (
    <Canvas dpr={[1, 1.75]} frameloop={active ? "always" : "never"} camera={{ fov: 40, near: 0.1, far: 120, position: [-1.3, 10.2, 14.6] }} gl={{ antialias: true, alpha: true }}>
      <Stage live={live} startRef={startRef} />
      <fog attach="fog" args={["#0b0e12", 24, 58]} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[-6, 10, 6]} intensity={1.5} color="#cfdcf5" />
      <pointLight position={[(zoneFrom + zoneTo) / 2, 3.2, 0]} intensity={34} color="#f2c230" distance={11} />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[140, 90]} />
        <meshStandardMaterial color="#0d1014" roughness={0.3} metalness={0.55} />
      </mesh>
      {lanes.map((l, i) => <primitive key={i} object={l} />)}
      {labels.grades.map((tex, i) => (
        <sprite key={i} position={[-ROAD / 2 - 1.2, 0.55, laneZ(i + 1)]} scale={[3, 0.75, 1]}>
          <spriteMaterial map={tex} transparent depthWrite={false} />
        </sprite>
      ))}
      <sprite position={[-ROAD / 2 - 1.2, 1.2, laneZ(1)]} scale={[2.2, 0.55, 1]}><spriteMaterial map={labels.short} transparent depthWrite={false} /></sprite>
      <sprite position={[-ROAD / 2 - 1.2, 1.2, laneZ(4)]} scale={[2.2, 0.55, 1]}><spriteMaterial map={labels.long} transparent depthWrite={false} /></sprite>
      <sprite position={[x(0) + 2.6, 0.75, depth / 2 + 0.3]} scale={[5.6, 1.4, 1]}><spriteMaterial map={labels.most} transparent depthWrite={false} /></sprite>
      <sprite position={[ROAD / 2 - 1.2, 0.75, depth / 2 + 0.3]} scale={[5.6, 1.4, 1]}><spriteMaterial map={labels.less} transparent depthWrite={false} /></sprite>

      {/* AI 추천 10위 안: 노란 빛 상자 */}
      <group position={[(zoneFrom + zoneTo) / 2, 0.56, 0]}>
        <mesh>
          <boxGeometry args={[zoneTo - zoneFrom, 1.1, depth]} />
          <meshBasicMaterial color="#f2c230" transparent opacity={0.07} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
        <lineSegments geometry={zoneBox}>
          <lineBasicMaterial color="#f2c230" transparent opacity={0.75} />
        </lineSegments>
        <sprite position={[0.9, 1.25, -depth / 2]} scale={[4.6, 1.15, 1]}><spriteMaterial map={labels.zone} transparent depthWrite={false} /></sprite>
      </group>

      {sel >= 0 ? (
        <mesh position={[x(sel), 2.4, laneZ(items[sel].avg)]}>
          <cylinderGeometry args={[0.015, 0.015, 4.8, 6]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.55} />
        </mesh>
      ) : null}
      {items.map((t, i) => (
        <Tire
          key={t.slug}
          item={t}
          x={x(i)}
          order={i}
          off={filter !== "전체" && t.season !== filter}
          on={t.slug === picked}
          shared={shared}
          startRef={startRef}
          onPick={onPick}
        />
      ))}
    </Canvas>
  );
}
