/**
 * 旷野、士师、王国至巴比伦波斯、福音书与使徒行传 40 处高频地标专属 3D 微缩聚落（D-336）。
 * 所有精灵路径均对应 public/sprites/ 下实有资产，严格遵循圣经时代分期与考古质感。
 */
import type { KingdomSiteSet, SiteSprite } from './kingdomSites';

const S = '/sprites';
const C = '/sprites/crowd';
const A = '/sprites/archetypes';
const F = '/sprites/flora';
const P = '/sprites/props';
const SC = '/sprites/scenes';
const W = '/sprites/world';
const G = '/sprites/genesis';

const WILDERNESS_CROWD: readonly SiteSprite[] = [
  [`${C}/wilderness_elder.webp`, 5.4, 5.4, -4, 8], [`${C}/wilderness_man.webp`, 5.4, 5.4, 2, 9],
  [`${C}/wilderness_woman.webp`, 5.1, 5.1, 6, 10], [`${C}/wilderness_child.webp`, 3.6, 3.6, -1, 10],
];
const ISRAEL_CROWD: readonly SiteSprite[] = [
  [`${C}/israel_warrior.webp`, 5.6, 5.6, -4, 8], [`${C}/ot_man_1.webp`, 5.4, 5.4, 2, 9],
  [`${C}/ot_woman_1.webp`, 5.1, 5.1, 6, 10],
];
const CANAAN_CROWD: readonly SiteSprite[] = [
  [`${C}/canaan_warrior.webp`, 5.6, 5.6, -4, 8], [`${C}/ot_man_2.webp`, 5.4, 5.4, 3, 9],
  [`${C}/ot_woman_2.webp`, 5.1, 5.1, 7, 10],
];
const NT_VILLAGE: readonly SiteSprite[] = [
  [`${C}/nt_man_1.webp`, 5.4, 5.4, -4, 8], [`${C}/nt_woman_1.webp`, 5.1, 5.1, 2, 9],
  [`${C}/nt_man_2.webp`, 5.4, 5.4, 6, 10], [`${C}/nt_child_boy.webp`, 3.7, 3.7, -1, 10],
];
const NT_FISHERS: readonly SiteSprite[] = [
  [`${A}/stage4_galilee_fisherman.webp`, 5.5, 5.5, -4, 8], [`${C}/nt_man_3.webp`, 5.4, 5.4, 2, 9],
  [`${C}/nt_woman_2.webp`, 5.1, 5.1, 6, 10],
];
const ACTS_PORT: readonly SiteSprite[] = [
  [`${C}/nt_man_4.webp`, 5.4, 5.4, -4, 8], [`${C}/nt_woman_3.webp`, 5.1, 5.1, 2, 9],
  [`${A}/stage5_roman_centurion.webp`, 5.6, 5.6, 7, 9],
];
const ACTS_POLIS: readonly SiteSprite[] = [
  [`${C}/nt_elder_man.webp`, 5.4, 5.4, -5, 8], [`${C}/nt_man_5.webp`, 5.4, 5.4, 1, 9],
  [`${C}/nt_woman_4.webp`, 5.1, 5.1, 6, 10], [`${A}/stage5_roman_centurion.webp`, 5.6, 5.6, -10, 7],
];

const GALILEE_FISHING_TOWN: KingdomSiteSet = {
  pad: [58, 42],
  buildings: [
    [`${SC}/capernaum_synagogue_clean.webp`, 19, 14, -4, -9], [`${SC}/capernaum_basalt.webp`, 13, 9, 13, -3],
    [`${S}/proto_stone_hut.webp`, 10, 8, -14, 2], [`${SC}/galilee_boat.webp`, 14, 9, 10, 6],
  ],
  people: NT_FISHERS,
  herds: [{ url: `${S}/fauna/fish_shoal.webp`, size: 3.0, count: 8, cx: 14, cz: 11, r: 5 }],
};
const GRECO_ROMAN_HARBOR: KingdomSiteSet = {
  pad: [60, 44],
  buildings: [
    [`${S}/walled_city.webp`, 22, 15, -3, -10], [`${SC}/athens_stoa_altar.webp`, 14, 11, 13, -4],
    [`${S}/city_gatehouse.webp`, 11, 10, -15, 0], [`${SC}/galilee_boat.webp`, 13, 8, 12, 6],
  ],
  people: ACTS_PORT,
};

export const EXILE_GOSPEL_ACTS_SITE_SETS: Record<string, KingdomSiteSet> = {
  // === 一、旷野、士师与王国时期（16 处） ===
  ex_nebo: {
    buildings: [
      [`${S}/stone_altar.webp`, 8, 7, 0, -4], [`${S}/nomad_tent_black.webp`, 11, 8, -12, 1],
      [`${S}/shepherd_tent_side.webp`, 9, 7, 11, 2], [`${F}/acacia_shrub.webp`, 8, 8, -14, -6],
    ],
    people: WILDERNESS_CROWD,
    herds: [{ url: `${S}/goat.webp`, size: 2.5, count: 14, cx: 9, cz: 11, r: 6 }],
  },
  ex_shiloh: {
    pad: [62, 44],
    buildings: [
      [`${W}/sinai_tabernacle.webp`, 24, 17, -2, -9], [`${P}/ark_covenant.webp`, 5.5, 4.5, -6, 1],
      [`${P}/bronze_altar.webp`, 6, 5, 5, 1], [`${S}/nomad_tent_black.webp`, 11, 8, -16, 3],
      [`${S}/bedouin_tent.webp`, 9, 7, 15, 4],
    ],
    people: [[`${A}/stage3b_high_priest.webp`, 5.6, 5.6, -1, 7], ...WILDERNESS_CROWD.slice(0, 3)],
  },
  ex_gilgal: {
    buildings: [
      [`${G}/covenant_stone_heap.webp`, 9, 7, 0, -4], [`${S}/covenant_pillar.webp`, 5.5, 7.5, 8, -3],
      [`${S}/nomad_tent_black.webp`, 12, 9, -12, 0], [`${S}/shepherd_tent_side.webp`, 9, 7, 13, 3],
    ],
    people: [[`${C}/israel_warrior.webp`, 5.6, 5.6, -4, 8], ...WILDERNESS_CROWD.slice(0, 3)],
    herds: [{ url: `${S}/sheep.webp`, size: 2.6, count: 14, cx: 10, cz: 11, r: 6 }],
  },
  ex_kadesh: {
    buildings: [
      [`${G}/stone_well.webp`, 7, 7, 0, -3], [`${F}/date_palm.webp`, 11, 11, -11, -6],
      [`${S}/nomad_tent_black.webp`, 11, 8, -12, 3], [`${S}/bedouin_tent.webp`, 9, 7, 12, 2],
      [`${F}/acacia_shrub.webp`, 7, 7, 14, -5],
    ],
    people: WILDERNESS_CROWD,
    herds: [{ url: `${S}/goat.webp`, size: 2.4, count: 12, cx: 8, cz: 11, r: 6 }],
  },
  ex_ramah: {
    buildings: [
      [`${S}/walled_city.webp`, 19, 13, -3, -9], [`${S}/mudbrick_homestead.webp`, 11, 8, 13, -2],
      [`${S}/stone_altar.webp`, 7, 6, -13, 2],
    ],
    people: ISRAEL_CROWD,
    herds: [{ url: `${S}/sheep.webp`, size: 2.6, count: 10, cx: 11, cz: 11, r: 5 }],
  },
  ex_megiddo: {
    pad: [60, 44],
    buildings: [
      [`${S}/walled_city.webp`, 24, 16, -3, -10], [`${S}/city_gatehouse.webp`, 13, 11, 13, -3],
      [`${G}/mudbrick_courtyard.webp`, 12, 9, -15, 2], [`${S}/mudbrick_homestead.webp`, 10, 8, 4, 4],
    ],
    people: ISRAEL_CROWD,
    herds: [{ url: `${S}/fauna/war_horse.webp`, size: 4.0, count: 6, cx: 12, cz: 11, r: 5 }],
  },
  ex_shechem_ebal: {
    buildings: [
      [`${S}/stone_altar.webp`, 8, 7, -2, -4], [`${S}/covenant_pillar.webp`, 6, 8, 7, -3],
      [`${S}/sacred_oak.webp`, 12, 12, -13, -3], [`${S}/city_gatehouse.webp`, 11, 10, 13, 2],
    ],
    people: WILDERNESS_CROWD,
  },
  ex_jericho: {
    pad: [58, 42],
    buildings: [
      [`${S}/walled_city.webp`, 22, 15, -3, -9], [`${S}/city_gatehouse.webp`, 12, 10, 12, -3],
      [`${F}/date_palm.webp`, 12, 12, -15, -1], [`${P}/shofar.webp`, 4.5, 4.5, 4, 5],
    ],
    people: [[`${C}/israel_warrior.webp`, 5.6, 5.6, -5, 8], [`${C}/canaan_warrior.webp`, 5.6, 5.6, 4, 8], [`${C}/ot_woman_2.webp`, 5.1, 5.1, 8, 10]],
  },
  ex_gibeon: {
    buildings: [
      [`${S}/walled_city.webp`, 20, 14, -3, -9], [`${G}/stone_well.webp`, 7, 7, 11, -1],
      [`${S}/mudbrick_homestead.webp`, 10, 8, -14, 2],
    ],
    people: ISRAEL_CROWD,
    herds: [{ url: `${S}/donkey.webp`, size: 3.4, count: 5, cx: 10, cz: 11, r: 4 }],
  },
  ex_kiriath_jearim: {
    buildings: [
      [`${S}/mudbrick_homestead.webp`, 12, 9, -4, -7], [`${S}/proto_stone_hut.webp`, 10, 8, 10, -3],
      [`${P}/ark_covenant.webp`, 5.5, 4.5, 1, 1], [`${S}/sacred_oak.webp`, 11, 11, -14, -1],
    ],
    people: ISRAEL_CROWD,
  },
  ke_samaria: {
    pad: [64, 46],
    buildings: [
      [`${S}/walled_city.webp`, 25, 17, -4, -10], [`${G}/mudbrick_courtyard.webp`, 15, 11, 13, -4],
      [`${S}/city_gatehouse.webp`, 12, 11, -16, 1], [`${G}/mudbrick_market.webp`, 12, 9, 4, 3],
      [`${F}/olive_tree.webp`, 10, 10, 16, 5],
    ],
    people: [[`${A}/stage3c_judah_king.webp`, 5.6, 5.6, -2, 7], ...ISRAEL_CROWD],
  },
  ke_mahanaim: {
    buildings: [
      [`${S}/walled_city.webp`, 19, 13, -3, -9], [`${S}/nomad_tent_black.webp`, 11, 8, 13, -2],
      [`${S}/mudbrick_homestead.webp`, 10, 8, -14, 2],
    ],
    people: ISRAEL_CROWD,
    herds: [{ url: `${S}/cattle.webp`, size: 3.4, count: 6, cx: 12, cz: 10, r: 5 }, { url: `${S}/sheep.webp`, size: 2.6, count: 10, cx: -10, cz: 11, r: 5 }],
  },
  ke_jezreel: {
    buildings: [
      [`${S}/city_gatehouse.webp`, 14, 12, -4, -8], [`${G}/mudbrick_courtyard.webp`, 14, 10, 10, -5],
      [`${G}/vineyard_trellis.webp`, 11, 8, -14, 2], [`${F}/grapevine.webp`, 8, 7, 14, 4],
    ],
    people: ISRAEL_CROWD,
  },
  ke_lachish: {
    pad: [60, 44],
    buildings: [
      [`${S}/walled_city.webp`, 24, 16, -3, -10], [`${S}/city_gatehouse.webp`, 13, 11, 13, -3],
      [`${S}/mudbrick_homestead.webp`, 10, 8, -15, 2], [`${F}/olive_tree.webp`, 10, 10, 15, 5],
    ],
    people: ISRAEL_CROWD,
  },
  ke_sidon_zarephath: {
    buildings: [
      [`${S}/walled_city.webp`, 20, 14, -4, -9], [`${S}/mudbrick_homestead.webp`, 11, 8, 12, -2],
      [`${SC}/galilee_boat.webp`, 13, 8, 11, 6], [`${F}/olive_tree.webp`, 10, 10, -15, 2],
    ],
    people: CANAAN_CROWD,
  },
  ke_tyre: {
    pad: [60, 44],
    buildings: [
      [`${S}/walled_city.webp`, 23, 16, -4, -10], [`${G}/mudbrick_market.webp`, 13, 10, 13, -3],
      [`${F}/cedar_lebanon.webp`, 12, 13, -15, -1], [`${SC}/galilee_boat.webp`, 14, 9, 12, 6],
    ],
    people: CANAAN_CROWD,
  },

  // === 二、巴比伦被掳与波斯归回（3 处） ===
  ke_babylon: {
    pad: [66, 48],
    buildings: [
      [`${W}/babylon_ishtar_gate.webp`, 26, 20, -4, -11], [`${G}/ur_ziggurat.webp`, 22, 17, 15, -9],
      [`${S}/walled_city.webp`, 20, 14, -18, 0], [`${F}/date_palm.webp`, 11, 11, 16, 4],
      [`${F}/reed_clump.webp`, 7, 7, -15, 8],
    ],
    people: [[`${C}/babylon_warrior.webp`, 5.7, 5.7, -5, 8], [`${A}/stage3d_babylon_exile.webp`, 5.4, 5.4, 2, 9], [`${C}/ot_woman_1.webp`, 5.1, 5.1, 7, 10]],
  },
  ke_susa: {
    pad: [64, 46],
    buildings: [
      [`${W}/persia_persepolis.webp`, 28, 20, -2, -11], [`${G}/mudbrick_courtyard.webp`, 14, 10, 15, -3],
      [`${S}/city_gatehouse.webp`, 12, 10, -16, 0], [`${F}/date_palm.webp`, 12, 12, 16, 5],
    ],
    people: [[`${A}/stage3e_persian_governor.webp`, 5.6, 5.6, -4, 8], [`${A}/stage3d_babylon_exile.webp`, 5.4, 5.4, 2, 9], [`${C}/ot_woman_2.webp`, 5.1, 5.1, 7, 10]],
  },
  ke_nineveh: {
    pad: [62, 44],
    buildings: [
      [`${G}/nineveh_citadel.webp`, 28, 20, -3, -11], [`${S}/walled_city.webp`, 20, 14, 15, -3],
      [`${S}/city_gatehouse.webp`, 12, 10, -16, 1],
    ],
    people: [[`${C}/assyrian_warrior.webp`, 5.7, 5.7, -4, 8], [`${C}/ot_man_1.webp`, 5.4, 5.4, 3, 9], [`${C}/ot_woman_1.webp`, 5.1, 5.1, 7, 10]],
  },

  // === 三、福音书一世纪犹太城镇（11 处） ===
  gp_bethlehem: {
    buildings: [
      [`${S}/proto_stone_hut.webp`, 13, 10, -4, -7], [`${S}/mudbrick_homestead.webp`, 11, 8, 9, -4],
      [`${S}/proto_stone_hut.webp`, 10, 8, -13, 2], [`${F}/olive_tree.webp`, 10, 10, 14, 4],
    ],
    people: NT_VILLAGE,
    herds: [{ url: `${S}/sheep.webp`, size: 2.6, count: 16, cx: 10, cz: 11, r: 7 }, { url: `${S}/fauna/lamb.webp`, size: 2.2, count: 6, cx: -10, cz: 11, r: 4 }],
  },
  gp_bethany_olives: {
    buildings: [
      [`${S}/proto_stone_hut.webp`, 13, 10, -3, -7], [`${S}/mudbrick_homestead.webp`, 11, 8, 10, -3],
      [`${F}/olive_tree.webp`, 12, 12, -13, -2], [`${F}/olive_tree.webp`, 10, 10, 14, 4], [`${F}/fig_tree.webp`, 9, 9, -14, 6],
    ],
    people: [[`${C}/nt_man_2.webp`, 5.4, 5.4, -3, 8], [`${C}/nt_woman_1.webp`, 5.1, 5.1, 2, 9], [`${C}/nt_woman_2.webp`, 5.1, 5.1, 6, 10]],
  },
  gp_bethany_jordan: {
    buildings: [
      [`${F}/reed_clump.webp`, 8, 8, -11, -5], [`${F}/reed_clump.webp`, 7, 7, 11, -4],
      [`${F}/date_palm.webp`, 12, 12, -4, -9], [`${F}/acacia_shrub.webp`, 8, 8, 13, 3],
    ],
    people: [[`${C}/nt_elder_man.webp`, 5.4, 5.4, -4, 7], [`${C}/nt_man_1.webp`, 5.4, 5.4, 2, 8], [`${C}/nt_man_3.webp`, 5.4, 5.4, 6, 9], [`${C}/nt_woman_1.webp`, 5.1, 5.1, -9, 9]],
  },
  gp_magdala: GALILEE_FISHING_TOWN,
  gp_nazareth: {
    buildings: [
      [`${S}/proto_stone_hut.webp`, 13, 10, -5, -7], [`${S}/mudbrick_homestead.webp`, 11, 8, 9, -4],
      [`${G}/stone_well.webp`, 6, 6, 1, 2], [`${F}/olive_tree.webp`, 11, 11, -14, 0], [`${F}/fig_tree.webp`, 9, 9, 14, 4],
    ],
    people: NT_VILLAGE,
  },
  gp_caesarea_philippi: {
    buildings: [
      [`${SC}/athens_stoa_altar.webp`, 14, 11, -4, -9], [`${SC}/capernaum_basalt.webp`, 12, 9, 11, -4],
      [`${S}/proto_stone_hut.webp`, 10, 8, -14, 1], [`${S}/sacred_oak.webp`, 11, 11, 15, 4],
    ],
    people: [[`${C}/nt_elder_man.webp`, 5.4, 5.4, -3, 8], [`${C}/nt_man_2.webp`, 5.4, 5.4, 3, 9], [`${C}/nt_man_4.webp`, 5.4, 5.4, 7, 10]],
  },
  gp_bethsaida: {
    ...GALILEE_FISHING_TOWN,
    buildings: [...GALILEE_FISHING_TOWN.buildings, [`${P}/loaves_fish.webp`, 5, 4, -2, 4]],
  },
  gp_gerasa: {
    buildings: [
      [`${S}/proto_stone_hut.webp`, 12, 9, -5, -7], [`${SC}/capernaum_basalt.webp`, 11, 9, 10, -4],
      [`${SC}/galilee_boat.webp`, 13, 8, 12, 6], [`${F}/olive_tree.webp`, 11, 11, -14, 1],
    ],
    people: NT_FISHERS,
  },
  gp_jericho_nt: {
    pad: [58, 42],
    buildings: [
      [`${S}/city_gatehouse.webp`, 13, 11, -4, -8], [`${G}/mudbrick_courtyard.webp`, 14, 10, 11, -4],
      [`${G}/mudbrick_market.webp`, 12, 9, -14, 2], [`${F}/date_palm.webp`, 12, 12, 15, 4], [`${F}/fig_tree.webp`, 10, 10, -15, -5],
    ],
    people: [[`${C}/nt_man_3.webp`, 5.4, 5.4, -4, 8], [`${C}/nt_woman_2.webp`, 5.1, 5.1, 2, 9], [`${C}/nt_elder_man.webp`, 5.4, 5.4, 7, 10]],
  },
  gp_cana: {
    buildings: [
      [`${S}/proto_stone_hut.webp`, 13, 10, -4, -7], [`${S}/mudbrick_homestead.webp`, 10, 8, 10, -3],
      [`${G}/vineyard_trellis.webp`, 11, 8, -13, 2], [`${P}/stone_water_jar.webp`, 4.8, 5, 2, 3],
    ],
    people: NT_VILLAGE,
  },
  gp_sychar: {
    buildings: [
      [`${G}/stone_well.webp`, 7.5, 7.5, 0, -2], [`${S}/proto_stone_hut.webp`, 11, 9, -12, -6],
      [`${F}/olive_tree.webp`, 11, 11, 12, -4],
    ],
    people: [[`${C}/nt_woman_4.webp`, 5.2, 5.2, -2, 7], [`${C}/nt_man_5.webp`, 5.4, 5.4, 4, 8], [`${C}/nt_woman_1.webp`, 5.1, 5.1, 8, 9]],
  },

  // === 四、使徒行传希腊-罗马城邦（10 处） ===
  ap_ephesus: {
    pad: [64, 46],
    buildings: [
      [`${W}/ephesus_artemis_theater.webp`, 28, 20, -3, -11], [`${SC}/athens_stoa_altar.webp`, 15, 11, 15, -4],
      [`${G}/mudbrick_market.webp`, 13, 10, -16, 1], [`${S}/city_gatehouse.webp`, 12, 10, 4, 3],
    ],
    people: ACTS_POLIS,
  },
  ap_rome: {
    pad: [66, 48],
    buildings: [
      [`${W}/rome_colosseum_forum.webp`, 28, 20, -3, -11], [`${S}/walled_city.webp`, 21, 14, 15, -4],
      [`${SC}/athens_stoa_altar.webp`, 14, 11, -16, 1], [`${S}/city_gatehouse.webp`, 12, 10, 4, 3],
    ],
    people: ACTS_POLIS,
  },
  ap_corinth: {
    pad: [62, 44],
    buildings: [
      [`${SC}/athens_stoa_altar.webp`, 18, 13, -4, -9], [`${S}/walled_city.webp`, 20, 14, 13, -5],
      [`${G}/mudbrick_market.webp`, 13, 10, -15, 1], [`${SC}/galilee_boat.webp`, 13, 8, 12, 6],
    ],
    people: ACTS_POLIS,
  },
  ap_philippi: {
    buildings: [
      [`${S}/city_gatehouse.webp`, 14, 12, -4, -8], [`${SC}/athens_stoa_altar.webp`, 14, 11, 11, -4],
      [`${S}/proto_stone_hut.webp`, 10, 8, -14, 2], [`${F}/reed_clump.webp`, 7, 7, 14, 5],
    ],
    people: ACTS_POLIS,
  },
  ap_caesarea: {
    ...GRECO_ROMAN_HARBOR,
    buildings: [...GRECO_ROMAN_HARBOR.buildings, [`${F}/date_palm.webp`, 11, 11, -15, 6]],
  },
  ap_antioch_pisidia: {
    buildings: [
      [`${SC}/capernaum_synagogue_clean.webp`, 18, 13, -4, -9], [`${SC}/athens_stoa_altar.webp`, 14, 11, 12, -4],
      [`${S}/walled_city.webp`, 18, 12, -14, 1], [`${F}/olive_tree.webp`, 10, 10, 15, 5],
    ],
    people: ACTS_POLIS,
  },
  ap_antioch_syria: {
    pad: [62, 44],
    buildings: [
      [`${S}/walled_city.webp`, 23, 16, -4, -10], [`${SC}/athens_stoa_altar.webp`, 15, 11, 13, -4],
      [`${G}/mudbrick_market.webp`, 13, 10, -15, 1], [`${S}/city_gatehouse.webp`, 12, 10, 4, 3],
    ],
    people: ACTS_POLIS,
  },
  ap_troas: GRECO_ROMAN_HARBOR,
  ap_malta: {
    buildings: [
      [`${S}/proto_stone_hut.webp`, 12, 9, -5, -7], [`${SC}/capernaum_basalt.webp`, 12, 9, 10, -4],
      [`${SC}/galilee_boat.webp`, 14, 9, 11, 6], [`${F}/olive_tree.webp`, 10, 10, -14, 1],
    ],
    people: ACTS_PORT,
  },
  ap_thessalonica: GRECO_ROMAN_HARBOR,
};
