"use client";

/* eslint-disable react-hooks/immutability -- three.js 객체와 버퍼는 매 프레임 직접 고쳐 쓴다. */

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** 타이어 단면을 이루는 점의 수: 옆면, 접지면, 반대쪽 옆면. 그림(텍스처)의 세로 띠가 이 비율을 따른다. */
const SIDE = 12;
const TREAD = 40;
const TOTAL = SIDE * 2 + TREAD;
const RADIUS = 1;
const HALF_W = 0.3;
const GROUND = -RADIUS;

/** 단면: 림 쪽 비드에서 옆면을 지나 접지면을 건너 반대쪽 비드까지. 접지면에는 세로 홈 네 줄. */
function makeProfile() {
  const pts: THREE.Vector2[] = [];
  const side = (k: number, sign: number) => {
    // k: 0(비드) → 1(어깨)
    const r = 0.6 + (0.965 - 0.6) * k;
    const bulge = Math.sin(Math.PI * Math.min(1, k * 1.08)) * 0.045;
    const y = sign * (HALF_W - 0.035 + bulge + (k > 0.86 ? -(k - 0.86) * 0.25 : 0));
    return new THREE.Vector2(r, y);
  };
  for (let i = 0; i < SIDE; i++) pts.push(side(i / (SIDE - 1), -1));
  const grooves = [-0.155, -0.052, 0.052, 0.155];
  for (let i = 0; i < TREAD; i++) {
    const y = -HALF_W + 0.04 + ((HALF_W - 0.04) * 2 * i) / (TREAD - 1);
    const crown = RADIUS - Math.pow(Math.abs(y) / HALF_W, 2.4) * 0.03;
    const inGroove = grooves.some((g) => Math.abs(y - g) < 0.017);
    pts.push(new THREE.Vector2(inGroove ? crown - 0.05 : crown, y));
  }
  for (let i = SIDE - 1; i >= 0; i--) pts.push(side(i / (SIDE - 1), 1));
  return pts;
}

/**
 * 타이어 겉면 그림. 가로는 둘레 한 바퀴, 세로는 단면을 따라간다.
 * 밝을수록 도드라지게 쓰이므로(요철), 옆면 글자는 밝게, 가로 홈은 어둡게 그린다.
 * glow에는 규격 글자만 따로 그려 빛나게 한다.
 */
function makeTireTextures(label: string) {
  const W = 4096;
  const H = 1024;
  const base = document.createElement("canvas");
  const glow = document.createElement("canvas");
  base.width = glow.width = W;
  base.height = glow.height = H;
  const c = base.getContext("2d")!;
  const g = glow.getContext("2d")!;
  c.fillStyle = "#3a3a3d";
  c.fillRect(0, 0, W, H);
  g.fillStyle = "#000";
  g.fillRect(0, 0, W, H);

  const sideH = (H * (SIDE - 1)) / (TOTAL - 1);
  const treadTop = (H * SIDE) / (TOTAL - 1);
  const treadH = (H * (TREAD - 1)) / (TOTAL - 1);

  // 접지면: 비스듬한 가로 홈(사이프). 가운데는 촘촘하게, 어깨는 굵게.
  c.fillStyle = "#4a4a4e";
  c.fillRect(0, treadTop, W, treadH);
  c.strokeStyle = "#0c0c0d";
  const blocks = 72;
  for (let i = 0; i < blocks; i++) {
    const x = (W * i) / blocks;
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(x, treadTop);
    c.lineTo(x + 26, treadTop + treadH * 0.2);
    c.stroke();
    c.beginPath();
    c.moveTo(x + 26, treadTop + treadH * 0.8);
    c.lineTo(x, treadTop + treadH);
    c.stroke();
    c.lineWidth = 4;
    for (const [a, b] of [[0.26, 0.47], [0.53, 0.74]]) {
      c.beginPath();
      c.moveTo(x + 8, treadTop + treadH * a);
      c.lineTo(x + 34, treadTop + treadH * b);
      c.stroke();
      c.beginPath();
      c.moveTo(x + 8 + W / blocks / 2, treadTop + treadH * a);
      c.lineTo(x + 34 + W / blocks / 2, treadTop + treadH * b);
      c.stroke();
    }
  }

  // 옆면: 규격 글자 세 번, 사이에 작은 글자. 두 옆면 모두 바깥에서 바로 읽히게 한쪽은 뒤집어 그린다.
  const drawSide = (ctx: CanvasRenderingContext2D, top: number, flip: boolean, glowOnly: boolean) => {
    ctx.save();
    ctx.translate(0, top + sideH / 2);
    if (flip) ctx.scale(-1, -1);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < 3; i++) {
      const x = (flip ? -1 : 1) * ((W * (i + 0.5)) / 3);
      ctx.save();
      ctx.translate(x, 6);
      ctx.scale(0.8, 1);
      ctx.font = `700 ${Math.round(sideH * 0.56)}px "Barlow Condensed", "Arial Narrow", Arial, sans-serif`;
      ctx.fillStyle = glowOnly ? "#f2c230" : "#e8e8e8";
      ctx.fillText(label, 0, 0);
      ctx.restore();
      if (!glowOnly) {
        const x2 = (flip ? -1 : 1) * ((W * i) / 3 + (i === 0 ? W / 3 : 0)) ;
        ctx.save();
        ctx.translate(x2, 10);
        ctx.scale(0.8, 1);
        ctx.font = `600 ${Math.round(sideH * 0.2)}px Arial, sans-serif`;
        ctx.fillStyle = "#8d8d90";
        ctx.fillText("RADIAL  ·  TUBELESS", 0, 0);
        ctx.restore();
      }
    }
    ctx.restore();
    if (!glowOnly) {
      // 림 보호 턱과 어깨 쪽 가는 줄
      ctx.fillStyle = "#58585c";
      ctx.fillRect(0, top + (flip ? sideH - 14 : 8), W, 6);
      ctx.fillRect(0, top + (flip ? 8 : sideH - 14), W, 3);
    }
  };
  // 글자 윗부분이 바깥(접지면 쪽)을 향하게.
  drawSide(c, 0, true, false);
  drawSide(c, H - sideH, false, false);
  drawSide(g, 0, true, true);
  drawSide(g, H - sideH, false, true);

  const make = (canvas: HTMLCanvasElement, color: boolean) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: make(base, true), bump: make(base, false), glow: make(glow, true) };
}

/** 젖은 길: 거친 아스팔트 무늬와 차선. 타이어가 구르는 만큼 뒤로 흐른다. */
function makeRoadTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#0b0d10";
  c.fillRect(0, 0, 1024, 512);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) {
    const v = 14 + Math.floor(rnd() * 22);
    c.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    c.fillRect(rnd() * 1024, rnd() * 512, 1 + rnd() * 3, 1 + rnd() * 2);
  }
  c.fillStyle = "#b9b7b1";
  c.fillRect(60, 96, 420, 14);
  c.fillStyle = "#c9a227";
  c.fillRect(0, 404, 1024, 9);
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 2.5);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function makeDropTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const c = canvas.getContext("2d")!;
  const grad = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.4, "rgba(255,255,255,.35)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = grad;
  c.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

/** 스크롤 구간마다의 카메라 자리, 구르는 빠르기, 규격 글자 밝기. */
const STAGES = [
  // 옆면: 규격 글자를 정면에서
  { pos: [0.25, 0.2, 3.9], look: [0, 0.05, 0], spin: 0.28, glow: 1.5 },
  // 접지면: 낮은 자리에서 다가오는 타이어와 물
  { pos: [3.3, -0.5, 1.5], look: [0, -0.35, 0], spin: 7.5, glow: 0.25 },
  // 비스듬히: 달리는 모습
  { pos: [2.5, 0.75, 3.3], look: [0, -0.1, 0], spin: 5.2, glow: 0.6 },
  // 위에서: 휠과 타이어 전체
  { pos: [-1.5, 2.3, 3.1], look: [0, -0.1, 0], spin: 0.7, glow: 1.0 },
] as const;

type Flow = { p: number; angle: number; speed: number };

function useProgress(track: RefObject<HTMLElement | null>, flow: Flow) {
  useFrame(() => {
    const el = track.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const span = Math.max(1, rect.height - window.innerHeight);
    flow.p = Math.min(1, Math.max(0, -rect.top / span));
  });
}

function stageMix(p: number) {
  const f = p * (STAGES.length - 1);
  const i = Math.min(STAGES.length - 2, Math.floor(f));
  const k = f - i;
  // 구간 가운데에서는 머물고, 경계 근처에서만 넘어간다.
  const e = Math.min(1, Math.max(0, (k - 0.3) / 0.4));
  return { a: STAGES[i], b: STAGES[i + 1], k: e * e * (3 - 2 * e) };
}

const SPOKES = 5;
const RIM_R = 0.6;
/** 휠 앞면이 놓이는 축 방향 자리(바깥쪽). */
const FACE_Y = HALF_W - 0.075;
/** 허브가 림보다 안으로 들어간 깊이. */
const DISH = 0.115;
/** 허브 겉면의 축 방향 자리. */
const HUB_Y = FACE_Y - DISH + 0.034;
/** V자로 벌어지는 두 스포크가 림에서 벌어진 각도의 절반. */
const TWIN = 0.3;
/** 스포크가 허브에서 시작하는 반지름과 림에 닿는 반지름. */
const SPOKE_R0 = 0.07;
const SPOKE_R1 = 0.578;
/** 스포크 하나의 길이(허브의 시작점에서 림의 닿는 점까지 곧은 거리). */
const SPOKE_LEN = Math.hypot(SPOKE_R1 * Math.cos(TWIN) - SPOKE_R0, SPOKE_R1 * Math.sin(TWIN));
/** 스포크가 반지름 방향에서 틀어진 각도. */
const SPOKE_SKEW = Math.atan2(SPOKE_R1 * Math.sin(TWIN), SPOKE_R1 * Math.cos(TWIN) - SPOKE_R0);

/**
 * 스포크 하나: 모서리를 깎은 단면을, 허브에서 림까지 오목하게 휘는 길을 따라 밀어 만든다.
 * 길은 X(길이)와 Y(축) 평면 안에 있고, 놓을 때 Y축으로 돌려 자리를 잡는다.
 * inlay가 참이면 몸통보다 좁고 살짝 두꺼운 띠를 만든다: 몸통 위로 조금 올라와 절삭한 면처럼 보인다.
 */
function makeSpoke(inlay: boolean) {
  const L = SPOKE_LEN;
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(L * 0.3, 0.006, 0),
    new THREE.Vector3(L * 0.68, DISH * 0.56, 0),
    new THREE.Vector3(L, DISH, 0),
  ]);
  const w = inlay ? 0.03 : 0.047;
  const t = inlay ? 0.0345 : 0.031;
  const c = inlay ? 0.004 : 0.013;
  const sec = new THREE.Shape();
  sec.moveTo(-w + c, -t);
  sec.lineTo(w - c, -t);
  sec.lineTo(w, -t + c);
  sec.lineTo(w, t - c);
  sec.lineTo(w - c, t);
  sec.lineTo(-w + c, t);
  sec.lineTo(-w, t - c);
  sec.lineTo(-w, -t + c);
  sec.closePath();
  const raw = new THREE.ExtrudeGeometry(sec, { steps: 30, extrudePath: path, bevelEnabled: false });
  // 길을 따라서는 매끈하게, 깎은 모서리는 날카롭게.
  const geo = toCreasedNormals(raw, Math.PI / 7);
  raw.dispose();
  return geo;
}

/** 림 앞쪽 테두리(플랜지)와 스포크가 닿는 안쪽 턱. */
function makeFlange() {
  const pts = [
    [0.535, DISH - 0.05], [0.548, DISH + 0.012], [0.572, DISH + 0.034], [0.6, DISH + 0.04],
    [0.618, DISH + 0.03], [0.622, DISH + 0.008], [0.61, DISH - 0.02],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 128);
}

/** 허브: 가장자리를 둥글린 낮은 원통. */
function makeHub() {
  const pts = [
    [0, 0.034], [0.15, 0.034], [0.172, 0.026], [0.185, 0.006], [0.19, -0.03], [0, -0.03],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 64);
}

/** 브레이크 캘리퍼: 디스크 가장자리를 감싸는 부채꼴 덩어리. */
function makeCaliper() {
  const shape = new THREE.Shape();
  const from = Math.PI - 0.62;
  const to = Math.PI + 0.62;
  shape.absarc(0, 0, 0.5, from, to, false);
  shape.absarc(0, 0, 0.29, to, from, true);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.07, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 24,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** 림 통의 단면: 바깥 턱에서 안쪽으로 들어가는 계단(드롭 센터)까지. */
function makeBarrel() {
  const y = HALF_W - 0.03;
  const pts = [
    [RIM_R + 0.012, y], [RIM_R - 0.004, y + 0.012], [RIM_R - 0.02, y - 0.004], [RIM_R - 0.03, y - 0.05],
    [RIM_R - 0.06, y - 0.12], [RIM_R - 0.075, 0], [RIM_R - 0.06, -y + 0.12], [RIM_R - 0.03, -y + 0.05],
    [RIM_R - 0.02, -y + 0.004], [RIM_R - 0.004, -y - 0.012], [RIM_R + 0.012, -y],
  ].map(([r, yy]) => new THREE.Vector2(r, yy));
  return new THREE.LatheGeometry(pts, 96);
}

function Wheel({ flow, label }: { flow: Flow; label: string }) {
  const spin = useRef<THREE.Group>(null);
  const rubber = useRef<THREE.MeshPhysicalMaterial>(null);
  const tex = useMemo(() => makeTireTextures(label), [label]);
  const geo = useMemo(() => {
    const tire = new THREE.LatheGeometry(makeProfile(), 128);
    const spoke = makeSpoke(false);
    const inlay = makeSpoke(true);
    const stripe = new THREE.TorusGeometry(RIM_R - 0.012, 0.007, 8, 128);
    const drill = new THREE.CylinderGeometry(0.011, 0.011, 0.04, 10);
    const flange = makeFlange();
    const barrel = makeBarrel();
    const cap = new THREE.SphereGeometry(0.07, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2.6);
    const capRing = new THREE.TorusGeometry(0.058, 0.007, 8, 48);
    const nut = new THREE.CylinderGeometry(0.02, 0.023, 0.04, 6);
    const hub = makeHub();
    const disc = new THREE.CylinderGeometry(0.45, 0.45, 0.035, 64);
    const discHat = new THREE.CylinderGeometry(0.2, 0.22, 0.07, 40);
    const back = new THREE.CylinderGeometry(RIM_R - 0.08, RIM_R - 0.08, 0.02, 48);
    const caliper = makeCaliper();
    return { tire, spoke, inlay, stripe, drill, flange, barrel, cap, capRing, nut, hub, disc, discHat, back, caliper };
  }, []);
  useEffect(
    () => () => {
      Object.values(geo).forEach((x) => x.dispose());
      Object.values(tex).forEach((x) => x.dispose());
    },
    [geo, tex],
  );

  useFrame((_, dt) => {
    const { a, b, k } = stageMix(flow.p);
    const want = a.spin + (b.spin - a.spin) * k;
    flow.speed += (want - flow.speed) * (1 - Math.exp(-dt * 3));
    flow.angle += flow.speed * dt;
    if (spin.current) spin.current.rotation.y = flow.angle;
    if (rubber.current) {
      const glow = a.glow + (b.glow - a.glow) * k;
      rubber.current.emissiveIntensity += (glow - rubber.current.emissiveIntensity) * (1 - Math.exp(-dt * 4));
    }
  });

  // 투톤: 몸통은 유광 검정, 앞면과 림 테두리는 절삭한 밝은 금속.
  const gloss = (
    <meshPhysicalMaterial
      color="#101216"
      metalness={0.6}
      roughness={0.3}
      clearcoat={1}
      clearcoatRoughness={0.12}
      envMapIntensity={1.4}
      side={THREE.DoubleSide}
    />
  );
  const cut = (
    <meshPhysicalMaterial
      color="#d9dce1"
      metalness={0.8}
      roughness={0.3}
      clearcoat={0.4}
      clearcoatRoughness={0.2}
      envMapIntensity={1.2}
      side={THREE.DoubleSide}
    />
  );
  return (
    // 회전축(Y)을 화면 쪽(Z)으로 눕힌다. 오른쪽(+X)으로 굴러간다.
    <group rotation={[Math.PI / 2, 0, 0]}>
      <group ref={spin}>
        <mesh geometry={geo.tire}>
          <meshPhysicalMaterial
            ref={rubber}
            map={tex.map}
            bumpMap={tex.bump}
            bumpScale={2.2}
            emissiveMap={tex.glow}
            emissive="#ffffff"
            emissiveIntensity={1}
            color="#57575b"
            roughness={0.62}
            metalness={0}
            clearcoat={0.5}
            clearcoatRoughness={0.35}
          />
        </mesh>
        {/* 림 통: 안쪽은 어둡게 */}
        <mesh geometry={geo.barrel}>
          <meshStandardMaterial color="#2c2f34" metalness={0.9} roughness={0.5} side={THREE.DoubleSide} />
        </mesh>
        {/* V스포크 다섯 쌍, 림 테두리, 허브 */}
        <group position={[0, FACE_Y - DISH, 0]}>
          {Array.from({ length: SPOKES * 2 }, (_, i) => {
            const c = (Math.floor(i / 2) * Math.PI * 2) / SPOKES;
            const side = i % 2 ? 1 : -1;
            return (
              <group
                key={i}
                position={[Math.cos(c) * SPOKE_R0, 0, -Math.sin(c) * SPOKE_R0]}
                rotation={[0, c + side * SPOKE_SKEW, 0]}
              >
                <mesh geometry={geo.spoke}>{gloss}</mesh>
                <mesh geometry={geo.inlay}>{cut}</mesh>
              </group>
            );
          })}
          <mesh geometry={geo.flange}>{cut}</mesh>
          <mesh geometry={geo.hub}>{gloss}</mesh>
          {/* 림 가장자리의 노란 줄 */}
          <mesh geometry={geo.stripe} position={[0, DISH + 0.042, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <meshStandardMaterial color="#f2c230" emissive="#f2c230" emissiveIntensity={0.5} metalness={0.2} roughness={0.4} />
          </mesh>
        </group>
        <mesh geometry={geo.cap} position={[0, HUB_Y - 0.035, 0]}>
          <meshStandardMaterial color="#d9dce1" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh geometry={geo.capRing} position={[0, HUB_Y + 0.006, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <meshStandardMaterial color="#f2c230" metalness={0.6} roughness={0.3} />
        </mesh>
        {Array.from({ length: SPOKES }, (_, i) => {
          const a = ((i + 0.5) * Math.PI * 2) / SPOKES;
          return (
            <mesh key={i} geometry={geo.nut} position={[Math.cos(a) * 0.112, HUB_Y + 0.012, -Math.sin(a) * 0.112]}>
              <meshStandardMaterial color="#d9dce1" metalness={0.8} roughness={0.28} />
            </mesh>
          );
        })}
        {/* 타공 브레이크 디스크와 뒤판 */}
        <mesh geometry={geo.disc} position={[0, 0.06, 0]}>
          <meshStandardMaterial color="#4d5158" metalness={0.75} roughness={0.5} />
        </mesh>
        {Array.from({ length: 36 }, (_, i) => {
          const a = (Math.floor(i / 3) * Math.PI * 2) / 12 + (i % 3) * 0.13;
          const r = 0.27 + (i % 3) * 0.065;
          return (
            <mesh key={i} geometry={geo.drill} position={[Math.cos(a) * r, 0.06, -Math.sin(a) * r]}>
              <meshBasicMaterial color="#050607" />
            </mesh>
          );
        })}
        <mesh geometry={geo.discHat} position={[0, 0.07, 0]}>
          <meshStandardMaterial color="#1a1c20" metalness={0.7} roughness={0.5} />
        </mesh>
        <mesh geometry={geo.back} position={[0, -HALF_W + 0.12, 0]}>
          <meshStandardMaterial color="#0d0e11" metalness={0.5} roughness={0.7} />
        </mesh>
      </group>
      {/* 브레이크 캘리퍼는 돌지 않는다 */}
      <mesh geometry={geo.caliper} position={[0, 0.012, 0]}>
        <meshPhysicalMaterial color="#f2c230" emissive="#f2c230" emissiveIntensity={0.12} metalness={0.3} roughness={0.32} clearcoat={1} clearcoatRoughness={0.15} />
      </mesh>
    </group>
  );
}

function Road({ flow }: { flow: Flow }) {
  const tex = useMemo(() => makeRoadTexture(), []);
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame(() => {
    // 타이어가 구른 길이만큼 길이 뒤로 흐른다. 길 그림 한 장이 8만큼의 길이다.
    tex.offset.x = (flow.angle * RADIUS) / 8;
  });
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, GROUND, 0]}>
      <planeGeometry args={[40, 20]} />
      <meshStandardMaterial map={tex} roughness={0.16} metalness={0.55} envMapIntensity={1.6} />
    </mesh>
  );
}

const DROPS = 520;

/** 접지면 뒤로 튀는 물. 빠르게 구를수록 많이, 멀리 튄다. */
function Spray({ flow }: { flow: Flow }) {
  const points = useRef<THREE.Points>(null);
  const sprite = useMemo(() => makeDropTexture(), []);
  const state = useMemo(
    () => ({
      pos: new Float32Array(DROPS * 3),
      col: new Float32Array(DROPS * 3),
      vel: new Float32Array(DROPS * 3),
      life: new Float32Array(DROPS),
      span: new Float32Array(DROPS).fill(1),
      next: 0,
      owed: 0,
    }),
    [],
  );
  useEffect(() => () => sprite.dispose(), [sprite]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const s = state;
    const power = Math.min(1, Math.max(0, (flow.speed - 1.2) / 5));
    s.owed += power * 420 * dt;
    while (s.owed >= 1) {
      s.owed -= 1;
      const i = s.next;
      s.next = (s.next + 1) % DROPS;
      const back = Math.random() < 0.72;
      s.pos[i * 3] = back ? -0.12 - Math.random() * 0.2 : 0.1 + Math.random() * 0.15;
      s.pos[i * 3 + 1] = GROUND + 0.03;
      s.pos[i * 3 + 2] = (Math.random() - 0.5) * HALF_W * 2.2;
      const v = 1.6 + Math.random() * 3.2 * power;
      s.vel[i * 3] = back ? -v * (0.7 + Math.random() * 0.6) : v * 0.25;
      s.vel[i * 3 + 1] = (back ? 0.9 : 0.4) * v * (0.4 + Math.random() * 0.8);
      s.vel[i * 3 + 2] = (Math.random() - 0.5) * (back ? 1.1 : 2.6);
      s.span[i] = s.life[i] = 0.5 + Math.random() * 0.6;
    }
    for (let i = 0; i < DROPS; i++) {
      if (s.life[i] <= 0) {
        s.col[i * 3] = s.col[i * 3 + 1] = s.col[i * 3 + 2] = 0;
        continue;
      }
      s.life[i] -= dt;
      s.vel[i * 3 + 1] -= 6.5 * dt;
      s.pos[i * 3] += s.vel[i * 3] * dt;
      s.pos[i * 3 + 1] = Math.max(GROUND + 0.01, s.pos[i * 3 + 1] + s.vel[i * 3 + 1] * dt);
      s.pos[i * 3 + 2] += s.vel[i * 3 + 2] * dt;
      const k = Math.max(0, s.life[i] / s.span[i]) * 0.34;
      s.col[i * 3] = k * 0.82;
      s.col[i * 3 + 1] = k * 0.9;
      s.col[i * 3 + 2] = k;
    }
    const geom = points.current?.geometry;
    if (geom) {
      geom.attributes.position.needsUpdate = true;
      geom.attributes.color.needsUpdate = true;
    }
  });

  return (
    <points ref={points} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[state.pos, 3]} />
        <bufferAttribute attach="attributes-color" args={[state.col, 3]} />
      </bufferGeometry>
      <pointsMaterial
        map={sprite}
        size={0.16}
        vertexColors
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
      />
    </points>
  );
}

const tmpPos = new THREE.Vector3();
const tmpLook = new THREE.Vector3();
const look = new THREE.Vector3(0, 0, 0);

function Rig({ flow, wide }: { flow: Flow; wide: boolean }) {
  const { camera, gl, scene, size } = useThree();
  const first = useRef(true);

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const tex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = tex;
    scene.environmentIntensity = 0.55;
    return () => {
      scene.environment = null;
      tex.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    // 넓은 화면에서는 글이 왼쪽에 있으므로 타이어를 오른쪽으로, 좁은 화면에서는 위쪽으로 민다.
    if (wide) cam.setViewOffset(size.width, size.height, -size.width * 0.22, 0, size.width, size.height);
    else cam.setViewOffset(size.width, size.height, 0, size.height * 0.25, size.width, size.height);
    cam.updateProjectionMatrix();
  }, [camera, size, wide]);

  useFrame((state, dt) => {
    const { a, b, k } = stageMix(flow.p);
    // 세로로 긴 화면에서는 타이어가 다 들어오도록 물러난다.
    const back = Math.max(1, 0.82 / (size.width / size.height)) * (wide ? 1 : 1.2);
    tmpPos.set(a.pos[0], a.pos[1], a.pos[2]).lerp(look.set(b.pos[0], b.pos[1], b.pos[2]), k).multiplyScalar(back);
    // 가만히 있어도 조금씩 떠다닌다.
    const t = state.clock.elapsedTime;
    tmpPos.x += Math.sin(t * 0.5) * 0.09;
    tmpPos.y += Math.sin(t * 0.37) * 0.05;
    tmpPos.y = Math.max(GROUND + 0.3, tmpPos.y);
    tmpLook.set(a.look[0], a.look[1], a.look[2]).lerp(look.set(b.look[0], b.look[1], b.look[2]), k);
    const ease = first.current ? 1 : 1 - Math.exp(-dt * 3.2);
    first.current = false;
    camera.position.lerp(tmpPos, ease);
    camera.lookAt(tmpLook);
  });
  return null;
}

/**
 * 스크롤에 따라 구르고 돌아가는 타이어. track(이 장면이 따라가는 구역)이 화면을 지나는 정도에 맞춰
 * 옆면 글자 → 접지면과 물 → 달리는 모습 → 위에서 본 모습으로 넘어간다.
 */
export default function TireScene({
  track, label, active, wide,
}: { track: RefObject<HTMLElement | null>; label: string; active: boolean; wide: boolean }) {
  const flow = useMemo<Flow>(() => ({ p: 0, angle: 0, speed: 0.3 }), []);
  return (
    <Canvas
      dpr={[1, 1.6]}
      frameloop={active ? "always" : "never"}
      camera={{ fov: 34, near: 0.1, far: 60, position: [0.25, 0.2, 3.9] }}
      gl={{ antialias: true, alpha: true }}
    >
      <Progress track={track} flow={flow} />
      <Rig flow={flow} wide={wide} />
      <fog attach="fog" args={["#0a0c10", 7, 19]} />
      <ambientLight intensity={0.25} />
      <directionalLight position={[3, 5, 4]} intensity={2.4} color="#dfe8ff" />
      <directionalLight position={[0.5, 0.8, 6]} intensity={1.5} color="#ffffff" />
      <pointLight position={[-3.5, 0.6, 2.5]} intensity={26} color="#f2c230" distance={12} />
      <pointLight position={[2.5, -0.4, -3]} intensity={18} color="#9fc0ff" distance={12} />
      <Wheel flow={flow} label={label} />
      <Road flow={flow} />
      <Spray flow={flow} />
    </Canvas>
  );
}

function Progress({ track, flow }: { track: RefObject<HTMLElement | null>; flow: Flow }) {
  useProgress(track, flow);
  return null;
}
