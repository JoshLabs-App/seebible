/**
 * 全圣经与同时期世界文明 2.5D 《帝国时代》奇观建筑精灵总映射表
 *
 * 融合两套统一等轴测画风资产：
 * - 10 座新增跨时代奇观（/sprites/world/*.webp）：所罗门圣殿、西奈会幕、罗马大斗兽场、雅典帕特农神庙、以弗所古剧场、中国周汉宫阙、波斯波利斯、佩特拉红岩神殿、巴比伦伊什塔尔蓝门、迦百农会堂；
 * - 9 座创世记与古近东经典奇观（/sprites/genesis/*.webp）：吉萨金字塔、吾珥大塔庙、巴别塔、亚拉腊平顶方舟、尼尼微要塞、哈兰蜂巢古城、大马士革绿洲城、歌珊尼罗河农庄、迦南古城门。
 */

import type { BibleEraId } from './bibleWorldTypes';

export type MonumentTier =
  | 'empire_wonder'
  | 'regional_monument'
  | 'walled_city'
  | 'village_shrine';

export interface GlobeMonumentSpec {
  id: string;
  label: string;
  spriteUrl: string;
  lat: number;
  lon: number;
  eraIds: BibleEraId[];
  /** 四阶历史建筑体量分层：帝国奇观 > 区域圣殿/剧场 > 城邦/会幕 > 乡野渔村 */
  tier: MonumentTier;
  isCivilization?: boolean;
  /** 严格按体量分层拉开比例对比 (0.66 .. 1.62) */
  scale: number;
  linkedLandmarkIds?: string[];
  linkedCivIds?: string[];
}

export const GLOBE_MONUMENTS: GlobeMonumentSpec[] = [
  // ── 圣经核心奇观（旧约 + 新约） ──────────────────────────────────
  {
    id: 'mon_solomon_temple',
    label: '耶路撒冷圣殿',
    spriteUrl: '/sprites/world/solomon_temple.webp',
    lat: 31.78,
    lon: 35.23,
    eraIds: ['kingdom_exile', 'gospels', 'acts_paul'],
    tier: 'regional_monument',
    scale: 1.34,
    linkedLandmarkIds: ['ke_jerusalem_temple', 'gp_jerusalem', 'ap_jerusalem', 'gen_moriah'],
  },
  {
    id: 'mon_sinai_tabernacle',
    label: '西奈山旷野会幕',
    spriteUrl: '/sprites/world/sinai_tabernacle.webp',
    lat: 28.54,
    lon: 33.97,
    eraIds: ['exodus_conquest'],
    tier: 'walled_city',
    scale: 0.9,
    linkedLandmarkIds: ['ex_sinai', 'ex_shiloh'],
  },
  {
    id: 'mon_capernaum',
    label: '迦百农会堂与加利利渔村',
    spriteUrl: '/sprites/world/capernaum_synagogue.webp',
    lat: 32.88,
    lon: 35.58,
    eraIds: ['gospels'],
    tier: 'village_shrine',
    scale: 0.68,
    linkedLandmarkIds: ['gp_capernaum', 'gp_magdala', 'gp_bethsaida', 'gp_nazareth'],
  },
  {
    id: 'mon_rome_colosseum',
    label: '古罗马大斗兽场与帝国广场',
    spriteUrl: '/sprites/world/rome_colosseum_forum.webp',
    lat: 41.89,
    lon: 12.49,
    eraIds: ['kingdom_exile', 'gospels', 'acts_paul', 'revelation'],
    tier: 'empire_wonder',
    isCivilization: true,
    scale: 1.58,
    linkedLandmarkIds: ['ap_rome'],
    linkedCivIds: ['civ_rome_republic', 'civ_rome_augustus', 'civ_rome_colosseum'],
  },
  {
    id: 'mon_athens_parthenon',
    label: '雅典卫城帕特农神庙',
    spriteUrl: '/sprites/world/athens_parthenon.webp',
    lat: 37.97,
    lon: 23.73,
    eraIds: ['kingdom_exile', 'acts_paul'],
    tier: 'regional_monument',
    isCivilization: true,
    scale: 1.32,
    linkedLandmarkIds: ['ap_athens', 'ap_corinth'],
    linkedCivIds: ['civ_greece_parthenon', 'civ_greece_mycenae'],
  },
  {
    id: 'mon_ephesus_theater',
    label: '以弗所古剧场与柱廊',
    spriteUrl: '/sprites/world/ephesus_artemis_theater.webp',
    lat: 37.94,
    lon: 27.34,
    eraIds: ['acts_paul', 'revelation'],
    tier: 'regional_monument',
    scale: 1.3,
    linkedLandmarkIds: ['ap_ephesus', 'ap_miletus', 'ap_smyrna', 'ap_pergamum'],
  },
  {
    id: 'mon_babylon_ishtar',
    label: '新巴比伦伊什塔尔蓝砖城门',
    spriteUrl: '/sprites/world/babylon_ishtar_gate.webp',
    lat: 32.54,
    lon: 44.42,
    eraIds: ['kingdom_exile'],
    tier: 'empire_wonder',
    isCivilization: true,
    scale: 1.46,
    linkedLandmarkIds: ['ke_babylon'],
    linkedCivIds: ['civ_neobabylon_ishtar', 'civ_babylon_hammurabi'],
  },
  {
    id: 'mon_persia_persepolis',
    label: '波斯波利斯百柱厅',
    spriteUrl: '/sprites/world/persia_persepolis.webp',
    lat: 29.93,
    lon: 52.89,
    eraIds: ['kingdom_exile'],
    tier: 'empire_wonder',
    isCivilization: true,
    scale: 1.5,
    linkedLandmarkIds: ['ke_persepolis', 'ke_susa'],
    linkedCivIds: ['civ_persia_persepolis'],
  },
  {
    id: 'mon_petra_treasury',
    label: '纳巴泰佩特拉红岩神殿',
    spriteUrl: '/sprites/world/petra_treasury.webp',
    lat: 30.33,
    lon: 35.44,
    eraIds: ['gospels', 'acts_paul'],
    tier: 'regional_monument',
    isCivilization: true,
    scale: 1.18,
    linkedCivIds: ['civ_nabataea_petra'],
  },

  // ── 东方中华与欧亚同时期世界文明奇观对照 ─────────────────────────
  {
    id: 'mon_china_luoyang_palace',
    label: '中国夏商周汉宫阙（洛阳/安阳）',
    spriteUrl: '/sprites/world/china_palace_bronze.webp',
    lat: 35.15,
    lon: 113.2,
    eraIds: ['genesis', 'exodus_conquest', 'kingdom_exile', 'acts_paul', 'revelation'],
    tier: 'empire_wonder',
    isCivilization: true,
    scale: 1.56,
    linkedCivIds: [
      'civ_china_erlitou',
      'civ_china_yinxu',
      'civ_china_zhou_qufu',
      'civ_china_east_han_luoyang',
    ],
  },
  {
    id: 'mon_china_changan_palace',
    label: '西汉长安未央宫阙',
    spriteUrl: '/sprites/world/china_palace_bronze.webp',
    lat: 34.29,
    lon: 108.87,
    eraIds: ['gospels'],
    tier: 'empire_wonder',
    isCivilization: true,
    scale: 1.52,
    linkedCivIds: ['civ_china_han_changan'],
  },

  // ── 创世记与古近东经典建筑资产复用（无缝同画风！） ────────────────
  {
    id: 'mon_egypt_pyramids',
    label: '吉萨与孟菲斯金字塔群',
    spriteUrl: '/sprites/genesis/memphis_pyramid.webp',
    lat: 29.98,
    lon: 31.13,
    eraIds: ['genesis', 'exodus_conquest', 'gospels'],
    tier: 'empire_wonder',
    isCivilization: true,
    scale: 1.62,
    linkedLandmarkIds: ['gen_memphis_on', 'ex_rameses', 'gp_egypt_refuge'],
    linkedCivIds: ['civ_egypt_giza', 'civ_egypt_karnak'],
  },
  {
    id: 'mon_ur_ziggurat',
    label: '迦勒底吾珥大塔庙',
    spriteUrl: '/sprites/genesis/ur_ziggurat.webp',
    lat: 30.96,
    lon: 46.1,
    eraIds: ['genesis'],
    tier: 'regional_monument',
    scale: 1.28,
    linkedLandmarkIds: ['gen_ur'],
  },
  {
    id: 'mon_tower_babel',
    label: '巴别塔（示拿平原）',
    spriteUrl: '/sprites/genesis/babel_tower.webp',
    lat: 32.54,
    lon: 44.42,
    eraIds: ['genesis'],
    tier: 'empire_wonder',
    scale: 1.48,
    linkedLandmarkIds: ['gen_babel'],
  },
  {
    id: 'mon_ararat_ark',
    label: '亚拉腊雪山方舟',
    spriteUrl: '/sprites/genesis/noah_ark.webp',
    lat: 39.7,
    lon: 44.3,
    eraIds: ['genesis'],
    tier: 'walled_city',
    scale: 0.96,
    linkedLandmarkIds: ['gen_ararat'],
  },
  {
    id: 'mon_nineveh_citadel',
    label: '亚述尼尼微城垣要塞',
    spriteUrl: '/sprites/genesis/nineveh_citadel.webp',
    lat: 36.36,
    lon: 43.15,
    eraIds: ['genesis', 'kingdom_exile'],
    tier: 'regional_monument',
    scale: 1.24,
    linkedLandmarkIds: ['gen_nineveh', 'ke_nineveh'],
  },
  {
    id: 'mon_haran_beehive',
    label: '哈兰蜂巢古城',
    spriteUrl: '/sprites/genesis/haran_beehive_village.webp',
    lat: 36.86,
    lon: 39.03,
    eraIds: ['genesis'],
    tier: 'village_shrine',
    scale: 0.72,
    linkedLandmarkIds: ['gen_haran'],
  },
  {
    id: 'mon_damascus_city',
    label: '大马士革与安提阿古邦',
    spriteUrl: '/sprites/walled_city.webp',
    lat: 36.2,
    lon: 36.16,
    eraIds: ['acts_paul'],
    tier: 'walled_city',
    scale: 0.92,
    linkedLandmarkIds: ['ap_antioch_syria', 'ap_damascus', 'ap_tarsus'],
  },
  {
    id: 'mon_jericho_walls',
    label: '耶利哥城墙',
    spriteUrl: '/sprites/city_gatehouse.webp',
    lat: 31.87,
    lon: 35.44,
    eraIds: ['exodus_conquest'],
    tier: 'walled_city',
    scale: 0.86,
    linkedLandmarkIds: ['ex_jericho', 'ex_hazor', 'ex_gibeon'],
  },
];

const LANDMARK_SPRITE_MAP = new Map<string, string>();
const CIV_SPRITE_MAP = new Map<string, string>();

for (const m of GLOBE_MONUMENTS) {
  if (m.linkedLandmarkIds) {
    for (const lid of m.linkedLandmarkIds) {
      if (!LANDMARK_SPRITE_MAP.has(lid)) LANDMARK_SPRITE_MAP.set(lid, m.spriteUrl);
    }
  }
  if (m.linkedCivIds) {
    for (const cid of m.linkedCivIds) {
      if (!CIV_SPRITE_MAP.has(cid)) CIV_SPRITE_MAP.set(cid, m.spriteUrl);
    }
  }
}

export function getSpriteUrlForBibleLandmark(landmarkId: string): string | null {
  return LANDMARK_SPRITE_MAP.get(landmarkId) ?? null;
}

export function getSpriteUrlForCivilization(civId: string): string | null {
  return CIV_SPRITE_MAP.get(civId) ?? null;
}
