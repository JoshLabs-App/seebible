/**
 * 经文分幕索引按卷懒加载器（内存缓存；没有数据的卷返回 null，播放器自动降级）
 */

import { resolveAssetUrl } from '../../utils/assetUrl';
import { warmBookCastLooks } from './bookLooks';
import type { BookBeats, SceneBeat } from './types';

/** 已铺分幕索引的书卷（与 public/data/beats/ 下的文件一一对应，由 check-beats.mjs 校验） */
export const BOOKS_WITH_BEATS: readonly string[] = [
  'gen', 'exo', 'lev', 'num', 'deu',
  'josh', 'judg', 'ruth', '1sam', '2sam', '1kgs', '2kgs', '1chr', '2chr', 'ezra', 'neh', 'esth',
  'job', 'ps', 'prov', 'eccl', 'song',
  'isa', 'jer', 'lam', 'ezek', 'dan',
  'hos', 'joel', 'amos', 'obad', 'jonah', 'mic', 'nah', 'hab', 'zeph', 'hag', 'zech', 'mal',
  'matt', 'mark', 'luke', 'john', 'acts',
  'rom', '1cor', '2cor', 'gal', 'eph', 'phil', 'col', '1thess', '2thess', '1tim', '2tim', 'titus', 'phlm',
  'heb', 'jas', '1pet', '2pet', '1john', '2john', '3john', 'jude', 'rev',
];

const BOOK_ID_ALIASES: Record<string, string> = {
  exod: 'exo',
  deut: 'deu',
};

const cache = new Map<string, Promise<BookBeats | null>>();

export function loadBookBeats(bookId: string): Promise<BookBeats | null> {
  const raw = bookId.trim().toLowerCase();
  const key = BOOK_ID_ALIASES[raw] ?? raw;
  if (!BOOKS_WITH_BEATS.includes(key)) return Promise.resolve(null);
  let pending = cache.get(key);
  if (!pending) {
    pending = Promise.all([
      fetch(resolveAssetUrl(`/data/beats/${encodeURIComponent(key)}.json`))
        .then((res) => (res.ok ? (res.json() as Promise<BookBeats>) : null))
        .catch(() => null),
      warmBookCastLooks(key),
    ]).then(([data]) => data);
    cache.set(key, pending);
  }
  return pending;
}

export function findBeatIndex(beats: readonly SceneBeat[], verse: number): number {
  for (let i = 0; i < beats.length; i++) {
    if (verse >= beats[i].from && verse <= beats[i].to) return i;
  }
  return -1;
}
