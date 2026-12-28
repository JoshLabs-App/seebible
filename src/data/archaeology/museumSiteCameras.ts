/**
 * 《圣经博物馆》3D 地图细节现场机位真源
 * 将 10 座城市展馆（88 件文物地标）精确对准对应 3D 城邑/圣地模型的建筑内部细节，
 * 并自动切换所属圣经历史时代与章节（使 realJerusalem 精准呈现所罗门殿 / 希西家 / 归回殿 / 希律殿）。
 * 文物馆（文物印证圣经、埃及与歌珊）没有 3D 近景模型，机位由展品卡自带的 coordinates + mapFocus 推出（D-521）。
 */

import type { BibleEraId } from '../bibleAllRoutes';
import type { CertaintyLevel, MuseumArtifactCard } from './types';

export interface Museum3DCameraPreset {
  lat: number;
  lon: number;
  zoom: number;
  pitch: number;
  bearing: number;
  eraId: BibleEraId;
  bookId?: string;
  chapter?: number;
  eraLabel: string;
}

export interface Museum3DFocusRequest extends Museum3DCameraPreset {
  cityId: string;
  cityNameZh: string;
  cardId: string | null;
  titleZh: string;
  subtitleZh: string;
  certainty?: CertaintyLevel;
  imageUrl?: string;
  siblings?: Museum3DFocusRequest[];
  siblingIndex?: number;
}

const CITY_OVERVIEW_CAMERAS: Record<string, Museum3DCameraPreset> = {
  jerusalem: { lat: 31.7768, lon: 35.2352, zoom: 16.2, pitch: 60, bearing: -22, eraId: 'gospels', bookId: 'john', chapter: 2, eraLabel: '希律第二圣殿全城实景' },
  ur_shinar: { lat: 30.9625, lon: 46.1031, zoom: 13.5, pitch: 58, bearing: -14, eraId: 'genesis', bookId: 'gen', chapter: 11, eraLabel: '列祖与美索不达米亚实景' },
  sinai_tabernacle: { lat: 28.5392, lon: 33.9750, zoom: 13.5, pitch: 58, bearing: 18, eraId: 'exodus_conquest', bookId: 'exod', chapter: 25, eraLabel: '西奈山与旷野会幕实景' },
  jericho_shiloh: { lat: 31.8700, lon: 35.4435, zoom: 13.5, pitch: 58, bearing: -16, eraId: 'exodus_conquest', bookId: 'josh', chapter: 6, eraLabel: '征服迦南与示罗会幕期' },
  babylon: { lat: 32.5420, lon: 44.4210, zoom: 13.45, pitch: 58, bearing: -14, eraId: 'kingdom_exile', bookId: 'dan', chapter: 4, eraLabel: '新巴比伦帝国实景' },
  nineveh_susa: { lat: 36.3590, lon: 43.1530, zoom: 13.5, pitch: 58, bearing: -16, eraId: 'kingdom_exile', bookId: 'jonah', chapter: 3, eraLabel: '亚述尼尼微与波斯书珊实景' },
  bethlehem_nazareth: { lat: 31.7044, lon: 35.2075, zoom: 13.5, pitch: 58, bearing: -18, eraId: 'gospels', bookId: 'luke', chapter: 2, eraLabel: '伯利恒降生与拿撒勒岁月' },
  capernaum: { lat: 32.8803, lon: 35.5753, zoom: 13.5, pitch: 58, bearing: -20, eraId: 'gospels', bookId: 'mark', chapter: 1, eraLabel: '一世纪加利利海迦百农实景' },
  athens_ephesus: { lat: 37.9715, lon: 23.7267, zoom: 13.5, pitch: 58, bearing: -26, eraId: 'acts_paul', bookId: 'acts', chapter: 17, eraLabel: '保罗宣教雅典与以弗所实景' },
  rome_patmos: { lat: 41.8925, lon: 12.4853, zoom: 13.5, pitch: 58, bearing: -18, eraId: 'acts_paul', bookId: 'acts', chapter: 28, eraLabel: '帝国首府罗马与拔摩海岛实景' },
  artifact_witness: { lat: 32.4, lon: 37.6, zoom: 6.1, pitch: 30, bearing: 0, eraId: 'kingdom_exile', bookId: '2kgs', chapter: 18, eraLabel: '各件文物的出土地' },
  egypt_goshen: { lat: 30.6, lon: 31.82, zoom: 9.2, pitch: 45, bearing: -10, eraId: 'genesis', bookId: 'gen', chapter: 47, eraLabel: '尼罗河三角洲东部歌珊地' },
  manuscripts_codices: { lat: 31.5, lon: 34.8, zoom: 5.2, pitch: 30, bearing: 0, eraId: 'gospels', bookId: 'john', chapter: 1, eraLabel: '各件古卷抄本的出土地或现藏地' },
  near_east_records: { lat: 33.0, lon: 43.5, zoom: 4.6, pitch: 30, bearing: 0, eraId: 'kingdom_exile', bookId: '2kgs', chapter: 19, eraLabel: '各件碑铭与泥版的出土地' },
  seals_coins_finds: { lat: 31.8, lon: 35.0, zoom: 6.2, pitch: 30, bearing: 0, eraId: 'gospels', bookId: 'luke', chapter: 3, eraLabel: '各件钱币与小物的出土地' },
  rome_early_church: { lat: 38.5, lon: 27.0, zoom: 5.0, pitch: 30, bearing: 0, eraId: 'acts_paul', bookId: 'acts', chapter: 19, eraLabel: '各件文物的出土地或现藏地' },
  sites_excavations: { lat: 32.0, lon: 35.3, zoom: 7.0, pitch: 30, bearing: 0, eraId: 'kingdom_exile', bookId: '1kgs', chapter: 16, eraLabel: '各处遗址' },
  byzantine_holy_land: { lat: 31.7167, lon: 35.7933, zoom: 9, pitch: 30, bearing: 0, eraId: 'gospels', bookId: 'john', chapter: 3, eraLabel: '拜占庭圣地与早期教会遗迹' },
  ritual_traditions: { lat: 31.7784, lon: 35.2296, zoom: 9, pitch: 30, bearing: 0, eraId: 'gospels', bookId: 'john', chapter: 10, eraLabel: '礼仪与后世传统' },
};

/** 展品近景机位，按展馆分组（地图点建筑找展品时据此知道展品属于哪座展馆，D-382） */
const CARD_DETAIL_CAMERAS: Record<string, Record<string, Museum3DCameraPreset>> = {
  // ── 1. 耶路撒冷（1:1 真实古城内建筑高精度细节机位） ──
  jerusalem: {
    solomon_temple_complex: { lat: 31.77801, lon: 35.23560, zoom: 17.7, pitch: 64, bearing: -42, eraId: 'kingdom_exile', bookId: '1kgs', chapter: 8, eraLabel: '所罗门第一圣殿期' },
    solomon_bronze_altar_and_sea: { lat: 31.77795, lon: 35.23588, zoom: 18.1, pitch: 65, bearing: -55, eraId: 'kingdom_exile', bookId: '1kgs', chapter: 8, eraLabel: '所罗门第一圣殿内院' },
    zerubbabel_return_temple: { lat: 31.77801, lon: 35.23560, zoom: 17.6, pitch: 63, bearing: -35, eraId: 'kingdom_exile', bookId: 'neh', chapter: 8, eraLabel: '波斯归回所罗巴伯殿期' },
    second_temple_unhewn_stone_altar: { lat: 31.77801, lon: 35.23610, zoom: 18.0, pitch: 65, bearing: -50, eraId: 'gospels', bookId: 'john', chapter: 2, eraLabel: '第二圣殿祭司内院' },
    herod_temple_platform_and_stoa: { lat: 31.77801, lon: 35.23595, zoom: 17.9, pitch: 58, bearing: -70, eraId: 'gospels', bookId: 'john', chapter: 2, eraLabel: '希律第二圣殿巨台' },
    antonia_fortress: { lat: 31.78070, lon: 35.23440, zoom: 17.6, pitch: 64, bearing: 135, eraId: 'gospels', bookId: 'john', chapter: 2, eraLabel: '第二圣殿西北营楼' },
    city_of_david_ridge: { lat: 31.77430, lon: 35.23560, zoom: 17.3, pitch: 62, bearing: -30, eraId: 'kingdom_exile', bookId: '1kgs', chapter: 8, eraLabel: '大卫城东南山脊' },
    gihon_spring_and_hezekiah_tunnel: { lat: 31.77310, lon: 35.23630, zoom: 17.7, pitch: 63, bearing: -60, eraId: 'kingdom_exile', bookId: '2kgs', chapter: 20, eraLabel: '希西家扩城与基训泉' },
    pool_of_siloam: { lat: 31.76995, lon: 35.23545, zoom: 17.7, pitch: 64, bearing: 20, eraId: 'gospels', bookId: 'john', chapter: 9, eraLabel: '第二圣殿南端西罗亚池' },
    pool_of_bethesda: { lat: 31.78140, lon: 35.23600, zoom: 17.5, pitch: 63, bearing: -20, eraId: 'gospels', bookId: 'john', chapter: 5, eraLabel: '羊门外毕士大双池' },
    golgotha_outside_wall: { lat: 31.77845, lon: 35.22960, zoom: 17.6, pitch: 63, bearing: 45, eraId: 'gospels', bookId: 'john', chapter: 19, eraLabel: '第二道北墙外各各他' },
    kidron_wadi_and_olives: { lat: 31.77750, lon: 35.23850, zoom: 16.8, pitch: 62, bearing: -85, eraId: 'gospels', bookId: 'john', chapter: 18, eraLabel: '汲沦干谷与橄榄山坡' },
    iron_age_four_room_house: { lat: 31.77320, lon: 35.23540, zoom: 17.9, pitch: 64, bearing: -15, eraId: 'kingdom_exile', bookId: '1kgs', chapter: 8, eraLabel: '第一圣殿大卫城街巷' },
    second_temple_walls_and_gates: { lat: 31.7762, lon: 35.2262, zoom: 17.3, pitch: 62, bearing: 80, eraId: 'gospels', bookId: 'john', chapter: 19, eraLabel: '第二圣殿时期西墙与城门' },
  },

  // ── 2. 巴比伦（对准 ke_babylon 3D 城门/塔庙/河畔建筑细节） ──
  babylon: {
    bab_ishtar_gate: { lat: 32.5448, lon: 44.4198, zoom: 13.85, pitch: 63, bearing: -16, eraId: 'kingdom_exile', bookId: 'dan', chapter: 1, eraLabel: '新巴比伦伊什塔尔门' },
    bab_etemenanki_ziggurat: { lat: 32.5444, lon: 44.4258, zoom: 13.85, pitch: 63, bearing: 18, eraId: 'kingdom_exile', bookId: 'jer', chapter: 50, eraLabel: '巴比伦埃特曼安吉塔庙' },
    bab_tower_of_babel_link: { lat: 32.5440, lon: 44.4252, zoom: 13.8, pitch: 62, bearing: 14, eraId: 'genesis', bookId: 'gen', chapter: 11, eraLabel: '示拿烧砖高塔考据' },
    bab_southern_palace_throne: { lat: 32.5432, lon: 44.4195, zoom: 13.9, pitch: 63, bearing: -24, eraId: 'kingdom_exile', bookId: 'dan', chapter: 4, eraLabel: '尼布甲尼撒南宫王殿' },
    bab_jehoiachin_rations: { lat: 32.5425, lon: 44.4205, zoom: 13.7, pitch: 60, bearing: -10, eraId: 'kingdom_exile', bookId: '2kgs', chapter: 25, eraLabel: '南宫仓储泥板背景' },
    bab_double_city_walls: { lat: 32.5415, lon: 44.4225, zoom: 13.6, pitch: 60, bearing: -20, eraId: 'kingdom_exile', bookId: 'jer', chapter: 51, eraLabel: '双道城墙防线' },
    bab_cyrus_cylinder: { lat: 32.5418, lon: 44.4235, zoom: 13.7, pitch: 60, bearing: 22, eraId: 'kingdom_exile', bookId: 'ezra', chapter: 1, eraLabel: '波斯归回诏实景' },
    bab_euphrates_canals: { lat: 32.5405, lon: 44.4200, zoom: 13.45, pitch: 58, bearing: -12, eraId: 'kingdom_exile', bookId: 'ps', chapter: 137, eraLabel: '幼发拉底河巴比伦段' },
    bab_chebar_canal: { lat: 32.5408, lon: 44.4215, zoom: 13.4, pitch: 58, bearing: 10, eraId: 'kingdom_exile', bookId: 'ezek', chapter: 1, eraLabel: '被掳运河水系参照' },
  },

  // ── 3. 迦百农（对准 capernaum 3D 会堂/玄武岩民居/渔舟码头细节） ──
  capernaum: {
    cap_first_century_basalt_synagogue: { lat: 32.8832, lon: 35.5734, zoom: 14.1, pitch: 63, bearing: -18, eraId: 'gospels', bookId: 'mark', chapter: 1, eraLabel: '一世纪玄武岩会堂区' },
    cap_fourth_century_limestone_synagogue: { lat: 32.8832, lon: 35.5734, zoom: 14.05, pitch: 62, bearing: -24, eraId: 'gospels', bookId: 'john', chapter: 6, eraLabel: '迦百农会堂叠层遗址' },
    cap_house_of_peter_insula: { lat: 32.8816, lon: 35.5776, zoom: 14.05, pitch: 63, bearing: -28, eraId: 'gospels', bookId: 'mark', chapter: 1, eraLabel: '彼得之家合院区' },
    cap_octagonal_memorial_church: { lat: 32.8818, lon: 35.5772, zoom: 13.95, pitch: 62, bearing: -20, eraId: 'gospels', bookId: 'mark', chapter: 1, eraLabel: '圣宅区五世纪原址' },
    cap_galilee_fishing_boat: { lat: 32.8758, lon: 35.5754, zoom: 14.05, pitch: 64, bearing: 12, eraId: 'gospels', bookId: 'mark', chapter: 4, eraLabel: '加利利海古渔舟与石码头' },
    cap_basalt_insula_houses: { lat: 32.8812, lon: 35.5782, zoom: 14.05, pitch: 63, bearing: -32, eraId: 'gospels', bookId: 'mark', chapter: 2, eraLabel: '玄武岩泥顶民居街区' },
    cap_basalt_millstones_presses: { lat: 32.8808, lon: 35.5762, zoom: 13.9, pitch: 61, bearing: -16, eraId: 'gospels', bookId: 'matt', chapter: 18, eraLabel: '迦百农石磨生计现场' },
    cap_via_maris_customs: { lat: 32.8825, lon: 35.5748, zoom: 13.7, pitch: 60, bearing: -10, eraId: 'gospels', bookId: 'matt', chapter: 9, eraLabel: '沿海大道税关咽喉' },
    cap_spring_gennesaret: { lat: 32.8780, lon: 35.5735, zoom: 13.5, pitch: 58, bearing: 18, eraId: 'gospels', bookId: 'mark', chapter: 6, eraLabel: '加利利西北湖滨水域' },
  },

  // ── 4. 吾珥与示拿（列祖与创世） ──
  ur_shinar: {
    ur_nanna_ziggurat: { lat: 30.9627, lon: 46.1031, zoom: 13.85, pitch: 63, bearing: -15, eraId: 'genesis', bookId: 'gen', chapter: 11, eraLabel: '迦勒底吾珥南纳塔庙' },
    ur_royal_cemeteries: { lat: 30.9620, lon: 46.1045, zoom: 13.9, pitch: 62, bearing: 12, eraId: 'genesis', bookId: 'gen', chapter: 22, eraLabel: '吾珥王陵与青铜金工' },
    ur_courtyard_houses: { lat: 30.9612, lon: 46.1022, zoom: 13.95, pitch: 63, bearing: -24, eraId: 'genesis', bookId: 'gen', chapter: 11, eraLabel: '吾珥泥砖合院城坊' },
    ur_ancient_persian_gulf: { lat: 30.9595, lon: 46.1010, zoom: 13.45, pitch: 58, bearing: -8, eraId: 'genesis', bookId: 'gen', chapter: 11, eraLabel: '古波斯湾北缘水岸' },
    haran_beehive_wells: { lat: 36.8660, lon: 39.0310, zoom: 13.75, pitch: 60, bearing: -14, eraId: 'genesis', bookId: 'gen', chapter: 24, eraLabel: '巴旦亚兰哈兰蜂巢屋与水井' },
    ararat_noah_ark_tebah: { lat: 39.7019, lon: 44.2983, zoom: 13.35, pitch: 56, bearing: 15, eraId: 'genesis', bookId: 'gen', chapter: 8, eraLabel: '亚拉腊山平顶方舟木箱' },
    bab_babel_brick_bitumen: { lat: 32.5420, lon: 44.4210, zoom: 13.7, pitch: 60, bearing: -14, eraId: 'genesis', bookId: 'gen', chapter: 11, eraLabel: '示拿烧砖与沥青建造' },
    damascus_abraham_corridor: { lat: 33.5110, lon: 36.3060, zoom: 13.4, pitch: 58, bearing: -12, eraId: 'genesis', bookId: 'gen', chapter: 14, eraLabel: '大马士革列祖迁徙线' },
  },

  // ── 5. 西奈与旷野会幕（出埃及） ──
  sinai_tabernacle: {
    sinai_wilderness_tabernacle: { lat: 28.5392, lon: 33.9750, zoom: 13.9, pitch: 62, bearing: 18, eraId: 'exodus_conquest', bookId: 'exod', chapter: 26, eraLabel: '西奈山脚旷野会幕营地' },
    sinai_ark_of_covenant: { lat: 28.5396, lon: 33.9746, zoom: 14.0, pitch: 64, bearing: 22, eraId: 'exodus_conquest', bookId: 'exod', chapter: 25, eraLabel: '至圣所皂荚木包金约柜' },
    sinai_portable_bronze_altar: { lat: 28.5389, lon: 33.9753, zoom: 14.0, pitch: 64, bearing: 14, eraId: 'exodus_conquest', bookId: 'exod', chapter: 27, eraLabel: '外院附杠便携青铜祭坛' },
    sinai_golden_lampstand_menorah: { lat: 28.5393, lon: 33.9748, zoom: 14.0, pitch: 64, bearing: 24, eraId: 'exodus_conquest', bookId: 'exod', chapter: 25, eraLabel: '圣所南侧七枝金灯台' },
    sinai_table_of_showbread: { lat: 28.5395, lon: 33.9751, zoom: 14.0, pitch: 64, bearing: 16, eraId: 'exodus_conquest', bookId: 'exod', chapter: 25, eraLabel: '圣所北侧包金陈设饼桌' },
    sinai_golden_incense_altar: { lat: 28.5394, lon: 33.9747, zoom: 14.0, pitch: 64, bearing: 20, eraId: 'exodus_conquest', bookId: 'exod', chapter: 30, eraLabel: '幔子前精金香坛' },
    sinai_jebel_musa_horab: { lat: 28.5392, lon: 33.9750, zoom: 13.4, pitch: 58, bearing: 18, eraId: 'exodus_conquest', bookId: 'exod', chapter: 19, eraLabel: '南西奈红褐花岗岩圣山' },
    red_sea_crossing_yam_suph: { lat: 30.2650, lon: 32.4350, zoom: 13.15, pitch: 56, bearing: 10, eraId: 'exodus_conquest', bookId: 'exod', chapter: 14, eraLabel: '芦苇海百万会众渡口' },
  },

  // ── 6. 耶利哥与示罗（征服迦南与士师） ──
  jericho_shiloh: {
    jericho_stone_revetment_mudbrick: { lat: 31.8705, lon: 35.4435, zoom: 13.95, pitch: 62, bearing: -18, eraId: 'exodus_conquest', bookId: 'josh', chapter: 6, eraLabel: '耶利哥双重城垣护坡' },
    jericho_city_gate_rahab: { lat: 31.8698, lon: 35.4442, zoom: 14.0, pitch: 63, bearing: -12, eraId: 'exodus_conquest', bookId: 'josh', chapter: 2, eraLabel: '耶利哥城门与城壁住宅' },
    jericho_tell_el_sultan_spring: { lat: 31.8712, lon: 35.4448, zoom: 13.8, pitch: 60, bearing: -25, eraId: 'exodus_conquest', bookId: '2kgs', chapter: 2, eraLabel: '苏丹丘以利沙长流泉' },
    gilgal_twelve_stones: { lat: 31.8550, lon: 35.4750, zoom: 13.55, pitch: 58, bearing: -14, eraId: 'exodus_conquest', bookId: 'josh', chapter: 4, eraLabel: '约旦谷吉甲营地纪念石' },
    shiloh_tabernacle_platform: { lat: 32.0558, lon: 35.2895, zoom: 13.95, pitch: 62, bearing: -16, eraId: 'exodus_conquest', bookId: '1sam', chapter: 1, eraLabel: '示罗山丘会幕基台' },
    shiloh_storage_rooms_pottery: { lat: 32.0552, lon: 35.2890, zoom: 13.9, pitch: 62, bearing: -22, eraId: 'exodus_conquest', bookId: '1sam', chapter: 3, eraLabel: '示罗祭司储藏室' },
    ebal_gerizim_stone_altar: { lat: 32.2330, lon: 35.2720, zoom: 13.65, pitch: 60, bearing: -10, eraId: 'exodus_conquest', bookId: 'josh', chapter: 8, eraLabel: '以巴路山盟约原石坛' },
    shechem_oak_well: { lat: 32.2130, lon: 35.2820, zoom: 13.7, pitch: 60, bearing: -18, eraId: 'exodus_conquest', bookId: 'josh', chapter: 24, eraLabel: '示剑盟约圣石遗址' },
  },

  // ── 7. 尼尼微与书珊（亚述与波斯） ──
  nineveh_susa: {
    nineveh_nergal_mashki_gates: { lat: 36.3595, lon: 43.1532, zoom: 13.85, pitch: 63, bearing: -16, eraId: 'kingdom_exile', bookId: 'jonah', chapter: 3, eraLabel: '尼尼微拉玛苏城门遗址' },
    nineveh_sennacherib_palace_lachish: { lat: 36.3585, lon: 43.1522, zoom: 13.9, pitch: 63, bearing: -24, eraId: 'kingdom_exile', bookId: '2kgs', chapter: 19, eraLabel: '西拿基立王宫浮雕厅' },
    nineveh_ashurbanipal_library: { lat: 36.3602, lon: 43.1540, zoom: 13.9, pitch: 62, bearing: 14, eraId: 'kingdom_exile', bookId: 'nah', chapter: 1, eraLabel: '尼尼微皇家泥板文库' },
    lachish_siege_ramp_gate: { lat: 31.5650, lon: 34.8490, zoom: 13.8, pitch: 62, bearing: -18, eraId: 'kingdom_exile', bookId: '2kgs', chapter: 18, eraLabel: '拉吉双门城楼与攻城斜坡' },
    susa_apadana_throne_hall: { lat: 32.1892, lon: 48.2485, zoom: 13.85, pitch: 63, bearing: -16, eraId: 'kingdom_exile', bookId: 'esth', chapter: 1, eraLabel: '书珊波斯王宫阿帕达纳' },
    susa_courtyard_ester_mordecai: { lat: 32.1886, lon: 48.2478, zoom: 13.85, pitch: 62, bearing: -24, eraId: 'kingdom_exile', bookId: 'esth', chapter: 4, eraLabel: '书珊王宫朝门广场' },
    persepolis_apadana_staircase: { lat: 29.9352, lon: 52.8916, zoom: 13.65, pitch: 60, bearing: 16, eraId: 'kingdom_exile', bookId: 'neh', chapter: 1, eraLabel: '波斯波利斯朝贡石阶' },
    behisun_susa_royal_road: { lat: 32.1890, lon: 48.2480, zoom: 13.4, pitch: 58, bearing: -12, eraId: 'kingdom_exile', bookId: 'esth', chapter: 8, eraLabel: '波斯帝国书珊御道' },
  },

  // ── 8. 伯利恒与拿撒勒（降生与隐居岁月） ──
  bethlehem_nazareth: {
    bethlehem_limestone_manger_cave: { lat: 31.7044, lon: 35.2075, zoom: 13.95, pitch: 63, bearing: -18, eraId: 'gospels', bookId: 'luke', chapter: 2, eraLabel: '伯利恒岩洞石槽宅院' },
    bethlehem_shepherds_field: { lat: 31.7010, lon: 35.2280, zoom: 13.55, pitch: 58, bearing: -14, eraId: 'gospels', bookId: 'luke', chapter: 2, eraLabel: '伯利恒东坡牧羊草场' },
    bethlehem_herodium_backdrop: { lat: 31.6658, lon: 35.2416, zoom: 13.55, pitch: 60, bearing: -20, eraId: 'gospels', bookId: 'matt', chapter: 2, eraLabel: '大希律希律堡南望' },
    nazareth_first_century_house: { lat: 32.7021, lon: 35.2978, zoom: 13.95, pitch: 63, bearing: -16, eraId: 'gospels', bookId: 'luke', chapter: 2, eraLabel: '拿撒勒一世纪石洞农宅' },
    nazareth_rock_winepress_cistern: { lat: 32.7015, lon: 35.2984, zoom: 13.85, pitch: 62, bearing: -22, eraId: 'gospels', bookId: 'matt', chapter: 13, eraLabel: '拿撒勒凿石农庄水井' },
    sepphoris_herodian_city: { lat: 32.7530, lon: 35.2800, zoom: 13.55, pitch: 58, bearing: -10, eraId: 'gospels', bookId: 'matt', chapter: 4, eraLabel: '加利利首府塞佛瑞斯' },
    cana_stone_water_jars: { lat: 32.7470, lon: 35.3390, zoom: 13.7, pitch: 60, bearing: -15, eraId: 'gospels', bookId: 'john', chapter: 2, eraLabel: '加利利迦拿洁净石缸' },
    jordan_bethabara_baptism: { lat: 31.8370, lon: 35.5470, zoom: 13.5, pitch: 58, bearing: 10, eraId: 'gospels', bookId: 'john', chapter: 1, eraLabel: '约旦河伯大巴喇渡口' },
  },

  // ── 9. 雅典与以弗所（使徒保罗宣教） ──
  athens_ephesus: {
    athens_areopagus_hill: { lat: 37.9722, lon: 23.7234, zoom: 13.95, pitch: 63, bearing: -24, eraId: 'acts_paul', bookId: 'acts', chapter: 17, eraLabel: '雅典亚略巴古公议岩' },
    athens_parthenon_acropolis: { lat: 37.9715, lon: 23.7267, zoom: 13.85, pitch: 62, bearing: -28, eraId: 'acts_paul', bookId: 'acts', chapter: 17, eraLabel: '雅典卫城帕特农神庙' },
    athens_agora_unknown_god: { lat: 37.9746, lon: 23.7222, zoom: 13.85, pitch: 62, bearing: -20, eraId: 'acts_paul', bookId: 'acts', chapter: 17, eraLabel: '雅典古市集未识之神坛' },
    corinth_bema_judgement_seat: { lat: 37.9056, lon: 22.8789, zoom: 13.85, pitch: 62, bearing: -18, eraId: 'acts_paul', bookId: 'acts', chapter: 18, eraLabel: '哥林多迦流审讯公堂' },
    corinth_erastus_inscription: { lat: 37.9062, lon: 22.8794, zoom: 13.8, pitch: 62, bearing: -14, eraId: 'acts_paul', bookId: 'rom', chapter: 16, eraLabel: '哥林多以拉都司库铭文' },
    ephesus_great_theater: { lat: 37.9411, lon: 27.3414, zoom: 13.9, pitch: 63, bearing: -22, eraId: 'acts_paul', bookId: 'acts', chapter: 19, eraLabel: '以弗所二万四千座大剧场' },
    ephesus_artemision_temple: { lat: 37.9497, lon: 27.3639, zoom: 13.6, pitch: 58, bearing: -16, eraId: 'acts_paul', bookId: 'acts', chapter: 19, eraLabel: '以弗所亚底米神庙遗址' },
    ephesus_curetes_agora_hall: { lat: 37.9396, lon: 27.3422, zoom: 13.8, pitch: 61, bearing: -26, eraId: 'acts_paul', bookId: 'acts', chapter: 19, eraLabel: '以弗所推喇奴学房街区' },
  },

  // ── 10. 罗马与拔摩岛（使徒末后与启示录） ──
  rome_patmos: {
    rome_appian_way_gates: { lat: 41.8840, lon: 12.5020, zoom: 13.75, pitch: 61, bearing: -16, eraId: 'acts_paul', bookId: 'acts', chapter: 28, eraLabel: '罗马亚壁古道进城段' },
    rome_forum_caesar_court: { lat: 41.8925, lon: 12.4853, zoom: 13.85, pitch: 62, bearing: -18, eraId: 'acts_paul', bookId: 'acts', chapter: 28, eraLabel: '罗马帝国广场与皇庭' },
    rome_mamertine_tradition: { lat: 41.8936, lon: 12.4843, zoom: 13.9, pitch: 63, bearing: -14, eraId: 'acts_paul', bookId: '2tim', chapter: 4, eraLabel: '玛麦尔丁地下石牢考' },
    rome_flavian_amphitheater: { lat: 41.8902, lon: 12.4922, zoom: 13.7, pitch: 61, bearing: -22, eraId: 'acts_paul', bookId: 'acts', chapter: 28, eraLabel: '弗拉维斗兽场年代分隔' },
    malta_alexandrian_grain_ship: { lat: 35.9480, lon: 14.3910, zoom: 13.5, pitch: 58, bearing: 14, eraId: 'acts_paul', bookId: 'acts', chapter: 27, eraLabel: '马耳他圣保罗湾古运粮船' },
    patmos_apocalypse_grotto: { lat: 37.3167, lon: 26.5450, zoom: 13.9, pitch: 63, bearing: 22, eraId: 'revelation', bookId: 'rev', chapter: 1, eraLabel: '拔摩岛岩崖洞穴启示处' },
    patmos_skala_aegean_exile: { lat: 37.3220, lon: 26.5470, zoom: 13.6, pitch: 60, bearing: 18, eraId: 'revelation', bookId: 'rev', chapter: 1, eraLabel: '拔摩海港流放采石场' },
    laodicea_smyrna_epistles: { lat: 37.8358, lon: 29.1086, zoom: 13.2, pitch: 56, bearing: -14, eraId: 'revelation', bookId: 'rev', chapter: 2, eraLabel: '亚细亚七教会老底嘉' },
  },
};

export function resolveCityOverviewCamera(
  cityId: string,
  centerLatLon: [number, number],
): Museum3DCameraPreset {
  const hit = CITY_OVERVIEW_CAMERAS[cityId];
  if (hit) return hit;
  return {
    lat: centerLatLon[0],
    lon: centerLatLon[1],
    zoom: 13.6,
    pitch: 58,
    bearing: -16,
    eraId: 'gospels',
    eraLabel: '考古现场',
  };
}

export function resolveCardDetailCamera(
  cityId: string,
  cardId: string,
  fallbackLatLon: [number, number],
  mapFocus?: MuseumArtifactCard['mapFocus'],
): Museum3DCameraPreset {
  const hit = CARD_DETAIL_CAMERAS[cityId]?.[cardId];
  if (hit) return hit;
  if (mapFocus) {
    return {
      lat: fallbackLatLon[0],
      lon: fallbackLatLon[1],
      zoom: 13.2,
      pitch: 56,
      bearing: -14,
      eraId: mapFocus.eraId as BibleEraId,
      bookId: mapFocus.bookId,
      chapter: mapFocus.chapter,
      eraLabel: mapFocus.eraLabel,
    };
  }
  const base = resolveCityOverviewCamera(cityId, fallbackLatLon);
  return {
    ...base,
    lat: fallbackLatLon[0],
    lon: fallbackLatLon[1],
    zoom: Math.max(base.zoom, 13.8),
    pitch: 62,
  };
}

/** 全部展品近景机位（展馆 id、展品 id、机位）；地图点选就近匹配用 */
export function listCardDetailCameras(): Array<{ cityId: string; cardId: string; cam: Museum3DCameraPreset }> {
  const out: Array<{ cityId: string; cardId: string; cam: Museum3DCameraPreset }> = [];
  for (const [cityId, cards] of Object.entries(CARD_DETAIL_CAMERAS)) {
    for (const [cardId, cam] of Object.entries(cards)) out.push({ cityId, cardId, cam });
  }
  return out;
}
