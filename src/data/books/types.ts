/**
 * 全圣经 66 卷地理坐标、双轨排序（正典顺序 1–66 / 真实历史年代排布 1–66）与路线地标总库
 *
 * 设计原则：
 * 1. 完整收录和合本旧约 39 卷 + 新约 27 卷（共 66 卷、1,189 章）；
 * 2. 支持「正典顺序」与「按历史年代排布」一键重排，清晰呈现约伯记、先知书与保罗书信在真实历史时间线上的落位；
 * 3. 每一卷书都绑定实测 WGS84 聚焦视角、真实关联路线 ID、真实地标 ID、同期世界文明对照与可进入的 3D 实景卡带；
 * 4. 历史年代秉持考据诚实原则，学界有分歧之书卷（如约伯记、约珥书、俄巴底亚书）明示「主流拟定 / 两说并陈」。
 */

import type { ArchaeologicalCertainty, SceneId } from '../../cartridges/types';
import type { BibleEraId } from '../bibleWorldTypes';

export type BibleBookCategory =
  | 'law'
  | 'history'
  | 'poetry'
  | 'major_prophet'
  | 'minor_prophet'
  | 'gospel'
  | 'acts'
  | 'paul_epistle'
  | 'general_epistle'
  | 'prophecy';

export type HistoryStageId =
  | 'patriarchs'
  | 'exodus_wilderness'
  | 'conquest_judges'
  | 'united_kingdom'
  | 'divided_kingdom'
  | 'babylon_exile'
  | 'persian_return'
  | 'jesus_gospels'
  | 'apostles_paul'
  | 'john_revelation';

export interface BibleBookSpec {
  id: string;
  canonOrder: number;
  chronoOrder: number;
  name: string;
  shortName: string;
  testament: 'ot' | 'nt';
  category: BibleBookCategory;
  chapters: number;
  eraId: BibleEraId;
  historyStage: HistoryStageId;
  yearDisplay: string;
  yearSortKey: number;
  certainty: ArchaeologicalCertainty;
  worldSync: string;
  placeName: string;
  /** 选中该书卷时 4K 地球自动飞抵的 [lat, lon, cosmicLevel] */
  focusView: [number, number, number];
  routeIds: string[];
  landmarkIds: string[];
  sceneId?: SceneId;
  hasGenesisPanorama?: boolean;
  /** 当历史排序与正典顺序显著不同时，给出简明历史落位说明 */
  chronoShiftNote?: string;
  summary: string;
  keyVerse: string;
}

export interface BibleCategoryMeta {
  id: BibleBookCategory;
  label: string;
  testament: 'ot' | 'nt';
}

export interface HistoryStageMeta {
  id: HistoryStageId;
  order: number;
  label: string;
  yearSpan: string;
  worldSync: string;
  eraId: BibleEraId;
}

export const BIBLE_CATEGORIES: BibleCategoryMeta[] = [
  { id: 'law', label: '摩西五经', testament: 'ot' },
  { id: 'history', label: '旧约历史书', testament: 'ot' },
  { id: 'poetry', label: '诗歌智慧书', testament: 'ot' },
  { id: 'major_prophet', label: '大先知书', testament: 'ot' },
  { id: 'minor_prophet', label: '小先知书', testament: 'ot' },
  { id: 'gospel', label: '四福音书', testament: 'nt' },
  { id: 'acts', label: '教会历史', testament: 'nt' },
  { id: 'paul_epistle', label: '保罗书信', testament: 'nt' },
  { id: 'general_epistle', label: '普通书信', testament: 'nt' },
  { id: 'prophecy', label: '启示预言', testament: 'nt' },
];

export const HISTORY_STAGES: HistoryStageMeta[] = [
  {
    id: 'patriarchs',
    order: 1,
    label: '太初创造与列祖时期',
    yearSpan: '创世至约前 1700',
    worldSync: '夏朝二里头 · 古埃及金字塔 · 巴比伦汉谟拉比',
    eraId: 'genesis',
  },
  {
    id: 'exodus_wilderness',
    order: 2,
    label: '出埃及与西奈旷野',
    yearSpan: '约前 1450–1406',
    worldSync: '商朝早期 · 埃及新王国第十八王朝',
    eraId: 'exodus_conquest',
  },
  {
    id: 'conquest_judges',
    order: 3,
    label: '进迦南与士师时代',
    yearSpan: '约前 1406–1050',
    worldSync: '商朝殷墟甲骨 · 赫梯帝国 · 迈锡尼文明',
    eraId: 'exodus_conquest',
  },
  {
    id: 'united_kingdom',
    order: 4,
    label: '联合王国与诗篇智慧',
    yearSpan: '约前 1050–931',
    worldSync: '西周武王周公 · 腓尼基海上贸易兴盛',
    eraId: 'kingdom_exile',
  },
  {
    id: 'divided_kingdom',
    order: 5,
    label: '南北分裂与亚述先知',
    yearSpan: '约前 931–640',
    worldSync: '西周末至春秋早期 · 亚述帝国 · 希腊城邦兴起',
    eraId: 'kingdom_exile',
  },
  {
    id: 'babylon_exile',
    order: 6,
    label: '犹大末期与巴比伦被掳',
    yearSpan: '约前 640–538',
    worldSync: '春秋晋楚争霸 · 新巴比伦空中花园与伊什塔尔门',
    eraId: 'kingdom_exile',
  },
  {
    id: 'persian_return',
    order: 7,
    label: '波斯归回与重建圣城',
    yearSpan: '约前 538–430',
    worldSync: '春秋孔子老子 · 波斯波利斯 · 雅典帕特农神庙',
    eraId: 'kingdom_exile',
  },
  {
    id: 'jesus_gospels',
    order: 8,
    label: '道成肉身与主耶稣生平',
    yearSpan: '约前 4–公元 33',
    worldSync: '西汉末至东汉初 · 罗马奥古斯都与提庇留',
    eraId: 'gospels',
  },
  {
    id: 'apostles_paul',
    order: 9,
    label: '使徒行传与保罗宣教书信',
    yearSpan: '公元 33–68',
    worldSync: '东汉光武明帝 · 罗马大道与地中海航运全盛',
    eraId: 'acts_paul',
  },
  {
    id: 'john_revelation',
    order: 10,
    label: '老使徒约翰与新约完成',
    yearSpan: '约公元 85–95',
    worldSync: '东汉班超通西域 · 罗马大斗兽场落成',
    eraId: 'revelation',
  },
];
