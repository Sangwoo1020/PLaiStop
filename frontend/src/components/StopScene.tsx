"use client";

/* eslint-disable react-hooks/immutability -- three.js 객체와 입자 버퍼는 매 프레임 직접 고쳐 쓰는 것이 정상이다 */

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

export type SceneProps = {
  /** 낮은 등급 차의 제동거리가 좋은 등급 차보다 긴 비율의 최소·최대(0.13 = 13%). max가 null이면 상한 없음. */
  min: number;
  max: number | null;
  view: "side" | "top";
  /** 값이 바뀌면 처음부터 다시 재생한다. */
  runId: number;
  /** 제동 뒤 간 거리를 적을 자리(좋은 등급 차가 멈춘 자리 = 100). */
  hudA?: RefObject<HTMLElement | null>;
  hudB?: RefObject<HTMLElement | null>;
  /** 낮은 등급 차가 멈춘 뒤 적을 글(구간). */
  finalB?: string;
  /** 끝나면 잠시 뒤 처음부터 다시 재생한다. */
  loop?: boolean;
  /** 장면을 화면 오른쪽으로 미는 비율(왼쪽에 글이 얹힐 때). */
  shift?: number;
};

// 길이는 비율만 뜻한다. 좋은 등급 차의 제동거리를 BASE로 둔다.
const SPEED = 21;
const BASE = 27;
const LEAD = 1.7;
const LANE = 1.95;
const OPEN_CAP = 0.5;
const WHEEL_R = 0.36;
const WHEEL_X = 1.36;
const WHEEL_Z = 0.82;
const ROAD_FROM = -70;
const ROAD_TO = 110;

type Clock = { t: number };

function stopTime(distance: number) {
  return (2 * distance) / SPEED;
}

/** 등속으로 오다가 x=0에서 일정하게 감속해 distance에서 멈춘다. */
function positionAt(t: number, distance: number) {
  if (t < LEAD) return (t - LEAD) * SPEED;
  const b = Math.min(t - LEAD, stopTime(distance));
  return SPEED * b - (SPEED * SPEED * b * b) / (4 * distance);
}

function speedAt(t: number, distance: number) {
  if (t < LEAD) return SPEED;
  return Math.max(0, SPEED * (1 - (t - LEAD) / stopTime(distance)));
}

function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** 가운데가 밝고 가장자리로 사라지는 둥근 빛. */
function makeGlowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,0.55)");
  grad.addColorStop(0.6, "rgba(255,255,255,0.12)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 차 앞으로 길게 퍼지는 전조등 빛. */
function makeBeamTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, "rgba(255,255,255,0.9)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.35)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 64);
  const fade = g.createLinearGradient(0, 0, 0, 64);
  fade.addColorStop(0, "rgba(0,0,0,1)");
  fade.addColorStop(0.3, "rgba(0,0,0,0)");
  fade.addColorStop(0.7, "rgba(0,0,0,0)");
  fade.addColorStop(1, "rgba(0,0,0,1)");
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = fade;
  g.fillRect(0, 0, 256, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 옆모습을 그려 폭 방향으로 밀어낸 차체. 앞이 +x. */
function makeCarGeometry() {
  const extrude = (shape: THREE.Shape, width: number, bevel: number) => {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: width - bevel * 2,
      bevelEnabled: true,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 4,
      curveSegments: 16,
    });
    geo.translate(0, 0, -(width - bevel * 2) / 2);
    return geo;
  };

  const body = new THREE.Shape();
  body.moveTo(-2.16, 0.44);
  body.lineTo(-2.2, 0.76);
  body.quadraticCurveTo(-2.2, 1.0, -1.92, 1.02);
  body.lineTo(-1.3, 1.03);
  body.lineTo(0.9, 0.99);
  body.quadraticCurveTo(1.75, 0.94, 2.12, 0.74);
  body.quadraticCurveTo(2.27, 0.62, 2.22, 0.45);
  body.lineTo(2.04, 0.31);
  body.lineTo(-1.98, 0.31);
  body.lineTo(-2.16, 0.44);

  const cabin = new THREE.Shape();
  cabin.moveTo(1.02, 0.98);
  cabin.quadraticCurveTo(0.56, 1.32, 0.12, 1.4);
  cabin.quadraticCurveTo(-0.45, 1.47, -0.98, 1.36);
  cabin.quadraticCurveTo(-1.52, 1.2, -1.9, 1.01);
  cabin.lineTo(1.02, 0.98);

  const roof = new THREE.Shape();
  roof.moveTo(0.2, 1.385);
  roof.quadraticCurveTo(-0.45, 1.475, -1.02, 1.35);
  roof.lineTo(-1.02, 1.3);
  roof.quadraticCurveTo(-0.45, 1.42, 0.2, 1.33);
  roof.lineTo(0.2, 1.385);

  return {
    body: extrude(body, 1.84, 0.09),
    cabin: extrude(cabin, 1.5, 0.12),
    roof: extrude(roof, 1.44, 0.04),
  };
}

type Shared = {
  /** 내려받은 차 모델. 받기 전이나 실패하면 null이고, 그동안은 코드로 만든 차를 쓴다. */
  model: THREE.Object3D | null;
  ao: THREE.Texture | null;
  glow: THREE.Texture;
  beam: THREE.Texture;
  car: ReturnType<typeof makeCarGeometry>;
};

function Wheel({ x, z, spin }: { x: number; z: number; spin: (g: THREE.Group | null) => void }) {
  return (
    <group position={[x, WHEEL_R, z]}>
      <group ref={spin}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[WHEEL_R, WHEEL_R, 0.25, 28]} />
          <meshStandardMaterial color="#08090a" roughness={0.85} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.24, 0.24, 0.26, 24]} />
          <meshStandardMaterial color="#1b1d20" roughness={0.4} metalness={0.8} />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} rotation={[0, 0, (i * Math.PI) / 5]}>
            <boxGeometry args={[0.46, 0.045, 0.27]} />
            <meshStandardMaterial color="#c9ccd1" roughness={0.25} metalness={0.9} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

type Rig = { root: THREE.Object3D; wheels: THREE.Object3D[]; brake: THREE.MeshStandardMaterial | null };

/** 차 모델을 한 대분 복제해 도장색을 입히고, 바퀴와 브레이크등을 찾아 둔다. 모델은 +z가 앞이라 +x로 돌린다. */
function makeRig(model: THREE.Object3D, ao: THREE.Texture | null, paint: string): Rig {
  const root = model.clone(true);
  const bodyPaint = new THREE.MeshPhysicalMaterial({ color: paint, metalness: 0.9, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.04 });
  const details = new THREE.MeshStandardMaterial({ color: "#d9dce0", metalness: 1, roughness: 0.4 });
  const glass = new THREE.MeshPhysicalMaterial({ color: "#0c1014", metalness: 0.3, roughness: 0, transmission: 0.6, transparent: true, opacity: 0.75 });
  const set = (name: string, material: THREE.Material) => {
    const o = root.getObjectByName(name) as THREE.Mesh | undefined;
    if (o) o.material = material;
  };
  set("body", bodyPaint);
  for (const n of ["rim_fl", "rim_fr", "rim_rr", "rim_rl", "trim"]) set(n, details);
  set("glass", glass);

  let brake: THREE.MeshStandardMaterial | null = null;
  const red = root.getObjectByName("lights_red") as THREE.Mesh | undefined;
  if (red && red.material instanceof THREE.MeshStandardMaterial) {
    brake = red.material.clone();
    brake.emissive = new THREE.Color("#ff1a0d");
    red.material = brake;
  }
  if (ao) {
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.655 * 4, 1.3 * 4),
      new THREE.MeshBasicMaterial({ map: ao, blending: THREE.MultiplyBlending, toneMapped: false, transparent: true, premultipliedAlpha: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.022;
    shadow.renderOrder = 2;
    root.add(shadow);
  }
  const wheels = ["wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr"]
    .map((n) => root.getObjectByName(n))
    .filter((o): o is THREE.Object3D => Boolean(o));
  root.rotation.y = Math.PI / 2;
  return { root, wheels, brake };
}

const SPRAY_COUNT = 900;

function Car({
  paint, lane, distance, clock, shared, hud, finalText,
}: {
  paint: string;
  lane: number;
  distance: number;
  clock: Clock;
  shared: Shared;
  hud?: RefObject<HTMLElement | null>;
  finalText?: string;
}) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const wheels = useRef<(THREE.Group | null)[]>([]);
  const tail = useRef<THREE.MeshStandardMaterial>(null);
  const tailGlow = useRef<THREE.SpriteMaterial>(null);
  const trails = useRef<(THREE.Mesh | null)[]>([]);
  const points = useRef<THREE.Points>(null);
  const lastHud = useRef("");
  const rig = useMemo(() => (shared.model ? makeRig(shared.model, shared.ao, paint) : null), [shared.model, shared.ao, paint]);

  const spray = useMemo(
    () => ({
      pos: new Float32Array(SPRAY_COUNT * 3).fill(-50),
      col: new Float32Array(SPRAY_COUNT * 3),
      vel: new Float32Array(SPRAY_COUNT * 3),
      life: new Float32Array(SPRAY_COUNT),
      span: new Float32Array(SPRAY_COUNT).fill(1),
      next: 0,
      debt: 0,
    }),
    [],
  );

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = clock.t;
    const x = positionAt(t, distance);
    const v = speedAt(t, distance);
    const ratio = v / SPEED;
    const braking = t >= LEAD && v > 0;

    if (group.current) group.current.position.x = x;
    for (const w of wheels.current) if (w) w.rotation.z = -x / WHEEL_R;
    if (rig) for (const w of rig.wheels) w.rotation.x = x / 0.34;

    // 제동하면 앞이 숙고, 멈추는 순간 뒤로 한 번 흔들린다.
    if (body.current) {
      const sinceStop = t - LEAD - stopTime(distance);
      const target = braking ? -0.03 : sinceStop > 0 ? 0.018 * Math.exp(-sinceStop * 5) * Math.cos(sinceStop * 14) : 0;
      body.current.rotation.z += (target - body.current.rotation.z) * Math.min(1, delta * 9);
    }
    const lamp = t >= LEAD ? 1 : 0;
    if (tail.current) tail.current.emissiveIntensity = 1.2 + lamp * 7;
    if (rig?.brake) rig.brake.emissiveIntensity = 0.6 + lamp * 6;
    if (tailGlow.current) tailGlow.current.opacity = 0.25 + lamp * 0.65;

    // 제동을 시작한 선부터 지나온 자리에 남는 물길.
    const front = x + WHEEL_X;
    for (const m of trails.current) {
      if (!m) continue;
      m.visible = front > 0.1;
      m.scale.x = Math.max(front, 0.1);
      m.position.x = front / 2;
    }

    // 물보라: 달릴 때는 뒤로 날리고, 제동 중에는 앞바퀴에서 앞으로 크게 튄다.
    const s = spray;
    s.debt += delta * ratio * (braking ? 900 : 480);
    while (s.debt >= 1) {
      s.debt -= 1;
      const i = s.next;
      s.next = (s.next + 1) % SPRAY_COUNT;
      const frontWheel = braking ? Math.random() < 0.65 : Math.random() < 0.3;
      const side = Math.random() < 0.5 ? -1 : 1;
      s.pos[i * 3] = x + (frontWheel ? WHEEL_X : -WHEEL_X) + (Math.random() - 0.5) * 0.4;
      s.pos[i * 3 + 1] = 0.05;
      s.pos[i * 3 + 2] = lane + side * WHEEL_Z + (Math.random() - 0.5) * 0.2;
      const forward = braking && frontWheel ? 0.55 + Math.random() * 0.55 : 0.08 + Math.random() * 0.4;
      s.vel[i * 3] = v * forward;
      s.vel[i * 3 + 1] = (0.8 + Math.random() * 3.4) * (0.35 + ratio) * (braking ? 1.3 : 1);
      s.vel[i * 3 + 2] = side * Math.random() * 2.2 + (Math.random() - 0.5) * 0.8;
      s.span[i] = s.life[i] = 0.45 + Math.random() * 0.6;
    }
    for (let i = 0; i < SPRAY_COUNT; i++) {
      if (s.life[i] <= 0) continue;
      s.life[i] -= delta;
      if (s.life[i] <= 0) {
        s.pos[i * 3 + 1] = -50;
        s.col[i * 3] = s.col[i * 3 + 1] = s.col[i * 3 + 2] = 0;
        continue;
      }
      s.vel[i * 3 + 1] -= 7.5 * delta;
      s.vel[i * 3] *= 1 - 1.6 * delta;
      s.pos[i * 3] += s.vel[i * 3] * delta;
      s.pos[i * 3 + 1] = Math.max(0.03, s.pos[i * 3 + 1] + s.vel[i * 3 + 1] * delta);
      s.pos[i * 3 + 2] += s.vel[i * 3 + 2] * delta;
      const k = (s.life[i] / s.span[i]) * 0.8;
      s.col[i * 3] = k * 0.8;
      s.col[i * 3 + 1] = k * 0.88;
      s.col[i * 3 + 2] = k;
    }
    const geo = points.current?.geometry;
    if (geo) {
      geo.getAttribute("position").needsUpdate = true;
      geo.getAttribute("color").needsUpdate = true;
    }

    if (hud?.current) {
      const stopped = t >= LEAD && v <= 0;
      const text = x < 0 ? "0" : stopped && finalText ? finalText : String(Math.round((x / BASE) * 100));
      if (text !== lastHud.current) {
        lastHud.current = text;
        hud.current.textContent = text;
      }
    }
  });

  return (
    <>
      <group ref={group} position={[-LEAD * SPEED, 0, lane]}>
        <group ref={body}>
          {rig ? (
            <primitive object={rig.root} />
          ) : (
            <>
          <mesh geometry={shared.car.body}>
            <meshPhysicalMaterial color={paint} metalness={0.55} roughness={0.32} clearcoat={1} clearcoatRoughness={0.08} />
          </mesh>
          <mesh geometry={shared.car.cabin}>
            <meshPhysicalMaterial color="#07090c" metalness={0.9} roughness={0.06} clearcoat={1} />
          </mesh>
          <mesh geometry={shared.car.roof}>
            <meshPhysicalMaterial color={paint} metalness={0.55} roughness={0.32} clearcoat={1} clearcoatRoughness={0.08} />
          </mesh>
          {/* 아래쪽 검은 띠, 바퀴 집, 거울 */}
          <mesh position={[0, 0.33, 0]}>
            <boxGeometry args={[4.1, 0.1, 1.88]} />
            <meshStandardMaterial color="#0a0b0d" roughness={0.7} />
          </mesh>
          {[WHEEL_X, -WHEEL_X].map((wx) =>
            [-1, 1].map((side) => (
              <mesh key={`${wx}${side}`} position={[wx, 0.4, side * 0.905]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.47, 0.47, 0.05, 28]} />
                <meshStandardMaterial color="#050607" roughness={0.9} />
              </mesh>
            )),
          )}
          {[-1, 1].map((side) => (
            <mesh key={side} position={[0.78, 1.04, side * 0.99]}>
              <boxGeometry args={[0.2, 0.1, 0.16]} />
              <meshStandardMaterial color="#0a0b0d" roughness={0.4} metalness={0.5} />
            </mesh>
          ))}
          {/* 앞: 그릴과 전조등 */}
          <mesh position={[2.19, 0.52, 0]}>
            <boxGeometry args={[0.08, 0.16, 1.2]} />
            <meshStandardMaterial color="#050607" roughness={0.5} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[2.13, 0.75, side * 0.62]} rotation={[0, side * -0.25, 0]}>
              <boxGeometry args={[0.1, 0.06, 0.42]} />
              <meshStandardMaterial color="#ffffff" emissive="#eaf2ff" emissiveIntensity={6} />
            </mesh>
          ))}
          {/* 뒤: 한 줄 후미등 */}
          <mesh position={[-2.2, 0.88, 0]}>
            <boxGeometry args={[0.06, 0.06, 1.56]} />
            <meshStandardMaterial ref={tail} color="#3a0606" emissive="#ff1a0d" emissiveIntensity={1.2} />
          </mesh>
            </>
          )}
          <sprite position={[-2.35, 0.88, 0]} scale={[2.6, 1.1, 1]}>
            <spriteMaterial ref={tailGlow} map={shared.glow} color="#ff2a14" blending={THREE.AdditiveBlending} depthWrite={false} opacity={0.25} />
          </sprite>
          {[-1, 1].map((side) => (
            <sprite key={side} position={[2.25, 0.75, side * 0.62]} scale={[1.3, 1.3, 1]}>
              <spriteMaterial map={shared.glow} color="#dfeaff" blending={THREE.AdditiveBlending} depthWrite={false} opacity={0.9} />
            </sprite>
          ))}
        </group>

        {rig ? null : (
          <>
            {[
          [WHEEL_X, WHEEL_Z],
          [WHEEL_X, -WHEEL_Z],
          [-WHEEL_X, WHEEL_Z],
          [-WHEEL_X, -WHEEL_Z],
        ].map(([wx, wz], i) => (
          <Wheel key={i} x={wx} z={wz} spin={(g) => { wheels.current[i] = g; }} />
        ))}
          </>
        )}

        {/* 젖은 노면에 비치는 전조등과 후미등 */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[8.2, 0.03, 0]}>
          <planeGeometry args={[12, 4.2]} />
          <meshBasicMaterial map={shared.beam} color="#cfdcff" transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} visible={!rig}>
          <planeGeometry args={[7.4, 3.6]} />
          <meshBasicMaterial map={shared.glow} color="#000000" transparent opacity={0.85} depthWrite={false} />
        </mesh>
      </group>

      {[-1, 1].map((side, i) => (
        <mesh
          key={side}
          ref={(m) => { trails.current[i] = m; }}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.016, lane + side * WHEEL_Z]}
          visible={false}
        >
          <planeGeometry args={[1, 0.3]} />
          <meshBasicMaterial color="#b9c8dc" transparent opacity={0.16} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
      ))}

      <points ref={points} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[spray.pos, 3]} />
          <bufferAttribute attach="attributes-color" args={[spray.col, 3]} />
        </bufferGeometry>
        <pointsMaterial map={shared.glow} size={1.15} vertexColors transparent blending={THREE.AdditiveBlending} depthWrite={false} />
      </points>
    </>
  );
}

const RAIN_COUNT = 1500;

function Rain() {
  const lines = useRef<THREE.LineSegments>(null);
  const data = useMemo(() => {
    const rand = seeded(11);
    const head = new Float32Array(RAIN_COUNT * 3);
    for (let i = 0; i < RAIN_COUNT; i++) {
      head[i * 3] = -50 + rand() * 120;
      head[i * 3 + 1] = rand() * 16;
      head[i * 3 + 2] = -13 + rand() * 30;
    }
    return { head, positions: new Float32Array(RAIN_COUNT * 6) };
  }, []);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const { head, positions } = data;
    for (let i = 0; i < RAIN_COUNT; i++) {
      let y = head[i * 3 + 1] - delta * 24;
      let x = head[i * 3] - delta * 3;
      if (y < 0) {
        y += 16;
        x += 2;
      }
      head[i * 3] = x;
      head[i * 3 + 1] = y;
      const z = head[i * 3 + 2];
      positions.set([x, y, z, x + 0.09, y + 0.7, z], i * 6);
    }
    const attr = lines.current?.geometry.getAttribute("position");
    if (attr) attr.needsUpdate = true;
  });

  return (
    <lineSegments ref={lines} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.positions, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color="#9fb0c8" transparent opacity={0.28} blending={THREE.AdditiveBlending} depthWrite={false} />
    </lineSegments>
  );
}

function Road({ shared }: { shared: Shared }) {
  const length = ROAD_TO - ROAD_FROM;
  const center = (ROAD_TO + ROAD_FROM) / 2;
  // 젖은 노면: 거울 위에 반투명한 아스팔트를 덮어 흐릿하게 비치게 한다.
  const mirror = useMemo(() => {
    const m = new Reflector(new THREE.PlaneGeometry(length, 12), {
      textureWidth: 768,
      textureHeight: 768,
      color: 0x8c97a6,
      clipBias: 0.003,
    });
    m.rotation.x = -Math.PI / 2;
    m.position.set(center, 0, 0);
    return m;
  }, [length, center]);
  useEffect(() => () => {
    mirror.geometry.dispose();
    mirror.dispose();
  }, [mirror]);

  const lamps = useMemo(() => Array.from({ length: 12 }, (_, i) => -62 + i * 15), []);
  const dashes = useMemo(() => Array.from({ length: 36 }, (_, i) => ROAD_FROM + 2 + i * 5), []);

  return (
    <>
      <primitive object={mirror} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[center, 0.006, 0]}>
        <planeGeometry args={[length, 12]} />
        <meshStandardMaterial color="#15181c" roughness={0.55} metalness={0.2} transparent opacity={0.8} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[center, -0.02, 0]}>
        <planeGeometry args={[length + 80, 160]} />
        <meshStandardMaterial color="#07080a" roughness={1} />
      </mesh>

      {dashes.map((x) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.012, 0]}>
          <planeGeometry args={[2.4, 0.15]} />
          <meshBasicMaterial color="#d9d7d0" transparent opacity={0.55} />
        </mesh>
      ))}
      {[-5.6, 5.6].map((z) => (
        <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[center, 0.012, z]}>
          <planeGeometry args={[length, 0.16]} />
          <meshBasicMaterial color="#d9d7d0" transparent opacity={0.4} />
        </mesh>
      ))}

      {/* 건너편 가드레일과 가로등 */}
      <mesh position={[center, 0.62, -6.6]}>
        <boxGeometry args={[length, 0.28, 0.08]} />
        <meshStandardMaterial color="#5b6168" roughness={0.45} metalness={0.8} />
      </mesh>
      {lamps.map((x) => (
        <group key={x} position={[x, 0, -7]}>
          <mesh position={[0, 3.4, 0]}>
            <cylinderGeometry args={[0.07, 0.1, 6.8, 8]} />
            <meshStandardMaterial color="#2a2d31" roughness={0.6} metalness={0.6} />
          </mesh>
          <mesh position={[0, 6.75, 1.1]}>
            <boxGeometry args={[0.12, 0.1, 2.3]} />
            <meshStandardMaterial color="#2a2d31" roughness={0.6} metalness={0.6} />
          </mesh>
          <mesh position={[0, 6.66, 2.1]}>
            <boxGeometry args={[0.5, 0.08, 0.3]} />
            <meshStandardMaterial color="#fff1d6" emissive="#ffd9a0" emissiveIntensity={5} />
          </mesh>
          <sprite position={[0, 6.6, 2.1]} scale={[5.5, 5.5, 1]}>
            <spriteMaterial map={shared.glow} color="#ffcf8f" blending={THREE.AdditiveBlending} depthWrite={false} opacity={0.75} />
          </sprite>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 4.6]}>
            <planeGeometry args={[15, 10]} />
            <meshBasicMaterial map={shared.glow} color="#ffc98a" transparent opacity={0.16} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/** 제동 시작선, 좋은 등급 차가 멈추는 자리, 낮은 등급 차가 멈출 수 있는 구간. */
function Marks({ bandFrom, bandTo, open }: { bandFrom: number; bandTo: number; open: boolean }) {
  const post = (x: number, z: number, color: string, key: string) => (
    <group key={key} position={[x, 0, z]}>
      <mesh position={[0, 0.55, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 1.1, 8]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  );
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2.2, 0.014, 0]}>
        <planeGeometry args={[0.3, 9.6]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[BASE + 2.2, 0.014, 0]}>
        <planeGeometry args={[0.12, 9.6]} />
        <meshBasicMaterial color="#eceae4" transparent opacity={0.7} />
      </mesh>
      {post(BASE + 2.2, -5.2, "#eceae4", "a1")}
      {bandTo > bandFrom ? (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(bandFrom + bandTo) / 2 + 2.2, 0.018, LANE]}>
            <planeGeometry args={[bandTo - bandFrom, 3.5]} />
            <meshBasicMaterial color="#f2c230" transparent opacity={0.32} depthWrite={false} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[bandFrom + 2.2, 0.02, LANE]}>
            <planeGeometry args={[0.16, 3.5]} />
            <meshBasicMaterial color="#f2c230" />
          </mesh>
          {post(bandFrom + 2.2, LANE + 1.75, "#f2c230", "b1")}
          {open ? null : (
            <>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[bandTo + 2.2, 0.02, LANE]}>
                <planeGeometry args={[0.16, 3.5]} />
                <meshBasicMaterial color="#f2c230" />
              </mesh>
              {post(bandTo + 2.2, LANE + 1.75, "#f2c230", "b2")}
            </>
          )}
        </>
      ) : null}
    </>
  );
}

function Timeline({ clock, runId, loopAfter }: { clock: Clock; runId: number; loopAfter: number | null }) {
  const started = useRef<number | null>(null);
  useEffect(() => {
    started.current = null;
  }, [runId]);
  useFrame((state) => {
    if (started.current === null) started.current = state.clock.elapsedTime;
    clock.t = state.clock.elapsedTime - started.current;
    if (loopAfter !== null && clock.t > loopAfter) {
      started.current = state.clock.elapsedTime;
      clock.t = 0;
    }
  });
  return null;
}

const tmpPos = new THREE.Vector3();
const tmpTarget = new THREE.Vector3();

/** 달려올 때는 차 옆 낮은 자리에서 따라가고, 제동하는 동안 물러나 멈춘 자리 전체를 보여 준다. */
function Camera({
  view, far, clock, distA, distB, shift,
}: { view: "side" | "top"; far: number; clock: Clock; distA: number; distB: number; shift: number }) {
  const offsetKey = useRef("");
  const env = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(env);
    const tex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = tex;
    scene.environmentIntensity = 0.32;
    return () => {
      scene.environment = null;
      tex.dispose();
      pmrem.dispose();
    };
  }, [env, scene]);

  useFrame((state) => {
    const cam = state.camera as THREE.PerspectiveCamera;
    const { width, height } = state.size;
    const key = `${width}x${height}:${shift}`;
    if (key !== offsetKey.current) {
      offsetKey.current = key;
      if (shift > 0) cam.setViewOffset(width, height, -width * shift, 0, width, height);
      else cam.clearViewOffset();
    }
    // 밀어낸 만큼 쓸 수 있는 폭이 줄어든다.
    const aspect = (width / height) * (1 - 2 * shift);
    const fitFor = (from: number) => {
      const span = far - from + 3;
      return { center: (far + from) / 2, fit: span / 2 / (Math.tan((cam.fov * Math.PI) / 360) * aspect) };
    };

    if (view === "top") {
      const { center, fit } = fitFor(-5);
      cam.position.set(center, fit * 1.02, 0.01);
      cam.lookAt(center, 0, 0);
      return;
    }

    // 마지막에는 멈춘 자리 둘레만 가까이 잡는다.
    const { center, fit } = fitFor(BASE * 0.45);
    const t = clock.t;
    const lead = (positionAt(t, distA) + positionAt(t, distB)) / 2;
    const total = stopTime(distB);
    const u = Math.min(1, Math.max(0, (t - LEAD - total * 0.12) / (total * 0.88)));
    const k = u * u * (3 - 2 * u);
    const shake = t >= LEAD && u < 1 ? (1 - u) * 0.035 : 0;

    // 따라가는 자리 → 전체를 보는 자리
    tmpPos.set(lead - 7.5, 1.55, 8.4).lerp(new THREE.Vector3(center - 3, fit * 0.26, fit * 0.97), k);
    tmpTarget.set(lead + 3.5, 0.85, 0).lerp(new THREE.Vector3(center, 0.6, 0), k);
    tmpPos.y += Math.sin(t * 47) * shake;
    tmpPos.x += Math.sin(t * 31) * shake;
    cam.position.copy(tmpPos);
    cam.lookAt(tmpTarget);
  });
  return null;
}

export default function StopScene({ min, max, view, runId, hudA, hudB, finalB, loop, shift = 0 }: SceneProps) {
  // min과 max가 모두 0이면 같은 등급: 띠 없이 같은 자리에 세운다.
  const same = min === 0 && max === 0;
  const bandFrom = BASE * (1 + min);
  const bandTo = same ? BASE : BASE * (1 + (max ?? Math.max(min + 0.25, OPEN_CAP)));
  const worseStop = (bandFrom + bandTo) / 2;
  const far = (same ? BASE * 1.25 : bandTo) + 5;

  const clock = useMemo<Clock>(() => ({ t: 0 }), []);
  const base = useMemo(() => ({ glow: makeGlowTexture(), beam: makeBeamTexture(), car: makeCarGeometry() }), []);
  const [loaded, setLoaded] = useState<{ model: THREE.Object3D; ao: THREE.Texture | null } | null>(null);
  useEffect(() => {
    let alive = true;
    const draco = new DRACOLoader().setDecoderPath("/draco/");
    const loader = new GLTFLoader().setDRACOLoader(draco);
    loader.load(
      "/models/ferrari.glb",
      (gltf) => {
        const model = gltf.scene.children[0];
        new THREE.TextureLoader().load(
          "/models/ferrari_ao.png",
          (ao) => alive && setLoaded({ model, ao }),
          undefined,
          () => alive && setLoaded({ model, ao: null }),
        );
      },
      undefined,
      () => {
        // 받지 못하면 코드로 만든 차를 그대로 쓴다.
      },
    );
    return () => {
      alive = false;
      draco.dispose();
    };
  }, []);
  const shared = useMemo<Shared>(
    () => ({ ...base, model: loaded?.model ?? null, ao: loaded?.ao ?? null }),
    [base, loaded],
  );
  useEffect(
    () => () => {
      base.glow.dispose();
      base.beam.dispose();
      base.car.body.dispose();
      base.car.cabin.dispose();
      base.car.roof.dispose();
    },
    [base],
  );

  return (
    <Canvas dpr={[1, 1.75]} camera={{ fov: 46, near: 0.1, far: 260 }} gl={{ antialias: true }}>
      <color attach="background" args={["#0a0c10"]} />
      <fog attach="fog" args={["#0a0c10", 38, 120]} />
      <hemisphereLight args={["#7f93b0", "#0b0c0f", 0.7]} />
      <directionalLight position={[-12, 16, 10]} intensity={1.3} color="#c7d6f2" />
      <directionalLight position={[20, 8, -12]} intensity={0.9} color="#ffcf8f" />

      <Timeline clock={clock} runId={runId} loopAfter={loop ? LEAD + stopTime(worseStop) + 4.5 : null} />
      <Camera view={view} far={far} clock={clock} distA={BASE} distB={worseStop} shift={shift} />
      <Road shared={shared} />
      <Marks bandFrom={bandFrom} bandTo={bandTo} open={max === null} />
      <Car paint="#e9eaec" lane={-LANE} distance={BASE} clock={clock} shared={shared} hud={hudA} />
      <Car paint="#f2c230" lane={LANE} distance={worseStop} clock={clock} shared={shared} hud={hudB} finalText={finalB} />
      <Rain />
    </Canvas>
  );
}
