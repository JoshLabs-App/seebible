/**
 * 历代志上下按章运镜数据（O-69 铺开收尾第二批，2026-12-21，D-557）。
 * 每章的落点和每一站都挂经文出处；位置没有定论、经文只写到地区的站标 approx（示意点），
 * 逐条登记在 docs/CHAPTER-SHOTS.md「历代志上下：拿不准与没画的」。经文没点名的行程不画。
 */
import { EUPHRATES_ROAD, TO_HAMATH, ridge } from './corridors';
import type { BookShots, ChapterShot, ShotJourney, ShotStop, ShotVia } from './types';

const s = (name: string, lat: number, lon: number, ref: string, placeId?: string, approx?: boolean): ShotStop => ({
  name, lat, lon, ref, ...(placeId ? { placeId } : {}), ...(approx ? { approx } : {}),
});
const v = (lat: number, lon: number): ShotVia => ({ via: true, lat, lon });
const at = (stop: ShotStop, journey?: ChapterShot['journey']): ChapterShot => ({
  at: stop, basis: 'event', ...(journey ? { journey } : {}),
});
const book = (bookId: string, journeys: ShotJourney[], chapters: Record<number, ChapterShot>): BookShots => ({
  bookId, journeys: Object.fromEntries(journeys.map((j) => [j.id, j])), chapters,
});
/** 一批章落在同一处 */
const same = (from: number, to: number, shot: ChapterShot): Record<number, ChapterShot> =>
  Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [from + i, shot]));

const JERUSALEM = (ref: string, name = '耶路撒冷') => s(name, 31.778, 35.235, ref, 'ke_jerusalem_temple');
const GIBEON = (ref: string) => s('基遍', 31.85, 35.18, ref, 'ex_gibeon');
const SHECHEM = (ref: string) => s('示剑', 32.2137, 35.2818, ref, 'ex_shechem_ebal');
const GILBOA = (ref: string) => s('基利波山', 32.4, 35.4, ref, 'ke_gilboa');
const SAMARIA = (ref: string) => s('撒玛利亚', 32.276, 35.195, ref, 'ke_samaria');
const MEGIDDO = (ref: string) => s('米吉多', 32.585, 35.185, ref, 'ex_megiddo');
const TEKOA = (ref: string) => s('提哥亚', 31.64, 35.23, ref, 'ke_tekoa');
const BABYLON = (ref: string) => s('巴比伦', 32.542, 44.421, ref, 'ke_babylon');
const ZIKLAG = (ref: string) => s('洗革拉', 31.38, 34.7, ref, 'ke_ziklag');
const KIRIATH_JEARIM = (ref: string) => s('基列耶琳', 31.8, 35.1, ref, 'ex_kiriath_jearim');
const RAMOTH = (ref: string) => s('基列的拉末', 32.53, 36.01, ref, undefined, true);
const MEDEBA = (ref: string) => s('米底巴', 31.72, 35.79, ref, undefined, true);
const RABBAH = (ref: string) => s('拉巴', 31.95, 35.93, ref, undefined, true);
const OBED_EDOM = (ref: string) => s('俄别以东的家', 31.775, 35.225, ref, undefined, true);
const THRESHING = (ref: string) => s('阿珥楠的禾场', 31.776, 35.24, ref, undefined, true);
const SHEMARAIM = (ref: string) => s('洗玛脸山', 31.98, 35.22, ref, undefined, true);
const MARESHAH = (ref: string) => s('玛利沙', 31.59, 34.9, ref, undefined, true);

// 往两河流域的大路在 corridors.ts

// ───────────────────────── 历代志上 ─────────────────────────
export const CHR1_SHOTS = book('1chr', [
  {
    id: 'ark', label: '大卫迎约柜上耶路撒冷', ref: '代上 13:5–15:28',
    points: [KIRIATH_JEARIM('代上 13:5–6'), v(31.79, 35.15), OBED_EDOM('代上 13:13'), JERUSALEM('代上 15:25–28')],
  },
], {
  ...same(1, 9, at(JERUSALEM('代上 9:3'))),
  10: at(GILBOA('代上 10:1')),
  11: at(JERUSALEM('代上 11:4–5')),
  12: at(ZIKLAG('代上 12:1')),
  13: at(KIRIATH_JEARIM('代上 13:5–6'), { id: 'ark', from: 0, to: 1, focus: 0 }),
  14: at(JERUSALEM('代上 14:1–3')),
  15: at(JERUSALEM('代上 15:25–28'), { id: 'ark', from: 1, to: 2 }),
  16: at(JERUSALEM('代上 16:1')),
  17: at(JERUSALEM('代上 17:1')),
  18: at(JERUSALEM('代上 18:11')),
  19: at(MEDEBA('代上 19:7')),
  20: at(RABBAH('代上 20:1')),
  21: at(THRESHING('代上 21:15、18')),
  22: at(JERUSALEM('代上 22:1')),
  ...same(23, 29, at(JERUSALEM('代上 23:25'))),
});

// ───────────────────────── 历代志下 ─────────────────────────
export const CHR2_SHOTS = book('2chr', [
  {
    id: 'jehoshaphat', label: '约沙法在耶路撒冷祷告，出往提哥亚旷野', ref: '代下 20:5–20',
    points: [JERUSALEM('代下 20:5'), v(31.7, 35.23), TEKOA('代下 20:20')],
  },
  {
    id: 'ramoth', label: '亚哈和约沙法攻基列的拉末', ref: '代下 18:2–28',
    points: [SAMARIA('代下 18:2、9'), v(32.45, 35.52), v(32.5, 35.8), RAMOTH('代下 18:28')],
  },
  {
    id: 'josiah', label: '约西亚出迎埃及王尼哥，死在米吉多', ref: '代下 35:20–24',
    points: [JERUSALEM('代下 35:1'), ...ridge('jerusalem', 'shechem'), v(32.2137, 35.2818), v(32.276, 35.195), v(32.45, 35.15), MEGIDDO('代下 35:22')],
  },
  {
    id: 'exile', label: '耶路撒冷被毁，百姓被掳到巴比伦', ref: '代下 36:17–20',
    points: [JERUSALEM('代下 36:17–19'), ...TO_HAMATH, ...EUPHRATES_ROAD, BABYLON('代下 36:20')],
  },
], {
  1: at(GIBEON('代下 1:3')),
  ...same(2, 3, at(JERUSALEM('代下 3:1', '耶路撒冷（摩利亚山）'))),
  ...same(4, 9, at(JERUSALEM('代下 5:2'))),
  10: at(SHECHEM('代下 10:1')),
  11: at(JERUSALEM('代下 11:1')),
  12: at(JERUSALEM('代下 12:2')),
  13: at(SHEMARAIM('代下 13:4')),
  14: at(MARESHAH('代下 14:9–10')),
  15: at(JERUSALEM('代下 15:10')),
  16: at(JERUSALEM('代下 16:2')),
  17: at(JERUSALEM('代下 17:1')),
  18: at(SAMARIA('代下 18:2、9'), { id: 'ramoth', from: 0, to: 1, focus: 0 }),
  19: at(JERUSALEM('代下 19:1')),
  20: at(TEKOA('代下 20:20'), { id: 'jehoshaphat', from: 0, to: 1 }),
  ...same(21, 34, at(JERUSALEM('代下 21:4'))),
  35: at(JERUSALEM('代下 35:1'), { id: 'josiah', from: 0, to: 1, focus: 0 }),
  36: at(JERUSALEM('代下 36:17–19'), { id: 'exile', from: 0, to: 1, focus: 0 }),
});
