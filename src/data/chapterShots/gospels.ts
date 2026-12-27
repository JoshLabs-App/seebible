/**
 * 四福音按章运镜数据（O-69 试做，2026-12-19）。
 * 每章的落点和每一站都挂经文出处；经文只写到地区、没点名，或位置学界有争议的站标 approx（示意点），
 * 并在 docs/CHAPTER-SHOTS.md「四福音：拿不准与没画的」登记。站与站之间的线是示意，经文没写的行程不画。
 * 一章主要篇幅在半路的，journey.focus 指向主要事件地（镜头停在那里，线仍画到章末那一站）。
 */
import type { BookShots, ChapterShot, ShotJourney, ShotPoint, ShotStop, ShotVia } from './types';

const s = (name: string, lat: number, lon: number, ref: string, placeId?: string, approx?: boolean): ShotStop => ({
  name, lat, lon, ref, ...(placeId ? { placeId } : {}), ...(approx ? { approx } : {}),
});
const v = (lat: number, lon: number): ShotVia => ({ via: true, lat, lon });

// —— 经文点名、位置公认的地点 ——
const JERUSALEM = (ref: string) => s('耶路撒冷', 31.7781, 35.2354, ref, 'gp_jerusalem');
const BETHLEHEM = (ref: string) => s('伯利恒', 31.7044, 35.2075, ref, 'gp_bethlehem');
const NAZARETH = (ref: string) => s('拿撒勒', 32.7021, 35.2978, ref, 'gp_nazareth');
const CAPERNAUM = (ref: string) => s('迦百农', 32.8803, 35.5753, ref, 'gp_capernaum');
const BETHSAIDA = (ref: string) => s('伯赛大', 32.9102, 35.6308, ref, 'gp_bethsaida');
const CANA = (ref: string) => s('迦拿', 32.7472, 35.3391, ref, 'gp_cana');
const NAIN = (ref: string) => s('拿因', 32.6305, 35.3472, ref, 'gp_nain');
const SYCHAR = (ref: string) => s('叙加', 32.2096, 35.2852, ref, 'gp_sychar');
const JERICHO = (ref: string) => s('耶利哥', 31.8535, 35.4342, ref, 'gp_jericho_nt');
const BETHANY = (ref: string, name = '伯大尼') => s(name, 31.7714, 35.2614, ref, 'gp_bethany_olives');
const OLIVET = (ref: string) => s('橄榄山', 31.7714, 35.2614, ref, 'gp_bethany_olives');
const BETHPHAGE = (ref: string) => s('伯法其', 31.7764, 35.2536, ref);
const CAESAREA_PHILIPPI = (ref: string) => s('该撒利亚腓立比', 33.2484, 35.6942, ref, 'gp_caesarea_philippi');
const GENNESARET = (ref: string) => s('革尼撒勒', 32.853, 35.522, ref);
const BETHANY_JORDAN = (ref: string, name = '约旦河外伯大尼') => s(name, 31.8371, 35.5471, ref, 'gp_bethany_jordan');
const SIDON = (ref: string) => s('西顿', 33.5606, 35.3758, ref);

// —— 示意点（经文只写到地区 / 没点名 / 位置有争议），逐条登记在 docs/CHAPTER-SHOTS.md ——
/** 经文只说「加利利」「各城各乡」：停在迦百农（太 4:13 耶稣的住处） */
const GALILEE = (ref: string, name = '加利利') => s(name, 32.8803, 35.5753, ref, 'gp_capernaum', true);
const LAKESIDE = (ref: string) => GALILEE(ref, '加利利海边');
const SERMON_MOUNT = (ref: string) => s('加利利的山上', 32.8806, 35.5556, ref, undefined, true);
const JORDAN = (ref: string) => s('约旦河', 31.8371, 35.5471, ref, 'gp_bethany_jordan', true);
const WILDERNESS = (ref: string) => s('旷野', 31.8742, 35.4314, ref, 'gp_judean_wilderness', true);
const BEYOND_JORDAN = (ref: string) => s('约旦河外', 31.9, 35.62, ref, undefined, true);
const EAST_SHORE = (ref: string, name: string) => s(name, 32.8256, 35.6497, ref, 'gp_gerasa', true);
const HIGH_MOUNTAIN = (ref: string) => s('高山', 33.2484, 35.6942, ref, 'gp_caesarea_philippi', true);
const TYRE_REGION = (ref: string, name: string) => s(name, 33.2705, 35.196, ref, 'gp_tyre_sidon', true);
const EGYPT = (ref: string) => s('埃及', 30.1294, 31.3075, ref, 'gp_egypt_refuge', true);
const SAMARIA_BORDER = (ref: string, name: string) => s(name, 32.46, 35.3, ref, undefined, true);
const ON_THE_WAY = (ref: string) => SAMARIA_BORDER(ref, '往耶路撒冷去的路上');

// —— 折点：只为让线贴着湖岸、河谷和山脊大路走 ——
const LAKE_WEST_SOUTH: ShotPoint[] = [v(32.868, 35.545), v(32.845, 35.52), v(32.79, 35.538), v(32.705, 35.575)];
const LAKE_WEST_NORTH: ShotPoint[] = [...LAKE_WEST_SOUTH].reverse();
const VALLEY_SOUTH: ShotPoint[] = [v(32.5, 35.56), v(32.2, 35.55), v(31.97, 35.52)];
const VALLEY_NORTH: ShotPoint[] = [...VALLEY_SOUTH].reverse();
const RIDGE_NORTH: ShotPoint[] = [v(31.95, 35.22), v(32.21, 35.28), v(32.46, 35.3)];
const RIDGE_SOUTH: ShotPoint[] = [...RIDGE_NORTH].reverse();
const JERICHO_ROAD_UP: ShotPoint[] = [v(31.8, 35.33)];
// 北西奈内陆大道（别是巴往西，D-551 同一条）：沿海潟湖以南，离海岸至少十来公里，通行推定
const TO_EGYPT: ShotPoint[] = [v(31.53, 35.1), v(31.38, 34.97), v(31.24, 34.84), v(31.1, 34.5), v(31.03, 33.85), v(30.9, 33.3), v(30.72, 32.8), v(30.68, 32.35), v(30.82, 31.82)];

const at = (stop: ShotStop, journey?: ChapterShot['journey']): ChapterShot => ({
  at: stop, basis: 'event', ...(journey ? { journey } : {}),
});
const book = (bookId: string, journeys: ShotJourney[], chapters: Record<number, ChapterShot>): BookShots => ({
  bookId, journeys: Object.fromEntries(journeys.map((j) => [j.id, j])), chapters,
});

// ───────────────────────── 马太福音 ─────────────────────────
export const MATT_SHOTS = book('matt', [
  {
    id: 'infancy', label: '逃往埃及、回拿撒勒', ref: '太 2:1–23',
    points: [BETHLEHEM('太 2:1'), ...TO_EGYPT, EGYPT('太 2:14'), ...[...TO_EGYPT].reverse(), v(31.95, 34.9), v(32.45, 35.05), NAZARETH('太 2:23')],
  },
  {
    id: 'to_capernaum', label: '退到加利利，住在迦百农', ref: '太 4:1–13',
    points: [WILDERNESS('太 4:1'), ...VALLEY_NORTH, v(32.6, 35.42), NAZARETH('太 4:13'), v(32.78, 35.42), v(32.845, 35.52), v(32.868, 35.545), CAPERNAUM('太 4:13')],
  },
  {
    id: 'gadara', label: '渡到加大拉人的地方', ref: '太 8:5–9:1',
    points: [CAPERNAUM('太 8:5'), EAST_SHORE('太 8:28', '加大拉人的地方'), CAPERNAUM('太 9:1')],
  },
  {
    id: 'north', label: '往推罗、西顿的境内', ref: '太 14:34–15:29',
    points: [GENNESARET('太 14:34'), v(33.0, 35.4), v(33.15, 35.27), TYRE_REGION('太 15:21', '推罗、西顿的境内'), v(33.15, 35.5), v(33.0, 35.66), v(32.9, 35.7), s('加利利海边', 32.8, 35.66, '太 15:29', undefined, true)],
  },
  {
    id: 'mountain', label: '从高山回迦百农', ref: '太 17:1–24',
    points: [HIGH_MOUNTAIN('太 17:1'), v(33.08, 35.63), v(32.93, 35.61), CAPERNAUM('太 17:24')],
  },
  {
    id: 'to_jerusalem', label: '上耶路撒冷', ref: '太 19:1–21:10',
    points: [CAPERNAUM('太 17:24、19:1'), ...LAKE_WEST_SOUTH, v(32.5, 35.58), v(32.2, 35.6), BEYOND_JORDAN('太 19:1'), v(31.86, 35.55), JERICHO('太 20:29'), ...JERICHO_ROAD_UP, BETHPHAGE('太 21:1'), JERUSALEM('太 21:10')],
  },
  {
    id: 'to_galilee', label: '门徒往加利利去', ref: '太 28:7–16',
    points: [JERUSALEM('太 28:1、11'), ...RIDGE_NORTH, v(32.65, 35.36), s('加利利约定的山', 32.8, 35.45, '太 28:16', undefined, true)],
  },
], {
  1: at(BETHLEHEM('太 2:1')),
  2: at(BETHLEHEM('太 2:1'), { id: 'infancy', from: 0, to: 2, focus: 0 }),
  3: at(JORDAN('太 3:6、13')),
  4: at(CAPERNAUM('太 4:13'), { id: 'to_capernaum', from: 0, to: 2 }),
  5: at(SERMON_MOUNT('太 5:1')),
  6: at(SERMON_MOUNT('太 5:1')),
  7: at(SERMON_MOUNT('太 5:1、7:28')),
  8: at(CAPERNAUM('太 8:5'), { id: 'gadara', from: 0, to: 1, focus: 0 }),
  9: at(CAPERNAUM('太 9:1'), { id: 'gadara', from: 1, to: 2 }),
  10: at(GALILEE('太 9:35')),
  11: at(GALILEE('太 11:1')),
  12: at(GALILEE('太 11:1')),
  13: at(LAKESIDE('太 13:1')),
  14: at(GENNESARET('太 14:34')),
  15: at(GENNESARET('太 14:34'), { id: 'north', from: 0, to: 2, focus: 0 }),
  16: at(CAESAREA_PHILIPPI('太 16:13')),
  17: at(HIGH_MOUNTAIN('太 17:1'), { id: 'mountain', from: 0, to: 1, focus: 0 }),
  18: at(CAPERNAUM('太 17:24')),
  19: at(BEYOND_JORDAN('太 19:1'), { id: 'to_jerusalem', from: 0, to: 1 }),
  20: at(JERICHO('太 20:29'), { id: 'to_jerusalem', from: 1, to: 2 }),
  21: at(JERUSALEM('太 21:10'), { id: 'to_jerusalem', from: 2, to: 4 }),
  22: at(JERUSALEM('太 21:23')),
  23: at(JERUSALEM('太 21:23、24:1')),
  24: at(OLIVET('太 24:3')),
  25: at(OLIVET('太 24:3')),
  26: at(JERUSALEM('太 26:18')),
  27: at(JERUSALEM('太 27:2、33')),
  28: at(JERUSALEM('太 28:1、11'), { id: 'to_galilee', from: 0, to: 1, focus: 0 }),
});

// ───────────────────────── 马可福音 ─────────────────────────
export const MARK_SHOTS = book('mark', [
  {
    id: 'baptism', label: '受洗、受试探、回加利利', ref: '可 1:9–21',
    points: [NAZARETH('可 1:9'), v(32.6, 35.42), ...VALLEY_SOUTH, JORDAN('可 1:9'), WILDERNESS('可 1:12'), ...VALLEY_NORTH, ...LAKE_WEST_NORTH, CAPERNAUM('可 1:21')],
  },
  {
    id: 'gerasa', label: '渡到格拉森人的地方', ref: '可 4:35–5:21',
    points: [LAKESIDE('可 4:1、35'), EAST_SHORE('可 5:1', '格拉森人的地方'), LAKESIDE('可 5:21')],
  },
  {
    id: 'north', label: '往推罗、西顿、低加波利', ref: '可 6:53–8:27',
    points: [
      GENNESARET('可 6:53'), v(33.0, 35.4), v(33.15, 35.27), TYRE_REGION('可 7:24', '推罗的境内'), v(33.42, 35.28), SIDON('可 7:31'),
      v(33.4, 35.58), v(33.1, 35.68), v(32.9, 35.72), s('低加波利境内', 32.75, 35.7, '可 7:31', undefined, true),
      v(32.86, 35.69), BETHSAIDA('可 8:22'), v(33.08, 35.63), CAESAREA_PHILIPPI('可 8:27'),
    ],
  },
  {
    id: 'mountain', label: '从高山回迦百农', ref: '可 9:2–33',
    points: [HIGH_MOUNTAIN('可 9:2'), v(33.08, 35.63), v(32.93, 35.61), CAPERNAUM('可 9:33')],
  },
  {
    id: 'to_jerusalem', label: '上耶路撒冷', ref: '可 10:1–11:11',
    points: [CAPERNAUM('可 9:33、10:1'), ...LAKE_WEST_SOUTH, v(32.5, 35.58), v(32.2, 35.6), BEYOND_JORDAN('可 10:1'), v(31.86, 35.55), JERICHO('可 10:46'), ...JERICHO_ROAD_UP, BETHANY('可 11:1', '伯法其和伯大尼'), JERUSALEM('可 11:11')],
  },
], {
  1: at(CAPERNAUM('可 1:21'), { id: 'baptism', from: 0, to: 3 }),
  2: at(CAPERNAUM('可 2:1')),
  3: at(LAKESIDE('可 3:7')),
  4: at(LAKESIDE('可 4:1、35'), { id: 'gerasa', from: 0, to: 1, focus: 0 }),
  5: at(LAKESIDE('可 5:21'), { id: 'gerasa', from: 1, to: 2 }),
  6: at(GENNESARET('可 6:53')),
  7: at(GENNESARET('可 6:53'), { id: 'north', from: 0, to: 3, focus: 0 }),
  8: at(CAESAREA_PHILIPPI('可 8:27'), { id: 'north', from: 3, to: 5 }),
  9: at(HIGH_MOUNTAIN('可 9:2'), { id: 'mountain', from: 0, to: 1, focus: 0 }),
  10: at(BEYOND_JORDAN('可 10:1'), { id: 'to_jerusalem', from: 0, to: 2, focus: 1 }),
  11: at(JERUSALEM('可 11:11'), { id: 'to_jerusalem', from: 2, to: 4 }),
  12: at(JERUSALEM('可 11:27')),
  13: at(OLIVET('可 13:3')),
  14: at(JERUSALEM('可 14:13、16')),
  15: at(JERUSALEM('可 15:1、22')),
  16: at(JERUSALEM('可 16:2')),
});

// ───────────────────────── 路加福音 ─────────────────────────
export const LUKE_SHOTS = book('luke', [
  {
    id: 'visitation', label: '马利亚往山地去', ref: '路 1:26–40',
    points: [NAZARETH('路 1:26'), v(32.6, 35.33), ...RIDGE_SOUTH, s('犹大山地的一座城', 31.7667, 35.1622, '路 1:39', undefined, true)],
  },
  {
    id: 'birth', label: '上伯利恒、献殿、回拿撒勒', ref: '路 2:4–39',
    points: [NAZARETH('路 2:4'), v(32.6, 35.33), ...RIDGE_SOUTH, v(31.79, 35.225), BETHLEHEM('路 2:4'), JERUSALEM('路 2:22'), ...RIDGE_NORTH, v(32.6, 35.33), NAZARETH('路 2:39')],
  },
  {
    id: 'to_capernaum', label: '回加利利，到拿撒勒、迦百农', ref: '路 4:1–31',
    points: [WILDERNESS('路 4:1'), ...VALLEY_NORTH, v(32.6, 35.42), NAZARETH('路 4:16'), v(32.78, 35.42), v(32.845, 35.52), v(32.868, 35.545), CAPERNAUM('路 4:31')],
  },
  {
    id: 'nain', label: '往拿因去', ref: '路 7:1–11',
    points: [CAPERNAUM('路 7:1'), v(32.868, 35.545), v(32.845, 35.52), v(32.78, 35.45), NAIN('路 7:11')],
  },
  {
    id: 'gerasa', label: '渡到格拉森人的地方', ref: '路 8:22–40',
    points: [GALILEE('路 8:1、22'), EAST_SHORE('路 8:26', '格拉森人的地方'), GALILEE('路 8:40')],
  },
  {
    id: 'to_jerusalem', label: '定意向耶路撒冷去', ref: '路 9:51–19:45',
    points: [
      BETHSAIDA('路 9:10'), v(32.9, 35.6), v(32.88, 35.575), ...LAKE_WEST_SOUTH, v(32.62, 35.42),
      SAMARIA_BORDER('路 9:52', '撒玛利亚的一个村庄'), v(32.45, 35.52), v(32.2, 35.55), v(31.97, 35.52),
      JERICHO('路 18:35、19:1'), ...JERICHO_ROAD_UP, BETHANY('路 19:29', '伯法其和伯大尼'), JERUSALEM('路 19:41、45'),
    ],
  },
  {
    id: 'emmaus', label: '往以马忤斯去又回来', ref: '路 24:13–33',
    points: [JERUSALEM('路 24:13'), v(31.82, 35.12), s('以马忤斯', 31.8394, 34.9894, '路 24:13', 'gp_emmaus', true), v(31.82, 35.12), JERUSALEM('路 24:33')],
  },
], {
  1: at(s('犹大山地的一座城', 31.7667, 35.1622, '路 1:39', undefined, true), { id: 'visitation', from: 0, to: 1 }),
  2: at(BETHLEHEM('路 2:4'), { id: 'birth', from: 0, to: 3, focus: 1 }),
  3: at(JORDAN('路 3:3')),
  4: at(NAZARETH('路 4:16'), { id: 'to_capernaum', from: 0, to: 2, focus: 1 }),
  5: at(s('革尼撒勒湖边', 32.853, 35.522, '路 5:1', undefined, true)),
  6: at(GALILEE('路 4:44')),
  7: at(NAIN('路 7:11'), { id: 'nain', from: 0, to: 1 }),
  8: at(GALILEE('路 8:40'), { id: 'gerasa', from: 0, to: 2 }),
  9: at(BETHSAIDA('路 9:10'), { id: 'to_jerusalem', from: 0, to: 1, focus: 0 }),
  10: at(ON_THE_WAY('路 9:51、10:38')),
  11: at(ON_THE_WAY('路 9:51')),
  12: at(ON_THE_WAY('路 9:51')),
  13: at(ON_THE_WAY('路 13:22')),
  14: at(ON_THE_WAY('路 13:22')),
  15: at(ON_THE_WAY('路 13:22')),
  16: at(ON_THE_WAY('路 13:22')),
  17: at(SAMARIA_BORDER('路 17:11', '撒玛利亚和加利利交界')),
  18: at(JERICHO('路 18:35、19:1'), { id: 'to_jerusalem', from: 1, to: 2 }),
  19: at(JERUSALEM('路 19:41、45'), { id: 'to_jerusalem', from: 2, to: 4 }),
  20: at(JERUSALEM('路 20:1')),
  21: at(JERUSALEM('路 21:37')),
  22: at(JERUSALEM('路 22:10')),
  23: at(JERUSALEM('路 23:1、33')),
  24: at(JERUSALEM('路 24:33'), { id: 'emmaus', from: 0, to: 2 }),
});

// ───────────────────────── 约翰福音 ─────────────────────────
export const JOHN_SHOTS = book('john', [
  {
    id: 'cana', label: '往加利利，又上耶路撒冷', ref: '约 1:43–2:13',
    points: [
      BETHANY_JORDAN('约 1:28'), ...VALLEY_NORTH, v(32.7, 35.5), CANA('约 2:1'), v(32.8, 35.45), v(32.845, 35.52), v(32.868, 35.545), CAPERNAUM('约 2:12'),
      ...LAKE_WEST_SOUTH, ...VALLEY_SOUTH, v(31.86, 35.45), ...JERICHO_ROAD_UP, JERUSALEM('约 2:13'),
    ],
  },
  {
    id: 'samaria', label: '经过撒玛利亚往加利利', ref: '约 4:3–46',
    points: [s('犹太', 31.7781, 35.2354, '约 4:3', 'gp_jerusalem', true), v(31.95, 35.22), SYCHAR('约 4:5'), v(32.46, 35.3), v(32.62, 35.33), CANA('约 4:46')],
  },
  {
    id: 'lake', label: '渡海往迦百农', ref: '约 6:1–24',
    points: [s('加利利海那边', 32.895, 35.64, '约 6:1', undefined, true), CAPERNAUM('约 6:17、24')],
  },
  {
    id: 'feast', label: '上耶路撒冷过住棚节', ref: '约 7:1–14',
    points: [GALILEE('约 7:1、9'), ...LAKE_WEST_SOUTH, ...VALLEY_SOUTH, v(31.86, 35.45), ...JERICHO_ROAD_UP, JERUSALEM('约 7:10、14')],
  },
  {
    id: 'bethany', label: '约旦河外、伯大尼、以法莲、耶路撒冷', ref: '约 10:40–12:12',
    points: [
      JERUSALEM('约 10:22'), ...JERICHO_ROAD_UP, v(31.85, 35.45), BETHANY_JORDAN('约 10:40', '约旦河外'), v(31.85, 35.45), ...JERICHO_ROAD_UP,
      BETHANY('约 11:1、18'), v(31.85, 35.27), s('以法莲', 31.954, 35.3, '约 11:54', undefined, true), v(31.85, 35.27), BETHANY('约 12:1'), JERUSALEM('约 12:12'),
    ],
  },
], {
  1: at(BETHANY_JORDAN('约 1:28')),
  2: at(JERUSALEM('约 2:13'), { id: 'cana', from: 0, to: 3 }),
  3: at(JERUSALEM('约 2:23')),
  4: at(SYCHAR('约 4:5'), { id: 'samaria', from: 0, to: 2, focus: 1 }),
  5: at(JERUSALEM('约 5:1')),
  6: at(CAPERNAUM('约 6:17、24'), { id: 'lake', from: 0, to: 1 }),
  7: at(JERUSALEM('约 7:10、14'), { id: 'feast', from: 0, to: 1 }),
  8: at(JERUSALEM('约 8:2')),
  9: at(JERUSALEM('约 9:7')),
  10: at(JERUSALEM('约 10:22'), { id: 'bethany', from: 0, to: 1, focus: 0 }),
  11: at(BETHANY('约 11:1、18'), { id: 'bethany', from: 1, to: 3, focus: 2 }),
  12: at(JERUSALEM('约 12:12'), { id: 'bethany', from: 3, to: 5 }),
  13: at(JERUSALEM('约 13:1')),
  14: at(JERUSALEM('约 13:1')),
  15: at(JERUSALEM('约 13:1')),
  16: at(JERUSALEM('约 13:1')),
  17: at(JERUSALEM('约 13:1、18:1')),
  18: at(JERUSALEM('约 18:1、28')),
  19: at(JERUSALEM('约 19:13、17')),
  20: at(JERUSALEM('约 20:1、19')),
  21: at(s('提比哩亚海边', 32.8735, 35.549, '约 21:1', undefined, true)),
});
