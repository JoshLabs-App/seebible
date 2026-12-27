/**
 * 以色列十二支派分地（《约书亚记》13–19 章，利未见 21 章）：支派清单 + 各块地业的近似疆界。
 *
 * 坐标：WGS84 [lat, lon]（纬度在前）。
 * 画法：按经文所列边界城邑（如犹大北界 书 15:5–11、便雅悯四界 书 18:12–20、以法莲与玛拿西交界 书 16–17）
 * 连成折线，相邻支派共用同一串边界点，不留缝、不重叠；城邑位置取通行圣经地图集的主流拟定点。
 * 确定度：整体属「主流拟定」，只是近似范围；北界、外约旦东界与沿海地段学界说法不一（见各支派 note）。
 * 门禁：scripts/check-tribes.mjs 校验闭合、不自交、互不重叠、各支派代表城邑落在本支派内。
 */

export type TribeId =
  | 'reuben'
  | 'gad'
  | 'manasseh'
  | 'judah'
  | 'ephraim'
  | 'benjamin'
  | 'simeon'
  | 'zebulun'
  | 'issachar'
  | 'asher'
  | 'naphtali'
  | 'dan'
  | 'levi';

export interface TribePlace {
  name: string;
  ref: string;
  lat: number;
  lon: number;
}

export interface TribeSpec {
  id: TribeId;
  /** 列表与地图上的名称 */
  name: string;
  /** 分地经文出处 */
  bookRef: string;
  /** 约旦河东 / 河西；利未没有地业 */
  side: 'east' | 'west' | 'none';
  /** tribe-tokens.css 里的颜色令牌 */
  colorToken: string;
  summary: string;
  /** 本支派内的代表城邑（门禁会核对都落在本支派疆界内） */
  places: TribePlace[];
  /** 史实与考据提醒（未得之地、北迁、争议） */
  note?: string;
}

export interface TribeTerritorySpec {
  id: string;
  tribeId: TribeId;
  /** 地图标签 */
  name: string;
  bookRef: string;
  /** 标签位置 [lat, lon] */
  center: [number, number];
  /** 外圈 [lat, lon]，首尾不必重复 */
  points: [number, number][];
  /** 挖空的内圈（犹大地业中的西缅） */
  holes?: [number, number][][];
  summary: string;
}

/** 《约书亚记》的叙述顺序：先河东两个半支派（13 章），再犹大、约瑟家（14–17 章），后示罗拈阄的七支派（18–19 章） */
export const TWELVE_TRIBES: TribeSpec[] = [
  {
    id: 'reuben',
    name: '流便支派',
    bookRef: '书 13:15–23',
    side: 'east',
    colorToken: '--tribe-reuben',
    summary: '约旦河东最南的一块：亚嫩河以北、死海东岸的米底巴高原与摩押平原。',
    places: [
      { name: '米底巴', ref: '书 13:16', lat: 31.716, lon: 35.795 },
      { name: '底本', ref: '书 13:17', lat: 31.501, lon: 35.776 },
      { name: '毗斯迦山坡（尼波山）', ref: '书 13:20', lat: 31.768, lon: 35.725 },
    ],
    note: '与迦得的交界在希实本一带，经文把希实本既列在流便（书 13:17），又作迦得境内的利未城（书 21:39），界线只能取近似。',
  },
  {
    id: 'gad',
    name: '迦得支派',
    bookRef: '书 13:24–28',
    side: 'east',
    colorToken: '--tribe-gad',
    summary: '基列南半部的高原，加上约旦河东岸的河谷，一直延到基尼烈海（加利利海）南端。',
    places: [
      { name: '伯宁拉', ref: '书 13:27', lat: 31.9, lon: 35.62 },
      { name: '疏割', ref: '书 13:27', lat: 32.196, lon: 35.623 },
    ],
    note: '北界经玛哈念与玛拿西相接（书 13:26、30）；逃城基列的拉末归迦得（书 20:8），其位置与北段界线学界说法不一。',
  },
  {
    id: 'manasseh',
    name: '玛拿西支派',
    bookRef: '书 13:29–31；17:1–13',
    side: 'east',
    colorToken: '--tribe-manasseh',
    summary: '约瑟的长子支派，分成两半：东半在约旦河东的北基列与巴珊，西半在约旦河西的撒玛利亚山地北部，直到迦密山南麓。',
    places: [
      { name: '亚斯他录', ref: '书 13:31', lat: 32.8, lon: 36.01 },
      { name: '以得来', ref: '书 13:31', lat: 32.62, lon: 36.1 },
      { name: '巴珊的哥兰（逃城）', ref: '书 20:8', lat: 32.78, lon: 35.94 },
      { name: '得撒', ref: '书 17:2–3', lat: 32.287, lon: 35.338 },
      { name: '他纳', ref: '书 17:11', lat: 32.52, lon: 35.22 },
      { name: '以伯莲', ref: '书 17:11', lat: 32.44, lon: 35.29 },
    ],
    note: '约瑟的子孙分为以法莲、玛拿西两个支派（书 14:4）。玛拿西在以萨迦、亚设境内另有伯善、米吉多、多珥等城，当时没有赶出迦南人（书 17:11–12）。',
  },
  {
    id: 'judah',
    name: '犹大支派',
    bookRef: '书 15:1–63',
    side: 'west',
    colorToken: '--tribe-judah',
    summary: '最大的一块：北界经耶路撒冷南边的欣嫩子谷，南到寻的旷野与加低斯巴尼亚，东到死海，西到大海。',
    places: [
      { name: '伯利恒', ref: '弥 5:2', lat: 31.704, lon: 35.205 },
      { name: '希伯仑', ref: '书 15:13', lat: 31.53, lon: 35.1 },
      { name: '拉吉', ref: '书 15:39', lat: 31.565, lon: 34.849 },
    ],
    note: '沿海非利士人的地方虽在犹大的城邑名单里（书 15:45–47），当时仍属「未得之地」（书 13:2–3）。西缅的城邑在犹大地业之中（书 19:1、9）。',
  },
  {
    id: 'ephraim',
    name: '以法莲支派',
    bookRef: '书 16:1–10',
    side: 'west',
    colorToken: '--tribe-ephraim',
    summary: '中央山地的核心，南接便雅悯，北以加拿河、示剑以东一线与玛拿西为界，会幕设在境内的示罗。',
    places: [
      { name: '示罗', ref: '书 18:1', lat: 32.055, lon: 35.29 },
      { name: '示剑', ref: '书 20:7；21:21', lat: 32.213, lon: 35.282 },
      { name: '亭拿西拉（约书亚的地业）', ref: '书 19:50', lat: 32.01, lon: 35.11 },
    ],
    note: '住基色的迦南人没有被赶出（书 16:10）。示剑在两支派交界上，经文称它在以法莲山地（书 20:7）。',
  },
  {
    id: 'benjamin',
    name: '便雅悯支派',
    bookRef: '书 18:11–28',
    side: 'west',
    colorToken: '--tribe-benjamin',
    summary: '夹在犹大与以法莲之间的山地走廊，东到约旦河，含耶利哥、基遍、拉玛与耶布斯（耶路撒冷）。',
    places: [
      { name: '耶利哥', ref: '书 18:21', lat: 31.871, lon: 35.444 },
      { name: '基遍', ref: '书 18:25', lat: 31.847, lon: 35.185 },
      { name: '拉玛', ref: '书 18:25', lat: 31.85, lon: 35.23 },
      { name: '耶布斯（耶路撒冷）', ref: '书 18:28', lat: 31.777, lon: 35.234 },
    ],
    note: '耶路撒冷正在便雅悯与犹大的交界上（书 15:8；18:16），当时仍由耶布斯人居住（书 15:63；士 1:21）。',
  },
  {
    id: 'simeon',
    name: '西缅支派',
    bookRef: '书 19:1–9',
    side: 'west',
    colorToken: '--tribe-simeon',
    summary: '因犹大的地过多，西缅的城邑就分在犹大地业之中，在南地别是巴一带。',
    places: [
      { name: '别是巴', ref: '书 19:2', lat: 31.245, lon: 34.84 },
      { name: '洗革拉', ref: '书 19:5', lat: 31.385, lon: 34.68 },
      { name: '何珥玛', ref: '书 19:4', lat: 31.213, lon: 34.968 },
    ],
    note: '西缅没有独立的整块疆界，只有一串城邑和村庄（书 19:9），这里画的是这些城邑分布的大致范围。',
  },
  {
    id: 'zebulun',
    name: '西布伦支派',
    bookRef: '书 19:10–16',
    side: 'west',
    colorToken: '--tribe-zebulun',
    summary: '下加利利的丘陵与谷地，西界到约念对面的溪，东到他泊山一带。',
    places: [
      { name: '伯利恒（西布伦）', ref: '书 19:15', lat: 32.735, lon: 35.19 },
      { name: '迦特希弗', ref: '书 19:13', lat: 32.74, lon: 35.33 },
    ],
    note: '后来新约时代的拿撒勒也在这一带（经文没有列在本章）。',
  },
  {
    id: 'issachar',
    name: '以萨迦支派',
    bookRef: '书 19:17–23',
    side: 'west',
    colorToken: '--tribe-issachar',
    summary: '耶斯列平原东段的肥沃谷地，北到他泊山，东到约旦河。',
    places: [
      { name: '耶斯列', ref: '书 19:18', lat: 32.556, lon: 35.33 },
      { name: '书念', ref: '书 19:18', lat: 32.608, lon: 35.335 },
    ],
  },
  {
    id: 'asher',
    name: '亚设支派',
    bookRef: '书 19:24–31',
    side: 'west',
    colorToken: '--tribe-asher',
    summary: '迦密山以北的地中海沿岸平原与西加利利丘陵，北到推罗和大西顿。',
    places: [
      { name: '亚柯', ref: '士 1:31', lat: 32.921, lon: 35.082 },
      { name: '亚革悉', ref: '书 19:29', lat: 33.05, lon: 35.112 },
    ],
    note: '亚设没有赶出亚柯、西顿等城的居民（士 1:31–32）；北段界线到推罗、西顿（书 19:28–29）是分给的范围。',
  },
  {
    id: 'naphtali',
    name: '拿弗他利支派',
    bookRef: '书 19:32–39',
    side: 'west',
    colorToken: '--tribe-naphtali',
    summary: '上加利利山地与呼勒湖谷，往南沿基尼烈海（加利利海）西岸。',
    places: [
      { name: '夏琐', ref: '书 19:36', lat: 33.017, lon: 35.568 },
      { name: '基低斯（逃城）', ref: '书 19:37；20:7', lat: 33.11, lon: 35.53 },
      { name: '基尼烈', ref: '书 19:35', lat: 32.87, lon: 35.54 },
    ],
  },
  {
    id: 'dan',
    name: '但支派',
    bookRef: '书 19:40–48',
    side: 'west',
    colorToken: '--tribe-dan',
    summary: '原分在犹大、便雅悯以西的低地，直到约帕对面的海边；后来族人北迁，夺了拉亿，改名为但。',
    places: [
      { name: '琐拉', ref: '书 19:41', lat: 31.776, lon: 34.98 },
      { name: '亚雅仑', ref: '书 19:42', lat: 31.838, lon: 35.02 },
      { name: '但（原名拉亿）', ref: '书 19:47；士 18:29', lat: 33.249, lon: 35.652 },
    ],
    note: '但的地界没有全得着（士 1:34），所以北迁到拉亿（书 19:47；士 18）。地图上画了原分地和北迁后的但城两块。',
  },
  {
    id: 'levi',
    name: '利未支派',
    bookRef: '书 13:14、33；21:1–42',
    side: 'none',
    colorToken: '--tribe-levi',
    summary: '没有分到地业，耶和华是他们的产业；从各支派中分得 48 座城和城郊，散在全地。',
    places: [],
  },
];

/** 共享边界点（相邻支派引用同一串，避免缝隙） */
const JORDAN_MOUTH: [number, number] = [31.77, 35.55];
const KIRIATH_JEARIM: [number, number] = [31.81, 35.11];
const LOWER_BETH_HORON: [number, number] = [31.88, 35.11];
const GEZER_LINE: [number, number] = [31.86, 34.92];
const YARKON_INLAND: [number, number] = [32.1, 34.92];
const YARKON_MOUTH: [number, number] = [32.1, 34.785];
const KANAH_MOUTH: [number, number] = [32.14, 34.79];
const JABNEEL_SEA: [number, number] = [31.92, 34.69];
const SHIHOR_LIBNATH: [number, number] = [32.54, 34.9];
const JOKNEAM_SOUTH: [number, number] = [32.61, 35.08];
const JOKNEAM: [number, number] = [32.67, 35.11];
const TABOR: [number, number] = [32.69, 35.39];
const CHESULLOTH: [number, number] = [32.68, 35.3];
const ZEBULUN_NE: [number, number] = [32.83, 35.2];
const GALILEE_SOUTH_W: [number, number] = [32.7, 35.57];
const GALILEE_SOUTH_E: [number, number] = [32.71, 35.64];
const UPPER_JORDAN_N: [number, number] = [33.17, 35.62];

/** 犹大北界 = 便雅悯、但南界（书 15:5–11），自东向西 */
const JUDAH_NORTH_LINE: [number, number][] = [
  JORDAN_MOUTH,
  [31.78, 35.48],
  [31.8, 35.35],
  [31.775, 35.26],
  [31.767, 35.234],
  [31.795, 35.2],
  KIRIATH_JEARIM,
  [31.77, 35.05],
  [31.75, 34.98],
  [31.78, 34.91],
  [31.78, 34.85],
  [31.87, 34.74],
  JABNEEL_SEA,
];

/** 便雅悯北界 = 以法莲南界（书 16:1–3；18:12–13），自约旦河向西 */
const BENJAMIN_NORTH_LINE: [number, number][] = [
  [31.9, 35.53],
  [31.88, 35.45],
  [31.92, 35.33],
  [31.93, 35.22],
  [31.9, 35.15],
  LOWER_BETH_HORON,
];

/** 以法莲北界 = 西玛拿西南界（书 16:6–8；17:7–9），自加拿河口向东到约旦河 */
const EPHRAIM_NORTH_LINE: [number, number][] = [
  KANAH_MOUTH,
  [32.15, 35.0],
  [32.13, 35.18],
  [32.16, 35.24],
  [32.24, 35.27],
  [32.23, 35.32],
  [32.16, 35.36],
  [32.1, 35.43],
  [32.05, 35.53],
];

/** 西玛拿西北界 = 亚设、以萨迦南界（书 17:10），自海边向东到约旦河 */
const MANASSEH_WEST_NORTH_LINE: [number, number][] = [
  SHIHOR_LIBNATH,
  JOKNEAM_SOUTH,
  [32.58, 35.18],
  [32.52, 35.3],
  [32.45, 35.42],
  [32.42, 35.57],
];

const reversed = (line: [number, number][]): [number, number][] => [...line].reverse();

const SIMEON_RING: [number, number][] = [
  [31.42, 34.55],
  [31.4, 34.8],
  [31.3, 35.0],
  [31.15, 35.0],
  [31.1, 34.75],
  [31.22, 34.45],
];

export const TWELVE_TRIBES_TERRITORIES: TribeTerritorySpec[] = [
  {
    id: 'tribe_reuben',
    tribeId: 'reuben',
    name: '流便支派',
    bookRef: '书 13:15–23',
    center: [31.66, 35.86],
    points: [
      [31.85, 35.55],
      JORDAN_MOUTH,
      [31.7, 35.58],
      [31.58, 35.58],
      [31.46, 35.57],
      [31.46, 35.7],
      [31.47, 35.82],
      [31.42, 36.0],
      [31.6, 36.1],
      [31.78, 36.1],
      [31.83, 35.95],
      [31.82, 35.8],
      [31.84, 35.68],
    ],
    summary: '亚嫩河以北、死海东岸的高原与摩押平原。',
  },
  {
    id: 'tribe_gad',
    tribeId: 'gad',
    name: '迦得支派',
    bookRef: '书 13:24–28',
    center: [31.99, 35.8],
    points: [
      [31.85, 35.55],
      [32.1, 35.55],
      [32.3, 35.56],
      [32.42, 35.57],
      [32.62, 35.57],
      [32.71, 35.58],
      GALILEE_SOUTH_E,
      [32.45, 35.63],
      [32.2, 35.64],
      [32.15, 35.75],
      [32.1, 35.85],
      [32.0, 35.92],
      [31.9, 35.97],
      [31.83, 35.95],
      [31.82, 35.8],
      [31.84, 35.68],
    ],
    summary: '基列南半部高原与约旦河东谷，北到基尼烈海南端。',
  },
  {
    id: 'tribe_manasseh_east',
    tribeId: 'manasseh',
    name: '玛拿西东半支派',
    bookRef: '书 13:29–31',
    center: [32.8, 36.2],
    points: [
      GALILEE_SOUTH_E,
      [32.8, 35.65],
      [32.88, 35.62],
      [33.05, 35.62],
      UPPER_JORDAN_N,
      [33.17, 35.76],
      [33.35, 35.88],
      [33.2, 36.3],
      [32.8, 36.55],
      [32.5, 36.7],
      [32.35, 36.3],
      [32.2, 36.0],
      [32.1, 35.85],
      [32.15, 35.75],
      [32.2, 35.64],
      [32.45, 35.63],
    ],
    summary: '北基列与巴珊全地，北到黑门山麓，东到撒迦。',
  },
  {
    id: 'tribe_manasseh_west',
    tribeId: 'manasseh',
    name: '玛拿西西半支派',
    bookRef: '书 17:1–13',
    center: [32.36, 35.12],
    points: [
      KANAH_MOUTH,
      [32.33, 34.85],
      [32.45, 34.88],
      ...MANASSEH_WEST_NORTH_LINE,
      [32.3, 35.56],
      [32.1, 35.55],
      ...reversed(EPHRAIM_NORTH_LINE).slice(0, -1),
    ],
    summary: '撒玛利亚山地北部到迦密山南麓，沿海从加拿河口到示含立拿。',
  },
  {
    id: 'tribe_ephraim',
    tribeId: 'ephraim',
    name: '以法莲支派',
    bookRef: '书 16:1–10',
    center: [32.04, 35.2],
    points: [
      YARKON_MOUTH,
      ...EPHRAIM_NORTH_LINE,
      ...BENJAMIN_NORTH_LINE,
      GEZER_LINE,
      YARKON_INLAND,
    ],
    summary: '中央山地核心，北起示剑，南到伯特利，西到基色。',
  },
  {
    id: 'tribe_benjamin',
    tribeId: 'benjamin',
    name: '便雅悯支派',
    bookRef: '书 18:11–28',
    center: [31.85, 35.32],
    points: [
      JORDAN_MOUTH,
      ...BENJAMIN_NORTH_LINE,
      ...reversed(JUDAH_NORTH_LINE.slice(1, 7)),
    ],
    summary: '以法莲与犹大之间的山地走廊，东到约旦河。',
  },
  {
    id: 'tribe_judah',
    tribeId: 'judah',
    name: '犹大支派',
    bookRef: '书 15:1–63',
    center: [31.5, 35.08],
    points: [
      ...JUDAH_NORTH_LINE,
      [31.81, 34.63],
      [31.665, 34.545],
      [31.52, 34.43],
      [31.29, 34.22],
      [31.14, 33.8],
      [30.63, 34.43],
      [30.93, 35.15],
      [31.02, 35.4],
      [31.31, 35.39],
      [31.46, 35.39],
      [31.74, 35.46],
    ],
    holes: [SIMEON_RING],
    summary: '耶路撒冷以南到加低斯巴尼亚，东到死海，西到大海（沿海当时未得）。',
  },
  {
    id: 'tribe_simeon',
    tribeId: 'simeon',
    name: '西缅支派',
    bookRef: '书 19:1–9',
    center: [31.27, 34.76],
    points: SIMEON_RING,
    summary: '犹大地业之中、别是巴一带的南地城邑。',
  },
  {
    id: 'tribe_dan',
    tribeId: 'dan',
    name: '但支派',
    bookRef: '书 19:40–46',
    center: [31.95, 34.86],
    points: [
      JABNEEL_SEA,
      [32.054, 34.75],
      YARKON_MOUTH,
      YARKON_INLAND,
      GEZER_LINE,
      LOWER_BETH_HORON,
      ...JUDAH_NORTH_LINE.slice(6, -1),
    ],
    summary: '琐拉、以实陶、亚雅仑一带低地，直到约帕对面的海边。',
  },
  {
    id: 'tribe_dan_north',
    tribeId: 'dan',
    name: '但（北迁）',
    bookRef: '书 19:47；士 18',
    center: [33.24, 35.69],
    points: [
      [33.3, 35.62],
      [33.3, 35.76],
      [33.17, 35.76],
      UPPER_JORDAN_N,
    ],
    summary: '但族人后来夺取的拉亿，改名为但，在约旦河源头。',
  },
  {
    id: 'tribe_issachar',
    tribeId: 'issachar',
    name: '以萨迦支派',
    bookRef: '书 19:17–23',
    center: [32.6, 35.43],
    points: [
      GALILEE_SOUTH_W,
      TABOR,
      CHESULLOTH,
      JOKNEAM,
      ...MANASSEH_WEST_NORTH_LINE.slice(1),
      [32.62, 35.57],
    ],
    summary: '耶斯列平原东段，北到他泊山，东到约旦河。',
  },
  {
    id: 'tribe_zebulun',
    tribeId: 'zebulun',
    name: '西布伦支派',
    bookRef: '书 19:10–16',
    center: [32.76, 35.27],
    points: [ZEBULUN_NE, [32.83, 35.33], [32.76, 35.43], TABOR, CHESULLOTH, JOKNEAM, [32.75, 35.12]],
    summary: '下加利利腹地的丘陵与谷地。',
  },
  {
    id: 'tribe_naphtali',
    tribeId: 'naphtali',
    name: '拿弗他利支派',
    bookRef: '书 19:32–39',
    center: [33.06, 35.45],
    points: [
      [33.5, 35.48],
      [33.3, 35.62],
      UPPER_JORDAN_N,
      [33.05, 35.62],
      [32.88, 35.59],
      [32.8, 35.54],
      GALILEE_SOUTH_W,
      TABOR,
      [32.76, 35.43],
      [32.83, 35.33],
      ZEBULUN_NE,
      [32.95, 35.26],
      [33.1, 35.3],
      [33.3, 35.38],
    ],
    summary: '上加利利山地、呼勒湖谷到基尼烈海西岸。',
  },
  {
    id: 'tribe_asher',
    tribeId: 'asher',
    name: '亚设支派',
    bookRef: '书 19:24–31',
    center: [33.1, 35.2],
    points: [
      SHIHOR_LIBNATH,
      [32.615, 34.915],
      [32.7, 34.94],
      [32.83, 34.955],
      [32.81, 35.02],
      [32.85, 35.06],
      [32.92, 35.07],
      [33.05, 35.1],
      [33.27, 35.195],
      [33.46, 35.29],
      [33.56, 35.37],
      [33.56, 35.45],
      [33.5, 35.48],
      [33.3, 35.38],
      [33.1, 35.3],
      [32.95, 35.26],
      ZEBULUN_NE,
      [32.75, 35.12],
      JOKNEAM,
      JOKNEAM_SOUTH,
    ],
    summary: '迦密山以北的沿海平原与西加利利丘陵，北到推罗、西顿。',
  },
];
