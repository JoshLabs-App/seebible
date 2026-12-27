/**
 * 先知书（大小先知 17 卷）与启示录按章运镜数据（O-69 铺开收尾，2026-12-21，D-557）。
 * 先知书大多没有行程：经文点名了地点的章停那里（basis: event），其余停先知所在地（basis: author，取 1:1 的地方）；
 * 针对某国的预言（俄巴底亚书、那鸿书）停那个国家（basis: recipient）。只有耶利米书、但以理书有被掳和逃难的路线。
 * 启示录停在拔摩岛（约翰领受异象之地，启 1:9），二、三章的七封信停在收信的教会。
 * 位置没有定论、经文只写到地区的标 approx，逐卷登记在 docs/CHAPTER-SHOTS.md「先知书与启示录：拿不准与没画的」。
 */
import { EUPHRATES_ROAD, TO_HAMATH, ridge, toEgypt } from './corridors';
import type { BookShots, ChapterShot, ShotJourney, ShotStop, ShotVia } from './types';

const s = (name: string, lat: number, lon: number, ref: string, placeId?: string, approx?: boolean): ShotStop => ({
  name, lat, lon, ref, ...(placeId ? { placeId } : {}), ...(approx ? { approx } : {}),
});
const v = (lat: number, lon: number): ShotVia => ({ via: true, lat, lon });
type Basis = ChapterShot['basis'];
const ch = (stop: ShotStop, basis: Basis = 'event', journey?: ChapterShot['journey']): ChapterShot => ({ at: stop, basis, ...(journey ? { journey } : {}) });
/** 全卷默认停同一处，overrides 里的章另有地点 */
const still = (bookId: string, n: number, def: ChapterShot, overrides: Record<number, ChapterShot> = {}, journeys: ShotJourney[] = []): BookShots => ({
  bookId,
  journeys: Object.fromEntries(journeys.map((j) => [j.id, j])),
  chapters: Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, overrides[i + 1] ?? def])),
});
const range = (from: number, to: number, shot: ChapterShot): Record<number, ChapterShot> =>
  Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [from + i, shot]));

const JERUSALEM = (ref: string, name = '耶路撒冷', approx = false) => s(name, 31.778, 35.235, ref, 'ke_jerusalem_temple', approx);
const ANATHOTH = (ref: string) => s('亚拿突', 31.82, 35.26, ref, 'ke_anathoth');
const SAMARIA = (ref: string, approx = false) => s('撒玛利亚', 32.276, 35.195, ref, 'ke_samaria', approx);
const BETHEL = (ref: string, name = '伯特利') => s(name, 31.93, 35.22, ref);
const TEKOA = (ref: string) => s('提哥亚', 31.64, 35.23, ref, 'ke_tekoa');
const BABYLON = (ref: string, approx = false) => s('巴比伦', 32.542, 44.421, ref, 'ke_babylon', approx);
const SUSA = (ref: string, name = '书珊城') => s(name, 32.19, 48.25, ref, 'ke_susa');
const NINEVEH = (ref: string, name = '尼尼微', approx = false) => s(name, 36.36, 43.15, ref, 'ke_nineveh', approx);
const RIBLAH = (ref: string) => s('利比拉', 34.455, 36.565, ref, 'ke_riblah');
const RAMAH = (ref: string) => s('拉玛', 31.84, 35.24, ref, 'ex_ramah');
const MIZPAH = (ref: string, name = '米斯巴') => s(name, 31.9, 35.2, ref, 'ex_mizpah', true);
const TAHPANHES = (ref: string, name = '答比匿') => s(name, 30.87, 32.2, ref, undefined, true);
const KEBAR = (ref: string) => s('迦巴鲁河边', 32.1, 45.2, ref, undefined, true);
const JOPPA = (ref: string) => s('约帕', 32.05, 34.75, ref, 'ke_joppa');
const MORESHETH = (ref: string) => s('摩利沙', 31.6, 34.9, ref, undefined, true);
const EDOM = (ref: string, name = '以东') => s(name, 30.35, 35.45, ref, 'gen_seir', true);
const PATMOS = (ref: string) => s('拔摩岛', 37.31, 26.55, ref, 'ap_patmos');
const EPHESUS = (ref: string) => s('以弗所', 37.9411, 27.3414, ref, 'ap_ephesus');
const SMYRNA = (ref: string) => s('士每拿', 38.4192, 27.1436, ref, 'ap_smyrna');
const PERGAMUM = (ref: string) => s('别迦摩', 39.1325, 27.1842, ref, 'ap_pergamum');
const THYATIRA = (ref: string) => s('推雅推喇', 38.9219, 27.8375, ref, 'ap_thyatira');
const SARDIS = (ref: string) => s('撒狄', 38.4883, 28.0403, ref, 'ap_sardis');
const PHILADELPHIA = (ref: string) => s('非拉铁非', 38.3506, 28.5172, ref, 'ap_philadelphia');
const LAODICEA = (ref: string) => s('老底嘉', 37.8358, 29.1086, ref, 'ap_laodicea');
/** 启 2–3 七封信：按信的先后连线（以弗所、士每拿、别迦摩、推雅推喇、撒狄、非拉铁非、老底嘉），也是亚细亚驿道的顺序 */
const SEVEN_CHURCHES: ShotJourney = {
  id: 'rev-seven-churches',
  label: '亚细亚七教会',
  ref: '启 2:1–3:22',
  points: [EPHESUS('启 2:1'), SMYRNA('启 2:8'), PERGAMUM('启 2:12'), THYATIRA('启 2:18'), SARDIS('启 3:1'), PHILADELPHIA('启 3:7'), LAODICEA('启 3:14')],
};
const DURA = (ref: string, name = '杜拉平原') => s(name, 32.4, 44.3, ref, undefined, true);
const JONAH_SEA = (ref: string) => s('地中海（约帕外海）', 32.0, 34.4, ref, undefined, true);

// 往两河流域的大路、迦南到埃及的内陆路在 corridors.ts

const PROPHET_SHOTS_BY_ID: Record<string, BookShots> = {
  isa: still('isa', 66, ch(JERUSALEM('赛 1:1'), 'author')),
  jer: still('jer', 52, ch(JERUSALEM('耶 2:2'), 'author'), {
    1: ch(ANATHOTH('耶 1:1'), 'author'),
    7: ch(JERUSALEM('耶 7:2', '耶路撒冷（殿门）')),
    18: ch(JERUSALEM('耶 18:2', '耶路撒冷（窑匠的家）')),
    19: ch(JERUSALEM('耶 19:2', '耶路撒冷（欣嫩子谷）')),
    20: ch(JERUSALEM('耶 20:1', '耶路撒冷（耶和华殿）')),
    26: ch(JERUSALEM('耶 26:2', '耶路撒冷（耶和华殿院）')),
    28: ch(JERUSALEM('耶 28:1', '耶路撒冷（耶和华殿）')),
    32: ch(JERUSALEM('耶 32:2', '耶路撒冷（护卫兵的院）')),
    33: ch(JERUSALEM('耶 33:1', '耶路撒冷（护卫兵的院）')),
    35: ch(JERUSALEM('耶 35:2、4', '耶路撒冷（耶和华殿）')),
    36: ch(JERUSALEM('耶 36:10', '耶路撒冷（耶和华殿）')),
    37: ch(JERUSALEM('耶 37:21', '耶路撒冷（护卫兵的院）')),
    38: ch(JERUSALEM('耶 38:6', '耶路撒冷（护卫兵的院）')),
    39: ch(JERUSALEM('耶 39:1–2'), 'event', { id: 'zedekiah_riblah', from: 0, to: 1, focus: 0 }),
    40: ch(MIZPAH('耶 40:6'), 'event', { id: 'gedaliah', from: 0, to: 1 }),
    41: ch(MIZPAH('耶 41:1')),
    42: ch(MIZPAH('耶 41:17；42:1', '米斯巴一带')),
    43: ch(TAHPANHES('耶 43:7'), 'event', { id: 'to_egypt', from: 0, to: 1 }),
    44: ch(TAHPANHES('耶 44:1', '埃及（答比匿等处）')),
    52: ch(JERUSALEM('耶 52:4'), 'event', { id: 'zedekiah', from: 0, to: 2, focus: 0 }),
  }, [
    { id: 'zedekiah_riblah', label: '西底家被带到利比拉', ref: '耶 39:1–7', points: [JERUSALEM('耶 39:1–2'), ...TO_HAMATH.slice(0, -1), RIBLAH('耶 39:5')] },
    { id: 'gedaliah', label: '余民从拉玛到米斯巴', ref: '耶 40:1–6', points: [RAMAH('耶 40:1'), MIZPAH('耶 40:6')] },
    { id: 'to_egypt', label: '余民逃往埃及', ref: '耶 43:5–7', points: [MIZPAH('耶 43:5'), ...ridge('bethel', 'hebron'), v(31.53, 35.1), v(31.245, 34.84), ...toEgypt('goshen'), TAHPANHES('耶 43:7')] },
    { id: 'zedekiah', label: '耶路撒冷陷落，西底家被掳到巴比伦', ref: '耶 52:4–11', points: [JERUSALEM('耶 52:4'), ...TO_HAMATH.slice(0, -1), RIBLAH('耶 52:9'), ...EUPHRATES_ROAD, BABYLON('耶 52:11')] },
  ]),
  lam: still('lam', 5, ch(JERUSALEM('哀 1:1'), 'author')),
  ezek: still('ezek', 48, ch(KEBAR('结 1:1、3'), 'author'), {
    ...range(1, 3, ch(KEBAR('结 1:1、3'))),
    ...range(8, 11, ch(JERUSALEM('结 8:3', '耶路撒冷（殿）'))),
    ...range(40, 48, ch(JERUSALEM('结 40:2', '以色列地（耶路撒冷的殿）'))),
  }),
  dan: still('dan', 12, ch(BABYLON('但 1:2'), 'event'), {
    1: ch(BABYLON('但 1:2'), 'event', { id: 'exile', from: 0, to: 1 }),
    3: ch(DURA('但 3:1')),
    8: ch(SUSA('但 8:2')),
  }, [
    { id: 'exile', label: '但以理被掳到巴比伦', ref: '但 1:1–6', points: [JERUSALEM('但 1:1'), ...TO_HAMATH, ...EUPHRATES_ROAD, BABYLON('但 1:2')] },
  ]),
  hos: still('hos', 14, ch(SAMARIA('何 7:1', true), 'author')),
  joel: still('joel', 3, ch(JERUSALEM('珥 2:1', '耶路撒冷（锡安）'), 'author')),
  amos: still('amos', 9, ch(TEKOA('摩 1:1'), 'author'), {
    3: ch(SAMARIA('摩 3:9')), 4: ch(SAMARIA('摩 4:1')), 5: ch(BETHEL('摩 5:5')), 6: ch(SAMARIA('摩 6:1')),
    7: ch(BETHEL('摩 7:10–13')), 8: ch(SAMARIA('摩 8:14')), 9: ch(BETHEL('摩 7:13；9:1', '伯特利（坛旁）')),
  }),
  obad: still('obad', 1, ch(EDOM('俄 1:1'), 'recipient')),
  jonah: still('jonah', 4, ch(JOPPA('拿 1:3')), {
    2: ch(JONAH_SEA('拿 2:1–3')),
    3: ch(NINEVEH('拿 3:3')),
    4: ch(NINEVEH('拿 4:5')),
  }),
  mic: still('mic', 7, ch(MORESHETH('弥 1:1'), 'author')),
  nah: still('nah', 3, ch(NINEVEH('鸿 1:1'), 'recipient')),
  hab: still('hab', 3, ch(JERUSALEM('哈 2:20', '耶路撒冷', true), 'author')),
  zeph: still('zeph', 3, ch(JERUSALEM('番 1:4'), 'author')),
  hag: still('hag', 2, ch(JERUSALEM('该 1:1'))),
  zech: still('zech', 14, ch(JERUSALEM('亚 1:16'))),
  mal: still('mal', 4, ch(JERUSALEM('玛 1:10', '耶路撒冷', true), 'author')),
  rev: still('rev', 22, ch(PATMOS('启 1:9'), 'author'), {
    // 二章：以弗所到推雅推喇四封信；三章：从推雅推喇接到撒狄、非拉铁非、老底嘉（镜头先停每章的第一封信）
    2: ch(EPHESUS('启 2:1'), 'event', { id: 'rev-seven-churches', from: 0, to: 3, focus: 0 }),
    3: ch(SARDIS('启 3:1'), 'event', { id: 'rev-seven-churches', from: 3, to: 6, focus: 4 }),
  }, [SEVEN_CHURCHES]),
};

export const PROPHET_SHOTS = PROPHET_SHOTS_BY_ID;
