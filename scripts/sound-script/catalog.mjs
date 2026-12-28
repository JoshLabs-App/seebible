// 由 gen-sound-scripts.mjs 拆出：资产路径、标签与 BGM 判定

export const ASSET_PATHS = {
  // ── 卷一：32 首当代圣境纯器乐音床（8 核心 + 24 扩展） ──
  eden: '/audio/bgm/eden.m4a',
  covenant: '/audio/bgm/covenant.m4a',
  sinai: '/audio/bgm/sinai.m4a',
  temple_psalms: '/audio/bgm/temple_psalms.m4a',
  galilee_grace: '/audio/bgm/galilee_grace.m4a',
  exile_lament: '/audio/bgm/exile_lament.m4a',
  passion_vigil: '/audio/bgm/passion_vigil.m4a',
  roman_voyage: '/audio/bgm/roman_voyage.m4a',
  eden_fall: '/audio-bank/bgm/eden_fall.m4a',
  noah_rainbow: '/audio-bank/bgm/noah_rainbow.m4a',
  moriah_altar: '/audio-bank/bgm/moriah_altar.m4a',
  patriarch_elegy: '/audio-bank/bgm/patriarch_elegy.m4a',
  joseph_reunion: '/audio-bank/bgm/joseph_reunion.m4a',
  plagues_judgment: '/audio-bank/bgm/plagues_judgment.m4a',
  red_sea_jubilee: '/audio-bank/bgm/red_sea_jubilee.m4a',
  tabernacle_liturgy: '/audio-bank/bgm/tabernacle_liturgy.m4a',
  moab_testament: '/audio-bank/bgm/moab_testament.m4a',
  conquest_march: '/audio-bank/bgm/conquest_march.m4a',
  ruth_harvest: '/audio-bank/bgm/ruth_harvest.m4a',
  shepherd_shadow: '/audio-bank/bgm/shepherd_shadow.m4a',
  prophet_fire: '/audio-bank/bgm/prophet_fire.m4a',
  siege_lament: '/audio-bank/bgm/siege_lament.m4a',
  susa_return: '/audio-bank/bgm/susa_return.m4a',
  job_whirlwind: '/audio-bank/bgm/job_whirlwind.m4a',
  psalm_shepherd: '/audio-bank/bgm/psalm_shepherd.m4a',
  hallel_cymbals: '/audio-bank/bgm/hallel_cymbals.m4a',
  wisdom_courtyard: '/audio-bank/bgm/wisdom_courtyard.m4a',
  eccl_reflection: '/audio-bank/bgm/eccl_reflection.m4a',
  song_springtime: '/audio-bank/bgm/song_springtime.m4a',
  isaiah_comfort: '/audio-bank/bgm/isaiah_comfort.m4a',
  nativity_wonder: '/audio-bank/bgm/nativity_wonder.m4a',
  upper_room_farewell: '/audio-bank/bgm/upper_room_farewell.m4a',

  // ── 卷二：埃及十灾 10 条独立灾殃母带 ──
  plague_01_blood_nile: '/audio-bank/plagues/plague_01_blood_nile.m4a',
  plague_02_frogs: '/audio-bank/plagues/plague_02_frogs.m4a',
  plague_03_lice_dust: '/audio-bank/plagues/plague_03_lice_dust.m4a',
  plague_04_flies_swarm: '/audio-bank/plagues/plague_04_flies_swarm.m4a',
  plague_05_pestilence: '/audio-bank/plagues/plague_05_pestilence.m4a',
  plague_06_boils_soot: '/audio-bank/plagues/plague_06_boils_soot.m4a',
  plague_07_hail_fire: '/audio-bank/plagues/plague_07_hail_fire.m4a',
  plague_08_locust_wind: '/audio-bank/plagues/plague_08_locust_wind.m4a',
  plague_09_darkness_void: '/audio-bank/plagues/plague_09_darkness_void.m4a',
  plague_10_passover_wail: '/audio-bank/plagues/plague_10_passover_wail.m4a',

  // ── 卷三：20 条地理气候、市集百工与特殊空间循环母带 ──
  deep_ocean: '/audio/amb/deep_ocean.m4a',
  river_brook: '/audio/amb/river_brook.m4a',
  lake_water: '/audio/amb/lake_water.m4a',
  lake_boat: '/audio/amb/lake_boat.m4a',
  forest_birds: '/audio/amb/forest_birds.m4a',
  desert_wind: '/audio/amb/desert_wind.m4a',
  hearth_fire: '/audio/amb/hearth_fire.m4a',
  rain_deluge: '/audio/amb/rain_deluge.m4a',
  storm_thunder: '/audio/amb/storm_thunder.m4a',
  night_crickets: '/audio/amb/night_crickets.m4a',
  ancient_city_gate: '/audio/amb/ancient_city_gate.m4a',
  caravan_footsteps: '/audio/amb/caravan_footsteps.m4a',
  ship_creak_sail: '/audio/amb/ship_creak_sail.m4a',
  sanctuary_courtyard: '/audio/amb/sanctuary_courtyard.m4a',
  bazaar_workshops: '/audio-bank/amb/bazaar_workshops.m4a',
  harbor_dockside: '/audio-bank/amb/harbor_dockside.m4a',
  pasture_flock_loop: '/audio-bank/amb/pasture_flock_loop.m4a',
  cave_tomb_echo: '/audio-bank/amb/cave_tomb_echo.m4a',
  babel_brick_kiln: '/audio-bank/amb/babel_brick_kiln.m4a',
  fiery_furnace_roar: '/audio-bank/amb/fiery_furnace_roar.m4a',
  whale_belly_abyss: '/audio-bank/amb/whale_belly_abyss.m4a',
  crystal_sea_heaven: '/audio-bank/amb/crystal_sea_heaven.m4a',

  // ── 卷四：6 条去词化无外语台词群众情绪母带 ──
  crowd_pilgrim_walk: '/audio-bank/crowd/crowd_pilgrim_walk.m4a',
  crowd_hushed_awe: '/audio-bank/crowd/crowd_hushed_awe.m4a',
  crowd_weeping_lament: '/audio-bank/crowd/crowd_weeping_lament.m4a',
  crowd_joy_hosanna: '/audio-bank/crowd/crowd_joy_hosanna.m4a',
  crowd_uproar_tumult: '/audio-bank/crowd/crowd_uproar_tumult.m4a',
  crowd_ezra_weep_shout: '/audio-bank/crowd/crowd_ezra_weep_shout.m4a',

  // ── 卷五：24 项圣经全物种生物采样 ──
  sheep_ewes: '/audio-bank/creatures/sheep_ewes.m4a',
  lamb_bleat: '/audio-bank/creatures/lamb_bleat.m4a',
  goat_bleat: '/audio-bank/creatures/goat_bleat.m4a',
  cattle_ox_low: '/audio-bank/creatures/cattle_ox_low.m4a',
  camel_groan: '/audio-bank/creatures/camel_groan.m4a',
  donkey_bray: '/audio-bank/creatures/donkey_bray.m4a',
  horse_whinny_trot: '/audio-bank/creatures/horse_whinny_trot.m4a',
  pig_herd_rush: '/audio-bank/creatures/pig_herd_rush.m4a',
  dog_distant_bark: '/audio-bank/creatures/dog_distant_bark.m4a',
  deer_stag_brook: '/audio-bank/creatures/deer_stag_brook.m4a',
  lion_roar_deep: '/audio-bank/creatures/lion_roar_deep.m4a',
  bear_growl_heavy: '/audio-bank/creatures/bear_growl_heavy.m4a',
  wolf_jackal_howl: '/audio-bank/creatures/wolf_jackal_howl.m4a',
  leviathan_deep_surge: '/audio-bank/creatures/leviathan_deep_surge.m4a',
  rooster_crow_dawn: '/audio-bank/creatures/rooster_crow_dawn.m4a',
  dove_coo_flutter: '/audio-bank/creatures/dove_coo_flutter.m4a',
  raven_croak_wadi: '/audio-bank/creatures/raven_croak_wadi.m4a',
  eagle_soar_cry: '/audio-bank/creatures/eagle_soar_cry.m4a',
  sparrow_chirp_eaves: '/audio-bank/creatures/sparrow_chirp_eaves.m4a',
  quail_flock_wings: '/audio-bank/creatures/quail_flock_wings.m4a',
  great_fish_breach: '/audio-bank/creatures/great_fish_breach.m4a',
  fish_shoal_splash: '/audio-bank/creatures/fish_shoal_splash.m4a',
  serpent_hiss_slither: '/audio-bank/creatures/serpent_hiss_slither.m4a',
  flies_bees_buzz: '/audio-bank/creatures/flies_bees_buzz.m4a',

  // ── 卷六A：8 项战争与攻城历史拟音 ──
  battle_march_shield: '/audio-bank/battle/battle_march_shield.m4a',
  chariot_charge_wheels: '/audio-bank/battle/chariot_charge_wheels.m4a',
  chariot_mire_break: '/audio-bank/battle/chariot_mire_break.m4a',
  sling_whirl_stone: '/audio-bank/battle/sling_whirl_stone.m4a',
  archers_volley_wind: '/audio-bank/battle/archers_volley_wind.m4a',
  jericho_wall_collapse: '/audio-bank/battle/jericho_wall_collapse.m4a',
  gideon_jars_torches: '/audio-bank/battle/gideon_jars_torches.m4a',
  siege_ram_boom: '/audio-bank/battle/siege_ram_boom.m4a',

  // ── 卷六B：12 项节期与考古乐器 ──
  kinnor_harp_phrase: '/audio-bank/feasts/kinnor_harp_phrase.m4a',
  nevel_lyre_deep: '/audio-bank/feasts/nevel_lyre_deep.m4a',
  miriam_tof_timbrel: '/audio-bank/feasts/miriam_tof_timbrel.m4a',
  levite_cymbals_ring: '/audio-bank/feasts/levite_cymbals_ring.m4a',
  shofar_tekiah_long: '/audio-bank/feasts/shofar_tekiah_long.m4a',
  shofar_shevarim_wail: '/audio-bank/feasts/shofar_shevarim_wail.m4a',
  shofar_teruah_alarm: '/audio-bank/feasts/shofar_teruah_alarm.m4a',
  silver_trumpets_pair: '/audio-bank/feasts/silver_trumpets_pair.m4a',
  ugab_shepherd_flute: '/audio-bank/feasts/ugab_shepherd_flute.m4a',
  sukkot_lulav_water: '/audio-bank/feasts/sukkot_lulav_water.m4a',
  temple_coins_scatter: '/audio-bank/feasts/temple_coins_scatter.m4a',
  purim_scroll_joy: '/audio-bank/feasts/purim_scroll_joy.m4a',

  // ── 卷六C：22 项旧约与先知逐章神迹 ──
  cherub_flaming_sword: '/audio-bank/miracles/cherub_flaming_sword.m4a',
  fountains_great_deep: '/audio-bank/miracles/fountains_great_deep.m4a',
  smoking_furnace_torch: '/audio-bank/miracles/smoking_furnace_torch.m4a',
  brimstone_fire_rain: '/audio-bank/miracles/brimstone_fire_rain.m4a',
  waterskin_empty_drops: '/audio-bank/miracles/waterskin_empty_drops.m4a',
  anointing_oil_stone: '/audio-bank/miracles/anointing_oil_stone.m4a',
  jabbok_night_wrestle: '/audio-bank/miracles/jabbok_night_wrestle.m4a',
  nile_reeds_basket: '/audio-bank/miracles/nile_reeds_basket.m4a',
  sea_parting_walls: '/audio-bank/miracles/sea_parting_walls.m4a',
  rock_struck_gush: '/audio-bank/miracles/rock_struck_gush.m4a',
  stone_tablets_shatter: '/audio-bank/miracles/stone_tablets_shatter.m4a',
  strange_fire_flash: '/audio-bank/miracles/strange_fire_flash.m4a',
  earth_split_korah: '/audio-bank/miracles/earth_split_korah.m4a',
  gibeon_sun_stillness: '/audio-bank/miracles/gibeon_sun_stillness.m4a',
  mulberry_treetop_march: '/audio-bank/miracles/mulberry_treetop_march.m4a',
  temple_dressed_stone_set: '/audio-bank/miracles/temple_dressed_stone_set.m4a',
  fire_from_heaven: '/audio-bank/miracles/fire_from_heaven.m4a',
  horeb_still_small_voice: '/audio-bank/miracles/horeb_still_small_voice.m4a',
  whirlwind_chariot_fire: '/audio-bank/miracles/whirlwind_chariot_fire.m4a',
  widow_oil_vessels_fill: '/audio-bank/miracles/widow_oil_vessels_fill.m4a',
  isaiah_altar_live_coal: '/audio-bank/miracles/isaiah_altar_live_coal.m4a',
  ezekiel_dry_bones_rattle: '/audio-bank/miracles/ezekiel_dry_bones_rattle.m4a',

  // ── 卷六D：26 项新约、启示录与人物经典动作 ──
  priest_golden_bells: '/audio-bank/foley/priest_golden_bells.m4a',
  roman_caligae_armor: '/audio-bank/foley/roman_caligae_armor.m4a',
  prison_chains_clink: '/audio-bank/foley/prison_chains_clink.m4a',
  scribe_reed_scroll: '/audio-bank/foley/scribe_reed_scroll.m4a',
  shepherd_staff_steps: '/audio-bank/foley/shepherd_staff_steps.m4a',
  well_pitcher_water: '/audio-bank/foley/well_pitcher_water.m4a',
  nazareth_carpenter_wood: '/audio-bank/foley/nazareth_carpenter_wood.m4a',
  potter_wheel_clay: '/audio-bank/foley/potter_wheel_clay.m4a',
  millstone_grinding: '/audio-bank/foley/millstone_grinding.m4a',
  fisherman_cast_net: '/audio-bank/foley/fisherman_cast_net.m4a',
  wheat_reap_thresh: '/audio-bank/foley/wheat_reap_thresh.m4a',
  cana_stone_jars_pour: '/audio-bank/foley/cana_stone_jars_pour.m4a',
  capernaum_roof_tiles: '/audio-bank/foley/capernaum_roof_tiles.m4a',
  walk_on_water_steps: '/audio-bank/foley/walk_on_water_steps.m4a',
  tomb_stone_roll_open: '/audio-bank/foley/tomb_stone_roll_open.m4a',
  alabaster_jar_perfume: '/audio-bank/foley/alabaster_jar_perfume.m4a',
  basin_foot_washing: '/audio-bank/foley/basin_foot_washing.m4a',
  bread_break_cup_pour: '/audio-bank/foley/bread_break_cup_pour.m4a',
  thirty_silver_temple_floor: '/audio-bank/foley/thirty_silver_temple_floor.m4a',
  pilate_handwash_water: '/audio-bank/foley/pilate_handwash_water.m4a',
  via_dolorosa_beam_steps: '/audio-bank/foley/via_dolorosa_beam_steps.m4a',
  golgotha_distant_echo: '/audio-bank/foley/golgotha_distant_echo.m4a',
  temple_veil_torn_quake: '/audio-bank/foley/temple_veil_torn_quake.m4a',
  tiberias_charcoal_fish: '/audio-bank/foley/tiberias_charcoal_fish.m4a',
  pentecost_rushing_wind: '/audio-bank/foley/pentecost_rushing_wind.m4a',
  anchors_millstone_plunge: '/audio-bank/foley/anchors_millstone_plunge.m4a',
};

export const PSALM_CREATION = new Set([8, 19, 65, 104, 147, 148]);
export const PSALM_STORM_MAJESTY = new Set([18, 29, 93, 97, 99]);
export const PSALM_SHEPHERD = new Set([1, 4, 16, 23, 27, 34, 37, 42, 43, 46, 61, 62, 63, 84, 91, 121, 131, 139]);
export const PSALM_PASSION = new Set([22, 69, 88]);
export const PSALM_LAMENT = new Set([6, 13, 31, 32, 38, 39, 44, 51, 74, 79, 80, 102, 130, 137, 142, 143]);
export const PSALM_HALLEL = new Set([
  33, 47, 66, 67, 81, 92, 95, 96, 98, 100, 103, 111, 113, 114, 115, 116, 117, 118, 135, 136, 145, 146, 149, 150,
]);

export const AMB_LABELS_ZH = {
  plague_01_blood_nile: '尼罗血水暗涌',
  plague_02_frogs: '遍地蛙群鼓噪',
  plague_03_lice_dust: '击尘化虱微响',
  plague_04_flies_swarm: '埃及成群蝇灾',
  plague_05_pestilence: '田间畜疫哀鸣',
  plague_06_boils_soot: '扬灰起泡疮灾',
  plague_07_hail_fire: '冰雹火雷交加',
  plague_08_locust_wind: '东风遮天蝗群',
  plague_09_darkness_void: '三日幽暗死寂',
  plague_10_passover_wail: '逾越半夜哀号',
  whale_belly_abyss: '深渊鱼腹共鸣',
  crystal_sea_heaven: '宝座玻璃海圣境',
  fiery_furnace_roar: '烈火窑焰怒吼',
  babel_brick_kiln: '踏泥砖窑劳役',
  cave_tomb_echo: '石洞墓室幽响',
  bazaar_workshops: '古城百工市集',
  harbor_dockside: '海港泊船波涛',
  pasture_flock_loop: '牧野草场铜铃',
  crowd_ezra_weep_shout: '立殿悲喜交鸣',
  crowd_uproar_tumult: '城邑众人喧嚷',
  crowd_joy_hosanna: '夹道欢呼赞美',
  crowd_weeping_lament: '远景哀哭呜咽',
  crowd_hushed_awe: '会众敬畏屏息',
  crowd_pilgrim_walk: '众民同行步履',
  storm_thunder: '雷轰闪电狂风',
  rain_deluge: '甘霖大雨滂沱',
  ship_creak_sail: '古木帆船破浪',
  sanctuary_courtyard: '圣殿院宇回响',
  night_crickets: '星夜虫鸣守望',
  deep_ocean: '深海波涛涌动',
  river_brook: '河溪活水潺潺',
  lake_water: '湖岸细浪轻拍',
  lake_boat: '湖上木船划水',
  hearth_fire: '祭坛营火噼啪',
  ancient_city_gate: '古城石门风声',
  caravan_footsteps: '古道沙砾行旅',
  forest_birds: '园林清晨鸟鸣',
  desert_wind: '旷野山岭微风',
};

export const BGM_LABELS_ZH = {
  eden: '伊甸新光',
  eden_fall: '东门流放',
  noah_rainbow: '虹约洪涛',
  covenant: '列祖圣约',
  moriah_altar: '摩利亚坛',
  patriarch_elegy: '列祖哀歌',
  joseph_reunion: '骨肉重逢',
  plagues_judgment: '十灾审判',
  red_sea_jubilee: '红海凯歌',
  sinai: '西奈雷火',
  tabernacle_liturgy: '圣幕礼赞',
  moab_testament: '旷野遗训',
  conquest_march: '应许旌旗',
  ruth_harvest: '麦田恩慈',
  shepherd_shadow: '十弦幽谷',
  temple_psalms: '圣殿荣光',
  prophet_fire: '先知烈火',
  siege_lament: '锡安哀歌',
  susa_return: '归回立基',
  job_whirlwind: '旋风仰望',
  psalm_shepherd: '青草溪水',
  hallel_cymbals: '哈利路亚',
  wisdom_courtyard: '智慧院宇',
  eccl_reflection: '日光默思',
  song_springtime: '春日香园',
  exile_lament: '守望呼求',
  isaiah_comfort: '安慰新约',
  nativity_wonder: '马槽圣夜',
  galilee_grace: '加利利恩言',
  upper_room_farewell: '楼房临别',
  passion_vigil: '十架守望',
  roman_voyage: '使徒远航',
};

export function resolveBgm(bookKey, ch, beat, text) {
  if (bookKey === 'gen') {
    if (ch <= 2) return 'eden';
    if (ch <= 5 || ch === 11) return ch === 11 && beat.from >= 10 ? 'covenant' : 'eden_fall';
    if (ch <= 10) return 'noah_rainbow';
    if (ch === 22) return 'moriah_altar';
    if (ch === 23 || ch === 37 || (ch === 50 && beat.from <= 14)) return 'patriarch_elegy';
    if (ch >= 39) return 'joseph_reunion';
    return 'covenant';
  }
  if (bookKey === 'exo') {
    if (ch === 1 || ch === 5) return 'plagues_judgment';
    if (ch === 2) return 'covenant';
    if (ch === 3 || ch === 4 || ch === 6) return 'sinai';
    if (ch >= 7 && ch <= 11) return 'plagues_judgment';
    if (ch === 12) return beat.from >= 37 ? 'red_sea_jubilee' : 'plagues_judgment';
    if (ch === 13) return 'moab_testament';
    if (ch === 14 || ch === 15) return ch === 15 && beat.from >= 22 ? 'moab_testament' : 'red_sea_jubilee';
    if (ch >= 16 && ch <= 18) return 'moab_testament';
    if ((ch >= 19 && ch <= 24) || (ch >= 32 && ch <= 34)) return 'sinai';
    return 'tabernacle_liturgy';
  }
  if (bookKey === 'lev') return 'tabernacle_liturgy';
  if (bookKey === 'num') {
    if (ch <= 9) return 'tabernacle_liturgy';
    if (ch === 14 || (ch === 20 && beat.from >= 22)) return 'patriarch_elegy';
    if (ch === 16) return 'sinai';
    if (ch === 21 || ch === 31) return 'conquest_march';
    return 'moab_testament';
  }
  if (bookKey === 'deu') return ch === 32 ? 'sinai' : 'moab_testament';
  if (bookKey === 'josh') {
    if (ch === 6 && beat.from >= 15) return 'red_sea_jubilee';
    if (ch >= 13 && ch <= 21) return 'covenant';
    if (ch >= 23) return 'covenant';
    return 'conquest_march';
  }
  if (bookKey === 'judg') {
    if (ch === 5) return 'red_sea_jubilee';
    if (ch >= 19) return 'siege_lament';
    return 'conquest_march';
  }
  if (bookKey === 'ruth') return 'ruth_harvest';
  if (bookKey === '1sam') {
    if (ch <= 3) return 'ruth_harvest';
    if (ch === 17) return 'conquest_march';
    if (ch === 31) return 'siege_lament';
    return 'shepherd_shadow';
  }
  if (bookKey === '2sam') {
    if (ch === 1 || ch === 18 || ch === 19) return 'siege_lament';
    if (ch >= 6 && ch <= 10) return 'temple_psalms';
    if (ch === 22) return 'hallel_cymbals';
    return 'shepherd_shadow';
  }
  if (bookKey === '1kgs') {
    if (ch <= 11) return 'temple_psalms';
    return 'prophet_fire';
  }
  if (bookKey === '2kgs') {
    if (ch <= 16) return 'prophet_fire';
    return 'siege_lament';
  }
  if (bookKey === '1chr') return 'temple_psalms';
  if (bookKey === '2chr') {
    if (ch === 20) return 'hallel_cymbals';
    if (ch === 36) return beat.from >= 22 ? 'susa_return' : 'siege_lament';
    return 'temple_psalms';
  }
  if (bookKey === 'ezra') return ch >= 9 ? 'exile_lament' : 'susa_return';
  if (bookKey === 'neh') return ch === 12 ? 'hallel_cymbals' : 'susa_return';
  if (bookKey === 'esth') return ch === 4 ? 'exile_lament' : 'susa_return';
  if (bookKey === 'job') return ch === 42 && beat.from >= 7 ? 'covenant' : 'job_whirlwind';
  if (bookKey === 'ps') {
    if (PSALM_PASSION.has(ch)) return 'passion_vigil';
    if (PSALM_HALLEL.has(ch)) return 'hallel_cymbals';
    if (PSALM_CREATION.has(ch)) return 'eden';
    if (PSALM_STORM_MAJESTY.has(ch)) return 'sinai';
    if (PSALM_SHEPHERD.has(ch)) return 'psalm_shepherd';
    if (PSALM_LAMENT.has(ch)) return 'exile_lament';
    if (ch >= 120 && ch <= 134) return 'covenant';
    if ([2, 20, 21, 24, 45, 48, 72, 89, 110, 119, 132].includes(ch)) return 'temple_psalms';
    return ch % 2 === 0 ? 'psalm_shepherd' : 'shepherd_shadow';
  }
  if (bookKey === 'prov') return ch === 8 ? 'eden' : 'wisdom_courtyard';
  if (bookKey === 'eccl') return 'eccl_reflection';
  if (bookKey === 'song') return 'song_springtime';
  if (bookKey === 'isa') {
    if (ch === 6) return 'sinai';
    if (ch === 35) return 'isaiah_comfort';
    if (ch === 53) return 'passion_vigil';
    if (ch >= 65) return 'eden';
    if (ch >= 40) return 'isaiah_comfort';
    return 'exile_lament';
  }
  if (bookKey === 'jer') {
    if (ch >= 30 && ch <= 33) return 'isaiah_comfort';
    if (ch === 39 || ch === 52) return 'siege_lament';
    return 'exile_lament';
  }
  if (bookKey === 'lam') return 'siege_lament';
  if (bookKey === 'ezek') {
    if (ch === 1 || ch === 10) return 'sinai';
    if (ch === 34) return 'psalm_shepherd';
    if (ch === 36 || ch === 37 || ch === 47) return 'isaiah_comfort';
    if (ch === 38 || ch === 39) return 'conquest_march';
    if (ch >= 40) return 'tabernacle_liturgy';
    return 'exile_lament';
  }
  if (bookKey === 'dan') {
    if (ch === 1 || ch === 2 || ch === 4) return 'susa_return';
    if (ch === 3 || ch === 6) return 'prophet_fire';
    if (ch === 5 || ch === 9) return 'exile_lament';
    return 'sinai';
  }
  if (bookKey === 'hos') return ch === 14 ? 'isaiah_comfort' : 'exile_lament';
  if (bookKey === 'joel') {
    if (ch === 1 || (ch === 2 && beat.from <= 17)) return 'plagues_judgment';
    if (ch === 2) return 'isaiah_comfort';
    return 'sinai';
  }
  if (bookKey === 'amos') return ch === 9 && beat.from >= 11 ? 'isaiah_comfort' : 'prophet_fire';
  if (bookKey === 'obad') return 'exile_lament';
  if (bookKey === 'jonah') {
    if (ch === 1) return 'prophet_fire';
    if (ch === 2) return 'job_whirlwind';
    return 'exile_lament';
  }
  if (bookKey === 'mic') return ch === 4 || ch === 5 ? 'nativity_wonder' : 'exile_lament';
  if (bookKey === 'nah') return 'conquest_march';
  if (bookKey === 'hab') return ch === 3 ? 'sinai' : 'exile_lament';
  if (bookKey === 'zeph') return ch === 3 && beat.from >= 9 ? 'isaiah_comfort' : 'plagues_judgment';
  if (bookKey === 'hag') return 'susa_return';
  if (bookKey === 'zech') return ch >= 8 ? 'isaiah_comfort' : 'prophet_fire';
  if (bookKey === 'mal') return ch === 4 ? 'isaiah_comfort' : 'prophet_fire';

  // ── 四福音书 ──
  if (bookKey === 'matt') {
    if (ch <= 2) return ch === 2 && /拉玛|哀哭|杀尽/.test(text) ? 'patriarch_elegy' : 'nativity_wonder';
    if (ch === 21) return 'temple_psalms';
    if (ch === 26) return beat.from <= 30 ? 'upper_room_farewell' : 'passion_vigil';
    if (ch === 27) return 'passion_vigil';
    if (ch === 28) return 'eden';
    return 'galilee_grace';
  }
  if (bookKey === 'mark') {
    if (ch === 11) return 'temple_psalms';
    if (ch === 14) return beat.from <= 26 ? 'upper_room_farewell' : 'passion_vigil';
    if (ch === 15) return 'passion_vigil';
    if (ch === 16) return 'eden';
    return 'galilee_grace';
  }
  if (bookKey === 'luke') {
    if (ch <= 2) return 'nativity_wonder';
    if (ch === 19 && beat.from >= 28) return 'temple_psalms';
    if (ch === 22) return beat.from <= 38 ? 'upper_room_farewell' : 'passion_vigil';
    if (ch === 23) return 'passion_vigil';
    if (ch === 24) return 'eden';
    return 'galilee_grace';
  }
  if (bookKey === 'john') {
    if (ch === 1 && beat.from <= 18) return 'eden';
    if (ch === 7) return 'temple_psalms';
    if (ch === 10) return 'psalm_shepherd';
    if (ch === 11) return 'passion_vigil';
    if (ch === 12) return beat.from <= 11 ? 'upper_room_farewell' : 'temple_psalms';
    if (ch >= 13 && ch <= 17) return 'upper_room_farewell';
    if (ch === 18 || ch === 19) return 'passion_vigil';
    if (ch >= 20) return 'eden';
    return 'galilee_grace';
  }

  // ── 使徒行传与书信 ──
  if (bookKey === 'acts') {
    if (ch === 1) return 'eden';
    if (ch >= 3 && ch <= 5) return 'temple_psalms';
    if (ch === 7) return 'passion_vigil';
    if (ch === 20) return 'upper_room_farewell';
    return 'roman_voyage';
  }
  if (bookKey === 'rom') return ch === 8 ? 'isaiah_comfort' : 'roman_voyage';
  if (bookKey === '1cor') {
    if (ch === 11) return 'upper_room_farewell';
    if (ch === 13) return 'galilee_grace';
    if (ch === 15) return 'eden';
    return 'roman_voyage';
  }
  if (bookKey === '2cor' || bookKey === 'gal') return 'roman_voyage';
  if (['eph', 'phil', 'col', 'phlm', '2tim'].includes(bookKey)) {
    if (bookKey === 'phil' && ch === 2) return 'passion_vigil';
    return 'upper_room_farewell';
  }
  if (bookKey === '1thess' || bookKey === '2thess') return 'isaiah_comfort';
  if (bookKey === '1tim' || bookKey === 'titus' || bookKey === 'jas') return 'wisdom_courtyard';
  if (bookKey === 'heb') {
    if (ch === 11) return 'covenant';
    if (ch === 12) return 'isaiah_comfort';
    return 'tabernacle_liturgy';
  }
  if (bookKey === '1pet' || bookKey === '2pet') return bookKey === '2pet' && ch === 3 ? 'sinai' : 'isaiah_comfort';
  if (bookKey === '1john' || bookKey === '2john' || bookKey === '3john') return 'galilee_grace';
  if (bookKey === 'jude') return 'sinai';

  // ── 启示录 ──
  if (bookKey === 'rev') {
    if (ch === 1 || ch === 8 || ch === 10 || ch === 20) return 'sinai';
    if (ch === 2 || ch === 3) return 'roman_voyage';
    if (ch === 4 || ch === 5) return 'temple_psalms';
    if (ch === 6 || ch === 9 || ch === 12 || ch === 13 || ch === 16) return 'plagues_judgment';
    if (ch === 7) return 'isaiah_comfort';
    if (ch === 11 || ch === 14 || (ch === 19 && beat.from <= 10)) return 'hallel_cymbals';
    if (ch === 15) return 'red_sea_jubilee';
    if (ch === 17) return 'exile_lament';
    if (ch === 18) return 'siege_lament';
    if (ch === 19) return 'conquest_march';
    return 'eden';
  }
  return 'roman_voyage';
}

export function isPureGenealogyOrCensus(bookKey, ch, beat, text) {
  if (bookKey === '1chr' && ch >= 1 && ch <= 9) return true;
  if (bookKey === 'gen' && (ch === 5 || ch === 10 || ch === 36 || (ch === 11 && beat.from >= 10) || (ch === 46 && beat.from >= 8 && beat.to <= 27))) return true;
  if (bookKey === 'exo' && ch === 6 && beat.from >= 14) return true;
  if (bookKey === 'num' && (ch === 1 || ch === 2 || ch === 3 || ch === 4 || ch === 7 || ch === 26 || ch === 33 || ch === 34)) return true;
  if (bookKey === 'ezra' && ch === 2) return true;
  if (bookKey === 'neh' && (ch === 3 || ch === 7 || ch === 10 || ch === 11)) return true;
  if (bookKey === 'matt' && ch === 1 && beat.to <= 17) return true;
  if (bookKey === 'luke' && ch === 3 && beat.from >= 23) return true;
  if (/家谱|名单|数点人数|所得之地界|宗族总账/.test(text) && Boolean(beat.quiet)) return true;
  return false;
}

export function pickTopTwoAmbients(candidates) {
  const entries = Object.entries(candidates)
    .filter(([, v]) => typeof v === 'number' && v > 0.01)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2);
  const out = {};
  for (const [k, v] of entries) {
    out[k] = Number(v.toFixed(2));
  }
  return out;
}
