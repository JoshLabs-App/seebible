/**
 * 撒母耳记起王国时期专属聚落与同期周边文明（D-333～D-335）。
 * 格式同 genesisSites：[图, 宽, 高, x, z]，按地标 id 取用。
 */
export type SiteSprite = readonly [string, number, number, number, number];
export interface KingdomSiteSet {
  buildings: readonly SiteSprite[];
  people?: readonly SiteSprite[];
  herds?: readonly { url: string; size: number; count: number; cx: number; cz: number; r: number }[];
  pad?: readonly [number, number];
}

const G = '/sprites/genesis';
const C = '/sprites/crowd';
const PHILISTINES: readonly SiteSprite[] = [
  [`${C}/philistine_giant.webp`, 6.6, 6.6, -4, 8],
  [`${C}/canaan_warrior.webp`, 5.6, 5.6, 3, 9],
  [`${C}/ot_woman_2.webp`, 5.1, 5.1, 7, 10],
];
const ISRAEL: readonly SiteSprite[] = [
  [`${C}/israel_warrior.webp`, 5.6, 5.6, -3, 8],
  [`${C}/ot_man_1.webp`, 5.4, 5.4, 3, 9],
  [`${C}/ot_woman_1.webp`, 5.1, 5.1, 6, 10],
];
const PHILISTINE_CITY: KingdomSiteSet = {
  pad: [58, 42],
  buildings: [
    ['/sprites/walled_city.webp', 22, 15, -2, -9],
    ['/sprites/city_gatehouse.webp', 12, 10, 14, -3],
    [`${G}/mudbrick_market.webp`, 12, 9, -15, 1],
    [`${G}/mudbrick_courtyard.webp`, 11, 8, 4, 3],
  ],
  people: PHILISTINES,
};
const HILL_TOWN: KingdomSiteSet = {
  buildings: [
    ['/sprites/walled_city.webp', 18, 12, -3, -8],
    ['/sprites/mudbrick_homestead.webp', 10, 8, 13, -1],
    [`${G}/stone_well.webp`, 6, 5, -12, 3],
  ],
  people: ISRAEL,
  herds: [{ url: '/sprites/sheep.webp', size: 2.6, count: 7, cx: 12, cz: 10, r: 5 }],
};
const WILDERNESS_CAMP: KingdomSiteSet = {
  buildings: [
    ['/sprites/nomad_tent_black.webp', 11, 8, -10, 2],
    ['/sprites/shepherd_tent_side.webp', 9, 7, 9, 3],
    ['/sprites/stone_altar.webp', 5, 4, 0, -6],
  ],
  people: ISRAEL,
  herds: [{ url: '/sprites/goat.webp', size: 2.4, count: 8, cx: -12, cz: 10, r: 5 }],
};

export const KINGDOM_SITE_SETS: Record<string, KingdomSiteSet> = {
  ex_ashdod: PHILISTINE_CITY,
  ke_gath: PHILISTINE_CITY,
  sam_gaza: PHILISTINE_CITY,
  sam_ashkelon: PHILISTINE_CITY,
  sam_aphek: { ...PHILISTINE_CITY, people: [...PHILISTINES, ...ISRAEL.map(([u, w, h, x, z]) => [u, w, h, x - 20, z] as const)] },
  sam_rabbah: {
    pad: [58, 42],
    buildings: [
      [`${G}/edom_red_fortress.webp`, 24, 18, -2, -10],
      ['/sprites/city_gatehouse.webp', 12, 10, 15, -3],
      [`${G}/mudbrick_homestead.webp`, 10, 8, -15, 2],
    ],
    people: [[`${C}/canaan_warrior.webp`, 5.6, 5.6, -3, 8], ...ISRAEL.slice(0, 1).map(([u, w, h]) => [u, w, h, 5, 9] as const)],
  },
  sam_zoan: {
    pad: [62, 44],
    buildings: [
      [`${G}/pharaoh_palace.webp`, 26, 18, -3, -10],
      [`${G}/royal_granary.webp`, 14, 10, 15, -2],
      [`${G}/goshen_farmstead.webp`, 11, 8, -16, 2],
    ],
    people: [[`${C}/egypt_guard.webp`, 5.6, 5.6, -5, 8], [`${C}/egypt_villager.webp`, 5.4, 5.4, 3, 9], ['/sprites/flora/date_palm.webp', 12, 12, 16, 6]],
  },
  sam_michmash: HILL_TOWN,
  sam_keilah: HILL_TOWN,
  sam_endor: HILL_TOWN,
  sam_jabesh: HILL_TOWN,
  sam_bethshemesh: {
    ...HILL_TOWN,
    buildings: [...HILL_TOWN.buildings, ['/sprites/props/ark_covenant.webp', 5, 4, 2, 4], [`${G}/vineyard_trellis.webp`, 10, 7, 15, 8]],
  },
  ke_gibeah: HILL_TOWN,
  ke_ziklag: HILL_TOWN,
  sam_ziph: WILDERNESS_CAMP,
  ke_adullam: WILDERNESS_CAMP,
  ke_engedi: WILDERNESS_CAMP,
};
