"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { City } from "./useCity";

/** 1미터를 장면의 몇 칸으로 그릴지. 사방 약 1km가 그림자 범위 안에 들어온다. */
export const CITY_SCALE = 1 / 160;

/** 쓰임새별 벽과 지붕 색: 모름, 주거, 상업, 학교·공공, 공장·창고. */
const WALL = ["#e8e2d6", "#f0d9b8", "#c9d6e6", "#f2c98a", "#c2c4c8"];
const ROOF = ["#f6f2ea", "#d98f6a", "#e6edf5", "#c96f4e", "#9aa3ad"];
const GLASS = "#8fb6d9";
const ROOF_GLASS = "#dbe9f5";
/** 녹지 색: 공원·풀밭, 숲, 모래, 운동장. */
const GREEN = ["#b5d98f", "#86bd78", "#f0dfae", "#9ccf7e"];

function build(city: City) {
  const s = CITY_SCALE;
  // 건물: 벽과 지붕을 한 덩어리로
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const lo = new THREE.Color();
  const tri = (a: number[], b: number[], d: number[]) => { pos.push(...a, ...b, ...d); col.push(c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b); };
  // 벽: 아래쪽 두 점은 어둡게, 위쪽 두 점은 밝게 칠해 땅에 닿는 곳이 가라앉아 보이게 한다.
  const wall = (a: number[], b: number[], bt: number[], at: number[]) => {
    pos.push(...a, ...b, ...bt, ...a, ...bt, ...at);
    col.push(lo.r, lo.g, lo.b, lo.r, lo.g, lo.b, c.r, c.g, c.b, lo.r, lo.g, lo.b, c.r, c.g, c.b, c.r, c.g, c.b);
  };
  city.b.forEach((row, n) => {
    const h = row[0] * s;
    const kind = row[1];
    const pts: THREE.Vector2[] = [];
    for (let i = 2; i < row.length; i += 2) pts.push(new THREE.Vector2(row[i] * s, row[i + 1] * s));
    if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    const vary = ((n * 37) % 17) / 100 - 0.08;
    // 높은 건물은 유리빛, 나머지는 쓰임새에 따라 색을 달리한다.
    const base = row[0] >= 45 ? GLASS : WALL[kind] ?? WALL[0];
    c.set(base).offsetHSL(0, 0, vary);
    lo.copy(c).multiplyScalar(0.62);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % pts.length];
      const a = [p.x, 0, -p.y], b = [q.x, 0, -q.y], bt = [q.x, h, -q.y], at = [p.x, h, -p.y];
      wall(a, b, bt, at);
    }
    c.set(row[0] >= 45 ? ROOF_GLASS : ROOF[kind] ?? ROOF[0]).offsetHSL(0, 0, vary * 0.6);
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts, [])) {
      tri([pts[i].x, h, -pts[i].y], [pts[j].x, h, -pts[j].y], [pts[k].x, h, -pts[k].y]);
    }
  });
  const blocks = new THREE.BufferGeometry();
  blocks.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  blocks.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  blocks.computeVertexNormals();

  // 길과 물길: 선을 따라 폭이 있는 띠
  const ribbon = (rows: number[][], y: number, color: (w: number) => THREE.Color) => {
    const p: number[] = [];
    const k: number[] = [];
    for (const row of rows) {
      const half = (row[0] * s) / 2;
      const cc = color(row[0]);
      for (let i = 1; i + 3 < row.length; i += 2) {
        const x1 = row[i] * s, z1 = -row[i + 1] * s, x2 = row[i + 2] * s, z2 = -row[i + 3] * s;
        const len = Math.hypot(x2 - x1, z2 - z1) || 1;
        const nx = (-(z2 - z1) / len) * half, nz = ((x2 - x1) / len) * half;
        p.push(x1 + nx, y, z1 + nz, x1 - nx, y, z1 - nz, x2 - nx, y, z2 - nz, x1 + nx, y, z1 + nz, x2 - nx, y, z2 - nz, x2 + nx, y, z2 + nz);
        for (let v = 0; v < 6; v++) k.push(cc.r, cc.g, cc.b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(k, 3));
    return g;
  };
  const white = new THREE.Color("#fffdf8");
  const main = new THREE.Color("#f6c453");
  const blue = new THREE.Color("#58b4ea");
  const roads = ribbon(city.r, 0.006, (w) => (w >= 13 ? main : white));
  const streams = ribbon(city.w.filter((r) => r[0] > 0), 0.004, () => blue);
  const wp: number[] = [];
  for (const row of city.w.filter((r) => r[0] === 0)) {
    const pts: THREE.Vector2[] = [];
    for (let i = 1; i < row.length; i += 2) pts.push(new THREE.Vector2(row[i] * s, row[i + 1] * s));
    if (pts.length > 1 && pts[0].equals(pts[pts.length - 1])) pts.pop();
    for (const [i, j, m] of THREE.ShapeUtils.triangulateShape(pts, [])) {
      wp.push(pts[i].x, 0.003, -pts[i].y, pts[j].x, 0.003, -pts[j].y, pts[m].x, 0.003, -pts[m].y);
    }
  }
  const ponds = new THREE.BufferGeometry();
  ponds.setAttribute("position", new THREE.Float32BufferAttribute(wp, 3));
  // 녹지: 종류별 색으로 칠한 면, 그리고 그 위에 세울 나무 자리
  const gp: number[] = [];
  const gk: number[] = [];
  const trees: number[] = [];
  let seed = 827;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (const row of city.g ?? []) {
    const pts: THREE.Vector2[] = [];
    for (let i = 1; i < row.length; i += 2) pts.push(new THREE.Vector2(row[i] * s, row[i + 1] * s));
    const cc = new THREE.Color(GREEN[row[0]] ?? GREEN[0]);
    for (const [i, j, m] of THREE.ShapeUtils.triangulateShape(pts, [])) {
      const A = pts[i], B = pts[j], D = pts[m];
      gp.push(A.x, 0.002, -A.y, B.x, 0.002, -B.y, D.x, 0.002, -D.y);
      for (let v = 0; v < 3; v++) gk.push(cc.r, cc.g, cc.b);
      if (row[0] > 1) continue;
      // 세모 넓이에 맞춰 나무를 흩는다. 숲은 더 촘촘하게.
      const area = Math.abs((B.x - A.x) * (D.y - A.y) - (D.x - A.x) * (B.y - A.y)) / 2;
      const count = Math.min(40, Math.round(area * (row[0] === 1 ? 26 : 11)));
      for (let k = 0; k < count && trees.length < 3 * 2600; k++) {
        let u = rand(), v = rand();
        if (u + v > 1) { u = 1 - u; v = 1 - v; }
        trees.push(A.x + (B.x - A.x) * u + (D.x - A.x) * v, 0.05 + rand() * 0.05, -(A.y + (B.y - A.y) * u + (D.y - A.y) * v));
      }
    }
  }
  const green = new THREE.BufferGeometry();
  green.setAttribute("position", new THREE.Float32BufferAttribute(gp, 3));
  green.setAttribute("color", new THREE.Float32BufferAttribute(gk, 3));
  return { blocks, roads, streams, ponds, green, trees, size: city.half * 2 * s };
}

function Trees({ at }: { at: number[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const n = at.length / 3;
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const size = at[i * 3 + 1];
      m.compose(new THREE.Vector3(at[i * 3], size * 0.75, at[i * 3 + 2]), q, new THREE.Vector3(size, size * 1.3, size));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.setHSL(0.29 + ((i * 13) % 7) / 100, 0.45, 0.36 + ((i * 7) % 11) / 100));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [at, n]);
  if (n === 0) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, n]} key={n} castShadow>
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial roughness={0.9} flatShading />
    </instancedMesh>
  );
}

/** 한 지역의 실제 건물·도로 모형. 자료: OpenStreetMap. */
export default function CityModel({ city }: { city: City }) {
  const g = useMemo(() => build(city), [city]);
  useEffect(() => () => { g.blocks.dispose(); g.roads.dispose(); g.streams.dispose(); g.ponds.dispose(); g.green.dispose(); }, [g]);
  return (
    <group>
      {/* 바닥 판 */}
      <mesh position={[0, -0.16, 0]} receiveShadow>
        <boxGeometry args={[g.size + 0.5, 0.32, g.size + 0.5]} />
        <meshStandardMaterial attach="material-0" color="#b9ad98" />
        <meshStandardMaterial attach="material-1" color="#b9ad98" />
        <meshStandardMaterial attach="material-2" color="#efe9dc" roughness={0.95} />
        <meshStandardMaterial attach="material-3" color="#b9ad98" />
        <meshStandardMaterial attach="material-4" color="#a89c88" />
        <meshStandardMaterial attach="material-5" color="#a89c88" />
      </mesh>
      <mesh geometry={g.green} receiveShadow><meshStandardMaterial vertexColors roughness={1} side={THREE.DoubleSide} /></mesh>
      <Trees at={g.trees} />
      <mesh geometry={g.ponds}><meshBasicMaterial color="#58b4ea" side={THREE.DoubleSide} /></mesh>
      <mesh geometry={g.streams}><meshBasicMaterial vertexColors side={THREE.DoubleSide} /></mesh>
      <mesh geometry={g.roads}><meshBasicMaterial vertexColors side={THREE.DoubleSide} /></mesh>
      <mesh geometry={g.blocks} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.7} metalness={0.05} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}
