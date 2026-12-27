#!/usr/bin/env node
/**
 * 自动从圣经世界 66 卷地理库与 7 大 3D 实景生成轻量化章节索引表：
 * public/data/kandao-chapter-index.json
 * 供 AskBible.me 章末「看到 · 圣经世界」伴读模块按章精准查询（零耦合、单一真源）。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const booksDir = path.join(ROOT, 'src/data/books');
const booksSrc = fs.existsSync(booksDir)
  ? fs
      .readdirSync(booksDir)
      .filter((f) => f.endsWith('.ts'))
      .sort()
      .map((f) => fs.readFileSync(path.join(booksDir, f), 'utf8'))
      .join('\n')
  : fs.readFileSync(path.join(ROOT, 'src/data/bibleBooks66.ts'), 'utf8');

/** 精确章节 -> 3D 实景摘要（与 src/utils/askbibleBridge.ts 的 CHAPTER_3D_SCENE_MAP 同步） */
const SCENE_META = {
  creation: {
    sceneId: 'creation',
    title: '太初创造 · 六日受造实景',
    titleEn: 'Creation · Six Days in 3D',
  },
  ch33: {
    sceneId: 'ch33',
    title: '雅博渡口至示剑 · 30m 高程实景',
    titleEn: 'Jabbok to Shechem · 30m 3D Terrain',
  },
  exodus: {
    sceneId: 'exodus',
    title: '西奈旷野与会幕安营 · 3D 实景',
    titleEn: 'Mount Sinai & Tabernacle · 3D Scene',
  },
  kingdom: {
    sceneId: 'kingdom',
    title: '摩利亚山所罗门圣殿 · 3D 实景',
    titleEn: "Solomon's Temple on Moriah · 3D Scene",
  },
  galilee: {
    sceneId: 'galilee',
    title: '加利利海与迦百农 · 3D 实景',
    titleEn: 'Sea of Galilee & Capernaum · 3D Scene',
  },
  athens: {
    sceneId: 'athens',
    title: '雅典亚略巴古与卫城 · 3D 实景',
    titleEn: 'Athens Areopagus & Acropolis · 3D Scene',
  },
  patmos: {
    sceneId: 'patmos',
    title: '拔摩海岛与七金灯台 · 3D 实景',
    titleEn: 'Island of Patmos · 3D Scene',
  },
};

const CHAPTER_SCENES = {
  GEN: { 1: 'creation', 32: 'ch33', 33: 'ch33' },
  EXO: { 14: 'exodus', 19: 'exodus', 20: 'exodus', 40: 'exodus' },
  '1KI': { 6: 'kingdom', 7: 'kingdom', 8: 'kingdom' },
  MAT: { 4: 'galilee', 5: 'galilee', 8: 'galilee' },
  MRK: { 4: 'galilee' },
  ACT: { 17: 'athens' },
  REV: { 1: 'patmos', 2: 'patmos', 3: 'patmos', 21: 'patmos' },
};

// 解析 66 卷书中的每一卷关键元数据
const slice = booksSrc;
const blockRegex = /\{\s*id:\s*'([^']+)'[\s\S]*?summary:\s*'([^']+)'/g;

const books = {};
let m;
while ((m = blockRegex.exec(slice)) !== null) {
  const block = m[0];
  const rawId = m[1];
  const upperId = rawId.toUpperCase();
  const pick = (field) => {
    const r = new RegExp(`${field}:\\s*'([^']*)'`);
    return r.exec(block)?.[1] ?? '';
  };
  const routeIdsMatch = /routeIds:\s*\[([^\]]*)\]/.exec(block);
  const routeCount = routeIdsMatch
    ? routeIdsMatch[1]
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean).length
    : 0;

  const entry = {
    era: pick('eraId'),
    place: pick('placeName'),
    year: pick('yearDisplay'),
    world: pick('worldSync'),
    routes: routeCount,
  };
  if (CHAPTER_SCENES[upperId]) {
    entry.scenes = CHAPTER_SCENES[upperId];
  }
  books[upperId] = entry;
}

const payload = {
  version: 1,
  domain: 'kd.askbible.me',
  scenes: SCENE_META,
  books,
};

const outDir = path.join(ROOT, 'public/data');
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, 'kandao-chapter-index.json');
fs.writeFileSync(outFile, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');

console.log(
  `[kandao-index] generated ${Object.keys(books).length} books -> ${path.relative(ROOT, outFile)} (${fs.statSync(outFile).size} bytes)`,
);
