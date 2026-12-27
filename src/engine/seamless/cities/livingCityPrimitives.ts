/**
 * 活生灵公共原语（真实比例新城、村落、生活场景、干活的人共用）
 * - 折线路径分段与取样（行人往返）
 * - 柔边炊烟贴图、脚底接触阴影贴图与统一浓度
 * （城墙 / 广场 / 旗帜等 22 倍沙盘专用原语已随 D-358 旧沙盘删除）
 */

import { WORLD_SHADOW_DRAG_PER_METER } from '../worldSunRig';
import * as THREE from 'three';
import { type AnchorBuildContext } from '../typesAndTargets';

let cachedSmokeTex: THREE.DataTexture | null = null;
let cachedUnitShadowTex: THREE.DataTexture | null = null;

export function buildPathSegments(points: ReadonlyArray<readonly [number, number, number]>) {
  const segments: Array<{
    ax: number;
    ay: number;
    az: number;
    bx: number;
    by: number;
    bz: number;
    dx: number;
    dz: number;
    len: number;
    cumStart: number;
  }> = [];
  let totalLen = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay, az] = points[i];
    const [bx, by, bz] = points[i + 1];
    const ddx = bx - ax;
    const ddz = bz - az;
    const len = Math.hypot(ddx, ddz);
    if (len < 1e-4) continue;
    segments.push({ ax, ay, az, bx, by, bz, dx: ddx / len, dz: ddz / len, len, cumStart: totalLen });
    totalLen += len;
  }
  return { segments, totalLen: Math.max(0.01, totalLen) };
}

export function samplePolyline(
  segments: ReturnType<typeof buildPathSegments>['segments'],
  totalLen: number,
  dist: number,
): { x: number; y: number; z: number; dx: number; dz: number } {
  const wrapped = ((dist % totalLen) + totalLen) % totalLen;
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    if (wrapped <= s.cumStart + s.len || i === segments.length - 1) {
      const k = Math.max(0, Math.min(1, (wrapped - s.cumStart) / s.len));
      return {
        x: s.ax + (s.bx - s.ax) * k,
        y: s.ay + (s.by - s.ay) * k,
        z: s.az + (s.bz - s.az) * k,
        dx: s.dx,
        dz: s.dz,
      };
    }
  }
  const last = segments[0];
  return { x: last.ax, y: last.ay, z: last.az, dx: last.dx, dz: last.dz };
}

export function createSoftSmokeTexture(): THREE.DataTexture {
  if (cachedSmokeTex) return cachedSmokeTex;
  const size = 48;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / (size - 1)) * 2 - 1;
      const v = (y / (size - 1)) * 2 - 1;
      const d2 = u * u + v * v;
      const alpha = Math.exp(-d2 * 3.8) * Math.max(0, 1 - d2);
      const idx = (y * size + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.userData.shared = true;
  tex.needsUpdate = true;
  cachedSmokeTex = tex;
  return tex;
}

/** 浓实接地软阴影贴图（由 tokens 暗底色驱动，极深暗核彻底根治羊群/人偶/树木漂浮感） */
/** 人物/牲畜脚下接地影的统一浓度：只留淡淡一层，不压一块黑（JOSHUA 2026-12-08） */
export const PERSON_FOOT_SHADOW_OPACITY = 0.34;

export function createSolidUnitShadowTexture(ctx: AnchorBuildContext): THREE.DataTexture {
  if (cachedUnitShadowTex) return cachedUnitShadowTex;
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  const core = new THREE.Color(ctx.palette.rockDeep);
  const cr = Math.round(core.r * 255 * 0.08);
  const cg = Math.round(core.g * 255 * 0.07);
  const cb = Math.round(core.b * 255 * 0.06);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / (size - 1)) * 2 - 1;
      const v = (y / (size - 1)) * 2 - 1;
      const d2 = u * u + v * v;
      const a = Math.exp(-d2 * 2.2) * Math.max(0, 1 - d2) * 0.99;
      const idx = (y * size + x) * 4;
      data[idx] = cr;
      data[idx + 1] = cg;
      data[idx + 2] = cb;
      data[idx + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.userData.shared = true;
  tex.needsUpdate = true;
  cachedUnitShadowTex = tex;
  return tex;
}

/**
 * 《帝国时代2》式接地投影（D-348）：日光来自西北上方，投影按建筑高度向东南（+X, +Z）拖长。
 * `height` 缺省时按占地短边估算；w/d 为原接地软影尺寸，拖长部分叠加在东南侧。
 */
export function addGroundContactShadow(
  ctx: AnchorBuildContext,
  parent: THREE.Object3D,
  w: number,
  d: number,
  x: number,
  y: number,
  z: number,
  opacity = 0.42,
  height?: number,
): void {
  const h = height ?? Math.min(w, d) * 0.42;
  const drag = Math.min(h * WORLD_SHADOW_DRAG_PER_METER, Math.max(w, d) * 0.9) * Math.SQRT1_2;
  const sw = w + drag;
  const sd = d + drag;
  const geo = new THREE.PlaneGeometry(sw, sd);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: ctx.shadowTex,
    transparent: true,
    opacity: Math.min(0.92, opacity * 1.08),
    depthWrite: false,
  });
  const s = new THREE.Mesh(geo, mat);
  // 中心向东南偏移半个拖长量：西北边仍贴墙脚，东南侧拖出长影
  s.position.set(x + drag * 0.5, y + 0.04, z + drag * 0.5);
  parent.add(s);
}

