/**
 * 耶路撒冷城内「干活的人」工作点唯一数据真源（D-349，纯数据零 three 依赖）
 * - 运行时由 jerusalemWorkSites.ts 消费；scripts/check-cities.mjs 读 footprint 做 0.5m 防穿模：
 *   既检查蓝图人群折线不穿过工作点，也检查工作点里走动的人（挑水妇人 / 牵驴人）不穿墙穿屋。
 * - 本地坐标 x 东 z 南（米），城内地面 y=0；摩利亚平台 x -22..17 z -24..10（顶面 y 3.2）不放工作点；
 *   大卫城台地 x -24..-6 z 17..36 也不放。
 */

import type { CertaintyGrade, CityEraPhase, CityFootprintBox, CityWaypoint } from './livingCityTypes';

export type WorkSiteKind = 'draw_water' | 'donkey_haul' | 'weaving' | 'smithing' | 'winnowing' | 'pottery';

export type WorkSpriteKind = 'man' | 'woman' | 'elder';

/** 全部是 5 列 8 向 × 4 行步态图集（与蓝图人群同源） */
export const WORK_SITE_SPRITES: Record<WorkSpriteKind, string> = {
  man: '/sprites/crowd/ot_man_1_8dir.webp',
  woman: '/sprites/crowd/ot_woman_1_8dir.webp',
  elder: '/sprites/crowd/ot_elder_8dir.webp',
};

export const WORK_SPRITE_HEIGHT = 4.1;

export interface WorkSiteWorker {
  sprite: WorkSpriteKind;
  /** 站位 [x, z] */
  at: [number, number];
  /** 面朝的点 [x, z]（决定 8 向取帧） */
  faceTo: [number, number];
  /** 头顶水罐（站着等候的妇人） */
  headJar?: boolean;
}

export interface WorkSiteWalker {
  id: string;
  sprite: WorkSpriteKind;
  /** 米/秒 */
  speed: number;
  /** 往返折线（首尾相接，与蓝图人群同格式） */
  waypoints: CityWaypoint[];
  carry: 'head_jar' | 'donkey';
}

export interface WorkSiteSpec {
  id: string;
  name: string;
  kind: WorkSiteKind;
  eraPhases: CityEraPhase[];
  sourceRef: string;
  certainty: CertaintyGrade;
  /** 主道具中心 [x, y, z] */
  pos: [number, number, number];
  /** 主道具水平朝向（弧度，绕 Y） */
  rotY: number;
  /** 静态道具 + 站定工人的占地（人群折线不得穿过） */
  footprint: CityFootprintBox;
  workers: WorkSiteWorker[];
  walkers?: WorkSiteWalker[];
}

const BOTH: CityEraPhase[] = ['first_temple', 'second_temple'];

const fp = (id: string, label: string, minX: number, maxX: number, minZ: number, maxZ: number, maxY = 2.6): CityFootprintBox => ({
  id,
  label,
  minX,
  maxX,
  minZ,
  maxZ,
  minY: 0,
  maxY,
});

export const JERUSALEM_WORK_SITES: WorkSiteSpec[] = [
  {
    id: 'work_siloam_draw',
    name: '西罗亚池边打水',
    kind: 'draw_water',
    eraPhases: BOTH,
    sourceRef: '创 24:11 傍晚女子出来打水；约 9:7 西罗亚池；王下 20:20 希西家引水入城',
    certainty: '主流拟定',
    pos: [-15.2, 0, 11.4],
    rotY: 0,
    footprint: fp('work_siloam_draw_fp', '西罗亚池北沿打水台', -16.6, -13.8, 10.3, 11.7),
    workers: [
      { sprite: 'woman', at: [-14.4, 10.9], faceTo: [-15.2, 11.8] },
    ],
    walkers: [
      {
        id: 'siloam_water_carrier',
        sprite: 'woman',
        speed: 0.95,
        carry: 'head_jar',
        waypoints: [
          [-17.4, 0.08, 10.75],
          [-27.4, 0.08, 10.75],
          [-17.4, 0.08, 10.75],
        ],
      },
    ],
  },
  {
    id: 'work_ne_cistern',
    name: '东北角蓄水井',
    kind: 'draw_water',
    eraPhases: BOTH,
    sourceRef: '创 24:11–13 傍晚女子出来打水；撒下 23:15 伯利恒城门旁的井；耶 2:13 凿出池子',
    certainty: '主流拟定',
    pos: [27.2, 0, -22.6],
    rotY: 0,
    footprint: fp('work_ne_cistern_fp', '东北角井台', 24.6, 28.6, -23.8, -21.2),
    workers: [
      { sprite: 'woman', at: [25.6, -22.5], faceTo: [27.2, -22.6] },
      { sprite: 'woman', at: [28.1, -21.6], faceTo: [26.0, -21.9], headJar: true },
    ],
  },
  {
    id: 'work_east_donkey',
    name: '东区街巷赶驴驮货',
    kind: 'donkey_haul',
    eraPhases: BOTH,
    sourceRef: '尼 13:15 有人用驴驮禾捆、酒、葡萄、无花果进耶路撒冷；撒上 25:18 亚比该把食物驮在驴上',
    certainty: '主流拟定',
    pos: [24.7, 0, 19.8],
    rotY: 0,
    footprint: fp('work_east_donkey_fp', '东区驴道（环绕无花果树）', 21.9, 27.5, 15.9, 23.7),
    workers: [],
    walkers: [
      {
        id: 'east_donkey_driver',
        sprite: 'man',
        speed: 0.85,
        carry: 'donkey',
        waypoints: [
          [22.4, 0.08, 16.4],
          [27.0, 0.08, 16.4],
          [27.0, 0.08, 23.2],
          [22.4, 0.08, 23.2],
          [22.4, 0.08, 16.4],
        ],
      },
    ],
  },
  {
    id: 'work_west_looms',
    name: '西城立式织机',
    kind: 'weaving',
    eraPhases: BOTH,
    sourceRef: '出 35:25 心中有智慧的妇女亲手纺线；撒上 17:7 枪杆粗如织布的机轴；箴 31:13,19 手拿捻线竿',
    certainty: '考古确凿',
    pos: [-27.0, 0, 3.6],
    rotY: 0,
    footprint: fp('work_west_looms_fp', '西城织坊院', -29.4, -24.2, 2.4, 8.4, 3.0),
    workers: [
      { sprite: 'woman', at: [-25.1, 3.9], faceTo: [-27.0, 3.9] },
      { sprite: 'elder', at: [-25.1, 7.3], faceTo: [-27.0, 7.3] },
    ],
  },
  {
    id: 'work_south_forge',
    name: '南城铁匠铺',
    kind: 'smithing',
    eraPhases: BOTH,
    sourceRef: '撒上 13:19–20 以色列人要把犁、镐、斧、铲拿到铁匠那里磨；赛 44:12 铁匠用火炭打铁',
    certainty: '主流拟定',
    pos: [-3.4, 0, 23.0],
    rotY: 0,
    footprint: fp('work_south_forge_fp', '南城铁匠铺', -5.7, -1.3, 19.8, 25.0),
    workers: [
      { sprite: 'man', at: [-2.1, 23.1], faceTo: [-3.6, 23.0] },
    ],
  },
  {
    id: 'work_ne_bronze',
    name: '户兰铜匠作坊',
    kind: 'smithing',
    eraPhases: ['first_temple'],
    sourceRef: '王上 7:13–14 推罗人户兰是铜匠，为所罗门作一切铜工',
    certainty: '两说并陈',
    pos: [20.4, 0, -22.4],
    rotY: 0,
    footprint: fp('work_ne_bronze_fp', '东北角铜匠作坊', 18.2, 22.8, -24.8, -20.6),
    workers: [
      { sprite: 'man', at: [21.7, -22.3], faceTo: [20.2, -22.4] },
    ],
  },
  {
    id: 'work_east_threshing',
    name: '东门内禾场扬场',
    kind: 'winnowing',
    eraPhases: BOTH,
    sourceRef: '得 3:2 波阿斯今夜在场上簸大麦；撒下 24:18 亚劳拿的禾场；太 3:12 扬场的簸箕',
    certainty: '主流拟定',
    pos: [25.9, 0, 4.5],
    rotY: 0,
    footprint: fp('work_east_threshing_fp', '东门内禾场', 23.5, 28.4, 2.0, 7.0),
    workers: [
      { sprite: 'man', at: [24.4, 5.6], faceTo: [26.0, 4.6] },
      { sprite: 'man', at: [27.8, 3.4], faceTo: [25.9, 4.4] },
    ],
  },
  {
    id: 'work_south_potter',
    name: '南城窑匠转轮',
    kind: 'pottery',
    eraPhases: BOTH,
    sourceRef: '耶 18:3 我就下到窑匠的家里去，正遇他转轮做器皿',
    certainty: '考古确凿',
    pos: [4.6, 0, 27.4],
    rotY: 0,
    footprint: fp('work_south_potter_fp', '南城窑匠院', 2.6, 8.4, 26.0, 28.8),
    workers: [
      { sprite: 'elder', at: [5.9, 27.5], faceTo: [4.6, 27.4] },
    ],
  },
];
