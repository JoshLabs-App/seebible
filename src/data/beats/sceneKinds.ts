/**
 * 分幕「场景物件」词表：一幕里经文明确提到的道具、牲畜、人群，用已有美术摆到台前。
 * 每个物件在数据里都要挂出处（必须落在这一幕的节范围内），没提到的不摆。
 * size 以主要人物立牌的高度为 1。
 */

export type SceneItemType = 'prop' | 'herd' | 'crowd';

export interface SceneKindSpec {
  type: SceneItemType;
  zh: string;
  spriteUrl: string;
  size: number;
  /** 经文没给数目时摆多少 */
  defaultCount: number;
}

export const SCENE_KINDS: Record<string, SceneKindSpec> = {
  tent: { type: 'prop', zh: '帐棚', spriteUrl: '/sprites/nomad_tent_black.webp', size: 1.35, defaultCount: 1 },
  well: { type: 'prop', zh: '水井', spriteUrl: '/sprites/genesis/stone_well.webp', size: 0.7, defaultCount: 1 },
  altar: { type: 'prop', zh: '祭坛', spriteUrl: '/sprites/stone_altar.webp', size: 0.8, defaultCount: 1 },
  tree: { type: 'prop', zh: '树', spriteUrl: '/sprites/sacred_oak.webp', size: 1.7, defaultCount: 1 },
  pillar: { type: 'prop', zh: '石柱', spriteUrl: '/sprites/covenant_pillar.webp', size: 0.95, defaultCount: 1 },
  booth: { type: 'prop', zh: '棚', spriteUrl: '/sprites/succoth_booth.webp', size: 1.2, defaultCount: 1 },
  house: { type: 'prop', zh: '房屋', spriteUrl: '/sprites/mudbrick_homestead.webp', size: 1.5, defaultCount: 1 },
  gate: { type: 'prop', zh: '城门', spriteUrl: '/sprites/city_gatehouse.webp', size: 1.7, defaultCount: 1 },
  ark: { type: 'prop', zh: '方舟', spriteUrl: '/sprites/genesis/noah_ark.webp', size: 2.6, defaultCount: 1 },
  tower: { type: 'prop', zh: '城和塔', spriteUrl: '/sprites/genesis/babel_tower.webp', size: 3.0, defaultCount: 1 },
  ruins: { type: 'prop', zh: '倾覆的城', spriteUrl: '/sprites/genesis/sodom_ruins.webp', size: 2.0, defaultCount: 1 },
  granary: { type: 'prop', zh: '粮仓', spriteUrl: '/sprites/genesis/royal_granary.webp', size: 1.9, defaultCount: 1 },
  wagon: { type: 'prop', zh: '车辆', spriteUrl: '/sprites/genesis/egypt_wagon.webp', size: 1.35, defaultCount: 2 },
  pit: { type: 'prop', zh: '坑', spriteUrl: '/sprites/genesis/dry_pit.webp', size: 1.1, defaultCount: 1 },
  stone_heap: { type: 'prop', zh: '石堆', spriteUrl: '/sprites/genesis/covenant_stone_heap.webp', size: 1.0, defaultCount: 1 },
  vineyard: { type: 'prop', zh: '葡萄园', spriteUrl: '/sprites/genesis/vineyard_trellis.webp', size: 1.6, defaultCount: 1 },
  cedar: { type: 'prop', zh: '香柏树', spriteUrl: '/sprites/flora/cedar_lebanon.webp', size: 2.0, defaultCount: 1 },
  olive: { type: 'prop', zh: '橄榄树', spriteUrl: '/sprites/flora/olive_tree.webp', size: 1.6, defaultCount: 1 },
  fig: { type: 'prop', zh: '无花果树', spriteUrl: '/sprites/flora/fig_tree.webp', size: 1.55, defaultCount: 1 },
  palm: { type: 'prop', zh: '枣椰树', spriteUrl: '/sprites/flora/date_palm.webp', size: 1.9, defaultCount: 1 },
  reed: { type: 'prop', zh: '芦苇丛', spriteUrl: '/sprites/flora/reed_clump.webp', size: 1.1, defaultCount: 2 },
  acacia: { type: 'prop', zh: '皂荚树', spriteUrl: '/sprites/flora/acacia_shrub.webp', size: 1.35, defaultCount: 1 },
  pomegranate: { type: 'prop', zh: '石榴树', spriteUrl: '/sprites/flora/pomegranate.webp', size: 1.4, defaultCount: 1 },
  almond: { type: 'prop', zh: '杏树', spriteUrl: '/sprites/flora/almond.webp', size: 1.45, defaultCount: 1 },
  grapevine: { type: 'prop', zh: '葡萄树', spriteUrl: '/sprites/flora/grapevine.webp', size: 1.5, defaultCount: 1 },
  wheat: { type: 'prop', zh: '麦束', spriteUrl: '/sprites/flora/wheat.webp', size: 0.9, defaultCount: 2 },
  thornbush: { type: 'prop', zh: '荆棘丛', spriteUrl: '/sprites/flora/thornbush.webp', size: 1.15, defaultCount: 1 },
  frankincense: { type: 'prop', zh: '乳香树', spriteUrl: '/sprites/flora/frankincense.webp', size: 1.45, defaultCount: 1 },
  ark_covenant: { type: 'prop', zh: '约柜', spriteUrl: '/sprites/props/ark_covenant.webp', size: 1.1, defaultCount: 1 },
  menorah: { type: 'prop', zh: '金灯台', spriteUrl: '/sprites/props/menorah.webp', size: 1.15, defaultCount: 1 },
  bronze_altar: { type: 'prop', zh: '铜祭坛', spriteUrl: '/sprites/props/bronze_altar.webp', size: 1.25, defaultCount: 1 },
  showbread: { type: 'prop', zh: '陈设饼桌', spriteUrl: '/sprites/props/showbread_table.webp', size: 1.1, defaultCount: 1 },
  shofar: { type: 'prop', zh: '羊角号', spriteUrl: '/sprites/props/shofar.webp', size: 0.75, defaultCount: 1 },
  loaves_fish: { type: 'prop', zh: '五饼二鱼', spriteUrl: '/sprites/props/loaves_fish.webp', size: 0.85, defaultCount: 1 },
  stone_jar: { type: 'prop', zh: '石缸', spriteUrl: '/sprites/props/stone_water_jar.webp', size: 0.72, defaultCount: 1 },
  boat: { type: 'prop', zh: '船', spriteUrl: '/sprites/scenes/galilee_boat.webp', size: 1.85, defaultCount: 1 },
  charcoal_fire: { type: 'prop', zh: '炭火', spriteUrl: '/sprites/props/charcoal_fire.webp', size: 0.7, defaultCount: 1 },
  bread_fish: { type: 'prop', zh: '饼和鱼', spriteUrl: '/sprites/props/loaves_fish.webp', size: 0.8, defaultCount: 1 },
  synagogue: { type: 'prop', zh: '会堂', spriteUrl: '/sprites/scenes/capernaum_synagogue_clean.webp', size: 2.1, defaultCount: 1 },
  cross: { type: 'prop', zh: '十字架', spriteUrl: '/sprites/scenes/calvary_golgotha_cross.webp', size: 1.9, defaultCount: 1 },
  tomb: { type: 'prop', zh: '坟墓', spriteUrl: '/sprites/scenes/calvary_empty_tomb.webp', size: 1.7, defaultCount: 1 },
  palace: { type: 'prop', zh: '王宫', spriteUrl: '/sprites/genesis/pharaoh_palace.webp', size: 2.4, defaultCount: 1 },
  pyramid: { type: 'prop', zh: '大墓', spriteUrl: '/sprites/genesis/memphis_pyramid.webp', size: 2.6, defaultCount: 1 },
  cherub: { type: 'prop', zh: '基路伯', spriteUrl: '/sprites/sacred/cherub_east_gate.webp', size: 1.45, defaultCount: 1 },
  tabernacle: { type: 'prop', zh: '会幕', spriteUrl: '/sprites/world/sinai_tabernacle.webp', size: 2.5, defaultCount: 1 },
  temple: { type: 'prop', zh: '圣殿', spriteUrl: '/sprites/world/solomon_temple.webp', size: 2.8, defaultCount: 1 },
  city: { type: 'prop', zh: '城邑', spriteUrl: '/sprites/walled_city.webp', size: 2.2, defaultCount: 1 },
  cave: { type: 'prop', zh: '洞穴', spriteUrl: '/sprites/scenes/patmos_grotto.webp', size: 1.8, defaultCount: 1 },
  market: { type: 'prop', zh: '街市', spriteUrl: '/sprites/genesis/mudbrick_market.webp', size: 1.9, defaultCount: 1 },
  courtyard: { type: 'prop', zh: '院落', spriteUrl: '/sprites/genesis/mudbrick_courtyard.webp', size: 1.85, defaultCount: 1 },
  fortress: { type: 'prop', zh: '营寨', spriteUrl: '/sprites/genesis/edom_red_fortress.webp', size: 2.2, defaultCount: 1 },
  babylon_gate: { type: 'prop', zh: '巴比伦城门', spriteUrl: '/sprites/world/babylon_ishtar_gate.webp', size: 2.5, defaultCount: 1 },
  persian_palace: { type: 'prop', zh: '波斯王宫', spriteUrl: '/sprites/world/persia_persepolis.webp', size: 2.5, defaultCount: 1 },
  athens_temple: { type: 'prop', zh: '神庙', spriteUrl: '/sprites/world/athens_parthenon.webp', size: 2.4, defaultCount: 1 },
  theater: { type: 'prop', zh: '戏园', spriteUrl: '/sprites/world/ephesus_artemis_theater.webp', size: 2.4, defaultCount: 1 },
  hut: { type: 'prop', zh: '石屋', spriteUrl: '/sprites/proto_stone_hut.webp', size: 1.3, defaultCount: 1 },
  covenant_altar: { type: 'prop', zh: '立约石坛', spriteUrl: '/sprites/scenes/exodus_covenant_altar.webp', size: 1.25, defaultCount: 1 },
  carmel_altar: { type: 'prop', zh: '迦密石坛', spriteUrl: '/sprites/scenes/carmel_twelve_stone_altar.webp', size: 1.25, defaultCount: 1 },
  unknown_altar: { type: 'prop', zh: '未识之神坛', spriteUrl: '/sprites/scenes/athens_unknown_god_altar.webp', size: 1.0, defaultCount: 1 },
  sheep: { type: 'herd', zh: '羊群', spriteUrl: '/sprites/sheep.webp', size: 0.34, defaultCount: 10 },
  goat: { type: 'herd', zh: '山羊', spriteUrl: '/sprites/goat.webp', size: 0.36, defaultCount: 6 },
  cattle: { type: 'herd', zh: '牛群', spriteUrl: '/sprites/cattle.webp', size: 0.48, defaultCount: 6 },
  camels: { type: 'herd', zh: '骆驼', spriteUrl: '/sprites/camel.webp', size: 0.62, defaultCount: 4 },
  donkeys: { type: 'herd', zh: '驴', spriteUrl: '/sprites/donkey.webp', size: 0.46, defaultCount: 3 },
  lion: { type: 'herd', zh: '狮子', spriteUrl: '/sprites/fauna/lion.webp', size: 0.5, defaultCount: 2 },
  wolf: { type: 'herd', zh: '豺狼', spriteUrl: '/sprites/fauna/wolf.webp', size: 0.4, defaultCount: 2 },
  ibex: { type: 'herd', zh: '野山羊', spriteUrl: '/sprites/fauna/ibex.webp', size: 0.44, defaultCount: 2 },
  eagle: { type: 'herd', zh: '鹰', spriteUrl: '/sprites/fauna/eagle.webp', size: 0.36, defaultCount: 2 },
  dove: { type: 'herd', zh: '鸽子', spriteUrl: '/sprites/fauna/dove.webp', size: 0.25, defaultCount: 2 },
  horse: { type: 'herd', zh: '马', spriteUrl: '/sprites/fauna/war_horse.webp', size: 0.62, defaultCount: 4 },
  bear: { type: 'herd', zh: '熊', spriteUrl: '/sprites/fauna/bear.webp', size: 0.56, defaultCount: 2 },
  leopard: { type: 'herd', zh: '豹', spriteUrl: '/sprites/fauna/leopard.webp', size: 0.44, defaultCount: 2 },
  gazelle: { type: 'herd', zh: '羚羊', spriteUrl: '/sprites/fauna/gazelle.webp', size: 0.42, defaultCount: 2 },
  fox: { type: 'herd', zh: '狐狸', spriteUrl: '/sprites/fauna/fox.webp', size: 0.32, defaultCount: 2 },
  raven: { type: 'herd', zh: '乌鸦', spriteUrl: '/sprites/fauna/raven.webp', size: 0.24, defaultCount: 2 },
  ostrich: { type: 'herd', zh: '驼鸟', spriteUrl: '/sprites/fauna/ostrich.webp', size: 0.6, defaultCount: 2 },
  fish: { type: 'herd', zh: '鱼群', spriteUrl: '/sprites/fauna/fish_shoal.webp', size: 0.28, defaultCount: 6 },
  quail: { type: 'herd', zh: '鹌鹑', spriteUrl: '/sprites/fauna/quail.webp', size: 0.22, defaultCount: 12 },
  lamb: { type: 'herd', zh: '羊羔', spriteUrl: '/sprites/fauna/lamb.webp', size: 0.3, defaultCount: 4 },
  stork: { type: 'herd', zh: '白鹳', spriteUrl: '/sprites/fauna/stork.webp', size: 0.42, defaultCount: 2 },
  serpent: { type: 'herd', zh: '蛇', spriteUrl: '/sprites/fauna/serpent.webp', size: 0.28, defaultCount: 2 },
  locust: { type: 'herd', zh: '蝗虫', spriteUrl: '/sprites/fauna/locust.webp', size: 0.2, defaultCount: 12 },
  dog: { type: 'herd', zh: '狗', spriteUrl: '/sprites/shepherd_dog.webp', size: 0.32, defaultCount: 2 },
  men: { type: 'crowd', zh: '众人', spriteUrl: '/sprites/crowd/ot_man_1.webp', size: 0.72, defaultCount: 12 },
};

/** 数目很大时台上最多摆多少个（如四百人只摆一部分代表） */
export const SCENE_COUNT_CAP = 24;

export interface CrowdVariant {
  spriteUrl: string;
  /** 相对于基础 size 的身高系数（成人 1.0，少年 0.86，儿童 0.64） */
  scale: number;
}

const NT_BOOKS = new Set([
  'matt', 'mark', 'luke', 'john', 'acts',
  'rom', '1cor', '2cor', 'gal', 'eph', 'phil', 'col',
  '1thess', '2thess', '1tim', '2tim', 'titus', 'phlm',
  'heb', 'jas', '1pet', '2pet', '1john', '2john', '3john', 'jude', 'rev',
]);

const NT_CROWD_POOL: readonly CrowdVariant[] = [
  { spriteUrl: '/sprites/crowd/nt_man_1.webp', scale: 1.0 },
  { spriteUrl: '/sprites/crowd/nt_woman_1.webp', scale: 0.94 },
  { spriteUrl: '/sprites/crowd/nt_man_2.webp', scale: 1.0 },
  { spriteUrl: '/sprites/crowd/nt_woman_4.webp', scale: 0.94 },
  { spriteUrl: '/sprites/crowd/nt_child_boy.webp', scale: 0.64 },
  { spriteUrl: '/sprites/crowd/nt_man_3.webp', scale: 0.98 },
  { spriteUrl: '/sprites/crowd/nt_woman_2.webp', scale: 0.93 },
  { spriteUrl: '/sprites/crowd/nt_elder_man.webp', scale: 0.98 },
  { spriteUrl: '/sprites/crowd/nt_child_girl.webp', scale: 0.62 },
  { spriteUrl: '/sprites/crowd/nt_man_4.webp', scale: 1.0 },
  { spriteUrl: '/sprites/crowd/nt_woman_3.webp', scale: 0.93 },
  { spriteUrl: '/sprites/crowd/nt_youth.webp', scale: 0.85 },
  { spriteUrl: '/sprites/crowd/nt_man_5.webp', scale: 1.0 },
  { spriteUrl: '/sprites/crowd/nt_woman_5.webp', scale: 0.92 },
  { spriteUrl: '/sprites/crowd/nt_child.webp', scale: 0.64 },
];

const OT_CROWD_POOL: readonly CrowdVariant[] = [
  { spriteUrl: '/sprites/crowd/ot_man_1.webp', scale: 1.0 },
  { spriteUrl: '/sprites/crowd/ot_woman_1.webp', scale: 0.94 },
  { spriteUrl: '/sprites/crowd/ot_man_2.webp', scale: 0.98 },
  { spriteUrl: '/sprites/crowd/ot_woman_2.webp', scale: 0.93 },
  { spriteUrl: '/sprites/crowd/ot_child.webp', scale: 0.64 },
];

const EGYPT_CROWD_POOL: readonly CrowdVariant[] = [
  { spriteUrl: '/sprites/crowd/egypt_villager.webp', scale: 1.0 },
  { spriteUrl: '/sprites/crowd/egypt_guard.webp', scale: 1.02 },
  { spriteUrl: '/sprites/crowd/ot_woman_1.webp', scale: 0.94 },
  { spriteUrl: '/sprites/crowd/ot_man_1.webp', scale: 0.98 },
  { spriteUrl: '/sprites/crowd/ot_child.webp', scale: 0.64 },
];

const CANAAN_CROWD_POOL: readonly CrowdVariant[] = [
  { spriteUrl: '/sprites/crowd/ot_man_1.webp', scale: 1.0 },
  { spriteUrl: '/sprites/crowd/canaan_warrior.webp', scale: 1.02 },
  { spriteUrl: '/sprites/crowd/ot_woman_1.webp', scale: 0.94 },
  { spriteUrl: '/sprites/crowd/ot_man_2.webp', scale: 0.98 },
  { spriteUrl: '/sprites/crowd/ot_woman_2.webp', scale: 0.93 },
  { spriteUrl: '/sprites/crowd/ot_child.webp', scale: 0.64 },
];

const KINGDOM_WAR_CROWD_POOL: readonly CrowdVariant[] = [
  { spriteUrl: '/sprites/crowd/israel_warrior.webp', scale: 1.02 },
  { spriteUrl: '/sprites/crowd/canaan_warrior.webp', scale: 1.02 },
  { spriteUrl: '/sprites/crowd/assyrian_warrior.webp', scale: 1.02 },
  { spriteUrl: '/sprites/crowd/babylon_warrior.webp', scale: 1.02 },
  { spriteUrl: '/sprites/crowd/ot_man_1.webp', scale: 1.0 },
  { spriteUrl: '/sprites/crowd/ot_woman_1.webp', scale: 0.94 },
  { spriteUrl: '/sprites/crowd/ot_man_2.webp', scale: 0.98 },
];

const WILDERNESS_CROWD_POOL: readonly CrowdVariant[] = [
  { spriteUrl: '/sprites/crowd/wilderness_man.webp', scale: 1.0 },
  { spriteUrl: '/sprites/crowd/wilderness_woman.webp', scale: 0.94 },
  { spriteUrl: '/sprites/crowd/wilderness_elder.webp', scale: 0.98 },
  { spriteUrl: '/sprites/crowd/wilderness_child.webp', scale: 0.64 },
  { spriteUrl: '/sprites/crowd/ot_man_1.webp', scale: 1.0 },
  { spriteUrl: '/sprites/crowd/ot_woman_1.webp', scale: 0.94 },
  { spriteUrl: '/sprites/crowd/ot_child.webp', scale: 0.62 },
];

/** 方舟成对动物大队列（按经文「每样两个」与飞鸟牲畜走兽排列） */
export const ARK_ANIMALS_POOL: readonly CrowdVariant[] = [
  { spriteUrl: '/sprites/camel.webp', scale: 0.64 },
  { spriteUrl: '/sprites/cattle.webp', scale: 0.5 },
  { spriteUrl: '/sprites/fauna/lion.webp', scale: 0.5 },
  { spriteUrl: '/sprites/fauna/bear.webp', scale: 0.54 },
  { spriteUrl: '/sprites/fauna/war_horse.webp', scale: 0.58 },
  { spriteUrl: '/sprites/donkey.webp', scale: 0.44 },
  { spriteUrl: '/sprites/fauna/leopard.webp', scale: 0.44 },
  { spriteUrl: '/sprites/fauna/ibex.webp', scale: 0.44 },
  { spriteUrl: '/sprites/fauna/gazelle.webp', scale: 0.42 },
  { spriteUrl: '/sprites/fauna/ostrich.webp', scale: 0.58 },
  { spriteUrl: '/sprites/sheep.webp', scale: 0.34 },
  { spriteUrl: '/sprites/fauna/lamb.webp', scale: 0.3 },
  { spriteUrl: '/sprites/goat.webp', scale: 0.36 },
  { spriteUrl: '/sprites/fauna/wolf.webp', scale: 0.4 },
  { spriteUrl: '/sprites/fauna/fox.webp', scale: 0.32 },
  { spriteUrl: '/sprites/fauna/stork.webp', scale: 0.42 },
  { spriteUrl: '/sprites/fauna/eagle.webp', scale: 0.34 },
  { spriteUrl: '/sprites/fauna/quail.webp', scale: 0.22 },
  { spriteUrl: '/sprites/fauna/dove.webp', scale: 0.25 },
  { spriteUrl: '/sprites/fauna/raven.webp', scale: 0.24 },
];

const EGYPT_PLACE_RE = /memphis|goshen|nile|ramses|raamses|egypt|pithom|succoth|etham|pi_hahiroth|migdol/i;
const CANAAN_PLACE_RE = /shechem|hebron|jericho|ai|gibeon|bethel|shiloh|canaan|philistia|gath|ekron|ashdod|gaza|ashkelon|lachish/i;
const WILDERNESS_BOOKS = new Set(['exo', 'lev', 'num', 'deu']);
const WAR_BOOKS = new Set(['josh', 'judg', '1sam', '2sam', '1kgs', '2kgs', '1chr', '2chr']);

/** 按书卷时代与地点返回混编群众立牌池（彻底告别单一复用家丁） */
export function getCrowdPoolForBook(bookId: string, placeId?: string | null): readonly CrowdVariant[] {
  if (NT_BOOKS.has(bookId)) return NT_CROWD_POOL;
  if (placeId && EGYPT_PLACE_RE.test(placeId)) return EGYPT_CROWD_POOL;
  if (WILDERNESS_BOOKS.has(bookId)) return WILDERNESS_CROWD_POOL;
  if (placeId && CANAAN_PLACE_RE.test(placeId)) return CANAAN_CROWD_POOL;
  if (WAR_BOOKS.has(bookId)) return KINGDOM_WAR_CROWD_POOL;
  return OT_CROWD_POOL;
}
