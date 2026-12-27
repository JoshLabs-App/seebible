/**
 * 犹大合院 / 市集 / 角楼 AoE2 式外观套件（城内与城郊共用，和 judeanDwellingKit 同一套色板与推盒子接口）
 * - 合院：三翼平顶屋围出铺石中庭，前院矮墙开门，后翼两层带木梁头，中庭有石井与陶罐，柱廊布篷；
 * - 市集：灰泥后墙 + 三个木架摊位，条纹布篷（两色相间）、柜台、一筐筐货（谷、无花果、陶器、布匹）；
 * - 角楼：收分石基 + 方塔身 + 箭窗 + 雉堞一圈 + 木挑台撑梁 + 底门。
 * 局部坐标：正面朝 +Z；所有体块收在给定 w×d 之内，保证 check:cities 防穿模 footprint 仍然成立。
 */

import * as THREE from 'three';
import { readSceneTokenColor as readTokenColor } from '../sceneTokens';
import { dwellingPalette, hash01, pushParapet, type DwellingKit } from './judeanDwellingKit';

export interface CompoundShape {
  w: number;
  h: number;
  d: number;
  plinthSink?: number;
  baseTone?: THREE.Color;
}

let goods: THREE.Color[] | null = null;
function goodsColors(): THREE.Color[] {
  if (goods) return goods;
  goods = [
    new THREE.Color(readTokenColor('--arch-gold')),
    new THREE.Color(readTokenColor('--flora-fig-canopy')),
    new THREE.Color(readTokenColor('--map-settlement-roof')),
    new THREE.Color(readTokenColor('--arch-purple')),
    new THREE.Color(readTokenColor('--world-rock-ochre')),
  ];
  return goods;
}

function tones(shape: CompoundShape, seed: number) {
  const p = dwellingPalette();
  const base = p.plasters[Math.floor(hash01(seed, 1) * p.plasters.length) % p.plasters.length];
  const plaster = shape.baseTone ? base.clone().lerp(shape.baseTone, 0.55) : base.clone();
  const light = plaster.clone().lerp(new THREE.Color(1, 1, 1), 0.12);
  return { p, plaster, light };
}

/** 一面墙的伸出木梁头（沿 x 排，朝 +Z 伸出） */
function beamRow(kit: DwellingKit, col: THREE.Color, x0: number, x1: number, y: number, z: number): void {
  const n = Math.max(2, Math.round((x1 - x0) / 1.25));
  for (let i = 0; i < n; i++) {
    kit.accent(0.24, 0.24, 0.56, x0 + ((x1 - x0) / n) * (i + 0.5), y, z + 0.24, col);
  }
}

export function buildCourtyardAoe(kit: DwellingKit, shape: CompoundShape, seed: number): void {
  const { p, plaster, light } = tones(shape, seed);
  const { w, h, d } = shape;
  const sink = shape.plinthSink ?? 0;
  const r = (s: number) => hash01(seed, s);

  // 整片石台基 + 中庭铺石
  kit.stone(w, 0.6 + sink, d, 0, (0.6 - sink) * 0.5, 0, p.stoneShade);
  kit.stone(w * 0.52, 0.08, d * 0.42, 0, 0.64, d * 0.08, p.stone);

  // 后翼（两层，正对中庭开门、伸木梁）
  const backD = d * 0.32;
  const backZ = -d * 0.5 + backD * 0.5;
  const hb = Math.max(4, h * 0.86);
  kit.plaster(w, hb - 0.6, backD, 0, 0.6 + (hb - 0.6) * 0.5, backZ, plaster);
  kit.plaster(w * 0.98, 0.16, backD * 0.98, 0, hb + 0.02, backZ, p.roof);
  pushParapet(kit.plaster, w * 1.0, backD * 1.02, hb, light, 0, backZ);
  beamRow(kit, p.cedar, -w * 0.45, w * 0.45, hb - 0.42, backZ + backD * 0.5);
  kit.accent(1.4, 2.4, 0.2, 0, 0.6 + 1.2, backZ + backD * 0.5 + 0.08, p.deep);
  kit.accent(2.0, 0.34, 0.4, 0, 0.6 + 2.57, backZ + backD * 0.5 + 0.16, p.cedar);
  for (const wx of [-w * 0.3, w * 0.3]) {
    kit.accent(0.56, 0.72, 0.16, wx, hb * 0.72, backZ + backD * 0.5 + 0.06, p.deep);
  }

  // 两侧翼（单层）
  const sideW = w * 0.24;
  const sideD = d - backD;
  const sideZ = -d * 0.5 + backD + sideD * 0.5 - 0.02;
  const hs = Math.max(3.2, h * 0.6);
  for (const sx of [-1, 1]) {
    const cx = sx * (w * 0.5 - sideW * 0.5);
    kit.plaster(sideW, hs - 0.6, sideD, cx, 0.6 + (hs - 0.6) * 0.5, sideZ, sx < 0 ? plaster : plaster.clone().multiplyScalar(0.95));
    kit.plaster(sideW * 0.98, 0.16, sideD * 0.98, cx, hs + 0.02, sideZ, p.roof);
    pushParapet(kit.plaster, sideW * 1.02, sideD * 1.0, hs, light, cx, sideZ);
    kit.accent(0.16, 1.9, 0.9, cx - sx * (sideW * 0.5 + 0.06), 0.6 + 0.95, sideZ - sideD * 0.1, p.deep);
  }

  // 前院矮墙 + 院门（雪松门楣）
  const gateW = 1.8;
  const segW = (w - sideW * 2 - gateW) * 0.5;
  for (const sx of [-1, 1]) {
    kit.plaster(segW, 1.7, 0.42, sx * (gateW * 0.5 + segW * 0.5), 0.6 + 0.85, d * 0.5 - 0.21, light);
  }
  kit.accent(gateW + 0.6, 0.32, 0.6, 0, 0.6 + 2.1, d * 0.5 - 0.21, p.cedar);
  for (const sx of [-1, 1]) kit.stone(0.42, 2.2, 0.5, sx * (gateW * 0.5 + 0.21), 0.6 + 1.1, d * 0.5 - 0.21, p.stone);

  // 中庭：石井 + 陶罐 + 柱廊布篷
  const wellZ = d * 0.06;
  kit.stone(1.3, 0.7, 1.3, w * 0.1, 0.95, wellZ, p.stone);
  kit.accent(0.7, 0.1, 0.7, w * 0.1, 1.31, wellZ, p.deep);
  for (let j = 0; j < 3; j++) kit.accent(0.44, 0.66, 0.44, -w * 0.16 + j * 0.55, 0.93, wellZ + 0.9, p.terra);
  const cloth = p.cloths[Math.floor(r(6) * p.cloths.length) % p.cloths.length];
  const awZ = backZ + backD * 0.5 + 1.0;
  for (const ax of [-w * 0.2, 0, w * 0.2]) kit.accent(0.2, 2.6, 0.2, ax, 0.6 + 1.3, awZ + 0.8, p.acacia);
  kit.accent(w * 0.5, 0.14, 2.0, 0, 0.6 + 2.62, awZ, cloth);

  // 院内石梯：贴东侧翼内墙，从前院往里三级升到侧翼房顶（可 14:66 楼上楼下；Avigad 上城宅第院内有梯，D-380）
  // 落在侧翼门洞之前、石井之外，不挡门、不穿模
  const stairX = w * 0.5 - sideW - 0.48;
  for (let i = 0; i < 3; i++) {
    const sh = ((hs - 0.6) / 3) * (i + 1);
    kit.stone(0.95, sh, d * 0.1, stairX, 0.6 + sh * 0.5, d * (0.38 - i * 0.1), i % 2 === 0 ? p.stone : p.stoneShade);
  }

  // 屋顶生活：晒麻秸 + 陶罐
  kit.accent(w * 0.4, 0.24, backD * 0.4, -w * 0.12, hb + 0.2, backZ, p.flax);
  kit.accent(0.46, 0.7, 0.46, w * 0.36, hb + 0.35, backZ, p.terra);
}

export function buildMarketAoe(kit: DwellingKit, shape: CompoundShape, seed: number): void {
  const { p, plaster, light } = tones(shape, seed);
  const g = goodsColors();
  const { w, h, d } = shape;
  const sink = shape.plinthSink ?? 0;
  const r = (s: number) => hash01(seed, s);

  // 灰泥后墙（带门洞与栏杆）
  const wallD = Math.min(1.1, d * 0.22);
  const wallZ = -d * 0.5 + wallD * 0.5;
  const wh = Math.max(3.4, h * 1.05);
  kit.stone(w, 0.5 + sink, wallD, 0, (0.5 - sink) * 0.5, wallZ, p.stoneShade);
  kit.plaster(w, wh - 0.5, wallD, 0, 0.5 + (wh - 0.5) * 0.5, wallZ, plaster);
  pushParapet(kit.plaster, w, wallD + 0.1, wh, light, 0, wallZ);
  kit.accent(1.1, 2.2, 0.16, w * 0.32, 0.5 + 1.1, wallZ + wallD * 0.5 + 0.06, p.deep);

  // 三个木架摊位：四柱 + 条纹布篷 + 柜台 + 货
  const n = 3;
  const bw = (w * 0.94) / n;
  const bd = d - wallD - 0.3;
  const bz = wallZ + wallD * 0.5 + bd * 0.5 + 0.1;
  for (let b = 0; b < n; b++) {
    const bx = -w * 0.47 + bw * (b + 0.5);
    const bh = Math.max(2.6, h * (0.78 + (b % 2) * 0.12));
    for (const sx of [-1, 1]) {
      kit.accent(0.18, bh, 0.18, bx + sx * bw * 0.42, bh * 0.5, bz + bd * 0.42, p.acacia);
    }
    // 条纹布篷：两色相间的布条，向前略低
    const c1 = p.cloths[Math.floor(r(10 + b) * p.cloths.length) % p.cloths.length];
    const c2 = p.cloths[3];
    const stripes = 5;
    for (let s = 0; s < stripes; s++) {
      const sx = bx - bw * 0.46 + (bw * 0.92 / stripes) * (s + 0.5);
      kit.accent((bw * 0.92) / stripes + 0.02, 0.12, bd * 0.98, sx, bh + 0.06, bz, s % 2 === 0 ? c1 : c2);
    }
    // 柜台 + 货
    kit.accent(bw * 0.82, 0.9, 0.7, bx, 0.45, bz + bd * 0.3, p.cedar);
    for (let k = 0; k < 3; k++) {
      const gc = g[Math.floor(r(20 + b * 3 + k) * g.length) % g.length];
      kit.accent(0.5, 0.36, 0.42, bx - bw * 0.28 + k * bw * 0.28, 1.08, bz + bd * 0.3, gc);
    }
    // 摊后陶罐与布匹
    kit.accent(0.5, 0.8, 0.5, bx - bw * 0.25, 0.4, bz - bd * 0.2, p.terra);
    kit.accent(0.8, 0.3, 0.5, bx + bw * 0.2, 0.15, bz - bd * 0.18, g[(b + 3) % g.length]);
  }
}

export function buildTowerAoe(kit: DwellingKit, shape: CompoundShape, seed: number): void {
  const p = dwellingPalette();
  const { w, h, d } = shape;
  const sink = shape.plinthSink ?? 0;
  const stone = shape.baseTone ? p.stone.clone().lerp(shape.baseTone, 0.5) : p.stone;
  const shade = shape.baseTone ? p.stoneShade.clone().lerp(shape.baseTone, 0.4) : p.stoneShade;

  // 收分石基 + 塔身
  const baseH = h * 0.28;
  kit.stone(w, baseH + sink, d, 0, (baseH - sink) * 0.5, 0, shade);
  const bodyH = h * 0.6;
  kit.stone(w * 0.84, bodyH, d * 0.84, 0, baseH + bodyH * 0.5, 0, stone);
  const topY = baseH + bodyH;
  // 木挑台：外伸撑梁 + 台板
  for (const sx of [-1, 0, 1]) {
    kit.accent(0.26, 0.26, 0.7, sx * w * 0.3, topY - 0.3, d * 0.42 + 0.2, p.cedar);
  }
  kit.stone(w * 0.94, 0.4, d * 0.94, 0, topY + 0.2, 0, shade);
  // 雉堞一圈
  const merlonH = Math.max(0.8, h * 0.1);
  const mN = 3;
  for (let i = 0; i < mN; i++) {
    const t = -w * 0.36 + (w * 0.72 / (mN - 1)) * i;
    kit.stone(w * 0.18, merlonH, 0.34, t, topY + 0.4 + merlonH * 0.5, d * 0.47 - 0.17, stone);
    kit.stone(w * 0.18, merlonH, 0.34, t, topY + 0.4 + merlonH * 0.5, -d * 0.47 + 0.17, stone);
    kit.stone(0.34, merlonH, d * 0.18, w * 0.47 - 0.17, topY + 0.4 + merlonH * 0.5, t * (d / w), stone);
    kit.stone(0.34, merlonH, d * 0.18, -w * 0.47 + 0.17, topY + 0.4 + merlonH * 0.5, t * (d / w), stone);
  }
  // 箭窗（正面两层 + 东侧一道）+ 底门
  for (const yy of [baseH + bodyH * 0.35, baseH + bodyH * 0.72]) {
    kit.accent(0.3, 1.0, 0.16, 0, yy, d * 0.42 + 0.06, p.deep);
  }
  kit.accent(0.16, 1.0, 0.3, w * 0.42 + 0.06, baseH + bodyH * 0.55, 0, p.deep);
  kit.accent(1.3, 2.3, 0.2, 0, 1.15, d * 0.5 + 0.06, p.deep);
  kit.accent(1.8, 0.34, 0.4, 0, 2.47, d * 0.5 + 0.12, p.cedar);
  // 旗杆小三角旗（雅致亚麻/金赭）
  kit.accent(0.14, 2.2, 0.14, w * 0.3, topY + 1.5, -d * 0.3, p.acacia);
  kit.accent(0.9, 0.5, 0.06, w * 0.3 + 0.5, topY + 2.3, -d * 0.3, hash01(seed, 9) < 0.5 ? p.flax : p.cloths[3]);
}
