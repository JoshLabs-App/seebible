/**
 * 列王纪上下按章运镜数据（O-69 铺开第四批，2026-12-20，D-557）。
 * 每章的落点和每一站都挂经文出处；遗址位置没有定论、经文只写到地区的站标 approx（示意点），
 * 并在 docs/CHAPTER-SHOTS.md「列王纪上下：拿不准与没画的」登记。经文没点名的行程不画。
 */
import { ALEPPO_TO_HARAN, EUPHRATES_ROAD, LACHISH_TO_JERUSALEM, RIBLAH_TO_ALEPPO, SAMARIA_TO_HAMATH, TO_HAMATH, ridge } from './corridors';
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
const JERUSALEM = (ref: string, name = '耶路撒冷') => s(name, 31.778, 35.235, ref, 'ke_jerusalem_temple');
const GIHON = (ref: string) => s('基训', 31.773, 35.237, ref, 'ke_jerusalem_temple');
const GIBEON = (ref: string) => s('基遍', 31.85, 35.18, ref, 'ex_gibeon');
const SHECHEM = (ref: string) => s('示剑', 32.2137, 35.2818, ref, 'ex_shechem_ebal');
const BETHEL = (ref: string) => s('伯特利', 31.93, 35.22, ref);
const SHILOH = (ref: string) => s('示罗', 32.05, 35.29, ref, 'ex_shiloh');
const TIRZAH = (ref: string) => s('得撒', 32.287, 35.338, ref);
const SAMARIA = (ref: string) => s('撒玛利亚', 32.276, 35.195, ref, 'ke_samaria');
const ZAREPHATH = (ref: string) => s('撒勒法', 33.455, 35.291, ref, 'ke_sidon_zarephath');
const CARMEL = (ref: string) => s('迦密山', 32.668, 35.075, ref, 'ke_carmel');
const JEZREEL = (ref: string) => s('耶斯列', 32.558, 35.328, ref, 'ke_jezreel');
const BEERSHEBA = (ref: string) => s('别是巴', 31.245, 34.84, ref);
const JERICHO = (ref: string) => s('耶利哥', 31.87, 35.44, ref, 'ex_jericho');
const SHUNEM = (ref: string) => s('书念', 32.606, 35.33, ref);
const DOTHAN = (ref: string) => s('多坍', 32.413, 35.24, ref);
const DAMASCUS = (ref: string) => s('大马色', 33.51, 36.29, ref);
const KIR_HARESETH = (ref: string) => s('吉珥哈列设', 31.18, 35.7, ref);
const LACHISH = (ref: string) => s('拉吉', 31.565, 34.849, ref, 'ke_lachish');
const RIBLAH = (ref: string) => s('利比拉', 34.455, 36.565, ref, 'ke_riblah');
const BABYLON = (ref: string) => s('巴比伦', 32.542, 44.421, ref, 'ke_babylon');

// —— 示意点（位置没有定论，或经文只写到地区），逐条登记在 docs/CHAPTER-SHOTS.md ——
const GIBBETHON = (ref: string) => s('基比顿', 31.87, 34.86, ref, undefined, true);
const CHERITH = (ref: string) => s('基立溪', 32.3, 35.6, ref, undefined, true);
const HOREB = (ref: string) => s('何烈山', 28.54, 33.97, ref, 'ex_sinai', true);
const RAMOTH = (ref: string) => s('基列的拉末', 32.53, 36.01, ref, undefined, true);
const GILGAL_NORTH = (ref: string) => s('吉甲', 32.03, 35.22, ref, undefined, true);
const JORDAN = (ref: string, lat = 31.845, lon = 35.55) => s('约旦河', lat, lon, ref, undefined, true);
const EDOM_WILD = (ref: string) => s('以东旷野', 30.9, 35.45, ref, undefined, true);
const ARAM = (ref: string) => s('亚兰', 33.51, 36.29, ref, undefined, true);
const ELISHA_HOUSE = (ref: string) => s('撒玛利亚', 32.276, 35.195, ref, 'ke_samaria', true);
const GOZAN = (ref: string) => s('歌散', 36.826, 40.04, ref, 'ke_gozan', true);

// 往两河流域的大路（经大马色、哈马、亚勒坡，沿伯拉河下去）：只为让线沿着肥沃月湾走
// 往两河流域的大路与山脊大道、迦南到埃及的内陆路在 corridors.ts

// ───────────────────────── 列王纪上 ─────────────────────────
export const KGS1_SHOTS = book('1kgs', [
  {
    id: 'gibeon', label: '所罗门上基遍献祭', ref: '王上 3:1–5',
    points: [JERUSALEM('王上 3:1'), GIBEON('王上 3:4–5')],
  },
  {
    id: 'jeroboam_wife', label: '耶罗波安的妻求问亚希雅', ref: '王上 14:4–17',
    points: [SHILOH('王上 14:4'), v(32.2, 35.3), TIRZAH('王上 14:17')],
  },
  {
    id: 'omri', label: '暗利作王，迁都撒玛利亚', ref: '王上 16:15–24',
    points: [GIBBETHON('王上 16:15、17'), v(32.1, 35.1), TIRZAH('王上 16:17'), SAMARIA('王上 16:24')],
  },
  {
    id: 'elijah', label: '以利亚的行程', ref: '王上 17:3–19:8',
    points: [
      CHERITH('王上 17:3、5'), v(32.7, 35.45), v(33.1, 35.35), ZAREPHATH('王上 17:9–10'), v(33.05, 35.3), CARMEL('王上 18:19–20'),
      JEZREEL('王上 18:45–46'), ...ridge('jezreel', 'hebron'), v(31.53, 35.1), BEERSHEBA('王上 19:3'), v(30.3, 34.6), v(29.3, 34.3), HOREB('王上 19:8'),
    ],
  },
  {
    id: 'ramoth', label: '亚哈攻基列的拉末', ref: '王上 22:10–29',
    points: [SAMARIA('王上 22:10'), v(32.45, 35.52), v(32.5, 35.8), RAMOTH('王上 22:29')],
  },
], {
  1: at(GIHON('王上 1:38')),
  2: at(JERUSALEM('王上 2:36')),
  3: at(GIBEON('王上 3:4–5'), { id: 'gibeon', from: 0, to: 1 }),
  4: at(JERUSALEM('王上 3:15')),
  5: at(JERUSALEM('王上 3:15')),
  6: at(JERUSALEM('王上 6:1', '耶路撒冷圣殿')),
  7: at(JERUSALEM('王上 6:1', '耶路撒冷圣殿')),
  8: at(JERUSALEM('王上 8:1')),
  9: at(JERUSALEM('王上 9:15')),
  10: at(JERUSALEM('王上 10:2')),
  11: at(JERUSALEM('王上 11:7')),
  12: at(SHECHEM('王上 12:1')),
  13: at(BETHEL('王上 13:1')),
  14: at(SHILOH('王上 14:4'), { id: 'jeroboam_wife', from: 0, to: 1, focus: 0 }),
  15: at(JERUSALEM('王上 15:2、10')),
  16: at(SAMARIA('王上 16:24'), { id: 'omri', from: 0, to: 2 }),
  17: at(ZAREPHATH('王上 17:9–10'), { id: 'elijah', from: 0, to: 1 }),
  18: at(CARMEL('王上 18:19–20'), { id: 'elijah', from: 1, to: 3, focus: 2 }),
  19: at(HOREB('王上 19:8'), { id: 'elijah', from: 3, to: 5 }),
  20: at(SAMARIA('王上 20:1')),
  21: at(JEZREEL('王上 21:1')),
  22: at(SAMARIA('王上 22:10'), { id: 'ramoth', from: 0, to: 1, focus: 0 }),
});

// ───────────────────────── 列王纪下 ─────────────────────────
export const KGS2_SHOTS = book('2kgs', [
  {
    id: 'elijah_taken', label: '以利亚被接升天', ref: '王下 2:1–25',
    points: [
      GILGAL_NORTH('王下 2:1'), BETHEL('王下 2:2'), JERICHO('王下 2:4'), JORDAN('王下 2:6–8'), JERICHO('王下 2:18'),
      BETHEL('王下 2:23'), v(32.3, 35.2), CARMEL('王下 2:25'), SAMARIA('王下 2:25'),
    ],
  },
  {
    id: 'moab_war', label: '三王攻摩押', ref: '王下 3:6–25',
    points: [
      SAMARIA('王下 3:6'), v(32.2137, 35.2818), ...ridge('shechem', 'jerusalem'), v(31.778, 35.235), ...ridge('jerusalem', 'hebron'), v(31.53, 35.1), v(31.25, 35.12), v(30.95, 35.3), EDOM_WILD('王下 3:8–9'),
      v(31.0, 35.6), KIR_HARESETH('王下 3:25'),
    ],
  },
  {
    id: 'shunem', label: '书念妇人求见以利沙', ref: '王下 4:8–37',
    points: [SHUNEM('王下 4:8'), v(32.62, 35.2), CARMEL('王下 4:25'), v(32.62, 35.2), SHUNEM('王下 4:32')],
  },
  {
    id: 'naaman', label: '乃缦得洁净', ref: '王下 5:1–14',
    points: [ARAM('王下 5:1、12'), v(32.9, 35.9), v(32.55, 35.55), ELISHA_HOUSE('王下 5:3、9'), v(32.25, 35.4), JORDAN('王下 5:14', 32.2, 35.56)],
  },
  {
    id: 'dothan', label: '亚兰军被领到撒玛利亚', ref: '王下 6:13–20',
    points: [DOTHAN('王下 6:13'), SAMARIA('王下 6:19–20')],
  },
  {
    id: 'jehu', label: '耶户受膏、除灭亚哈家', ref: '王下 9:1–10:17',
    points: [RAMOTH('王下 9:1、4'), v(32.5, 35.8), v(32.5, 35.55), JEZREEL('王下 9:16、30'), v(32.42, 35.27), SAMARIA('王下 10:17')],
  },
  {
    id: 'israel_exile', label: '以色列人被掳到亚述', ref: '王下 17:5–6',
    points: [SAMARIA('王下 17:5'), ...SAMARIA_TO_HAMATH, ...RIBLAH_TO_ALEPPO, v(36.2, 37.15), ...ALEPPO_TO_HARAN, v(36.867, 39.027), GOZAN('王下 17:6')],
  },
  {
    id: 'rabshakeh', label: '亚述王从拉吉差兵围耶路撒冷', ref: '王下 18:17',
    points: [LACHISH('王下 18:14、17'), ...LACHISH_TO_JERUSALEM, JERUSALEM('王下 18:17')],
  },
  {
    id: 'exile_597', label: '约雅斤被掳到巴比伦', ref: '王下 24:10–15',
    points: [JERUSALEM('王下 24:10'), ...TO_HAMATH, ...EUPHRATES_ROAD, BABYLON('王下 24:15')],
  },
  {
    id: 'exile_586', label: '耶路撒冷陷落，犹大人被掳', ref: '王下 25:1–21',
    points: [JERUSALEM('王下 25:1'), ...TO_HAMATH.slice(0, -1), RIBLAH('王下 25:6'), ...EUPHRATES_ROAD, BABYLON('王下 25:7')],
  },
], {
  1: at(SAMARIA('王下 1:2')),
  2: at(JORDAN('王下 2:6–8'), { id: 'elijah_taken', from: 0, to: 7, focus: 3 }),
  3: at(KIR_HARESETH('王下 3:25'), { id: 'moab_war', from: 0, to: 2 }),
  4: at(SHUNEM('王下 4:32'), { id: 'shunem', from: 0, to: 2 }),
  5: at(ELISHA_HOUSE('王下 5:3、9'), { id: 'naaman', from: 0, to: 2, focus: 1 }),
  6: at(SAMARIA('王下 6:19–20'), { id: 'dothan', from: 0, to: 1 }),
  7: at(SAMARIA('王下 7:1')),
  8: at(DAMASCUS('王下 8:7')),
  9: at(JEZREEL('王下 9:16、30'), { id: 'jehu', from: 0, to: 1 }),
  10: at(SAMARIA('王下 10:17'), { id: 'jehu', from: 1, to: 2 }),
  11: at(JERUSALEM('王下 11:3–4', '耶和华的殿')),
  12: at(JERUSALEM('王下 12:1')),
  13: at(SAMARIA('王下 13:1、10')),
  14: at(JERUSALEM('王下 14:2')),
  15: at(SAMARIA('王下 15:8')),
  16: at(JERUSALEM('王下 16:2、5')),
  17: at(SAMARIA('王下 17:5'), { id: 'israel_exile', from: 0, to: 1, focus: 0 }),
  18: at(JERUSALEM('王下 18:17'), { id: 'rabshakeh', from: 0, to: 1 }),
  19: at(JERUSALEM('王下 19:10、21')),
  20: at(JERUSALEM('王下 18:2')),
  21: at(JERUSALEM('王下 21:1')),
  22: at(JERUSALEM('王下 22:1、14')),
  23: at(JERUSALEM('王下 23:1')),
  24: at(JERUSALEM('王下 24:10'), { id: 'exile_597', from: 0, to: 1, focus: 0 }),
  25: at(JERUSALEM('王下 25:1'), { id: 'exile_586', from: 0, to: 2, focus: 0 }),
});
