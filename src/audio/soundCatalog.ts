/**
 * 圣经世界 · 全本 66 卷 1,189 章 · 160 项声音资产总目录与多端流式寻址器
 *
 * 资产物理分层：
 * - 核心随包层（20 项，/audio/{bgm,amb}/*.m4a）：首屏秒开与离线兜底；
 * - 全书扩展流式库（140 项，/audio-bank/{bgm,plagues,amb,crowd,creatures,battle,feasts,miracles,foley}/*.m4a）：
 *   不打入 PackStore 热更压缩包；Web 端由 SW 按需缓存，iOS/Android 原生壳自动透明映射至正式域 CDN 流式播放。
 */
import { getRemoteCdnOrigin, resolveAssetUrl } from '../utils/assetUrl';

export const BGM_ASSET_URLS = {
  // 核心 8 首
  eden: '/audio/bgm/eden.m4a',
  covenant: '/audio/bgm/covenant.m4a',
  sinai: '/audio/bgm/sinai.m4a',
  temple_psalms: '/audio/bgm/temple_psalms.m4a',
  galilee_grace: '/audio/bgm/galilee_grace.m4a',
  exile_lament: '/audio/bgm/exile_lament.m4a',
  passion_vigil: '/audio/bgm/passion_vigil.m4a',
  roman_voyage: '/audio/bgm/roman_voyage.m4a',
  // 全书叙事弧线扩展 24 首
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
} as const;

export type BgmStemId = keyof typeof BGM_ASSET_URLS;

export const AMB_ASSET_URLS = {
  // 核心自然气候与聚落 12 条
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
  // 市集百工与特殊空间扩展 8 条
  bazaar_workshops: '/audio-bank/amb/bazaar_workshops.m4a',
  harbor_dockside: '/audio-bank/amb/harbor_dockside.m4a',
  pasture_flock_loop: '/audio-bank/amb/pasture_flock_loop.m4a',
  cave_tomb_echo: '/audio-bank/amb/cave_tomb_echo.m4a',
  babel_brick_kiln: '/audio-bank/amb/babel_brick_kiln.m4a',
  fiery_furnace_roar: '/audio-bank/amb/fiery_furnace_roar.m4a',
  whale_belly_abyss: '/audio-bank/amb/whale_belly_abyss.m4a',
  crystal_sea_heaven: '/audio-bank/amb/crystal_sea_heaven.m4a',
  // 埃及十灾专属循环层 10 条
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
  // 无台词去词化人群情绪场 6 条
  crowd_pilgrim_walk: '/audio-bank/crowd/crowd_pilgrim_walk.m4a',
  crowd_hushed_awe: '/audio-bank/crowd/crowd_hushed_awe.m4a',
  crowd_weeping_lament: '/audio-bank/crowd/crowd_weeping_lament.m4a',
  crowd_joy_hosanna: '/audio-bank/crowd/crowd_joy_hosanna.m4a',
  crowd_uproar_tumult: '/audio-bank/crowd/crowd_uproar_tumult.m4a',
  crowd_ezra_weep_shout: '/audio-bank/crowd/crowd_ezra_weep_shout.m4a',
} as const;

export type AmbStemId = keyof typeof AMB_ASSET_URLS;

export const CREATURE_SFX_URLS = {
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
} as const;

export type CreatureSfxId = keyof typeof CREATURE_SFX_URLS;

export const ACTION_CUE_URLS = {
  // 战争与攻城 8 项
  battle_march_shield: '/audio-bank/battle/battle_march_shield.m4a',
  chariot_charge_wheels: '/audio-bank/battle/chariot_charge_wheels.m4a',
  chariot_mire_break: '/audio-bank/battle/chariot_mire_break.m4a',
  sling_whirl_stone: '/audio-bank/battle/sling_whirl_stone.m4a',
  archers_volley_wind: '/audio-bank/battle/archers_volley_wind.m4a',
  jericho_wall_collapse: '/audio-bank/battle/jericho_wall_collapse.m4a',
  gideon_jars_torches: '/audio-bank/battle/gideon_jars_torches.m4a',
  siege_ram_boom: '/audio-bank/battle/siege_ram_boom.m4a',
  // 节期与古乐器 12 项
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
  // 旧约与先知神迹 22 项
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
  // 新约、启示录与人物动作 26 项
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
} as const;

export type ActionCueId = keyof typeof ACTION_CUE_URLS;
export type OneShotSfxId = CreatureSfxId | ActionCueId;

export const ONE_SHOT_SFX_URLS: Record<OneShotSfxId, string> = {
  ...CREATURE_SFX_URLS,
  ...ACTION_CUE_URLS,
};

export interface CompiledBeatSoundSpec {
  from: number;
  to: number;
  labelZh: string;
  bgm: BgmStemId | null;
  bgmGain: number;
  amb: Partial<Record<AmbStemId, number>>;
  creatures: CreatureSfxId[];
  cue: OneShotSfxId | null;
  silence?: boolean;
}

export interface BookSoundScript {
  version: number;
  bookId: string;
  chapters: Record<string, CompiledBeatSoundSpec[]>;
}

/**
 * 在 iOS (seebible://) 与 Android (pack.seebible.local) 本地薄壳内，
 * 未随包内置的 /audio-bank/* 扩展音频自动解析至防封动态 CDN 源流式播放。
 */
export function resolveAudioAssetUrl(assetPath: string): string {
  if (typeof window === 'undefined') return assetPath;
  const isNativePackHost =
    window.location.protocol === 'seebible:' || window.location.hostname === 'pack.seebible.local';
  const withVer = assetPath.includes('?') ? assetPath : `${assetPath}?v=2`;
  if (isNativePackHost) {
    return assetPath.startsWith('/audio-bank/') ? `${getRemoteCdnOrigin()}${withVer}` : assetPath;
  }
  return withVer;
}

const BOOK_ID_ALIASES: Record<string, string> = {
  exod: 'exo',
  deut: 'deu',
};

export function normalizeSoundBookKey(bookId: string): string {
  const raw = bookId.trim().toLowerCase();
  return BOOK_ID_ALIASES[raw] ?? raw;
}

const resolvedScriptCache = new Map<string, BookSoundScript>();
const pendingScriptCache = new Map<string, Promise<BookSoundScript | null>>();

export function getCachedBookSoundScript(bookId: string): BookSoundScript | null {
  return resolvedScriptCache.get(normalizeSoundBookKey(bookId)) ?? null;
}

export function loadBookSoundScript(bookId: string): Promise<BookSoundScript | null> {
  const key = normalizeSoundBookKey(bookId);
  const hit = resolvedScriptCache.get(key);
  if (hit) return Promise.resolve(hit);

  let pending = pendingScriptCache.get(key);
  if (!pending) {
    pending = fetch(resolveAssetUrl(`/data/sound-script/${encodeURIComponent(key)}.json`))
      .then((res) => (res.ok ? (res.json() as Promise<BookSoundScript>) : null))
      .then((data) => {
        if (data && data.chapters) {
          resolvedScriptCache.set(key, data);
          return data;
        }
        return null;
      })
      .catch(() => null);
    pendingScriptCache.set(key, pending);
  }
  return pending;
}
