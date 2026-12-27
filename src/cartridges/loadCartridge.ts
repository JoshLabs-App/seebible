/**
 * 零首包体积 · 章节 3D 卡带按需动态加载器（Dynamic Cartridge Micro-Loader）
 *
 * - 同步暴露极轻元数据表 SCENE_META_BY_ID（< 1.5 KB），供最近实景探测、标题展示与短链路由零延迟读取；
 * - 真实章节卡带（11 份，共 ~3,400 行）100% 通过动态 import() 拆分为独立微 chunk，用到哪章才加载哪章。
 */

import type { ChapterCartridge, SceneId } from './types';

export interface SceneCartridgeMeta {
  sceneId: SceneId;
  title: string;
  shortLabel: string;
  returnLatLon: readonly [number, number];
  stageKey?: string;
}

export const SCENE_META_BY_ID: Record<SceneId, SceneCartridgeMeta> = {
  creation: {
    sceneId: 'creation',
    title: '创世之前 · 太初有光与六日受造',
    shortLabel: '太初六日创造 3D',
    returnLatLon: [32.2, 35.5],
  },
  moriah: {
    sceneId: 'moriah',
    title: '摩利亚山 · 耶和华以勒',
    shortLabel: '摩利亚山献以撒 3D',
    returnLatLon: [31.78, 35.23],
    stageKey: 'gen:22',
  },
  ch27: {
    sceneId: 'ch27',
    title: '别是巴 · 暗室求福与北奔哈兰',
    shortLabel: '创 27 别是巴帐棚 3D',
    returnLatLon: [31.245, 34.841],
    stageKey: 'gen:27',
  },
  ch33: {
    sceneId: 'ch33',
    title: '约旦河东平原至示剑',
    shortLabel: '创 33 雅博渡口 3D',
    returnLatLon: [32.18, 35.55],
    stageKey: 'gen:33',
  },
  exodus: {
    sceneId: 'exodus',
    title: '西奈山何烈旷野与会幕安营',
    shortLabel: '西奈山与会幕 3D',
    returnLatLon: [28.54, 33.97],
    stageKey: 'exod:19',
  },
  carmel: {
    sceneId: 'carmel',
    title: '迦密山 · 十二石坛烈火降临',
    shortLabel: '迦密山求火 3D',
    returnLatLon: [32.66, 35.09],
    stageKey: '1kgs:18',
  },
  kingdom: {
    sceneId: 'kingdom',
    title: '耶路撒冷 · 所罗门圣殿落成',
    shortLabel: '所罗门圣殿 3D',
    returnLatLon: [31.78, 35.23],
    stageKey: '1kgs:8',
  },
  galilee: {
    sceneId: 'galilee',
    title: '加利利海 · 迦百农与平静风浪',
    shortLabel: '加利利海 3D',
    returnLatLon: [32.88, 35.58],
    stageKey: 'mark:4',
  },
  calvary: {
    sceneId: 'calvary',
    title: '耶路撒冷 · 各各他与空坟墓清晨',
    shortLabel: '各各他与空坟墓 3D',
    returnLatLon: [31.78, 35.23],
    stageKey: 'luke:24',
  },
  athens: {
    sceneId: 'athens',
    title: '雅典亚略巴古 · 宣讲未识之神',
    shortLabel: '雅典亚略巴古 3D',
    returnLatLon: [37.97, 23.73],
    stageKey: 'acts:17',
  },
  patmos: {
    sceneId: 'patmos',
    title: '拔摩海岛 · 七教会书信与新约完成',
    shortLabel: '拔摩海岛与七教会 3D',
    returnLatLon: [37.31, 26.55],
    stageKey: 'rev:1',
  },
};

/** 极简首帧占位卡带（0 业务数据体积，挂载沙盘前即被真实异步卡带水合替换） */
export const INITIAL_CARTRIDGE_STUB: ChapterCartridge = {
  sceneId: 'ch33',
  bookId: 'GEN',
  bookName: '创世记',
  chapter: 33,
  title: '约旦河东平原至示剑',
  subtitle: '出毗努伊勒下河东平原 · 七拜相拥 · 疏割搭棚与示剑筑坛',
  returnLatLon: [32.18, 35.55],
  eraStage: 'stage2_patriarch_wool',
  audioUrl: 'https://media.fhl.net/unvdavid/1/1_033.mp3',
  durationSec: 180,
  bigIdea: '见神之面，见兄之面',
  landmarks: [
    {
      id: 'penuel_jabbok',
      name: '雅博渡口',
      hebrewSub: 'Penuel / Jabbok',
      wx: 0,
      wz: 0,
      elevationMeters: -210,
      certainty: 'certain',
      modernSite: 'Tulul edh-Dhahab',
      summary: '加载实景数据中…',
      biblicalAnchor: '创 32:22–33:1',
      cameraPreset: { offset: [0, 18, 28] },
    },
  ],
  jacobRoutePoints: [
    [-8, 2],
    [0, 0],
    [8, -3],
  ],
  esauSeirRoutePoints: [
    [0, 0],
    [4, 12],
  ],
  acts: [
    {
      id: 'init',
      index: 1,
      shortLabel: '加载中',
      title: '正在加载章节实景',
      versesLabel: '创 33:1–20',
      startVerse: 1,
      endVerse: 20,
      landmarkId: 'penuel_jabbok',
      tagline: '按需加载章节卡带…',
    },
  ],
  verses: [
    {
      verse: 1,
      startSec: 0,
      endSec: 10,
      text: '正在加载章节剧本…',
      actId: 'init',
      landmarkId: 'penuel_jabbok',
      sceneFact: '',
      routeProgress: 0,
    },
  ],
  studyCards: [],
};

const cartridgeCache = new Map<SceneId, ChapterCartridge>();
const cartridgeInflight = new Map<SceneId, Promise<ChapterCartridge>>();

async function importCartridgeRaw(sceneId: SceneId): Promise<ChapterCartridge> {
  switch (sceneId) {
    case 'creation':
      return (await import('./gen/creation')).CREATION_CARTRIDGE;
    case 'moriah':
      return (await import('./gen/moriah')).MORIAH_CARTRIDGE;
    case 'ch27':
      return (await import('./gen/ch27')).GEN_CH27_CARTRIDGE;
    case 'ch33':
      return (await import('./gen/ch33')).GEN_CH33_CARTRIDGE;
    case 'exodus':
      return (await import('./exodus/sinai')).EXODUS_CARTRIDGE;
    case 'carmel':
      return (await import('./kingdom/carmel')).CARMEL_CARTRIDGE;
    case 'kingdom':
      return (await import('./kingdom/temple')).KINGDOM_CARTRIDGE;
    case 'galilee':
      return (await import('./gospels/galilee')).GALILEE_CARTRIDGE;
    case 'calvary':
      return (await import('./gospels/calvary')).CALVARY_CARTRIDGE;
    case 'athens':
      return (await import('./acts/athens')).ATHENS_CARTRIDGE;
    case 'patmos':
      return (await import('./revelation/patmos')).PATMOS_CARTRIDGE;
  }
}

export function getCachedCartridge(sceneId: SceneId): ChapterCartridge | null {
  return cartridgeCache.get(sceneId) ?? null;
}

export function loadCartridge(sceneId: SceneId): Promise<ChapterCartridge> {
  const hit = cartridgeCache.get(sceneId);
  if (hit) {
    scheduleNeighborPrefetch(sceneId);
    return Promise.resolve(hit);
  }
  return fetchCartridge(sceneId).then((cart) => {
    scheduleNeighborPrefetch(sceneId);
    return cart;
  });
}

/** 纯下载+缓存，不触发预取（预取本身走这里，避免连锁把全部章节拉下来） */
function fetchCartridge(sceneId: SceneId): Promise<ChapterCartridge> {
  const hit = cartridgeCache.get(sceneId);
  if (hit) return Promise.resolve(hit);
  const inflight = cartridgeInflight.get(sceneId);
  if (inflight) return inflight;
  const p = importCartridgeRaw(sceneId)
    .then((cart) => {
      cartridgeCache.set(sceneId, cart);
      return cart;
    })
    .finally(() => {
      cartridgeInflight.delete(sceneId);
    });
  cartridgeInflight.set(sceneId, p);
  return p;
}

/**
 * 下一章秒开：当前章加载完后，浏览器空闲时预取前后相邻章卡带（只下载+解析 chunk，不挂载）。
 * 省流量模式 / 2G 不预取。
 */
const SCENE_ORDER = Object.keys(SCENE_META_BY_ID) as SceneId[];

function scheduleNeighborPrefetch(sceneId: SceneId): void {
  if (typeof window === 'undefined') return;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (conn?.saveData || /2g/.test(conn?.effectiveType ?? '')) return;
  const i = SCENE_ORDER.indexOf(sceneId);
  const neighbors = [SCENE_ORDER[i + 1], SCENE_ORDER[i - 1]].filter(
    (id): id is SceneId => !!id && !cartridgeCache.has(id) && !cartridgeInflight.has(id),
  );
  if (!neighbors.length) return;
  const run = () => neighbors.forEach((id) => void fetchCartridge(id).catch(() => {}));
  const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void })
    .requestIdleCallback;
  if (ric) ric(run, { timeout: 4000 });
  else setTimeout(run, 2000);
}

export function findNearestSceneId(lat: number, lon: number, maxDeg = 5.5): SceneId | null {
  let bestId: SceneId | null = null;
  let bestDist = Infinity;
  for (const meta of Object.values(SCENE_META_BY_ID)) {
    const [clat, clon] = meta.returnLatLon;
    const d = Math.hypot(clat - lat, clon - lon);
    if (d < bestDist) {
      bestDist = d;
      bestId = meta.sceneId;
    }
  }
  if (bestId && bestDist <= maxDeg) return bestId;
  if (lat >= 28 && lat <= 36 && lon >= 33 && lon <= 40) return 'ch33';
  return null;
}
