/**
 * 按章运镜数据入口（D-539）：哪几卷有数据、按需取。
 * 新增一卷只在 LOADERS 里加一行。
 */
import { chapterShotCustom } from './custom';
import type { BookShots } from './types';

/** 诗歌、智慧书、书信：没有行程，只停在作者或收信人所在地，26 卷共用一份数据 */
const STATIONARY_BOOKS = [
  'job', 'ps', 'prov', 'eccl', 'song', 'rom', '1cor', '2cor', 'gal', 'eph', 'phil', 'col', '1thess', '2thess',
  '1tim', '2tim', 'titus', 'phlm', 'heb', 'jas', '1pet', '2pet', '1john', '2john', '3john', 'jude',
];

/** 先知书 17 卷与启示录：大多不画路线，停在先知所在地或事件地；耶利米书、但以理书有被掳和逃难的线 */
const PROPHET_BOOKS = ['isa', 'jer', 'lam', 'ezek', 'dan', 'hos', 'joel', 'amos', 'obad', 'jonah', 'mic', 'nah', 'hab', 'zeph', 'hag', 'zech', 'mal', 'rev'];

const LOADERS: Record<string, () => Promise<BookShots>> = {
  exod: () => import('./wilderness').then((m) => m.EXOD_SHOTS),
  num: () => import('./wilderness').then((m) => m.NUM_SHOTS),
  josh: () => import('./conquest').then((m) => m.JOSH_SHOTS),
  judg: () => import('./conquest').then((m) => m.JUDG_SHOTS),
  '1sam': () => import('./samuel').then((m) => m.SAM1_SHOTS),
  '2sam': () => import('./samuel').then((m) => m.SAM2_SHOTS),
  '1kgs': () => import('./kings').then((m) => m.KGS1_SHOTS),
  '2kgs': () => import('./kings').then((m) => m.KGS2_SHOTS),
  gen: () => import('./genesis').then((m) => m.GEN_SHOTS),
  ruth: () => import('./genesis').then((m) => m.RUTH_SHOTS),
  lev: () => import('./torah').then((m) => m.LEV_SHOTS),
  deut: () => import('./torah').then((m) => m.DEUT_SHOTS),
  '1chr': () => import('./chronicles').then((m) => m.CHR1_SHOTS),
  '2chr': () => import('./chronicles').then((m) => m.CHR2_SHOTS),
  ezra: () => import('./postexile').then((m) => m.EZRA_SHOTS),
  neh: () => import('./postexile').then((m) => m.NEH_SHOTS),
  esth: () => import('./postexile').then((m) => m.ESTH_SHOTS),
  matt: () => import('./gospels').then((m) => m.MATT_SHOTS),
  mark: () => import('./gospels').then((m) => m.MARK_SHOTS),
  luke: () => import('./gospels').then((m) => m.LUKE_SHOTS),
  john: () => import('./gospels').then((m) => m.JOHN_SHOTS),
  acts: () => import('./acts').then((m) => m.ACTS_SHOTS),
  ...Object.fromEntries(PROPHET_BOOKS.map((id) => [id, () => import('./prophets').then((m) => m.PROPHET_SHOTS[id])])),
  ...Object.fromEntries(STATIONARY_BOOKS.map((id) => [id, () => import('./stationary').then((m) => m.STATIONARY_SHOTS[id])])),
};

const cache = new Map<string, BookShots>();

/** 这一章的镜头归谁：shot 通用按章运镜；voyage 航行分幕（单章定制，镜头交回分幕）；null 本卷没有数据 */
export const chapterShotMode = (bookId: string, chapter: number): 'shot' | 'voyage' | null =>
  bookId in LOADERS ? (chapterShotCustom(bookId, chapter)?.voyage ? 'voyage' : 'shot') : null;

export const getChapterShots = (bookId: string): BookShots | null => cache.get(bookId) ?? null;

export async function loadChapterShots(bookId: string): Promise<BookShots | null> {
  const hit = cache.get(bookId);
  if (hit) return hit;
  const loader = LOADERS[bookId];
  if (!loader) return null;
  const shots = await loader();
  cache.set(bookId, shots);
  return shots;
}
