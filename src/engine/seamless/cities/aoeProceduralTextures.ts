/**
 * AoE2 决定版风格程序化 PBR 做旧贴图与凹凸法线工厂（128x128 无缝平铺，全站共享缓存 userData.shared = true）
 * - 100% 消费 tokens.css 白天真实日光色彩令牌（readSceneTokenColor），0 新增网络图片与外部依赖；
 * - 提供：切石凹凸图、手工灰泥凹凸图、古近东泥砖漫反射+凹凸套图、加利利玄武岩毛石漫反射+凹凸套图、红陶瓦楞凹凸图。
 */

import * as THREE from 'three';
import { readSceneTokenColor as readTokenColor } from '../sceneTokens';

export interface ProceduralTextureSet {
  map: THREE.DataTexture | null;
  bumpMap: THREE.DataTexture;
  bumpScale: number;
}

const TEX_SIZE = 128;

function hash2i(x: number, y: number, seed: number): number {
  const n = Math.imul(x & 127, 374761393) + Math.imul(y & 127, 668265263) + Math.imul(seed, 1442695041);
  const t = (n ^ (n >>> 13)) * 1274126177;
  return ((t ^ (t >>> 16)) >>> 0) / 4294967295;
}

function tileSmoothNoise(x: number, y: number, period: number, seed: number): number {
  const fx = (x / TEX_SIZE) * period;
  const fy = (y / TEX_SIZE) * period;
  const x0 = Math.floor(fx) % period;
  const y0 = Math.floor(fy) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const tx = fx - Math.floor(fx);
  const ty = fy - Math.floor(fy);
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const n00 = hash2i(x0, y0, seed);
  const n10 = hash2i(x1, y0, seed);
  const n01 = hash2i(x0, y1, seed);
  const n11 = hash2i(x1, y1, seed);
  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function finalizeTexture(data: Uint8Array, isColor: boolean): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, TEX_SIZE, TEX_SIZE, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  tex.needsUpdate = true;
  return tex;
}

function writePixel(
  buf: Uint8Array,
  idx: number,
  r: number,
  g: number,
  b: number,
  a = 255,
): void {
  buf[idx] = Math.max(0, Math.min(255, Math.round(r)));
  buf[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
  buf[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
  buf[idx + 3] = a;
}

let cachedAshlarBump: THREE.DataTexture | null = null;
let cachedPlasterBump: THREE.DataTexture | null = null;
let cachedTerracottaBump: THREE.DataTexture | null = null;
let cachedMudbrickSet: { map: THREE.DataTexture; bumpMap: THREE.DataTexture } | null = null;
let cachedBasaltSet: { map: THREE.DataTexture; bumpMap: THREE.DataTexture } | null = null;

/** 犹大/罗马切石凹凸法线高度图（错缝深沟 + 石块边缘微崩缺 + 石面颗粒） */
export function getAshlarBumpTexture(): THREE.DataTexture {
  if (cachedAshlarBump) return cachedAshlarBump;
  const buf = new Uint8Array(TEX_SIZE * TEX_SIZE * 4);
  const rows = 4;
  const cols = 3;
  const rowH = TEX_SIZE / rows;
  const colW = TEX_SIZE / cols;
  for (let y = 0; y < TEX_SIZE; y++) {
    const rowIdx = Math.floor(y / rowH);
    const localY = y - rowIdx * rowH;
    const xShift = (rowIdx % 2) * (colW * 0.5);
    for (let x = 0; x < TEX_SIZE; x++) {
      const sx = (x + xShift) % TEX_SIZE;
      const colIdx = Math.floor(sx / colW);
      const localX = sx - colIdx * colW;
      const edgeY = Math.min(localY, rowH - localY);
      const edgeX = Math.min(localX, colW - localX);
      const mortar = Math.min(edgeY, edgeX);
      const groove = mortar < 2.2 ? mortar / 2.2 : 1.0;
      const blockVar = hash2i(colIdx + rowIdx * 7, rowIdx, 19) * 0.14;
      const grain = tileSmoothNoise(x, y, 16, 41) * 0.16 + hash2i(x, y, 7) * 0.08;
      const chip = mortar < 4.5 && hash2i(Math.floor(x / 3), Math.floor(y / 3), 97) > 0.78 ? -0.18 : 0;
      const h = Math.max(0.05, Math.min(1, groove * (0.76 + blockVar + grain) + chip));
      const v = h * 255;
      writePixel(buf, (y * TEX_SIZE + x) * 4, v, v, v);
    }
  }
  cachedAshlarBump = finalizeTexture(buf, false);
  return cachedAshlarBump;
}

/** 古近东手工石灰泥抹面凹凸图（柔和镘刀波纹 + 细砂骨料质感） */
export function getPlasterBumpTexture(): THREE.DataTexture {
  if (cachedPlasterBump) return cachedPlasterBump;
  const buf = new Uint8Array(TEX_SIZE * TEX_SIZE * 4);
  for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
      const macro = tileSmoothNoise(x, y, 6, 13) * 0.48;
      const mid = tileSmoothNoise(x, y, 14, 29) * 0.32;
      const grit = hash2i(x, y, 53) * 0.2;
      const v = (macro + mid + grit) * 255;
      writePixel(buf, (y * TEX_SIZE + x) * 4, v, v, v);
    }
  }
  cachedPlasterBump = finalizeTexture(buf, false);
  return cachedPlasterBump;
}

/** 地中海红陶瓦楞凹凸图（纵向半圆筒瓦脊 + 横向搭接阶坎） */
export function getTerracottaRoofBumpTexture(): THREE.DataTexture {
  if (cachedTerracottaBump) return cachedTerracottaBump;
  const buf = new Uint8Array(TEX_SIZE * TEX_SIZE * 4);
  const ribPeriod = TEX_SIZE / 8;
  const courseH = TEX_SIZE / 5;
  for (let y = 0; y < TEX_SIZE; y++) {
    const cy = y % courseH;
    const stepLap = cy < 2.2 ? 0.35 : 0.72 + (cy / courseH) * 0.28;
    for (let x = 0; x < TEX_SIZE; x++) {
      const phase = ((x % ribPeriod) / ribPeriod) * Math.PI * 2;
      const rib = 0.5 + 0.45 * Math.cos(phase);
      const grit = hash2i(x, y, 83) * 0.08;
      const v = Math.min(1, rib * stepLap + grit) * 255;
      writePixel(buf, (y * TEX_SIZE + x) * 4, v, v, v);
    }
  }
  cachedTerracottaBump = finalizeTexture(buf, false);
  return cachedTerracottaBump;
}

/** 古埃及 / 美索不达米亚夯土泥砖套图（细横砌砖块 + 秸秆泥缝 + 墙面风化） */
export function getMudbrickTextureSet(): { map: THREE.DataTexture; bumpMap: THREE.DataTexture } {
  if (cachedMudbrickSet) return cachedMudbrickSet;
  const mapBuf = new Uint8Array(TEX_SIZE * TEX_SIZE * 4);
  const bumpBuf = new Uint8Array(TEX_SIZE * TEX_SIZE * 4);
  const cBrick = new THREE.Color(readTokenColor('--world-mudbrick'));
  const cLight = new THREE.Color(readTokenColor('--world-rock-sand'));
  const cMortar = new THREE.Color(readTokenColor('--arch-pitch'));
  const rows = 8;
  const cols = 4;
  const rowH = TEX_SIZE / rows;
  const colW = TEX_SIZE / cols;
  const tmp = new THREE.Color();

  for (let y = 0; y < TEX_SIZE; y++) {
    const rIdx = Math.floor(y / rowH);
    const ly = y - rIdx * rowH;
    const shift = (rIdx % 2) * (colW * 0.5);
    for (let x = 0; x < TEX_SIZE; x++) {
      const sx = (x + shift) % TEX_SIZE;
      const cIdx = Math.floor(sx / colW);
      const lx = sx - cIdx * colW;
      const edge = Math.min(Math.min(ly, rowH - ly), Math.min(lx, colW - lx));
      const isMortar = edge < 1.7;
      const brickTint = hash2i(cIdx + rIdx * 5, rIdx, 31);
      const straw = tileSmoothNoise(x, y, 24, 67) * 0.14 + hash2i(x, y, 109) * 0.08;

      if (isMortar) {
        tmp.copy(cMortar).lerp(cBrick, 0.25);
      } else {
        tmp.copy(cBrick).lerp(cLight, brickTint * 0.28 + straw * 0.3);
      }
      const idx = (y * TEX_SIZE + x) * 4;
      writePixel(mapBuf, idx, tmp.r * 255, tmp.g * 255, tmp.b * 255);
      const h = isMortar ? 0.22 + straw * 0.2 : 0.72 + brickTint * 0.14 + straw;
      const bv = Math.min(1, h) * 255;
      writePixel(bumpBuf, idx, bv, bv, bv);
    }
  }
  cachedMudbrickSet = {
    map: finalizeTexture(mapBuf, true),
    bumpMap: finalizeTexture(bumpBuf, false),
  };
  return cachedMudbrickSet;
}

/** 加利利黑玄武岩不规则毛石套图（深青灰玄武岩块 + 浅灰石灰勾缝，复刻迦百农实景质感） */
export function getBasaltTextureSet(): { map: THREE.DataTexture; bumpMap: THREE.DataTexture } {
  if (cachedBasaltSet) return cachedBasaltSet;
  const mapBuf = new Uint8Array(TEX_SIZE * TEX_SIZE * 4);
  const bumpBuf = new Uint8Array(TEX_SIZE * TEX_SIZE * 4);
  const cBasalt = new THREE.Color(readTokenColor('--arch-basalt'));
  const cDeep = new THREE.Color(readTokenColor('--world-rock-deep'));
  const cMortar = new THREE.Color(readTokenColor('--arch-limestone-shade'));
  const rows = 5;
  const rowH = TEX_SIZE / rows;
  const tmp = new THREE.Color();

  for (let y = 0; y < TEX_SIZE; y++) {
    const rIdx = Math.floor(y / rowH);
    const ly = y - rIdx * rowH;
    const cols = rIdx % 2 === 0 ? 4 : 3;
    const colW = TEX_SIZE / cols;
    const shift = (rIdx * 17) % TEX_SIZE;
    for (let x = 0; x < TEX_SIZE; x++) {
      const sx = (x + shift) % TEX_SIZE;
      const cIdx = Math.floor(sx / colW);
      const lx = sx - cIdx * colW;
      const wobble = (tileSmoothNoise(x, y, 12, 73) - 0.5) * 2.4;
      const edge = Math.min(Math.min(ly, rowH - ly), Math.min(lx, colW - lx)) + wobble;
      const isMortar = edge < 2.1;
      const rockSeed = hash2i(cIdx + rIdx * 11, rIdx, 59);
      const pore = hash2i(x, y, 131) * 0.12;

      if (isMortar) {
        tmp.copy(cMortar).lerp(cBasalt, 0.38);
      } else {
        tmp.copy(cBasalt).lerp(cDeep, rockSeed * 0.34).offsetHSL(0, 0, pore * 0.25);
      }
      const idx = (y * TEX_SIZE + x) * 4;
      writePixel(mapBuf, idx, tmp.r * 255, tmp.g * 255, tmp.b * 255);
      const h = isMortar ? 0.24 : 0.74 + rockSeed * 0.16 + pore;
      const bv = Math.min(1, h) * 255;
      writePixel(bumpBuf, idx, bv, bv, bv);
    }
  }
  cachedBasaltSet = {
    map: finalizeTexture(mapBuf, true),
    bumpMap: finalizeTexture(bumpBuf, false),
  };
  return cachedBasaltSet;
}

/** 按文明石质风貌返回程序化材质纹理配置（无需替换已有石灰岩 WebP，自动叠加 bumpMap） */
export function resolveStoneMaterialTextures(stoneTone: string): ProceduralTextureSet {
  if (stoneTone === 'basalt') {
    const set = getBasaltTextureSet();
    return { map: set.map, bumpMap: set.bumpMap, bumpScale: 0.42 };
  }
  if (stoneTone === 'mudbrick' || stoneTone === 'egypt_mud' || stoneTone === 'meso_brick') {
    const set = getMudbrickTextureSet();
    return { map: set.map, bumpMap: set.bumpMap, bumpScale: 0.36 };
  }
  return { map: null, bumpMap: getAshlarBumpTexture(), bumpScale: 0.34 };
}
