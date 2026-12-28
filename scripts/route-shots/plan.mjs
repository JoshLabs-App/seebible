/**
 * 按章路线静态图（D-548）的清单与「数据指纹」：哪些章有行程、各章用哪个网址出图、这一章的路线数据现在长什么样。
 * build.mjs（出图）和 check.mjs（门禁）共用，保证「图是按现在的数据出的」只有一种算法。
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSrc } from '../../tests/_load.mjs';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
export const OUT_DIR = join(ROOT, 'public/route-shots');
export const INDEX_PATH = join(OUT_DIR, 'index.json');
/** 图宽（像素）与单张体积上限（字节）：手机 720、电脑 1440，比例 8:5 */
export const SIZES = [
  { width: 720, target: 34000, cap: 60000 },
  { width: 1440, target: 68000, cap: 120000 },
];
/** 出图画面的做法改了（留白、收起哪些图层、线宽）就加一，所有章都会重出 */
export const LOOK_VERSION = 2;

const JOURNEY_TO_APP_BOOK = { exo: 'exod', deu: 'deut' };
const SHOT_SOURCES = { '1chr': 'chronicles.ts', '2chr': 'chronicles.ts', ezra: 'postexile.ts', neh: 'postexile.ts', esth: 'postexile.ts', jer: 'prophets.ts', dan: 'prophets.ts', gen: 'genesis.ts', ruth: 'genesis.ts', lev: 'torah.ts', deut: 'torah.ts', exod: 'wilderness.ts', num: 'wilderness.ts', josh: 'conquest.ts', judg: 'conquest.ts', '1sam': 'samuel.ts', '2sam': 'samuel.ts', '1kgs': 'kings.ts', '2kgs': 'kings.ts', acts: 'acts.ts', matt: 'gospels.ts', mark: 'gospels.ts', luke: 'gospels.ts', john: 'gospels.ts' };
const isTravel = (e) => e.mode !== 'aerial_cut' && e.mode !== 'epistle_courier' && Array.isArray(e.waypoints) && e.waypoints.length >= 2;
const sha = (text) => createHash('sha256').update(text).digest('hex').slice(0, 16);

export async function buildPlan() {
  const [{ ALL_BIBLE_ROUTES, ALL_BIBLE_LANDMARKS }, { routeCoversChapter }] = await Promise.all([
    loadSrc('src/data/bibleAllRoutesData.ts'),
    loadSrc('src/data/routeChapterCoverage.ts'),
  ]);
  const landmarks = new Map(ALL_BIBLE_LANDMARKS.map((l) => [l.id, l]));
  const pack = JSON.parse(readFileSync(join(ROOT, 'public/data/packs/journey-transitions.json'), 'utf8'));
  const shotText = (file) => readFileSync(join(ROOT, 'src/data/chapterShots', file), 'utf8');
  const shared = sha(['src/data/chapterShots/corridors.ts', 'src/data/chapterShots/backdrops.ts', 'src/data/coastalLagoons.ts'].map((f) => readFileSync(join(ROOT, f), 'utf8')).join('\n'));
  const chapters = new Map();
  for (const e of pack.entries.filter(isTravel)) {
    const book = JOURNEY_TO_APP_BOOK[e.bookId] ?? e.bookId;
    const key = `${book}.${e.chapter}`;
    if (!chapters.has(key)) chapters.set(key, { key, book, chapter: e.chapter, legs: [] });
    chapters.get(key).legs.push(e);
  }
  return [...chapters.values()].map((c) => {
    c.legs.sort((a, b) => a.beatIndex - b.beatIndex);
    const routes = ALL_BIBLE_ROUTES.filter((r) => r.wayPoints.length >= 2 && routeCoversChapter(r.bookTag, c.book, c.chapter));
    const placeIds = [...new Set(c.legs.flatMap((l) => [l.fromPlaceId, l.toPlaceId]).filter(Boolean))];
    const hash = sha(JSON.stringify([
      LOOK_VERSION,
      c.legs.map((l) => [l.id, l.mode, l.fromPlaceId, l.toPlaceId, l.waypoints]),
      routes.map((r) => [r.id, r.shortLabel, r.wayPoints]),
      placeIds.map((id) => { const l = landmarks.get(id); return l ? [id, l.name, l.lat, l.lon] : [id]; }),
      SHOT_SOURCES[c.book] ? sha(shotText(SHOT_SOURCES[c.book]) + shotText('shotPlanner.ts')) : null,
      // 事项 45：共用的陆路走廊、补的整条背景、潟湖与两河下游水面轮廓改了，所有章的图都要重出
      shared,
    ]));
    return {
      key: c.key, book: c.book, chapter: c.chapter,
      /** 出图和点进去都用它：本章第一段行程的 id */
      route: c.legs[0].id,
      namedRoutes: routes.map((r) => r.id),
      hash,
      files: Object.fromEntries(SIZES.map((s) => [s.width, `${c.book}-${c.chapter}-${s.width}.webp`])),
    };
  });
}
