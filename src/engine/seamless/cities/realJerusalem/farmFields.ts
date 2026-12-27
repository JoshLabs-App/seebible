/**
 * 《帝国时代 2》式农田通用构建器（D-350）：贴地铺面田块 + 低矮土石埂 + 农夫沿垄劳作 + 牛拉犁 + 麦捆。
 *
 * - 输入一组 FarmFieldSpec（本地坐标，单位任意），田块大小决定网格疏密、垄距、埂石大小与人手多少；
 * - 田面细分网格逐顶点吸附地形、只抬高 LIFT 防闪，外沿不规则羽化融进土地，无立体厚板；
 * - 坡上落差大的田沿等高线加横向土石埂表现梯田台阶；
 * - 合并为 6 个 DrawCall：田面 / 土石埂与麦捆 / 男农夫 / 女农夫 / 牛犁队 / 脚底阴影；update 传 zoom < 10 时冻结。
 * 真实比例耶路撒冷的城外农田由 farmBelt.ts 生成数据后调用本模块。
 */

import * as THREE from 'three';
import { type AnchorBuildContext } from '../../typesAndTargets';
import { readSceneTokenColor as readTokenColor } from '../../sceneTokens';
import { computeEightDirCell, patchInstancedDirectionalMaterial } from '../../../spectacle/directionalSpriteSheet';
import { loadCityTexture } from '../cityTextureCache';
import { createSolidUnitShadowTexture, PERSON_FOOT_SHADOW_OPACITY } from '../livingCityPrimitives';
import type { CityEraPhase } from '../livingCityTypes';

export type FarmFieldKind = 'barley' | 'wheat' | 'flax' | 'garden' | 'fallow' | 'ploughed' | 'stubble';

export interface FarmFieldSpec {
  id: string;
  kind: FarmFieldKind;
  /** 田块中心（城市本地坐标） */
  x: number;
  z: number;
  /** 沿垄长度（本地 u 轴）与横向宽度（本地 v 轴） */
  w: number;
  d: number;
  /** 本地 u 轴相对世界 +x 的夹角（弧度） */
  rot: number;
  sourceRef: string;
  certainty: '考古确凿' | '主流拟定' | '两说并陈';
  eraPhases: CityEraPhase[];
}


type FarmerStyle = 'reap' | 'pull' | 'tend' | 'clear' | 'sow' | 'glean' | 'ploughman';

/** 每类田的劳作者：性别、动作节奏（走 n 米停 t 秒弯腰） */
const KIND_WORKERS: Record<FarmFieldKind, Array<{ woman: boolean; style: FarmerStyle }>> = {
  barley: [{ woman: false, style: 'reap' }, { woman: true, style: 'reap' }],
  wheat: [{ woman: false, style: 'reap' }, { woman: true, style: 'glean' }],
  flax: [{ woman: true, style: 'pull' }],
  garden: [{ woman: true, style: 'tend' }, { woman: false, style: 'tend' }],
  fallow: [{ woman: false, style: 'clear' }],
  ploughed: [{ woman: false, style: 'ploughman' }, { woman: false, style: 'sow' }],
  stubble: [{ woman: true, style: 'glean' }, { woman: true, style: 'glean' }],
};

const STYLE_RHYTHM: Record<Exclude<FarmerStyle, 'ploughman'>, { step: number; stop: number; speed: number }> = {
  reap: { step: 1.6, stop: 2.2, speed: 0.5 },
  pull: { step: 1.2, stop: 2.6, speed: 0.42 },
  tend: { step: 1.0, stop: 3.0, speed: 0.4 },
  clear: { step: 2.6, stop: 1.6, speed: 0.48 },
  sow: { step: 4.0, stop: 0.7, speed: 0.46 },
  glean: { step: 0.9, stop: 2.4, speed: 0.38 },
};

/** 田色全部由现有令牌混出（入口 CSS 贴 16KB 预算，不加新令牌）：[底色, 混入色, 混入比例] */
const KIND_MIX: Record<FarmFieldKind, [string, string, number]> = {
  barley: ['--world-rock-ochre', '--arch-gold', 0.35],
  wheat: ['--world-rock-sand', '--arch-gold', 0.18],
  flax: ['--world-riparian-reed', '--world-water-coast', 0.22],
  garden: ['--world-riparian-reed', '--world-riparian-lush', 0.5],
  fallow: ['--world-mudbrick', '--world-rock-basalt', 0.3],
  ploughed: ['--world-rock-basalt', '--world-rock-deep', 0.4],
  stubble: ['--world-rock-crest', '--world-rock-sand', 0.5],
};

const FARMER_HEIGHT = 4.0;
const OX_SPEED = 0.5;
/** 田面铺面网格间距、边缘羽化宽度、离地高度（只为防闪） */
const GRID = 0.5;
const GRID_MAX = 2.2;
const EDGE_FADE = 1.4;
const LIFT = 0.1;

interface FieldRuntime {
  spec: FarmFieldSpec;
  cos: number;
  sin: number;
  /** 当前地形高程采样（城市本地坐标） */
  sample: (x: number, z: number) => number;
  /** 田块尺度系数：大田的网格、垄距、埂石、人手按它放大（小田为 1） */
  sf: number;
}

interface FarmerRuntime {
  field: FieldRuntime;
  woman: boolean;
  slot: number;
  style: FarmerStyle;
  laneV: number;
  phase: number;
  scale: number;
  teamIdx: number;
  lastDx: number;
  lastDz: number;
}

interface OxTeamRuntime {
  field: FieldRuntime;
  laneV: number;
  phase: number;
}

export interface FarmFieldsHandle {
  group: THREE.Group;
  resnapTerrain: (sampleLocalY: (x: number, z: number) => number) => void;
  update: (elapsedSec: number, bearingRad: number, zoom: number) => void;
}

function toWorld(f: FieldRuntime, u: number, v: number): [number, number] {
  return [f.spec.x + u * f.cos - v * f.sin, f.spec.z + u * f.sin + v * f.cos];
}

function heightAt(f: FieldRuntime, u: number, v: number): number {
  const [x, z] = toWorld(f, u, v);
  return f.sample(x, z);
}

/** 田块沿坡最大落差方向与落差（决定是否加横向梯田土石埂） */
function slopeAxis(f: FieldRuntime): { axis: 'u' | 'v'; range: number } {
  const { w, d } = f.spec;
  const du = Math.abs(heightAt(f, w / 2, 0) - heightAt(f, -w / 2, 0));
  const dv = Math.abs(heightAt(f, 0, d / 2) - heightAt(f, 0, -d / 2));
  return du >= dv ? { axis: 'u', range: du } : { axis: 'v', range: dv };
}

function smooth01(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/** 两层值噪声：大块斑驳 + 细碎深浅 */
function mottle(x: number, z: number): number {
  const vn = (px: number, pz: number) => {
    const ix = Math.floor(px);
    const iz = Math.floor(pz);
    const fx = px - ix;
    const fz = pz - iz;
    const sx = fx * fx * (3 - 2 * fx);
    const sz = fz * fz * (3 - 2 * fz);
    const a = hash01(ix, iz);
    const b = hash01(ix + 1, iz);
    const c = hash01(ix, iz + 1);
    const d = hash01(ix + 1, iz + 1);
    return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
  };
  return vn(x * 0.28, z * 0.28) * 0.65 + vn(x * 1.1 + 7.3, z * 1.1 - 3.1) * 0.35;
}

/** 64×64 灰度垄沟纹理：亮垄背 + 暗垄沟 + 细碎土粒（无需 DOM canvas） */
function createFurrowTexture(): THREE.DataTexture {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  let seed = 9173;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let y = 0; y < size; y++) {
    const ridge = 0.5 + 0.5 * Math.cos((y / size) * Math.PI * 2);
    for (let x = 0; x < size; x++) {
      const g = 0.66 + ridge * 0.34 - rnd() * 0.16;
      const v = Math.max(0, Math.min(255, Math.round(g * 255)));
      const i = (y * size + x) * 4;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

class GeoBuf {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  uv: number[] = [];
  idx: number[] = [];

  quad(p: number[][], n: number[], c: THREE.Color, uv?: number[][]): void {
    const base = this.pos.length / 3;
    for (let i = 0; i < 4; i++) {
      this.pos.push(p[i][0], p[i][1], p[i][2]);
      this.nor.push(n[0], n[1], n[2]);
      this.col.push(c.r, c.g, c.b);
      this.uv.push(uv ? uv[i][0] : 0, uv ? uv[i][1] : 0);
    }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /** 绕 Y 轴旋转 rotY 的长方体（ex/ey/ez 为半尺寸），顶面略提亮、侧面略压暗 */
  box(cx: number, cy: number, cz: number, ex: number, ey: number, ez: number, rotY: number, c: THREE.Color): void {
    const co = Math.cos(rotY);
    const si = Math.sin(rotY);
    const P = (lx: number, ly: number, lz: number) => [cx + lx * co + lz * si, cy + ly, cz - lx * si + lz * co];
    const N = (lx: number, lz: number) => [lx * co + lz * si, 0, -lx * si + lz * co];
    const top = c.clone().multiplyScalar(1.08);
    const side = c.clone().multiplyScalar(0.86);
    this.quad([P(-ex, ey, ez), P(ex, ey, ez), P(ex, ey, -ez), P(-ex, ey, -ez)], [0, 1, 0], top);
    this.quad([P(-ex, -ey, ez), P(ex, -ey, ez), P(ex, ey, ez), P(-ex, ey, ez)], N(0, 1), side);
    this.quad([P(ex, -ey, -ez), P(-ex, -ey, -ez), P(-ex, ey, -ez), P(ex, ey, -ez)], N(0, -1), side);
    this.quad([P(ex, -ey, ez), P(ex, -ey, -ez), P(ex, ey, -ez), P(ex, ey, ez)], N(1, 0), c);
    this.quad([P(-ex, -ey, -ez), P(-ex, -ey, ez), P(-ex, ey, ez), P(-ex, ey, -ez)], N(-1, 0), c);
  }

  toGeometry(withUv: boolean): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (withUv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

function hash01(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

interface FarmPalette {
  kinds: Record<FarmFieldKind, THREE.Color>;
  bundEarth: THREE.Color;
  bundStone: THREE.Color;
  reed: THREE.Color;
  soilDark: THREE.Color;
  straw: THREE.Color;
  leaf: THREE.Color;
  flaxBloom: THREE.Color;
  oxHide: THREE.Color;
  horn: THREE.Color;
  wood: THREE.Color;
}

function readFarmPalette(): FarmPalette {
  const col = (v: string) => new THREE.Color(readTokenColor(v));
  const kinds = {} as Record<FarmFieldKind, THREE.Color>;
  for (const k of Object.keys(KIND_MIX) as FarmFieldKind[]) {
    const [base, mix, t] = KIND_MIX[k];
    kinds[k] = col(base).lerp(col(mix), t);
  }
  return {
    kinds,
    bundEarth: col('--world-mudbrick').lerp(col('--world-rock-basalt'), 0.22),
    bundStone: col('--world-rock-ochre').lerp(col('--world-mudbrick'), 0.4),
    reed: col('--world-riparian-reed'),
    soilDark: kinds.ploughed.clone(),
    straw: kinds.wheat.clone(),
    leaf: col('--world-riparian-lush'),
    flaxBloom: col('--world-water-coast'),
    oxHide: col('--world-rock-basalt').lerp(col('--world-rock-deep'), 0.35),
    horn: col('--arch-limestone'),
    wood: col('--arch-pitch'),
  };
}

/** 田面逐顶点颜色：作物深浅斑驳、垄间明暗、菜园一畦一畦、牛犁田半翻半未翻、麦茬浅金 */
function drapeColor(pal: FarmPalette, f: FieldRuntime, v: number, x: number, z: number): THREE.Color {
  const kind = f.spec.kind;
  const m = mottle(x / f.sf + f.spec.x * 0.37, z / f.sf - f.spec.z * 0.29);
  const fleck = hash01(Math.floor((x * 3.1) / f.sf), Math.floor((z * 3.1) / f.sf));
  let c: THREE.Color;
  if (kind === 'garden') {
    const bed = (v + f.spec.d / 2) / (1.6 * f.sf);
    const inPath = bed - Math.floor(bed) < 0.3;
    c = inPath ? pal.kinds.fallow.clone() : pal.kinds.garden.clone().lerp(pal.leaf, 0.1 + m * 0.25);
  } else if (kind === 'ploughed') {
    const turned = smooth01(0.6 * f.sf, -0.6 * f.sf, v - 0.2 + (m - 0.5) * 0.8 * f.sf);
    c = pal.kinds.fallow.clone().lerp(pal.kinds.ploughed, turned);
  } else if (kind === 'flax') {
    c = pal.kinds.flax.clone().lerp(pal.kinds.fallow, 0.18 + m * 0.2);
    if (fleck > 0.82) c.lerp(pal.flaxBloom, 0.45);
  } else if (kind === 'barley' || kind === 'wheat') {
    // 成熟麦田里夹着几片还泛青的
    c = pal.kinds[kind].clone().lerp(pal.reed, Math.max(0, m - 0.62) * 0.9);
  } else {
    c = pal.kinds[kind].clone();
  }
  return c.multiplyScalar(0.84 + m * 0.26 + (fleck - 0.5) * 0.06);
}

/** 一粒不规则干砌石 / 土块：低矮、随机大小与转角、半埋进地里 */
function bundRock(g: GeoBuf, f: FieldRuntime, pal: FarmPalette, u: number, v: number, tall: number, seed: number): void {
  const r1 = hash01(seed, u * 7.1 + v);
  const r2 = hash01(v * 3.3, seed + u);
  const r3 = hash01(u + seed * 0.7, v * 1.9);
  const k = f.sf;
  const [x, z] = toWorld(f, u + (r1 - 0.5) * 0.25 * k, v + (r2 - 0.5) * 0.25 * k);
  const ex = (0.26 + r1 * 0.22) * k;
  const ez = (0.2 + r2 * 0.16) * k;
  const ey = (0.08 + r3 * 0.1) * tall * Math.sqrt(k);
  const c = pal.bundEarth.clone().lerp(pal.bundStone, r3 * 0.8).multiplyScalar(0.88 + r1 * 0.2);
  g.box(x, f.sample(x, z) + ey * 0.35, z, ex, ey, ez, -f.spec.rot + (r2 - 0.5) * 1.2, c);
}

function buildStatic(fields: FieldRuntime[], pal: FarmPalette): { surface: THREE.BufferGeometry; stone: THREE.BufferGeometry } {
  const pos: number[] = [];
  const col: number[] = [];
  const uvs: number[] = [];
  const nor: number[] = [];
  const idxArr: number[] = [];
  const stone = new GeoBuf();
  for (const f of fields) {
    const { w, d, kind } = f.spec;
    // 1) 细分网格逐顶点贴 DEM 的田面铺面，边缘不规则羽化融进土地
    const fade = EDGE_FADE * f.sf;
    const grid = Math.max(GRID, Math.min(GRID_MAX, Math.min(w, d) / 16));
    const hu = w / 2 + fade;
    const hv = d / 2 + fade;
    const nu = Math.ceil((2 * hu) / grid);
    const nv = Math.ceil((2 * hv) / grid);
    const base = pos.length / 3;
    for (let i = 0; i <= nu; i++) {
      for (let j = 0; j <= nv; j++) {
        const u = -hu + (2 * hu * i) / nu;
        const v = -hv + (2 * hv * j) / nv;
        const [x, z] = toWorld(f, u, v);
        const edge = Math.min(w / 2 - Math.abs(u), d / 2 - Math.abs(v)) + (mottle((x * 2.3) / f.sf, (z * 2.3) / f.sf) - 0.5) * 0.9 * f.sf;
        const alpha = smooth01(-fade, 0.5 * f.sf, edge);
        const c = drapeColor(pal, f, v, x, z);
        pos.push(x, f.sample(x, z) + LIFT, z);
        nor.push(0, 1, 0);
        col.push(c.r, c.g, c.b, alpha);
        // 垄沟沿 u 轴延伸：纹理 v 随横向 v 变化，约 1.1 一垄；菜园与休耕地垄更密
        const rowPitch = (kind === 'garden' ? 0.8 : kind === 'fallow' ? 0.9 : 1.1) * f.sf;
        uvs.push((u * 0.25) / f.sf, v / rowPitch);
      }
    }
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const a = base + i * (nv + 1) + j;
        const b = a + nv + 1;
        idxArr.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    // 2) 四周低矮不规则土石埂（不连成整齐长条，偶有缺口）
    let seed = f.spec.x * 13.7 + f.spec.z;
    const ring: Array<[number, number, number, number]> = [
      [-w / 2, -d / 2, w / 2, -d / 2],
      [w / 2, -d / 2, w / 2, d / 2],
      [w / 2, d / 2, -w / 2, d / 2],
      [-w / 2, d / 2, -w / 2, -d / 2],
    ];
    for (const [u0, v0, u1, v1] of ring) {
      const len = Math.hypot(u1 - u0, v1 - v0);
      const n = Math.max(2, Math.round(len / (0.62 * f.sf)));
      for (let k = 0; k < n; k++) {
        seed += 1.37;
        if (hash01(seed, k) < 0.12) continue;
        const t = (k + 0.5) / n;
        bundRock(stone, f, pal, u0 + (u1 - u0) * t, v0 + (v1 - v0) * t, 1, seed);
      }
    }
    // 3) 坡上的田：沿等高线加横向梯田土石埂（台阶立面用土石色、高低起伏）
    const sl = slopeAxis(f);
    const steps = Math.min(3, Math.floor(sl.range / (0.9 * Math.sqrt(f.sf))));
    for (let sIdx = 1; sIdx <= steps; sIdx++) {
      const len = sl.axis === 'u' ? w : d;
      const along = -len / 2 + (len * sIdx) / (steps + 1);
      const span = sl.axis === 'u' ? d : w;
      const n = Math.max(2, Math.round(span / (0.55 * f.sf)));
      for (let k = 0; k < n; k++) {
        seed += 2.11;
        const o = -span / 2 + (span * (k + 0.5)) / n;
        const wob = (hash01(seed, sIdx) - 0.5) * 0.4;
        if (sl.axis === 'u') bundRock(stone, f, pal, along + wob, o, 1.8, seed);
        else bundRock(stone, f, pal, o, along + wob, 1.8, seed);
      }
    }
    // 收割后的麦茬地：一行行立起的麦捆垛（得 2:7 在捆中拾取打下的穗子）
    if (kind === 'stubble') {
      for (let u = -w / 2 + 1.6 * f.sf; u <= w / 2 - 1.4 * f.sf; u += 2.4 * f.sf) {
        for (let v = -d / 2 + 1.6 * f.sf; v <= d / 2 - 1.4 * f.sf; v += 2.6 * f.sf) {
          const [x, z] = toWorld(f, u, v);
          const y = heightAt(f, u, v);
          const c = pal.straw.clone().multiplyScalar(0.92 + hash01(u * 3, v) * 0.14);
          stone.box(x, y + 0.55, z, 0.42, 0.6, 0.42, -f.spec.rot + hash01(u, v) * 0.8, c);
          stone.box(x, y + 1.27, z, 0.26, 0.14, 0.26, -f.spec.rot, c.clone().multiplyScalar(0.92));
        }
      }
    }
    // 麦田田角：未割尽的一角与少量禾捆（利 23:22）
    if (kind === 'wheat' || kind === 'barley') {
      for (let k = 0; k < 3; k++) {
        const u = w / 2 - 1.3 - k * 1.3;
        const v = -d / 2 + 1.2;
        const [x, z] = toWorld(f, u, v);
        stone.box(x, heightAt(f, u, v) + 0.45, z, 0.38, 0.5, 0.38, -f.spec.rot, pal.straw);
      }
    }
  }
  const surface = new THREE.BufferGeometry();
  surface.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  surface.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  surface.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  surface.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  surface.setIndex(idxArr);
  surface.computeVertexNormals();
  surface.computeBoundingSphere();
  return { surface, stone: stone.toGeometry(false) };
}


/** 一组牛犁队：两头公牛 + 轭 + 辕 + 木犁（本地 +x 朝前，原点在地面） */
function buildOxTeamGeometry(pal: FarmPalette): THREE.BufferGeometry {
  const g = new GeoBuf();
  for (const oz of [-0.8, 0.8]) {
    const hide = pal.oxHide.clone().multiplyScalar(oz < 0 ? 1.0 : 0.88);
    g.box(0, 1.6, oz, 1.3, 0.6, 0.55, 0, hide);
    g.box(1.6, 2.0, oz, 0.4, 0.35, 0.33, 0, hide.clone().multiplyScalar(0.9));
    g.box(1.75, 2.45, oz, 0.08, 0.08, 0.45, 0, pal.horn);
    for (const lx of [-0.9, 0.9]) {
      for (const lz of [-0.3, 0.3]) g.box(lx, 0.5, oz + lz, 0.12, 0.5, 0.12, 0, hide.clone().multiplyScalar(0.75));
    }
  }
  g.box(1.15, 2.35, 0, 0.1, 0.1, 1.35, 0, pal.wood);
  g.box(-0.75, 1.1, 0, 1.9, 0.07, 0.07, 0, pal.wood);
  g.box(-2.75, 0.45, 0, 0.45, 0.08, 0.08, 0, pal.wood);
  g.box(-3.05, 0.85, 0, 0.07, 0.55, 0.07, 0, pal.wood);
  return g.toGeometry(false);
}

function makeFarmerMesh(ctx: AnchorBuildContext, url: string, count: number, name: string) {
  const geo = new THREE.PlaneGeometry(FARMER_HEIGHT, FARMER_HEIGHT);
  geo.translate(0, FARMER_HEIGHT * 0.5, 0);
  const mat = new THREE.MeshBasicMaterial({
    transparent: true,
    alphaTest: 0.36,
    side: THREE.DoubleSide, forceSinglePass: true,
    color: ctx.palette.spriteTint,
  });
  mat.map = loadCityTexture(ctx, url, { noMipmap: true, transparentPlaceholder: true }, (t) => {
    mat.map = t;
    mat.needsUpdate = true;
  });
  patchInstancedDirectionalMaterial(mat, 5, 4);
  const dirAttr = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, count) * 2), 2);
  dirAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aDirCell', dirAttr);
  const rowAttr = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, count)), 1);
  rowAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aAnimRow', rowAttr);
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, count));
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.count = count;
  return { mesh, dirAttr, rowAttr };
}

/** 往返（ping-pong）行走：返回沿 u 的位置与方向（+1/-1） */
function pingPong(dist: number, half: number): { u: number; dir: number } {
  const L = Math.max(0.5, half * 2);
  const p = ((dist % (2 * L)) + 2 * L) % (2 * L);
  return p < L ? { u: -half + p, dir: 1 } : { u: half - (p - L), dir: -1 };
}

export function buildFarmFields(ctx: AnchorBuildContext, specs: ReadonlyArray<FarmFieldSpec>, name = 'farm-fields'): FarmFieldsHandle {
  const group = new THREE.Group();
  group.name = name;
  const pal = readFarmPalette();

  const fields: FieldRuntime[] = specs.map((spec) => ({
    spec,
    cos: Math.cos(spec.rot),
    sin: Math.sin(spec.rot),
    sample: () => 0,
    sf: Math.max(1, Math.min(spec.w, spec.d) / 10),
  }));

  const furrowTex = createFurrowTexture();
  const surfaceMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    map: furrowTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    side: THREE.DoubleSide, forceSinglePass: true,
  });
  const stoneMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const initial = buildStatic(fields, pal);
  const surfaceMesh = new THREE.Mesh(initial.surface, surfaceMat);
  surfaceMesh.name = `${name}-surfaces`;
  const stoneMesh = new THREE.Mesh(initial.stone, stoneMat);
  stoneMesh.name = `${name}-bunds-sheaves`;
  group.add(surfaceMesh, stoneMesh);

  // 劳作者与牛犁队
  const farmers: FarmerRuntime[] = [];
  const teams: OxTeamRuntime[] = [];
  let menCount = 0;
  let womenCount = 0;
  fields.forEach((f, fi) => {
    const workers = KIND_WORKERS[f.spec.kind];
    let teamIdx = -1;
    if (f.spec.kind === 'ploughed') {
      teamIdx = teams.length;
      teams.push({ field: f, laneV: 0.2, phase: fi * 3.7 });
    }
    // 大田多派一组人手（同类动作，换一条垄）
    const crew = f.sf > 2 ? [...workers, ...workers.filter((wk) => wk.style !== 'ploughman')] : workers;
    crew.forEach((wk, k) => {
      const slot = wk.woman ? womenCount++ : menCount++;
      const lanes = [-0.22, 0.24, -0.38, 0.4];
      const laneV = lanes[k % lanes.length] * f.spec.d + (wk.style === 'sow' ? -0.5 * f.sf : 0);
      farmers.push({
        field: f,
        woman: wk.woman,
        slot,
        style: wk.style,
        laneV,
        phase: hash01(fi, k) * 40,
        scale: 0.94 + hash01(k, fi) * 0.1,
        teamIdx: wk.style === 'ploughman' ? teamIdx : -1,
        lastDx: f.cos,
        lastDz: f.sin,
      });
    });
  });

  const men = makeFarmerMesh(ctx, '/sprites/crowd/ot_man_1_8dir.webp', menCount, `${name}-men`);
  const women = makeFarmerMesh(ctx, '/sprites/crowd/ot_woman_1_8dir.webp', womenCount, `${name}-women`);
  group.add(men.mesh, women.mesh);

  const oxMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const oxMesh = new THREE.InstancedMesh(buildOxTeamGeometry(pal), oxMat, Math.max(1, teams.length));
  oxMesh.name = `${name}-ox-teams`;
  oxMesh.frustumCulled = false;
  oxMesh.count = teams.length;
  group.add(oxMesh);

  const shadowGeo = new THREE.PlaneGeometry(2.4, 1.6);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: createSolidUnitShadowTexture(ctx),
    transparent: true,
    opacity: PERSON_FOOT_SHADOW_OPACITY,
    depthWrite: false,
  });
  const shadowSlots = farmers.length + teams.length;
  const shadowMesh = new THREE.InstancedMesh(shadowGeo, shadowMat, Math.max(1, shadowSlots));
  shadowMesh.name = `${name}-shadows`;
  shadowMesh.frustumCulled = false;
  shadowMesh.count = shadowSlots;
  group.add(shadowMesh);

  const dummy = new THREE.Object3D();
  let initialized = false;

  const teamPose = (t: OxTeamRuntime, time: number) => {
    const half = t.field.spec.w / 2 - 3.4;
    return pingPong(t.phase + time * OX_SPEED, half);
  };

  const update = (elapsedSec: number, bearingRad: number, zoom: number) => {
    if (initialized && zoom < 10) return;
    initialized = true;
    const time = zoom >= 10 ? elapsedSec : 0;
    const toCamX = Math.sin(bearingRad);
    const toCamZ = Math.cos(bearingRad);
    let shadowIdx = 0;

    teams.forEach((t, i) => {
      const f = t.field;
      const pose = teamPose(t, time);
      const [x, z] = toWorld(f, pose.u, t.laneV);
      const y = heightAt(f, pose.u, t.laneV) + Math.abs(Math.sin(time * 3.2)) * 0.04;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, -f.spec.rot + (pose.dir < 0 ? Math.PI : 0), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      oxMesh.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x + 0.4, y + 0.05, z + 0.3);
      dummy.rotation.set(0, -f.spec.rot, 0);
      dummy.scale.set(2.2, 1, 1.6);
      dummy.updateMatrix();
      shadowMesh.setMatrixAt(shadowIdx++, dummy.matrix);
    });

    for (const fm of farmers) {
      const f = fm.field;
      const half = f.spec.w / 2 - 1.2;
      let u: number;
      let v = fm.laneV;
      let dir: number;
      let bending = false;
      let walked: number;
      if (fm.style === 'ploughman' && fm.teamIdx >= 0) {
        const pose = teamPose(teams[fm.teamIdx], time);
        dir = pose.dir;
        u = pose.u - dir * 3.6;
        v = teams[fm.teamIdx].laneV;
        walked = time * OX_SPEED;
      } else {
        const r = STYLE_RHYTHM[fm.style as Exclude<FarmerStyle, 'ploughman'>];
        const walkT = r.step / r.speed;
        const T = walkT + r.stop;
        const tt = fm.phase + time;
        const n = Math.floor(tt / T);
        const inCycle = tt - n * T;
        bending = inCycle > walkT;
        walked = n * r.step + Math.min(inCycle, walkT) * r.speed;
        const pose = pingPong(walked, half);
        u = pose.u;
        dir = pose.dir;
      }
      const dx = f.cos * dir;
      const dz = f.sin * dir;
      fm.lastDx = dx;
      fm.lastDz = dz;
      const [x, z] = toWorld(f, u, v);
      const y = heightAt(f, u, v) + 0.02;
      const target = fm.woman ? women : men;
      const cell = computeEightDirCell(fm.lastDx, fm.lastDz, toCamX, toCamZ);
      target.dirAttr.setXY(fm.slot, cell.col, cell.flipX);
      const frame = bending ? 1 : Math.floor(walked / 0.6 + fm.slot * 1.618) % 4;
      target.rowAttr.setX(fm.slot, frame);
      // 弯腰：身体压低 + 轻微起伏（拾穗、拔麻、锄草）
      const bendScale = bending ? 0.8 + 0.04 * Math.sin(time * 2.2 + fm.phase) : 1;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, bearingRad, 0);
      dummy.scale.set(fm.scale, fm.scale * bendScale, 1);
      dummy.updateMatrix();
      target.mesh.setMatrixAt(fm.slot, dummy.matrix);
      dummy.position.set(x + 0.36, y + 0.05, z + 0.28);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(fm.scale * 0.8, 1, fm.scale * 0.8);
      dummy.updateMatrix();
      shadowMesh.setMatrixAt(shadowIdx++, dummy.matrix);
    }

    men.mesh.instanceMatrix.needsUpdate = true;
    women.mesh.instanceMatrix.needsUpdate = true;
    men.dirAttr.needsUpdate = true;
    men.rowAttr.needsUpdate = true;
    women.dirAttr.needsUpdate = true;
    women.rowAttr.needsUpdate = true;
    oxMesh.instanceMatrix.needsUpdate = true;
    shadowMesh.instanceMatrix.needsUpdate = true;
  };

  const resnapTerrain = (sampleLocalY: (x: number, z: number) => number) => {
    for (const f of fields) f.sample = sampleLocalY;
    const next = buildStatic(fields, pal);
    surfaceMesh.geometry.dispose();
    stoneMesh.geometry.dispose();
    surfaceMesh.geometry = next.surface;
    stoneMesh.geometry = next.stone;
    initialized = false;
    update(0, 0, 0);
  };

  update(0, 0, 0);
  return { group, resnapTerrain, update };
}
