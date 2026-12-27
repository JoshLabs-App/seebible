/**
 * 创世记、路得记按章运镜数据（O-69 铺开收尾第一批，2026-12-21，D-557）。
 * 每章的落点和每一站都挂经文出处；遗址位置没有定论、经文只写到地区的站标 approx（示意点），
 * 逐条登记在 docs/CHAPTER-SHOTS.md「创世记、路得记：拿不准与没画的」。经文没点名的行程不画。
 */
import { DAMASCUS_TO_HARAN, DAMASCUS_TO_SHECHEM, HARAN_TO_DAMASCUS, JERICHO_TO_MOAB, JERUSALEM_TO_JERICHO, SHECHEM_TO_DAMASCUS, UR_TO_HARAN, fromEgypt, reversed, ridge, toEgypt } from './corridors';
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

// —— 位置较公认的地点 ——
const UR = (ref: string, name = '吾珥') => s(name, 30.963, 46.103, ref, 'gen_ur');
const HARAN = (ref: string, name = '哈兰') => s(name, 36.867, 39.027, ref, 'gen_haran');
const SHECHEM = (ref: string, name = '示剑') => s(name, 32.2137, 35.2818, ref, 'ex_shechem_ebal');
const BETHEL = (ref: string, name = '伯特利') => s(name, 31.93, 35.22, ref, 'gen_bethel');
const HEBRON = (ref: string, name = '希伯仑') => s(name, 31.53, 35.1, ref, 'gen_hebron');
const BEERSHEBA = (ref: string, name = '别是巴') => s(name, 31.245, 34.84, ref, 'gen_beersheba');
const DOTHAN = (ref: string, name = '多坍') => s(name, 32.413, 35.24, ref, 'gen_dothan');
const MAHANAIM = (ref: string, name = '玛哈念') => s(name, 32.4, 35.65, ref, 'ke_mahanaim');
const BETHLEHEM = (ref: string, name = '伯利恒') => s(name, 31.704, 35.2, ref);
// —— 示意点（位置没有定论，或经文只写到地区） ——
const EDEN = (ref: string, name = '伊甸园') => s(name, 31.0, 47.4, ref, undefined, true);
const MESOPOTAMIA = (ref: string, name = '两河流域') => s(name, 32.0, 45.5, ref, undefined, true);
const ARARAT = (ref: string, name = '亚拉腊山') => s(name, 39.7, 44.3, ref, 'gen_ararat', true);
const BABEL = (ref: string, name = '巴别') => s(name, 32.54, 44.42, ref, 'gen_babel', true);
const EGYPT = (ref: string, name = '埃及') => s(name, 29.85, 31.25, ref, 'gen_memphis_on', true);
const GOSHEN = (ref: string, name = '歌珊') => s(name, 30.6, 31.9, ref, 'gen_goshen', true);
const SODOM = (ref: string, name = '所多玛') => s(name, 31.2, 35.45, ref, 'gen_sodom', true);
const GERAR = (ref: string, name = '基拉耳') => s(name, 31.39, 34.45, ref, 'gen_gerar', true);
const MORIAH = (ref: string, name = '摩利亚地') => s(name, 31.778, 35.235, ref, 'gen_moriah', true);
const SHUR = (ref: string, name = '书珥路上的泉') => s(name, 30.7, 34.3, ref, 'gen_sinai_shur', true);
const GILEAD = (ref: string, name = '基列山') => s(name, 32.5, 35.9, ref, undefined, true);
const PENIEL = (ref: string, name = '毗努伊勒') => s(name, 32.19, 35.69, ref, undefined, true);
const SUCCOTH = (ref: string, name = '疏割') => s(name, 32.2, 35.62, ref, undefined, true);
const EPHRATH = (ref: string, name = '以法他路上') => s(name, 31.72, 35.2, ref, undefined, true);
const SEIR = (ref: string, name = '以东（西珥山）') => s(name, 30.35, 35.45, ref, 'gen_seir', true);
const TIMNAH = (ref: string, name = '亭拿') => s(name, 31.78, 34.91, ref, undefined, true);
const ATAD = (ref: string, name = '亚达的禾场') => s(name, 31.85, 35.55, ref, undefined, true);
const MOAB = (ref: string, name = '摩押地') => s(name, 31.4, 35.8, ref, undefined, true);

// 美索不达米亚到迦南的大路、山脊大道、迦南到埃及的内陆路都在 corridors.ts（沿河、沿路、避开海和潟湖）
const HEBRON_V = v(31.53, 35.1);
const BEERSHEBA_V = v(31.245, 34.84);
const JERUSALEM_V = v(31.778, 35.235);

// ───────────────────────── 创世记 ─────────────────────────
export const GEN_SHOTS = book('gen', [
  {
    id: 'abram', label: '亚伯兰一家离开吾珥，往迦南、下埃及', ref: '创 11:31–13:18',
    points: [
      UR('创 11:31'), ...UR_TO_HARAN, HARAN('创 11:31–12:4'), ...HARAN_TO_DAMASCUS, ...DAMASCUS_TO_SHECHEM, SHECHEM('创 12:6'), ...ridge('shechem', 'bethel'), BETHEL('创 12:8'),
      ...ridge('bethel', 'hebron'), HEBRON_V, BEERSHEBA_V, ...toEgypt('on'), EGYPT('创 12:10'), ...fromEgypt('on'), BEERSHEBA_V, HEBRON_V, ...ridge('hebron', 'bethel'), BETHEL('创 13:3'), ...ridge('bethel', 'hebron'), HEBRON('创 13:18'),
    ],
  },
  {
    id: 'hagar', label: '夏甲逃往书珥路上', ref: '创 16:6–7',
    points: [HEBRON('创 16:3、6'), v(31.2, 34.8), SHUR('创 16:7')],
  },
  {
    id: 'moriah', label: '亚伯拉罕往摩利亚地献以撒', ref: '创 22:2–19',
    points: [BEERSHEBA('创 21:33'), HEBRON_V, ...ridge('hebron', 'jerusalem'), MORIAH('创 22:2–3'), ...ridge('jerusalem', 'hebron'), HEBRON_V, BEERSHEBA('创 22:19')],
  },
  {
    id: 'isaac_gerar', label: '以撒避饥荒住基拉耳，回别是巴', ref: '创 26:1–23',
    points: [GERAR('创 26:6'), BEERSHEBA('创 26:23')],
  },
  {
    id: 'jacob_flee', label: '雅各逃往哈兰', ref: '创 28:10–29:4',
    points: [BEERSHEBA('创 28:10'), ...ridge('beersheba', 'bethel'), BETHEL('创 28:19'), ...ridge('bethel', 'shechem'), ...SHECHEM_TO_DAMASCUS, ...DAMASCUS_TO_HARAN, HARAN('创 29:4', '哈兰（巴旦亚兰）')],
  },
  {
    id: 'jacob_return', label: '雅各带家眷回迦南', ref: '创 31:17–35:27',
    points: [
      HARAN('创 31:18', '哈兰（巴旦亚兰）'), ...HARAN_TO_DAMASCUS, v(32.9, 35.95), GILEAD('创 31:21–25'), MAHANAIM('创 32:2'),
      PENIEL('创 32:22–30'), SUCCOTH('创 33:17'), SHECHEM('创 33:18'), ...ridge('shechem', 'bethel'), BETHEL('创 35:6'), ...ridge('bethel', 'jerusalem'), JERUSALEM_V, EPHRATH('创 35:19'), HEBRON('创 35:27'),
    ],
  },
  {
    id: 'joseph', label: '约瑟被卖往埃及', ref: '创 37:14–36',
    points: [HEBRON('创 37:14'), ...ridge('hebron', 'shechem'), SHECHEM('创 37:14'), DOTHAN('创 37:17'), v(32.1, 34.95), v(31.86, 34.92), v(31.5, 34.8), BEERSHEBA_V, ...toEgypt('on'), EGYPT('创 37:28、36')],
  },
  {
    id: 'jacob_egypt', label: '雅各下埃及', ref: '创 46:1–28',
    points: [HEBRON('创 35:27'), BEERSHEBA('创 46:1'), ...toEgypt('goshen'), GOSHEN('创 46:28')],
  },
  {
    id: 'burial', label: '雅各的灵柩运回迦南', ref: '创 50:7–13',
    points: [GOSHEN('创 50:8'), ...fromEgypt('goshen'), BEERSHEBA_V, HEBRON_V, ...ridge('hebron', 'jerusalem'), JERUSALEM_V, ...JERUSALEM_TO_JERICHO, ATAD('创 50:10'), ...reversed(JERUSALEM_TO_JERICHO), JERUSALEM_V, ...ridge('jerusalem', 'hebron'), HEBRON('创 50:13', '希伯仑（麦比拉洞）')],
  },
], {
  1: at(EDEN('创 2:8')),
  2: at(EDEN('创 2:8')),
  3: at(EDEN('创 3:23–24')),
  4: at(EDEN('创 4:16', '伊甸东边的挪得地')),
  5: at(EDEN('创 4:25')),
  6: at(MESOPOTAMIA('创 6:14')),
  7: at(MESOPOTAMIA('创 7:7')),
  8: at(ARARAT('创 8:4')),
  9: at(ARARAT('创 9:18')),
  10: at(BABEL('创 10:10', '巴别（示拿地）')),
  11: at(HARAN('创 11:31'), { id: 'abram', from: 0, to: 1 }),
  12: at(EGYPT('创 12:10'), { id: 'abram', from: 1, to: 4 }),
  13: at(BETHEL('创 13:3–4'), { id: 'abram', from: 4, to: 6, focus: 5 }),
  14: at(SODOM('创 14:10–12')),
  15: at(HEBRON('创 13:18；14:13')),
  16: at(SHUR('创 16:7'), { id: 'hagar', from: 0, to: 1 }),
  17: at(HEBRON('创 13:18；14:13')),
  18: at(HEBRON('创 18:1', '幔利橡树（希伯仑）')),
  19: at(SODOM('创 19:1')),
  20: at(GERAR('创 20:1')),
  21: at(BEERSHEBA('创 21:31')),
  22: at(MORIAH('创 22:2–3'), { id: 'moriah', from: 0, to: 2, focus: 1 }),
  23: at(HEBRON('创 23:2', '基列亚巴（希伯仑）')),
  24: at(HARAN('创 24:10', '拿鹤的城（哈兰）')),
  25: at(HEBRON('创 25:9', '麦比拉洞（希伯仑）')),
  26: at(GERAR('创 26:6'), { id: 'isaac_gerar', from: 0, to: 1, focus: 0 }),
  27: at(BEERSHEBA('创 26:23；28:10')),
  28: at(BETHEL('创 28:19'), { id: 'jacob_flee', from: 0, to: 1 }),
  29: at(HARAN('创 29:4', '哈兰（巴旦亚兰）'), { id: 'jacob_flee', from: 1, to: 2 }),
  30: at(HARAN('创 29:4；31:18', '哈兰（巴旦亚兰）')),
  31: at(GILEAD('创 31:21–25'), { id: 'jacob_return', from: 0, to: 1 }),
  32: at(PENIEL('创 32:22–30'), { id: 'jacob_return', from: 1, to: 3, focus: 3 }),
  33: at(PENIEL('创 33:1–4'), { id: 'jacob_return', from: 3, to: 5, focus: 3 }),
  34: at(SHECHEM('创 34:2')),
  35: at(BETHEL('创 35:6'), { id: 'jacob_return', from: 5, to: 8, focus: 6 }),
  36: at(SEIR('创 36:8')),
  37: at(DOTHAN('创 37:17'), { id: 'joseph', from: 0, to: 3, focus: 2 }),
  38: at(TIMNAH('创 38:12–14')),
  39: at(EGYPT('创 39:1')),
  40: at(EGYPT('创 40:3')),
  41: at(EGYPT('创 41:14、45', '埃及（法老面前）')),
  42: at(EGYPT('创 42:6')),
  43: at(EGYPT('创 43:15')),
  44: at(EGYPT('创 44:14')),
  45: at(EGYPT('创 45:1–4')),
  46: at(BEERSHEBA('创 46:1'), { id: 'jacob_egypt', from: 0, to: 2, focus: 1 }),
  47: at(GOSHEN('创 47:1、6')),
  48: at(GOSHEN('创 47:27；48:1')),
  49: at(GOSHEN('创 47:27；49:1')),
  50: at(ATAD('创 50:10'), { id: 'burial', from: 0, to: 2, focus: 1 }),
});

// ───────────────────────── 路得记 ─────────────────────────
export const RUTH_SHOTS = book('ruth', [
  {
    id: 'naomi', label: '拿俄米一家往摩押，又回伯利恒', ref: '得 1:1–22',
    points: [BETHLEHEM('得 1:1'), JERUSALEM_V, ...JERUSALEM_TO_JERICHO, ...JERICHO_TO_MOAB, MOAB('得 1:1–2'), ...reversed(JERICHO_TO_MOAB), ...reversed(JERUSALEM_TO_JERICHO), JERUSALEM_V, BETHLEHEM('得 1:19')],
  },
], {
  1: at(MOAB('得 1:1–2'), { id: 'naomi', from: 0, to: 2, focus: 1 }),
  2: at(BETHLEHEM('得 2:4', '伯利恒（波阿斯的田）')),
  3: at(BETHLEHEM('得 3:2', '伯利恒（波阿斯的禾场）')),
  4: at(BETHLEHEM('得 4:1', '伯利恒（城门口）')),
});
