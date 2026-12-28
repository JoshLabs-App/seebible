/**
 * 圣经列邦跨文明与城防 3D 建筑原语微模块（AoE2 DE 体积比例 + 圣经历史建筑形制）
 * - 支持：古埃及双塔门神庙与圆锥粮仓、美索不达米亚阶梯塔庙、希腊罗马四坡/双坡红陶瓦中庭宅与柱廊广场、
 *   第一世纪加利利/犹大白石会堂、地中海石砌海港防波堤栈桥、四隅外凸石砌角楼（corner_watchtower）。
 * - 独立拆出以严守单文件 <= 800 行架构边界，零硬编码色值（100% 消费 tokens.css 色彩令牌）。
 */
import * as THREE from 'three';
import type { SuburbanStructureSpec } from '../cities/suburbanTypes';
import {
  createBeehiveDomeGeometry,
  createGableRoofGeometry,
  createHipRoofGeometry,
  createRoundColumnGeometry,
  createTaperedFrustumGeometry,
} from './aoeArchShapes';

export interface WorldArchContext {
  pStone: (bw: number, bh: number, bd: number, ox: number, oy: number, oz: number, col?: THREE.Color) => void;
  pAccent: (bw: number, bh: number, bd: number, ox: number, oy: number, oz: number, col: THREE.Color) => void;
  pStoneGeo: (geo: THREE.BufferGeometry, ox: number, oy: number, oz: number, col?: THREE.Color) => void;
  pAccentGeo: (geo: THREE.BufferGeometry, ox: number, oy: number, oz: number, col: THREE.Color) => void;
  addShadow: (sx: number, sz: number) => void;
  cStone: THREE.Color;
  cStoneShade: THREE.Color;
  cDeep: THREE.Color;
  cCedar: THREE.Color;
  cTerracotta: THREE.Color;
  cTileRidge: THREE.Color;
  cLapis: THREE.Color;
  cLinen: THREE.Color;
  cGranaryStraw: THREE.Color;
}

/** 根据跨文明与城防建筑类别拼接合并几何原语 */
export function appendWorldCivilizationStructure(
  s: SuburbanStructureSpec,
  ctx: WorldArchContext,
): boolean {
  const { w, h, d } = s;
  const {
    pStone,
    pAccent,
    pStoneGeo,
    pAccentGeo,
    addShadow,
    cStone,
    cStoneShade,
    cDeep,
    cCedar,
    cTerracotta,
    cTileRidge,
    cLapis,
    cLinen,
    cGranaryStraw,
  } = ctx;

  if (s.kind === 'egypt_pylon') {
    // 古埃及双塔门神庙入口：真梯形收分塔体 + 挑檐凹口 + 门前双微型方尖碑 + 蓝金仪仗柱
    const tw = w * 0.34;
    const tx = w * 0.31;
    pStone(w * 1.08, 2.8, d * 1.16, 0, -1.4, 0, cStoneShade);
    for (const sx of [-1, 1]) {
      pStoneGeo(createTaperedFrustumGeometry(tw, d, tw * 0.78, d * 0.78, h * 1.16), sx * tx, h * 0.58, 0, cStone);
      pStone(tw * 0.9, 0.38, d * 0.9, sx * tx, h * 1.18, 0, cLinen);
      pAccent(0.32, h * 0.84, 0.24, sx * (tx * 0.72), h * 0.45, d * 0.46, cCedar);
      // 门前微型方尖碑（梯形收分碑身 + 金色方尖顶）
      pStoneGeo(createTaperedFrustumGeometry(0.65, 0.65, 0.34, 0.34, h * 0.56), sx * (tx * 0.48), h * 0.28, d * 0.72, cStoneShade);
      pAccentGeo(createTaperedFrustumGeometry(0.34, 0.34, 0.04, 0.04, 0.48), sx * (tx * 0.48), h * 0.56 + 0.24, d * 0.72, cLapis);
    }
    pStone(w * 0.38, h * 0.32, d * 0.72, 0, h * 0.72, 0, cStone);
    pAccent(w * 0.34, h * 0.52, d * 0.88, 0, h * 0.26, 0, cDeep);
    addShadow(w * 1.44, d * 1.58);
    return true;
  }

  if (s.kind === 'egypt_granary') {
    // 古埃及尼罗河泥砖圆锥粮仓群：护院矮墙 + 3 座圆锥泥砖粮仓 + 上粮斜梯
    pStone(w * 1.04, 2.4, d * 1.04, 0, -1.2, 0, cStoneShade);
    pStone(w, 0.35, d, 0, 0.17, 0, cStone);
    pStone(w, 1.35, 0.42, 0, 0.85, -d * 0.46, cStoneShade);
    pStone(0.42, 1.35, d * 0.9, -w * 0.46, 0.85, 0, cStoneShade);
    pStone(0.42, 1.35, d * 0.9, w * 0.46, 0.85, 0, cStoneShade);
    const domeR = Math.min(w, d) * 0.2;
    const domeH = h * 0.95;
    const offsets: ReadonlyArray<readonly [number, number]> = [
      [-w * 0.24, -d * 0.12],
      [w * 0.22, -d * 0.14],
      [0, d * 0.16],
    ];
    for (let i = 0; i < offsets.length; i++) {
      const [ox, oz] = offsets[i];
      pStoneGeo(createBeehiveDomeGeometry(domeR, domeH, 10), ox, domeH * 0.5 + 0.25, oz, i === 1 ? cGranaryStraw : cStone);
      pAccent(domeR * 0.44, domeH * 0.28, 0.3, ox, domeH * 0.22 + 0.25, oz + domeR * 0.85, cDeep);
    }
    pAccent(0.55, domeH * 0.65, 0.3, -w * 0.24 + domeR * 0.95, domeH * 0.35, -d * 0.12, cCedar);
    addShadow(w * 1.28, d * 1.28);
    return true;
  }

  if (s.kind === 'ziggurat_terrace') {
    // 美索不达米亚三阶收分塔庙（Ziggurat）：梯形收分夯土砖台 + 锯齿壁柱 + 正面主阶梯与双翼梯 + 青金石神殿
    pStone(w * 1.06, 3.0, d * 1.06, 0, -1.5, 0, cStoneShade);
    pStoneGeo(createTaperedFrustumGeometry(w, d, w * 0.9, d * 0.9, h * 0.44), 0, h * 0.22, 0, cStone);
    pStoneGeo(createTaperedFrustumGeometry(w * 0.72, d * 0.72, w * 0.64, d * 0.64, h * 0.34), 0, h * 0.61, 0, cStoneShade);
    pStoneGeo(createTaperedFrustumGeometry(w * 0.46, d * 0.46, w * 0.4, d * 0.4, h * 0.26), 0, h * 0.91, 0, cStone);
    // 锯齿状壁柱（Pilaster Buttresses）塑造苏美尔泥砖光影韵律
    for (let b = -2; b <= 2; b++) {
      const bx = b * (w * 0.19);
      pStone(w * 0.06, h * 0.42, 0.42, bx, h * 0.21, d * 0.48, cStoneShade);
      pStone(w * 0.06, h * 0.42, 0.42, bx, h * 0.21, -d * 0.48, cStoneShade);
      pStone(0.42, h * 0.42, d * 0.06, -w * 0.48, h * 0.21, b * (d * 0.19), cStoneShade);
      pStone(0.42, h * 0.42, d * 0.06, w * 0.48, h * 0.21, b * (d * 0.19), cStoneShade);
    }
    // 三向礼拜阶梯 + 顶层琉璃青金石神殿
    pStone(w * 0.18, h * 0.62, d * 0.4, 0, h * 0.31, d * 0.44, cStoneShade);
    pStone(w * 0.36, h * 0.36, d * 0.16, 0, h * 0.18, d * 0.48, cStone);
    pAccent(w * 0.28, h * 0.24, d * 0.28, 0, h * 1.15, 0, cLapis);
    pAccent(w * 0.32, 0.22, d * 0.32, 0, h * 1.28, 0, cCedar);
    addShadow(w * 1.32, d * 1.32);
    return true;
  }

  if (s.kind === 'roman_villa') {
    // 希腊罗马四坡歇山红陶瓦中庭宅（Peristyle Villa）：白粉石灰岩墙 + 真四坡歇山瓦顶 + 深阴中庭 + 门廊双圆柱
    pStone(w * 1.04, 2.4, d * 1.04, 0, -1.2, 0, cStoneShade);
    pStone(w, h * 0.82, d, 0, h * 0.41, 0, cLinen);
    pAccentGeo(createHipRoofGeometry(w * 1.08, h * 0.34, d * 1.08, 0.56), 0, h * 0.82 + h * 0.17, 0, cTerracotta);
    pAccent(w * 0.62, 0.18, 0.24, 0, h * 0.99 + 0.15, 0, cTileRidge);
    // 镂空内院采光天井深影 + 入口双圆柱与门洞
    pAccent(w * 0.36, 0.38, d * 0.34, 0, h * 0.82 + 0.12, 0, cDeep);
    pAccent(w * 0.2, h * 0.46, 0.22, 0, h * 0.23, d * 0.5, cDeep);
    for (const sx of [-1, 1]) {
      pStoneGeo(createRoundColumnGeometry(0.18, 0.15, h * 0.66, 8), sx * w * 0.2, h * 0.33, d * 0.55, cLinen);
    }
    pAccent(w * 0.56, 0.24, 0.34, 0, h * 0.68, d * 0.54, cCedar);
    addShadow(w * 1.28, d * 1.28);
    return true;
  }

  if (s.kind === 'roman_agora') {
    // 希腊罗马阿哥拉柱廊广场：三阶石台基 + 双排白色大理石圆柱列 + 檐口 + 真双坡红陶山花瓦顶
    pStone(w * 1.08, 2.8, d * 1.08, 0, -1.4, 0, cStoneShade);
    pStone(w, 0.55, d, 0, 0.27, 0, cStone);
    pStone(w * 0.94, 0.45, d * 0.94, 0, 0.77, 0, cStoneShade);
    const colCount = 5;
    for (let i = 0; i < colCount; i++) {
      const cx = -w * 0.38 + (i / (colCount - 1)) * w * 0.76;
      pStoneGeo(createRoundColumnGeometry(0.32, 0.26, h * 0.78, 8), cx, 1.0 + h * 0.39, d * 0.38, cLinen);
      pStoneGeo(createRoundColumnGeometry(0.32, 0.26, h * 0.78, 8), cx, 1.0 + h * 0.39, -d * 0.38, cLinen);
    }
    pAccent(w * 0.78, h * 0.68, d * 0.52, 0, 1.0 + h * 0.34, 0, cDeep);
    pStone(w * 0.98, 0.48, d * 0.94, 0, 1.0 + h * 0.78 + 0.24, 0, cStone);
    pAccentGeo(createGableRoofGeometry(w * 0.98, h * 0.34, d * 1.02), 0, 1.0 + h * 0.78 + 0.48 + h * 0.17, 0, cTerracotta);
    addShadow(w * 1.38, d * 1.38);
    return true;
  }

  if (s.kind === 'synagogue_hall') {
    // 第一世纪加利利/犹大玄武岩与白石灰岩会堂：长方切石厅 + 门廊 4 根立柱 + 三门楣 + 双坡石瓦屋顶
    pStone(w * 1.06, 2.4, d * 1.06, 0, -1.2, 0, cStoneShade);
    pStone(w, 0.65, d, 0, 0.32, 0, cStoneShade);
    pStone(w * 0.94, h * 0.76, d * 0.84, 0, 0.65 + h * 0.38, -d * 0.06, cStone);
    for (let i = -1.5; i <= 1.5; i += 1) {
      pStoneGeo(createRoundColumnGeometry(0.24, 0.2, h * 0.72, 8), i * w * 0.21, 0.65 + h * 0.36, d * 0.42, cLinen);
    }
    pAccent(w * 0.28, h * 0.48, 0.24, 0, 0.65 + h * 0.24, d * 0.37, cDeep);
    pAccent(w * 0.16, h * 0.36, 0.22, -w * 0.28, 0.65 + h * 0.18, d * 0.37, cDeep);
    pAccent(w * 0.16, h * 0.36, 0.22, w * 0.28, 0.65 + h * 0.18, d * 0.37, cDeep);
    pAccentGeo(createGableRoofGeometry(w * 0.98, h * 0.32, d * 0.96), 0, 0.65 + h * 0.76 + h * 0.16, -d * 0.02, cTerracotta);
    addShadow(w * 1.32, d * 1.32);
    return true;
  }

  if (s.kind === 'harbor_pier') {
    // 地中海石砌海港防波堤栈桥：阶梯码墩 + 双坡红瓦港口库房 + 雪松木吊货桅杆 + 货箱
    pStone(w * 1.04, 2.8, d * 1.04, 0, -1.4, 0, cStoneShade);
    pStone(w, 1.15, d * 0.66, 0, 0.57, 0, cStone);
    pStone(w * 0.46, h * 0.66, d * 0.52, -w * 0.2, 1.15 + h * 0.33, 0, cLinen);
    pAccentGeo(createGableRoofGeometry(w * 0.5, h * 0.28, d * 0.58), -w * 0.2, 1.15 + h * 0.66 + h * 0.14, 0, cTerracotta);
    pAccent(0.24, h * 0.9, 0.24, w * 0.26, 1.15 + h * 0.45, 0, cCedar);
    pAccent(w * 0.26, 0.18, 0.18, w * 0.2, 1.15 + h * 0.78, 0, cCedar);
    pAccent(0.9, 0.65, 0.9, w * 0.14, 1.48, d * 0.12, cCedar);
    addShadow(w * 1.3, d * 1.3);
    return true;
  }

  if (s.kind === 'corner_watchtower') {
    // AoE2 城墙四隅外凸守望碉楼：斜坡切石护基 + 方石塔体 + 外挑雪松木战廊 + 顶部石垛女墙 + 暗箭窗
    pStone(w * 1.08, 3.0, d * 1.08, 0, -1.5, 0, cStoneShade);
    pStoneGeo(createTaperedFrustumGeometry(w * 1.02, d * 1.02, w * 0.86, d * 0.86, h * 0.34), 0, h * 0.17, 0, cStoneShade);
    pStone(w * 0.82, h * 0.56, d * 0.82, 0, h * 0.62, 0, cStone);
    pAccent(w * 0.98, 0.58, d * 0.98, 0, h * 0.93, 0, cCedar);
    pStone(w * 0.92, 0.34, d * 0.92, 0, h * 0.98 + 0.17, 0, cStone);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        pStone(w * 0.22, 0.55, d * 0.22, sx * w * 0.34, h * 1.05, sz * d * 0.34, cStoneShade);
      }
    }
    pAccent(w * 0.18, h * 0.24, 0.28, 0, h * 0.66, d * 0.42, cDeep);
    pAccent(0.28, h * 0.24, d * 0.18, w * 0.42, h * 0.66, 0, cDeep);
    addShadow(w * 1.56, d * 1.56);
    return true;
  }

  return false;
}
