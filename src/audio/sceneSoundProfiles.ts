/**
 * 圣经世界 · 全本 66 卷 1,189 章 · 160 项声景画像解析器（Scene Soundscape Profiles v3）
 *
 * 优先级架构：
 * 1. 创世记第 1 章受造时序专轨（第 5 日前零鸟鱼，第 6 日前零陆畜）；
 * 2. 全书 66 卷 1,189 章 2,291 幕显式编译剧本（/data/sound-script/{bookKey}.json）+ 逐节神学微调（歌珊地反差、何烈山微声、十架殿幔裂开、启 8:1 第七印天上寂静）；
 * 3. 7 大历史线探索视图（journey tab）与首帧毫秒级同步兜底路由。
 */

import type { SceneBeat, SceneItem } from '../data/beats/types';
import type { BibleEraId, BibleLandmarkSpec } from '../data/bibleWorldTypes';
import { HOME_SHOWCASE_SCENES } from '../data/homeShowcaseScenes';
import {
  AMB_ASSET_URLS,
  BGM_ASSET_URLS,
  type AmbStemId,
  type BgmStemId,
  type BookSoundScript,
  type CompiledBeatSoundSpec,
  type CreatureSfxId,
  getCachedBookSoundScript,
  normalizeSoundBookKey,
  ONE_SHOT_SFX_URLS,
  type OneShotSfxId,
} from './soundCatalog';

export type { AmbStemId, BgmStemId, CreatureSfxId, OneShotSfxId };

export interface SceneSoundScriptQuery {
  bookKey: string;
  chapter: number;
  verse: number;
  placeName: string | null;
}

export interface SceneSoundProfile {
  key: string;
  active: boolean;
  silence?: boolean;
  labelZh: string;
  labelEn: string;
  bgm: { id: BgmStemId; gain: number } | null;
  /** 严格控制在 <= 2 轨循环环境/十灾/人群声场 */
  ambients: Partial<Record<AmbStemId, number>>;
  /** 在场生物真实微采样池（间歇随机点缀 + 微变调防机械感） */
  creatures: CreatureSfxId[];
  /** 切入本幕/关键节时触发的一次性名场面音效（92 项 .m4a 采样库） */
  cue: OneShotSfxId | null;
  /** 太初光体晶莹泛音（WebAudio 轻泛音） */
  shimmer?: 'light_bloom' | null;
  /** 供引擎异步拉取分卷声景剧本后无缝升级当前画像 */
  scriptQuery?: SceneSoundScriptQuery | null;
  /** 下一幕待空闲预取的资源路径 */
  prefetchUrls?: string[];
}

export interface SceneSoundContext {
  activeTab: 'read' | 'today' | 'journey' | 'scripture' | 'bible' | 'museum' | 'archaeology' | 'explore';
  journeyViewMode?: 'showcase' | 'atlas';
  showcaseIndex?: number;
  bookId: string;
  bookEraId: BibleEraId;
  chapter: number;
  verse: number;
  filterEra: BibleEraId | 'all';
  landmark: BibleLandmarkSpec | null;
  beat?: SceneBeat | null;
  sceneItems: readonly SceneItem[];
  cartridgeKey: string | null;
}

const SILENT_STANDBY_PROFILE: SceneSoundProfile = {
  key: 'standby:inactive',
  active: false,
  labelZh: '静音待机',
  labelEn: 'Standby',
  bgm: null,
  ambients: {},
  creatures: [],
  cue: null,
  shimmer: null,
  scriptQuery: null,
};

function resolveGenesisChapter1Profile(verse: number): SceneSoundProfile {
  if (verse <= 2) {
    return {
      key: 'gen1:abyss-womb',
      active: true,
      labelZh: '太初深海活水 · 灵行水面',
      labelEn: 'Primeval Deep Waters',
      bgm: { id: 'eden', gain: 0.12 },
      ambients: { deep_ocean: 0.28 },
      creatures: [],
      cue: null,
      shimmer: null,
    };
  }
  if (verse <= 5) {
    return {
      key: 'gen1:day1-light',
      active: true,
      labelZh: '第一日 · 太初光体与水团涌动',
      labelEn: 'Day 1 · Primordial Light',
      bgm: { id: 'eden', gain: 0.16 },
      ambients: { deep_ocean: 0.25 },
      creatures: [],
      cue: null,
      shimmer: 'light_bloom',
    };
  }
  if (verse <= 8) {
    return {
      key: 'gen1:day2-firmament',
      active: true,
      labelZh: '第二日 · 空气穹苍上下分水',
      labelEn: 'Day 2 · Firmament & Waters',
      bgm: { id: 'eden', gain: 0.17 },
      ambients: { deep_ocean: 0.20, desert_wind: 0.12 },
      creatures: [],
      cue: null,
      shimmer: null,
    };
  }
  if (verse <= 13) {
    return {
      key: 'gen1:day3-land-flora',
      active: true,
      labelZh: '第三日 · 聚水露陆滋生草木',
      labelEn: 'Day 3 · Dry Land & Flora',
      bgm: { id: 'eden', gain: 0.19 },
      ambients: { deep_ocean: 0.15, river_brook: 0.20 },
      creatures: [],
      cue: verse >= 11 ? 'kinnor_harp_phrase' : null,
      shimmer: null,
    };
  }
  if (verse <= 19) {
    return {
      key: 'gen1:day4-cosmos',
      active: true,
      labelZh: '第四日 · 日月星辰归轨运转',
      labelEn: 'Day 4 · Sun, Moon & Stars',
      bgm: { id: 'sinai', gain: 0.20 },
      ambients: { desert_wind: 0.09 },
      creatures: [],
      cue: null,
      shimmer: 'light_bloom',
    };
  }
  if (verse <= 23) {
    return {
      key: 'gen1:day5-sea-birds',
      active: true,
      labelZh: '第五日 · 大鱼破浪与飞鸟展翼',
      labelEn: 'Day 5 · Great Sea Creatures & Birds',
      bgm: { id: 'eden', gain: 0.20 },
      ambients: { deep_ocean: 0.20, forest_birds: 0.24 },
      creatures: ['dove_coo_flutter', 'eagle_soar_cry'],
      cue: 'great_fish_breach',
      shimmer: null,
    };
  }
  return {
    key: `gen1:day6-beasts-humanity:${verse >= 26 ? 'man' : 'beasts'}`,
    active: true,
    labelZh: '第六日 · 山海百兽与照形造人',
    labelEn: 'Day 6 · Living Creatures & Humanity',
    bgm: { id: 'eden', gain: 0.22 },
    ambients: { forest_birds: 0.20, river_brook: 0.16 },
    creatures: ['sheep_ewes', 'cattle_ox_low', 'camel_groan', 'deer_stag_brook'],
    cue: verse >= 26 ? 'kinnor_harp_phrase' : null,
    shimmer: null,
  };
}

function collectPrefetchUrls(nextSpec: CompiledBeatSoundSpec | undefined): string[] {
  if (!nextSpec || nextSpec.silence) return [];
  const urls: string[] = [];
  if (nextSpec.bgm && BGM_ASSET_URLS[nextSpec.bgm]) {
    urls.push(BGM_ASSET_URLS[nextSpec.bgm]);
  }
  for (const ambId of Object.keys(nextSpec.amb) as AmbStemId[]) {
    if (AMB_ASSET_URLS[ambId]) urls.push(AMB_ASSET_URLS[ambId]);
  }
  if (nextSpec.cue && ONE_SHOT_SFX_URLS[nextSpec.cue]) {
    urls.push(ONE_SHOT_SFX_URLS[nextSpec.cue]);
  }
  return urls;
}

/**
 * 将分卷声景剧本条目 + 逐节神学微调组装为运行时 SceneSoundProfile
 */
export function buildProfileFromBookScript(
  script: BookSoundScript,
  query: SceneSoundScriptQuery,
): SceneSoundProfile | null {
  const chBeats = script.chapters[String(query.chapter)];
  if (!chBeats || chBeats.length === 0) return null;

  let idx = chBeats.findIndex((b) => query.verse >= b.from && query.verse <= b.to);
  if (idx < 0) idx = 0;
  const spec = chBeats[idx];
  const nextSpec = chBeats[idx + 1];
  const { bookKey, chapter, verse, placeName } = query;

  // 1. 启示录 8:1–5 逐节神圣寂静 vs 金香炉雷轰切换
  if (bookKey === 'rev' && chapter === 8 && spec.from === 1) {
    if (verse <= 2) {
      return {
        key: 'script:rev:8:silence',
        active: true,
        silence: true,
        labelZh: '启示录 8:1 · 第七印天上寂静约二刻',
        labelEn: 'Seventh Seal · Sacred Silence in Heaven',
        bgm: null,
        ambients: {},
        creatures: [],
        cue: null,
        scriptQuery: null,
        prefetchUrls: [BGM_ASSET_URLS.sinai, AMB_ASSET_URLS.storm_thunder, ONE_SHOT_SFX_URLS.isaiah_altar_live_coal],
      };
    }
    return {
      key: 'script:rev:8:censer-fire',
      active: true,
      labelZh: '第七印金香炉 · 坛火倾地雷轰',
      labelEn: 'Golden Censer & Thunder',
      bgm: { id: 'sinai', gain: 0.20 },
      ambients: { storm_thunder: 0.23, hearth_fire: 0.16 },
      creatures: [],
      cue: 'isaiah_altar_live_coal',
      scriptQuery: null,
      prefetchUrls: collectPrefetchUrls(nextSpec),
    };
  }

  // 2. 出埃及记 8:22–23 与 9:26「唯独歌珊地没有灾殃」逐节神学反差
  if (
    bookKey === 'exo' &&
    ((chapter === 8 && (verse === 22 || verse === 23)) || (chapter === 9 && verse === 26))
  ) {
    return {
      key: `script:exo:${chapter}:goshen-peace`,
      active: true,
      labelZh: '歌珊地分别 · 灾殃不临安歇',
      labelEn: 'Land of Goshen · Sheltered Peace',
      bgm: { id: 'covenant', gain: 0.17 },
      ambients: { pasture_flock_loop: 0.16 },
      creatures: ['sheep_ewes'],
      cue: null,
      scriptQuery: null,
    };
  }

  // 3. 四福音各各他同幕内「钉十架正午幽暗」→「断气殿幔裂开地震」逐节递进
  if (
    (bookKey === 'matt' && chapter === 27 && spec.from === 32) ||
    (bookKey === 'mark' && chapter === 15 && spec.from === 21) ||
    (bookKey === 'luke' && chapter === 23 && spec.from === 32)
  ) {
    const veilVerse = bookKey === 'matt' ? 50 : bookKey === 'mark' ? 37 : 44;
    if (verse < veilVerse) {
      return {
        key: `script:${bookKey}:${chapter}:golgotha-vigil`,
        active: true,
        labelZh: `${placeName ?? '各各他'} · 午正幽暗与十架静默`,
        labelEn: 'Golgotha Darkness & Vigil',
        bgm: { id: 'passion_vigil', gain: 0.18 },
        ambients: { plague_09_darkness_void: 0.20 },
        creatures: [],
        cue: 'golgotha_distant_echo',
        scriptQuery: null,
      };
    }
    return {
      key: `script:${bookKey}:${chapter}:veil-torn`,
      active: true,
      labelZh: `${placeName ?? '圣殿与各各他'} · 殿幔裂开磐石崩震`,
      labelEn: 'Temple Veil Torn & Quake',
      bgm: { id: 'passion_vigil', gain: 0.19 },
      ambients: { plague_09_darkness_void: 0.16 },
      creatures: [],
      cue: 'temple_veil_torn_quake',
      scriptQuery: null,
    };
  }

  if (spec.silence) {
    return {
      key: `script:${bookKey}:${chapter}:${spec.from}:silence`,
      active: true,
      silence: true,
      labelZh: spec.labelZh,
      labelEn: 'Sacred Silence',
      bgm: null,
      ambients: {},
      creatures: [],
      cue: null,
      scriptQuery: null,
      prefetchUrls: collectPrefetchUrls(nextSpec),
    };
  }

  const prefix = placeName ? `${placeName} · ` : '';
  const cleanSuffix = spec.labelZh.includes(' · ')
    ? spec.labelZh.split(' · ').slice(1).join(' · ')
    : spec.labelZh;

  return {
    key: `script:${bookKey}:${chapter}:${spec.from}:${spec.bgm ?? 'none'}:${spec.cue ?? 'none'}`,
    active: true,
    labelZh: placeName ? `${prefix}${cleanSuffix}` : spec.labelZh,
    labelEn: `${placeName ?? bookKey.toUpperCase()} Soundscape`,
    bgm: spec.bgm ? { id: spec.bgm, gain: spec.bgmGain } : null,
    ambients: spec.amb,
    creatures: spec.creatures,
    cue: spec.cue,
    shimmer: null,
    scriptQuery: null,
    prefetchUrls: collectPrefetchUrls(nextSpec),
  };
}

function resolveJourneyEraBgm(era: BibleEraId): BgmStemId {
  switch (era) {
    case 'before_creation':
      return 'eden';
    case 'genesis':
      return 'covenant';
    case 'exodus_conquest':
      return 'moab_testament';
    case 'kingdom_exile':
      return 'temple_psalms';
    case 'gospels':
      return 'galilee_grace';
    case 'acts_paul':
      return 'roman_voyage';
    case 'revelation':
    default:
      return 'sinai';
  }
}

function collectFallbackCreatures(items: readonly SceneItem[]): CreatureSfxId[] {
  const out = new Set<CreatureSfxId>();
  for (const it of items) {
    if (it.kind === 'sheep') out.add('sheep_ewes');
    else if (it.kind === 'goat') out.add('goat_bleat');
    else if (it.kind === 'cattle') out.add('cattle_ox_low');
    else if (it.kind === 'camels') out.add('camel_groan');
    else if (it.kind === 'donkeys') out.add('donkey_bray');
  }
  return Array.from(out);
}

const SHOWCASE_SOUND_PRESETS: Record<
  string,
  { bgm: BgmStemId; amb: AmbStemId; ambGain: number }
> = {
  jerusalem_temple: { bgm: 'temple_psalms', amb: 'sanctuary_courtyard', ambGain: 0.19 },
  galilee_capernaum: { bgm: 'galilee_grace', amb: 'lake_boat', ambGain: 0.20 },
  red_sea_crossing: { bgm: 'red_sea_jubilee', amb: 'deep_ocean', ambGain: 0.20 },
  sinai_tabernacle: { bgm: 'sinai', amb: 'desert_wind', ambGain: 0.18 },
  ararat_ark: { bgm: 'noah_rainbow', amb: 'rain_deluge', ambGain: 0.19 },
  jabbok_crossing: { bgm: 'covenant', amb: 'river_brook', ambGain: 0.19 },
  carmel_elijah: { bgm: 'prophet_fire', amb: 'hearth_fire', ambGain: 0.19 },
  athens_areopagus: { bgm: 'roman_voyage', amb: 'ancient_city_gate', ambGain: 0.18 },
  patmos_island: { bgm: 'sinai', amb: 'deep_ocean', ambGain: 0.22 },
};

function resolvePlaceTextAmbient(placeText: string): Partial<Record<AmbStemId, number>> {
  const ambients: Partial<Record<AmbStemId, number>> = {};
  // 水声要和地貌对得上（O-69）：加利利海是湖，放湖水；该撒利亚腓立比在内陆；「河东」「河外」是地界，井没有流水
  const text = placeText.replace(/铜海|河东|河西|河外|约[旦但]河外/g, '');
  const lake = /加利利海|提比哩亚海|革尼撒勒|湖/.test(text);
  if (!lake && /海|岛|港|推罗|约帕|该撒利亚(?!腓立比)|拔摩|马耳他|米利大/.test(text)) {
    ambients.deep_ocean = 0.18;
  } else if (lake || /河|溪|渡口|泉|约[旦但]河|尼罗/.test(text)) {
    ambients.river_brook = 0.18;
  } else if (/圣殿|会幕|摩利亚|耶路撒冷|锡安/.test(placeText)) {
    ambients.sanctuary_courtyard = 0.18;
  } else if (/旷野|西奈|南地|沙漠/.test(placeText)) {
    ambients.desert_wind = 0.16;
  } else {
    ambients.ancient_city_gate = 0.18;
  }
  return ambients;
}

function resolveShowcaseSoundProfile(showcaseIndex: number): SceneSoundProfile {
  const scene = HOME_SHOWCASE_SCENES[showcaseIndex] ?? HOME_SHOWCASE_SCENES[0];
  const preset = SHOWCASE_SOUND_PRESETS[scene.id];
  const bgmId = preset?.bgm ?? resolveJourneyEraBgm(scene.eraId);
  const ambients = preset
    ? { [preset.amb]: preset.ambGain }
    : resolvePlaceTextAmbient(`${scene.title} ${scene.subtitle}`);

  return {
    key: `showcase:${scene.id}`,
    active: true,
    labelZh: scene.title,
    labelEn: `${scene.id} Showcase`,
    bgm: { id: bgmId, gain: 0.19 },
    ambients,
    creatures: [],
    cue: null,
    shimmer: null,
    scriptQuery: null,
  };
}

export function resolveSceneSoundProfile(ctx: SceneSoundContext): SceneSoundProfile {
  if (ctx.activeTab !== 'read' && ctx.activeTab !== 'journey') {
    return SILENT_STANDBY_PROFILE;
  }

  // 1. 创世记第 1 章受造六日严格递进
  if (ctx.activeTab === 'read' && ctx.bookId === 'gen' && ctx.chapter === 1) {
    return resolveGenesisChapter1Profile(ctx.verse);
  }

  const bookKey = normalizeSoundBookKey(ctx.bookId);

  // 2. 舞台剧听读模式：优先命中全本 66 卷 1,189 章显式声景剧本索引
  if (ctx.activeTab === 'read') {
    const query: SceneSoundScriptQuery = {
      bookKey,
      chapter: ctx.chapter,
      verse: ctx.verse,
      placeName: ctx.landmark?.name ?? null,
    };
    const cachedScript = getCachedBookSoundScript(bookKey);
    if (cachedScript) {
      const compiled = buildProfileFromBookScript(cachedScript, query);
      if (compiled) return compiled;
    }

    // 分卷 JSON 首次 3ms 异步加载期间的轻量同步过渡画像（加载完成后由引擎自动热升级为精确剧本）
    const fallbackBgm = resolveJourneyEraBgm(ctx.bookEraId);
    const pendingAmbients = ctx.landmark
      ? resolvePlaceTextAmbient(
          `${ctx.landmark.name} ${ctx.landmark.ancientRegion} ${ctx.landmark.summary}`,
        )
      : { desert_wind: 0.12 };
    return {
      key: `pending:${bookKey}:${ctx.chapter}:${ctx.beat?.from ?? 1}`,
      active: true,
      labelZh: `${ctx.landmark?.name ?? '圣地历史舞台'} · 声景载入`,
      labelEn: 'Loading Biblical Soundscape',
      bgm: { id: fallbackBgm, gain: 0.17 },
      ambients: pendingAmbients,
      creatures: collectFallbackCreatures(ctx.sceneItems),
      cue: null,
      shimmer: null,
      scriptQuery: query,
    };
  }

  // 3. 首页「今日一幕」展映模式与 7 大历史线探索地图模式（journey tab）
  if (ctx.journeyViewMode === 'showcase' && typeof ctx.showcaseIndex === 'number') {
    return resolveShowcaseSoundProfile(ctx.showcaseIndex);
  }

  const effectiveEra: BibleEraId =
    ctx.filterEra !== 'all' ? (ctx.filterEra as BibleEraId) : ctx.bookEraId;
  const bgmId = resolveJourneyEraBgm(effectiveEra);
  const placeText = ctx.landmark
    ? `${ctx.landmark.name} ${ctx.landmark.ancientRegion} ${ctx.landmark.summary}`
    : '';
  const ambients = resolvePlaceTextAmbient(placeText);

  return {
    key: `journey:${effectiveEra}:${ctx.landmark?.id ?? 'atlas'}`,
    active: true,
    labelZh: `${ctx.landmark?.name ?? '圣地山海古道'} · 历史长卷探索`,
    labelEn: `${ctx.landmark?.name ?? 'Biblical Atlas'} Soundscape`,
    bgm: { id: bgmId, gain: 0.19 },
    ambients,
    creatures: [],
    cue: null,
    shimmer: null,
    scriptQuery: null,
  };
}
