/**
 * 01AskBible 全量 104 位圣经人物图鉴索引（外置按需加载，数据位于 /data/packs/askbible-figures.json）
 * 每位人物均绑定所属圣经书卷 ID（对应 bibleBooks66.ts），点选即可直飞该书卷地理舞台与 4K 地球实景。
 */

import { fetchPackJson, peekCachedPackJson } from '../utils/assetUrl';

export interface AskBibleFigureScriptureRef {
  ref: string;
  bookId: string;
  chapter: number;
  verseStart?: number;
  verseEnd?: number;
  note: string;
}

export interface AskBibleFigureEntry {
  id: string;
  slug?: string;
  aliases?: string[];
  name: string;
  englishName: string;
  role: string;
  importance: string;
  period: string;
  lifespan: string;
  primaryBookId: string;
  bookIds: string[];
  personality: string;
  summary: string;
  scriptureRefs?: AskBibleFigureScriptureRef[];
}

const PACK_PATH = '/data/packs/askbible-figures.json';

let figuresCache: AskBibleFigureEntry[] | null = null;
let figureByIdMap: Map<string, AskBibleFigureEntry> | null = null;

function ensureMap(list: AskBibleFigureEntry[]): Map<string, AskBibleFigureEntry> {
  figuresCache = list;
  if (!figureByIdMap) {
    figureByIdMap = new Map(list.map((f) => [f.id, f]));
  }
  return figureByIdMap;
}

export async function loadAskBibleFigures(): Promise<AskBibleFigureEntry[]> {
  if (figuresCache) return figuresCache;
  const list = await fetchPackJson<AskBibleFigureEntry[]>(PACK_PATH);
  ensureMap(list);
  return list;
}

export function getAskBibleFigureById(id: string): AskBibleFigureEntry | undefined {
  if (!figureByIdMap) {
    const cached = peekCachedPackJson<AskBibleFigureEntry[]>(PACK_PATH);
    if (cached) ensureMap(cached);
  }
  return figureByIdMap?.get(id);
}

/**
 * 安全匹配 AskBible 人物条目：
 * 优先按精确 figureId；若无 figureId，仅在主名或别名一致且 bookIds 包含当前书卷时才命中，防同名错认。
 */
export function findAskBibleFigure(opts: {
  figureId?: string;
  zhName?: string;
  bookId?: string;
}): AskBibleFigureEntry | undefined {
  if (opts.figureId) {
    const exact = getAskBibleFigureById(opts.figureId);
    if (exact) return exact;
  }
  if (!opts.zhName || !opts.bookId || !figuresCache) return undefined;
  const zh = opts.zhName.trim();
  return figuresCache.find(
    (f) =>
      f.bookIds.includes(opts.bookId!) &&
      (f.name === zh || Boolean(f.aliases?.includes(zh))),
  );
}
