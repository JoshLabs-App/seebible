/**
 * 诗歌、智慧书、书信按章运镜数据（O-69 铺开最后一批，2026-12-21，D-557）。
 * 这些书卷没有行程：镜头停在作者或收信人所在地，不画路线（JOSHUA 2026-12-20：如罗马书停罗马）。
 * 取法：书信里点名了收信地的停收信地（basis: recipient）；没点名收信地的停作者所在地（basis: author）；
 * 经文没写、按传统或上下文取的标 approx（示意点），逐卷登记在 docs/CHAPTER-SHOTS.md「诗歌、智慧书、书信」。
 */
import type { BookShots, ChapterShot, ShotStop } from './types';

const s = (name: string, lat: number, lon: number, ref: string, placeId?: string, approx?: boolean): ShotStop => ({
  name, lat, lon, ref, ...(placeId ? { placeId } : {}), ...(approx ? { approx } : {}),
});
type Basis = ChapterShot['basis'];
/** 全卷每一章都停同一处；个别章另有地点的用 overrides 改 */
const still = (bookId: string, chapters: number, at: ShotStop, basis: Basis, overrides: Record<number, ChapterShot> = {}): BookShots => ({
  bookId,
  journeys: {},
  chapters: Object.fromEntries(Array.from({ length: chapters }, (_, i) => [i + 1, overrides[i + 1] ?? { at, basis }])),
});

const ROME = (ref: string, name = '罗马', approx = false) => s(name, 41.8925, 12.4853, ref, 'ap_rome', approx);
const CORINTH = (ref: string) => s('哥林多', 37.9056, 22.8789, ref, 'ap_corinth');
const EPHESUS = (ref: string, approx = false) => s('以弗所', 37.9411, 27.3414, ref, 'ap_ephesus', approx);
const PHILIPPI = (ref: string) => s('腓立比', 41.0131, 24.2869, ref, 'ap_philippi');
const COLOSSAE = (ref: string, approx = false) => s('歌罗西', 37.787, 29.262, ref, undefined, approx);
const THESSALONICA = (ref: string) => s('帖撒罗尼迦', 40.6401, 22.9444, ref, 'ap_thessalonica');
const GALATIA = (ref: string) => s('加拉太', 37.8716, 32.4846, ref, 'ap_iconium', true);
const CRETE = (ref: string) => s('革哩底', 35.063, 24.947, ref, undefined, true);
const JERUSALEM_NT = (ref: string) => s('耶路撒冷', 31.7767, 35.2345, ref, 'ap_jerusalem', true);
const JERUSALEM = (ref: string, approx = true) => s('耶路撒冷', 31.778, 35.235, ref, 'ke_jerusalem_temple', approx);
const UZ = (ref: string) => s('乌斯地', 30.35, 35.45, ref, 'gen_seir', true);

// ───────────────────────── 诗歌、智慧书 ─────────────────────────
const JOB_SHOTS = still('job', 42, UZ('伯 1:1'), 'event');
const PS_SHOTS = still('ps', 150, JERUSALEM('诗 2:6'), 'author', {
  63: { at: s('犹大旷野', 31.456, 35.388, '诗 63:1（题注）', 'ke_engedi', true), basis: 'author' },
  122: { at: JERUSALEM('诗 122:2', false), basis: 'author' },
  125: { at: JERUSALEM('诗 125:2', false), basis: 'author' },
  128: { at: JERUSALEM('诗 128:5', false), basis: 'author' },
  137: { at: s('巴比伦河边', 32.542, 44.421, '诗 137:1', 'ke_babylon'), basis: 'author' },
});
const PROV_SHOTS = still('prov', 31, JERUSALEM('箴 1:1'), 'author');
const ECCL_SHOTS = still('eccl', 12, JERUSALEM('传 1:1', false), 'author');
const SONG_SHOTS = still('song', 8, JERUSALEM('歌 1:5'), 'author');

// ───────────────────────── 书信 ─────────────────────────
export const STATIONARY_SHOTS: Record<string, BookShots> = {
  job: JOB_SHOTS, ps: PS_SHOTS, prov: PROV_SHOTS, eccl: ECCL_SHOTS, song: SONG_SHOTS,
  rom: still('rom', 16, ROME('罗 1:7'), 'recipient'),
  '1cor': still('1cor', 16, CORINTH('林前 1:2'), 'recipient'),
  '2cor': still('2cor', 13, CORINTH('林后 1:1'), 'recipient'),
  gal: still('gal', 6, GALATIA('加 1:2'), 'recipient'),
  eph: still('eph', 6, EPHESUS('弗 1:1'), 'recipient'),
  phil: still('phil', 4, PHILIPPI('腓 1:1'), 'recipient'),
  col: still('col', 4, COLOSSAE('西 1:2'), 'recipient'),
  '1thess': still('1thess', 5, THESSALONICA('帖前 1:1'), 'recipient'),
  '2thess': still('2thess', 3, THESSALONICA('帖后 1:1'), 'recipient'),
  '1tim': still('1tim', 6, EPHESUS('提前 1:3'), 'recipient'),
  '2tim': still('2tim', 4, ROME('提后 1:17'), 'author'),
  titus: still('titus', 3, CRETE('多 1:5'), 'recipient'),
  phlm: still('phlm', 1, COLOSSAE('门 1:1–2', true), 'recipient'),
  heb: still('heb', 13, JERUSALEM_NT('来 13:24'), 'recipient'),
  jas: still('jas', 5, JERUSALEM_NT('雅 1:1'), 'author'),
  '1pet': still('1pet', 5, ROME('彼前 5:13', '巴比伦（多指罗马）', true), 'author'),
  '2pet': still('2pet', 3, ROME('彼后 1:14', '罗马', true), 'author'),
  '1john': still('1john', 5, EPHESUS('约一 1:4', true), 'author'),
  '2john': still('2john', 1, EPHESUS('约二 1:1', true), 'author'),
  '3john': still('3john', 1, EPHESUS('约三 1:1', true), 'author'),
  jude: still('jude', 1, JERUSALEM_NT('犹 1:1'), 'author'),
};
