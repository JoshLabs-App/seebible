/**
 * 圣经全图村落与列邦城邑「多身份 × 文明分区」人群编制目录（Wave 1A 全量接入 9 套 5×4）
 *
 * 当前仓库已就绪 9 套 5×4 (1600×1280) 8 向动态图集：
 * - ot_man_1_8dir.webp（土褐长袍男子）
 * - ot_woman_1_8dir.webp（红棕携罐妇人 · 新增）
 * - ot_elder_8dir.webp（持杖银须长老 · 新增）
 * - shepherd_8dir.webp（披肩牧杖牧羊人 · 新增）
 * - galilee_fisherman_8dir.webp（靛蓝短衣渔夫/工匠 · 新增）
 * - meso_citizen_8dir.webp（美索不达米亚流苏袍市民 · 新增）
 * - greco_roman_citizen_8dir.webp（希罗希顿披风手卷市民 · 新增）
 * - israel_warrior_8dir.webp（以色列铁器时代矛兵）
 * - camel_8dir.webp（沙漠商队骆驼）
 * 余下 4 套（ot_child / nt_woman_1 / egypt_villager / roman_soldier）待 Wave 1B 订阅模型容量恢复后替换槽位。
 *
 * 性能契约：按 url 自动去重合并权重，每座村庄最多 3 个 InstancedMesh DrawCall，仅在 near LOD 渲染。
 */

import type { IsraelBiomeId, IsraelSettlementKind } from '../../../data/israelSettlementCatalog';

export interface VillageCrowdCohortSpec {
  url: string;
  weight: number;
  scale: number;
  speedRange: readonly [number, number];
  isAnimal?: boolean;
}

const CROWD_SHEETS = {
  otMan: '/sprites/crowd/ot_man_1_8dir.webp',
  otWoman: '/sprites/crowd/ot_woman_1_8dir.webp',
  otElder: '/sprites/crowd/ot_elder_8dir.webp',
  otChild: '/sprites/crowd/ot_woman_1_8dir.webp', // Wave 1B 待替换: ot_child_8dir.webp
  shepherd: '/sprites/crowd/shepherd_8dir.webp',
  fisherman: '/sprites/crowd/galilee_fisherman_8dir.webp',
  ntWoman: '/sprites/crowd/ot_woman_1_8dir.webp', // Wave 1B 待替换: nt_woman_1_8dir.webp
  egyptVillager: '/sprites/crowd/ot_man_1_8dir.webp', // Wave 1B 待替换: egypt_villager_8dir.webp
  mesoCitizen: '/sprites/crowd/meso_citizen_8dir.webp',
  grecoCitizen: '/sprites/crowd/greco_roman_citizen_8dir.webp',
  romanSoldier: '/sprites/crowd/greco_roman_citizen_8dir.webp', // Wave 1B 待替换: roman_soldier_8dir.webp
  israelWarrior: '/sprites/crowd/israel_warrior_8dir.webp',
  camel: '/sprites/crowd/camel_8dir.webp',
} as const;

function dedupeByUrl(raw: VillageCrowdCohortSpec[]): VillageCrowdCohortSpec[] {
  const map = new Map<string, VillageCrowdCohortSpec>();
  for (const item of raw) {
    const existing = map.get(item.url);
    if (existing) {
      existing.weight = Number((existing.weight + item.weight).toFixed(3));
    } else {
      map.set(item.url, { ...item });
    }
  }
  return Array.from(map.values()).slice(0, 3);
}

export function resolveVillagePopulation(
  biome: IsraelBiomeId,
  kind: IsraelSettlementKind,
  tier: 1 | 2 | 3,
  isUnnamed = false,
): VillageCrowdCohortSpec[] {
  let list: VillageCrowdCohortSpec[];

  if (kind === 'wilderness_outpost') {
    list = [
      { url: CROWD_SHEETS.shepherd, weight: 0.6, scale: 0.98, speedRange: [1.45, 1.85] },
      { url: CROWD_SHEETS.camel, weight: 0.4, scale: 1.24, speedRange: [1.2, 1.45], isAnimal: true },
    ];
  } else if (kind === 'nomad_camp') {
    list = [
      { url: CROWD_SHEETS.shepherd, weight: 0.45, scale: 0.98, speedRange: [1.4, 1.8] },
      { url: CROWD_SHEETS.otWoman, weight: 0.35, scale: 0.95, speedRange: [1.35, 1.7] },
      { url: CROWD_SHEETS.camel, weight: 0.2, scale: 1.24, speedRange: [1.18, 1.42], isAnimal: true },
    ];
  } else if (kind === 'coastal_port') {
    list = [
      { url: CROWD_SHEETS.fisherman, weight: 0.44, scale: 0.98, speedRange: [1.55, 1.95] },
      { url: CROWD_SHEETS.grecoCitizen, weight: 0.3, scale: 0.97, speedRange: [1.48, 1.86] },
      { url: CROWD_SHEETS.ntWoman, weight: 0.26, scale: 0.94, speedRange: [1.4, 1.75] },
    ];
  } else if (biome === 'egypt_nile') {
    list = isUnnamed
      ? [
          { url: CROWD_SHEETS.egyptVillager, weight: 0.6, scale: 0.98, speedRange: [1.48, 1.86] },
          { url: CROWD_SHEETS.otWoman, weight: 0.4, scale: 0.94, speedRange: [1.38, 1.72] },
        ]
      : [
          { url: CROWD_SHEETS.egyptVillager, weight: 0.48, scale: 0.98, speedRange: [1.5, 1.9] },
          { url: CROWD_SHEETS.otWoman, weight: 0.32, scale: 0.94, speedRange: [1.4, 1.72] },
          { url: CROWD_SHEETS.camel, weight: 0.2, scale: 1.24, speedRange: [1.2, 1.45], isAnimal: true },
        ];
  } else if (biome === 'mesopotamia_mudbrick') {
    list = isUnnamed
      ? [
          { url: CROWD_SHEETS.mesoCitizen, weight: 0.62, scale: 0.98, speedRange: [1.46, 1.84] },
          { url: CROWD_SHEETS.otWoman, weight: 0.38, scale: 0.94, speedRange: [1.36, 1.7] },
        ]
      : [
          { url: CROWD_SHEETS.mesoCitizen, weight: 0.48, scale: 0.98, speedRange: [1.5, 1.88] },
          { url: CROWD_SHEETS.otWoman, weight: 0.32, scale: 0.94, speedRange: [1.4, 1.72] },
          { url: CROWD_SHEETS.camel, weight: 0.2, scale: 1.24, speedRange: [1.2, 1.45], isAnimal: true },
        ];
  } else if (biome === 'greco_roman') {
    list = [
      { url: CROWD_SHEETS.grecoCitizen, weight: 0.56, scale: 0.98, speedRange: [1.52, 1.9] },
      { url: CROWD_SHEETS.ntWoman, weight: 0.44, scale: 0.95, speedRange: [1.42, 1.76] },
    ];
  } else if (biome === 'galilee_basalt') {
    list =
      kind === 'lakeside_village'
        ? [
            { url: CROWD_SHEETS.fisherman, weight: 0.46, scale: 0.98, speedRange: [1.52, 1.92] },
            { url: CROWD_SHEETS.ntWoman, weight: 0.32, scale: 0.95, speedRange: [1.4, 1.76] },
            { url: CROWD_SHEETS.otMan, weight: 0.22, scale: 0.96, speedRange: [1.48, 1.84] },
          ]
        : [
            { url: CROWD_SHEETS.otMan, weight: 0.42, scale: 0.97, speedRange: [1.5, 1.88] },
            { url: CROWD_SHEETS.ntWoman, weight: 0.34, scale: 0.95, speedRange: [1.4, 1.74] },
            { url: CROWD_SHEETS.fisherman, weight: 0.24, scale: 0.98, speedRange: [1.52, 1.9] },
          ];
  } else if (biome === 'jordan_oasis') {
    list = isUnnamed
      ? [
          { url: CROWD_SHEETS.shepherd, weight: 0.55, scale: 0.97, speedRange: [1.46, 1.82] },
          { url: CROWD_SHEETS.otWoman, weight: 0.45, scale: 0.94, speedRange: [1.38, 1.72] },
        ]
      : [
          { url: CROWD_SHEETS.otMan, weight: 0.44, scale: 0.97, speedRange: [1.48, 1.85] },
          { url: CROWD_SHEETS.otWoman, weight: 0.36, scale: 0.94, speedRange: [1.38, 1.72] },
          { url: CROWD_SHEETS.camel, weight: 0.2, scale: 1.24, speedRange: [1.2, 1.44], isAnimal: true },
        ];
  } else if (biome === 'coastal_negev') {
    list = [
      { url: CROWD_SHEETS.shepherd, weight: 0.46, scale: 0.98, speedRange: [1.46, 1.84] },
      { url: CROWD_SHEETS.otWoman, weight: 0.36, scale: 0.94, speedRange: [1.38, 1.72] },
      { url: CROWD_SHEETS.otElder, weight: 0.18, scale: 0.96, speedRange: [1.24, 1.52] },
    ];
  } else if (kind === 'walled_town' && tier === 1 && !isUnnamed) {
    list = [
      { url: CROWD_SHEETS.otElder, weight: 0.36, scale: 0.97, speedRange: [1.28, 1.56] },
      { url: CROWD_SHEETS.otWoman, weight: 0.4, scale: 0.94, speedRange: [1.4, 1.74] },
      { url: CROWD_SHEETS.israelWarrior, weight: 0.24, scale: 1.0, speedRange: [1.68, 2.02] },
    ];
  } else if (isUnnamed) {
    list = [
      { url: CROWD_SHEETS.otWoman, weight: 0.42, scale: 0.94, speedRange: [1.38, 1.72] },
      { url: CROWD_SHEETS.shepherd, weight: 0.34, scale: 0.98, speedRange: [1.45, 1.82] },
      { url: CROWD_SHEETS.otMan, weight: 0.24, scale: 0.97, speedRange: [1.48, 1.85] },
    ];
  } else {
    list = [
      { url: CROWD_SHEETS.otMan, weight: 0.4, scale: 0.97, speedRange: [1.48, 1.86] },
      { url: CROWD_SHEETS.otWoman, weight: 0.36, scale: 0.94, speedRange: [1.38, 1.72] },
      { url: CROWD_SHEETS.otElder, weight: 0.24, scale: 0.96, speedRange: [1.24, 1.52] },
    ];
  }

  return dedupeByUrl(list);
}
