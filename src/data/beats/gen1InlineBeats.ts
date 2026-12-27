/**
 * 创世记第 1 章内联分幕数据（D-343）：首屏同步可用，无需冷开提前下载 78 KB 全卷 beats/gen.json。
 * 由 scripts/check-beats.mjs 强校验与 public/data/beats/gen.json chapters['1'] 完全一致。
 */

import type { BookBeats, SceneBeat } from './types';

export const GEN1_INLINE_BEATS: readonly SceneBeat[] = [
  {
    "from": 1,
    "to": 2,
    "title": "太初 · 神的灵",
    "event": "起初神创造天地；地是空虚混沌，渊面黑暗，神的灵运行在水面上。",
    "placeId": null,
    "placeLabel": "太初渊面",
    "placeRef": "创 1:2",
    "cast": []
  },
  {
    "from": 3,
    "to": 5,
    "title": "头一日 · 要有光",
    "event": "神说要有光，就有了光；神把光暗分开，称光为昼，称暗为夜。",
    "placeId": null,
    "placeLabel": "光暗昼夜",
    "placeRef": "创 1:3",
    "cast": []
  },
  {
    "from": 6,
    "to": 8,
    "title": "第二日 · 诸水与天",
    "event": "神在诸水之间造出空气，将空气以下的水与以上的水分开，称空气为天。",
    "placeId": null,
    "placeLabel": "空气穹苍",
    "placeRef": "创 1:6",
    "cast": []
  },
  {
    "from": 9,
    "to": 10,
    "title": "第三日 · 聚水露地",
    "event": "天下的水聚在一处，旱地露出来；神称旱地为地，称水的聚处为海。",
    "placeId": null,
    "placeLabel": "旱地与海",
    "placeRef": "创 1:9",
    "cast": []
  },
  {
    "from": 11,
    "to": 13,
    "title": "第三日 · 青草果树",
    "event": "地发生了青草和结种子的菜蔬，并结果子的树木，各从其类。",
    "placeId": null,
    "placeLabel": "全地草木",
    "placeRef": "创 1:11",
    "cast": []
  },
  {
    "from": 14,
    "to": 19,
    "title": "第四日 · 日月众星",
    "event": "神造两个大光，大的管昼，小的管夜，又造众星摆列在天空，分昼夜，定节令日子年岁。",
    "placeId": null,
    "placeLabel": "太阳系与星空",
    "placeRef": "创 1:14",
    "cast": []
  },
  {
    "from": 20,
    "to": 23,
    "title": "第五日 · 大鱼飞鸟",
    "event": "神造出大鱼和水中各样有生命的动物，又造出各样飞鸟，赐福叫它们滋生繁多。",
    "placeId": null,
    "placeLabel": "碧海与天空",
    "placeRef": "创 1:20",
    "cast": []
  },
  {
    "from": 24,
    "to": 25,
    "title": "第六日 · 地上活物",
    "event": "神造出地上的野兽、牲畜和一切昆虫，各从其类；神看着是好的。",
    "placeId": null,
    "placeLabel": "丰饶园野",
    "placeRef": "创 1:24",
    "cast": []
  },
  {
    "from": 26,
    "to": 31,
    "title": "第六日 · 造人甚好",
    "event": "神照着自己的形像造男造女，赐福叫他们生养众多、治理这地；神看一切所造的都甚好。",
    "placeId": null,
    "placeLabel": "伊甸园",
    "placeRef": "创 1:26",
    "cast": []
  }
];

export const GEN1_INLINE_BOOK_BEATS: BookBeats = {
  version: 1,
  bookId: 'gen',
  people: {},
  chapters: {
    '1': GEN1_INLINE_BEATS as SceneBeat[],
  },
};
