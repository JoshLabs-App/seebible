#!/usr/bin/env node
/**
 * 经文分幕索引门禁（public/data/beats/*.json，构建前硬阻断）：
 * 1. 每卷的章数齐全，每章各幕的节范围从第 1 节连续铺到末节，不重叠不留空
 * 2. placeId / toPlaceId 必须在地标库（src/data/bibleAllRoutes.ts）内
 * 3. cast 必须在本卷 people 表内；people 表不留没用到的条目；figureId 必须在人物图鉴内
 * 4. placeRef 必须是本卷真实存在的章节；地点为空的非安静幕必须写 placeNote
 * 5. 文案长度与禁用符号
 * 6. 场景物件（道具 / 牲畜 / 人群）必须在词表内，出处必须落在本幕的节范围内
 */

import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const ROOT = process.cwd();
const BEATS_DIR = path.join(ROOT, 'public/data/beats');
const VERSE_COUNTS = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'scripts/data/verse-counts.json'), 'utf8'),
);
/** 本仓库书卷 ID -> USFM 代码与出处前缀（铺新卷时在这里登记） */
const BOOK_META = {
  gen: { usfm: 'GEN', refPrefix: '创' },
  exo: { usfm: 'EXO', refPrefix: '出' },
  lev: { usfm: 'LEV', refPrefix: '利' },
  num: { usfm: 'NUM', refPrefix: '民' },
  deu: { usfm: 'DEU', refPrefix: '申' },
  josh: { usfm: 'JOS', refPrefix: '书' },
  judg: { usfm: 'JDG', refPrefix: '士' },
  ruth: { usfm: 'RUT', refPrefix: '得' },
  '1sam': { usfm: '1SA', refPrefix: '撒上' },
  '2sam': { usfm: '2SA', refPrefix: '撒下' },
  '1kgs': { usfm: '1KI', refPrefix: '王上' },
  '2kgs': { usfm: '2KI', refPrefix: '王下' },
  '1chr': { usfm: '1CH', refPrefix: '代上' },
  '2chr': { usfm: '2CH', refPrefix: '代下' },
  ezra: { usfm: 'EZR', refPrefix: '拉' },
  neh: { usfm: 'NEH', refPrefix: '尼' },
  esth: { usfm: 'EST', refPrefix: '斯' },
  job: { usfm: 'JOB', refPrefix: '伯' },
  ps: { usfm: 'PSA', refPrefix: '诗' },
  prov: { usfm: 'PRO', refPrefix: '箴' },
  eccl: { usfm: 'ECC', refPrefix: '传' },
  song: { usfm: 'SNG', refPrefix: '歌' },
  isa: { usfm: 'ISA', refPrefix: '赛' },
  jer: { usfm: 'JER', refPrefix: '耶' },
  lam: { usfm: 'LAM', refPrefix: '哀' },
  ezek: { usfm: 'EZK', refPrefix: '结' },
  dan: { usfm: 'DAN', refPrefix: '但' },
  hos: { usfm: 'HOS', refPrefix: '何' },
  joel: { usfm: 'JOL', refPrefix: '珥' },
  amos: { usfm: 'AMO', refPrefix: '摩' },
  obad: { usfm: 'OBA', refPrefix: '俄' },
  jonah: { usfm: 'JON', refPrefix: '拿' },
  mic: { usfm: 'MIC', refPrefix: '弥' },
  nah: { usfm: 'NAM', refPrefix: '鸿' },
  hab: { usfm: 'HAB', refPrefix: '哈' },
  zeph: { usfm: 'ZEP', refPrefix: '番' },
  hag: { usfm: 'HAG', refPrefix: '该' },
  zech: { usfm: 'ZEC', refPrefix: '亚' },
  mal: { usfm: 'MAL', refPrefix: '玛' },
  matt: { usfm: 'MAT', refPrefix: '太' },
  mark: { usfm: 'MRK', refPrefix: '可' },
  luke: { usfm: 'LUK', refPrefix: '路' },
  john: { usfm: 'JHN', refPrefix: '约' },
  acts: { usfm: 'ACT', refPrefix: '徒' },
  rom: { usfm: 'ROM', refPrefix: '罗' },
  '1cor': { usfm: '1CO', refPrefix: '林前' },
  '2cor': { usfm: '2CO', refPrefix: '林后' },
  gal: { usfm: 'GAL', refPrefix: '加' },
  eph: { usfm: 'EPH', refPrefix: '弗' },
  phil: { usfm: 'PHP', refPrefix: '腓' },
  col: { usfm: 'COL', refPrefix: '西' },
  '1thess': { usfm: '1TH', refPrefix: '帖前' },
  '2thess': { usfm: '2TH', refPrefix: '帖后' },
  '1tim': { usfm: '1TI', refPrefix: '提前' },
  '2tim': { usfm: '2TI', refPrefix: '提后' },
  titus: { usfm: 'TIT', refPrefix: '多' },
  phlm: { usfm: 'PHM', refPrefix: '门' },
  heb: { usfm: 'HEB', refPrefix: '来' },
  jas: { usfm: 'JAS', refPrefix: '雅' },
  '1pet': { usfm: '1PE', refPrefix: '彼前' },
  '2pet': { usfm: '2PE', refPrefix: '彼后' },
  '1john': { usfm: '1JN', refPrefix: '约一' },
  '2john': { usfm: '2JN', refPrefix: '约二' },
  '3john': { usfm: '3JN', refPrefix: '约三' },
  jude: { usfm: 'JUD', refPrefix: '犹' },
  rev: { usfm: 'REV', refPrefix: '启' },
};

const errors = [];

async function loadLandmarkIds() {
  const figuresRaw = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'public/data/packs/askbible-figures.json'), 'utf8'),
  );
  const result = await build({
    stdin: {
      contents:
        "import { ALL_BIBLE_LANDMARKS } from './src/data/bibleAllRoutesData';\nexport const ids = ALL_BIBLE_LANDMARKS.map((l) => l.id);\nexport { SCENE_KINDS } from './src/data/beats/sceneKinds';\nexport { GEN1_INLINE_BEATS } from './src/data/beats/gen1InlineBeats';",
      resolveDir: ROOT,
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    logLevel: 'silent',
  });
  const code = result.outputFiles[0].text;
  const mod = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
  return {
    landmarkIds: new Set(mod.ids),
    figureIds: new Set(figuresRaw.map((f) => f.id)),
    sceneKinds: mod.SCENE_KINDS,
    gen1InlineBeats: mod.GEN1_INLINE_BEATS,
  };
}

const { landmarkIds, figureIds, sceneKinds, gen1InlineBeats } = await loadLandmarkIds();
const loaderText = fs.readFileSync(path.join(ROOT, 'src/data/beats/loadBeats.ts'), 'utf8');
const declared = (loaderText.match(/BOOKS_WITH_BEATS[^=]*=\s*\[([^\]]*)\]/)?.[1] ?? '')
  .split(',')
  .map((s) => s.trim().replace(/['"]/g, ''))
  .filter(Boolean);

const files = fs.existsSync(BEATS_DIR)
  ? fs.readdirSync(BEATS_DIR).filter((f) => f.endsWith('.json'))
  : [];
const fileBooks = files.map((f) => f.replace('.json', ''));
for (const b of declared) {
  if (!fileBooks.includes(b)) errors.push(`loadBeats.ts 登记了 ${b}，但缺少 public/data/beats/${b}.json`);
}
for (const b of fileBooks) {
  if (!declared.includes(b)) errors.push(`public/data/beats/${b}.json 未在 loadBeats.ts 的 BOOKS_WITH_BEATS 登记`);
}

const BAD_CHAR_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
let beatTotal = 0;

for (const file of files) {
  const bookId = file.replace('.json', '');
  const meta = BOOK_META[bookId];
  if (!meta) {
    errors.push(`${file}: check-beats.mjs 的 BOOK_META 未登记该卷`);
    continue;
  }
  const counts = VERSE_COUNTS[meta.usfm];
  const data = JSON.parse(fs.readFileSync(path.join(BEATS_DIR, file), 'utf8'));
  if (data.bookId !== bookId) errors.push(`${file}: bookId 应为 ${bookId}`);
  const people = data.people ?? {};
  const usedPeople = new Set();
  const refRe = new RegExp(`^${meta.refPrefix} (\\d+):(\\d+)$`);

  for (let ch = 1; ch <= counts.length; ch++) {
    const beats = data.chapters?.[String(ch)];
    const at = `${file} 第 ${ch} 章`;
    if (!Array.isArray(beats) || beats.length === 0) {
      errors.push(`${at}: 缺少分幕`);
      continue;
    }
    let expect = 1;
    beats.forEach((b, i) => {
      const where = `${at} 第 ${i + 1} 幕`;
      beatTotal++;
      if (b.from !== expect) errors.push(`${where}: 应从第 ${expect} 节开始，实际 ${b.from}`);
      if (!(Number.isInteger(b.to) && b.to >= b.from)) errors.push(`${where}: 节范围不合法`);
      expect = b.to + 1;
      if (!b.title || b.title.length > 14) errors.push(`${where}: 幕名须为 1–14 字`);
      if (!b.event || b.event.length < 8 || b.event.length > 130) errors.push(`${where}: 事件须为 8–130 字`);
      if (BAD_CHAR_RE.test(`${b.title}${b.event}${b.placeLabel}`)) errors.push(`${where}: 含禁用符号`);
      if (!b.placeLabel) errors.push(`${where}: 缺 placeLabel`);
      const m = refRe.exec(b.placeRef ?? '');
      if (!m) errors.push(`${where}: placeRef 格式应为「${meta.refPrefix} 章:节」`);
      else if (!(Number(m[1]) <= counts.length && Number(m[2]) <= counts[Number(m[1]) - 1])) {
        errors.push(`${where}: placeRef ${b.placeRef} 不存在`);
      }
      if (b.placeId !== null && !landmarkIds.has(b.placeId)) errors.push(`${where}: placeId ${b.placeId} 不在地标库`);
      if (b.toPlaceId !== undefined) {
        if (!landmarkIds.has(b.toPlaceId)) errors.push(`${where}: toPlaceId ${b.toPlaceId} 不在地标库`);
        if (b.placeId === null) errors.push(`${where}: 有 toPlaceId 时 placeId 不能为空`);
        if (b.toPlaceId === b.placeId) errors.push(`${where}: toPlaceId 与 placeId 相同`);
      }
      if (b.placeId === null && !b.quiet && !b.placeNote && ch > 2) {
        errors.push(`${where}: 地点为空的非安静幕须写 placeNote`);
      }
      if (!Array.isArray(b.cast)) errors.push(`${where}: cast 须为数组`);
      for (const p of b.cast ?? []) {
        if (!people[p]) errors.push(`${where}: 人物 ${p} 不在 people 表`);
        usedPeople.add(p);
      }
      if (new Set(b.cast).size !== b.cast.length) errors.push(`${where}: cast 有重复`);
      for (const item of b.scene ?? []) {
        if (!sceneKinds[item.kind]) errors.push(`${where}: 场景物件 ${item.kind} 不在词表`);
        const sm = refRe.exec(item.ref ?? '');
        if (!sm || Number(sm[1]) !== ch || Number(sm[2]) < b.from || Number(sm[2]) > b.to) {
          errors.push(`${where}: 场景物件 ${item.kind} 的出处 ${item.ref} 必须落在本幕 ${ch}:${b.from}–${b.to} 内`);
        }
        if (item.count !== undefined && !(Number.isInteger(item.count) && item.count > 0)) {
          errors.push(`${where}: 场景物件 ${item.kind} 的数目不合法`);
        }
      }
    });
    if (expect - 1 !== counts[ch - 1]) {
      errors.push(`${at}: 分幕铺到第 ${expect - 1} 节，本章实有 ${counts[ch - 1]} 节`);
    }
  }
  for (const extra of Object.keys(data.chapters ?? {})) {
    if (!(Number(extra) >= 1 && Number(extra) <= counts.length)) errors.push(`${file}: 多出的章 ${extra}`);
  }
  if (file === 'gen.json') {
    const ch1Json = JSON.stringify(data.chapters?.['1'] ?? null);
    const inlineJson = JSON.stringify(gen1InlineBeats ?? null);
    if (ch1Json !== inlineJson) {
      errors.push('src/data/beats/gen1InlineBeats.ts 与 public/data/beats/gen.json chapters["1"] 不一致，请重新同步');
    }
  }
  for (const [k, v] of Object.entries(people)) {
    if (!v?.zh) errors.push(`${file}: people.${k} 缺 zh`);
    if (v?.figureId && !figureIds.has(v.figureId)) errors.push(`${file}: people.${k} 的 figureId ${v.figureId} 不在人物图鉴`);
    if (!usedPeople.has(k)) errors.push(`${file}: people.${k} 没有任何一幕用到`);
  }
}

if (errors.length > 0) {
  console.error(`经文分幕索引门禁未通过（${errors.length} 处）：`);
  for (const e of errors.slice(0, 60)) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`经文分幕索引门禁通过：${files.length} 卷，${beatTotal} 幕`);
