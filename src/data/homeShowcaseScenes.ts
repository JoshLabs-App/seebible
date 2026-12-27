/**
 * 首页动态单场景展映池（纯数据，不引入路线大包与界面层）
 * 每次打开默认呈现一处圣经现场：地形上立手绘图（D-518 起不用三维模型），支持自由观景、轮换与直达听读。
 */

import type { ArchaeologicalCertainty } from '../cartridges/types';
import type { BibleEraId } from './bibleWorldTypes';

/** 首页一幕里的一张图：dLon / dLat 是离镜头中心的偏移，size 是相对 240 宽的倍数 */
export interface ScenePicture {
  url: string;
  size: number;
  dLon?: number;
  dLat?: number;
}

export interface HomeShowcaseScene {
  id: string;
  title: string;
  subtitle: string;
  scriptureRef: string;
  eraId: BibleEraId;
  eraLabel: string;
  certainty: ArchaeologicalCertainty;
  bookId: string;
  chapter: number;
  lat: number;
  lon: number;
  zoom: number;
  pitch: number;
  bearing: number;
  landmarkId: string;
  specialId?: string;
  /** 立在镜头中心的手绘图（D-518，取代三维模型）：先写的在后面 */
  pictures: readonly ScenePicture[];
}

export const HOME_SHOWCASE_SCENES: readonly HomeShowcaseScene[] = [
  {
    id: 'jerusalem_temple',
    title: '耶路撒冷 · 所罗门圣殿',
    subtitle: '摩利亚山上的圣殿、祭坛青烟与昼夜守护',
    scriptureRef: '王上 6:1',
    eraId: 'kingdom_exile',
    eraLabel: '王国时期',
    certainty: 'certain',
    bookId: '1kgs',
    chapter: 6,
    lat: 31.7785,
    lon: 35.2354,
    zoom: 13.35,
    pitch: 55,
    bearing: 22,
    landmarkId: 'gp_jerusalem',
    pictures: [
      { url: '/sprites/world/solomon_temple.webp', size: 1.1 },
    ],
  },
  {
    id: 'galilee_capernaum',
    title: '加利利海 · 迦百农与风浪',
    subtitle: '黑玄武岩渔村、古渔舟与加利利湖上平静风浪',
    scriptureRef: '可 4:39',
    eraId: 'gospels',
    eraLabel: '福音书',
    certainty: 'certain',
    bookId: 'mark',
    chapter: 4,
    lat: 32.8798,
    lon: 35.5753,
    zoom: 13.4,
    pitch: 58,
    bearing: -24,
    landmarkId: 'gp_capernaum',
    specialId: 'mrk-storm',
    pictures: [
      { url: '/sprites/scenes/capernaum_basalt.webp', size: 1 },
      { url: '/sprites/scenes/galilee_boat.webp', size: 0.5, dLon: 0.004, dLat: -0.014 },
    ],
  },
  {
    id: 'red_sea_crossing',
    title: '芦苇海渡口 · 过红海',
    subtitle: '云柱火柱隔营、东风吹海水立起成墙',
    scriptureRef: '出 14:21',
    eraId: 'exodus_conquest',
    eraLabel: '出埃及',
    certainty: 'debated',
    bookId: 'exod',
    chapter: 14,
    lat: 30.24,
    lon: 32.38,
    zoom: 12.6,
    pitch: 62,
    bearing: 16,
    landmarkId: 'ex_red_sea',
    specialId: 'exo-redsea',
    pictures: [
      { url: '/sprites/sacred/red_sea_water_walls.webp', size: 0.8 },
      { url: '/sprites/persons-hd/moses_elder_red_sea_staff.webp', size: 0.32, dLon: -0.014, dLat: -0.012 },
    ],
  },
  {
    id: 'sinai_tabernacle',
    title: '西奈山 · 摩西与会幕',
    subtitle: '花岗岩断崖下的十二支派黑帐棚与立约会幕',
    scriptureRef: '出 19:18',
    eraId: 'exodus_conquest',
    eraLabel: '出埃及与旷野',
    certainty: 'debated',
    bookId: 'exod',
    chapter: 19,
    lat: 28.5392,
    lon: 33.975,
    zoom: 13.4,
    pitch: 56,
    bearing: 18,
    landmarkId: 'ex_sinai',
    pictures: [
      { url: '/sprites/world/sinai_tabernacle.webp', size: 1.1 },
    ],
  },
  {
    id: 'ararat_ark',
    title: '亚拉腊山 · 挪亚方舟',
    subtitle: '渊裂降霖、涂松香木舟停泊亚拉腊群山与彩虹立约',
    scriptureRef: '创 8:4',
    eraId: 'genesis',
    eraLabel: '创世列祖',
    certainty: 'mainstream',
    bookId: 'gen',
    chapter: 7,
    lat: 39.7019,
    lon: 44.2983,
    zoom: 13.1,
    pitch: 58,
    bearing: 15,
    landmarkId: 'gen_ararat',
    specialId: 'gen-flood',
    pictures: [
      { url: '/sprites/genesis/noah_ark.webp', size: 1.1 },
    ],
  },
  {
    id: 'jabbok_crossing',
    title: '雅博渡口 · 雅各与以扫',
    subtitle: '约旦河东雅博溪谷、牛羊牲畜与兄弟重逢',
    scriptureRef: '创 33:1',
    eraId: 'genesis',
    eraLabel: '创世列祖',
    certainty: 'certain',
    bookId: 'gen',
    chapter: 33,
    lat: 32.148,
    lon: 35.608,
    zoom: 13.3,
    pitch: 56,
    bearing: -8,
    landmarkId: 'penuel_jabbok',
    pictures: [
      { url: '/sprites/jacob_esau_embrace_hd.webp', size: 1.2 },
    ],
  },
  {
    id: 'carmel_elijah',
    title: '迦密山 · 以利亚筑坛',
    subtitle: '俯瞰耶斯列平原、十二块石头筑坛与烈火降临',
    scriptureRef: '王上 18:38',
    eraId: 'kingdom_exile',
    eraLabel: '王国时期',
    certainty: 'certain',
    bookId: '1kgs',
    chapter: 18,
    lat: 32.7392,
    lon: 35.0442,
    zoom: 13.3,
    pitch: 56,
    bearing: -18,
    landmarkId: 'ke_carmel',
    pictures: [
      { url: '/sprites/scenes/carmel_twelve_stone_altar.webp', size: 0.75, dLon: 0.0045, dLat: 0 },
      { url: '/sprites/scenes/carmel_elijah_praying.webp', size: 0.55, dLon: -0.006, dLat: -0.004 },
    ],
  },
  {
    id: 'athens_areopagus',
    title: '雅典 · 保罗与亚略巴古',
    subtitle: '市集柱廊、未识之神方坛与卫城帕特农神庙',
    scriptureRef: '徒 17:22',
    eraId: 'acts_paul',
    eraLabel: '使徒行传',
    certainty: 'certain',
    bookId: 'acts',
    chapter: 17,
    lat: 37.9722,
    lon: 23.7235,
    zoom: 13.2,
    pitch: 56,
    bearing: -28,
    landmarkId: 'pa_athens',
    pictures: [
      { url: '/sprites/world/athens_parthenon.webp', size: 1.1 },
      { url: '/sprites/scenes/athens_paul.webp', size: 0.5, dLon: -0.012, dLat: -0.005 },
    ],
  },
  {
    id: 'patmos_island',
    title: '拔摩海岛 · 约翰与启示',
    subtitle: '爱琴海火山岩悬崖、执笔书卷与七座金灯台异象',
    scriptureRef: '启 1:9',
    eraId: 'revelation',
    eraLabel: '启示录',
    certainty: 'certain',
    bookId: 'rev',
    chapter: 1,
    lat: 37.3167,
    lon: 26.545,
    zoom: 13.1,
    pitch: 56,
    bearing: 24,
    landmarkId: 'rv_patmos',
    pictures: [
      { url: '/sprites/buildings/patmos_volcanic_cliff.webp', size: 0.8 },
      { url: '/sprites/scenes/patmos_john.webp', size: 0.45, dLon: -0.009, dLat: -0.006 },
    ],
  },
];

const SHOWCASE_CURSOR_KEY = 'seebible:home-showcase-cursor';

const BOOK_TO_SHOWCASE_ID: Record<string, string> = {
  gen: 'jabbok_crossing',
  exod: 'sinai_tabernacle',
  lev: 'sinai_tabernacle',
  num: 'sinai_tabernacle',
  deut: 'sinai_tabernacle',
  josh: 'sinai_tabernacle',
  judg: 'carmel_elijah',
  ruth: 'jerusalem_temple',
  '1sam': 'jerusalem_temple',
  '2sam': 'jerusalem_temple',
  '1kgs': 'jerusalem_temple',
  '2kgs': 'carmel_elijah',
  '1chr': 'jerusalem_temple',
  '2chr': 'jerusalem_temple',
  ezra: 'jerusalem_temple',
  neh: 'jerusalem_temple',
  ps: 'jerusalem_temple',
  prov: 'jerusalem_temple',
  eccl: 'jerusalem_temple',
  song: 'jerusalem_temple',
  isa: 'jerusalem_temple',
  jer: 'jerusalem_temple',
  ezek: 'jerusalem_temple',
  dan: 'jerusalem_temple',
  matt: 'galilee_capernaum',
  mark: 'galilee_capernaum',
  luke: 'galilee_capernaum',
  john: 'galilee_capernaum',
  acts: 'athens_areopagus',
  rev: 'patmos_island',
};

export function matchShowcaseForBookChapter(bookId: string, chapter: number): number | null {
  const id = bookId.trim().toLowerCase();
  let targetId: string | undefined;
  if (id === 'gen' && chapter >= 6 && chapter <= 9) targetId = 'ararat_ark';
  else if (id === 'gen' && chapter >= 32 && chapter <= 33) targetId = 'jabbok_crossing';
  else if (id === 'exod' && chapter >= 13 && chapter <= 15) targetId = 'red_sea_crossing';
  else if (id === '1kgs' && chapter === 18) targetId = 'carmel_elijah';
  else if (id === '1kgs' || id === '2chr') targetId = 'jerusalem_temple';
  else targetId = BOOK_TO_SHOWCASE_ID[id];

  if (!targetId) {
    // 书信统一归入使徒行传宣教现场，其余旧约先知/历史归入圣殿
    const idx = HOME_SHOWCASE_SCENES.findIndex((s) => s.id === 'athens_areopagus');
    return idx >= 0 ? idx : 0;
  }
  const found = HOME_SHOWCASE_SCENES.findIndex((s) => s.id === targetId);
  return found >= 0 ? found : null;
}

export function pickInitialShowcaseIndex(
  todayBookId?: string | null,
  todayChapter?: number | null,
): { index: number; source: 'today' | 'curated' } {
  if (todayBookId && typeof todayChapter === 'number') {
    const matched = matchShowcaseForBookChapter(todayBookId, todayChapter);
    if (matched !== null) {
      return { index: matched, source: 'today' };
    }
  }
  const total = HOME_SHOWCASE_SCENES.length;
  try {
    const raw = localStorage.getItem(SHOWCASE_CURSOR_KEY);
    const prev = raw === null ? -1 : Number.parseInt(raw, 10);
    const next = Number.isFinite(prev) && prev >= 0 ? (prev + 1) % total : 0;
    localStorage.setItem(SHOWCASE_CURSOR_KEY, String(next));
    return { index: next, source: 'curated' };
  } catch {
    return { index: 0, source: 'curated' };
  }
}
