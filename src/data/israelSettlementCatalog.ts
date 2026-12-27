/**
 * 全圣经世界城邑与古村落统一目录（去重、避让耶路撒冷精装圈、按 7 大历史生态文明带自动分区）
 *
 * 两步走架构（Step 1 已激活，Step 2 一键开启）：
 * - Step 1：覆盖全圣经 137 座有名地标（以色列 + 埃及 + 美索不达米亚/波斯 + 希腊罗马地中海，去重后约 110 座独立 3D 城邑）；
 * - Step 2：将 ENABLE_PROCEDURAL_UNNAMED_VILLAGES 切为 true 并接入 DEM 坡度筛选后的沿途无名古村落。
 */

import { ALL_BIBLE_LANDMARKS } from './bibleAllRoutesData';
import type { BibleLandmarkSpec } from './bibleWorldTypes';
import { buildUnnamedVillages } from './unnamedVillageCatalog';
import {
  EGYPT_NILE_IDS,
  GRECO_ROMAN_IDS,
  MESOPOTAMIA_IDS,
  WORLD_CAPITAL_IDS,
  WORLD_EXCLUDED_IDS,
  WORLD_HERO_ANCHOR_COORDS,
  WORLD_NOMAD_IDS,
  WORLD_SHORE_INLAND_RULES,
  WORLD_WILDERNESS_IDS,
  type WorldShoreRule,
} from './worldSettlementRegions';

export type IsraelBiomeId =
  | 'judean_highland'
  | 'galilee_basalt'
  | 'jordan_oasis'
  | 'coastal_negev'
  | 'egypt_nile'
  | 'mesopotamia_mudbrick'
  | 'greco_roman';

export type WorldBiomeId = IsraelBiomeId;

export type IsraelSettlementKind =
  | 'walled_town'
  | 'hill_village'
  | 'lakeside_village'
  | 'oasis_town'
  | 'coastal_port'
  | 'nomad_camp'
  | 'wilderness_outpost'
  | 'egyptian_city'
  | 'mesopotamian_city'
  | 'greco_roman_city';

export type WorldSettlementKind = IsraelSettlementKind;

export interface IsraelSettlementSpec {
  id: string;
  landmarkIds: string[];
  name: string;
  lat: number;
  lon: number;
  biome: IsraelBiomeId;
  kind: IsraelSettlementKind;
  tier: 1 | 2 | 3;
  radiusUnits: number;
  seed: number;
  /** 若紧邻迦百农/雅博渡口/迦密山等既有 3D 奇观，只在外环铺设民宅农庄，中心留白防穿模 */
  ringOnly: boolean;
  /** 贴水聚落的内陆允许展开角度范围 [minRad, maxRad]（0=+X东, PI/2=+Z南, PI=-X西, -PI/2=-Z北） */
  landAngleRange?: readonly [number, number];
  /** 是否为 Step 2 沿途程序化无名古村落（运行时受 DEM 陡崖/平海熔断保护） */
  isUnnamed?: boolean;
  sourceRef: string;
  certainty: 'certain' | 'mainstream' | 'debated';
}

/** 第 2 步开启沿途无名古村落（配合水域多边形 + DEM 陡崖平海熔断） */
export const ENABLE_PROCEDURAL_UNNAMED_VILLAGES = true;

const KM_PER_DEG = 111.32;
const JERUSALEM_CENTER: readonly [number, number] = [31.778, 35.2354];
const JERUSALEM_EXCLUSION_KM = 5.8;
const MERGE_RADIUS_KM = 2.2;
const HERO_RING_RADIUS_KM = 3.5;

const HERO_ANCHOR_COORDS: ReadonlyArray<readonly [number, number]> = [
  [32.8803, 35.5753], // 迦百农
  [32.148, 35.608], // 雅博渡口
  [32.7392, 35.0442], // 迦密山
  [32.668, 35.075], // 迦密山旧标点
  ...WORLD_HERO_ANCHOR_COORDS,
];

const WILDERNESS_OUTPOST_IDS = new Set([
  'ke_carmel',
  'ke_adullam',
  'gp_judean_wilderness',
  'ex_mount_hor',
  'gen_seir',
  'ex_nebo',
  'ke_gilboa',
  'gp_bethany_jordan',
  'gen_sodom',
  'ex_arnon',
]);

const NOMAD_CAMP_IDS = new Set([
  'gen_beersheba',
  'ex_kadesh',
  'sam_ziph',
  'penuel_jabbok',
  'gen_bethel',
]);

const JORDAN_OASIS_IDS = new Set([
  'ex_jericho',
  'gp_jericho_nt',
  'ex_gilgal',
  'ke_engedi',
  'ex_arnon',
  'ex_nebo',
  'ex_heshbon',
  'ke_mahanaim',
  'sam_jabesh',
  'gp_bethany_jordan',
  'gen_sodom',
]);

const GALILEE_BASALT_IDS = new Set([
  'gen_galilee',
  'ke_dan',
  'ex_hazor',
  'ex_megiddo',
  'ke_jezreel',
  'sam_endor',
  'gp_capernaum',
  'gp_magdala',
  'gp_bethsaida',
  'gp_gerasa',
  'gp_caesarea_philippi',
]);

const COASTAL_NEGEV_IDS = new Set([
  'gen_gerar',
  'gen_beersheba',
  'gen_seir',
  'ex_kadesh',
  'ex_ezion_geber',
  'ex_mount_hor',
  'ex_ashdod',
  'ke_ziklag',
  'ke_tyre',
  'ke_joppa',
  'ke_gath',
  'ke_lachish',
  'sam_aphek',
  'sam_gaza',
  'sam_ashkelon',
  'gp_tyre_sidon',
  'ap_caesarea',
  'ap_joppa',
]);

const WALLED_TOWN_IDS = new Set([
  'gen_hebron',
  'ex_jericho',
  'gp_jericho_nt',
  'ex_shechem_ebal',
  'ex_hazor',
  'ex_megiddo',
  'ex_ashdod',
  'ke_samaria',
  'ke_lachish',
  'ke_gath',
  'ke_tyre',
  'ke_joppa',
  'sam_gaza',
  'sam_ashkelon',
  'ap_caesarea',
  'ap_joppa',
  'gp_tyre_sidon',
  'gp_bethlehem',
  'gp_caesarea_philippi',
]);

const COASTAL_PORT_IDS = new Set([
  'ke_tyre',
  'ke_joppa',
  'sam_ashkelon',
  'sam_gaza',
  'gp_tyre_sidon',
  'ap_caesarea',
  'ap_joppa',
]);

const SHORE_INLAND_RULES: Record<string, WorldShoreRule> = {
  gp_magdala: { dLon: -0.005, landAngleRange: [Math.PI * 0.62, Math.PI * 1.48] },
  gp_capernaum: { dLat: 0.003, dLon: -0.003, landAngleRange: [Math.PI * 0.62, Math.PI * 1.48] },
  gp_bethsaida: { dLat: 0.003, landAngleRange: [-Math.PI * 0.92, -Math.PI * 0.08] },
  gp_gerasa: { dLon: 0.005, landAngleRange: [-Math.PI * 0.42, Math.PI * 0.42] },
  ke_joppa: { dLon: 0.004, landAngleRange: [-Math.PI * 0.44, Math.PI * 0.44] },
  ap_joppa: { dLon: 0.004, landAngleRange: [-Math.PI * 0.44, Math.PI * 0.44] },
  ap_caesarea: { dLon: 0.004, landAngleRange: [-Math.PI * 0.44, Math.PI * 0.44] },
  sam_ashkelon: { dLon: 0.004, landAngleRange: [-Math.PI * 0.44, Math.PI * 0.44] },
  sam_gaza: { dLon: 0.004, landAngleRange: [-Math.PI * 0.44, Math.PI * 0.44] },
  ke_tyre: { dLon: 0.004, landAngleRange: [-Math.PI * 0.44, Math.PI * 0.44] },
  gp_tyre_sidon: { dLon: 0.004, landAngleRange: [-Math.PI * 0.44, Math.PI * 0.44] },
  ...WORLD_SHORE_INLAND_RULES,
};

function resolveShoreRule(
  members: BibleLandmarkSpec[],
  kind: IsraelSettlementKind,
): { dLat: number; dLon: number; landAngleRange?: readonly [number, number] } {
  for (const m of members) {
    const r = SHORE_INLAND_RULES[m.id];
    if (r) return { dLat: r.dLat ?? 0, dLon: r.dLon ?? 0, landAngleRange: r.landAngleRange };
  }
  if (kind === 'coastal_port') {
    return { dLat: 0, dLon: 0.004, landAngleRange: [-Math.PI * 0.44, Math.PI * 0.44] };
  }
  return { dLat: 0, dLon: 0 };
}

function haversineKm(latA: number, lonA: number, latB: number, lonB: number): number {
  const dLat = (latB - latA) * KM_PER_DEG;
  const dLon = (lonB - lonA) * KM_PER_DEG * Math.cos((((latA + latB) * 0.5) * Math.PI) / 180);
  return Math.hypot(dLat, dLon);
}

function hashId(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 1000003;
}

function isInIsraelRange(sp: BibleLandmarkSpec): boolean {
  return sp.lat >= 29.5 && sp.lat <= 33.4 && sp.lon >= 34.2 && sp.lon <= 35.9;
}

function resolveBiome(sp: BibleLandmarkSpec): IsraelBiomeId {
  if (EGYPT_NILE_IDS.has(sp.id)) return 'egypt_nile';
  if (MESOPOTAMIA_IDS.has(sp.id)) return 'mesopotamia_mudbrick';
  if (GRECO_ROMAN_IDS.has(sp.id)) return 'greco_roman';
  if (WORLD_WILDERNESS_IDS.has(sp.id) || WORLD_NOMAD_IDS.has(sp.id)) return 'coastal_negev';
  if (JORDAN_OASIS_IDS.has(sp.id)) return 'jordan_oasis';
  if (GALILEE_BASALT_IDS.has(sp.id)) return 'galilee_basalt';
  if (COASTAL_NEGEV_IDS.has(sp.id)) return 'coastal_negev';
  if (!isInIsraelRange(sp)) {
    return sp.lon < 33.5 ? 'greco_roman' : 'mesopotamia_mudbrick';
  }
  return 'judean_highland';
}

function resolveKind(sp: BibleLandmarkSpec, biome: IsraelBiomeId): IsraelSettlementKind {
  if (WILDERNESS_OUTPOST_IDS.has(sp.id) || WORLD_WILDERNESS_IDS.has(sp.id)) return 'wilderness_outpost';
  if (NOMAD_CAMP_IDS.has(sp.id) || WORLD_NOMAD_IDS.has(sp.id)) return 'nomad_camp';
  if (biome === 'egypt_nile') return 'egyptian_city';
  if (biome === 'mesopotamia_mudbrick') return 'mesopotamian_city';
  if (biome === 'greco_roman') return 'greco_roman_city';
  if (COASTAL_PORT_IDS.has(sp.id)) return 'coastal_port';
  if (WALLED_TOWN_IDS.has(sp.id)) return 'walled_town';
  if (biome === 'jordan_oasis') return 'oasis_town';
  if (biome === 'galilee_basalt' && sp.lat > 32.78) return 'lakeside_village';
  return 'hill_village';
}

function buildNamedSettlements(): {
  settlements: IsraelSettlementSpec[];
  coveredLandmarkIds: Set<string>;
} {
  const candidates = ALL_BIBLE_LANDMARKS.filter((sp) => !WORLD_EXCLUDED_IDS.has(sp.id)).sort(
    (a, b) => b.weight - a.weight,
  );
  const coveredLandmarkIds = new Set<string>();
  const clusters: Array<{ primary: BibleLandmarkSpec; members: BibleLandmarkSpec[] }> = [];

  for (const sp of candidates) {
    // 1. 耶路撒冷精装活主城范围内不重复生成流式村庄
    if (haversineKm(sp.lat, sp.lon, JERUSALEM_CENTER[0], JERUSALEM_CENTER[1]) < JERUSALEM_EXCLUSION_KM) {
      continue;
    }
    coveredLandmarkIds.add(sp.id);

    const existing = clusters.find(
      (c) => haversineKm(c.primary.lat, c.primary.lon, sp.lat, sp.lon) < MERGE_RADIUS_KM,
    );
    if (existing) {
      existing.members.push(sp);
    } else {
      clusters.push({ primary: sp, members: [sp] });
    }
  }

  const settlements: IsraelSettlementSpec[] = clusters.map(({ primary, members }) => {
    const biome = resolveBiome(primary);
    const kind = resolveKind(primary, biome);
    const tier: 1 | 2 | 3 =
      WORLD_CAPITAL_IDS.has(primary.id) ||
      kind === 'walled_town' ||
      kind === 'coastal_port' ||
      primary.tier === 1
        ? 1
        : kind === 'wilderness_outpost' || kind === 'nomad_camp'
          ? 3
          : 2;
    const ringOnly = HERO_ANCHOR_COORDS.some(
      ([hLat, hLon]) => haversineKm(primary.lat, primary.lon, hLat, hLon) < HERO_RING_RADIUS_KM,
    );
    const radiusUnits =
      kind === 'wilderness_outpost'
        ? 36
        : kind === 'nomad_camp'
          ? 44
          : tier === 1
            ? 64
            : 52;
    const shore = resolveShoreRule(members, kind);
    return {
      id: `il_${primary.id}`,
      landmarkIds: members.map((m) => m.id),
      name: primary.name,
      lat: primary.lat + shore.dLat,
      lon: primary.lon + shore.dLon,
      biome,
      kind,
      tier,
      radiusUnits,
      seed: hashId(primary.id),
      ringOnly,
      ...(shore.landAngleRange ? { landAngleRange: shore.landAngleRange } : {}),
      sourceRef: primary.scriptureKey,
      certainty: primary.certainty,
    };
  });

  return { settlements, coveredLandmarkIds };
}

const built = buildNamedSettlements();
const unnamedBuilt = ENABLE_PROCEDURAL_UNNAMED_VILLAGES ? buildUnnamedVillages(built.settlements) : [];

/** 去重后的全圣经世界有名城邑目录（Step 1：覆盖以色列 + 列邦 117 座有名城邑） */
export const ISRAEL_NAMED_SETTLEMENTS: ReadonlyArray<IsraelSettlementSpec> = built.settlements;
export const WORLD_NAMED_SETTLEMENTS = ISRAEL_NAMED_SETTLEMENTS;

/** 沿途无名 3D 古村落目录（Step 2：同文明陆路走廊生成） */
export const WORLD_UNNAMED_VILLAGES: ReadonlyArray<IsraelSettlementSpec> = unnamedBuilt;

/** 全量流式聚落目录（有名城邑 + 沿途无名古村落） */
export const WORLD_ALL_SETTLEMENTS: ReadonlyArray<IsraelSettlementSpec> = ENABLE_PROCEDURAL_UNNAMED_VILLAGES
  ? [...ISRAEL_NAMED_SETTLEMENTS, ...WORLD_UNNAMED_VILLAGES]
  : ISRAEL_NAMED_SETTLEMENTS;

/** 已由流式 3D 城邑承接的地标 ID 集合（供 threeCustomLayer 跳过旧版 2D 纸片兜底聚落） */
export const ISRAEL_SETTLEMENT_LANDMARK_IDS: ReadonlySet<string> = built.coveredLandmarkIds;
export const WORLD_SETTLEMENT_LANDMARK_IDS = ISRAEL_SETTLEMENT_LANDMARK_IDS;
