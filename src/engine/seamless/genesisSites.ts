/**
 * 创世记 19 处地标专属聚落与 111 处常规地标 3D 微缩聚落构建器
 */

import * as THREE from 'three';
import type { BibleLandmarkSpec } from '../../data/bibleAllRoutes';
import {
  addBlendedGroundPad,
  addInstancedSpriteCrowd,
  addSpriteBillboard,
  seededRand,
} from './anchorPrimitives';
import { buildJudean3DFoliage, type DistantFoliageSpot } from './cities/judeanFoliage3d';
import type { JudeanFoliageKind } from './cities/livingCityTypes';
import type { AnchorBuildContext } from './typesAndTargets';

let extendedLoaded = false;
let extendedPending: Promise<boolean> | null = null;

/** 懒加载王国/被掳/福音书/使徒行传扩展聚落，控制 SeamlessAtlasView 首包体积 */
export function warmExtendedSiteSets(): Promise<boolean> {
  if (extendedLoaded) return Promise.resolve(false);
  if (!extendedPending) {
    extendedPending = Promise.all([
      import('./exileGospelActsSites'),
      import('./kingdomSites'),
    ])
      .then(([{ EXILE_GOSPEL_ACTS_SITE_SETS }, { KINGDOM_SITE_SETS }]) => {
        let added = false;
        for (const [k, v] of Object.entries({ ...EXILE_GOSPEL_ACTS_SITE_SETS, ...KINGDOM_SITE_SETS })) {
          if (!(k in GENESIS_SITE_SETS)) {
            GENESIS_SITE_SETS[k] = v;
            added = true;
          }
        }
        extendedLoaded = true;
        return added;
      })
      .catch(() => false);
  }
  return extendedPending;
}

type SiteSprite = readonly [string, number, number, number, number];

export interface GenesisSiteSet {
  buildings: readonly SiteSprite[];
  people?: readonly SiteSprite[];
  herds?: readonly { url: string; size: number; count: number; cx: number; cz: number; r: number }[];
  pad?: readonly [number, number];
}

const G = '/sprites/genesis';
const TENTS: readonly SiteSprite[] = [
  ['/sprites/nomad_tent_black.webp', 11, 8, -11, 6],
  ['/sprites/bedouin_tent.webp', 9, 7, 11, 5],
];
const VILLAGERS: readonly SiteSprite[] = [
  ['/sprites/crowd/ot_man_1.webp', 5.4, 5.4, 3, 8],
  ['/sprites/crowd/ot_woman_1.webp', 5.1, 5.1, -3, 9],
  ['/sprites/crowd/ot_man_2.webp', 5.4, 5.4, 6, 10],
  ['/sprites/crowd/ot_woman_2.webp', 5.1, 5.1, -6, 10],
  ['/sprites/crowd/ot_child.webp', 3.6, 3.6, -0.5, 10],
];
const EGYPTIANS: readonly SiteSprite[] = [
  ['/sprites/crowd/egypt_villager.webp', 5.4, 5.4, 2, 9],
  ['/sprites/crowd/egypt_guard.webp', 5.6, 5.6, -5, 8],
  ['/sprites/crowd/ot_woman_1.webp', 5.1, 5.1, 7, 10],
  ['/sprites/flora/date_palm.webp', 12, 12, -16, -2],
  ['/sprites/flora/reed_clump.webp', 6.5, 6.5, 16, 4],
];

export const GENESIS_SITE_SETS: Record<string, GenesisSiteSet> = {
  gen_ur: {
    pad: [64, 46],
    buildings: [
      [`${G}/ur_ziggurat.webp`, 28, 22, -4, -12],
      [`${G}/walled_city.webp`, 22, 15, 15, -5],
      [`${G}/mudbrick_market.webp`, 13, 10, -16, 1],
      [`${G}/mudbrick_courtyard.webp`, 12, 9, 3, 3],
      [`${G}/mudbrick_homestead.webp`, 10, 8, 17, 6],
    ],
    people: VILLAGERS,
    herds: [{ url: '/sprites/cattle.webp', size: 3.4, count: 8, cx: -14, cz: 11, r: 5 }],
  },
  gen_babel: {
    pad: [64, 46],
    buildings: [
      [`${G}/walled_city.webp`, 22, 15, 14, -6],
      [`${G}/mudbrick_market.webp`, 13, 10, -15, 0],
      [`${G}/mudbrick_homestead.webp`, 10, 8, 4, 4],
      [`${G}/mudbrick_homestead.webp`, 9, 7, -6, 6],
    ],
    people: VILLAGERS,
  },
  gen_nineveh: {
    pad: [60, 44],
    buildings: [
      [`${G}/nineveh_citadel.webp`, 28, 20, -2, -11],
      [`${G}/walled_city.webp`, 20, 14, 15, -3],
      [`${G}/mudbrick_homestead.webp`, 10, 8, -15, 2],
    ],
    people: VILLAGERS,
  },
  gen_haran: {
    pad: [64, 46],
    buildings: [
      [`${G}/haran_beehive_village.webp`, 26, 17, -2, -10],
      [`${G}/haran_beehive_village.webp`, 18, 12, 16, -4],
      [`${G}/mudbrick_market.webp`, 12, 9, -16, 1],
      [`${G}/stone_well.webp`, 6, 6, 6, 5],
      ['/sprites/shepherd_tent_side.webp', 9, 7, -9, 7],
    ],
    people: VILLAGERS,
    herds: [
      { url: '/sprites/sheep.webp', size: 2.6, count: 22, cx: 13, cz: 11, r: 7 },
      { url: '/sprites/camel.webp', size: 4.6, count: 5, cx: -16, cz: 12, r: 4 },
    ],
  },
  gen_damascus: {
    pad: [60, 44],
    buildings: [
      [`${G}/walled_city.webp`, 24, 16, -2, -9],
      [`${G}/city_gatehouse.webp`, 12, 12, 11, -3],
      [`${G}/mudbrick_market.webp`, 12, 9, -14, 1],
      ['/sprites/sacred_oak.webp', 8.5, 8.5, 16, 4],
      ['/sprites/flora/fig_tree.webp', 7.5, 7.5, -17, 7],
    ],
    people: VILLAGERS,
    herds: [{ url: '/sprites/donkey.webp', size: 3.4, count: 5, cx: 4, cz: 11, r: 4 }],
  },
  gen_galilee: {
    buildings: [
      [`${G}/mudbrick_homestead.webp`, 12, 9, -5, -6],
      [`${G}/mudbrick_homestead.webp`, 10, 8, 8, -3],
      ['/sprites/sacred_oak.webp', 12, 12, -13, 0],
      ['/sprites/sacred_oak.webp', 10, 10, 14, 3],
    ],
    people: VILLAGERS,
  },
  gen_dothan: {
    buildings: [
      [`${G}/stone_well.webp`, 7, 7, 2, -3],
      ['/sprites/shepherd_tent_side.webp', 10, 8, -10, -1],
      ['/sprites/shepherd_tent_side.webp', 9, 7, 11, 1],
      [`${G}/mudbrick_homestead.webp`, 10, 8, -3, -9],
    ],
    people: [['/sprites/clansman.webp', 5.4, 5.4, -4, 7]],
    herds: [
      { url: '/sprites/sheep.webp', size: 2.6, count: 40, cx: 8, cz: 10, r: 10 },
      { url: '/sprites/shepherd_dog.webp', size: 2.4, count: 2, cx: -2, cz: 11, r: 3 },
    ],
  },
  gen_bethel: {
    buildings: [
      [`${G}/covenant_pillar.webp`, 6, 8, 0, -3],
      [`${G}/stone_altar.webp`, 8, 8, 8, -1],
      ['/sprites/sacred_oak.webp', 13, 13, -11, -4],
      ...TENTS,
    ],
    people: [['/sprites/clansman.webp', 5.4, 5.4, 4, 9]],
    herds: [{ url: '/sprites/sheep.webp', size: 2.6, count: 14, cx: 12, cz: 11, r: 6 }],
  },
  gen_moriah: {
    pad: [60, 44],
    buildings: [
      [`${G}/salem_moriah_city.webp`, 26, 19, -6, -10],
      [`${G}/city_gatehouse.webp`, 11, 11, 10, -4],
      ['/sprites/sacred_oak.webp', 11, 11, 16, 3],
      [`${G}/mudbrick_homestead.webp`, 10, 8, -15, 3],
    ],
    people: VILLAGERS,
    herds: [{ url: '/sprites/sheep.webp', size: 2.6, count: 12, cx: -8, cz: 11, r: 5 }],
  },
  gen_hebron: {
    pad: [64, 46],
    buildings: [
      [`${G}/walled_city.webp`, 20, 14, 12, -10],
      [`${G}/city_gatehouse.webp`, 11, 11, 1, -6],
      ['/sprites/sacred_oak.webp', 14, 14, -14, -5],
      ['/sprites/sacred_oak.webp', 11, 11, -6, -2],
      [`${G}/stone_well.webp`, 6, 6, 5, 3],
      ...TENTS,
    ],
    people: VILLAGERS,
    herds: [
      { url: '/sprites/sheep.webp', size: 2.6, count: 24, cx: 14, cz: 12, r: 7 },
      { url: '/sprites/donkey.webp', size: 3.4, count: 3, cx: -15, cz: 12, r: 3 },
    ],
  },
  gen_sodom: {
    pad: [60, 44],
    buildings: [
      [`${G}/walled_city.webp`, 24, 16, -3, -9],
      [`${G}/city_gatehouse.webp`, 12, 12, 10, -3],
      [`${G}/mudbrick_market.webp`, 12, 9, -14, 2],
      [`${G}/mudbrick_homestead.webp`, 10, 8, 14, 5],
    ],
    people: VILLAGERS,
  },
  gen_gerar: {
    pad: [60, 44],
    buildings: [
      [`${G}/walled_city.webp`, 22, 15, -4, -10],
      [`${G}/mudbrick_courtyard.webp`, 14, 11, 12, -4],
      [`${G}/city_gatehouse.webp`, 11, 11, -14, -2],
      [`${G}/stone_well.webp`, 6, 6, 3, 4],
      ['/sprites/shepherd_tent_side.webp', 9, 7, -10, 7],
    ],
    people: VILLAGERS,
    herds: [
      { url: '/sprites/sheep.webp', size: 2.6, count: 18, cx: 13, cz: 11, r: 6 },
      { url: '/sprites/cattle.webp', size: 3.4, count: 6, cx: -3, cz: 12, r: 4 },
    ],
  },
  gen_beersheba: {
    buildings: [
      [`${G}/stone_well.webp`, 7, 7, -2, -2],
      [`${G}/stone_well.webp`, 6, 6, 8, 2],
      ['/sprites/sacred_oak.webp', 12, 12, 14, -5],
      ['/sprites/nomad_tent_black.webp', 12, 9, -12, -4],
      ['/sprites/bedouin_tent.webp', 9, 7, -14, 5],
      ['/sprites/shepherd_tent_side.webp', 9, 7, 3, -9],
    ],
    people: VILLAGERS,
    herds: [
      { url: '/sprites/sheep.webp', size: 2.6, count: 30, cx: 10, cz: 11, r: 8 },
      { url: '/sprites/camel.webp', size: 4.6, count: 3, cx: -6, cz: 12, r: 3 },
    ],
  },
  gen_seir: {
    buildings: [
      [`${G}/edom_red_fortress.webp`, 24, 18, 0, -10],
      ['/sprites/nomad_tent_black.webp', 11, 8, -13, 2],
      ['/sprites/bedouin_tent.webp', 9, 7, 12, 3],
    ],
    people: [['/sprites/clansman.webp', 5.4, 5.4, 2, 8]],
    herds: [{ url: '/sprites/cattle.webp', size: 3.4, count: 10, cx: -4, cz: 12, r: 6 }],
  },
  gen_sinai_shur: {
    buildings: [
      [`${G}/stone_well.webp`, 7, 7, 0, -2],
      ['/sprites/sacred_oak.webp', 10, 10, -10, -4],
      ['/sprites/shepherd_tent_side.webp', 9, 7, 10, 1],
    ],
    herds: [{ url: '/sprites/camel.webp', size: 4.6, count: 3, cx: 6, cz: 9, r: 4 }],
  },
  gen_goshen: {
    pad: [64, 46],
    buildings: [
      [`${G}/goshen_farmstead.webp`, 20, 14, -8, -9],
      [`${G}/goshen_farmstead.webp`, 16, 11, 12, -5],
      ['/sprites/nomad_tent_black.webp', 11, 8, -15, 3],
      ['/sprites/shepherd_tent_side.webp', 9, 7, 2, 2],
    ],
    people: VILLAGERS,
    herds: [
      { url: '/sprites/sheep.webp', size: 2.6, count: 36, cx: 12, cz: 11, r: 9 },
      { url: '/sprites/cattle.webp', size: 3.4, count: 14, cx: -9, cz: 12, r: 6 },
    ],
  },
  gen_memphis_on: {
    pad: [70, 50],
    buildings: [
      [`${G}/memphis_pyramid.webp`, 30, 24, -14, -14],
      [`${G}/royal_granary.webp`, 16, 12, 14, -8],
      [`${G}/pharaoh_palace.webp`, 20, 16, 0, -3],
      [`${G}/walled_city.webp`, 20, 14, -18, 2],
      [`${G}/mudbrick_market.webp`, 13, 10, 16, 3],
    ],
    people: EGYPTIANS,
    herds: [{ url: '/sprites/cattle.webp', size: 3.4, count: 8, cx: 6, cz: 13, r: 5 }],
  },
  ex_rameses: {
    pad: [70, 50],
    buildings: [
      [`${G}/pharaoh_palace.webp`, 22, 17, -4, -10],
      [`${G}/royal_granary.webp`, 16, 12, 16, -7],
      [`${G}/walled_city.webp`, 20, 14, -18, -1],
      [`${G}/mudbrick_homestead.webp`, 11, 8, 12, 4],
    ],
    people: EGYPTIANS,
    herds: [{ url: '/sprites/cattle.webp', size: 3.4, count: 6, cx: -6, cz: 12, r: 5 }],
  },
  ex_succoth: {
    buildings: [
      ['/sprites/succoth_booth.webp', 12, 10, -8, -4],
      ['/sprites/nomad_tent_black.webp', 12, 9, 8, -3],
      ['/sprites/shepherd_tent_side.webp', 9, 7, -12, 4],
    ],
    people: VILLAGERS,
    herds: [{ url: '/sprites/sheep.webp', size: 2.6, count: 18, cx: 8, cz: 10, r: 7 }],
  },
  ex_elim: {
    buildings: [
      ['/sprites/sacred_oak.webp', 13, 13, -10, -6],
      ['/sprites/sacred_oak.webp', 11, 11, 10, -4],
      [`${G}/stone_well.webp`, 7, 7, 0, -2],
      ['/sprites/nomad_tent_black.webp', 11, 8, -12, 5],
    ],
    people: VILLAGERS,
  },
  ex_midian: {
    buildings: [
      [`${G}/stone_well.webp`, 7, 7, 0, -2],
      ['/sprites/nomad_tent_black.webp', 12, 9, -12, -4],
      ['/sprites/bedouin_tent.webp', 10, 7, 12, -2],
    ],
    people: VILLAGERS,
    herds: [{ url: '/sprites/sheep.webp', size: 2.6, count: 20, cx: 8, cz: 11, r: 7 }],
  },
};

function resolve3DFloraKind(url: string): JudeanFoliageKind | null {
  if (url.endsWith('/olive_tree.webp')) return 'olive';
  if (url.endsWith('/fig_tree.webp') || url.endsWith('/pomegranate.webp')) return 'fig';
  if (url.endsWith('/cedar_lebanon.webp')) return 'cypress';
  if (url.endsWith('/acacia_shrub.webp') || url.endsWith('/thornbush.webp')) return 'scrub';
  return null;
}

export function buildGenesisSiteSettlement(
  set: GenesisSiteSet,
  ctx: AnchorBuildContext,
  seed: number,
): THREE.Group {
  const root = new THREE.Group();
  const rand = seededRand(Math.abs(seed) || 101);
  const [padW, padD] = set.pad ?? [52, 38];
  addBlendedGroundPad(ctx, root, padW, padD, 0, 0, 0.45);
  const floraSpots: DistantFoliageSpot[] = [];
  for (const [url, w, h, x, z] of [...set.buildings, ...(set.people ?? [])]) {
    const floraKind = resolve3DFloraKind(url);
    if (floraKind) {
      const height = Math.min(8.4, Math.max(2.6, h * 0.72));
      floraSpots.push({
        kind: floraKind,
        pos: [x, 0, z],
        height,
        shadowRadius: floraKind === 'scrub' ? height * 0.34 : height * 0.24,
      });
    } else {
      addSpriteBillboard(ctx, root, url, w, h, x, 0, z, 0.44);
    }
  }
  if (floraSpots.length > 0) {
    buildJudean3DFoliage(ctx, root, [], floraSpots);
  }
  for (const herd of set.herds ?? []) {
    const items: Array<{ x: number; y: number; z: number; sx: number; sy: number }> = [];
    for (let i = 0; i < herd.count; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * herd.r;
      const sc = 0.85 + rand() * 0.25;
      items.push({ x: herd.cx + Math.cos(a) * r, y: 0, z: herd.cz + Math.sin(a) * r * 0.6, sx: sc, sy: sc });
    }
    addInstancedSpriteCrowd(ctx, root, herd.url, herd.size, herd.size, items);
  }
  return root;
}

export function buildGenericLandmarkSettlement(
  spec: BibleLandmarkSpec,
  ctx: AnchorBuildContext,
): THREE.Group {
  const siteSet = GENESIS_SITE_SETS[spec.id];
  if (siteSet) {
    return buildGenesisSiteSettlement(
      siteSet,
      ctx,
      spec.id.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7),
    );
  }
  const root = new THREE.Group();
  const seed = spec.id.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7);
  const rand = seededRand(Math.abs(seed) || 101);
  const name = spec.name;

  addBlendedGroundPad(ctx, root, 44, 34, 0, 0, 0.45);

  const isEden = spec.id === 'gen_eden' || name.includes('伊甸');
  if (isEden) {
    addSpriteBillboard(ctx, root, '/sprites/sacred_oak.webp', 12, 12, -8, 0, -4, 0.48);
    addSpriteBillboard(ctx, root, '/sprites/sacred_oak.webp', 14, 14, 7, 0, -6, 0.5);
    addSpriteBillboard(ctx, root, '/sprites/sacred_oak.webp', 10, 10, 0, 0, 6, 0.45);
    return root;
  }

  const isPureAltarOrMount =
    name.includes('山') || name.includes('坛') || name.includes('谷') || name.includes('旷野');
  const isPatriarchNomad =
    spec.eraIds.includes('genesis') &&
    (name.includes('井') ||
      name.includes('别是巴') ||
      name.includes('伯特利') ||
      name.includes('希伯仑') ||
      name.includes('基拉耳'));
  const isWalledCity =
    name.includes('城') ||
    name.includes('撒冷') ||
    name.includes('巴比伦') ||
    name.includes('尼尼微') ||
    name.includes('吾珥') ||
    name.includes('哈兰') ||
    name.includes('大马士革') ||
    name.includes('撒玛利亚') ||
    name.includes('耶利哥') ||
    name.includes('基拉耳') ||
    name.includes('推罗') ||
    name.includes('海港') ||
    name.includes('安提阿') ||
    name.includes('哥林多') ||
    name.includes('罗马');

  if (isWalledCity) {
    addSpriteBillboard(ctx, root, '/sprites/walled_city.webp', 22, 16, -2, 0, -8, 0.52);
    addSpriteBillboard(ctx, root, '/sprites/city_gatehouse.webp', 12, 12, 9, 0, -3, 0.46);
    addSpriteBillboard(ctx, root, '/sprites/mudbrick_homestead.webp', 11, 9, -11, 0, 2, 0.44);
  } else if (isPureAltarOrMount) {
    addSpriteBillboard(ctx, root, '/sprites/stone_altar.webp', 8, 8, 0, 0, -2, 0.44);
    addSpriteBillboard(ctx, root, '/sprites/covenant_pillar.webp', 5.5, 7.5, 6, 0, -3, 0.38);
    addSpriteBillboard(ctx, root, '/sprites/sacred_oak.webp', 12, 12, -9, 0, -5, 0.46);
  } else {
    addSpriteBillboard(ctx, root, '/sprites/mudbrick_homestead.webp', 13, 10, -4, 0, -6, 0.46);
    addSpriteBillboard(ctx, root, '/sprites/mudbrick_homestead.webp', 10, 8, 8, 0, -3, 0.42);
    addSpriteBillboard(ctx, root, '/sprites/sacred_oak.webp', 10, 10, -12, 0, 1, 0.44);
  }

  if (isPatriarchNomad || spec.eraIds.includes('genesis')) {
    addSpriteBillboard(ctx, root, '/sprites/nomad_tent_black.webp', 11, 8, -10, 0, 6, 0.44);
    addSpriteBillboard(ctx, root, '/sprites/bedouin_tent.webp', 9, 7, 11, 0, 5, 0.4);
    addSpriteBillboard(ctx, root, '/sprites/patriarch.webp', 5.6, 5.6, -2, 0, 7, 0.4);
    addSpriteBillboard(ctx, root, '/sprites/matriarch.webp', 5.4, 5.4, -5.5, 0, 8, 0.4);
  } else if (spec.eraIds.includes('gospels') || spec.eraIds.includes('acts_paul')) {
    addSpriteBillboard(ctx, root, '/sprites/townswoman.webp', 5.2, 5.2, -3, 0, 7, 0.38);
    addSpriteBillboard(ctx, root, '/sprites/clansman.webp', 5.5, 5.5, 4, 0, 6, 0.4);
  } else {
    addSpriteBillboard(ctx, root, '/sprites/clansman.webp', 5.5, 5.5, 2, 0, 6, 0.4);
  }

  const sheepItems: Array<{ x: number; y: number; z: number; sx: number; sy: number }> = [];
  for (let i = 0; i < 14; i++) {
    const a = rand() * Math.PI * 2;
    const r = 2 + rand() * 5;
    const sc = 0.85 + rand() * 0.25;
    sheepItems.push({
      x: 10 + Math.cos(a) * r,
      y: 0,
      z: 9 + Math.sin(a) * r * 0.65,
      sx: sc,
      sy: sc,
    });
  }
  addInstancedSpriteCrowd(ctx, root, '/sprites/sheep.webp', 2.6, 2.6, sheepItems);

  return root;
}
