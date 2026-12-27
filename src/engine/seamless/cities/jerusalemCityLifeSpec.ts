/**
 * 耶路撒冷城中「过日子的人」生活场景唯一数据真源（D-357，纯数据零 three 依赖）
 * - 市集讨价、城门口长老议事、街上孩童玩耍、妇人推磨闲谈、圣殿外院兑换银钱 / 美门乞丐、利未人奏乐、墙根歇脚、挑担人说话、拴驴喂料。
 * - 运行时由 jerusalemCityLife.ts 消费；scripts/check-cities.mjs 读 footprint 做防穿模：
 *   场景占地不得压墙压房压工作点，蓝图人群与工作点走动的人逐 0.5m 不得穿过；人与地面动物必须站在自己的占地（或宿主摊位）内。
 * - 数据驱动「场景类型 + 锚点」：每个场景只记一个锚点（类型 + 绝对坐标 + 朝向），人 / 动物 / 道具 / 占地都写成相对锚点的排布；
 *   resolveCityLifeScene(场景, 新锚点?) 把排布换算成绝对坐标。D-355 真实比例新城只需从新城的集市 / 城门 / 广场 / 殿院派生锚点，
 *   人物与排布尺寸统一由 CITY_LIFE_FIGURE_SCALE 一个常量放大（现沙盘 1 单位 = 22 米时为 1）。
 * - 现沙盘本地坐标 x 东 z 南；锚点 y = 0 为城内地面，3.2 为摩利亚平台顶面。
 */

import type { CertaintyGrade, CityEraPhase, CityFootprintBox } from './livingCityTypes';

export type LifeRole = 'man' | 'woman' | 'elder' | 'child' | 'youth';

/**
 * stand 站立呼吸 / nod 说话点头 / lean 前倾指货 / haggle 掏钱袋讨价 / sit 坐石凳 / grind 推磨 / run 绕圈追跑 /
 * hop 原地蹦跳 / music 奏乐歌唱 / beg 坐地伸手 / rest 靠墙歇脚
 */
export type LifePose = 'stand' | 'nod' | 'lean' | 'haggle' | 'sit' | 'grind' | 'run' | 'hop' | 'music' | 'beg' | 'rest';

export interface LifePerson {
  role: LifeRole;
  at: [number, number];
  pose: LifePose;
  /** 面朝的点：dir8 时决定 8 向取帧；立牌时决定左右镜像与前倾方向 */
  faceTo?: [number, number];
  /** 用 8 向步态图集（可露背影 / 侧身，适合面朝摊位的买家） */
  dir8?: boolean;
  /** 只在某个时代出现（默认随场景） */
  eraPhases?: CityEraPhase[];
}

export type LifeAnimalKind = 'donkey' | 'goat' | 'dog' | 'pigeon';

export interface LifeAnimal {
  kind: LifeAnimalKind;
  at: [number, number];
  faceTo: [number, number];
  /** 栖在屋顶 / 墙头、相对锚点站立面的高度（给了就不按地面算，也不受占地约束） */
  perchY?: number;
  /** run：狗跟着孩子绕圈 */
  followRing?: boolean;
}

export type LifePropKind =
  | 'bench'
  | 'table'
  | 'coins'
  | 'scales'
  | 'cage'
  | 'basket'
  | 'jar'
  | 'mat'
  | 'bowl'
  | 'harp'
  | 'cymbals'
  | 'trumpet'
  | 'post'
  | 'bundle'
  | 'trough'
  | 'yoke'
  | 'rotary_mill'
  | 'saddle_quern';

export interface LifeProp {
  kind: LifePropKind;
  at: [number, number];
  rotY?: number;
  /** 长凳 / 桌子长度（米） */
  len?: number;
  eraPhases?: CityEraPhase[];
}

export type CityLifeKind =
  | 'market'
  | 'gate_elders'
  | 'children_play'
  | 'women_grinding'
  | 'women_chat'
  | 'temple_beggar'
  | 'money_changers'
  | 'levite_music'
  | 'wayside_rest'
  | 'porters_talk'
  | 'tethered_donkeys';

/** 锚点类型：新城据此从街道 / 建筑数据里找对应位置 */
export type CityLifeAnchorKind = 'market_stall' | 'gate_inner' | 'street_open' | 'courtyard' | 'temple_court' | 'temple_gate' | 'wall_foot';

export interface CityLifeAnchor {
  kind: CityLifeAnchorKind;
  /** 锚点绝对坐标（现沙盘本地坐标；y 为站立面高度） */
  x: number;
  y: number;
  z: number;
  /** 排布整体绕 Y 旋转（弧度）：相对坐标先旋转再平移 */
  rotY: number;
}

/** 场景模板：除锚点外全部是相对锚点的局部坐标（x 右 z 前，单位 = 现沙盘单位 × CITY_LIFE_FIGURE_SCALE） */
export interface CityLifeSceneTemplate {
  id: string;
  name: string;
  kind: CityLifeKind;
  eraPhases: CityEraPhase[];
  sourceRef: string;
  certainty: CertaintyGrade;
  anchor: CityLifeAnchor;
  /** 占地：以锚点为中心的半宽 / 半深 / 高 */
  area: { id: string; label: string; halfX: number; halfZ: number; height: number };
  /** 锚点没有宿主摊位时（真实比例新城）自带一座布篷摊：局部中心、朝向、宽高深（buildMarketAoe 同款外观） */
  stall?: LifeStall;
  ring?: { center: [number, number]; radius: number };
  people: LifePerson[];
  animals?: LifeAnimal[];
  props?: LifeProp[];
}

export interface LifeStall {
  at: [number, number];
  rotY: number;
  w: number;
  h: number;
  d: number;
}

/** 解析后的绝对坐标场景（运行时与门禁消费） */
export interface CityLifeScene {
  id: string;
  name: string;
  kind: CityLifeKind;
  eraPhases: CityEraPhase[];
  sourceRef: string;
  certainty: CertaintyGrade;
  anchorKind: CityLifeAnchorKind;
  baseY: number;
  /** 人物 / 动物 / 道具尺寸倍数（= CITY_LIFE_FIGURE_SCALE） */
  scale: number;
  /** 排布朝向（道具 rotY 已叠加） */
  rotY: number;
  footprint: CityFootprintBox;
  /** 自带布篷摊（绝对坐标，尺寸已乘 scale） */
  stall?: LifeStall;
  ring?: { center: [number, number]; radius: number };
  people: LifePerson[];
  animals?: LifeAnimal[];
  props?: LifeProp[];
}

/**
 * 人物与场景排布的统一尺寸常量：现沙盘（1 单位 = 22 米、人约 3.6 单位高）为 1。
 * 真实比例新城（1 单位 = 1 米、人约 5 米高）按 5 / 3.6 ≈ 1.39 调这一个数即可。
 */
export const CITY_LIFE_FIGURE_SCALE = 1;

/** 立牌图集（scripts/bake-city-life-atlas.py 烘焙；单元 160x372，5 列）与每种身份可选的单元 */
export const CITY_LIFE_ATLAS: Record<CityEraPhase, { url: string; cols: number; rows: number; roles: Record<LifeRole, number[]> }> = {
  first_temple: {
    url: '/sprites/crowd/city_life_ot.webp',
    cols: 5,
    rows: 2,
    roles: { man: [0, 1, 5], woman: [2, 3, 6], elder: [7, 1], child: [4, 8], youth: [4, 8] },
  },
  second_temple: {
    url: '/sprites/crowd/city_life_nt.webp',
    cols: 5,
    rows: 3,
    roles: { man: [0, 1, 2, 3, 4], woman: [5, 6, 7, 8, 9], elder: [12, 1, 4], child: [10, 11], youth: [13, 0] },
  },
};

/** 8 向图集（与 D-349 工作点同源）：两期共用 */
export const CITY_LIFE_DIR8: Record<'man' | 'woman' | 'elder', string> = {
  man: '/sprites/crowd/ot_man_1_8dir.webp',
  woman: '/sprites/crowd/ot_woman_1_8dir.webp',
  elder: '/sprites/crowd/ot_elder_8dir.webp',
};

/** 各身份身高（米，与 8 向图集人物同尺度） */
export const LIFE_ROLE_HEIGHT: Record<LifeRole, number> = { man: 3.6, woman: 3.4, elder: 3.5, child: 2.3, youth: 2.9 };

const BOTH: CityEraPhase[] = ['first_temple', 'second_temple'];
const FIRST: CityEraPhase[] = ['first_temple'];
const SECOND: CityEraPhase[] = ['second_temple'];

/** 把场景模板按锚点（可换成新城派生的锚点）解析成绝对坐标 */
export function resolveCityLifeScene(
  t: CityLifeSceneTemplate,
  anchor: CityLifeAnchor = t.anchor,
  scale = CITY_LIFE_FIGURE_SCALE,
): CityLifeScene {
  const c = Math.cos(anchor.rotY);
  const sn = Math.sin(anchor.rotY);
  const w = (p: [number, number]): [number, number] => {
    const lx = p[0] * scale;
    const lz = p[1] * scale;
    return [anchor.x + lx * c + lz * sn, anchor.z - lx * sn + lz * c];
  };
  // 占地 = 场地矩形（+ 自带摊位矩形）旋转后的外接盒
  const stall = t.stall;
  const corners: Array<[number, number]> = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) corners.push([sx * t.area.halfX, sz * t.area.halfZ]);
  if (stall) {
    const cs = Math.cos(stall.rotY);
    const ss = Math.sin(stall.rotY);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const lx = sx * stall.w * 0.5;
      const lz = sz * stall.d * 0.5;
      corners.push([stall.at[0] + lx * cs + lz * ss, stall.at[1] - lx * ss + lz * cs]);
    }
  }
  const wc = corners.map(w);
  const minX = Math.min(...wc.map((p) => p[0]));
  const maxX = Math.max(...wc.map((p) => p[0]));
  const minZ = Math.min(...wc.map((p) => p[1]));
  const maxZ = Math.max(...wc.map((p) => p[1]));
  return {
    id: t.id,
    name: t.name,
    kind: t.kind,
    eraPhases: t.eraPhases,
    sourceRef: t.sourceRef,
    certainty: t.certainty,
    anchorKind: anchor.kind,
    baseY: anchor.y,
    scale,
    rotY: anchor.rotY,
    footprint: {
      id: t.area.id,
      label: t.area.label,
      minX,
      maxX,
      minZ,
      maxZ,
      minY: anchor.y,
      maxY: anchor.y + Math.max(t.area.height, stall ? stall.h + 1.2 : 0) * scale,
    },
    stall: stall ? { at: w(stall.at), rotY: stall.rotY + anchor.rotY, w: stall.w * scale, h: stall.h * scale, d: stall.d * scale } : undefined,
    ring: t.ring ? { center: w(t.ring.center), radius: t.ring.radius * scale } : undefined,
    people: t.people.map((p) => ({ ...p, at: w(p.at), faceTo: p.faceTo ? w(p.faceTo) : undefined })),
    animals: t.animals?.map((a) => ({
      ...a,
      at: w(a.at),
      faceTo: w(a.faceTo),
      perchY: a.perchY === undefined ? undefined : anchor.y + a.perchY * scale,
    })),
    props: t.props?.map((p) => ({ ...p, at: w(p.at), rotY: (p.rotY ?? 0) + anchor.rotY })),
  };
}

/** 现沙盘的 14 处生活场景模板（锚点 = 现沙盘里的空地中心） */
export const JERUSALEM_CITY_LIFE_TEMPLATES: CityLifeSceneTemplate[] = [
  {
    id: 'life_market_east',
    name: '东街布篷集市讨价',
    kind: 'market',
    eraPhases: BOTH,
    sourceRef: '尼 13:15–16 有人把酒、葡萄、无花果驮进耶路撒冷，推罗人卖鱼和各样货物；箴 20:14 买物的说不好不好，及至买去便自夸',
    certainty: '主流拟定',
    anchor: { kind: 'market_stall', x: 24, y: 0, z: 31.53, rotY: 0 },
    area: { id: 'life_market_east_fp', label: '东街集市买家区', halfX: 3.6, halfZ: 1.18, height: 2.6 },
    stall: { at: [0.2, -4.03], rotY: Math.PI / 2, w: 5.4, h: 3.8, d: 4.8 },
    people: [
      { role: 'man', at: [0.55, -2.43], pose: 'haggle', faceTo: [0, 0.07] },
      { role: 'woman', at: [0.55, -4.03], pose: 'nod', faceTo: [3, -4.03] },
      { role: 'woman', at: [-2, -0.53], pose: 'lean', faceTo: [-0.4, -2.13], dir8: true },
      { role: 'man', at: [-0.8, 0.07], pose: 'lean', faceTo: [0.4, -2.13] },
      { role: 'elder', at: [0.6, -0.63], pose: 'haggle', faceTo: [0.6, -2.43], dir8: true },
      { role: 'woman', at: [1.9, -0.03], pose: 'nod', faceTo: [0.8, -2.13] },
      { role: 'child', at: [2.5, -0.63], pose: 'hop' },
      { role: 'man', at: [-2.8, 0.67], pose: 'nod', faceTo: [-1.9, -0.53] },
    ],
    animals: [
      { kind: 'donkey', at: [2.7, 0.17], faceTo: [1, 0.17] },
      { kind: 'goat', at: [-3.05, -0.53], faceTo: [-2.4, -0.93] },
      { kind: 'goat', at: [-2.1, 0.72], faceTo: [-1.3, 0.87] },
      { kind: 'pigeon', at: [-1.5, -2.83], faceTo: [-0.5, -2.83], perchY: 4.61 },
      { kind: 'pigeon', at: [-1.5, -3.43], faceTo: [-0.5, -3.53], perchY: 4.61 },
      { kind: 'pigeon', at: [-1.5, -5.53], faceTo: [-2.5, -5.33], perchY: 4.61 },
    ],
    props: [
      { kind: 'basket', at: [3.25, 0.92] },
      { kind: 'jar', at: [-3.3, 0.92] },
    ],
  },
  {
    id: 'life_market_south',
    name: '南门内广场市集',
    kind: 'market',
    eraPhases: BOTH,
    sourceRef: '尼 13:16 推罗人把鱼和各样货物运来卖给犹大人；结 27:17 以麦子、饼、蜜、油、乳香与你交易；路 7:32 孩童坐在街市上',
    certainty: '主流拟定',
    anchor: { kind: 'market_stall', x: 3.88, y: 0, z: 32.45, rotY: 0 },
    stall: { at: [5.62, -0.65], rotY: -Math.PI / 2, w: 5.2, h: 3.8, d: 4.6 },
    area: { id: 'life_market_south_fp', label: '南门市集买家区', halfX: 2.58, halfZ: 3.15, height: 2.6 },
    people: [
      { role: 'man', at: [5.27, -2.25], pose: 'nod', faceTo: [2.12, -2.25] },
      { role: 'woman', at: [5.27, -0.65], pose: 'haggle', faceTo: [2.12, -0.65] },
      { role: 'elder', at: [5.27, 0.95], pose: 'nod', faceTo: [2.12, 0.95] },
      { role: 'woman', at: [2.22, -2.45], pose: 'lean', faceTo: [4.32, -2.25], dir8: true },
      { role: 'man', at: [1.62, -1.55], pose: 'haggle', faceTo: [4.32, -1.45] },
      { role: 'elder', at: [2.27, -0.55], pose: 'haggle', faceTo: [4.32, -0.65], dir8: true },
      { role: 'woman', at: [1.42, 0.15], pose: 'nod', faceTo: [4.32, -0.05] },
      { role: 'man', at: [2.22, 1.15], pose: 'lean', faceTo: [4.32, 0.95], dir8: true },
      { role: 'youth', at: [1.02, 1.85], pose: 'stand', faceTo: [2.32, 1.15] },
      { role: 'child', at: [0.62, -1.05], pose: 'hop' },
      { role: 'man', at: [-0.38, 0.55], pose: 'nod', faceTo: [-1.58, 1.05] },
      { role: 'man', at: [-1.58, 1.05], pose: 'stand', faceTo: [-0.38, 0.55] },
    ],
    animals: [
      { kind: 'donkey', at: [-1.28, -1.75], faceTo: [-1.28, -3.45] },
      { kind: 'goat', at: [-1.98, 2.15], faceTo: [-1.08, 2.65] },
      { kind: 'goat', at: [-0.88, 2.55], faceTo: [-1.88, 2.75] },
      { kind: 'pigeon', at: [0.42, 2.65], faceTo: [0.92, 2.55] },
      { kind: 'pigeon', at: [0.92, 2.8], faceTo: [0.52, 2.45] },
      { kind: 'pigeon', at: [0.07, 2.85], faceTo: [0.42, 3.05] },
      { kind: 'pigeon', at: [7.22, -1.85], faceTo: [6.22, -1.85], perchY: 4.61 },
      { kind: 'pigeon', at: [7.22, -1.15], faceTo: [6.22, -1.05], perchY: 4.61 },
      { kind: 'pigeon', at: [7.22, 0.55], faceTo: [8.22, 0.55], perchY: 4.61 },
    ],
    props: [
      { kind: 'post', at: [-2.18, -2.75] },
      { kind: 'basket', at: [0.12, -2.7] },
      { kind: 'jar', at: [-2.13, -0.35] },
      { kind: 'jar', at: [-1.78, 0.05] },
      { kind: 'bundle', at: [-0.88, -0.25], rotY: 0.4 },
    ],
  },
  {
    id: 'life_gate_elders_east',
    name: '东门内长老坐城门议事',
    kind: 'gate_elders',
    eraPhases: BOTH,
    sourceRef: '得 4:1–2 波阿斯到了城门，坐在那里，又从本城的长老中拣选了十人，请他们坐下；箴 31:23 她丈夫在城门口与本地的长老同坐',
    certainty: '主流拟定',
    anchor: { kind: 'gate_inner', x: 24.65, y: 0, z: -2, rotY: 0 },
    area: { id: 'life_gate_elders_fp', label: '东门内长老石凳', halfX: 3.65, halfZ: 1.4, height: 2.6 },
    people: [
      { role: 'elder', at: [-2.25, -0.85], pose: 'sit' },
      { role: 'elder', at: [-1.15, -0.85], pose: 'sit' },
      { role: 'elder', at: [-0.05, -0.85], pose: 'sit' },
      { role: 'man', at: [1.05, -0.85], pose: 'sit' },
      { role: 'elder', at: [2.15, -0.85], pose: 'sit' },
      { role: 'man', at: [-0.75, 0.85], pose: 'lean', faceTo: [-0.65, -0.85], dir8: true },
      { role: 'woman', at: [0.35, 0.95], pose: 'stand', faceTo: [0.35, -0.85], dir8: true },
      { role: 'man', at: [1.45, 0.8], pose: 'nod', faceTo: [1.05, -0.85] },
    ],
    props: [
      { kind: 'bench', at: [-0.05, -0.75], len: 5.6 },
    ],
  },
  {
    id: 'life_children_nw',
    name: '西北街口孩童追跑',
    kind: 'children_play',
    eraPhases: BOTH,
    sourceRef: '亚 8:5 城中街上必满有男孩女孩玩耍；太 11:16–17 孩童坐在街市上招呼同伴',
    certainty: '主流拟定',
    anchor: { kind: 'street_open', x: -25.9, y: 0, z: -14.6, rotY: 0 },
    area: { id: 'life_children_nw_fp', label: '西北街口空地', halfX: 3.5, halfZ: 2.4, height: 2.6 },
    ring: { center: [0, 0], radius: 1.6 },
    people: [
      { role: 'child', at: [1.6, 0], pose: 'run' },
      { role: 'youth', at: [0, -1.6], pose: 'run' },
      { role: 'child', at: [-1.6, 0], pose: 'run' },
      { role: 'child', at: [0, 1.6], pose: 'run' },
      { role: 'child', at: [2.7, -1.8], pose: 'hop' },
      { role: 'woman', at: [-2.7, 1.8], pose: 'nod', faceTo: [0, 0] },
    ],
    animals: [
      { kind: 'dog', at: [0.9, 1.4], faceTo: [1.9, 0.6], followRing: true },
    ],
  },
  {
    id: 'life_children_south',
    name: '南门内街边孩童玩耍',
    kind: 'children_play',
    eraPhases: BOTH,
    sourceRef: '亚 8:5 城中街上必满有男孩女孩玩耍；路 7:32 孩童坐在街市上彼此呼叫',
    certainty: '主流拟定',
    anchor: { kind: 'street_open', x: -3.1, y: 0, z: 31.4, rotY: 0 },
    area: { id: 'life_children_south_fp', label: '南门内街边空地', halfX: 2.7, halfZ: 2.8, height: 2.6 },
    ring: { center: [0, -0.1], radius: 1.3 },
    people: [
      { role: 'child', at: [1.3, -0.1], pose: 'run' },
      { role: 'child', at: [0, -1.4], pose: 'run' },
      { role: 'youth', at: [-1.3, -0.1], pose: 'run' },
      { role: 'child', at: [0, 1.2], pose: 'run' },
      { role: 'child', at: [1.9, 2.3], pose: 'hop' },
    ],
  },
  {
    id: 'life_women_mill_nw',
    name: '西北院口妇人推磨',
    kind: 'women_grinding',
    eraPhases: BOTH,
    sourceRef: '出 11:5 磨磨的婢女；太 24:41 两个女人推磨；箴 31:15,27 未到黎明她就起来，把食物分给家中的人',
    certainty: '考古确凿',
    anchor: { kind: 'courtyard', x: -25.9, y: 0, z: -8.7, rotY: 0 },
    area: { id: 'life_women_mill_fp', label: '西北院口磨坊', halfX: 3.5, halfZ: 2.9, height: 2.6 },
    people: [
      { role: 'woman', at: [0.1, 0.65], pose: 'grind', faceTo: [0.1, 0.1] },
      { role: 'woman', at: [-0.85, 0.05], pose: 'grind', faceTo: [0.1, 0.1], eraPhases: SECOND },
      { role: 'woman', at: [1.9, 1.5], pose: 'nod', faceTo: [0.3, 0.5] },
      { role: 'woman', at: [2.5, 0.1], pose: 'sit' },
      { role: 'elder', at: [-2.6, 2.1], pose: 'nod', faceTo: [-0.1, 0.7] },
      { role: 'child', at: [1.3, -1.9], pose: 'stand', faceTo: [0.1, 0.1] },
    ],
    props: [
      { kind: 'rotary_mill', at: [0.1, 0.1], eraPhases: SECOND },
      { kind: 'saddle_quern', at: [0.1, 0.1], eraPhases: FIRST },
      { kind: 'mat', at: [2.5, 0.1] },
      { kind: 'basket', at: [1.6, 2.3] },
      { kind: 'jar', at: [-2.1, -2.2] },
      { kind: 'jar', at: [-1.6, -2.4] },
    ],
  },
  {
    id: 'life_women_chat_west',
    name: '西城院门口妇人闲谈',
    kind: 'women_chat',
    eraPhases: BOTH,
    sourceRef: '结 33:30 在墙垣旁边、在房屋门口彼此谈论；箴 31:20 她伸手周济困苦人',
    certainty: '主流拟定',
    anchor: { kind: 'courtyard', x: -26.8, y: 0, z: 28.35, rotY: 0 },
    area: { id: 'life_women_chat_fp', label: '西城院门口', halfX: 2.6, halfZ: 2.65, height: 2.6 },
    people: [
      { role: 'woman', at: [-0.8, -0.95], pose: 'nod', faceTo: [0.6, -0.15] },
      { role: 'woman', at: [0.6, -0.15], pose: 'nod', faceTo: [-0.8, -0.95] },
      { role: 'woman', at: [-1.1, 0.65], pose: 'sit' },
      { role: 'elder', at: [1.6, 1.55], pose: 'stand', faceTo: [0, 0.25] },
      { role: 'child', at: [-2, 1.95], pose: 'hop' },
    ],
    animals: [
      { kind: 'dog', at: [1.8, -1.75], faceTo: [0.8, -1.45] },
    ],
    props: [
      { kind: 'bench', at: [-1.1, 0.8], len: 1.6 },
      { kind: 'jar', at: [2.1, -0.75] },
      { kind: 'basket', at: [-0.1, 2.25] },
    ],
  },
  {
    id: 'life_temple_beggar',
    name: '殿门口坐着求周济的瘸子',
    kind: 'temple_beggar',
    eraPhases: SECOND,
    sourceRef: '徒 3:2 有一个人生来是瘸腿的，天天被人抬来，放在殿的一个门口（那门名叫美门），要求进殿的人周济',
    certainty: '主流拟定',
    anchor: { kind: 'temple_gate', x: 12.8, y: 3.2, z: -1.7, rotY: 0 },
    area: { id: 'life_temple_beggar_fp', label: '殿门口乞丐席', halfX: 1.4, halfZ: 1.5, height: 2.8 },
    people: [
      { role: 'man', at: [-0.4, -0.05], pose: 'beg' },
      { role: 'man', at: [0.75, 0.75], pose: 'lean', faceTo: [-0.3, 0.1], dir8: true },
    ],
    props: [
      { kind: 'mat', at: [-0.4, -0.05] },
      { kind: 'bowl', at: [0.15, 0.35] },
    ],
  },
  {
    id: 'life_money_changers',
    name: '外院兑换银钱的桌子',
    kind: 'money_changers',
    eraPhases: SECOND,
    sourceRef: '太 21:12 推倒兑换银子之人的桌子和卖鸽子之人的凳子；约 2:14 见殿里有卖牛羊鸽子的，并有兑换银钱的人坐在那里',
    certainty: '主流拟定',
    anchor: { kind: 'temple_court', x: 14.1, y: 3.2, z: 6.8, rotY: 0 },
    area: { id: 'life_money_changers_fp', label: '外院兑钱桌', halfX: 2.5, halfZ: 1.5, height: 2.8 },
    people: [
      { role: 'man', at: [-1.1, -0.65], pose: 'sit' },
      { role: 'elder', at: [1.3, -0.65], pose: 'sit' },
      { role: 'man', at: [-1.5, 1.05], pose: 'haggle', faceTo: [-1.1, -0.3], dir8: true },
      { role: 'woman', at: [0, 1.1], pose: 'stand', faceTo: [-0.7, -0.2], dir8: true },
      { role: 'man', at: [1.7, 1], pose: 'lean', faceTo: [1.3, -0.2], dir8: true },
    ],
    props: [
      { kind: 'table', at: [-1.1, 0.05], len: 1.9 },
      { kind: 'table', at: [1.3, 0.05], len: 1.9 },
      { kind: 'coins', at: [-1.5, 0.05] },
      { kind: 'coins', at: [1.7, 0.05] },
      { kind: 'scales', at: [-0.6, 0.05] },
      { kind: 'scales', at: [0.9, 0.05] },
      { kind: 'cage', at: [-2.15, -1.15] },
      { kind: 'cage', at: [2.2, -1.15] },
    ],
  },
  {
    id: 'life_dove_buyers',
    name: '外院卖鸽子摊前',
    kind: 'market',
    eraPhases: SECOND,
    sourceRef: '路 2:24 照主的律法上所说，或用一对斑鸠，或用两只雏鸽献祭；太 21:12 卖鸽子之人的凳子',
    certainty: '主流拟定',
    anchor: { kind: 'temple_court', x: 15.9, y: 3.2, z: 3, rotY: 0 },
    stall: { at: [-3.1, 0], rotY: Math.PI / 2, w: 4.4, h: 3.4, d: 3.6 },
    area: { id: 'life_dove_buyers_fp', label: '外院鸽子摊买家区', halfX: 0.8, halfZ: 1.9, height: 2.8 },
    people: [
      { role: 'man', at: [-2.8, 1.38], pose: 'nod', faceTo: [0.1, 1.2] },
      { role: 'elder', at: [-2.8, -1.38], pose: 'haggle', faceTo: [0.1, -1.2] },
      { role: 'man', at: [-0.3, -1.2], pose: 'lean', faceTo: [-2.1, -1.4], dir8: true },
      { role: 'woman', at: [0, 0], pose: 'haggle', faceTo: [-2.1, 0], dir8: true },
      { role: 'child', at: [0.35, 0.65], pose: 'stand', faceTo: [-2.1, 0] },
      { role: 'man', at: [-0.4, 1.4], pose: 'nod', faceTo: [-2.1, 1.4] },
    ],
    animals: [
      { kind: 'pigeon', at: [-4.36, -0.8], faceTo: [-3.4, -0.8], perchY: 4.19 },
      { kind: 'pigeon', at: [-4.36, 0.7], faceTo: [-5.4, 0.8], perchY: 4.19 },
    ],
  },
  {
    id: 'life_levite_music',
    name: '利未人敲钹弹琴歌唱（随约柜入殿）',
    kind: 'levite_music',
    eraPhases: FIRST,
    sourceRef: '代上 15:16 大卫吩咐利未人的族长，派他们歌唱的弟兄用琴瑟和钹作乐，大声欢唱；代下 5:12–13 利未人敲钹、鼓瑟、弹琴，同着一百二十个吹号的祭司；王上 8:1–6',
    certainty: '主流拟定',
    anchor: { kind: 'temple_court', x: 7.5, y: 3.2, z: 2.95, rotY: 0 },
    area: { id: 'life_levite_music_fp', label: '殿前利未乐班', halfX: 4, halfZ: 2.05, height: 3.4 },
    people: [
      { role: 'man', at: [-2.9, -1.05], pose: 'music', faceTo: [1.3, -4.35], dir8: true },
      { role: 'elder', at: [-1.6, -1.05], pose: 'music', faceTo: [1.3, -4.35] },
      { role: 'man', at: [-0.3, -1.05], pose: 'music', faceTo: [1.3, -4.35], dir8: true },
      { role: 'man', at: [1, -1.05], pose: 'music', faceTo: [1.3, -4.35] },
      { role: 'elder', at: [2.3, -1.05], pose: 'music', faceTo: [1.3, -4.35], dir8: true },
      { role: 'man', at: [3.4, -1.05], pose: 'music', faceTo: [1.3, -4.35] },
      { role: 'man', at: [-2.3, 0.85], pose: 'nod', faceTo: [1.3, -4.35], dir8: true },
      { role: 'youth', at: [-0.9, 0.85], pose: 'nod', faceTo: [1.3, -4.35] },
      { role: 'man', at: [0.5, 0.85], pose: 'nod', faceTo: [1.3, -4.35], dir8: true },
      { role: 'elder', at: [1.9, 0.85], pose: 'nod', faceTo: [1.3, -4.35] },
      { role: 'man', at: [3.2, 0.85], pose: 'nod', faceTo: [1.3, -4.35], dir8: true },
    ],
    props: [
      { kind: 'harp', at: [-3.35, -1.2] },
      { kind: 'cymbals', at: [-1.6, -1.45] },
      { kind: 'cymbals', at: [-0.3, -1.45] },
      { kind: 'harp', at: [0.55, -1.2] },
      { kind: 'harp', at: [1.85, -1.2] },
      { kind: 'trumpet', at: [3.4, -1.45] },
    ],
  },
  {
    id: 'life_wayside_rest',
    name: '平台墙根歇脚的外乡人',
    kind: 'wayside_rest',
    eraPhases: BOTH,
    sourceRef: '士 19:15–17 进了城，坐在城里的街上；有一个老年人看见那行路的人坐在城里的街上；路 16:21 并且狗来舔他的疮',
    certainty: '主流拟定',
    anchor: { kind: 'wall_foot', x: 19.1, y: 0, z: -16.15, rotY: 0 },
    area: { id: 'life_wayside_rest_fp', label: '平台东墙根', halfX: 2, halfZ: 3.65, height: 2.6 },
    people: [
      { role: 'man', at: [-1.35, 0.55], pose: 'rest' },
      { role: 'elder', at: [-1, 2.55], pose: 'rest' },
      { role: 'elder', at: [0.8, 1.75], pose: 'nod', faceTo: [-1.2, 1.15] },
    ],
    animals: [
      { kind: 'dog', at: [0.2, -0.25], faceTo: [-0.9, 0.25] },
    ],
    props: [
      { kind: 'mat', at: [-1.35, 0.55], rotY: Math.PI / 2 },
      { kind: 'jar', at: [-1.5, -1.25] },
      { kind: 'bundle', at: [-0.7, -2.55], rotY: 0.3 },
    ],
  },
  {
    id: 'life_porters_talk',
    name: '挑担人放下担子说话',
    kind: 'porters_talk',
    eraPhases: BOTH,
    sourceRef: '耶 17:21 不可在安息日担什么担子进入耶路撒冷的各门；尼 13:15 有人搬运禾捆，又把酒、葡萄、无花果和各样的担子运进耶路撒冷',
    certainty: '主流拟定',
    anchor: { kind: 'street_open', x: 19.1, y: 0, z: -7.4, rotY: 0 },
    area: { id: 'life_porters_talk_fp', label: '平台东墙下街口', halfX: 2, halfZ: 3.2, height: 2.6 },
    people: [
      { role: 'man', at: [-1.1, 0], pose: 'nod', faceTo: [0.2, 0.8] },
      { role: 'man', at: [0.2, 0.8], pose: 'nod', faceTo: [-1.1, 0] },
      { role: 'youth', at: [1.2, -1.5], pose: 'stand', faceTo: [-0.5, 0.4] },
    ],
    props: [
      { kind: 'yoke', at: [-1.35, -1.35], rotY: 0.2 },
      { kind: 'basket', at: [-1.75, -1.9] },
      { kind: 'basket', at: [-0.9, -2.2] },
      { kind: 'bundle', at: [1.1, 2.3], rotY: -0.5 },
      { kind: 'jar', at: [1.5, 1.4] },
    ],
  },
  {
    id: 'life_tethered_donkeys',
    name: '东门内拴驴喂料',
    kind: 'tethered_donkeys',
    eraPhases: BOTH,
    sourceRef: '士 19:19 我们有粮草可以喂驴；路 13:15 难道不在安息日把牛驴从槽上解开，牵去饮么；赛 1:3 驴认得主人的槽',
    certainty: '主流拟定',
    anchor: { kind: 'gate_inner', x: 21.85, y: 0, z: 4.85, rotY: 0 },
    area: { id: 'life_tethered_donkeys_fp', label: '东门内拴驴处', halfX: 1.45, halfZ: 3.95, height: 2.6 },
    people: [
      { role: 'man', at: [-0.85, 2.75], pose: 'lean', faceTo: [0.55, 1.45], dir8: true },
    ],
    animals: [
      { kind: 'donkey', at: [-0.15, -2.05], faceTo: [1.05, -2.05] },
      { kind: 'donkey', at: [-0.25, 0.55], faceTo: [1.05, 0.75] },
      { kind: 'dog', at: [0.65, 3.05], faceTo: [-0.45, 2.95] },
    ],
    props: [
      { kind: 'post', at: [-1.1, -3.45] },
      { kind: 'trough', at: [1, -0.75], rotY: Math.PI / 2 },
      { kind: 'bundle', at: [-0.65, 3.45], rotY: 0.2 },
    ],
  },
];

/** 现沙盘解析后的绝对坐标场景 */
export const JERUSALEM_CITY_LIFE: CityLifeScene[] = JERUSALEM_CITY_LIFE_TEMPLATES.map((t) => resolveCityLifeScene(t));
