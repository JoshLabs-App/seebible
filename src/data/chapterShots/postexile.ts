/**
 * 以斯拉记、尼希米记、以斯帖记按章运镜数据（O-69 铺开收尾第二批，2026-12-21，D-557）。
 * 回归的两条路（拉 7–8 的以斯拉、尼 2 的尼希米）经文只写了起点和终点，中间的折点沿肥沃月湾大路示意；
 * 亚哈瓦河位置没有定论标 approx。登记在 docs/CHAPTER-SHOTS.md「以斯拉记、尼希米记、以斯帖记：拿不准与没画的」。
 */
import { AHAVA_TO_JERUSALEM, BABYLON_TO_JERUSALEM } from './corridors';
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
const same = (from: number, to: number, shot: ChapterShot): Record<number, ChapterShot> =>
  Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [from + i, shot]));

const JERUSALEM = (ref: string, name = '耶路撒冷') => s(name, 31.778, 35.235, ref, 'ke_jerusalem_temple');
const BABYLON = (ref: string) => s('巴比伦', 32.542, 44.421, ref, 'ke_babylon');
const SUSA = (ref: string, name = '书珊城') => s(name, 32.19, 48.25, ref, 'ke_susa');
const AHAVA = (ref: string) => s('亚哈瓦河边', 33.6, 42.9, ref, undefined, true);

// 巴比伦到耶路撒冷的大路：沿幼发拉底河上去，经哈马、大马色下来（corridors.ts）

// ───────────────────────── 以斯拉记 ─────────────────────────
export const EZRA_SHOTS = book('ezra', [
  {
    id: 'return1', label: '首批被掳的人从巴比伦回耶路撒冷', ref: '拉 1:11；2:1',
    points: [BABYLON('拉 1:11'), ...BABYLON_TO_JERUSALEM, JERUSALEM('拉 2:1')],
  },
  {
    id: 'ezra', label: '以斯拉从巴比伦上耶路撒冷', ref: '拉 7:6–9',
    points: [BABYLON('拉 7:9'), ...BABYLON_TO_JERUSALEM, JERUSALEM('拉 7:9')],
  },
  {
    id: 'ezra_ahava', label: '以斯拉从亚哈瓦河起行', ref: '拉 8:15–32',
    points: [AHAVA('拉 8:15、31'), ...AHAVA_TO_JERUSALEM, JERUSALEM('拉 8:32')],
  },
], {
  1: at(BABYLON('拉 1:11')),
  2: at(JERUSALEM('拉 2:1'), { id: 'return1', from: 0, to: 1 }),
  ...same(3, 6, at(JERUSALEM('拉 3:1'))),
  7: at(JERUSALEM('拉 7:9'), { id: 'ezra', from: 0, to: 1 }),
  8: at(AHAVA('拉 8:15、31'), { id: 'ezra_ahava', from: 0, to: 1, focus: 0 }),
  9: at(JERUSALEM('拉 9:1')),
  10: at(JERUSALEM('拉 10:1', '耶路撒冷（神殿前）')),
});

// ───────────────────────── 尼希米记 ─────────────────────────
export const NEH_SHOTS = book('neh', [
  {
    id: 'nehemiah', label: '尼希米从书珊上耶路撒冷', ref: '尼 1:1；2:1–11',
    points: [SUSA('尼 1:1'), v(32.54, 44.42), ...BABYLON_TO_JERUSALEM, JERUSALEM('尼 2:11')],
  },
], {
  1: at(SUSA('尼 1:1')),
  2: at(JERUSALEM('尼 2:11'), { id: 'nehemiah', from: 0, to: 1 }),
  3: at(JERUSALEM('尼 3:1', '耶路撒冷（羊门）')),
  ...same(4, 13, at(JERUSALEM('尼 4:1'))),
});

// ───────────────────────── 以斯帖记 ─────────────────────────
export const ESTH_SHOTS = book('esth', [], same(1, 10, at(SUSA('斯 1:2', '书珊城（王宫）'))));
