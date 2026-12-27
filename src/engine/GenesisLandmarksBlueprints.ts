/** 《创世记》地标建筑群：建筑部件规格、聚落蓝图数据与放置条目类型（自 GenesisLandmarksBuilder 拆出）。 */
import * as THREE from 'three';
import type { GenesisLandmarkSpot, GenesisRealmDef } from '../data/genesisWorldAtlas';

export interface GenesisAtlasPalette {
  spriteTint: THREE.Color;
  routePrimeval: THREE.Color;
  routeAbraham: THREE.Color;
  routeJacob: THREE.Color;
  routeEsau: THREE.Color;
  routeJoseph: THREE.Color;
  realmBorder: THREE.Color;
}

export interface BuildingPartSpec {
  sprite: string;
  /** 相对于本城主奇观的严格建筑比例（保证帐棚 < 民居 < 城门 < 奇观！） */
  relScale: number;
  /** 局部水平偏移（以主建筑基准尺寸为单位） */
  offsetX: number;
  offsetZ: number;
  /** 贴地接触阴影尺寸系数 */
  shadowScale?: number;
}

export interface SettlementBlueprint {
  stature: 'wonder' | 'city' | 'site';
  statureScale: number;
  /** 物理世界宽度硬上限（严格 <= 最近可见邻城距离的 0.72 倍，数学杜绝重叠！） */
  maxWorldSize: number;
  /** 低于该视距时渐进显现（高密度迦南区邻城使用；全景核心城为 Infinity） */
  revealBelowRadius: number;
  hero: BuildingPartSpec;
  companions: BuildingPartSpec[];
}

export const SETTLEMENT_BLUEPRINTS: Record<string, SettlementBlueprint> = {
  // === 一、两河文明与亚拉腊（宽阔辽远，间距 332–563 世界单位，史诗奇观巍峨醒目） ===
  gen_ararat: {
    stature: 'wonder',
    statureScale: 1.12,
    maxWorldSize: 238,
    revealBelowRadius: Number.POSITIVE_INFINITY,
    hero: { sprite: 'noah_ark.webp', relScale: 1.0, offsetX: 0, offsetZ: 0, shadowScale: 1.02 },
    companions: [
      { sprite: 'stone_altar.webp', relScale: 0.34, offsetX: 0.58, offsetZ: 0.42, shadowScale: 0.82 },
    ],
  },
  gen_ur: {
    stature: 'wonder',
    statureScale: 1.14,
    maxWorldSize: 248,
    revealBelowRadius: Number.POSITIVE_INFINITY,
    hero: { sprite: 'ur_ziggurat.webp', relScale: 1.0, offsetX: 0, offsetZ: 0, shadowScale: 1.06 },
    companions: [
      { sprite: 'mudbrick_courtyard.webp', relScale: 0.42, offsetX: -0.62, offsetZ: 0.38, shadowScale: 0.92 },
      { sprite: 'mudbrick_market.webp', relScale: 0.4, offsetX: 0.62, offsetZ: 0.34, shadowScale: 0.9 },
      { sprite: 'mudbrick_homestead.webp', relScale: 0.35, offsetX: 0.46, offsetZ: -0.46, shadowScale: 0.88 },
    ],
  },
  gen_babel: {
    stature: 'wonder',
    statureScale: 1.18,
    maxWorldSize: 256,
    revealBelowRadius: Number.POSITIVE_INFINITY,
    hero: { sprite: 'babel_tower.webp', relScale: 1.0, offsetX: 0, offsetZ: 0, shadowScale: 0.96 },
    companions: [
      { sprite: 'mudbrick_market.webp', relScale: 0.4, offsetX: -0.64, offsetZ: 0.38, shadowScale: 0.9 },
      { sprite: 'mudbrick_courtyard.webp', relScale: 0.38, offsetX: 0.62, offsetZ: 0.32, shadowScale: 0.9 },
      { sprite: 'mudbrick_homestead.webp', relScale: 0.34, offsetX: -0.46, offsetZ: -0.46, shadowScale: 0.86 },
    ],
  },
  gen_nineveh: {
    stature: 'wonder',
    statureScale: 1.08,
    maxWorldSize: 236,
    revealBelowRadius: Number.POSITIVE_INFINITY,
    hero: { sprite: 'nineveh_citadel.webp', relScale: 1.0, offsetX: 0, offsetZ: 0, shadowScale: 1.05 },
    companions: [
      { sprite: 'mudbrick_courtyard.webp', relScale: 0.4, offsetX: -0.64, offsetZ: 0.38, shadowScale: 0.92 },
      { sprite: 'mudbrick_homestead.webp', relScale: 0.36, offsetX: 0.62, offsetZ: 0.38, shadowScale: 0.88 },
    ],
  },

  // === 二、巴旦亚兰与亚兰商道古国（哈兰为泥砖村落，体量明显小于巴别塔、吾珥大塔庙与埃及金字塔） ===
  gen_haran: {
    stature: 'city',
    statureScale: 0.78,
    maxWorldSize: 128,
    revealBelowRadius: Number.POSITIVE_INFINITY,
    hero: { sprite: 'haran_beehive_village.webp', relScale: 1.0, offsetX: 0, offsetZ: 0, shadowScale: 1.02 },
    companions: [
      { sprite: 'stone_well.webp', relScale: 0.36, offsetX: -0.62, offsetZ: 0.44, shadowScale: 0.88 },
      { sprite: 'nomad_tent_black.webp', relScale: 0.36, offsetX: 0.64, offsetZ: 0.36, shadowScale: 0.92 },
    ],
  },
  gen_damascus: {
    stature: 'city',
    statureScale: 0.88,
    maxWorldSize: 132,
    revealBelowRadius: Number.POSITIVE_INFINITY,
    hero: { sprite: 'walled_city.webp', relScale: 1.0, offsetX: 0, offsetZ: 0, shadowScale: 1.06 },
    companions: [
      { sprite: 'mudbrick_market.webp', relScale: 0.44, offsetX: 0.64, offsetZ: 0.36, shadowScale: 0.92 },
      { sprite: 'sacred_oak.webp', relScale: 0.44, offsetX: -0.62, offsetZ: -0.28, shadowScale: 0.82 },
    ],
  },

  // === 三、古埃及王国（吉萨金字塔群为帝国级史诗奇观，与歌珊农庄拉开强烈主次比例） ===
  gen_memphis_on: {
    stature: 'wonder',
    statureScale: 1.24,
    maxWorldSize: 235,
    revealBelowRadius: Number.POSITIVE_INFINITY,
    hero: { sprite: 'memphis_pyramid.webp', relScale: 1.0, offsetX: 0, offsetZ: 0, shadowScale: 1.06 },
    companions: [
      { sprite: 'royal_granary.webp', relScale: 0.56, offsetX: -0.64, offsetZ: 0.38, shadowScale: 0.96 },
      { sprite: 'mudbrick_courtyard.webp', relScale: 0.36, offsetX: 0.6, offsetZ: 0.42, shadowScale: 0.88 },
      { sprite: 'mudbrick_homestead.webp', relScale: 0.34, offsetX: -0.38, offsetZ: -0.48, shadowScale: 0.86 },
    ],
  },
  gen_goshen: {
    stature: 'city',
    statureScale: 0.84,
    maxWorldSize: 122,
    revealBelowRadius: Number.POSITIVE_INFINITY,
    hero: { sprite: 'goshen_farmstead.webp', relScale: 1.0, offsetX: 0, offsetZ: 0, shadowScale: 1.06 },
    companions: [
      { sprite: 'nomad_tent_black.webp', relScale: 0.36, offsetX: 0.64, offsetZ: 0.34, shadowScale: 0.9 },
      { sprite: 'shepherd_tent_side.webp', relScale: 0.32, offsetX: 0.42, offsetZ: 0.56, shadowScale: 0.86 },
      { sprite: 'mudbrick_homestead.webp', relScale: 0.42, offsetX: -0.58, offsetZ: -0.34, shadowScale: 0.88 },
    ],
  },
  gen_sinai_shur: {
    stature: 'site',
    statureScale: 0.46,
    maxWorldSize: 52,
    revealBelowRadius: Number.POSITIVE_INFINITY,
    hero: { sprite: 'bedouin_tent.webp', relScale: 0.9, offsetX: 0, offsetZ: 0, shadowScale: 0.94 },
    companions: [
      { sprite: 'stone_well.webp', relScale: 0.42, offsetX: 0.54, offsetZ: 0.32, shadowScale: 0.88 },
    ],
  },

  // === 四、西珥以东与死海平原 ===
  gen_seir: {
    stature: 'city',
    statureScale: 0.88,
    maxWorldSize: 128,
    revealBelowRadius: Number.POSITIVE_INFINITY,
    hero: { sprite: 'edom_red_fortress.webp', relScale: 1.0, offsetX: 0, offsetZ: 0, shadowScale: 1.04 },
    companions: [
      { sprite: 'nomad_tent_black.webp', relScale: 0.4, offsetX: 0.64, offsetZ: 0.38, shadowScale: 0.92 },
      { sprite: 'bedouin_tent.webp', relScale: 0.42, offsetX: -0.6, offsetZ: 0.42, shadowScale: 0.94 },
    ],
  },
  gen_sodom: {
    stature: 'site',
    statureScale: 0.74,
    maxWorldSize: 80,
    revealBelowRadius: Number.POSITIVE_INFINITY,
    hero: { sprite: 'sodom_ruins.webp', relScale: 1.0, offsetX: 0, offsetZ: 0, shadowScale: 1.04 },
    companions: [],
  },

  // === 五、迦南应许之地与非利士南地（高密度区：核心 3 城全景常显，近邻 5 城随拉近优雅渐显，零拥挤重叠！） ===
  penuel_jabbok: {
    stature: 'city',
    statureScale: 0.78,
    maxWorldSize: 78,
    revealBelowRadius: Number.POSITIVE_INFINITY,
    hero: { sprite: 'city_gatehouse.webp', relScale: 1.0, offsetX: 0, offsetZ: 0, shadowScale: 0.98 },
    companions: [
      { sprite: 'sacred_oak.webp', relScale: 0.52, offsetX: -0.58, offsetZ: -0.28, shadowScale: 0.84 },
      { sprite: 'shepherd_tent_side.webp', relScale: 0.38, offsetX: 0.58, offsetZ: 0.36, shadowScale: 0.88 },
      { sprite: 'stone_altar.webp', relScale: 0.34, offsetX: 0.32, offsetZ: 0.56, shadowScale: 0.82 },
    ],
  },
  gen_moriah: {
    stature: 'city',
    statureScale: 0.8,
    maxWorldSize: 74,
    revealBelowRadius: Number.POSITIVE_INFINITY,
    hero: { sprite: 'salem_moriah_city.webp', relScale: 1.0, offsetX: 0, offsetZ: 0, shadowScale: 1.06 },
    companions: [
      { sprite: 'sacred_oak.webp', relScale: 0.42, offsetX: -0.6, offsetZ: 0.32, shadowScale: 0.82 },
      { sprite: 'mudbrick_homestead.webp', relScale: 0.38, offsetX: 0.58, offsetZ: 0.4, shadowScale: 0.88 },
    ],
  },
  gen_beersheba: {
    stature: 'site',
    statureScale: 0.48,
    maxWorldSize: 52,
    revealBelowRadius: Number.POSITIVE_INFINITY,
    hero: { sprite: 'bedouin_tent.webp', relScale: 0.9, offsetX: 0, offsetZ: 0, shadowScale: 0.94 },
    companions: [
      { sprite: 'nomad_tent_black.webp', relScale: 0.78, offsetX: 0.56, offsetZ: 0.32, shadowScale: 0.9 },
      { sprite: 'stone_well.webp', relScale: 0.42, offsetX: -0.52, offsetZ: 0.34, shadowScale: 0.88 },
      { sprite: 'stone_altar.webp', relScale: 0.3, offsetX: 0.12, offsetZ: -0.44, shadowScale: 0.82 },
    ],
  },
  gen_galilee: {
    stature: 'city',
    statureScale: 0.72,
    maxWorldSize: 68,
    revealBelowRadius: 1750,
    hero: { sprite: 'city_gatehouse.webp', relScale: 1.0, offsetX: 0, offsetZ: 0, shadowScale: 0.98 },
    companions: [
      { sprite: 'sacred_oak.webp', relScale: 0.5, offsetX: -0.58, offsetZ: -0.26, shadowScale: 0.84 },
      { sprite: 'mudbrick_homestead.webp', relScale: 0.44, offsetX: 0.56, offsetZ: 0.36, shadowScale: 0.88 },
    ],
  },
  gen_dothan: {
    stature: 'site',
    statureScale: 0.62,
    maxWorldSize: 54,
    revealBelowRadius: 1450,
    hero: { sprite: 'bedouin_tent.webp', relScale: 1.0, offsetX: 0, offsetZ: 0, shadowScale: 0.98 },
    companions: [
      { sprite: 'stone_well.webp', relScale: 0.54, offsetX: -0.56, offsetZ: 0.34, shadowScale: 0.88 },
      { sprite: 'nomad_tent_black.webp', relScale: 0.68, offsetX: 0.56, offsetZ: 0.32, shadowScale: 0.92 },
    ],
  },
  gen_hebron: {
    stature: 'city',
    statureScale: 0.72,
    maxWorldSize: 56,
    revealBelowRadius: 1350,
    hero: { sprite: 'sacred_oak.webp', relScale: 0.96, offsetX: -0.1, offsetZ: 0, shadowScale: 0.88 },
    companions: [
      { sprite: 'nomad_tent_black.webp', relScale: 0.56, offsetX: 0.52, offsetZ: 0.28, shadowScale: 0.92 },
      { sprite: 'city_gatehouse.webp', relScale: 0.68, offsetX: -0.56, offsetZ: -0.34, shadowScale: 0.96 },
      { sprite: 'stone_altar.webp', relScale: 0.38, offsetX: 0.16, offsetZ: 0.52, shadowScale: 0.82 },
    ],
  },
  gen_gerar: {
    stature: 'city',
    statureScale: 0.7,
    maxWorldSize: 52,
    revealBelowRadius: 1200,
    hero: { sprite: 'walled_city.webp', relScale: 1.0, offsetX: 0, offsetZ: 0, shadowScale: 1.04 },
    companions: [
      { sprite: 'stone_well.webp', relScale: 0.42, offsetX: 0.58, offsetZ: 0.38, shadowScale: 0.88 },
      { sprite: 'mudbrick_homestead.webp', relScale: 0.44, offsetX: -0.58, offsetZ: 0.34, shadowScale: 0.88 },
    ],
  },
  gen_bethel: {
    stature: 'site',
    statureScale: 0.34,
    maxWorldSize: 24,
    revealBelowRadius: 850,
    hero: { sprite: 'nomad_tent_black.webp', relScale: 0.86, offsetX: -0.18, offsetZ: 0.08, shadowScale: 0.9 },
    companions: [
      { sprite: 'covenant_pillar.webp', relScale: 0.42, offsetX: 0.38, offsetZ: -0.12, shadowScale: 0.72 },
      { sprite: 'stone_altar.webp', relScale: 0.3, offsetX: 0.68, offsetZ: 0.24, shadowScale: 0.82 },
    ],
  },
};

export interface SpritePartInstance {
  spec: BuildingPartSpec;
  isHero: boolean;
  anchor: THREE.Group;
  holder: THREE.Group;
  spriteMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  shadowMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
}

export interface PlacedLandmarkEntry {
  spot: GenesisLandmarkSpot;
  blueprint: SettlementBlueprint;
  wx: number;
  wz: number;
  groundY: number;
  dioramaGroup: THREE.Group;
  selectionRing: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  parts: SpritePartInstance[];
  /** 当前帧动态投影可见度与实际视觉高度，供浮标精准悬挂在建筑屋顶正上方！ */
  isVisible: boolean;
  currentHeroSize: number;
}

export interface PlacedRealmEntry {
  realm: GenesisRealmDef;
  wx: number;
  wz: number;
  groundY: number;
  borderLine: THREE.LineLoop<THREE.BufferGeometry, THREE.LineBasicMaterial>;
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}
