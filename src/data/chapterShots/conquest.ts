/**
 * 约书亚记、士师记按章运镜数据（O-69 铺开第二批，2026-12-20，D-557）。
 * 每章的落点和每一站都挂经文出处；遗址位置没有定论或经文只写到地区的站标 approx（示意点），
 * 并在 docs/CHAPTER-SHOTS.md「约书亚记、士师记：拿不准与没画的」登记。经文没点名的行程不画。
 */
import { ridge } from './corridors';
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
const JERICHO = (ref: string, name = '耶利哥') => s(name, 31.87, 35.44, ref, 'ex_jericho');
const AI = (ref: string) => s('艾城', 31.917, 35.261, ref, 'ex_ai');
const EBAL = (ref: string) => s('以巴路山', 32.234, 35.273, ref, 'ex_shechem_ebal');
const SHECHEM = (ref: string) => s('示剑', 32.2137, 35.2818, ref, 'ex_shechem_ebal');
const GIBEON = (ref: string) => s('基遍', 31.85, 35.18, ref, 'ex_gibeon');
const BETH_HORON = (ref: string) => s('伯和仑', 31.877, 35.118, ref);
const LACHISH = (ref: string) => s('拉吉', 31.565, 34.849, ref, 'ke_lachish');
const HEBRON = (ref: string) => s('希伯仑', 31.53, 35.1, ref, 'gen_hebron');
const HAZOR = (ref: string) => s('夏琐', 33.02, 35.57, ref, 'ex_hazor');
const SHILOH = (ref: string) => s('示罗', 32.05, 35.29, ref, 'ex_shiloh');
const BETHEL = (ref: string) => s('伯特利', 31.93, 35.22, ref);
const JERUSALEM = (ref: string, name = '耶路撒冷') => s(name, 31.778, 35.235, ref, 'ke_jerusalem_temple');
const BETHLEHEM = (ref: string) => s('犹大的伯利恒', 31.7044, 35.2075, ref, 'gp_bethlehem');
const GIBEAH = (ref: string) => s('基比亚', 31.823, 35.231, ref, 'ke_gibeah');
const MIZPAH = (ref: string) => s('米斯巴', 31.835, 35.185, ref, 'ex_mizpah');
const TABOR = (ref: string) => s('他泊山', 32.687, 35.39, ref);
const MEGIDDO_WATERS = (ref: string) => s('米吉多水旁', 32.585, 35.184, ref, 'ex_megiddo');
const HAROD = (ref: string) => s('哈律泉', 32.55, 35.357, ref);
const ZORAH = (ref: string) => s('琐拉', 31.775, 34.985, ref);
const TIMNAH = (ref: string) => s('亭拿', 31.785, 34.911, ref);
const ASHKELON = (ref: string) => s('亚实基伦', 31.664, 34.548, ref);
const GAZA = (ref: string) => s('迦萨', 31.5, 34.46, ref);
const KIRIATH_JEARIM = (ref: string) => s('基列耶琳', 31.81, 35.1, ref, 'ex_kiriath_jearim');
const DAN = (ref: string) => s('但', 33.249, 35.652, ref, 'ke_dan');

// —— 示意点（位置没有定论，或经文只写到地区），逐条登记在 docs/CHAPTER-SHOTS.md ——
const SHITTIM = (ref: string) => s('什亭', 31.84, 35.66, ref, 'ex_nebo', true);
const JORDAN = (ref: string) => s('约旦河', 31.845, 35.55, ref, undefined, true);
const GILGAL = (ref: string) => s('吉甲', 31.87, 35.51, ref, 'ex_gilgal', true);
/** 经文只说「这地」「迦南地」：停在吉甲大营（书 10:43、14:6） */
const CANAAN = (ref: string) => s('迦南地', 31.87, 35.51, ref, 'ex_gilgal', true);
const MAKKEDAH = (ref: string) => s('玛基大', 31.62, 34.95, ref, undefined, true);
const LIBNAH = (ref: string) => s('立拿', 31.63, 34.87, ref, undefined, true);
const EGLON = (ref: string) => s('伊矶伦', 31.49, 34.93, ref, undefined, true);
const DEBIR = (ref: string) => s('底璧', 31.43, 35.02, ref, undefined, true);
const MEROM = (ref: string) => s('米伦水边', 33.0, 35.42, ref, undefined, true);
const JORDAN_ALTAR = (ref: string) => s('约旦河边', 32.05, 35.53, ref, undefined, true);
const ISRAEL = (ref: string) => s('以色列地', 32.05, 35.29, ref, 'ex_shiloh', true);
const BOCHIM = (ref: string) => s('波金', 31.93, 35.22, ref, undefined, true);
const DEBORAH_PALM = (ref: string) => s('底波拉的棕树', 31.89, 35.23, ref, 'ex_ramah', true);
const KEDESH = (ref: string) => s('基低斯', 33.11, 35.531, ref, undefined, true);
const OPHRAH = (ref: string) => s('俄弗拉', 32.6, 35.29, ref, undefined, true);
const JORDAN_FORD = (ref: string, name = '约旦河渡口') => s(name, 32.25, 35.56, ref, undefined, true);
const SUCCOTH = (ref: string) => s('疏割', 32.196, 35.62, ref, undefined, true);
const PENUEL = (ref: string) => s('毗努伊勒', 32.184, 35.69, ref, undefined, true);
const GILEAD = (ref: string, name = '基列') => s(name, 32.19, 35.67, ref, 'ke_mahanaim', true);
const LEHI = (ref: string) => s('利希', 31.72, 35.0, ref, undefined, true);
const HEBRON_HILL = (ref: string) => s('希伯仑前的山顶', 31.535, 35.07, ref, undefined, true);
const SOREK = (ref: string) => s('梭烈谷', 31.76, 34.93, ref, undefined, true);
const EPHRAIM_HILLS = (ref: string) => s('以法莲山地', 32.0, 35.2, ref, undefined, true);

// ───────────────────────── 约书亚记 ─────────────────────────
export const JOSH_SHOTS = book('josh', [
  {
    id: 'spies', label: '两个探子窥探耶利哥', ref: '书 2:1',
    points: [SHITTIM('书 2:1'), v(31.845, 35.55), JERICHO('书 2:1')],
  },
  {
    id: 'crossing', label: '过约旦河，取耶利哥和艾城', ref: '书 3:1–8:30',
    points: [
      SHITTIM('书 3:1'), JORDAN('书 3:15–17'), GILGAL('书 4:19'), JERICHO('书 6:1'), v(31.9, 35.35), AI('书 7:2、8:1'),
      v(32.05, 35.27), EBAL('书 8:30'),
    ],
  },
  {
    id: 'south', label: '南方战役', ref: '书 10:7–43',
    points: [
      GILGAL('书 10:7'), v(31.88, 35.35), GIBEON('书 10:10'), BETH_HORON('书 10:10–11'), v(31.78, 34.98),
      MAKKEDAH('书 10:10、16、28'), LIBNAH('书 10:29'), LACHISH('书 10:31'), EGLON('书 10:34'), HEBRON('书 10:36'),
      DEBIR('书 10:38'), v(31.6, 35.15), v(31.8, 35.3), GILGAL('书 10:43'),
    ],
  },
  {
    id: 'north', label: '北方战役', ref: '书 11:5–10',
    points: [MEROM('书 11:5、7'), HAZOR('书 11:10')],
  },
  {
    id: 'east_tribes', label: '河东两支派半回去', ref: '书 22:9–10',
    points: [SHILOH('书 22:9'), v(32.06, 35.42), JORDAN_ALTAR('书 22:10')],
  },
], {
  1: at(SHITTIM('书 2:1')),
  2: at(JERICHO('书 2:1'), { id: 'spies', from: 0, to: 1 }),
  3: at(JORDAN('书 3:15–17'), { id: 'crossing', from: 0, to: 1 }),
  4: at(JORDAN('书 3:15–17'), { id: 'crossing', from: 1, to: 2, focus: 1 }),
  5: at(GILGAL('书 5:9–10')),
  6: at(JERICHO('书 6:1'), { id: 'crossing', from: 2, to: 3 }),
  7: at(AI('书 7:2、8:1'), { id: 'crossing', from: 3, to: 4 }),
  8: at(AI('书 7:2、8:1'), { id: 'crossing', from: 4, to: 5, focus: 4 }),
  9: at(GILGAL('书 9:6')),
  10: at(GIBEON('书 10:10'), { id: 'south', from: 0, to: 9, focus: 1 }),
  11: at(HAZOR('书 11:10'), { id: 'north', from: 0, to: 1 }),
  12: at(CANAAN('书 12:7')),
  13: at(CANAAN('书 13:7')),
  14: at(GILGAL('书 14:6')),
  15: at(HEBRON('书 15:13')),
  16: at(BETHEL('书 16:1')),
  17: at(SHECHEM('书 17:7')),
  18: at(SHILOH('书 18:1')),
  19: at(SHILOH('书 19:51')),
  20: at(SHILOH('书 19:51')),
  21: at(SHILOH('书 21:2')),
  22: at(JORDAN_ALTAR('书 22:10'), { id: 'east_tribes', from: 0, to: 1 }),
  23: at(ISRAEL('书 23:2')),
  24: at(SHECHEM('书 24:1')),
});

// ───────────────────────── 士师记 ─────────────────────────
export const JUDG_SHOTS = book('judg', [
  {
    id: 'judah', label: '犹大上去攻取', ref: '士 1:8–11',
    points: [JERUSALEM('士 1:8'), v(31.66, 35.17), HEBRON('士 1:10'), DEBIR('士 1:11')],
  },
  {
    id: 'deborah', label: '底波拉和巴拉出战', ref: '士 4:5–14',
    points: [DEBORAH_PALM('士 4:5'), ...ridge('bethel', 'jezreel'), v(32.6, 35.4), v(32.8, 35.42), v(32.96, 35.48), KEDESH('士 4:9–10'), v(32.85, 35.43), TABOR('士 4:12、14')],
  },
  {
    id: 'gideon', label: '基甸追赶米甸人', ref: '士 7:1–8:27',
    points: [
      HAROD('士 7:1'), v(32.42, 35.5), JORDAN_FORD('士 7:24、8:4'), SUCCOTH('士 8:5'), PENUEL('士 8:8'),
      v(32.25, 35.56), v(32.45, 35.5), OPHRAH('士 8:27'),
    ],
  },
  {
    id: 'samson_timnah', label: '参孙下亭拿', ref: '士 13:25–14:19',
    points: [ZORAH('士 13:25'), TIMNAH('士 14:1'), v(31.72, 34.75), ASHKELON('士 14:19')],
  },
  {
    id: 'samson_gaza', label: '参孙在迦萨', ref: '士 16:1–21',
    points: [GAZA('士 16:1'), v(31.5, 34.8), HEBRON_HILL('士 16:3'), v(31.65, 34.98), SOREK('士 16:4'), v(31.62, 34.7), GAZA('士 16:21')],
  },
  {
    id: 'levite_micah', label: '少年利未人到米迦家', ref: '士 17:8',
    points: [BETHLEHEM('士 17:8'), v(31.85, 35.2), EPHRAIM_HILLS('士 17:8')],
  },
  {
    id: 'dan_migration', label: '但支派北迁', ref: '士 18:11–29',
    points: [
      ZORAH('士 18:11'), KIRIATH_JEARIM('士 18:12'), EPHRAIM_HILLS('士 18:13'), ...ridge('shiloh', 'jezreel'), v(32.7, 35.4), v(32.88, 35.45), v(33.0, 35.5),
      DAN('士 18:29'),
    ],
  },
  {
    id: 'levite_gibeah', label: '利未人带妾回家', ref: '士 19:2–15',
    points: [BETHLEHEM('士 19:2'), JERUSALEM('士 19:10', '耶布斯'), GIBEAH('士 19:14')],
  },
  {
    id: 'benjamin_war', label: '以色列人攻打基比亚', ref: '士 20:1–20',
    points: [MIZPAH('士 20:1'), BETHEL('士 20:18'), v(31.88, 35.23), GIBEAH('士 20:19–20')],
  },
  {
    id: 'to_shiloh', label: '从伯特利到示罗', ref: '士 21:2–12',
    points: [BETHEL('士 21:2'), SHILOH('士 21:12')],
  },
], {
  1: at(JERUSALEM('士 1:8'), { id: 'judah', from: 0, to: 2, focus: 0 }),
  2: at(BOCHIM('士 2:1')),
  3: at(JERICHO('士 3:13', '棕树城')),
  4: at(TABOR('士 4:12、14'), { id: 'deborah', from: 0, to: 2 }),
  5: at(MEGIDDO_WATERS('士 5:19')),
  6: at(OPHRAH('士 6:11')),
  7: at(HAROD('士 7:1'), { id: 'gideon', from: 0, to: 1, focus: 0 }),
  8: at(OPHRAH('士 8:27'), { id: 'gideon', from: 1, to: 4 }),
  9: at(SHECHEM('士 9:1、6')),
  10: at(GILEAD('士 10:8、17')),
  11: at(GILEAD('士 11:11', '基列的米斯巴')),
  12: at(JORDAN_FORD('士 12:5')),
  13: at(ZORAH('士 13:2')),
  14: at(TIMNAH('士 14:1'), { id: 'samson_timnah', from: 0, to: 2, focus: 1 }),
  15: at(LEHI('士 15:9、14')),
  16: at(GAZA('士 16:21'), { id: 'samson_gaza', from: 0, to: 3 }),
  17: at(EPHRAIM_HILLS('士 17:8'), { id: 'levite_micah', from: 0, to: 1 }),
  18: at(DAN('士 18:29'), { id: 'dan_migration', from: 0, to: 3 }),
  19: at(GIBEAH('士 19:14'), { id: 'levite_gibeah', from: 0, to: 2 }),
  20: at(GIBEAH('士 20:19–20'), { id: 'benjamin_war', from: 0, to: 2 }),
  21: at(SHILOH('士 21:12'), { id: 'to_shiloh', from: 0, to: 1 }),
});
