/**
 * 十二支派「分地」旅程：按《约书亚记》分地的先后，一站一个支派带人走一遍。
 * 次序：约旦河东（书 13，摩西已分），吉甲分地（书 14–17：犹大、约瑟家），示罗拈阄（书 18–19：其余七支派），最后利未分城（书 21）。
 *
 * - 每站只存经文出处（约书亚记的章、起止节），经文正文在运行时从 AskBible 和合本拉取，这里不写经文原文
 * - territoryIds 指 twelveTribes.ts 里的疆界 id，镜头框住并高亮这几块；空数组表示看全部支派（利未没有地业）
 * - 说明文字只复述经文所记；疆界本身是近似复原，确定度同十二支派图层（主流拟定）
 * - 门禁：scripts/check-tribes.mjs 核对每站指向的支派与疆界都存在、十二个分地支派各到一站、次序与章节不倒退
 */

import type { TribeId } from './twelveTribes';

export type AllotmentPhaseId = 'east' | 'gilgal' | 'shiloh' | 'levi';

export interface AllotmentPhase {
  id: AllotmentPhaseId;
  /** 「第一段」之类的序号 */
  order: string;
  label: string;
  ref: string;
}

export interface AllotmentStop {
  id: string;
  phase: AllotmentPhaseId;
  tribeId: TribeId;
  /** 本站标题（支派名，玛拿西分河东、河西两站） */
  title: string;
  /** 高亮并框住的疆界；空数组 = 看全部支派 */
  territoryIds: string[];
  /** 约书亚记的章与起止节（经文运行时取和合本） */
  chapter: number;
  verseStart: number;
  verseEnd: number;
  note: string;
}

export const ALLOTMENT_BOOK_ID = 'josh';

export const ALLOTMENT_PHASES: AllotmentPhase[] = [
  { id: 'east', order: '第一段', label: '约旦河东', ref: '书 13 章' },
  { id: 'gilgal', order: '第二段', label: '吉甲分地', ref: '书 14–17 章' },
  { id: 'shiloh', order: '第三段', label: '示罗拈阄', ref: '书 18–19 章' },
  { id: 'levi', order: '最后', label: '利未分城', ref: '书 21 章' },
];

export const ALLOTMENT_STOPS: AllotmentStop[] = [
  {
    id: 'reuben',
    phase: 'east',
    tribeId: 'reuben',
    title: '流便支派',
    territoryIds: ['tribe_reuben'],
    chapter: 13,
    verseStart: 15,
    verseEnd: 16,
    note: '约旦河东的地，摩西在世时已经分给流便、迦得和玛拿西半个支派（书 13:8）。流便在最南边：亚嫩河以北、死海东岸的米底巴高原。',
  },
  {
    id: 'gad',
    phase: 'east',
    tribeId: 'gad',
    title: '迦得支派',
    territoryIds: ['tribe_gad'],
    chapter: 13,
    verseStart: 24,
    verseEnd: 25,
    note: '迦得在流便北边，得了基列的城邑，又有约旦河东岸的河谷，北到基尼烈海的南端（书 13:25–27）。',
  },
  {
    id: 'manasseh_east',
    phase: 'east',
    tribeId: 'manasseh',
    title: '玛拿西东半支派',
    territoryIds: ['tribe_manasseh_east'],
    chapter: 13,
    verseStart: 29,
    verseEnd: 30,
    note: '玛拿西的一半在河东：从玛哈念起，包括巴珊王噩的全国（书 13:30）。另一半要过了约旦河才分地。',
  },
  {
    id: 'judah',
    phase: 'gilgal',
    tribeId: 'judah',
    title: '犹大支派',
    territoryIds: ['tribe_judah'],
    chapter: 15,
    verseStart: 1,
    verseEnd: 1,
    note: '犹大人到吉甲见约书亚（书 14:6），迦勒在这时求得希伯仑。河西头一个分得地业的是犹大，也是最大的一块，北界经过耶路撒冷南边的欣嫩子谷（书 15:8）。',
  },
  {
    id: 'ephraim',
    phase: 'gilgal',
    tribeId: 'ephraim',
    title: '以法莲支派',
    territoryIds: ['tribe_ephraim'],
    chapter: 16,
    verseStart: 4,
    verseEnd: 5,
    note: '接着是约瑟家。约瑟的子孙成了玛拿西、以法莲两个支派（书 14:4）。以法莲在中部山地，后来立会幕的示罗就在这里。',
  },
  {
    id: 'manasseh_west',
    phase: 'gilgal',
    tribeId: 'manasseh',
    title: '玛拿西西半支派',
    territoryIds: ['tribe_manasseh_west'],
    chapter: 17,
    verseStart: 1,
    verseEnd: 2,
    note: '玛拿西另一半在以法莲北边，直到迦密山南麓。约瑟的子孙嫌地窄，约书亚叫他们上山砍伐树林开地（书 17:14–18）。',
  },
  {
    id: 'benjamin',
    phase: 'shiloh',
    tribeId: 'benjamin',
    title: '便雅悯支派',
    territoryIds: ['tribe_benjamin'],
    chapter: 18,
    verseStart: 10,
    verseEnd: 11,
    note: '会众聚集在示罗，设立会幕。还有七个支派没有分地，约书亚派人走遍全地、写成册子，在耶和华面前拈阄（书 18:1–10）。第一阄是便雅悯，夹在犹大和约瑟子孙中间。',
  },
  {
    id: 'simeon',
    phase: 'shiloh',
    tribeId: 'simeon',
    title: '西缅支派',
    territoryIds: ['tribe_simeon'],
    chapter: 19,
    verseStart: 1,
    verseEnd: 1,
    note: '第二阄是西缅。因为犹大的地太多，西缅的产业是从犹大的地业中取出来的（书 19:9），所以地图上它在犹大境内。',
  },
  {
    id: 'zebulun',
    phase: 'shiloh',
    tribeId: 'zebulun',
    title: '西布伦支派',
    territoryIds: ['tribe_zebulun'],
    chapter: 19,
    verseStart: 10,
    verseEnd: 10,
    note: '第三阄是西布伦，在加利利南部的丘陵地。',
  },
  {
    id: 'issachar',
    phase: 'shiloh',
    tribeId: 'issachar',
    title: '以萨迦支派',
    territoryIds: ['tribe_issachar'],
    chapter: 19,
    verseStart: 17,
    verseEnd: 18,
    note: '第四阄是以萨迦，有耶斯列、书念一带的平原，东边到他泊，直到约旦河（书 19:18–22）。',
  },
  {
    id: 'asher',
    phase: 'shiloh',
    tribeId: 'asher',
    title: '亚设支派',
    territoryIds: ['tribe_asher'],
    chapter: 19,
    verseStart: 24,
    verseEnd: 24,
    note: '第五阄是亚设，沿着北边的海岸，西边达到迦密，往北到西顿一带（书 19:26–28）。',
  },
  {
    id: 'naphtali',
    phase: 'shiloh',
    tribeId: 'naphtali',
    title: '拿弗他利支派',
    territoryIds: ['tribe_naphtali'],
    chapter: 19,
    verseStart: 32,
    verseEnd: 32,
    note: '第六阄是拿弗他利，在基尼烈海西边、北边的山地，夏琐、基低斯都在境内（书 19:35–37）。',
  },
  {
    id: 'dan',
    phase: 'shiloh',
    tribeId: 'dan',
    title: '但支派',
    territoryIds: ['tribe_dan', 'tribe_dan_north'],
    chapter: 19,
    verseStart: 40,
    verseEnd: 41,
    note: '第七阄是但，原在琐拉、亚雅仑一带靠海的地。后来但人往北攻取利善，改名叫但（书 19:47），所以地图上但有南北两块。',
  },
  {
    id: 'levi',
    phase: 'levi',
    tribeId: 'levi',
    title: '利未支派',
    territoryIds: [],
    chapter: 21,
    verseStart: 2,
    verseEnd: 3,
    note: '利未没有地业（书 13:14）。他们的族长到示罗来，各支派从自己的产业中把城邑和郊野给了利未人，共四十八座城（书 21:41），散在全地。地图上没有画利未的城，这一站看全部支派。',
  },
];

export function phaseOf(id: AllotmentPhaseId): AllotmentPhase {
  return ALLOTMENT_PHASES.find((p) => p.id === id) ?? ALLOTMENT_PHASES[0];
}

/** 「书 13:15–16」式的出处 */
export function stopRef(stop: AllotmentStop): string {
  const vv = stop.verseEnd > stop.verseStart ? `${stop.verseStart}–${stop.verseEnd}` : `${stop.verseStart}`;
  return `书 ${stop.chapter}:${vv}`;
}
