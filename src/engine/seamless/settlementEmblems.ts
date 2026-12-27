/**
 * AoE2 灵感 + 博物馆清雅风 HiDPI 等距微缩城邑徽标生成器（零外部图档，零硬编码色值）
 * - 6 类历史建筑剪影：游牧黑山羊绒帐棚 / 犹大切石垛口城门 / 古埃及双塔门 / 美索不达米亚阶梯塔庙 / 希腊罗马红陶柱廊 / 地中海海港灯塔栈桥；
 * - 随年代标尺（era）自动切换聚落外貌：例如创世记列祖期迦南内陆城镇呈现黑帐棚/泥砖村貌，王国与新约期呈设防石城或柱廊港口。
 */

import type * as maplibregl from 'maplibre-gl';
import type { BibleEraId } from '../../data/bibleWorldTypes';
import type { IsraelSettlementSpec } from '../../data/israelSettlementCatalog';
import { readTokenColor } from './typesAndTargets';

export type SettlementEmblemId =
  | 'emblem-nomad'
  | 'emblem-judean'
  | 'emblem-egypt'
  | 'emblem-meso'
  | 'emblem-roman'
  | 'emblem-harbor';

interface EmblemPalette {
  halo: string;
  ink: string;
  stone: string;
  stoneShade: string;
  mud: string;
  sand: string;
  terracotta: string;
  lapis: string;
  water: string;
  wool: string;
  gold: string;
  linen: string;
}

function loadPalette(): EmblemPalette {
  return {
    halo: readTokenColor('--bg-sheet'),
    ink: readTokenColor('--world-rock-deep'),
    stone: readTokenColor('--map-settlement-wall'),
    stoneShade: readTokenColor('--arch-limestone-shade'),
    mud: readTokenColor('--world-mudbrick'),
    sand: readTokenColor('--world-rock-sand'),
    terracotta: readTokenColor('--map-settlement-roof'),
    lapis: readTokenColor('--arch-blue'),
    water: readTokenColor('--world-water-shallow'),
    wool: readTokenColor('--world-tent-wool'),
    gold: readTokenColor('--arch-gold'),
    linen: readTokenColor('--arch-linen'),
  };
}

function paintEmblemCanvas(id: SettlementEmblemId, pal: EmblemPalette): { width: number; height: number; data: Uint8Array } {
  const dpr = 2;
  const size = 28;
  const canvas = document.createElement('canvas');
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { width: 2, height: 2, data: new Uint8Array(16) };
  ctx.scale(dpr, dpr);

  const cx = size * 0.5;
  const cy = size * 0.5 + 1;

  // 柔和羊皮纸微缩底晕与暖石接地影
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = pal.halo;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 1.5, 11.5, 9.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  ctx.ellipse(cx + 1.5, cy + 5.5, 9.2, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.lineWidth = 1.05;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = pal.ink;

  if (id === 'emblem-nomad') {
    // 双峰黑山羊绒帐棚 + 挂绳
    ctx.fillStyle = pal.wool;
    ctx.beginPath();
    ctx.moveTo(5.5, 19);
    ctx.lineTo(10.5, 10.5);
    ctx.lineTo(14.5, 12);
    ctx.lineTo(18.5, 10);
    ctx.lineTo(22.5, 19);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.sand;
    ctx.beginPath();
    ctx.moveTo(12.2, 19);
    ctx.lineTo(14.5, 14.5);
    ctx.lineTo(16.8, 19);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'emblem-judean') {
    // 犹大切石垛口城墙与双塔门楼
    ctx.fillStyle = pal.stone;
    ctx.fillRect(6, 12.5, 16, 7.5);
    ctx.strokeRect(6, 12.5, 16, 7.5);

    ctx.fillStyle = pal.stoneShade;
    ctx.fillRect(6, 9, 4.5, 11);
    ctx.strokeRect(6, 9, 4.5, 11);
    ctx.fillRect(17.5, 9, 4.5, 11);
    ctx.strokeRect(17.5, 9, 4.5, 11);

    // 垛口与深阴影城门
    ctx.fillStyle = pal.stone;
    for (const mx of [6.5, 12.2, 17.8]) {
      ctx.fillRect(mx, 7.6, 3.4, 2.2);
      ctx.strokeRect(mx, 7.6, 3.4, 2.2);
    }
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    ctx.moveTo(12, 20);
    ctx.lineTo(12, 15.6);
    ctx.arc(14, 15.6, 2, Math.PI, 0);
    ctx.lineTo(16, 20);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'emblem-egypt') {
    // 古埃及梯形双塔门 + 金尖方尖碑
    ctx.fillStyle = pal.sand;
    for (const sx of [-1, 1]) {
      const bx = cx + sx * 4.5;
      ctx.beginPath();
      ctx.moveTo(bx - 4.2, 20);
      ctx.lineTo(bx - 3.0, 9);
      ctx.lineTo(bx + 3.0, 9);
      ctx.lineTo(bx + 4.2, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = pal.mud;
    ctx.fillRect(11.6, 12.5, 4.8, 3.2);
    ctx.strokeRect(11.6, 12.5, 4.8, 3.2);
    ctx.fillStyle = pal.ink;
    ctx.fillRect(12.6, 15.7, 2.8, 4.3);

    // 侧方尖碑（青金石金顶）
    ctx.fillStyle = pal.gold;
    ctx.beginPath();
    ctx.moveTo(22.5, 20);
    ctx.lineTo(23.2, 10.5);
    ctx.lineTo(24.0, 9);
    ctx.lineTo(24.8, 10.5);
    ctx.lineTo(25.3, 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'emblem-meso') {
    // 美索不达米亚三阶夯土塔庙 + 青金石神殿冠
    ctx.fillStyle = pal.mud;
    ctx.fillRect(5.5, 16, 17, 4);
    ctx.strokeRect(5.5, 16, 17, 4);
    ctx.fillStyle = pal.sand;
    ctx.fillRect(8, 12.5, 12, 3.5);
    ctx.strokeRect(8, 12.5, 12, 3.5);
    ctx.fillStyle = pal.mud;
    ctx.fillRect(10.5, 9.5, 7, 3);
    ctx.strokeRect(10.5, 9.5, 7, 3);
    ctx.fillStyle = pal.lapis;
    ctx.fillRect(11.8, 6.8, 4.4, 2.7);
    ctx.strokeRect(11.8, 6.8, 4.4, 2.7);
  } else if (id === 'emblem-roman') {
    // 希腊罗马白大理石柱廊 + 红陶三角山墙坡顶
    ctx.fillStyle = pal.stoneShade;
    ctx.fillRect(6.5, 18.2, 15, 2.2);
    ctx.strokeRect(6.5, 18.2, 15, 2.2);
    ctx.fillStyle = pal.linen;
    for (const colX of [8, 11.2, 14.8, 18]) {
      ctx.fillRect(colX, 12, 1.8, 6.2);
      ctx.strokeRect(colX, 12, 1.8, 6.2);
    }
    ctx.fillStyle = pal.terracotta;
    ctx.beginPath();
    ctx.moveTo(5.5, 12);
    ctx.lineTo(14, 7);
    ctx.lineTo(22.5, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // 地中海海港防波堤 + 红瓦港楼 + 碧水弧波
    ctx.fillStyle = pal.water;
    ctx.beginPath();
    ctx.ellipse(14, 20, 10, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.stone;
    ctx.fillRect(7, 15.5, 13.5, 3.5);
    ctx.strokeRect(7, 15.5, 13.5, 3.5);
    ctx.fillStyle = pal.linen;
    ctx.fillRect(8.5, 11.5, 6.5, 4);
    ctx.strokeRect(8.5, 11.5, 6.5, 4);
    ctx.fillStyle = pal.terracotta;
    ctx.beginPath();
    ctx.moveTo(7.8, 11.5);
    ctx.lineTo(11.75, 8.2);
    ctx.lineTo(15.7, 11.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.gold;
    ctx.fillRect(17, 11, 2.2, 4.5);
    ctx.strokeRect(17, 11, 2.2, 4.5);
  }

  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: canvas.width, height: canvas.height, data: new Uint8Array(img.data.buffer) };
}

const ALL_EMBLEM_IDS: readonly SettlementEmblemId[] = [
  'emblem-nomad',
  'emblem-judean',
  'emblem-egypt',
  'emblem-meso',
  'emblem-roman',
  'emblem-harbor',
];

/** 在 MapLibre 实例上幂等注册 6 枚 2x Retina 微缩城邑徽标 */
export function registerSettlementEmblems(map: maplibregl.Map): void {
  const pal = loadPalette();
  for (const id of ALL_EMBLEM_IDS) {
    if (map.hasImage(id)) continue;
    const img = paintEmblemCanvas(id, pal);
    map.addImage(id, img, { pixelRatio: 2 });
  }
}

/** 结合聚落文明类型与当前圣经时代挑选最具辨识度的微缩徽标 */
export function pickEmblemId(
  spec: IsraelSettlementSpec,
  era: BibleEraId | 'all' = 'all',
): SettlementEmblemId {
  if (spec.kind === 'egyptian_city' || spec.biome === 'egypt_nile') return 'emblem-egypt';
  if (spec.kind === 'mesopotamian_city' || spec.biome === 'mesopotamia_mudbrick') return 'emblem-meso';
  if (spec.kind === 'nomad_camp' || spec.kind === 'wilderness_outpost') return 'emblem-nomad';
  if (spec.kind === 'coastal_port') return 'emblem-harbor';
  if (spec.kind === 'greco_roman_city' || spec.biome === 'greco_roman') {
    return spec.landAngleRange ? 'emblem-harbor' : 'emblem-roman';
  }
  if ((era === 'genesis' || era === 'exodus_conquest') && spec.tier !== 1) {
    return 'emblem-nomad';
  }
  if (era === 'gospels' || era === 'acts_paul' || era === 'revelation') {
    return spec.biome === 'coastal_negev' && spec.landAngleRange ? 'emblem-harbor' : 'emblem-judean';
  }
  return 'emblem-judean';
}
