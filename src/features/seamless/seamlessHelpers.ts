/**
 * SeamlessAtlasView 辅助工具：URL 深链解析、按需懒加载 Hook、地标匹配与台前布景构建
 */

import { map3dModelsOn, mapDioramasOn } from '../../engine/seamless/museumFocusState';
import { useEffect, useRef, useState } from 'preact/hooks';
import { consumeRailHandoffCancel } from '../../state/scaleRailHandoff';
import type { StageManifest } from '../../cartridges/types';
import {
  ALL_BIBLE_LANDMARKS,
  BIBLE_ERAS,
  type BibleEraId,
  type BibleLandmarkSpec,
} from '../../data/bibleAllRoutes';
import { BIBLE_BOOKS_66, type BibleBookSpec } from '../../data/bibleBooks66';
import { DEFAULT_STAGE_SPAN_KM, zoomForGroundSpanKm } from '../../data/scaleRulerSpec';
import type { SeamlessViewSnapshot } from '../../data/readingPlan';
import type { SeamlessBasemapStyle, SeamlessCameraTelemetry } from '../../engine/SeamlessAtlasEngine';
import {
  findCastLookForBook,
  findGenericLookForBook,
  resolveGenericSpriteForBook,
} from '../../data/beats/bookLooks';
import { castTierOf } from '../../data/beats/castTier';
import type { BookBeats, SceneBeat, SceneItem } from '../../data/beats/types';
import { resolveAssetUrl } from '../../utils/assetUrl';
import type { AskBibleVerseRow } from '../../utils/askbibleBridge';

type PersonAssetsModule = typeof import('../../data/personAssets');
let personAssetsMod: PersonAssetsModule | null = null;
let personAssetsPending: Promise<boolean> | null = null;

export function isPersonAssetsReady(): boolean {
  return personAssetsMod !== null;
}

/** 仅当本章存在出场人物时按需懒加载 31 KB personAssets 图库 */
export function warmPersonAssets(): Promise<boolean> {
  if (personAssetsMod) return Promise.resolve(false);
  if (!personAssetsPending) {
    personAssetsPending = import('../../data/personAssets')
      .then((mod) => {
        personAssetsMod = mod;
        return true;
      })
      .catch(() => {
        personAssetsPending = null;
        return false;
      });
  }
  return personAssetsPending;
}

type SceneKindsModule = typeof import('../../data/beats/sceneKinds');
let sceneKindsMod: SceneKindsModule | null = null;
let sceneKindsPending: Promise<boolean> | null = null;

export function isSceneKindsReady(): boolean {
  return sceneKindsMod !== null;
}

/** 仅当本章存在物件布景时按需懒加载 sceneKinds 词表（D-344） */
export function warmSceneKinds(): Promise<boolean> {
  if (sceneKindsMod) return Promise.resolve(false);
  if (!sceneKindsPending) {
    sceneKindsPending = import('../../data/beats/sceneKinds')
      .then((mod) => {
        sceneKindsMod = mod;
        return true;
      })
      .catch(() => {
        sceneKindsPending = null;
        return false;
      });
  }
  return sceneKindsPending;
}

export const CERTAINTY_META: Record<
  BibleLandmarkSpec['certainty'],
  { label: string; cls: string }
> = {
  certain: { label: '考古确凿', cls: 'is-certain' },
  mainstream: { label: '主流拟定', cls: 'is-mainstream' },
  debated: { label: '两说并陈', cls: 'is-debated' },
};

export interface SeamlessQueryParams {
  bookId: string | null;
  chapter: number | null;
  verse: number | null;
  tab: 'journey' | 'read' | 'scripture' | 'bible' | 'museum' | 'explore' | null;
  openMuseum: boolean;
  /** ?site=<museumSiteCameras 键>：落地直飞博物馆现场机位（D-382） */
  siteId: string | null;
  /** ?landmark=<地标id>：地址栏同步分享的直达地名（useSeamlessShareUrl 落地） */
  landmarkId: string | null;
  /** ?route=<路线id>：地址栏同步分享的直达路线 */
  routeId: string | null;
  /** ?person=<角色key>：地址栏同步分享的章节演出人物卡 */
  personId: string | null;
  /** ?era=<时代id>：分享时显式覆盖的时代筛选（与书卷原生时代不同才写入） */
  era: BibleEraId | null;
}

export function parseSeamlessQueryParams(): SeamlessQueryParams {
  if (typeof window === 'undefined') {
    return { bookId: null, chapter: null, verse: null, tab: null, openMuseum: false, siteId: null, landmarkId: null, routeId: null, personId: null, era: null };
  }
  const sp = new URLSearchParams(window.location.search);
  const qBook = (sp.get('book') ?? sp.get('b'))?.trim().toLowerCase() ?? '';
  const bookId = qBook && BIBLE_BOOKS_66.some((b) => b.id === qBook) ? qBook : null;
  const qChRaw = Number(sp.get('ch') ?? sp.get('chapter'));
  const chapter = Number.isFinite(qChRaw) && qChRaw >= 1 ? Math.round(qChRaw) : null;
  const qVerseRaw = Number(sp.get('verse') ?? sp.get('v'));
  const verse = Number.isFinite(qVerseRaw) && qVerseRaw >= 1 ? Math.round(qVerseRaw) : null;
  const qTab = sp.get('tab')?.trim().toLowerCase() ?? '';
  const openMuseum = qTab === 'museum' || sp.get('museum') === '1';
  const tab =
    qTab === 'journey' ||
    qTab === 'read' ||
    qTab === 'scripture' ||
    qTab === 'bible' ||
    qTab === 'museum' ||
    qTab === 'explore'
      ? qTab
      : openMuseum
        ? 'museum'
        : null;
  const qSite = sp.get('site')?.trim().toLowerCase() ?? '';
  const siteId = /^[a-z0-9_]{2,64}$/.test(qSite) ? qSite : null;
  const qLm = sp.get('landmark')?.trim().toLowerCase() ?? '';
  const landmarkId = /^[a-z0-9_]{2,64}$/.test(qLm) ? qLm : null;
  const qRoute = sp.get('route')?.trim().toLowerCase() ?? '';
  const routeId = /^[a-z0-9_]{2,64}$/.test(qRoute) ? qRoute : null;
  const qPerson = sp.get('person')?.trim().toLowerCase() ?? '';
  const personId = /^[a-z0-9_-]{2,64}$/.test(qPerson) ? qPerson : null;
  const qEra = sp.get('era')?.trim().toLowerCase() ?? '';
  const era = (BIBLE_ERAS as readonly { id: string }[]).some((e) => e.id === qEra) ? (qEra as BibleEraId) : null;
  // 嵌入页 route 写的是行程 id（<书卷>_<章>_<序号>，D-548）又没带 book / ch：章就取行程所在的那一章
  const leg = !bookId && routeId ? /^([a-z0-9]+)_(\d+)_\d+$/.exec(routeId) : null;
  const legBook = leg ? BIBLE_BOOKS_66.find((b) => b.id === leg[1] || b.id === `${leg[1]}d` || b.id === `${leg[1]}t`)?.id ?? null : null;
  if (legBook) return { bookId: legBook, chapter: Number(leg![2]), verse, tab, openMuseum, siteId, landmarkId, routeId, personId, era };
  return { bookId, chapter, verse, tab, openMuseum, siteId, landmarkId, routeId, personId, era };
}

export function clearMuseumQueryParam(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (url.searchParams.get('tab') === 'museum' || url.searchParams.has('museum')) {
    if (url.searchParams.get('tab') === 'museum') url.searchParams.delete('tab');
    url.searchParams.delete('museum');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }
}

/**
 * 按需动态 import() 组件懒加载：只有当 shouldLoad 首次变为 true 时才触发 chunk 拉取
 */
export function useLazyComponent<T>(
  shouldLoad: boolean,
  loader: () => Promise<T>,
): T | null {
  const [comp, setComp] = useState<T | null>(null);
  // 已经开始拉的分包要拉完：条件中途变回 false 也不丢（只在组件卸载后才不再落地），否则「一闪而过的 true」永远加载不出来
  const aliveRef = useRef(true);
  useEffect(() => () => { aliveRef.current = false; }, []);
  useEffect(() => {
    if (!shouldLoad || comp) return;
    void loader().then((loaded) => {
      if (aliveRef.current) setComp(() => loaded);
    });
  }, [shouldLoad, comp]);
  return comp;
}

/**
 * 交给太空前的退场：先盖 0.32 秒深空色幕再切画面。拉杆在这段时间里又被拉回地面（D-538），
 * 就撤掉这次交接、幕布收回，不切画面。
 */
export function makeEnterSpaceTrigger(
  onEnterDeepSpace: (() => void) | undefined,
  setExitingToSpace: (exiting: boolean) => void,
): (() => void) | undefined {
  if (!onEnterDeepSpace) return undefined;
  return () => {
    setExitingToSpace(true);
    setTimeout(() => {
      if (consumeRailHandoffCancel()) setExitingToSpace(false);
      else onEnterDeepSpace();
    }, 320);
  };
}

interface PlaceMatcher {
  regex: RegExp;
  lookup: Map<string, BibleLandmarkSpec>;
}

let cachedMatcher: PlaceMatcher | null = null;

function getPlaceMatcher(): PlaceMatcher | null {
  if (cachedMatcher) return cachedMatcher;
  if (ALL_BIBLE_LANDMARKS.length === 0) return null;
  const seen = new Map<string, BibleLandmarkSpec>();
  const addTerm = (raw: string, lm: BibleLandmarkSpec) => {
    const t = raw.trim();
    if (t.length < 2 || seen.has(t)) return;
    seen.set(t, lm);
  };
  for (const lm of ALL_BIBLE_LANDMARKS) {
    const clean = lm.name.split('·')[0].trim();
    addTerm(clean, lm);
    for (const part of clean.split(/[与和、·/\s]+/)) {
      if (part.length >= 2) addTerm(part, lm);
    }
  }
  const entries = Array.from(seen.entries())
    .sort((a, b) => b[0].length - a[0].length)
    .map(([term, landmark]) => ({ term, landmark }));
  if (entries.length === 0) return null;
  cachedMatcher = {
    regex: new RegExp(
      `(${entries.map((e) => e.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
      'g',
    ),
    lookup: new Map(entries.map((e) => [e.term, e.landmark])),
  };
  return cachedMatcher;
}

export function detectFirstLandmarkInText(text: string): BibleLandmarkSpec | null {
  const matcher = getPlaceMatcher();
  if (!matcher) return null;
  matcher.regex.lastIndex = 0;
  const match = matcher.regex.exec(text);
  if (match?.[1]) {
    const lm = matcher.lookup.get(match[1]);
    if (lm) return lm;
  }
  return null;
}

export function detectFirstLandmarkInVerses(verses: AskBibleVerseRow[]): BibleLandmarkSpec | null {
  for (const row of verses) {
    const lm = detectFirstLandmarkInText(row.text);
    if (lm) return lm;
  }
  return null;
}

/** 本章出现的全部地名 id（经文里提到的 + 分镜里的地点），用作地图主层 */
export function collectChapterPlaceIds(
  verses: AskBibleVerseRow[] | null,
  beats: ReadonlyArray<{ placeId?: string | null; toPlaceId?: string | null }> | null,
): string[] {
  const ids = new Set<string>();
  for (const b of beats ?? []) {
    if (b.placeId) ids.add(b.placeId);
    if (b.toPlaceId) ids.add(b.toPlaceId);
  }
  const matcher = getPlaceMatcher();
  if (!matcher) return [...ids];
  for (const row of verses ?? []) {
    matcher.regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = matcher.regex.exec(row.text)) !== null) {
      const lm = matcher.lookup.get(m[1]);
      if (lm) ids.add(lm.id);
    }
  }
  return [...ids];
}

export interface BeatActorVisual {
  key: string;
  zh: string;
  spriteUrl: string;
  size: number;
  generic: boolean;
  /** 人物栏分层（castTier.ts）：有 AskBible 图鉴简介为 T1 主要人物，否则 T2 次要配角 */
  major: boolean;
}

export function computeBeatActors(
  bookId: string,
  chapter: number,
  currentBeat: SceneBeat | null,
  bookBeats: BookBeats | null,
): BeatActorVisual[] {
  if (!currentBeat || !bookBeats) return [];
  const out: BeatActorVisual[] = [];
  for (const key of currentBeat.cast) {
    const person = bookBeats.people[key] as (BookBeats['people'][string] & { assetId?: string }) | undefined;
    const zh = person?.zh ?? key;
    const assetKey = person?.assetId ?? person?.spriteId ?? key;
    const look =
      findCastLookForBook(bookId, assetKey, chapter, currentBeat.from) ??
      (assetKey !== key ? findCastLookForBook(bookId, key, chapter, currentBeat.from) : null);
    if (look && personAssetsMod) {
      const sprite = personAssetsMod.resolvePersonSprite(look.personId, look.eraStage, {
        variantId: look.variantId,
      });
      if (sprite.isCustomAsset) {
        out.push({ key, zh, spriteUrl: sprite.spriteUrl, size: sprite.defaultSize, generic: false, major: castTierOf(person) === 'major' });
        continue;
      }
    }
    const role =
      findGenericLookForBook(bookId, assetKey, chapter, currentBeat.from) ??
      (assetKey !== key ? findGenericLookForBook(bookId, key, chapter, currentBeat.from) : null);
    if (role) {
      const g = resolveGenericSpriteForBook(bookId, role, assetKey);
      out.push({ key, zh, spriteUrl: resolveAssetUrl(g.spriteUrl), size: g.size, generic: true, major: castTierOf(person) === 'major' });
    }
  }
  return out;
}

/** 台前布景落点：地标、创 4–7 的示意空地，或分幕写明的露天台口（clearKm 内不铺自动村庄） */
export interface CastPlace {
  id: string;
  lat: number;
  lon: number;
  clearKm?: number;
}

/**
 * 这一幕的台口：行程幕到站后跟着目的地走；分幕写了露天台口（stage）就落在台口坐标，
 * 否则落在发生地地标上。
 */
export function resolveBeatCastPlace(
  beat: SceneBeat | null,
  landmark: Pick<BibleLandmarkSpec, 'id' | 'lat' | 'lon'> | null,
  journeyDestId: string | null,
): CastPlace | null {
  const spot = !journeyDestId ? beat?.stage : undefined;
  if (spot && landmark) {
    return { id: `${landmark.id}@stage`, lat: spot.lat, lon: spot.lon, clearKm: spot.clearKm };
  }
  return landmark;
}

export function isInsideLiving3DCity(
  place: Pick<BibleLandmarkSpec, 'id' | 'lat' | 'lon'> | null | undefined,
): boolean {
  // 三维城平时不画了（D-518），章节场景可以照常立在耶路撒冷
  if (!place || !map3dModelsOn()) return false;
  // 耶路撒冷 AoE2 五层真 3D 活主城（含圣殿山、大卫城、汲沦溪谷与橄榄山伯大尼 3.3km 盆地）自带分时代 3D 圣殿/城墙/植被/步态人群，禁止再叠挂 2D 纸片建筑或植物立牌
  return Math.hypot(place.lat - 31.778, place.lon - 35.2354) < 0.032;
}

export function buildCastStageManifest(params: {
  bookId: string;
  chapter: number;
  beatIndex: number;
  castPlaceId: string | null;
  castPlace: CastPlace | null;
  beatActors: BeatActorVisual[];
  beatScene: readonly SceneItem[];
}): StageManifest | null {
  const { bookId, chapter, beatIndex, castPlace, beatActors, beatScene } = params;
  if (
    !mapDioramasOn() ||
    !castPlace ||
    isInsideLiving3DCity(castPlace) ||
    (beatActors.length === 0 && beatScene.length === 0)
  ) {
    return null;
  }

  const unit = 46;
  const gap = unit * 0.78;
  const perRow = 4;
  const rows = Math.max(1, Math.ceil(beatActors.length / perRow));
  const actors = beatActors.map((a, i) => {
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, beatActors.length - row * perRow);
    const col = i - row * perRow;
    return {
      id: a.key,
      label: a.zh,
      spriteUrl: a.spriteUrl,
      x: (col - (inRow - 1) / 2) * gap + (row % 2 === 1 ? gap * 0.5 : 0),
      z: 104 - row * unit * 0.55,
      size: unit * a.size,
    };
  });

  const rowHalf =
    beatActors.length === 0
      ? 0
      : (Math.min(perRow, beatActors.length) - 1) * gap * 0.5 + unit * 0.45;
  const props: StageManifest['props'][number][] = [];
  const herds: NonNullable<StageManifest['herds']>[number][] = [];
  let leftX = -rowHalf;
  let rightX = rowHalf;
  let side = 0;

  const sk = sceneKindsMod;
  for (const item of sk ? beatScene : []) {
    if (!sk) break;
    const kind = sk.SCENE_KINDS[item.kind];
    // 人群（众人）不上地图，人物只在人物栏（D-509）
    if (!kind || kind.type === 'crowd') continue;
    const size = unit * kind.size;
    const toLeft = side % 2 === 0;
    side++;
    if (kind.type === 'prop') {
      const x = toLeft ? leftX - size * 0.55 : rightX + size * 0.55;
      if (toLeft) leftX -= size * 0.95;
      else rightX += size * 0.95;
      props.push({
        id: `${item.kind}_${props.length}`,
        kind: 'stone_well',
        spriteUrl: kind.spriteUrl,
        x,
        z: 92 - (rows - 1) * unit * 0.25,
        size,
      });
      if (item.kind === 'ark') {
        const lineStart = rightX + unit * 0.8;
        sk.ARK_ANIMALS_POOL.forEach((animal, idx) => {
          const ax = lineStart + idx * unit * 0.62;
          const az = 104 + (idx % 2) * unit * 0.35;
          herds.push({
            spriteUrl: animal.spriteUrl,
            cx: ax,
            cz: az,
            rx: unit * 0.18,
            rz: unit * 0.14,
            count: 2,
            size: unit * animal.scale,
          });
        });
        rightX = lineStart + sk.ARK_ANIMALS_POOL.length * unit * 0.62;
      }
    } else {
      const count = Math.min(sk.SCENE_COUNT_CAP, item.count ?? kind.defaultCount);
      const spread = Math.max(size * 0.8, Math.sqrt(count) * size * 0.36);
      const cx = toLeft ? leftX - spread - size * 0.3 : rightX + spread + size * 0.3;
      if (toLeft) leftX -= spread * 2 + size * 0.5;
      else rightX += spread * 2 + size * 0.5;
      herds.push({
        spriteUrl: kind.spriteUrl,
        cx,
        cz: 112,
        rx: spread,
        rz: spread * 0.5,
        count,
        size,
      });
    }
  }

  // 有人物时人物永远居中（两侧的牲畜、人群放不下可以出画，人不能被挤出去）；只有物件时整组居中
  const shift = beatActors.length > 0 ? 0 : -(leftX + rightX) / 2;
  for (const a of actors) a.x += shift;
  for (const p of props) p.x += shift;
  for (const h of herds) h.cx += shift;
  const widthMeters = Math.max(unit * 3, rightX - leftX + unit * 0.4) * 15;
  const cosLat = Math.cos((castPlace.lat * Math.PI) / 180);
  const fitZoom = Math.log2((78271.517 * cosLat * 340) / widthMeters);

  const default5KmZoom = zoomForGroundSpanKm(DEFAULT_STAGE_SPAN_KM, castPlace.lat);
  const hasWideArk = beatScene.some((s) => s.kind === 'ark');

  return {
    id: `cast_${bookId}_${chapter}_${beatIndex}_${castPlace.id}`,
    lat: castPlace.lat,
    lon: castPlace.lon,
    zoom: hasWideArk ? Math.min(default5KmZoom, Math.max(12.7, Number(fitZoom.toFixed(2)))) : default5KmZoom,
    pitch: 54,
    bearing: 0,
    meterScale: 15,
    ...(castPlace.clearKm ? { clearKm: castPlace.clearKm } : {}),
    groundPadSize: [1, 1],
    nameTags: true,
    props,
    actors,
    herds,
  };
}

export function buildInitialTelemetry(
  savedCamera: SeamlessViewSnapshot['camera'] | undefined,
  hasDeepLinkOverride: boolean,
): SeamlessCameraTelemetry {
  const cam = hasDeepLinkOverride ? null : savedCamera;
  return {
    zoom: cam?.zoom ?? zoomForGroundSpanKm(DEFAULT_STAGE_SPAN_KM, 31.78),
    pitch: cam?.pitch ?? 54,
    bearing: cam?.bearing ?? 0,
    lat: cam?.lat ?? 31.778,
    lon: cam?.lon ?? 35.2354,
    scaleLabel: '低空实景漫游',
    activeAnchorName: null,
  };
}

export function computeBackdropMetrics(params: {
  zoom: number;
  activeTab: string;
  showCreationSpace: boolean;
  basemapStyle: SeamlessBasemapStyle;
}) {
  const spaceOpacity = Math.min(1, Math.max(0, (5.2 - params.zoom) / 2.6));
  const isDarkStageBackdrop =
    params.activeTab !== 'explore' &&
    (params.showCreationSpace ||
      spaceOpacity >= 0.42 ||
      params.basemapStyle === 'satellite');
  const cloudOpacity =
    params.zoom <= 3.6 || params.zoom >= 10.6
      ? 0
      : params.zoom < 6.4
        ? (params.zoom - 3.6) / 2.8
        : (10.6 - params.zoom) / 4.2;
  return { spaceOpacity, isDarkStageBackdrop, cloudOpacity };
}

export function buildCinemaCaption(params: {
  book: BibleBookSpec;
  chapter: number;
  currentBeat: SceneBeat | null;
  currentVerse: number;
  selectedLandmark: BibleLandmarkSpec | null;
}) {
  const { book, chapter, currentBeat, currentVerse, selectedLandmark } = params;
  return currentBeat
    ? {
        ref: `${book.name} ${chapter}:${currentBeat.from}${currentBeat.to > currentBeat.from ? `–${currentBeat.to}` : ''}`,
        place: currentBeat.placeLabel,
        note: currentBeat.event,
      }
    : {
        ref: `${book.name} ${chapter}:${currentVerse}`,
        place: selectedLandmark?.name ?? book.placeName,
        note: selectedLandmark?.summary ?? book.summary,
      };
}
