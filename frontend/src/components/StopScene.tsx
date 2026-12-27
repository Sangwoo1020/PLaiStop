"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

export type SceneProps = {
  /** 낮은 등급 차의 제동거리가 좋은 등급 차보다 긴 비율의 최소·최대(0.13 = 13%). max가 null이면 상한 없음. */
  min: number;
  max: number | null;
  view: "side" | "top";
  /** 값이 바뀌면 처음부터 다시 재생한다. */
  runId: number;
};

const SPEED = 14; // 제동 시작 때의 속도(장면 단위/초). 두 차가 같다.
const BASE = 14; // 좋은 등급 차의 제동거리(장면 단위). 길이는 비율만 뜻한다.
const LEAD = 1.2; // 제동 전에 달려오는 시간(초)
const LANE = 1.9;
const OPEN_CAP = 0.5; // 상한이 없을 때 그리는 띠의 끝

/** 등속으로 오다가 x=0에서 일정하게 감속해 distance에서 멈춘다. */
function positionAt(t: number, distance: number) {
  if (t < LEAD) return (t - LEAD) * SPEED;
  const stopTime = (2 * distance) / SPEED;
  const b = Math.min(t - LEAD, stopTime);
  return SPEED * b - (SPEED * SPEED * b * b) / (4 * distance);
}

function Car({ color, lane, distance, runId }: { color: string; lane: number; distance: number; runId: number }) {
  const group = useRef<THREE.Group>(null);
  const lamps = useRef<THREE.MeshStandardMaterial>(null);
  const started = useRef<number | null>(null);

  useEffect(() => {
    started.current = null;
  }, [runId]);

  useFrame(({ clock }) => {
    if (started.current === null) started.current = clock.elapsedTime;
    const t = clock.elapsedTime - started.current;
    if (group.current) group.current.position.x = positionAt(t, distance);
    const braking = t >= LEAD && t - LEAD < (2 * distance) / SPEED;
    if (lamps.current) lamps.current.emissiveIntensity = braking ? 3 : 0.3;
  });

  return (
    <group ref={group} position={[-LEAD * SPEED, 0, lane]}>
      <mesh position={[-1.1, 0.55, 0]}>
        <boxGeometry args={[2.6, 0.6, 1.3]} />
        <meshStandardMaterial color={color} roughness={0.45} metalness={0.3} />
      </mesh>
      <mesh position={[-1.25, 1.05, 0]}>
        <boxGeometry args={[1.4, 0.45, 1.15]} />
        <meshStandardMaterial color="#22262b" roughness={0.2} metalness={0.6} />
      </mesh>
      <mesh position={[-2.41, 0.6, 0]}>
        <boxGeometry args={[0.04, 0.16, 1.1]} />
        <meshStandardMaterial ref={lamps} color="#5a1010" emissive="#ff2a1a" emissiveIntensity={0.3} />
      </mesh>
      {[-0.3, -1.9].map((x) =>
        [-0.62, 0.62].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 0.3, z]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.3, 0.3, 0.22, 16]} />
            <meshStandardMaterial color="#0c0d0f" roughness={0.9} />
          </mesh>
        )),
      )}
    </group>
  );
}

function Rain() {
  const points = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const count = 700;
    const arr = new Float32Array(count * 3);
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = -18 + rand() * 46;
      arr[i * 3 + 1] = rand() * 12;
      arr[i * 3 + 2] = -9 + rand() * 18;
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    const attr = points.current?.geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
    if (!attr) return;
    for (let i = 0; i < attr.count; i++) {
      const y = attr.getY(i) - delta * 16;
      attr.setY(i, y < 0 ? y + 12 : y);
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#aab4c0" size={0.06} transparent opacity={0.55} />
    </points>
  );
}

function Camera({ view, far }: { view: "side" | "top"; far: number }) {
  const { camera, size } = useThree();
  useEffect(() => {
    // 제동 전 구간(-4)부터 띠의 끝까지가 화면 폭에 들어오도록 거리를 정한다.
    const center = (far - 4) / 2;
    const span = far + 4 + 2;
    const aspect = size.width / size.height;
    const distance = span / 2 / (Math.tan((25 * Math.PI) / 180) * aspect);
    if (view === "top") {
      camera.position.set(center, distance, 0.01);
      camera.lookAt(center, 0, 0);
    } else {
      camera.position.set(center - 1.5, distance * 0.36, distance * 0.93);
      camera.lookAt(center, 0.4, 0);
    }
    camera.updateProjectionMatrix();
  }, [camera, view, far, size]);
  return null;
}

export default function StopScene({ min, max, view, runId }: SceneProps) {
  const bandFrom = BASE * (1 + min);
  // min과 max가 모두 0이면 같은 등급: 띠 없이 같은 자리에 세운다.
  const same = min === 0 && max === 0;
  const bandTo = same ? BASE : BASE * (1 + (max ?? Math.max(min + 0.25, OPEN_CAP)));
  const worseStop = (bandFrom + bandTo) / 2;
  const far = (same ? BASE * 1.3 : bandTo) + 3;

  return (
    <Canvas dpr={[1, 1.5]} camera={{ fov: 50, near: 0.1, far: 120 }} gl={{ antialias: true }}>
      <color attach="background" args={["#15171a"]} />
      <fog attach="fog" args={["#15171a", 30, 70]} />
      <hemisphereLight args={["#8fa0b5", "#101114", 1.1]} />
      <directionalLight position={[6, 12, 8]} intensity={1.4} />
      <Camera view={view} far={far} />

      {/* 젖은 도로 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[8, 0, 0]}>
        <planeGeometry args={[90, 9]} />
        <meshStandardMaterial color="#23272c" roughness={0.25} metalness={0.55} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[8, -0.01, 0]}>
        <planeGeometry args={[90, 60]} />
        <meshStandardMaterial color="#111214" roughness={1} />
      </mesh>
      {Array.from({ length: 22 }, (_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-30 + i * 3.6, 0.01, 0]}>
          <planeGeometry args={[1.8, 0.14]} />
          <meshBasicMaterial color="#eceae4" transparent opacity={0.6} />
        </mesh>
      ))}

      {/* 제동 시작선 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <planeGeometry args={[0.22, 8.4]} />
        <meshBasicMaterial color="#eceae4" />
      </mesh>
      {/* 좋은 등급 차가 멈추는 자리 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[BASE, 0.012, 0]}>
        <planeGeometry args={[0.1, 8.4]} />
        <meshBasicMaterial color="#eceae4" transparent opacity={0.55} />
      </mesh>
      {bandTo > bandFrom ? (
        <>
      {/* 낮은 등급 차가 멈출 수 있는 구간 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(bandFrom + bandTo) / 2, 0.014, LANE]}>
        <planeGeometry args={[bandTo - bandFrom, 3.2]} />
        <meshBasicMaterial color="#f2c230" transparent opacity={0.38} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[bandFrom, 0.016, LANE]}>
        <planeGeometry args={[0.14, 3.2]} />
        <meshBasicMaterial color="#f2c230" />
      </mesh>
      {max === null ? null : (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[bandTo, 0.016, LANE]}>
          <planeGeometry args={[0.14, 3.2]} />
          <meshBasicMaterial color="#f2c230" />
        </mesh>
      )}

        </>
      ) : null}

      <Car color="#eceae4" lane={-LANE} distance={BASE} runId={runId} />
      <Car color="#f2c230" lane={LANE} distance={worseStop} runId={runId} />
      <Rain />
    </Canvas>
  );
}
