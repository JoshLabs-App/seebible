/**
 * 出埃及记、民数记按章运镜数据（O-69 铺开第一批，2026-12-20，D-557）。
 * 每章的落点和每一站都挂经文出处。出埃及和旷野各站的位置学界没有定论，这里取传统南线
 * （与项目地标库 ex_* 同一套坐标），除兰塞、加低斯、希实本、以得来几处遗址较公认的以外都标 approx（示意点），
 * 并在 docs/CHAPTER-SHOTS.md「出埃及记、民数记：拿不准与没画的」登记。经文没点名的落脚处不画。
 */
import { reversed } from './corridors';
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

// —— 埃及 ——
const RAMESES = (ref: string) => s('兰塞', 30.8, 31.83, ref, 'ex_rameses');
/** 经文只说「埃及」「法老面前」：停在兰塞（出 1:11 以色列人为法老建造的城，12:37 从这里起行） */
const EGYPT = (ref: string) => s('埃及', 30.8, 31.83, ref, 'ex_rameses', true);
const MIDIAN = (ref: string) => s('米甸', 28.49, 35.02, ref, 'ex_midian', true);
// —— 出埃及到西奈（传统南线，示意） ——
const SUCCOTH = (ref: string) => s('疏割', 30.55, 32.1, ref, 'ex_succoth', true);
const ETHAM = (ref: string) => s('以倘', 30.42, 32.26, ref, undefined, true);
const SEA_CAMP = (ref: string) => s('比哈希录海边', 30.24, 32.38, ref, 'ex_red_sea', true);
const SEA_EAST = (ref: string) => s('红海东岸', 30.2, 32.6, ref, undefined, true);
const MARAH = (ref: string) => s('玛拉', 29.47, 32.95, ref, undefined, true);
const ELIM = (ref: string) => s('以琳', 29.3, 32.98, ref, 'ex_elim', true);
const SIN = (ref: string) => s('汛的旷野', 29.0, 33.42, ref, undefined, true);
const REPHIDIM = (ref: string) => s('利非订', 28.72, 33.66, ref, undefined, true);
const SINAI = (ref: string, name = '西奈山') => s(name, 28.54, 33.97, ref, 'ex_sinai', true);
// —— 从西奈到摩押平原 ——
const KIBROTH = (ref: string) => s('基博罗哈他瓦', 28.76, 34.2, ref, undefined, true);
const HAZEROTH = (ref: string) => s('哈洗录', 28.9, 34.42, ref, undefined, true);
const PARAN = (ref: string) => s('巴兰旷野', 29.85, 34.15, ref, 'ex_paran', true);
const KADESH = (ref: string, name = '加低斯') => s(name, 30.65, 34.42, ref, 'ex_kadesh');
/** 民 15–19 没写地名，承上文停在加低斯一带 */
const WILDERNESS_CAMP = (ref: string) => s('旷野', 30.65, 34.42, ref, 'ex_kadesh', true);
const HOR = (ref: string) => s('何珥山', 30.32, 35.41, ref, 'ex_mount_hor', true);
const RED_SEA_ROAD = (ref: string) => s('红海的路', 29.62, 35.02, ref, 'ex_ezion_geber', true);
const ARNON = (ref: string) => s('亚嫩河', 31.46, 35.74, ref, 'ex_arnon', true);
const HESHBON = (ref: string) => s('希实本', 31.8, 35.81, ref, 'ex_heshbon');
const EDREI = (ref: string) => s('以得来', 32.62, 36.1, ref, 'ex_edrei');
const MOAB_PLAINS = (ref: string, name = '摩押平原') => s(name, 31.84, 35.66, ref, 'ex_nebo', true);
const PISGAH = (ref: string) => s('毗斯迦山顶', 31.77, 35.73, ref, 'ex_nebo', true);
const PEOR = (ref: string) => s('毗珥山顶', 31.8, 35.71, ref, 'ex_nebo', true);

// 埃及到米甸：绕过苏伊士湾头（北缘）、横穿西奈北部高原到亚喀巴湾头以北，再沿湾东岸内陆南下（O-45：原来两点直线横穿海湾）
const SINAI_TO_AQABA_ROAD: ShotVia[] = [v(30.1, 32.65), v(29.95, 33.3), v(29.85, 33.75), v(29.75, 34.3), v(29.62, 34.95), v(29.4, 35.15), v(29.0, 35.25), v(28.7, 35.2)];

// ───────────────────────── 出埃及记 ─────────────────────────
export const EXOD_SHOTS = book('exod', [
  {
    id: 'flee_midian', label: '摩西逃往米甸', ref: '出 2:15',
    points: [EGYPT('出 2:11'), v(30.45, 32.3), ...SINAI_TO_AQABA_ROAD, MIDIAN('出 2:15')],
  },
  {
    id: 'return_egypt', label: '摩西回埃及', ref: '出 3:1–4:29',
    points: [SINAI('出 3:1', '何烈山'), v(28.5, 34.45), MIDIAN('出 4:18'), ...reversed(SINAI_TO_AQABA_ROAD), v(30.45, 32.3), EGYPT('出 4:20、29')],
  },
  {
    id: 'exodus', label: '出埃及到西奈山', ref: '出 12:37–19:2',
    points: [
      RAMESES('出 12:37'), SUCCOTH('出 12:37'), ETHAM('出 13:20'), SEA_CAMP('出 14:2、9'), SEA_EAST('出 14:22、15:22'),
      v(29.95, 32.78), v(29.7, 32.86), MARAH('出 15:23'), ELIM('出 15:27'), v(29.15, 33.2), SIN('出 16:1'),
      v(28.85, 33.55), REPHIDIM('出 17:1'), v(28.66, 33.82), SINAI('出 19:1–2'),
    ],
  },
], {
  1: at(RAMESES('出 1:11')),
  2: at(EGYPT('出 2:11'), { id: 'flee_midian', from: 0, to: 1, focus: 0 }),
  3: at(SINAI('出 3:1', '何烈山')),
  4: at(SINAI('出 3:1', '何烈山'), { id: 'return_egypt', from: 0, to: 2, focus: 0 }),
  5: at(EGYPT('出 5:1')),
  6: at(EGYPT('出 6:11')),
  7: at(EGYPT('出 7:10')),
  8: at(EGYPT('出 8:1')),
  9: at(EGYPT('出 9:1')),
  10: at(EGYPT('出 10:1')),
  11: at(EGYPT('出 11:1')),
  12: at(RAMESES('出 12:37'), { id: 'exodus', from: 0, to: 1, focus: 0 }),
  13: at(SUCCOTH('出 12:37'), { id: 'exodus', from: 1, to: 2, focus: 1 }),
  14: at(SEA_CAMP('出 14:2、9'), { id: 'exodus', from: 2, to: 4, focus: 3 }),
  15: at(SEA_EAST('出 14:22、15:22'), { id: 'exodus', from: 4, to: 6, focus: 4 }),
  16: at(SIN('出 16:1'), { id: 'exodus', from: 6, to: 7 }),
  17: at(REPHIDIM('出 17:1'), { id: 'exodus', from: 7, to: 8 }),
  18: at(SINAI('出 18:5', '神的山')),
  19: at(SINAI('出 19:1–2'), { id: 'exodus', from: 8, to: 9 }),
  20: at(SINAI('出 19:20')),
  21: at(SINAI('出 19:20')),
  22: at(SINAI('出 19:20')),
  23: at(SINAI('出 19:20')),
  24: at(SINAI('出 24:16')),
  25: at(SINAI('出 24:16')),
  26: at(SINAI('出 24:16')),
  27: at(SINAI('出 24:16')),
  28: at(SINAI('出 24:16')),
  29: at(SINAI('出 24:16')),
  30: at(SINAI('出 24:16')),
  31: at(SINAI('出 31:18')),
  32: at(SINAI('出 32:15')),
  33: at(SINAI('出 33:6', '何烈山')),
  34: at(SINAI('出 34:2')),
  35: at(SINAI('出 34:32')),
  36: at(SINAI('出 34:32')),
  37: at(SINAI('出 34:32')),
  38: at(SINAI('出 34:32')),
  39: at(SINAI('出 34:32')),
  40: at(SINAI('出 40:17', '西奈旷野')),
});

// ───────────────────────── 民数记 ─────────────────────────
export const NUM_SHOTS = book('num', [
  {
    id: 'to_kadesh', label: '从西奈到加低斯', ref: '民 10:12–13:26',
    points: [
      SINAI('民 10:12', '西奈旷野'), KIBROTH('民 11:34'), HAZEROTH('民 11:35'), v(29.35, 34.3),
      PARAN('民 12:16'), v(30.3, 34.3), KADESH('民 13:26'),
    ],
  },
  {
    id: 'to_moab', label: '从加低斯到摩押平原', ref: '民 20:22–22:1',
    points: [
      KADESH('民 20:1、22'), v(30.5, 34.95), HOR('民 20:22'), v(30.0, 35.2), RED_SEA_ROAD('民 21:4'),
      v(29.9, 35.6), v(30.6, 35.95), v(31.1, 35.98), ARNON('民 21:13'), HESHBON('民 21:25'),
      v(32.2, 35.95), EDREI('民 21:33'), v(32.2, 35.95), v(31.95, 35.8), MOAB_PLAINS('民 22:1'),
    ],
  },
], {
  1: at(SINAI('民 1:1', '西奈旷野')),
  2: at(SINAI('民 1:1', '西奈旷野')),
  3: at(SINAI('民 3:1、14')),
  4: at(SINAI('民 3:14', '西奈旷野')),
  5: at(SINAI('民 3:14', '西奈旷野')),
  6: at(SINAI('民 3:14', '西奈旷野')),
  7: at(SINAI('民 3:14', '西奈旷野')),
  8: at(SINAI('民 9:1', '西奈旷野')),
  9: at(SINAI('民 9:1、5', '西奈旷野')),
  10: at(SINAI('民 10:12', '西奈旷野')),
  11: at(KIBROTH('民 11:34'), { id: 'to_kadesh', from: 0, to: 2, focus: 1 }),
  12: at(HAZEROTH('民 11:35'), { id: 'to_kadesh', from: 2, to: 3, focus: 2 }),
  13: at(KADESH('民 13:26'), { id: 'to_kadesh', from: 3, to: 4 }),
  14: at(KADESH('民 13:26')),
  15: at(WILDERNESS_CAMP('民 14:25、33')),
  16: at(WILDERNESS_CAMP('民 14:25、33')),
  17: at(WILDERNESS_CAMP('民 14:25、33')),
  18: at(WILDERNESS_CAMP('民 14:25、33')),
  19: at(WILDERNESS_CAMP('民 14:25、33')),
  20: at(KADESH('民 20:1、22'), { id: 'to_moab', from: 0, to: 1, focus: 0 }),
  21: at(HESHBON('民 21:25'), { id: 'to_moab', from: 1, to: 5, focus: 4 }),
  22: at(MOAB_PLAINS('民 22:1'), { id: 'to_moab', from: 5, to: 6 }),
  23: at(PISGAH('民 23:14')),
  24: at(PEOR('民 23:28')),
  25: at(MOAB_PLAINS('民 25:1', '什亭')),
  26: at(MOAB_PLAINS('民 26:3')),
  27: at(MOAB_PLAINS('民 26:3')),
  28: at(MOAB_PLAINS('民 26:3')),
  29: at(MOAB_PLAINS('民 26:3')),
  30: at(MOAB_PLAINS('民 26:3')),
  31: at(MOAB_PLAINS('民 31:12')),
  32: at(MOAB_PLAINS('民 31:12')),
  33: at(MOAB_PLAINS('民 33:50')),
  34: at(MOAB_PLAINS('民 33:50')),
  35: at(MOAB_PLAINS('民 35:1')),
  36: at(MOAB_PLAINS('民 36:13')),
});
