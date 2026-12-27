#!/usr/bin/env node
/**
 * 全书章节场景静态门禁（public/data/scenes/**\/*.json）：
 * 1. 校验 public/data/scenes/index.json 与磁盘 <book>/<ch>.json 100% 一致
 * 2. 逐卷逐章校验 schema、锚点、资产编号、数量、出处 ref 与镜头 focus 引用
 * 3. 核查 public/assetlib/catalog-index.json 覆盖 index.json 中的每一卷
 * 4. 元素 verses（只在这几节上台）须是本章内的「a」或「a-b」，且 ref 的节号落在范围里
 * 5. 场景地点与分幕（public/data/beats）的 placeId 对不上的章节只计数；status=reviewed 的章节
 *    必须对得上，且每个元素都写 verses（规则见 docs/STAGE-PLAY-GUIDE.md「每章场景合理性规则」）
 * 6. 打印统计摘要与资产库命中率，存在错误逐条打印并 exit 1
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SCENES_DIR = path.join(ROOT, 'public/data/scenes');
const VALID_STATUS = new Set(['draft', 'reviewed', 'hold']);
const VALID_SUN = new Set(['dawn', 'noon', 'dusk', 'night']);
const VALID_ANCHORS = new Set(['center', 'left', 'right', 'front-left', 'front-right', 'tent-door', 'back-left', 'far']);
const ASSET_RE = /^(person|building|fauna|flora|prop)\.[a-z0-9._-]+$/;

const errors = [];
const nonEmpty = (v) => typeof v === 'string' && v.trim().length > 0;
const readJson = (p, label) => {
  if (!fs.existsSync(p)) return errors.push(`${label}: 文件不存在`), null;
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (e) {
    return errors.push(`${label}: JSON 解析失败 (${e instanceof Error ? e.message : String(e)})`), null;
  }
};

const catalog = fs.existsSync(path.join(ROOT, 'public/assetlib/catalog.json'))
  ? readJson(path.join(ROOT, 'public/assetlib/catalog.json'), 'public/assetlib/catalog.json')
  : null;
const catAssets = catalog?.assets ?? {};
const catAliases = catalog?.aliases ?? {};
const isRegistered = (id) => Boolean(catAssets[id] || (catAliases[id] && catAssets[catAliases[id]]));

const scenesIndex = readJson(path.join(SCENES_DIR, 'index.json'), 'public/data/scenes/index.json');
const catalogIndex = readJson(path.join(ROOT, 'public/assetlib/catalog-index.json'), 'public/assetlib/catalog-index.json');

const diskBooks = new Map();
if (!fs.existsSync(SCENES_DIR)) {
  errors.push('public/data/scenes: 目录不存在');
} else {
  for (const ent of fs.readdirSync(SCENES_DIR, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!ent.isDirectory() || ent.name.startsWith('_')) continue;
    const chs = [];
    for (const f of fs.readdirSync(path.join(SCENES_DIR, ent.name)).sort()) {
      if (!f.endsWith('.json')) continue;
      if (!/^[1-9]\d*\.json$/.test(f)) errors.push(`public/data/scenes/${ent.name}/${f}: 非法章节文件名`);
      else chs.push(Number(f.slice(0, -5)));
    }
    chs.sort((a, b) => a - b);
    if (!chs.length) errors.push(`public/data/scenes/${ent.name}: 目录为空`);
    else diskBooks.set(ent.name, chs);
  }
}

const idxBooks = scenesIndex?.books && typeof scenesIndex.books === 'object' ? scenesIndex.books : null;
if (scenesIndex && !idxBooks) errors.push('public/data/scenes/index.json: 缺少 books 对象');
if (idxBooks) {
  const idxKeys = Object.keys(idxBooks).sort();
  for (const b of idxKeys) if (!diskBooks.has(b)) errors.push(`public/data/scenes/index.json: 书卷 ${b} 在磁盘不存在`);
  for (const b of diskBooks.keys()) if (!(b in idxBooks)) errors.push(`public/data/scenes/index.json: 缺少磁盘书卷 ${b}`);
  for (const b of idxKeys) {
    if (!diskBooks.has(b)) continue;
    const list = idxBooks[b];
    const disk = diskBooks.get(b);
    if (!Array.isArray(list)) { errors.push(`public/data/scenes/index.json: books.${b} 须为数组`); continue; }
    if (new Set(list).size !== list.length) errors.push(`public/data/scenes/index.json: books.${b} 含重复章节`);
    const sorted = [...list].sort((a, b2) => a - b2);
    if (sorted.length !== disk.length || sorted.some((c, i) => c !== disk[i])) {
      errors.push(`public/data/scenes/index.json: books.${b} 与磁盘章节不一致`);
    }
  }
  const catBooks = catalogIndex?.books && typeof catalogIndex.books === 'object' ? catalogIndex.books : null;
  if (catalogIndex && !catBooks) errors.push('public/assetlib/catalog-index.json: 缺少 books 对象');
  else if (catBooks) {
    for (const b of idxKeys) if (!(b in catBooks)) errors.push(`public/assetlib/catalog-index.json: 未覆盖书卷 ${b}`);
  }
}

const BEATS_DIR = path.join(ROOT, 'public/data/beats');
const beatsCache = new Map();
/** 某章分幕里出现过的 placeId 集合；没有分幕文件或该章为 null */
const beatPlaceIds = (book, ch) => {
  if (!beatsCache.has(book)) {
    const p = path.join(BEATS_DIR, `${book}.json`);
    let data = null;
    try { data = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; } catch { data = null; }
    beatsCache.set(book, data);
  }
  const beats = beatsCache.get(book)?.chapters?.[String(ch)];
  return Array.isArray(beats) ? new Set(beats.map((b) => b?.placeId).filter(Boolean)) : null;
};
const VERSES_RE = /^([1-9]\d*)(?:-([1-9]\d*))?$/;
/** 解析「6」或「6-14」；非法返回 null */
const parseVerses = (raw) => {
  const m = typeof raw === 'string' ? VERSES_RE.exec(raw.trim()) : null;
  if (!m) return null;
  const a = Number(m[1]);
  const b = m[2] ? Number(m[2]) : a;
  return a <= b ? [a, b] : null;
};
/** ref 里本章的节号（如「约 21:6」→ 6）；跨章或无法解析返回 null */
const refVerse = (ref, ch) => {
  const m = typeof ref === 'string' ? /(\d+):(\d+)/.exec(ref) : null;
  return m && Number(m[1]) === ch ? Number(m[2]) : null;
};

let placeMismatch = 0;
let totalChapters = 0, reviewedCount = 0, qwenCount = 0, totalElements = 0, registeredHits = 0;

for (const [book, chapters] of diskBooks) {
  for (const ch of chapters) {
    const rel = `public/data/scenes/${book}/${ch}.json`;
    const d = readJson(path.join(ROOT, rel), rel);
    if (!d || typeof d !== 'object' || Array.isArray(d)) {
      if (d !== null) errors.push(`${rel}: 根节点必须为对象`);
      continue;
    }
    totalChapters++;
    if (d.book !== book) errors.push(`${rel}: book="${d.book}" 与目录 "${book}" 不一致`);
    if (!Number.isInteger(d.chapter) || d.chapter < 1 || d.chapter !== ch) errors.push(`${rel}: chapter=${JSON.stringify(d.chapter)} 非法或与文件名不一致`);
    if (!VALID_STATUS.has(d.status)) errors.push(`${rel}: status=${JSON.stringify(d.status)} 非法`);
    if (d.status === 'reviewed') reviewedCount++;
    if (d.qwenReview && typeof d.qwenReview === 'object') qwenCount++;
    if (!nonEmpty(d.description)) errors.push(`${rel}: description 须为非空字符串`);

    if (!d.place || typeof d.place !== 'object') errors.push(`${rel}: 缺少 place`);
    else {
      if (!nonEmpty(d.place.id)) errors.push(`${rel}: place.id 须为非空字符串`);
      if (!nonEmpty(d.place.zh)) errors.push(`${rel}: place.zh 须为非空字符串`);
      if (!nonEmpty(d.place.ref)) errors.push(`${rel}: place.ref 须为非空字符串`);
    }

    if (!d.time || typeof d.time !== 'object') errors.push(`${rel}: 缺少 time`);
    else {
      if (!nonEmpty(d.time.zh)) errors.push(`${rel}: time.zh 须为非空字符串`);
      if (!nonEmpty(d.time.ref)) errors.push(`${rel}: time.ref 须为非空字符串`);
      if (!VALID_SUN.has(d.time.sun)) errors.push(`${rel}: time.sun=${JSON.stringify(d.time.sun)} 非法`);
      // 时刻光照（D-501）：light 只能是 true；正午就是平时的光，写了也不生效
      if (d.time.light !== undefined && d.time.light !== true) errors.push(`${rel}: time.light 只能写 true 或不写`);
      if (d.time.light === true && d.time.sun === 'noon') errors.push(`${rel}: time.light 只用于 dawn / dusk / night，正午不用写`);
    }

    const elemIds = new Set();
    if (!Array.isArray(d.elements) || !d.elements.length) {
      errors.push(`${rel}: elements 须为非空数组`);
    } else {
      d.elements.forEach((el, i) => {
        const tag = `${rel}: elements[${i}]`;
        if (!el || typeof el !== 'object') return errors.push(`${tag} 须为对象`);
        totalElements++;
        if (!nonEmpty(el.id)) errors.push(`${tag}.id 须为非空字符串`);
        else if (elemIds.has(el.id)) errors.push(`${tag}.id="${el.id}" 在本章重复`);
        else elemIds.add(el.id);

        if (!VALID_ANCHORS.has(el.anchor)) errors.push(`${tag}.anchor=${JSON.stringify(el.anchor)} 非法`);
        if (typeof el.asset !== 'string' || !ASSET_RE.test(el.asset)) errors.push(`${tag}.asset=${JSON.stringify(el.asset)} 不符合规范`);
        else if (isRegistered(el.asset)) {
          registeredHits++;
          // D-510：地图场景按真实高度统一比例尺定大小，非人物资产要在 scripts/data/asset-real-heights.json 写高度
          const ca = catAssets[el.asset] ?? catAssets[catAliases[el.asset]];
          if (ca.kind !== 'person' && !(typeof ca.heightM === 'number' && ca.heightM > 0)) {
            errors.push(`${tag}.asset=${el.asset} 缺少真实高度 heightM（写进 scripts/data/asset-real-heights.json 后跑 node scripts/apply-real-heights.mjs）`);
          }
        }
        if (el.count !== undefined && (!Number.isInteger(el.count) || el.count < 1)) errors.push(`${tag}.count=${JSON.stringify(el.count)} 须为 >= 1 的整数`);
        if (!nonEmpty(el.ref)) errors.push(`${tag}.ref 须为非空字符串`);
        if (el.spread !== undefined && !(typeof el.spread === 'number' && el.spread > 0 && el.spread <= 1)) {
          errors.push(`${tag}.spread=${JSON.stringify(el.spread)} 须为 (0, 1] 之间的数`);
        }
        // D-402：指定落点、放大倍数、短名牌
        if (el.at !== undefined) {
          const ok = Array.isArray(el.at) && el.at.length === 2 && el.at.every((v) => typeof v === 'number' && Number.isFinite(v));
          if (!ok || Math.abs(el.at[0]) > 8 || Math.abs(el.at[1]) > 6) {
            errors.push(`${tag}.at=${JSON.stringify(el.at)} 须为 [x, z]，|x|≤8、|z|≤6`);
          } else if (!el.verses) {
            errors.push(`${tag} 写了 at 就要写 verses（逐节审过走位才手工摆位）`);
          }
        }
        if (el.scale !== undefined && !(typeof el.scale === 'number' && el.scale >= 0.5 && el.scale <= 3)) {
          errors.push(`${tag}.scale=${JSON.stringify(el.scale)} 须为 0.5–3 之间的数`);
        }
        if (el.label !== undefined && !(typeof el.label === 'string' && el.label.trim() && [...el.label].length <= 4)) {
          errors.push(`${tag}.label=${JSON.stringify(el.label)} 须为 1–4 个字的短名`);
        }
        // D-404：换节走位（walk）与上台时从同一个人上一幕的位置走来（enterFrom）
        if (el.walk !== undefined) {
          const r = el.verses ? parseVerses(el.verses) : null;
          if (!Array.isArray(el.walk) || el.walk.length === 0 || !r) {
            errors.push(`${tag}.walk 须为非空数组，且元素要写 verses`);
          } else {
            el.walk.forEach((w, j) => {
              const okAt = w && Array.isArray(w.at) && w.at.length === 2 && w.at.every((v) => typeof v === 'number' && Number.isFinite(v)) && Math.abs(w.at[0]) <= 8 && Math.abs(w.at[1]) <= 6;
              if (!w || !Number.isInteger(w.from) || w.from < r[0] || w.from > r[1] || !okAt) {
                errors.push(`${tag}.walk[${j}] 须为 { from: verses 内的节号, at: [x, z]（|x|≤8、|z|≤6） }`);
              }
            });
          }
        }
        if (el.enterFrom !== undefined && !(typeof el.enterFrom === 'string' && d.elements.some((o) => o && o.id === el.enterFrom && o.id !== el.id))) {
          errors.push(`${tag}.enterFrom=${JSON.stringify(el.enterFrom)} 须为本章另一个元素的 id`);
        }
        if (el.verses !== undefined) {
          const r = parseVerses(el.verses);
          if (!r) errors.push(`${tag}.verses=${JSON.stringify(el.verses)} 须为「a」或「a-b」`);
          else {
            const rv = refVerse(el.ref, ch);
            if (rv !== null && (rv < r[0] || rv > r[1])) errors.push(`${tag}.ref ${el.ref} 不在 verses ${el.verses} 之内`);
          }
        } else if (d.status === 'reviewed') {
          errors.push(`${tag} 缺少 verses（已审章节的道具必须按节上台下台）`);
        }
      });
    }

    const placeIds = beatPlaceIds(book, ch);
    if (placeIds && placeIds.size && d.place?.id && !placeIds.has(d.place.id)) {
      placeMismatch++;
      if (d.status === 'reviewed') errors.push(`${rel}: place.id=${d.place.id} 不在分幕地点 [${[...placeIds].join(', ')}] 之中`);
    }

    const shotIds = new Set();
    if (!Array.isArray(d.shots) || !d.shots.length) {
      errors.push(`${rel}: shots 须为非空数组`);
    } else {
      d.shots.forEach((s, i) => {
        const tag = `${rel}: shots[${i}]`;
        if (!s || typeof s !== 'object') return errors.push(`${tag} 须为对象`);
        if (!nonEmpty(s.id)) errors.push(`${tag}.id 须为非空字符串`);
        else if (shotIds.has(s.id)) errors.push(`${tag}.id="${s.id}" 在本章重复`);
        else shotIds.add(s.id);

        if (!nonEmpty(s.verses)) errors.push(`${tag}.verses 须为非空字符串`);
        if (!nonEmpty(s.title)) errors.push(`${tag}.title 须为非空字符串`);
        if (!Array.isArray(s.focus)) errors.push(`${tag}.focus 须为数组`);
        else for (const fid of s.focus) if (!elemIds.has(fid)) errors.push(`${tag}.focus 引用了不存在的元素 id="${fid}"`);
      });
    }
  }
}

const pct = totalElements > 0 ? ((registeredHits / totalElements) * 100).toFixed(1) : '0.0';
console.log(`check:scenes 统计：${diskBooks.size} 卷，${totalChapters} 章，已审 reviewed=${reviewedCount}，qwenReview=${qwenCount}，元素 ${totalElements} 个，资产库已登记命中 ${registeredHits}/${totalElements} (${pct}%)`);
console.log(`check:scenes 场景地点与分幕地点不一致：${placeMismatch} 章（草稿只计数；reviewed 须一致）`);
if (errors.length) {
  console.error(`check:scenes 发现 ${errors.length} 处错误：\n` + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}
console.log('check:scenes 通过 (0 错误)');
