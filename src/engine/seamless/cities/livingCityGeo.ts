/**
 * 活主城小道具几何公用件（D-349 工作点与 D-355 城中生活场景共用，唯一一份）
 * - tint / part / mergeTinted：顶点色零件拼装，合批成单个 BufferGeometry；
 * - buildPackDonkeyGeometry：驮货的驴（头部可拆出单独做摆头动画）。
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function tint(geo: THREE.BufferGeometry, col: THREE.Color): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  g.deleteAttribute('uv');
  const n = g.getAttribute('position').count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    c[i * 3] = col.r;
    c[i * 3 + 1] = col.g;
    c[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

/** 生成一个已着色、已摆放的零件（先绕自身 X/Z/Y 旋转，再平移到 x,y,z） */
export function part(
  geo: THREE.BufferGeometry,
  col: THREE.Color,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  rotX = 0,
  rotZ = 0,
): THREE.BufferGeometry {
  if (rotX) geo.rotateX(rotX);
  if (rotZ) geo.rotateZ(rotZ);
  if (rotY) geo.rotateY(rotY);
  geo.translate(x, y, z);
  return tint(geo, col);
}

export function mergeTinted(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false) ?? new THREE.BufferGeometry();
  for (const p of parts) p.dispose();
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  return merged;
}

export interface DonkeyColors {
  coat: THREE.Color;
  belly: THREE.Color;
  tail: THREE.Color;
  basket: THREE.Color;
  goodsA: THREE.Color;
  goodsB: THREE.Color;
  blanket: THREE.Color;
}

/** 驴头摆动枢轴（颈根，局部坐标；驴头朝 +Z） */
export const DONKEY_HEAD_PIVOT: readonly [number, number, number] = [0, 1.32, 0.66];

/**
 * 驮货的驴：身体 / 四腿 / 尾 + 两侧驮筐与货。
 * separateHead=true 时返回的身体不含颈和头，头另由 buildDonkeyHeadGeometry 生成（枢轴在原点）。
 */
export function buildPackDonkeyGeometry(c: DonkeyColors, separateHead = false): THREE.BufferGeometry {
  const parts = [
    part(new THREE.BoxGeometry(0.62, 0.6, 1.5), c.coat, 0, 1.08, 0),
    part(new THREE.BoxGeometry(0.5, 0.22, 1.3), c.belly, 0, 0.8, 0),
    part(new THREE.BoxGeometry(0.14, 0.82, 0.14), c.coat, -0.2, 0.41, 0.55),
    part(new THREE.BoxGeometry(0.14, 0.82, 0.14), c.coat, 0.2, 0.41, 0.55),
    part(new THREE.BoxGeometry(0.14, 0.82, 0.14), c.coat, -0.2, 0.41, -0.55),
    part(new THREE.BoxGeometry(0.14, 0.82, 0.14), c.coat, 0.2, 0.41, -0.55),
    part(new THREE.BoxGeometry(0.05, 0.5, 0.05), c.tail, 0, 1.0, -0.8, 0, 0.3),
    part(new THREE.CylinderGeometry(0.3, 0.24, 0.55, 8), c.basket, -0.52, 1.05, -0.05),
    part(new THREE.CylinderGeometry(0.3, 0.24, 0.55, 8), c.basket, 0.52, 1.05, -0.05),
    part(new THREE.DodecahedronGeometry(0.24, 0), c.goodsA, -0.52, 1.36, -0.05),
    part(new THREE.CylinderGeometry(0.16, 0.2, 0.42, 8), c.goodsB, 0.52, 1.46, -0.05),
    part(new THREE.BoxGeometry(0.66, 0.08, 0.7), c.blanket, 0, 1.4, -0.05),
  ];
  if (!separateHead) {
    const head = buildDonkeyHeadGeometry(c);
    head.translate(DONKEY_HEAD_PIVOT[0], DONKEY_HEAD_PIVOT[1], DONKEY_HEAD_PIVOT[2]);
    parts.push(head);
  }
  return mergeTinted(parts);
}

/** 驴的颈 + 头 + 口鼻 + 双耳，枢轴（颈根）在原点 */
export function buildDonkeyHeadGeometry(c: DonkeyColors): THREE.BufferGeometry {
  const [px, py, pz] = DONKEY_HEAD_PIVOT;
  const at = (g: THREE.BufferGeometry, col: THREE.Color, x: number, y: number, z: number, rx = 0, rz = 0) =>
    part(g, col, x - px, y - py, z - pz, 0, rx, rz);
  return mergeTinted([
    at(new THREE.BoxGeometry(0.3, 0.62, 0.32), c.coat, 0, 1.45, 0.78, -0.55),
    at(new THREE.BoxGeometry(0.3, 0.3, 0.62), c.coat, 0, 1.7, 1.12, 0.25),
    at(new THREE.BoxGeometry(0.22, 0.2, 0.22), c.belly, 0, 1.6, 1.42),
    at(new THREE.BoxGeometry(0.07, 0.36, 0.1), c.coat, -0.1, 2.0, 0.98, -0.2, 0.2),
    at(new THREE.BoxGeometry(0.07, 0.36, 0.1), c.coat, 0.1, 2.0, 0.98, -0.2, -0.2),
  ]);
}
