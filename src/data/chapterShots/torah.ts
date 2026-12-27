/**
 * 利未记、申命记按章运镜数据（O-69 铺开收尾第一批，2026-12-21，D-557）。
 * 两卷几乎不移动：利未记全卷在西奈山下，申命记全卷在摩押平原，只有申 34 上尼波山。
 * 位置取传统说法（与出埃及记、民数记同一套坐标），全部标 approx，登记在 docs/CHAPTER-SHOTS.md「利未记、申命记：拿不准与没画的」。
 */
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
const all = (n: number, shot: (ch: number) => ChapterShot, overrides: Record<number, ChapterShot> = {}): Record<number, ChapterShot> =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, overrides[i + 1] ?? shot(i + 1)]));

const SINAI = (ref: string, name = '西奈山') => s(name, 28.54, 33.97, ref, 'ex_sinai', true);
const MOAB_PLAINS = (ref: string, name = '摩押平原') => s(name, 31.84, 35.66, ref, 'ex_nebo', true);
const NEBO = (ref: string) => s('尼波山', 31.767, 35.725, ref, 'ex_nebo');

export const LEV_SHOTS = book('lev', [], all(27, (ch) => at(SINAI(ch === 1 ? '利 1:1' : '利 7:38')), {
  8: at(SINAI('利 8:3–4', '西奈山下（会幕）')),
  9: at(SINAI('利 9:5', '西奈山下（会幕）')),
  25: at(SINAI('利 25:1')),
  26: at(SINAI('利 26:46')),
  27: at(SINAI('利 27:34')),
}));

export const DEUT_SHOTS = book('deut', [
  {
    id: 'nebo', label: '摩西上尼波山', ref: '申 34:1–5',
    points: [MOAB_PLAINS('申 34:1'), v(31.8, 35.7), NEBO('申 34:1')],
  },
], all(34, (ch) => at(MOAB_PLAINS(ch === 1 ? '申 1:1、5' : '申 29:1')), {
  1: at(MOAB_PLAINS('申 1:1、5')),
  32: at(NEBO('申 32:48–50')),
  34: at(NEBO('申 34:1'), { id: 'nebo', from: 0, to: 1 }),
}));
