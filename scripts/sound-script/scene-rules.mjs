// 由 gen-sound-scripts.mjs 拆出：compileBeatSound 中按书卷/章节的专属声景规则
import { PSALM_LAMENT, PSALM_SHEPHERD } from './catalog.mjs';

export function applySceneRules(bookKey, ch, beat, text, sceneKinds, ambRaw, creatures, state) {
  let { cue, silence, bgmGain } = state;
  // ── 特殊最高优先级 2：出埃及记 7–12 章「埃及十灾」一灾一专效！ ──
  if (bookKey === 'exo' && ch >= 7 && ch <= 12) {
    if (ch === 7 && beat.from === 1) {
      ambRaw.ancient_city_gate = 0.14;
      cue = 'serpent_hiss_slither';
    } else if (ch === 7 && beat.from >= 14) {
      ambRaw.plague_01_blood_nile = 0.26;
      ambRaw.river_brook = 0.12;
      cue = 'fish_shoal_splash';
    } else if (ch === 8 && beat.from === 1) {
      ambRaw.plague_02_frogs = 0.26;
    } else if (ch === 8 && beat.from >= 16 && beat.to <= 19) {
      ambRaw.plague_03_lice_dust = 0.25;
    } else if (ch === 8 && beat.from >= 20) {
      ambRaw.plague_04_flies_swarm = 0.25;
      creatures.add('flies_bees_buzz');
    } else if (ch === 9 && beat.from === 1) {
      ambRaw.plague_05_pestilence = 0.25;
      creatures.add('cattle_ox_low');
      creatures.add('sheep_ewes');
    } else if (ch === 9 && beat.from >= 8 && beat.to <= 12) {
      ambRaw.plague_06_boils_soot = 0.25;
    } else if (ch === 9 && beat.from >= 13) {
      ambRaw.plague_07_hail_fire = 0.27;
      ambRaw.storm_thunder = 0.16;
    } else if (ch === 10 && beat.from === 1) {
      ambRaw.plague_08_locust_wind = 0.27;
    } else if (ch === 10 && beat.from >= 21) {
      bgmGain = 0.11;
      ambRaw.plague_09_darkness_void = 0.27;
    } else if (ch === 11) {
      ambRaw.night_crickets = 0.17;
      ambRaw.crowd_hushed_awe = 0.15;
    } else if (ch === 12 && beat.from === 1) {
      ambRaw.hearth_fire = 0.21;
      ambRaw.night_crickets = 0.15;
      creatures.add('lamb_bleat');
    } else if (ch === 12 && beat.from >= 29 && beat.to <= 36) {
      ambRaw.plague_10_passover_wail = 0.27;
      ambRaw.crowd_weeping_lament = 0.16;
    } else if (ch === 12 && beat.from >= 37 && beat.to <= 42) {
      ambRaw.crowd_pilgrim_walk = 0.23;
      ambRaw.caravan_footsteps = 0.16;
      creatures.add('sheep_ewes');
      creatures.add('cattle_ox_low');
    } else {
      ambRaw.hearth_fire = 0.14;
    }
  }

  // ── 特殊最高优先级 3：全书经典神迹与名场面精确章节锚定 ──
  if (bookKey === 'gen') {
    if (ch === 3 && beat.from <= 13) cue = 'serpent_hiss_slither';
    if (ch === 3 && beat.from >= 20) cue = 'cherub_flaming_sword';
    if (ch === 4 && /犹八|弹琴吹箫/.test(text)) cue = 'ugab_shepherd_flute';
    if (ch === 7 && beat.from >= 11 && beat.to <= 24) cue = 'fountains_great_deep';
    if (ch === 8 && /乌鸦|鸽子/.test(text)) {
      cue = 'dove_coo_flutter';
      creatures.add('raven_croak_wadi');
      creatures.add('dove_coo_flutter');
    }
    if (ch === 11 && beat.from <= 9) ambRaw.babel_brick_kiln = 0.24;
    if (ch === 15) {
      ambRaw.night_crickets = 0.20;
      if (/火炉|火把|肉块/.test(text)) cue = 'smoking_furnace_torch';
    }
    if (ch === 19 && /硫磺|火|倾覆/.test(text)) {
      ambRaw.fiery_furnace_roar = 0.24;
      cue = 'brimstone_fire_rain';
    }
    if (ch === 21 && /皮袋|水用尽|夏甲/.test(text)) {
      ambRaw.desert_wind = 0.22;
      cue = 'waterskin_empty_drops';
    }
    if (ch === 23 || (ch === 50 && /葬|麦比拉洞/.test(text))) {
      ambRaw.cave_tomb_echo = 0.22;
      ambRaw.crowd_weeping_lament = 0.16;
    }
    if (ch === 28 && /枕石|浇油|天梯/.test(text)) cue = 'anointing_oil_stone';
    if (ch === 32 && /摔跤|雅博/.test(text)) {
      ambRaw.river_brook = 0.22;
      ambRaw.night_crickets = 0.16;
      cue = 'jabbok_night_wrestle';
    }
    if (ch === 40) {
      ambRaw.cave_tomb_echo = 0.21;
      cue = 'prison_chains_clink';
    }
  }

  if (bookKey === 'exo') {
    if (ch === 1 || ch === 5) ambRaw.babel_brick_kiln = 0.24;
    if (ch === 2 && beat.from <= 10) {
      ambRaw.river_brook = 0.22;
      cue = 'nile_reeds_basket';
    }
    if (ch === 4 && beat.from === 1) cue = 'serpent_hiss_slither';
    if (ch === 14) {
      ambRaw.deep_ocean = 0.22;
      if (beat.from === 1) cue = 'chariot_charge_wheels';
      else if (beat.from >= 15 && beat.to <= 25) {
        cue = 'sea_parting_walls';
        creatures.add('horse_whinny_trot');
      } else cue = 'chariot_mire_break';
    }
    if (ch === 15 && beat.from <= 21) {
      ambRaw.crowd_joy_hosanna = 0.22;
      ambRaw.deep_ocean = 0.15;
      cue = 'miriam_tof_timbrel';
    }
    if (ch === 16 && beat.from >= 13) {
      cue = 'quail_flock_wings';
      creatures.add('quail_flock_wings');
    }
    if (ch === 17 && beat.from <= 7) {
      ambRaw.river_brook = 0.20;
      cue = 'rock_struck_gush';
    }
    if (ch === 19 || (ch === 20 && beat.from >= 18)) {
      ambRaw.storm_thunder = 0.24;
      ambRaw.hearth_fire = 0.18;
      cue = 'shofar_tekiah_long';
    }
    if (ch === 28 || (ch === 39 && beat.from <= 31)) {
      ambRaw.sanctuary_courtyard = 0.18;
      cue = 'priest_golden_bells';
    }
    if (ch === 32) {
      if (beat.from === 1) {
        ambRaw.crowd_uproar_tumult = 0.20;
        creatures.add('cattle_ox_low');
      } else if (beat.from >= 15 && beat.to <= 29) {
        cue = 'stone_tablets_shatter';
      }
    }
  }

  if (bookKey === 'lev') {
    ambRaw.sanctuary_courtyard = 0.20;
    if (ch === 10 && beat.from <= 7) cue = 'strange_fire_flash';
    if (ch === 16) {
      cue = 'priest_golden_bells';
      creatures.add('goat_bleat');
    }
    if (ch === 23) cue = /住棚|棕树/.test(text) ? 'sukkot_lulav_water' : 'shofar_tekiah_long';
    if (ch === 25) cue = 'shofar_tekiah_long';
  }

  if (bookKey === 'num') {
    if (ch === 10 && beat.from <= 10) cue = 'silver_trumpets_pair';
    if (ch === 11 && /鹌鹑/.test(text)) {
      cue = 'quail_flock_wings';
      creatures.add('quail_flock_wings');
    }
    if (ch === 14 && beat.from <= 10) ambRaw.crowd_weeping_lament = 0.22;
    if (ch === 16 && (beat.from === 1 || /地裂|地开口|吞灭/.test(text))) cue = 'earth_split_korah';
    if (ch === 20 && /击打磐石|水涌出/.test(text)) cue = 'rock_struck_gush';
    if (ch === 21 && /火蛇|铜蛇/.test(text)) cue = 'serpent_hiss_slither';
    if (ch === 22 && /驴/.test(text)) {
      cue = 'donkey_bray';
      creatures.add('donkey_bray');
    }
  }

  if (bookKey === 'josh') {
    if (ch === 3 || ch === 4) {
      ambRaw.river_brook = 0.23;
      ambRaw.crowd_pilgrim_walk = 0.16;
      if (ch === 3) cue = 'sea_parting_walls';
    }
    if (ch === 6) {
      if (beat.from >= 15 || /倒塌|塌陷/.test(text)) {
        cue = 'jericho_wall_collapse';
        ambRaw.crowd_joy_hosanna = 0.20;
      } else {
        cue = 'shofar_teruah_alarm';
        ambRaw.crowd_pilgrim_walk = 0.18;
      }
    }
    if (ch === 10 && /日头停留|冰雹/.test(text)) {
      ambRaw.plague_07_hail_fire = 0.22;
      cue = 'gibeon_sun_stillness';
    }
  }

  if (bookKey === 'judg') {
    if (ch === 4 || (ch === 5 && /基顺|马蹄/.test(text))) {
      cue = 'chariot_mire_break';
      creatures.add('horse_whinny_trot');
    }
    if (ch === 7 && /瓶|火把|吹角/.test(text)) {
      cue = 'gideon_jars_torches';
      ambRaw.night_crickets = 0.16;
    }
    if (ch === 14) {
      if (/蜜蜂|蜂蜜/.test(text)) creatures.add('flies_bees_buzz');
      if (/少壮狮子|撕裂/.test(text)) cue = 'lion_roar_deep';
    }
    if (ch === 16 && /柱子|倾倒|大衮/.test(text)) cue = 'siege_ram_boom';
  }

  if (bookKey === 'ruth' && (ch === 2 || ch === 3)) {
    cue = 'wheat_reap_thresh';
  }

  if (bookKey === '1sam') {
    if (ch === 6) creatures.add('cattle_ox_low');
    if (ch === 16 && /弹琴|拿琴/.test(text)) cue = 'kinnor_harp_phrase';
    if (ch === 17) {
      ambRaw.crowd_hushed_awe = 0.16;
      cue = /机弦|甩去|石子|额/.test(text) || beat.from >= 38 ? 'sling_whirl_stone' : 'battle_march_shield';
    }
    if (ch === 22 || ch === 24) ambRaw.cave_tomb_echo = 0.22;
    if (ch === 31) cue = 'archers_volley_wind';
  }

  if (bookKey === '2sam') {
    if (ch === 5 && /桑树梢|脚步/.test(text)) cue = 'mulberry_treetop_march';
    if (ch === 6) {
      ambRaw.crowd_joy_hosanna = 0.21;
      cue = 'shofar_tekiah_long';
    }
  }

  if (bookKey === '1kgs') {
    if (ch === 1 && /基训|吹角/.test(text)) {
      ambRaw.crowd_joy_hosanna = 0.21;
      cue = 'shofar_tekiah_long';
    }
    if (ch === 6) {
      // 王上 6:7 硬门禁：建殿时锤子、斧子和别样铁器的响声都没有听见！
      ambRaw.sanctuary_courtyard = 0.20;
      cue = 'temple_dressed_stone_set';
    }
    if (ch === 8) {
      ambRaw.sanctuary_courtyard = 0.24;
      cue = 'silver_trumpets_pair';
    }
    if (ch === 9 && /以旬迦别|船只/.test(text)) ambRaw.harbor_dockside = 0.20;
    if (ch === 17 && beat.from <= 7) {
      ambRaw.river_brook = 0.22;
      cue = 'raven_croak_wadi';
      creatures.add('raven_croak_wadi');
    }
    if (ch === 18) {
      if (beat.from >= 41 || /大雨|云/.test(text)) {
        ambRaw.rain_deluge = 0.26;
        ambRaw.storm_thunder = 0.16;
        cue = 'chariot_charge_wheels';
      } else if (/降下火|天火|坛/.test(text)) {
        ambRaw.hearth_fire = 0.23;
        cue = 'fire_from_heaven';
      }
    }
    if (ch === 19 && (/微小安静|烈风|地震/.test(text) || beat.from >= 9)) {
      ambRaw.cave_tomb_echo = 0.16;
      cue = 'horeb_still_small_voice';
    }
    if (ch === 22 && beat.from >= 29) cue = 'archers_volley_wind';
  }

  if (bookKey === '2kgs') {
    if (ch === 2) {
      if (/火车火马|旋风/.test(text)) cue = 'whirlwind_chariot_fire';
      else if (/母熊/.test(text)) cue = 'bear_growl_heavy';
    }
    if (ch === 3 && /弹琴/.test(text)) cue = 'kinnor_harp_phrase';
    if (ch === 4 && /器皿|倒油|油止住/.test(text)) cue = 'widow_oil_vessels_fill';
    if (ch === 9 && /赶车|耶户/.test(text)) cue = 'chariot_charge_wheels';
    if (ch === 22) cue = 'scribe_reed_scroll';
    if (ch === 25 && beat.from <= 21) {
      ambRaw.fiery_furnace_roar = 0.22;
      ambRaw.crowd_weeping_lament = 0.18;
      cue = 'siege_ram_boom';
    }
  }

  if (bookKey === '1chr' && (ch === 15 || ch === 16 || ch === 25)) {
    ambRaw.sanctuary_courtyard = 0.22;
    cue = ch === 25 ? 'kinnor_harp_phrase' : 'levite_cymbals_ring';
  }

  if (bookKey === '2chr') {
    if (ch === 5 || ch === 7) {
      ambRaw.sanctuary_courtyard = 0.24;
      cue = ch === 7 ? 'fire_from_heaven' : 'silver_trumpets_pair';
    }
    if (ch === 20) {
      ambRaw.crowd_joy_hosanna = 0.20;
      cue = 'levite_cymbals_ring';
    }
  }

  if (bookKey === 'ezra' && ch === 3) {
    ambRaw.crowd_ezra_weep_shout = 0.26;
    ambRaw.sanctuary_courtyard = 0.16;
    cue = 'silver_trumpets_pair';
  }

  if (bookKey === 'neh') {
    if (ch === 4) {
      ambRaw.bazaar_workshops = 0.20;
      cue = 'shofar_teruah_alarm';
    }
    if (ch === 8) {
      ambRaw.crowd_hushed_awe = 0.21;
      cue = /住棚|树枝/.test(text) ? 'sukkot_lulav_water' : 'scribe_reed_scroll';
    }
    if (ch === 12) {
      ambRaw.crowd_joy_hosanna = 0.22;
      cue = 'levite_cymbals_ring';
    }
  }

  if (bookKey === 'esth' && (ch === 8 || ch === 9)) {
    ambRaw.crowd_joy_hosanna = 0.21;
    cue = 'purim_scroll_joy';
  }

  if (bookKey === 'job') {
    if (ch >= 38 && ch <= 41) {
      ambRaw.storm_thunder = 0.22;
      if (ch === 38) creatures.add('lion_roar_deep');
      if (ch === 39) {
        creatures.add('horse_whinny_trot');
        creatures.add('eagle_soar_cry');
      }
      if (ch === 41) {
        ambRaw.deep_ocean = 0.22;
        cue = 'leviathan_deep_surge';
      }
    }
  }

  if (bookKey === 'ps') {
    if (ch === 23) {
      ambRaw.pasture_flock_loop = 0.20;
      ambRaw.river_brook = 0.18;
      creatures.add('sheep_ewes');
    } else if (ch === 42) {
      ambRaw.river_brook = 0.22;
      creatures.add('deer_stag_brook');
    } else if (ch === 84) {
      ambRaw.sanctuary_courtyard = 0.20;
      creatures.add('sparrow_chirp_eaves');
    } else if (ch === 137) {
      ambRaw.river_brook = 0.20;
      cue = 'kinnor_harp_phrase';
    } else if (ch === 150) {
      ambRaw.sanctuary_courtyard = 0.22;
      cue = 'levite_cymbals_ring';
    } else if (ch === 47 || ch === 81 || ch === 98) {
      cue = 'shofar_tekiah_long';
    } else if (ch === 104) {
      ambRaw.river_brook = 0.20;
      ambRaw.forest_birds = 0.18;
      creatures.add('lion_roar_deep');
    } else if (ch >= 120 && ch <= 134 && !PSALM_SHEPHERD.has(ch) && !PSALM_LAMENT.has(ch)) {
      ambRaw.crowd_pilgrim_walk = 0.18;
    }
  }

  if (bookKey === 'prov' && ch === 31) {
    ambRaw.bazaar_workshops = 0.18;
    cue = 'millstone_grinding';
  }
  if (bookKey === 'eccl' && ch === 12) cue = 'millstone_grinding';
  if (bookKey === 'song' && ch === 2) {
    ambRaw.forest_birds = 0.22;
    creatures.add('dove_coo_flutter');
  }

  if (bookKey === 'isa') {
    if (ch === 6) {
      ambRaw.crystal_sea_heaven = 0.24;
      ambRaw.sanctuary_courtyard = 0.16;
      cue = 'isaiah_altar_live_coal';
    }
    if (ch === 40) creatures.add('eagle_soar_cry');
    if (ch === 53) creatures.add('lamb_bleat');
  }

  if (bookKey === 'jer') {
    if (ch === 18) cue = 'potter_wheel_clay';
    if (ch === 19) cue = 'gideon_jars_torches';
    if (ch === 36) cue = 'scribe_reed_scroll';
    if (ch === 38) ambRaw.cave_tomb_echo = 0.22;
  }

  if (bookKey === 'lam') ambRaw.crowd_weeping_lament = 0.21;

  if (bookKey === 'ezek') {
    if (ch === 1 || ch === 10) {
      ambRaw.storm_thunder = 0.22;
      ambRaw.crystal_sea_heaven = 0.18;
      cue = 'whirlwind_chariot_fire';
    }
    if (ch === 27) {
      ambRaw.harbor_dockside = 0.22;
      ambRaw.ship_creak_sail = 0.16;
    }
    if (ch === 34) {
      ambRaw.pasture_flock_loop = 0.20;
      creatures.add('sheep_ewes');
    }
    if (ch === 37 && beat.from <= 14) {
      ambRaw.desert_wind = 0.20;
      cue = 'ezekiel_dry_bones_rattle';
    }
    if (ch === 47) {
      ambRaw.river_brook = 0.24;
      creatures.add('fish_shoal_splash');
    }
  }

  if (bookKey === 'dan') {
    if (ch === 3) ambRaw.fiery_furnace_roar = 0.26;
    if (ch === 5) cue = 'scribe_reed_scroll';
    if (ch === 6) {
      ambRaw.cave_tomb_echo = 0.22;
      cue = 'lion_roar_deep';
      creatures.add('lion_roar_deep');
    }
    if (ch === 7) {
      ambRaw.deep_ocean = 0.22;
      ambRaw.crystal_sea_heaven = 0.18;
    }
  }

  if (bookKey === 'joel' && (ch === 1 || (ch === 2 && beat.from <= 17))) {
    ambRaw.plague_08_locust_wind = 0.25;
    if (ch === 2) {
      cue = beat.from >= 12 ? 'shofar_shevarim_wail' : 'shofar_teruah_alarm';
      if (beat.from >= 12) ambRaw.crowd_weeping_lament = 0.17;
    }
  }

  if (bookKey === 'jonah') {
    if (ch === 1) {
      ambRaw.storm_thunder = 0.24;
      ambRaw.ship_creak_sail = 0.20;
      if (beat.to >= 17 || /大鱼/.test(text)) cue = 'great_fish_breach';
    }
    if (ch === 2) {
      ambRaw.whale_belly_abyss = 0.26;
      ambRaw.deep_ocean = 0.18;
      cue = 'great_fish_breach';
    }
    if (ch === 3) {
      ambRaw.crowd_weeping_lament = 0.20;
      creatures.add('cattle_ox_low');
    }
  }

  if (bookKey === 'nah') {
    cue = 'chariot_charge_wheels';
    creatures.add('horse_whinny_trot');
  }
  if (bookKey === 'hag') {
    ambRaw.sanctuary_courtyard = 0.20;
    cue = 'temple_dressed_stone_set';
  }
  if (bookKey === 'zech') {
    if (ch === 1 || ch === 6) creatures.add('horse_whinny_trot');
    if (ch === 9 && /驴/.test(text)) {
      ambRaw.crowd_joy_hosanna = 0.20;
      creatures.add('donkey_bray');
    }
    if (ch === 14) {
      ambRaw.river_brook = 0.20;
      cue = 'sukkot_lulav_water';
    }
  }

  // ── 四福音书与使徒行传高精度名场面 ──
  if (['matt', 'mark', 'luke', 'john'].includes(bookKey)) {
    if (bookKey === 'luke' && ch === 2 && beat.from >= 8 && beat.to <= 20) {
      ambRaw.pasture_flock_loop = 0.18;
      ambRaw.crystal_sea_heaven = 0.20;
      creatures.add('lamb_bleat');
    }
    if (/受洗|仿佛鸽子|约旦河里受洗/.test(text)) {
      ambRaw.river_brook = 0.23;
      cue = 'dove_coo_flutter';
    }
    if (bookKey === 'luke' && ch === 4 && /书卷|会堂念书/.test(text)) cue = 'scribe_reed_scroll';
    if (bookKey === 'john' && ch === 2 && beat.from <= 12) cue = 'cana_stone_jars_pour';
    if (/推倒兑换银钱|洁净圣殿|牛羊鸽子赶出/.test(text)) {
      ambRaw.sanctuary_courtyard = 0.22;
      cue = 'temple_coins_scatter';
    }
    if (bookKey === 'john' && ch === 4 && beat.from <= 30) cue = 'well_pitcher_water';
    if (bookKey === 'luke' && ch === 5 && beat.from <= 11) {
      ambRaw.ship_creak_sail = 0.18;
      cue = 'fisherman_cast_net';
      creatures.add('fish_shoal_splash');
    }
    if (/拆通房顶|拆了房顶|缒下来/.test(text)) cue = 'capernaum_roof_tiles';
    if (/猪群|闯下山崖/.test(text)) {
      ambRaw.cave_tomb_echo = 0.18;
      cue = 'pig_herd_rush';
    }
    if (/海面上走|履海/.test(text)) {
      ambRaw.storm_thunder = 0.22;
      cue = 'walk_on_water_steps';
    }
    if (bookKey === 'john' && ch === 7 && beat.from >= 37) {
      ambRaw.sanctuary_courtyard = 0.22;
      cue = 'sukkot_lulav_water';
    }
    if (bookKey === 'john' && ch === 10) {
      ambRaw.pasture_flock_loop = 0.22;
      creatures.add('sheep_ewes');
    }
    if (bookKey === 'john' && ch === 11 && (/石头挪开|拉撒路出来|墓/.test(text) || beat.from >= 38)) {
      ambRaw.cave_tomb_echo = 0.22;
      ambRaw.crowd_weeping_lament = 0.16;
      cue = 'tomb_stone_roll_open';
    }
    if (/和散那|骑驴进|棕树枝/.test(text)) {
      ambRaw.crowd_joy_hosanna = 0.24;
      creatures.add('donkey_bray');
    }
    if (/玉瓶|真哪哒香膏|打破玉瓶/.test(text)) cue = 'alabaster_jar_perfume';
    if (bookKey === 'john' && ch === 13 && beat.from <= 20) cue = 'basin_foot_washing';
    if (/擘开|设立圣餐|立约的血|拿饼祝谢/.test(text)) cue = 'bread_break_cup_pour';
    if (/鸡就叫了|鸡叫以先|三次不认/.test(text)) {
      ambRaw.night_crickets = 0.20;
      cue = 'rooster_crow_dawn';
    }
    if (bookKey === 'matt' && ch === 27 && beat.from <= 10 && /三十块钱|银钱丢在殿/.test(text)) {
      cue = 'thirty_silver_temple_floor';
    }
    if (/拿水在众人面前洗手|彼拉多.*洗手/.test(text)) {
      ambRaw.crowd_uproar_tumult = 0.20;
      cue = 'pilate_handwash_water';
    }
    if (/背着自己的十字架|西门背十字架|背十架同行/.test(text)) {
      ambRaw.crowd_weeping_lament = 0.18;
      cue = 'via_dolorosa_beam_steps';
    }
    if (/各各他钉十架|同钉|髑髅地钉十字架/.test(text)) {
      ambRaw.plague_09_darkness_void = 0.20;
      cue = 'golgotha_distant_echo';
    }
    if (/殿幔裂|幔子裂|地大震动.*百夫长/.test(text)) {
      ambRaw.plague_09_darkness_void = 0.18;
      cue = 'temple_veil_torn_quake';
    }
    if (/滚开石头|石头已经从墓门滚开|空墓/.test(text)) {
      ambRaw.forest_birds = 0.22;
      cue = 'tomb_stone_roll_open';
    }
    if (bookKey === 'john' && ch === 21) {
      ambRaw.river_brook = 0.20;
      cue = /炭火|鱼放在上面|早饭/.test(text) ? 'tiberias_charcoal_fish' : 'fisherman_cast_net';
    }
  }

  if (bookKey === 'acts') {
    if (ch === 2 && beat.from <= 13) {
      ambRaw.hearth_fire = 0.20;
      ambRaw.crowd_pilgrim_walk = 0.16;
      cue = 'pentecost_rushing_wind';
    }
    if ((ch === 12 && /铁链|天使拍彼得/.test(text)) || (ch === 16 && /半夜.*地大震动|锁链都松开/.test(text))) {
      ambRaw.cave_tomb_echo = 0.22;
      cue = 'prison_chains_clink';
    }
    if (ch === 18 && /制造帐棚/.test(text)) ambRaw.bazaar_workshops = 0.20;
    if (ch === 19 && /银龛|戏园|乱嚷/.test(text)) {
      ambRaw.crowd_uproar_tumult = 0.24;
      ambRaw.bazaar_workshops = 0.16;
    }
    if (ch === 21 || ch === 22 || ch === 23) {
      if (/千夫长|兵丁|营楼/.test(text)) cue = 'roman_caligae_armor';
      if (/喧嚷|下手拿他/.test(text)) ambRaw.crowd_uproar_tumult = 0.22;
    }
    if (ch === 27) {
      ambRaw.storm_thunder = 0.25;
      ambRaw.ship_creak_sail = 0.22;
      if (/抛下四个锚|搁浅|船尾/.test(text) || beat.from >= 27) cue = 'anchors_millstone_plunge';
    }
    if (ch === 28 && beat.from <= 10) {
      ambRaw.hearth_fire = 0.20;
      cue = 'serpent_hiss_slither';
    }
  }

  if (['rom', '1cor', '2cor', 'gal', 'eph', 'phil', 'col', '1thess', '2thess', '1tim', '2tim', 'titus', 'phlm', 'heb', 'jas', '1pet', '2pet', '1john', '2john', '3john', 'jude'].includes(bookKey)) {
    if (bookKey === '1cor' && ch === 11 && beat.from >= 17) cue = 'bread_break_cup_pour';
    else if ((bookKey === '1cor' && ch === 15 && beat.from >= 50) || (bookKey === '1thess' && ch === 4 && beat.from >= 13)) {
      cue = 'silver_trumpets_pair';
    } else if (bookKey === 'heb' && ch === 9) {
      ambRaw.sanctuary_courtyard = 0.20;
      cue = 'priest_golden_bells';
    } else if (bookKey === 'heb' && ch === 12 && beat.from >= 18) {
      ambRaw.crystal_sea_heaven = 0.22;
    } else if (['eph', 'phil', 'col', 'phlm', '2tim'].includes(bookKey)) {
      ambRaw.cave_tomb_echo = 0.12;
      if (beat.from === 1) cue = 'scribe_reed_scroll';
    } else if (beat.from === 1) {
      cue = 'scribe_reed_scroll';
    }
  }

  if (bookKey === 'rev') {
    if (ch === 1) {
      ambRaw.deep_ocean = 0.26;
      cue = 'silver_trumpets_pair';
    } else if (ch === 2 || ch === 3) {
      ambRaw.deep_ocean = 0.14;
      if (beat.from === 1) cue = 'scribe_reed_scroll';
    } else if (ch === 4 || ch === 5) {
      ambRaw.crystal_sea_heaven = 0.25;
      cue = 'kinnor_harp_phrase';
      if (ch === 5) {
        creatures.add('lion_roar_deep');
        creatures.add('lamb_bleat');
      }
    } else if (ch === 6) {
      ambRaw.storm_thunder = 0.22;
      cue = 'archers_volley_wind';
      creatures.add('horse_whinny_trot');
    } else if (ch === 7) {
      ambRaw.crystal_sea_heaven = 0.22;
      ambRaw.crowd_joy_hosanna = 0.18;
    } else if (ch === 8 && beat.from === 1) {
      // 启示录 8:1 硬规则：揭开第七印的时候，天上寂静约有二刻！
      silence = true;
    } else if (ch === 8) {
      ambRaw.storm_thunder = 0.22;
      cue = 'silver_trumpets_pair';
      creatures.add('eagle_soar_cry');
    } else if (ch === 9) {
      ambRaw.plague_08_locust_wind = 0.25;
      cue = 'chariot_charge_wheels';
    } else if (ch === 10) {
      ambRaw.storm_thunder = 0.23;
      ambRaw.deep_ocean = 0.18;
      cue = 'lion_roar_deep';
    } else if (ch === 11) {
      ambRaw.crystal_sea_heaven = 0.22;
      cue = 'silver_trumpets_pair';
    } else if (ch === 12 || ch === 13) {
      ambRaw.deep_ocean = 0.24;
      cue = 'leviathan_deep_surge';
    } else if (ch === 14) {
      ambRaw.crystal_sea_heaven = 0.22;
      cue = beat.from >= 14 ? 'wheat_reap_thresh' : 'kinnor_harp_phrase';
    } else if (ch === 15) {
      ambRaw.crystal_sea_heaven = 0.24;
      ambRaw.hearth_fire = 0.15;
      cue = 'kinnor_harp_phrase';
    } else if (ch === 16) {
      ambRaw.plague_01_blood_nile = 0.22;
      ambRaw.plague_07_hail_fire = 0.22;
    } else if (ch === 18) {
      ambRaw.crowd_weeping_lament = 0.22;
      ambRaw.harbor_dockside = 0.15;
      cue = 'anchors_millstone_plunge';
    } else if (ch === 19) {
      if (beat.from <= 10) {
        ambRaw.crystal_sea_heaven = 0.24;
        ambRaw.crowd_joy_hosanna = 0.20;
      } else {
        ambRaw.fiery_furnace_roar = 0.20;
        cue = 'chariot_charge_wheels';
        creatures.add('horse_whinny_trot');
      }
    } else if (ch === 20) {
      ambRaw.fiery_furnace_roar = 0.20;
      cue = 'prison_chains_clink';
    } else if (ch >= 21) {
      ambRaw.crystal_sea_heaven = 0.22;
      ambRaw.river_brook = 0.20;
      creatures.add('dove_coo_flutter');
    }
  }

  return { cue, silence, bgmGain };
}
