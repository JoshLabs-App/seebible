/**
 * 撒母耳记上下按章运镜数据（O-69 铺开第三批，2026-12-20，D-557）。
 * 每章的落点和每一站都挂经文出处；遗址位置没有定论、经文只写到地区，或本章没写地名按上文推的站标 approx（示意点），
 * 并在 docs/CHAPTER-SHOTS.md「撒母耳记上下：拿不准与没画的」登记。经文没点名的行程不画。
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

// —— 位置较公认的地点 ——
const SHILOH = (ref: string) => s('示罗', 32.05, 35.29, ref, 'ex_shiloh');
const ASHDOD = (ref: string) => s('亚实突', 31.76, 34.66, ref, 'ex_ashdod');
const GATH = (ref: string) => s('迦特', 31.7, 34.847, ref, 'ke_gath');
const EKRON = (ref: string) => s('以革伦', 31.779, 34.85, ref);
const BETH_SHEMESH = (ref: string) => s('伯示麦', 31.752, 34.975, ref);
const MIZPAH = (ref: string) => s('米斯巴', 31.835, 35.185, ref, 'ex_mizpah');
const RAMAH = (ref: string) => s('拉玛', 31.853, 35.231, ref, 'ex_ramah');
const GIBEAH = (ref: string) => s('基比亚', 31.823, 35.231, ref, 'ke_gibeah');
const MICHMASH = (ref: string) => s('密抹', 31.872, 35.276, ref);
const BETHLEHEM = (ref: string) => s('伯利恒', 31.7044, 35.2075, ref, 'gp_bethlehem');
const ELAH = (ref: string) => s('以拉谷', 31.69, 34.95, ref);
const ADULLAM = (ref: string) => s('亚杜兰洞', 31.64, 35.002, ref, 'ke_adullam');
const KEILAH = (ref: string) => s('基伊拉', 31.614, 35.003, ref);
const ENGEDI = (ref: string) => s('隐基底', 31.456, 35.388, ref, 'ke_engedi');
const CARMEL_JUDAH = (ref: string) => s('迦密', 31.42, 35.13, ref);
const ENDOR = (ref: string) => s('隐多珥', 32.63, 35.38, ref);
const GILBOA = (ref: string) => s('基利波山', 32.495, 35.418, ref, 'ke_gilboa');
const BETH_SHAN = (ref: string) => s('伯珊', 32.5, 35.5, ref);
const HEBRON = (ref: string) => s('希伯仑', 31.53, 35.1, ref, 'gen_hebron');
const JERUSALEM = (ref: string, name = '耶路撒冷') => s(name, 31.778, 35.235, ref, 'ke_jerusalem_temple');
const KIRIATH_JEARIM = (ref: string, name = '基列耶琳') => s(name, 31.81, 35.1, ref, 'ex_kiriath_jearim');
const GIBEON = (ref: string) => s('基遍', 31.85, 35.18, ref, 'ex_gibeon');
const RABBAH = (ref: string, name = '拉巴') => s(name, 31.955, 35.935, ref);
const OLIVET = (ref: string) => s('橄榄山', 31.7714, 35.2614, ref);
const ABEL = (ref: string) => s('伯玛迦的亚比拉', 33.258, 35.58, ref);

// —— 示意点（位置没有定论、只写到地区，或本章没写地名按上文推），逐条登记在 docs/CHAPTER-SHOTS.md ——
const RAMATHAIM = (ref: string, name = '拉玛琐非') => s(name, 31.853, 35.231, ref, 'ex_ramah', true);
const EBENEZER = (ref: string) => s('以便以谢', 32.105, 34.975, ref, undefined, true);
const APHEK = (ref: string) => s('亚弗', 32.105, 34.93, ref, undefined, true);
const GILGAL = (ref: string) => s('吉甲', 31.87, 35.51, ref, 'ex_gilgal', true);
const BEZEK = (ref: string) => s('比色', 32.37, 35.38, ref, undefined, true);
const JABESH = (ref: string) => s('基列雅比', 32.38, 35.61, ref, undefined, true);
/** 撒上 18–20 没写地名：扫罗的家在基比亚（撒上 15:34） */
const SAUL_HOME = (ref: string) => s('基比亚', 31.823, 35.231, ref, 'ke_gibeah', true);
const NOB = (ref: string) => s('挪伯', 31.79, 35.24, ref, undefined, true);
const ZIPH = (ref: string, name = '西弗旷野') => s(name, 31.48, 35.13, ref, undefined, true);
const MAON = (ref: string) => s('玛云旷野', 31.41, 35.11, ref, undefined, true);
const ZIKLAG = (ref: string) => s('洗革拉', 31.391, 34.682, ref, 'ke_ziklag', true);
const MAHANAIM = (ref: string) => s('玛哈念', 32.19, 35.67, ref, 'ke_mahanaim', true);
const AMMON = (ref: string) => s('亚扪人的城', 31.955, 35.935, ref, undefined, true);
const BAHURIM = (ref: string) => s('巴户琳', 31.79, 35.27, ref, undefined, true);
const JORDAN = (ref: string) => s('约旦河', 31.845, 35.55, ref, undefined, true);
const EPHRAIM_WOOD = (ref: string) => s('以法莲树林', 32.25, 35.72, ref, undefined, true);
/** 撒下 7、13、22、23 没写地名：大卫住在耶路撒冷（撒下 5:9） */
const DAVID_CITY = (ref: string) => s('耶路撒冷', 31.778, 35.235, ref, 'ke_jerusalem_temple', true);

// ───────────────────────── 撒母耳记上 ─────────────────────────
export const SAM1_SHOTS = book('1sam', [
  {
    id: 'elkanah', label: '以利加拿每年上示罗', ref: '撒上 1:1–3',
    points: [RAMATHAIM('撒上 1:1'), v(31.95, 35.25), SHILOH('撒上 1:3')],
  },
  {
    id: 'ark', label: '约柜被掳又归回', ref: '撒上 4:1–6:15',
    points: [
      SHILOH('撒上 4:4'), v(32.1, 35.12), EBENEZER('撒上 4:1、5:1'), v(31.95, 34.85), ASHDOD('撒上 5:1'), GATH('撒上 5:8'),
      EKRON('撒上 5:10'), BETH_SHEMESH('撒上 6:12'),
    ],
  },
  {
    id: 'jabesh', label: '扫罗救基列雅比', ref: '撒上 11:4–15',
    points: [
      GIBEAH('撒上 11:4'), v(32.1, 35.3), BEZEK('撒上 11:8'), v(32.4, 35.52), JABESH('撒上 11:9–11'), v(32.2, 35.56),
      GILGAL('撒上 11:14–15'),
    ],
  },
  {
    id: 'to_naioth', label: '大卫逃到拉玛见撒母耳', ref: '撒上 19:18',
    points: [SAUL_HOME('撒上 15:34、19:10'), RAMAH('撒上 19:18')],
  },
  {
    id: 'david_flight', label: '大卫躲避扫罗', ref: '撒上 21:1–23:29',
    points: [
      NOB('撒上 21:1'), v(31.76, 35.05), GATH('撒上 21:10'), ADULLAM('撒上 22:1'), KEILAH('撒上 23:5'), v(31.55, 35.08),
      ZIPH('撒上 23:14–15'), MAON('撒上 23:24–25'), v(31.43, 35.25), ENGEDI('撒上 23:29'),
    ],
  },
  {
    id: 'to_ziklag', label: '大卫投奔迦特王', ref: '撒上 27:2–6',
    points: [GATH('撒上 27:2–3'), v(31.55, 34.76), ZIKLAG('撒上 27:6')],
  },
  {
    id: 'endor', label: '扫罗夜访隐多珥', ref: '撒上 28:4–8',
    points: [GILBOA('撒上 28:4'), v(32.56, 35.4), ENDOR('撒上 28:7–8')],
  },
  {
    id: 'saul_end', label: '扫罗阵亡', ref: '撒上 31:1–13',
    points: [GILBOA('撒上 31:1'), BETH_SHAN('撒上 31:10'), v(32.45, 35.56), JABESH('撒上 31:11–13')],
  },
], {
  1: at(SHILOH('撒上 1:3'), { id: 'elkanah', from: 0, to: 1 }),
  2: at(SHILOH('撒上 2:14')),
  3: at(SHILOH('撒上 3:21')),
  4: at(EBENEZER('撒上 4:1、5:1'), { id: 'ark', from: 0, to: 1 }),
  5: at(ASHDOD('撒上 5:1'), { id: 'ark', from: 1, to: 4, focus: 2 }),
  6: at(BETH_SHEMESH('撒上 6:12'), { id: 'ark', from: 4, to: 5 }),
  7: at(MIZPAH('撒上 7:5–6')),
  8: at(RAMAH('撒上 8:4')),
  9: at(RAMATHAIM('撒上 9:5–6', '苏弗地')),
  10: at(MIZPAH('撒上 10:17')),
  11: at(JABESH('撒上 11:9–11'), { id: 'jabesh', from: 0, to: 3, focus: 2 }),
  12: at(GILGAL('撒上 11:15')),
  13: at(GILGAL('撒上 13:8')),
  14: at(MICHMASH('撒上 14:5')),
  15: at(GILGAL('撒上 15:12')),
  16: at(BETHLEHEM('撒上 16:4')),
  17: at(ELAH('撒上 17:2')),
  18: at(SAUL_HOME('撒上 15:34')),
  19: at(SAUL_HOME('撒上 15:34、19:10'), { id: 'to_naioth', from: 0, to: 1, focus: 0 }),
  20: at(SAUL_HOME('撒上 15:34')),
  21: at(NOB('撒上 21:1'), { id: 'david_flight', from: 0, to: 1, focus: 0 }),
  22: at(ADULLAM('撒上 22:1'), { id: 'david_flight', from: 1, to: 2 }),
  23: at(KEILAH('撒上 23:5'), { id: 'david_flight', from: 2, to: 6, focus: 3 }),
  24: at(ENGEDI('撒上 24:1')),
  25: at(CARMEL_JUDAH('撒上 25:2')),
  26: at(ZIPH('撒上 26:1–3', '西弗旷野的哈基拉山')),
  27: at(ZIKLAG('撒上 27:6'), { id: 'to_ziklag', from: 0, to: 1 }),
  28: at(ENDOR('撒上 28:7–8'), { id: 'endor', from: 0, to: 1 }),
  29: at(APHEK('撒上 29:1')),
  30: at(ZIKLAG('撒上 30:1')),
  31: at(GILBOA('撒上 31:1'), { id: 'saul_end', from: 0, to: 2, focus: 0 }),
});

// ───────────────────────── 撒母耳记下 ─────────────────────────
export const SAM2_SHOTS = book('2sam', [
  {
    id: 'to_hebron', label: '大卫上希伯仑作王', ref: '撒下 1:1–2:3',
    points: [ZIKLAG('撒下 1:1'), v(31.45, 34.9), HEBRON('撒下 2:1–3')],
  },
  {
    id: 'to_jerusalem', label: '大卫攻取锡安', ref: '撒下 5:1–7',
    points: [HEBRON('撒下 5:1、3'), v(31.66, 35.17), JERUSALEM('撒下 5:6–7')],
  },
  {
    id: 'ark_up', label: '迎约柜进大卫城', ref: '撒下 6:2–16',
    points: [KIRIATH_JEARIM('撒下 6:2', '巴拉犹大'), JERUSALEM('撒下 6:12、16', '大卫城')],
  },
  {
    id: 'rabbah', label: '攻取拉巴', ref: '撒下 12:26–31',
    points: [JERUSALEM('撒下 11:1、12:31'), v(31.85, 35.5), v(31.9, 35.72), RABBAH('撒下 12:29')],
  },
  {
    id: 'david_flees', label: '大卫躲避押沙龙', ref: '撒下 15:14–17:24',
    points: [
      JERUSALEM('撒下 15:14'), OLIVET('撒下 15:30'), BAHURIM('撒下 16:5'), JORDAN('撒下 17:22'), v(32.0, 35.6),
      MAHANAIM('撒下 17:24'),
    ],
  },
  {
    id: 'david_returns', label: '大卫回来过约旦河', ref: '撒下 19:15–40',
    points: [MAHANAIM('撒下 17:24、19:8'), v(32.0, 35.6), JORDAN('撒下 19:15、39'), GILGAL('撒下 19:40')],
  },
  {
    id: 'sheba', label: '追赶示巴', ref: '撒下 20:3–15',
    points: [
      JERUSALEM('撒下 20:3、7'), GIBEON('撒下 20:8'), v(32.3, 35.3), v(32.8, 35.42), v(33.0, 35.5), ABEL('撒下 20:14–15'),
    ],
  },
], {
  1: at(ZIKLAG('撒下 1:1')),
  2: at(HEBRON('撒下 2:1–3'), { id: 'to_hebron', from: 0, to: 1 }),
  3: at(HEBRON('撒下 3:2、20')),
  4: at(HEBRON('撒下 4:8')),
  5: at(JERUSALEM('撒下 5:6–7'), { id: 'to_jerusalem', from: 0, to: 1 }),
  6: at(JERUSALEM('撒下 6:12、16', '大卫城'), { id: 'ark_up', from: 0, to: 1 }),
  7: at(DAVID_CITY('撒下 5:9')),
  8: at(JERUSALEM('撒下 8:7')),
  9: at(JERUSALEM('撒下 9:13')),
  10: at(AMMON('撒下 10:8、14')),
  11: at(JERUSALEM('撒下 11:1')),
  12: at(JERUSALEM('撒下 11:1、12:31'), { id: 'rabbah', from: 0, to: 1, focus: 0 }),
  13: at(DAVID_CITY('撒下 12:31')),
  14: at(JERUSALEM('撒下 14:23')),
  15: at(JERUSALEM('撒下 15:14'), { id: 'david_flees', from: 0, to: 1, focus: 0 }),
  16: at(BAHURIM('撒下 16:5'), { id: 'david_flees', from: 1, to: 2 }),
  17: at(MAHANAIM('撒下 17:24'), { id: 'david_flees', from: 2, to: 4 }),
  18: at(EPHRAIM_WOOD('撒下 18:6')),
  19: at(JORDAN('撒下 19:15、39'), { id: 'david_returns', from: 0, to: 2, focus: 1 }),
  20: at(ABEL('撒下 20:14–15'), { id: 'sheba', from: 0, to: 2 }),
  21: at(GIBEAH('撒下 21:6')),
  22: at(DAVID_CITY('撒下 20:3')),
  23: at(DAVID_CITY('撒下 20:3')),
  24: at(JERUSALEM('撒下 24:8、16')),
});
