/**
 * 看到 · 圣经世界（SeeBible · 3D Bible Atlas）与 AskBible.me 双向联动桥接层
 * - 统一品牌常量（kd.askbible.me）
 * - URL 深链参数解析（?book=GEN&ch=33&from=askbible&return=...&audio=muted）
 * - 书卷章节 -> 3D 实景 / 4K 圣经全图路由解析
 * - 直连 AskBible 公开 CORS 经文接口与和合本整章真人朗读音源
 */

import type { SceneId } from '../cartridges/types';
import { BIBLE_BOOKS_66, type BibleBookSpec } from '../data/bibleBooks66';
import type { BibleEraId } from '../data/bibleWorldTypes';

export const BRAND_META = {
  zhShort: '看到',
  zhFull: '看到 · 圣经世界',
  enName: 'SeeBible',
  enSubtitle: '3D Bible Atlas',
  domain: 'kd.askbible.me',
  url: 'https://kd.askbible.me/',
  askBibleOrigin: 'https://askbible.me',
  /** AskBible 现行读经页所在源：askbible.me/read/* 会 301 到这里，内嵌直接打这里省一次跳转 */
  askBibleReaderOrigin: 'https://xd.askbible.me',
} as const;

/** 消息 / 内嵌源白名单：askbible.me 及其子域（https） */
export function isAskBibleOrigin(origin: string | null | undefined): boolean {
  if (!origin) return false;
  try {
    const u = new URL(origin);
    return (
      u.protocol === 'https:' &&
      (u.hostname === 'askbible.me' || u.hostname.endsWith('.askbible.me'))
    );
  } catch {
    return false;
  }
}

export interface DeepLinkIntent {
  bookId: string | null;
  chapter: number | null;
  sceneId: SceneId | null;
  eraId: BibleEraId | null;
  routeId: string | null;
  landmarkId: string | null;
  fromAskBible: boolean;
  embed: boolean;
  hideTopHud: boolean;
  embedBottomOffset: number;
  embedTopOffset: number;
  returnUrl: string | null;
  ref: string | null;
  lang: 'zh-CN' | 'zh-TW' | 'en';
  audioMuted: boolean;
}

const VALID_SCENE_IDS = new Set<SceneId>([
  'creation',
  'ch33',
  'exodus',
  'kingdom',
  'galilee',
  'athens',
  'patmos',
  'moriah',
  'carmel',
  'calvary',
]);

const VALID_ERA_IDS = new Set<BibleEraId>([
  'genesis',
  'exodus_conquest',
  'kingdom_exile',
  'gospels',
  'acts_paul',
  'revelation',
]);

/** 精确书卷章节 -> 3D 实景卡带映射（与 gen-chapter-index.mjs 保持唯一真源对齐） */
export const CHAPTER_3D_SCENE_MAP: Record<string, Record<number, SceneId>> = {
  gen: { 1: 'creation', 22: 'moriah', 32: 'ch33', 33: 'ch33' },
  exo: { 14: 'exodus', 19: 'exodus', 20: 'exodus', 40: 'exodus' },
  '1ki': { 6: 'kingdom', 7: 'kingdom', 8: 'kingdom', 18: 'carmel' },
  mat: { 4: 'galilee', 5: 'galilee', 8: 'galilee' },
  mrk: { 4: 'galilee' },
  luk: { 23: 'calvary', 24: 'calvary' },
  jhn: { 19: 'calvary', 20: 'calvary' },
  act: { 17: 'athens' },
  rev: { 1: 'patmos', 2: 'patmos', 3: 'patmos', 21: 'patmos' },
};

const BOOK_BY_ID = new Map<string, BibleBookSpec>(
  BIBLE_BOOKS_66.map((b) => [b.id.toLowerCase(), b]),
);

export function findBookSpec(bookId: string | null | undefined): BibleBookSpec | null {
  if (!bookId) return null;
  return BOOK_BY_ID.get(bookId.trim().toLowerCase()) ?? null;
}

const BOOK_ID_TO_USFM: Record<string, string> = {
  gen: 'GEN',
  exod: 'EXO',
  exo: 'EXO',
  lev: 'LEV',
  num: 'NUM',
  deut: 'DEU',
  josh: 'JOS',
  judg: 'JDG',
  ruth: 'RUT',
  '1sam': '1SA',
  '2sam': '2SA',
  '1kgs': '1KI',
  '1ki': '1KI',
  '2kgs': '2KI',
  '1chr': '1CH',
  '2chr': '2CH',
  ezra: 'EZR',
  neh: 'NEH',
  esth: 'EST',
  job: 'JOB',
  ps: 'PSA',
  prov: 'PRO',
  eccl: 'ECC',
  song: 'SNG',
  isa: 'ISA',
  jer: 'JER',
  lam: 'LAM',
  ezek: 'EZK',
  dan: 'DAN',
  hos: 'HOS',
  joel: 'JOL',
  amos: 'AMO',
  obad: 'OBA',
  jonah: 'JON',
  mic: 'MIC',
  nah: 'NAM',
  hab: 'HAB',
  zeph: 'ZEP',
  hag: 'HAG',
  zech: 'ZEC',
  mal: 'MAL',
  matt: 'MAT',
  mat: 'MAT',
  mark: 'MRK',
  mrk: 'MRK',
  luke: 'LUK',
  luk: 'LUK',
  john: 'JHN',
  jhn: 'JHN',
  acts: 'ACT',
  act: 'ACT',
  rom: 'ROM',
  '1cor': '1CO',
  '2cor': '2CO',
  gal: 'GAL',
  eph: 'EPH',
  phil: 'PHP',
  col: 'COL',
  '1thess': '1TH',
  '2thess': '2TH',
  '1tim': '1TI',
  '2tim': '2TI',
  titus: 'TIT',
  phlm: 'PHM',
  heb: 'HEB',
  jas: 'JAS',
  '1pet': '1PE',
  '2pet': '2PE',
  '1john': '1JN',
  '2john': '2JN',
  '3john': '3JN',
  jude: 'JUD',
  rev: 'REV',
};

export function toUsfmCode(bookId: string): string {
  const key = bookId.trim().toLowerCase();
  return BOOK_ID_TO_USFM[key] ?? bookId.trim().toUpperCase();
}

const SCENE_BOOK_ID_ALIASES: Record<string, string> = {
  exod: 'exo',
  '1kgs': '1ki',
  matt: 'mat',
  mark: 'mrk',
  luke: 'luk',
  john: 'jhn',
  acts: 'act',
};

export function resolveSceneForBookChapter(
  bookId: string | null | undefined,
  chapter: number | null | undefined,
): SceneId | null {
  if (!bookId) return null;
  const rawKey = bookId.trim().toLowerCase();
  const key = SCENE_BOOK_ID_ALIASES[rawKey] ?? rawKey;
  const map = CHAPTER_3D_SCENE_MAP[key];
  if (!map || !chapter || !Number.isInteger(chapter)) return null;
  return map[chapter] ?? null;
}

function sanitizeReturnUrl(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (
      u.hostname === 'askbible.me' ||
      u.hostname.endsWith('.askbible.me') ||
      u.hostname === 'localhost' ||
      u.hostname === '127.0.0.1'
    ) {
      return u.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function parseDeepLinkParams(search: string): DeepLinkIntent {
  const params = new URLSearchParams(search || '');
  const rawBook = params.get('book') ?? params.get('b');
  const rawCh = params.get('ch') ?? params.get('chapter');
  const rawScene = params.get('scene')?.trim().toLowerCase() ?? '';
  const rawEra = params.get('era')?.trim().toLowerCase() ?? '';
  const rawFrom = params.get('from')?.trim().toLowerCase() ?? '';
  const rawEmbed = params.get('embed')?.trim().toLowerCase() ?? '';
  const rawHud = params.get('hud')?.trim().toLowerCase() ?? '';
  const rawBottomOffset = Number(params.get('bottomOffset') ?? '0');
  const rawTopOffset = Number(params.get('topOffset') ?? '0');
  const rawLang = params.get('lang')?.trim() ?? '';
  const rawAudio = params.get('audio')?.trim().toLowerCase() ?? '';
  const embed = rawEmbed === '1' || rawEmbed === 'true';
  const hideTopHud = rawHud === '0' || rawHud === 'false';
  const embedBottomOffset =
    Number.isFinite(rawBottomOffset) && rawBottomOffset > 0
      ? Math.min(320, Math.round(rawBottomOffset))
      : 0;
  const embedTopOffset =
    Number.isFinite(rawTopOffset) && rawTopOffset > 0
      ? Math.min(120, Math.round(rawTopOffset))
      : 0;

  const parsedCh = rawCh ? Number.parseInt(rawCh, 10) : NaN;
  const chapter = Number.isInteger(parsedCh) && parsedCh > 0 ? parsedCh : null;

  const bookSpec = findBookSpec(rawBook);
  const sceneId = VALID_SCENE_IDS.has(rawScene as SceneId) ? (rawScene as SceneId) : null;
  const eraId = VALID_ERA_IDS.has(rawEra as BibleEraId) ? (rawEra as BibleEraId) : null;

  let lang: 'zh-CN' | 'zh-TW' | 'en' = 'en';
  if (rawLang === 'zh-TW' || rawLang === 'zh-Hant') lang = 'zh-TW';
  else if (rawLang === 'zh-CN' || rawLang === 'zh' || rawLang.startsWith('zh-')) lang = 'zh-CN';
  else if (rawLang === 'en' || rawLang.startsWith('en-')) lang = 'en';

  return {
    bookId: bookSpec ? bookSpec.id : null,
    chapter,
    sceneId,
    eraId,
    routeId: params.get('route')?.trim() || null,
    landmarkId: params.get('landmark')?.trim() || null,
    fromAskBible: rawFrom === 'askbible',
    embed,
    hideTopHud,
    embedBottomOffset,
    embedTopOffset,
    returnUrl: sanitizeReturnUrl(params.get('return')),
    ref: params.get('ref')?.trim() || null,
    lang,
    audioMuted: embed || rawAudio === 'muted' || rawAudio === '0',
  };
}

export function buildAskBibleReadUrl(
  bookId: string,
  chapter: number,
  lang?: 'zh-CN' | 'zh-TW' | 'en',
): string {
  const upper = toUsfmCode(bookId);
  const safeCh = Math.max(1, Math.floor(chapter || 1));
  const base = `${BRAND_META.askBibleOrigin}/read/${encodeURIComponent(upper)}/${safeCh}`;
  if (lang === 'en' || lang === 'zh-TW') {
    return `${base}?lang=${encodeURIComponent(lang)}`;
  }
  return base;
}

/** reader：现行读经页（xd.askbible.me/web/read）；legacy：旧入口（askbible.me/read，会跳转），作备用 */
export type AskBibleEmbedVariant = 'reader' | 'legacy';

export function buildAskBibleEmbedReadUrl(
  bookId: string,
  chapter: number,
  opts?: { bottomOffset?: number; theme?: 'light' | 'dark'; variant?: AskBibleEmbedVariant },
): string {
  const upper = toUsfmCode(bookId);
  const safeCh = Math.max(1, Math.floor(chapter || 1));
  const params = new URLSearchParams({ embed: '1' });
  if (typeof opts?.bottomOffset === 'number' && Number.isFinite(opts.bottomOffset)) {
    params.set('bottomOffset', String(Math.max(0, Math.min(160, Math.round(opts.bottomOffset)))));
  }
  if (opts?.theme === 'dark' || opts?.theme === 'light') {
    params.set('theme', opts.theme);
  }
  const base =
    opts?.variant === 'legacy'
      ? `${BRAND_META.askBibleOrigin}/read`
      : `${BRAND_META.askBibleReaderOrigin}/web/read`;
  return `${base}/${encodeURIComponent(upper)}/${safeCh}?${params.toString()}`;
}

const BOOKS_BY_SHORT_DESC = [...BIBLE_BOOKS_66].sort(
  (a, b) => b.shortName.length - a.shortName.length,
);

/** 从「书 8 · 24」「撒上 17:4」等简短经文引用解析书卷与章号，匹配不到返回 null */
export function tryParseScriptureRef(raw?: string | null): { bookId: string; chapter: number } | null {
  if (!raw) return null;
  const cleaned = raw.trim();
  if (!cleaned) return null;
  for (const book of BOOKS_BY_SHORT_DESC) {
    if (cleaned.startsWith(book.shortName)) {
      const rest = cleaned.slice(book.shortName.length).trim();
      const m = rest.match(/^(\d+)/);
      const rawChap = m ? Number.parseInt(m[1], 10) : 1;
      const chapter = Math.max(1, Math.min(book.chapters, Number.isFinite(rawChap) ? rawChap : 1));
      return { bookId: book.id, chapter };
    }
  }
  return null;
}

/**
 * 与 AskBible lib/bible/cuv-chapter-audio.ts 同源的和合本整章真人朗读音源
 */
export function buildCuvChapterAudioUrl(bookId: string, chapter: number): string {
  const book = findBookSpec(bookId);
  if (!book || !Number.isInteger(chapter) || chapter < 1) return '';
  const bid = book.canonOrder;
  return `https://media.fhl.net/unvdavid/${bid}/${bid}_${String(chapter).padStart(3, '0')}.mp3`;
}

export interface AskBibleVerseRow {
  verse: number;
  text: string;
}

import { GEN1_VERSES_CUV } from '../data/gen1Verses';

const scriptureBookCache = new Map<string, Promise<Record<string, AskBibleVerseRow[]> | null>>();

/**
 * 从 AskBible 公开 CORS 静态接口按卷拉取和合本经文（创 1 直出内置快照，其余按卷缓存）
 */
export async function fetchAskBibleChapterVerses(
  bookId: string,
  chapter: number,
): Promise<AskBibleVerseRow[] | null> {
  const upper = toUsfmCode(bookId);
  if (!upper || !Number.isInteger(chapter) || chapter < 1) return null;
  if (upper === 'GEN' && chapter === 1) {
    return [...GEN1_VERSES_CUV];
  }

  let pending = scriptureBookCache.get(upper);
  if (!pending) {
    pending = fetch(`${BRAND_META.askBibleOrigin}/scripture/cuv-simp/${encodeURIComponent(upper)}.json`)
      .then((res) => (res.ok ? res.json() : null))
      .then((raw) => {
        if (!raw || typeof raw !== 'object') return null;
        const chapters: Record<string, AskBibleVerseRow[]> = {};
        const src =
          (raw as { c?: Record<string, unknown>; chapters?: Record<string, unknown> }).c ??
          (raw as { chapters?: Record<string, unknown> }).chapters ??
          raw;
        for (const [chKey, val] of Object.entries(src as Record<string, unknown>)) {
          if (Array.isArray(val)) {
            const rows: AskBibleVerseRow[] = [];
            for (let idx = 0; idx < val.length; idx++) {
              const item = val[idx];
              if (typeof item === 'string') {
                // 没有注脚的节是纯字符串，节号即数组下标 + 1
                const t = item.trim();
                if (t) rows.push({ verse: idx + 1, text: t });
              } else if (Array.isArray(item) && item.length >= 2) {
                const v = Number(item[0]);
                const t = String(item[1] ?? '').trim();
                if (Number.isInteger(v) && t) rows.push({ verse: v, text: t });
              } else if (item && typeof item === 'object') {
                const obj = item as { verse?: number; v?: number; text?: string; t?: string };
                const v = Number(obj.verse ?? obj.v ?? idx + 1);
                const t = String(obj.text ?? obj.t ?? '').trim();
                if (Number.isInteger(v) && t) rows.push({ verse: v, text: t });
              }
            }
            if (rows.length > 0) chapters[chKey] = rows;
          }
        }
        return chapters;
      })
      .catch(() => null);
    scriptureBookCache.set(upper, pending);
  }

  const bookMap = await pending;
  if (!bookMap) return null;
  return bookMap[String(chapter)] ?? null;
}
