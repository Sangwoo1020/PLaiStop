"use client";

/* eslint-disable react-hooks/immutability -- three.js 객체와 입자 버퍼는 매 프레임 직접 고쳐 쓰는 것이 정상이다 */

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { CAR_MODEL_URL } from "@/lib/assets";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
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
  /** 장면을 화면 왼쪽으로 미는 비율(오른쪽에 수치판이 얹힐 때). */
  shift?: number;
  /** 장면을 화면 위쪽으로 미는 비율(아래쪽에 글이 얹힐 때). */
  lift?: number;
  /** 차 모델을 받아 첫 그림을 그렸다. */
  onReady?: () => void;
  /** 직접 밟기: 신호를 보고 사용자가 제동 시점을 정한다. */
  drive?: boolean;
  /** 값이 바뀌면 브레이크를 밟은 것으로 본다. */
  brakeTick?: number;
  onResult?: (r: DriveResult) => void;
  /** 밟지 않아 장면이 스스로 제동을 시작했다. */
  onAutoBrake?: () => void;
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

/**
 * 장면의 시계. start에서 등속으로 달리다 tb 초에 제동을 시작한다.
 * 자동 재생은 tb가 정해져 있고, 직접 밟기에서는 밟을 때까지 Infinity다.
 */
type Clock = { t: number; start: number; tb: number; yellowAt: number; redAt: number; auto: boolean };

const AUTO_PLAN = { start: -LEAD * SPEED, tb: LEAD, yellowAt: LEAD - 0.85, redAt: LEAD + 0.2, auto: true };
const DRIVE_START = -62;

function stopTime(distance: number) {
  return (2 * distance) / SPEED;
}

/** 제동을 시작한 자리. */
function brakeX(c: Clock) {
  return c.start + SPEED * c.tb;
}

/** 등속으로 오다가 제동을 시작한 자리에서 일정하게 감속해 distance만큼 더 가서 멈춘다. */
function positionAt(c: Clock, distance: number) {
  if (c.t < c.tb) return c.start + SPEED * c.t;
  const b = Math.min(c.t - c.tb, stopTime(distance));
  return brakeX(c) + SPEED * b - (SPEED * SPEED * b * b) / (4 * distance);
}

function speedAt(c: Clock, distance: number) {
  if (c.t < c.tb) return SPEED;
  return Math.max(0, SPEED * (1 - (c.t - c.tb) / stopTime(distance)));
}

export type DriveResult = {
  /** 노란불이 켜진 뒤 밟기까지 걸린 초. 음수면 켜지기 전에 밟았다. */
  reaction: number;
  /** 밟지 않아 자동으로 제동했다. */
  auto: boolean;
  /** 좋은 등급 차가 정지선을 넘었다. */
  betterOver: boolean;
  /** 낮은 등급 차가 멈출 수 있는 구간이 정지선의 어느 쪽인가. */
  band: "before" | "straddle" | "over";
};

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
function makeRig(model: THREE.Object3D, paint: string, accent: string): Rig {
  const car = model.clone(true);
  // 젖은 유광 도장: 맑은 칠이 두껍게 올라가 거리의 불빛이 그대로 비친다.
  const bodyPaint = new THREE.MeshPhysicalMaterial({
    color: paint, metalness: 0.62, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.9,
  });
  // 아래쪽 판과 지붕은 유광 검정, 휠은 검은 크롬.
  const blackout = new THREE.MeshPhysicalMaterial({ color: "#08090b", metalness: 0.7, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.6 });
  const rimDark = new THREE.MeshPhysicalMaterial({ color: "#0c0d10", metalness: 1, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 2 });
  const rimCut = new THREE.MeshStandardMaterial({ color: "#d4d7dc", metalness: 1, roughness: 0.2, envMapIntensity: 2 });
  const glass = new THREE.MeshPhysicalMaterial({ color: "#05070a", metalness: 0.6, roughness: 0.03, transparent: true, opacity: 0.96, envMapIntensity: 2.4 });
  const rubber = new THREE.MeshStandardMaterial({ color: "#0b0b0d", metalness: 0, roughness: 0.8 });
  const caliper = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.35, metalness: 0.3, roughness: 0.35 });
  const lamp = new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#eaf2ff", emissiveIntensity: 9 });
  const signal = new THREE.MeshStandardMaterial({ color: "#2a1406", emissive: "#ff8a1f", emissiveIntensity: 0.6 });
  const brake = new THREE.MeshStandardMaterial({ color: "#3a0606", emissive: "#ff1a0d", emissiveIntensity: 0.6 });
  const byMaterial: Record<string, THREE.Material> = {
    "Paint 1 Carmine": bodyPaint,
    "Paint 2 Carmine": blackout,
    Rim1: rimDark,
    Rim2: rimCut,
    Mirror: rimCut,
    Glass: glass,
    Tireside: rubber,
    Tiretread: rubber,
    Brake: caliper,
    Headlight: lamp,
    Signallight: signal,
    Brakelight: brake,
  };
  const swap = (m: THREE.Material) => byMaterial[m.name] ?? m;
  car.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  });

  // 모델의 바퀴는 제각각 돌아가 있고 앞바퀴는 꺾여 있다. 똑바로 세운 뒤 굴린다.
  const wheels = ["WheelFrontL", "WheelFrontR", "WheelRearL", "WheelRearR"]
    .map((n) => car.getObjectByName(n))
    .filter((o): o is THREE.Object3D => Boolean(o));
  const line = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 2.6 });
  for (const w of wheels) {
    w.quaternion.identity();
    // 림 바깥쪽에 두른 색 줄.
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.262, 0.007, 8, 48), line);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = w.name.endsWith("L") ? 0.118 : -0.118;
    w.add(ring);
  }

  // 덧붙인 부품: 카본 리어 윙, 옆과 뒤 아래쪽의 빛줄, 굵은 후미등 띠.
  const add = (geo: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, tilt = 0) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.rotation.x = tilt;
    car.add(m);
  };
  add(new THREE.BoxGeometry(1.74, 0.026, 0.3), blackout, 0, 1.235, -1.74, 0.14);
  add(new THREE.BoxGeometry(1.74, 0.012, 0.02), line, 0, 1.262, -1.885, 0.14);
  for (const side of [-1, 1]) {
    add(new THREE.BoxGeometry(0.035, 0.26, 0.16), blackout, side * 0.52, 1.1, -1.7, -0.25);
    add(new THREE.BoxGeometry(0.022, 0.15, 0.36), blackout, side * 0.88, 1.235, -1.74, 0.14);
    add(new THREE.BoxGeometry(0.014, 0.014, 1.9), line, side * 1.105, 0.15, -0.05);
  }
  add(new THREE.BoxGeometry(1.5, 0.014, 0.014), line, 0, 0.2, -1.945);
  add(new THREE.BoxGeometry(1.5, 0.014, 0.014), line, 0, 0.145, 2.4);
  add(new THREE.BoxGeometry(1.5, 0.03, 0.05), brake, 0, 0.965, -1.6);

  // 모델은 앞이 +Z를 보고, 앞뒤 바퀴의 가운데가 원점에서 조금 벗어나 있다.
  car.position.set(0, -0.02, -0.086);
  const root = new THREE.Group();
  root.add(car);
  root.rotation.y = Math.PI / 2;
  return { root, wheels, brake };
}
const SPRAY_COUNT = 700;

function Car({
  paint, accent, lane, distance, clock, shared, hud, finalText,
}: {
  paint: string;
  /** 브레이크 캘리퍼와 차 아래 불빛의 색. */
  accent: string;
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
  const rig = useMemo(
    () => (shared.model ? makeRig(shared.model, paint, accent) : null),
    [shared.model, paint, accent],
  );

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
    const x = positionAt(clock, distance);
    const v = speedAt(clock, distance);
    const pressed = t >= clock.tb;
    const bx = pressed ? brakeX(clock) : 0;
    const rel = pressed ? x - bx : -1;
    const ratio = v / SPEED;
    const braking = pressed && v > 0;

    if (group.current) group.current.position.x = x;
    for (const w of wheels.current) if (w) w.rotation.z = -x / WHEEL_R;
    if (rig) for (const w of rig.wheels) w.rotation.x = x / 0.36;

    // 제동하면 앞이 숙고, 멈추는 순간 뒤로 한 번 흔들린다.
    if (body.current) {
      const sinceStop = t - clock.tb - stopTime(distance);
      const target = braking ? -0.03 : sinceStop > 0 ? 0.018 * Math.exp(-sinceStop * 5) * Math.cos(sinceStop * 14) : 0;
      body.current.rotation.z += (target - body.current.rotation.z) * Math.min(1, delta * 9);
    }
    const lamp = pressed ? 1 : 0;
    if (tail.current) tail.current.emissiveIntensity = 1.2 + lamp * 7;
    if (rig?.brake) rig.brake.emissiveIntensity = 0.6 + lamp * 6;
    if (tailGlow.current) tailGlow.current.opacity = 0.25 + lamp * 0.65;

    // 제동을 시작한 선부터 지나온 자리에 남는 물길.
    const trail = pressed ? x + WHEEL_X - bx : 0;
    for (const m of trails.current) {
      if (!m) continue;
      m.visible = trail > 0.1;
      m.scale.x = Math.max(trail, 0.1);
      m.position.x = bx + trail / 2;
    }

    // 물보라: 달릴 때는 뒤로 날리고, 제동 중에는 앞바퀴에서 앞으로 크게 튄다.
    const s = spray;
    s.debt += delta * ratio * (braking ? 700 : 320);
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
      const k = (s.life[i] / s.span[i]) * 0.2;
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
      const stopped = pressed && v <= 0;
      const text = rel < 0 ? "0" : stopped && finalText ? finalText : String(Math.round((rel / BASE) * 100));
      if (text !== lastHud.current) {
        lastHud.current = text;
        hud.current.textContent = text;
      }
      // 수치판의 막대. 전체 폭이 100의 1.6배.
      hud.current.parentElement?.style.setProperty("--p", `${Math.min(1, Math.max(0, rel / BASE / 1.6)) * 100}%`);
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
          <sprite position={[rig ? -1.75 : -2.35, rig ? 0.98 : 0.88, 0]} scale={rig ? [3.2, 0.9, 1] : [2.6, 1.1, 1]}>
            <spriteMaterial ref={tailGlow} map={shared.glow} color="#ff2a14" blending={THREE.AdditiveBlending} depthWrite={false} opacity={0.25} />
          </sprite>
          {[-1, 1].map((side) => (
            <sprite key={side} position={[rig ? 2.16 : 2.25, rig ? 0.66 : 0.75, side * (rig ? 0.7 : 0.62)]} scale={[1.3, 1.3, 1]}>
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

        {/* 차 아래에서 젖은 길로 번지는 불빛 */}
        {rig ? (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.035, 0]} renderOrder={3}>
            <planeGeometry args={[6.4, 3.3]} />
            <meshBasicMaterial map={shared.glow} color={accent} transparent opacity={0.42} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
        ) : null}
        {/* 젖은 노면에 비치는 전조등과 후미등 */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[8.2, 0.03, 0]}>
          <planeGeometry args={[12, 4.2]} />
          <meshBasicMaterial map={shared.beam} color="#dbe6ff" transparent opacity={0.46} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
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
        <pointsMaterial map={shared.glow} size={0.7} vertexColors transparent blending={THREE.AdditiveBlending} depthWrite={false} />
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

const STOP_X = BASE + 2.9; // 정지선. 좋은 등급 차의 앞이 멈추는 자리 바로 앞.
const CROSS_LEN = 4.6;

/** 불 켜진 창이 흩어진 건물 벽. */
function makeWindowTexture(seed: number) {
  const rand = seeded(seed);
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, 64, 128);
  const tones = ["#ffd9a0", "#ffe8c4", "#bcd2ff", "#ffc37a"];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 6; x++) {
      const r = rand();
      if (r < 0.58) continue;
      g.globalAlpha = 0.35 + rand() * 0.65;
      g.fillStyle = tones[Math.floor(rand() * tones.length)];
      g.fillRect(x * 10.6 + 2.5, y * 8 + 2, 6, 4.4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

/** 1층 가게 유리. */
function makeShopTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, "#ffe2b0");
  grad.addColorStop(1, "#c98a3c");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = "#0b0c0e";
  for (let x = 0; x <= 128; x += 32) g.fillRect(x - 2, 0, 4, 64);
  g.fillRect(0, 0, 128, 5);
  g.fillRect(0, 54, 128, 10);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function makeSignTexture(text: string, color: string) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 80;
  const g = c.getContext("2d")!;
  g.fillStyle = "#07080a";
  g.fillRect(0, 0, 256, 80);
  g.strokeStyle = color;
  g.lineWidth = 4;
  g.strokeRect(5, 5, 246, 70);
  g.fillStyle = color;
  g.font = '700 46px "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 128, 43);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const SIGNS: [string, string][] = [
  ["타이어", "#ffd23c"],
  ["24시", "#ff5a4a"],
  ["카센터", "#7dffb0"],
  ["편의점", "#ffffff"],
  ["약국", "#7dffb0"],
  ["분식", "#ff8a3c"],
  ["세차", "#8fd4ff"],
  ["커피", "#ffcf8f"],
];

type Building = { x: number; w: number; h: number; d: number; tex: number; sign: number | null };

function layoutBuildings(from: number, to: number, seed: number, skip?: [number, number]) {
  const rand = seeded(seed);
  const list: Building[] = [];
  let x = from;
  while (x < to) {
    const w = 8 + rand() * 7;
    const b: Building = {
      x: x + w / 2,
      w: w - 0.5,
      h: 11 + rand() * 22,
      d: 9 + rand() * 4,
      tex: Math.floor(rand() * 4),
      sign: rand() < 0.75 ? Math.floor(rand() * SIGNS.length) : null,
    };
    if (!skip || b.x + w / 2 < skip[0] || b.x - w / 2 > skip[1]) list.push(b);
    x += w;
  }
  return list;
}

function Signal({ clock, shared }: { clock: Clock; shared: Shared }) {
  const lamps = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const glow = useRef<THREE.SpriteMaterial>(null);
  const pool = useRef<THREE.MeshBasicMaterial>(null);
  const colors = useMemo(() => ["#ff2a1a", "#ffb400", "#2bff8a"].map((c) => new THREE.Color(c)), []);
  const off = useMemo(() => new THREE.Color("#141414"), []);

  useFrame(() => {
    // 초록으로 오다가 제동 직전에 노랑, 곧 빨강.
    const t = clock.t;
    const on = t < clock.yellowAt ? 2 : t < clock.redAt ? 1 : 0;
    lamps.current.forEach((m, i) => m?.color.copy(i === on ? colors[i] : off));
    glow.current?.color.copy(colors[on]);
    pool.current?.color.copy(colors[on]);
  });

  // 가로형 신호등: 운전자가 볼 때 왼쪽부터 빨강, 노랑, 초록.
  return (
    <group position={[STOP_X + CROSS_LEN + 1.6, 0, -6.9]}>
      <mesh position={[0, 3.3, 0]}>
        <cylinderGeometry args={[0.11, 0.14, 6.6, 10]} />
        <meshStandardMaterial color="#2a2d31" roughness={0.6} metalness={0.6} />
      </mesh>
      <mesh position={[0, 6.45, 3.6]}>
        <boxGeometry args={[0.14, 0.14, 7.4]} />
        <meshStandardMaterial color="#2a2d31" roughness={0.6} metalness={0.6} />
      </mesh>
      <group position={[-0.12, 6.05, 5.6]}>
        <mesh>
          <boxGeometry args={[0.3, 0.62, 1.9]} />
          <meshStandardMaterial color="#0b0c0e" roughness={0.7} />
        </mesh>
        {[0.6, 0, -0.6].map((z, i) => (
          <mesh key={i} position={[-0.16, 0, z]} rotation={[0, -Math.PI / 2, 0]}>
            <circleGeometry args={[0.2, 20]} />
            <meshBasicMaterial ref={(m) => { lamps.current[i] = m; }} color="#141414" toneMapped={false} />
          </mesh>
        ))}
        <sprite position={[-0.5, 0, 0]} scale={[3.4, 3.4, 1]}>
          <spriteMaterial ref={glow} map={shared.glow} blending={THREE.AdditiveBlending} depthWrite={false} opacity={0.8} />
        </sprite>
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-5, 0.024, 6.4]}>
        <planeGeometry args={[16, 11]} />
        <meshBasicMaterial ref={pool} map={shared.glow} transparent opacity={0.2} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  );
}

function Road({ shared, clock }: { shared: Shared; clock: Clock }) {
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

  const city = useMemo(() => {
    const cross: [number, number] = [STOP_X + CROSS_LEN + 3, STOP_X + CROSS_LEN + 15];
    return {
      cross,
      windows: [3, 17, 29, 41].map(makeWindowTexture),
      shop: makeShopTexture(),
      signs: SIGNS.map(([text, color]) => makeSignTexture(text, color)),
      farSide: layoutBuildings(ROAD_FROM - 4, ROAD_TO, 5, cross),
      // 카메라가 서는 쪽은 멈추는 자리 둘레를 비워 둔다.
      nearSide: layoutBuildings(ROAD_FROM - 4, -66, 9),
    };
  }, []);
  useEffect(
    () => () => {
      city.windows.forEach((t) => t.dispose());
      city.shop.dispose();
      city.signs.forEach((t) => t.dispose());
    },
    [city],
  );
  const wallMaps = useMemo(() => {
    const make = (b: Building) => {
      const t = city.windows[b.tex].clone();
      t.repeat.set(Math.max(1, Math.round(b.w / 5)), Math.max(1, Math.round(b.h / 12)));
      t.needsUpdate = true;
      return t;
    };
    return { far: city.farSide.map(make), near: city.nearSide.map(make) };
  }, [city]);
  useEffect(
    () => () => {
      wallMaps.far.forEach((t) => t.dispose());
      wallMaps.near.forEach((t) => t.dispose());
    },
    [wallMaps],
  );

  const lamps = useMemo(() => Array.from({ length: 12 }, (_, i) => -62 + i * 15).filter((x) => x < city.cross[0] - 2 || x > city.cross[1] + 2), [city]);
  const dashes = useMemo(() => Array.from({ length: 36 }, (_, i) => ROAD_FROM + 2 + i * 5).filter((x) => x < STOP_X - 3 || x > STOP_X + CROSS_LEN + 3), []);
  const stripes = useMemo(() => Array.from({ length: 10 }, (_, i) => -4.95 + i * 1.1), []);

  const block = (b: Building, i: number, side: 1 | -1, maps: THREE.Texture[]) => (
    <group key={`${side}${i}`} position={[b.x, 0, side * (9.2 + b.d / 2)]}>
      <mesh position={[0, b.h / 2, 0]}>
        <boxGeometry args={[b.w, b.h, b.d]} />
        <meshStandardMaterial color="#101216" roughness={0.75} metalness={0.2} emissive="#ffffff" emissiveMap={maps[i]} emissiveIntensity={0.85} />
      </mesh>
      {/* 1층 가게와 간판 */}
      <mesh position={[0, 1.65, -side * (b.d / 2 + 0.03)]} rotation={[0, side === 1 ? Math.PI : 0, 0]}>
        <planeGeometry args={[b.w - 0.8, 2.9]} />
        <meshBasicMaterial map={city.shop} color="#6e5233" toneMapped={false} />
      </mesh>
      {b.sign === null ? null : (
        <mesh position={[0, 4.1, -side * (b.d / 2 + 0.12)]} rotation={[0, side === 1 ? Math.PI : 0, 0]}>
          <planeGeometry args={[Math.min(b.w - 1.5, 5.4), 1.5]} />
          <meshBasicMaterial map={city.signs[b.sign]} color="#ffffff" toneMapped={false} />
        </mesh>
      )}
    </group>
  );

  return (
    <>
      <primitive object={mirror} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[center, 0.006, 0]}>
        <planeGeometry args={[length, 12]} />
        <meshStandardMaterial color="#15181c" roughness={0.55} metalness={0.2} transparent opacity={0.78} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[center, -0.02, 0]}>
        <planeGeometry args={[length + 80, 200]} />
        <meshStandardMaterial color="#050608" roughness={1} />
      </mesh>

      {/* 인도 */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[center, 0.09, side * 7.6]}>
          <boxGeometry args={[length, 0.18, 3.2]} />
          <meshStandardMaterial color="#1d2024" roughness={0.6} metalness={0.25} />
        </mesh>
      ))}

      {dashes.map((x) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.012, 0]}>
          <planeGeometry args={[2.4, 0.15]} />
          <meshBasicMaterial color="#d9d7d0" transparent opacity={0.55} />
        </mesh>
      ))}

      {/* 정지선과 횡단보도 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[STOP_X, 0.014, 0]}>
        <planeGeometry args={[0.5, 11.6]} />
        <meshBasicMaterial color="#b9b7b1" />
      </mesh>
      {stripes.map((z) => (
        <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[STOP_X + 1 + CROSS_LEN / 2, 0.013, z]}>
          <planeGeometry args={[CROSS_LEN, 0.6]} />
          <meshBasicMaterial color="#aeaca6" transparent opacity={0.8} />
        </mesh>
      ))}
      <Signal clock={clock} shared={shared} />

      {city.farSide.map((b, i) => block(b, i, -1, wallMaps.far))}
      {city.nearSide.map((b, i) => block(b, i, 1, wallMaps.near))}

      {lamps.map((x) => (
        <group key={x} position={[x, 0, -6.4]}>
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
            <meshBasicMaterial color="#ffe0b0" toneMapped={false} />
          </mesh>
          <sprite position={[0, 6.6, 2.1]} scale={[5, 5, 1]}>
            <spriteMaterial map={shared.glow} color="#ffcf8f" blending={THREE.AdditiveBlending} depthWrite={false} opacity={0.6} />
          </sprite>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 4.6]}>
            <planeGeometry args={[15, 10]} />
            <meshBasicMaterial map={shared.glow} color="#ffc98a" transparent opacity={0.14} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/** 제동을 시작한 자리와, 낮은 등급 차가 멈출 수 있는 구간. */
function Marks({ bandFrom, bandTo, open, clock }: { bandFrom: number; bandTo: number; open: boolean; clock: Clock }) {
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!group.current) return;
    const pressed = clock.t >= clock.tb;
    group.current.visible = pressed;
    if (pressed) group.current.position.x = brakeX(clock);
  });
  const edge = (x: number, key: string) => (
    <group key={key}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.021, LANE]}>
        <planeGeometry args={[0.16, 3.6]} />
        <meshBasicMaterial color="#ffd23c" toneMapped={false} />
      </mesh>
      <mesh position={[x, 0.6, LANE + 1.8]}>
        <cylinderGeometry args={[0.035, 0.035, 1.2, 8]} />
        <meshBasicMaterial color="#ffd23c" toneMapped={false} />
      </mesh>
    </group>
  );
  return (
    <group ref={group} visible={false}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2.2, 0.014, 0]}>
        <planeGeometry args={[0.1, 11.6]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.35} />
      </mesh>
      {bandTo > bandFrom ? (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(bandFrom + bandTo) / 2 + 2.2, 0.019, LANE]}>
            <planeGeometry args={[bandTo - bandFrom, 3.6]} />
            <meshBasicMaterial color="#f2c230" transparent opacity={0.34} depthWrite={false} />
          </mesh>
          {edge(bandFrom + 2.2, "from")}
          {open ? null : edge(bandTo + 2.2, "to")}
        </>
      ) : null}
    </group>
  );
}

/** 밝은 곳이 번져 보이게 한다(가로등, 간판, 신호등, 브레이크등). */
function Effects() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const composer = useMemo(() => {
    const c = new EffectComposer(gl);
    c.addPass(new RenderPass(scene, camera));
    c.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.65, 0.9));
    c.addPass(new OutputPass());
    return c;
  }, [gl, scene, camera]);
  useEffect(() => {
    composer.setPixelRatio(gl.getPixelRatio());
    composer.setSize(size.width, size.height);
  }, [composer, gl, size]);
  useEffect(() => () => composer.dispose(), [composer]);
  useFrame(() => composer.render(), 1);
  return null;
}

function Timeline({
  clock, runId, loopAfter, drive, brakeTick, bandFrom, bandTo, settle, onResult, onAutoBrake,
}: {
  clock: Clock;
  runId: number;
  loopAfter: number | null;
  drive: boolean;
  brakeTick: number;
  bandFrom: number;
  bandTo: number;
  /** 제동을 시작한 뒤 두 차가 모두 멈출 때까지 걸리는 초. */
  settle: number;
  onResult?: (r: DriveResult) => void;
  onAutoBrake?: () => void;
}) {
  const started = useRef<number | null>(null);
  const reported = useRef(false);
  const lastTick = useRef(brakeTick);

  useEffect(() => {
    started.current = null;
    reported.current = false;
    Object.assign(clock, AUTO_PLAN, { t: 0 });
    if (drive) {
      const yellowAt = 1.1 + Math.random() * 1.1;
      Object.assign(clock, { start: DRIVE_START, tb: Infinity, yellowAt, redAt: yellowAt + 1, auto: false });
    }
  }, [clock, runId, drive]);

  useEffect(() => {
    if (brakeTick === lastTick.current) return;
    lastTick.current = brakeTick;
    if (drive && clock.tb === Infinity && started.current !== null) clock.tb = clock.t;
  }, [brakeTick, drive, clock]);

  useFrame((state) => {
    if (started.current === null) started.current = state.clock.elapsedTime;
    clock.t = state.clock.elapsedTime - started.current;
    if (loopAfter !== null && !drive && clock.t > loopAfter) {
      started.current = state.clock.elapsedTime;
      clock.t = 0;
    }
    if (!drive) return;
    // 끝까지 밟지 않으면 횡단보도를 지난 곳에서 자동으로 제동한다.
    if (clock.tb === Infinity && clock.start + SPEED * clock.t > STOP_X + 8) {
      clock.tb = clock.t;
      clock.auto = true;
      onAutoBrake?.();
    }
    if (!reported.current && clock.t > clock.tb + settle + 0.3) {
      reported.current = true;
      const bx = brakeX(clock);
      const line = STOP_X + 0.25;
      const nose = 2.2;
      const from = bx + bandFrom + nose;
      const to = bx + bandTo + nose;
      onResult?.({
        reaction: clock.tb - clock.yellowAt,
        auto: clock.auto,
        betterOver: bx + BASE + nose > line,
        band: to <= line ? "before" : from > line ? "over" : "straddle",
      });
    }
  });
  return null;
}

const tmpPos = new THREE.Vector3();
const tmpTarget = new THREE.Vector3();

/** 달려올 때는 차 옆 낮은 자리에서 따라가고, 제동하는 동안 물러나 멈춘 자리 전체를 보여 준다. */
const endPos = new THREE.Vector3();
const endTarget = new THREE.Vector3();

function Camera({
  view, far, clock, distA, distB, shift, lift,
}: { view: "side" | "top"; far: number; clock: Clock; distA: number; distB: number; shift: number; lift: number }) {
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
    // 달리는 동안은 글과 수치판 사이(가운데)에, 멈춘 뒤에는 글 위쪽(왼쪽 위)에 차가 오도록 화면을 민다.
    const place = (k: number) => {
      const ox = shift > 0 ? THREE.MathUtils.lerp(-0.1, shift, k) : 0;
      const oy = lift * k;
      const key = `${width}x${height}:${ox.toFixed(4)}:${oy.toFixed(4)}`;
      if (key === offsetKey.current) return;
      offsetKey.current = key;
      if (ox !== 0 || oy !== 0) cam.setViewOffset(width, height, width * ox, height * oy, width, height);
      else cam.clearViewOffset();
    };
    // 밀어낸 만큼 쓸 수 있는 폭이 줄어든다.
    const aspect = (width / height) * (1 - 2 * shift);
    // 직접 밟은 경우 멈추는 자리가 밟은 자리만큼 옮겨 간다.
    const moved = clock.t >= clock.tb ? brakeX(clock) : 0;
    const fitFor = (from: number) => {
      const span = far - from + 3;
      return { center: moved + (far + from) / 2, fit: span / 2 / (Math.tan((cam.fov * Math.PI) / 360) * aspect) };
    };

    if (view === "top") {
      place(1);
      const { center, fit } = fitFor(-5);
      cam.position.set(center, fit * 1.02, 0.01);
      cam.lookAt(center, 0, 0);
      return;
    }

    // 마지막에는 멈춘 자리 둘레만 가까이 잡는다.
    const { center, fit } = fitFor(BASE * 0.45);
    const t = clock.t;
    const lead = (positionAt(clock, distA) + positionAt(clock, distB)) / 2;
    const total = stopTime(distB);
    const u = Math.min(1, Math.max(0, (t - clock.tb - total * 0.12) / (total * 0.88)));
    const k = u * u * (3 - 2 * u);
    place(k);
    const shake = t >= clock.tb && u < 1 ? (1 - u) * 0.035 : 0;

    // 따라가는 자리 → 전체를 보는 자리
    if (width / height < 1.15) {
      // 세로로 긴 화면: 옆에서 다 담으면 차가 너무 작아지므로, 멈춘 자리 앞쪽에서 두 차를 비스듬히 돌아본다.
      const ahead = Math.max(distA, distB) + moved;
      const mid = (distA + distB) / 2 + moved;
      tmpPos.set(lead - 10.5, 2.6, 4.2).lerp(endPos.set(ahead + 8.5, 3.3, 7.4), k);
      tmpTarget.set(lead + 9, 1.2, -2.6).lerp(endTarget.set(mid - 1.5, 0.5, -0.4), k);
    } else {
      tmpPos.set(lead - 10.5, 2.6, 4.2).lerp(endPos.set(center - 3, fit * 0.26, fit * 0.97), k);
      tmpTarget.set(lead + 9, 1.2, -2.6).lerp(endTarget.set(center, 0.6, 0), k);
    }
    tmpPos.y += Math.sin(t * 47) * shake;
    tmpPos.x += Math.sin(t * 31) * shake;
    cam.position.copy(tmpPos);
    cam.lookAt(tmpTarget);
  });
  return null;
}

let carModel: Promise<THREE.Object3D | null> | null = null;

/**
 * 차 모델을 한 번만 받아 풀어 둔다. 화면을 옮겨 다녀도 다시 받거나 풀지 않는다.
 * 받지 못하면 null을 돌려주고, 그때는 코드로 만든 차를 쓴다.
 */
export function loadCarModel(): Promise<THREE.Object3D | null> {
  carModel ??= new Promise((resolve) => {
    // 너무 오래 걸리면 기다리지 않고 코드로 만든 차로 시작한다.
    window.setTimeout(() => resolve(null), 15_000);
    const draco = new DRACOLoader().setDecoderPath("/draco/");
    new GLTFLoader().setDRACOLoader(draco).load(
      CAR_MODEL_URL,
      (gltf) => {
        draco.dispose();
        resolve(gltf.scene);
      },
      undefined,
      () => {
        draco.dispose();
        carModel = null;
        resolve(null);
      },
    );
  });
  return carModel;
}

/** 첫 그림이 그려지면 한 번 알린다. */
function Ready({ onReady }: { onReady?: () => void }) {
  const frames = useRef(0);
  useFrame(() => {
    // 모델을 넣은 첫 그림은 셰이더를 만드느라 끊기므로 한 장 더 그린 뒤에 알린다.
    frames.current += 1;
    if (frames.current === 3) onReady?.();
  });
  return null;
}

export default function StopScene({
  min, max, view, runId, hudA, hudB, finalB, loop, shift = 0, lift = 0, drive = false, brakeTick = 0, onResult, onAutoBrake, onReady,
}: SceneProps) {
  // min과 max가 모두 0이면 같은 등급: 띠 없이 같은 자리에 세운다.
  const same = min === 0 && max === 0;
  const bandFrom = BASE * (1 + min);
  const bandTo = same ? BASE : BASE * (1 + (max ?? Math.max(min + 0.25, OPEN_CAP)));
  const worseStop = (bandFrom + bandTo) / 2;
  const far = (same ? BASE * 1.25 : bandTo) + 5;

  const clock = useMemo<Clock>(() => ({ t: 0, ...AUTO_PLAN }), []);
  const base = useMemo(() => ({ glow: makeGlowTexture(), beam: makeBeamTexture(), car: makeCarGeometry() }), []);
  const [model, setModel] = useState<THREE.Object3D | null>(null);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    let alive = true;
    loadCarModel().then((m) => {
      if (!alive) return;
      setModel(m);
      setSettled(true);
    });
    return () => {
      alive = false;
    };
  }, []);
  const shared = useMemo<Shared>(
    () => ({ ...base, model }),
    [base, model],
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

  // 모델을 푸는 동안에는 그리지 않는다. 보이지 않는 장면을 그리느라 모델 준비가 늦어지기 때문이다.
  return (
    <Canvas frameloop={settled ? "always" : "never"} dpr={[1, 1.5]} camera={{ fov: 46, near: 0.1, far: 260 }} gl={{ antialias: true }}>
      <color attach="background" args={["#0a0c10"]} />
      <fog attach="fog" args={["#0a0c10", 45, 150]} />
      <hemisphereLight args={["#7f93b0", "#0b0c0f", 0.7]} />
      <directionalLight position={[-12, 16, 10]} intensity={1.3} color="#c7d6f2" />
      <directionalLight position={[20, 8, -12]} intensity={0.9} color="#ffcf8f" />

      <Timeline
        clock={clock}
        runId={runId}
        loopAfter={loop ? LEAD + stopTime(worseStop) + 4.5 : null}
        drive={drive}
        brakeTick={brakeTick}
        bandFrom={bandFrom}
        bandTo={max === null ? Infinity : bandTo}
        settle={stopTime(worseStop)}
        onResult={onResult}
        onAutoBrake={onAutoBrake}
      />
      <Camera view={view} far={far} clock={clock} distA={BASE} distB={worseStop} shift={shift} lift={lift} />
      <Road shared={shared} clock={clock} />
      <Marks bandFrom={bandFrom} bandTo={bandTo} open={max === null} clock={clock} />
      {settled ? <Ready onReady={onReady} /> : null}
      <Car paint="#f4f5f7" accent="#f2c230" lane={-LANE} distance={BASE} clock={clock} shared={shared} hud={hudA} />
      <Car paint="#f2c230" accent="#ff3b1f" lane={LANE} distance={worseStop} clock={clock} shared={shared} hud={hudB} finalText={finalB} />
      <Rain />
      <Effects />
    </Canvas>
  );
}
