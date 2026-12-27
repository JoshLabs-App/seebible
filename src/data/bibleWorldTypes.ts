/**
 * 全圣经地理与历史路线统一数据结构（创世记至启示录 66 卷通用契约）
 *
 * 严格遵循圣经原典忠实与考古诚实分级原则：
 * - certainty: 'certain'（考古确凿）| 'mainstream'（主流拟定）| 'debated'（两说并陈）
 * - wayPoints: 真实 WGS84 [lat, lon] 序列，沿真实古河谷、山口、罗马大道与古代地中海航线弯曲，绝不拉硬直线
 * - scriptureKey: 严格引用和合本（CUV）原文，绝不杜撰戏说
 */

import type { ArchaeologicalCertainty, SceneId } from '../cartridges/types';

export type BibleEraId =
  | 'before_creation'
  | 'genesis'
  | 'exodus_conquest'
  | 'kingdom_exile'
  | 'gospels'
  | 'acts_paul'
  | 'revelation';

export interface BibleEraMeta {
  id: BibleEraId;
  label: string;
  shortLabel: string;
  bookSpan: string;
  yearSpan: string;
  worldAnchor: string;
  summary: string;
  /** 聚焦该时代时的球面中心视角 [lat, lon, cosmicLevel] */
  focusView: [number, number, number];
  /** 该历史线对应的主打 3D 实景卡带 */
  featuredSceneId: SceneId;
  featuredSceneLabel: string;
  /** 该历史线的专属地图展示说明 */
  mapHeadline: string;
}

export const BIBLE_ERAS: BibleEraMeta[] = [
  {
    id: 'before_creation',
    label: '创世之前 · 太初创造',
    shortLabel: '创世之前',
    bookSpan: '创 1–2',
    yearSpan: '创世之前',
    worldAnchor: '宇宙太初 · 穹苍星辰',
    summary: '太初神创造天地，从渊面黑暗与「要有光」到穹苍、旱地、日月星辰与伊甸受造',
    focusView: [26.0, 36.0, 1.18],
    featuredSceneId: 'creation',
    featuredSceneLabel: '太初六日创造 3D',
    mapHeadline: '太初地球与宇宙穹苍视角 · 可进入六日受造 3D 推演',
  },
  {
    id: 'genesis',
    label: '创世与列祖',
    shortLabel: '创世列祖',
    bookSpan: '创 3–50',
    yearSpan: '约前 2100–1700',
    worldAnchor: '夏二里头 · 吉萨金字塔',
    summary: '方舟亚拉腊、巴别示拿、亚伯拉罕出吾珥、雅各返迦南与约瑟下埃及',
    focusView: [33.5, 39.2, 0.48],
    featuredSceneId: 'ch33',
    featuredSceneLabel: '创 33 雅博渡口 3D',
    mapHeadline: '两河吾珥至埃及歌珊 · 10 条列祖迁徙古道与创世沙盘',
  },
  {
    id: 'exodus_conquest',
    label: '出埃及与进迦南',
    shortLabel: '出埃及',
    bookSpan: '出–士',
    yearSpan: '约前 1450–1200',
    worldAnchor: '商朝殷墟 · 赫梯迈锡尼',
    summary: '摩西西奈领律法、旷野四十年、约书亚渡约旦河进应许之地与约柜流转',
    focusView: [29.8, 34.1, 0.34],
    featuredSceneId: 'exodus',
    featuredSceneLabel: '西奈山与会幕 3D',
    mapHeadline: '兰塞至西奈山与约旦河 · 出埃及旷野 5 条历史路线图',
  },
  {
    id: 'kingdom_exile',
    label: '王国·先知与被掳归回',
    shortLabel: '王国被掳',
    bookSpan: '撒–尼',
    yearSpan: '约前 1050–430',
    worldAnchor: '西周春秋孔子 · 巴比伦波斯',
    summary: '大卫建都、所罗门献殿、以利亚、约拿赴尼尼微、巴比伦被掳与波斯归回',
    focusView: [32.6, 41.2, 0.52],
    featuredSceneId: 'kingdom',
    featuredSceneLabel: '所罗门圣殿 3D',
    mapHeadline: '耶路撒冷至尼尼微、巴比伦与波斯书珊 · 7 条王国归回路线',
  },
  {
    id: 'gospels',
    label: '主耶稣生平',
    shortLabel: '耶稣生平',
    bookSpan: '太–约',
    yearSpan: '约前 4–公元 33',
    worldAnchor: '两汉长安 · 罗马奥古斯都',
    summary: '伯利恒降生逃埃及、加利利传道巡回、北行黑门变像与末次上耶路撒冷受难复活',
    focusView: [32.4, 35.4, 0.24],
    featuredSceneId: 'galilee',
    featuredSceneLabel: '加利利海 3D',
    mapHeadline: '伯利恒、拿撒勒、加利利海至耶路撒冷 · 四福音足迹图',
  },
  {
    id: 'acts_paul',
    label: '保罗宣教与使徒时代',
    shortLabel: '保罗旅行',
    bookSpan: '徒–犹',
    yearSpan: '公元 33–68',
    worldAnchor: '东汉洛阳 · 罗马希腊',
    summary: '保罗一/二/三宣教之旅、雅典亚略巴古辩道、以弗所宣教与押解赴罗马航程',
    focusView: [37.4, 24.8, 0.52],
    featuredSceneId: 'athens',
    featuredSceneLabel: '雅典亚略巴古 3D',
    mapHeadline: '耶路撒冷、安提阿、雅典、以弗所至罗马 · 保罗海陆宣教图',
  },
  {
    id: 'revelation',
    label: '新约完成 · 拔摩与启示录',
    shortLabel: '新约完成',
    bookSpan: '启 1–22',
    yearSpan: '约公元 95',
    worldAnchor: '东汉班超 · 罗马大斗兽场',
    summary: '老使徒约翰流放爱琴海拔摩海岛，领受启示致信亚细亚七教会，眺望新天新地',
    focusView: [38.1, 27.6, 0.22],
    featuredSceneId: 'patmos',
    featuredSceneLabel: '拔摩海岛与七教会 3D',
    mapHeadline: '爱琴海拔摩海岛与亚细亚七教会环形邮路 · 新约完成全景图',
  },
];

export interface BibleLandmarkSpec {
  id: string;
  eraIds: BibleEraId[];
  name: string;
  ancientRegion: string;
  bookTag: string;
  lat: number;
  lon: number;
  tier: 1 | 2;
  weight: number;
  certainty: ArchaeologicalCertainty;
  summary: string;
  scriptureKey: string;
  /** 计划后续绘制的帝国时代风格地标建筑资产键名 */
  plannedAssetKey?: string;
}

export interface BibleRouteSpec {
  id: string;
  eraId: BibleEraId;
  order: number;
  label: string;
  shortLabel: string;
  bookTag: string;
  protagonist: string;
  distanceKm: string;
  isMaritime?: boolean;
  isPrimaryTrunk?: boolean;
  certainty: ArchaeologicalCertainty;
  scriptureKey: string;
  summary: string;
  /** 经停地标 ID 序列（对应 BibleLandmarkSpec.id） */
  spotIds: string[];
  /** 沿真实古商道/河谷/海岸/罗马大道/古代航线的高密度 [lat, lon] 曲折路径点（14–36 点） */
  wayPoints: [number, number][];
  /** 路线标签在曲线上的理想投影位置（0.15 .. 0.85） */
  labelU?: number;
}
