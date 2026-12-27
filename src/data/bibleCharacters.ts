/**
 * 圣经人物馆核心数据（O-4：选一人走完一生 + 同代人物图谱 + 救赎家谱）
 * 外置按需加载，完整足迹数据位于 /data/packs/bible-characters.json。
 */

import type { ArchaeologicalCertainty, SceneId } from '../cartridges/types';
import { fetchPackJson, peekCachedPackJson } from '../utils/assetUrl';
import type { BibleEraId } from './bibleWorldTypes';

export interface BibleCharacterStop {
  order: number;
  placeName: string;
  lat: number;
  lon: number;
  bookRef: string;
  eventTitle: string;
  detail: string;
  /** 该站期间所写诗篇、先知书或书信注释 */
  writtenNote?: string;
}

export interface BibleCharacterSpec {
  id: string;
  name: string;
  title: string;
  eraId: BibleEraId;
  yearSpan: string;
  certainty: ArchaeologicalCertainty;
  testament: 'ot' | 'nt';
  summary: string;
  keyVerse: string;
  /** 所写经卷或诗篇 */
  writtenBooks: string[];
  /** 同代人物 ID 数组 */
  contemporaryIds: string[];
  /** 救赎家谱父节点 ID */
  lineageParentId?: string;
  /** 救赎家谱子节点 ID 数组 */
  lineageChildIds?: string[];
  /** 关联 3D 实景卡带 ID */
  sceneId?: SceneId;
  /** 3–6 个实测经纬度人生足迹站 */
  stops: BibleCharacterStop[];
}

interface BibleCharactersPackPayload {
  characters: BibleCharacterSpec[];
  redemptionLineageIds: string[];
}

const PACK_PATH = '/data/packs/bible-characters.json';
const EXTENDED_PACK_PATH = '/data/packs/bible-characters-extended.json';

/** 救赎家谱核心主线节点 ID（创世亚当至道成肉身主耶稣） */
export const REDEMPTION_LINEAGE_IDS: string[] = [
  'adam',
  'noah',
  'shem',
  'abraham',
  'isaac',
  'jacob',
  'judah',
  'boaz',
  'david',
  'solomon',
  'zerubbabel',
  'jesus',
];

let charactersCache: BibleCharacterSpec[] | null = null;
let characterByIdMap: Map<string, BibleCharacterSpec> | null = null;
let allCharactersCache: BibleCharacterSpec[] | null = null;
let allCharactersByIdMap: Map<string, BibleCharacterSpec> | null = null;

function ensureCache(list: BibleCharacterSpec[]): BibleCharacterSpec[] {
  charactersCache = list;
  if (!characterByIdMap) {
    characterByIdMap = new Map(list.map((c) => [c.id, c]));
  }
  return list;
}

export async function loadBibleCharacters(): Promise<BibleCharacterSpec[]> {
  if (charactersCache) return charactersCache;
  const payload = await fetchPackJson<BibleCharactersPackPayload>(PACK_PATH);
  return ensureCache(payload.characters);
}

/** 加载全量 104 位足迹人物（30 核心 + 74 扩展）；扩展包缺失时优雅降级返回核心 30 位 */
export async function loadAllBibleCharacters(): Promise<BibleCharacterSpec[]> {
  if (allCharactersCache) return allCharactersCache;
  const core = await loadBibleCharacters();
  let extra: BibleCharacterSpec[] = [];
  try {
    const extPayload = await fetchPackJson<{ characters: BibleCharacterSpec[] }>(EXTENDED_PACK_PATH);
    if (Array.isArray(extPayload?.characters)) extra = extPayload.characters;
  } catch {
    extra = [];
  }
  const merged = new Map<string, BibleCharacterSpec>();
  for (const c of core) merged.set(c.id, c);
  for (const c of extra) {
    if (!merged.has(c.id)) merged.set(c.id, c);
  }
  allCharactersCache = [...merged.values()];
  allCharactersByIdMap = merged;
  return allCharactersCache;
}

export function getBibleCharacterById(id: string): BibleCharacterSpec | undefined {
  if (!characterByIdMap) {
    const cached = peekCachedPackJson<BibleCharactersPackPayload>(PACK_PATH);
    if (cached) ensureCache(cached.characters);
  }
  return allCharactersByIdMap?.get(id) ?? characterByIdMap?.get(id);
}

/**
 * 安全匹配圣经人物足迹与神学尊称/金句条目：
 * 优先按 id / footprintId 精确匹配；按中文名匹配时校验新旧约或时代/足迹出处，防止跨时代同名错认。
 */
export function findBibleCharacter(opts: {
  id?: string;
  footprintId?: string;
  zhName?: string;
  bookTestament?: 'ot' | 'nt';
  bookShortName?: string;
  bookName?: string;
}): BibleCharacterSpec | undefined {
  const candidates = [opts.footprintId, opts.id].filter((x): x is string => Boolean(x));
  for (const cid of candidates) {
    const hit = allCharactersByIdMap?.get(cid) ?? getBibleCharacterById(cid);
    if (hit) return hit;
  }
  const list = allCharactersCache ?? charactersCache;
  if (!opts.zhName || !list) return undefined;
  const zh = opts.zhName.trim();
  const byName = list.filter((c) => c.name === zh);
  if (byName.length === 0) return undefined;
  if (byName.length === 1) {
    const only = byName[0];
    if (opts.bookTestament && only.testament !== opts.bookTestament) return undefined;
    return only;
  }
  return byName.find((c) => {
    if (opts.bookTestament && c.testament !== opts.bookTestament) return false;
    if (opts.bookName && c.writtenBooks.some((w) => w.includes(opts.bookName!))) return true;
    if (opts.bookShortName && c.stops.some((s) => s.bookRef.startsWith(opts.bookShortName!))) return true;
    return false;
  });
}
