"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { City } from "./useCity";

/** 1미터를 장면의 몇 칸으로 그릴지. 사방 약 1km가 그림자 범위 안에 들어온다. */
export const CITY_SCALE = 1 / 160;

function build(city: City) {
  const s = CITY_SCALE;
  // 건물: 벽과 지붕을 한 덩어리로
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const tri = (a: number[], b: number[], d: number[]) => { pos.push(...a, ...b, ...d); col.push(c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b); };
  city.b.forEach((row, n) => {
    const h = row[0] * s;
    const pts: THREE.Vector2[] = [];
    for (let i = 1; i < row.length; i += 2) pts.push(new THREE.Vector2(row[i] * s, row[i + 1] * s));
    if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    const shade = 0.74 + ((n * 37) % 17) / 100;
    c.setRGB(shade * 0.97, shade * 0.98, shade * 1.02);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % pts.length];
      const a = [p.x, 0, -p.y], b = [q.x, 0, -q.y], bt = [q.x, h, -q.y], at = [p.x, h, -p.y];
      tri(a, b, bt);
      tri(a, bt, at);
    }
    c.setRGB(Math.min(1, shade + 0.14), Math.min(1, shade + 0.14), Math.min(1, shade + 0.13));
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
  const white = new THREE.Color("#ffffff");
  const main = new THREE.Color("#f3cf7a");
  const blue = new THREE.Color("#7fbfe6");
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
  return { blocks, roads, streams, ponds, size: city.half * 2 * s };
}

/** 한 지역의 실제 건물·도로 모형. 자료: OpenStreetMap. */
export default function CityModel({ city }: { city: City }) {
  const g = useMemo(() => build(city), [city]);
  useEffect(() => () => { g.blocks.dispose(); g.roads.dispose(); g.streams.dispose(); g.ponds.dispose(); }, [g]);
  return (
    <group>
      {/* 바닥 판 */}
      <mesh position={[0, -0.16, 0]} receiveShadow>
        <boxGeometry args={[g.size + 0.5, 0.32, g.size + 0.5]} />
        <meshStandardMaterial color="#e4e9d8" roughness={0.95} />
      </mesh>
      <mesh geometry={g.ponds}><meshBasicMaterial color="#7fbfe6" side={THREE.DoubleSide} /></mesh>
      <mesh geometry={g.streams}><meshBasicMaterial vertexColors side={THREE.DoubleSide} /></mesh>
      <mesh geometry={g.roads}><meshBasicMaterial vertexColors side={THREE.DoubleSide} /></mesh>
      <mesh geometry={g.blocks} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.8} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}
