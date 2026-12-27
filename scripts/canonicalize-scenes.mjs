#!/usr/bin/env node
/**
 * 圣经世界（SeeBible）全书场景词表归一 + 神学/时代硬门禁脚本（Gate 3）。
 *
 * 职责（幂等可复跑）：
 * 1. 神学硬门禁：拦截 person.god* / yahweh* / jehovah* / lord* / holy_spirit* / angel* / cherubim*，
 *    替换为合规非人形意象或安全移除，并同步剔除 shots[].focus 中被删 id，绝不留悬空引用。
 * 2. 词表归一：依据 scripts/data/scene-asset-canonical.json 将同义/拼写漂移 ID 收敛到唯一标准 ID。
 * 3. 章级修正与时代硬门禁：拦截创 1–11 超前时代物件与旧约错配（如以西结书中误用希律圣殿、徒 27 误用渔船）。
 * 4. 严格对照 public/assetlib/catalog.json 刷新每项的 registered 布尔值。
 *
 * 用法：
 *   node scripts/canonicalize-scenes.mjs            # 写入规范化结果并输出前后对比报告
 *   node scripts/canonicalize-scenes.mjs --dry-run  # 仅统计与预览，不写文件
 *   node scripts/canonicalize-scenes.mjs --check    # 门禁检查，若有未归一或违规项则 exit 1
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SCENES_DIR = path.join(ROOT, 'public/data/scenes');
const CATALOG_PATH = path.join(ROOT, 'public/assetlib/catalog.json');
const CANONICAL_PATH = path.join(ROOT, 'scripts/data/scene-asset-canonical.json');
const MANIFEST_PATH = path.join(ROOT, 'assets-source/sprint-raw/manifest.jsonl');
const QUEUE_PATH = path.join(ROOT, 'assets-source/sprint-raw/queue-3x4.json');

const OT_BOOKS = new Set([
  'gen', 'exo', 'lev', 'num', 'deu', 'josh', 'judg', 'ruth',
  '1sam', '2sam', '1kgs', '2kgs', '1chr', '2chr', 'ezra', 'neh', 'esth',
  'job', 'ps', 'prov', 'eccl', 'song', 'isa', 'jer', 'lam', 'ezek', 'dan',
  'hos', 'joel', 'amos', 'obad', 'jonah', 'mic', 'nah', 'hab', 'zeph', 'hag', 'zech', 'mal',
]);

const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has('--dry-run');
const CHECK_MODE = args.has('--check');

function loadSprintAssetIds(catalogAssets) {
  const sprintIds = new Set(catalogAssets);
  if (fs.existsSync(MANIFEST_PATH)) {
    const lines = fs.readFileSync(MANIFEST_PATH, 'utf8').split('\n');
    for (const line of lines) {
      if (!line.trim()) continue;
      const { id } = JSON.parse(line);
      let sid = id;
      if (id.startsWith('prop_')) sid = `prop.${id.slice(5)}`;
      else if (id.startsWith('vehicle_')) sid = `prop.${id.slice(8)}`;
      else if (id.startsWith('vessel_')) sid = `prop.${id.slice(7)}`;
      else sid = `prop.${id}`;
      if (sid === 'prop.crown_of_thorns') sid = 'prop.crown_thorn';
      else if (sid === 'prop.passover_bread_cup') sid = 'prop.bread_wine';
      else if (sid === 'prop.galilee_boat_sail') sid = 'prop.fishing_boat';
      sprintIds.add(sid);
    }
  }
  if (fs.existsSync(QUEUE_PATH)) {
    const q = JSON.parse(fs.readFileSync(QUEUE_PATH, 'utf8'));
    for (const item of q.items || []) {
      const { id, category } = item;
      if (category === 'buildings') sprintIds.add(`building.${id}`);
      else if (category === 'fauna') sprintIds.add(`fauna.${id}`);
      else if (category === 'flora') sprintIds.add(`flora.${id}`);
      else if (category === 'sacred') sprintIds.add(`prop.${id}`);
      else if (category === 'persons') sprintIds.add(`person.${id}`);
    }
  }
  return sprintIds;
}

function resolveAlias(asset, aliases) {
  let cur = asset;
  const seen = new Set();
  while (aliases[cur]) {
    if (seen.has(cur)) throw new Error(`Alias cycle detected at ${cur}`);
    seen.add(cur);
    cur = aliases[cur];
  }
  return cur;
}

function compilePatterns(list = []) {
  return list.map((p) => new RegExp(p));
}

function collectSceneFiles() {
  const files = [];
  for (const book of fs.readdirSync(SCENES_DIR).sort()) {
    const bdir = path.join(SCENES_DIR, book);
    if (!fs.statSync(bdir).isDirectory() || book.startsWith('_')) continue;
    for (const fname of fs.readdirSync(bdir).sort()) {
      if (!fname.endsWith('.json') || !/^\d+\.json$/.test(fname)) continue;
      files.push({ book, chapter: Number(fname.slice(0, -5)), fp: path.join(bdir, fname) });
    }
  }
  return files;
}

function main() {
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const catalogAssets = new Set(Object.keys(catalog.assets || {}));
  const sprintAssets = loadSprintAssetIds(catalogAssets);
  const cfg = JSON.parse(fs.readFileSync(CANONICAL_PATH, 'utf8'));

  const aliases = cfg.aliases || {};
  const chapterOverrides = cfg.chapterOverrides || {};
  const forbiddenCfg = cfg.forbiddenPersons || {};
  const forbiddenExact = new Set(forbiddenCfg.exact || []);
  const forbiddenPatterns = compilePatterns(forbiddenCfg.patterns);
  const forbiddenReplacements = forbiddenCfg.replacements || {};

  const gen12Cfg = cfg.anachronisticBeforeGen12 || {};
  const gen12Assets = new Set(gen12Cfg.forbiddenAssets || []);
  const gen12Patterns = compilePatterns(gen12Cfg.forbiddenPatterns);
  const gen10Assets = new Set(gen12Cfg.beforeGen10ForbiddenAssets || []);
  const gen12Replacements = gen12Cfg.replacements || {};

  const otCfg = cfg.otAnachronisms || {};
  const otAssets = new Set(otCfg.forbiddenAssets || []);
  const otReplacements = otCfg.replacements || {};

  const isForbiddenPerson = (asset) =>
    forbiddenExact.has(asset) || forbiddenPatterns.some((re) => re.test(asset));

  const isGen12Anachronism = (asset, chapter) =>
    gen12Assets.has(asset) ||
    gen12Patterns.some((re) => re.test(asset)) ||
    (chapter <= 9 && gen10Assets.has(asset));

  const files = collectSceneFiles();
  const stats = {
    filesTotal: files.length,
    filesChanged: 0,
    beforeElements: 0,
    afterElements: 0,
    beforeUniq: new Set(),
    afterUniq: new Set(),
    beforeCatHits: 0,
    afterCatHits: 0,
    beforeSprintHits: 0,
    afterSprintHits: 0,
    aliasNormalized: 0,
    chapterOverridden: 0,
    theologyRemoved: 0,
    theologyReplaced: 0,
    eraFixed: 0,
    eraRemoved: 0,
    danglingFocusPruned: 0,
    registeredUpdated: 0,
    unhandledViolations: [],
  };

  for (const { book, chapter, fp } of files) {
    const rawText = fs.readFileSync(fp, 'utf8');
    const doc = JSON.parse(rawText);
    const key = `${book}/${chapter}`;
    const removedIds = new Set();
    const newElements = [];
    let fileMutated = false;

    for (const el of doc.elements || []) {
      const origAsset = el.asset;
      stats.beforeElements += 1;
      stats.beforeUniq.add(origAsset);
      if (catalogAssets.has(origAsset)) stats.beforeCatHits += 1;
      if (sprintAssets.has(origAsset)) stats.beforeSprintHits += 1;

      let nextAsset = origAsset;

      // 1. 神学硬门禁
      if (isForbiddenPerson(nextAsset)) {
        if (forbiddenReplacements[nextAsset]) {
          nextAsset = forbiddenReplacements[nextAsset];
          stats.theologyReplaced += 1;
        } else {
          removedIds.add(el.id);
          stats.theologyRemoved += 1;
          fileMutated = true;
          continue;
        }
      }

      // 2. 词表归一（传递解析至不动点）
      const aliased = resolveAlias(nextAsset, aliases);
      if (aliased !== nextAsset) {
        nextAsset = aliased;
        stats.aliasNormalized += 1;
      }

      // 3. 精准章级修正
      for (const ov of chapterOverrides[key] || []) {
        const matchId = !ov.matchId || el.id === ov.matchId;
        const matchAsset = !ov.matchAsset || nextAsset === ov.matchAsset || origAsset === ov.matchAsset;
        if (matchId && matchAsset && nextAsset !== ov.asset) {
          nextAsset = ov.asset;
          stats.chapterOverridden += 1;
        }
      }

      // 4. 时代硬门禁（创 1-11 & 旧约通检）
      if (book === 'gen' && chapter <= 11 && isGen12Anachronism(nextAsset, chapter)) {
        if (gen12Replacements[nextAsset]) {
          nextAsset = gen12Replacements[nextAsset];
          stats.eraFixed += 1;
        } else {
          stats.unhandledViolations.push(`${key}: gen1-11 anachronism ${el.id} -> ${nextAsset}`);
          removedIds.add(el.id);
          stats.eraRemoved += 1;
          fileMutated = true;
          continue;
        }
      } else if (OT_BOOKS.has(book) && otAssets.has(nextAsset)) {
        if (otReplacements[nextAsset]) {
          nextAsset = otReplacements[nextAsset];
          stats.eraFixed += 1;
        } else {
          stats.unhandledViolations.push(`${key}: OT anachronism ${el.id} -> ${nextAsset}`);
        }
      }

      // 5. 刷新 registered
      const nextReg = catalogAssets.has(nextAsset);
      if (el.registered !== nextReg) stats.registeredUpdated += 1;

      if (nextAsset !== origAsset || el.registered !== nextReg) {
        fileMutated = true;
      }

      const updatedEl = { ...el, asset: nextAsset, registered: nextReg };
      newElements.push(updatedEl);

      stats.afterElements += 1;
      stats.afterUniq.add(nextAsset);
      if (catalogAssets.has(nextAsset)) stats.afterCatHits += 1;
      if (sprintAssets.has(nextAsset)) stats.afterSprintHits += 1;
    }

    // 6. 同步清理 shots[].focus 悬空引用
    const validIds = new Set(newElements.map((e) => e.id));
    const newShots = (doc.shots || []).map((shot) => {
      if (!Array.isArray(shot.focus)) return shot;
      const filtered = shot.focus.filter((fid) => validIds.has(fid));
      if (filtered.length !== shot.focus.length) {
        stats.danglingFocusPruned += shot.focus.length - filtered.length;
        fileMutated = true;
        return { ...shot, focus: filtered };
      }
      return shot;
    });

    if (fileMutated) {
      stats.filesChanged += 1;
      if (!DRY_RUN && !CHECK_MODE) {
        const nextDoc = { ...doc, elements: newElements, shots: newShots };
        fs.writeFileSync(fp, JSON.stringify(nextDoc, null, 1), 'utf8');
      }
    }
  }

  const pct = (n, d) => (d > 0 ? ((n / d) * 100).toFixed(1) : '0.0');
  console.log(`=== SeeBible 全书场景词表归一与门禁报告 (${DRY_RUN ? 'DRY-RUN' : CHECK_MODE ? 'CHECK' : 'APPLY'}) ===`);
  console.log(`扫描章节: ${stats.filesTotal} 章 | 变更文件: ${stats.filesChanged} 章`);
  console.log(`元素总数: ${stats.beforeElements} -> ${stats.afterElements}`);
  console.log(`唯一 asset ID 数: ${stats.beforeUniq.size} -> ${stats.afterUniq.size} (收敛 ${stats.beforeUniq.size - stats.afterUniq.size} 个)`);
  console.log(`catalog.json 命中: ${stats.beforeCatHits}/${stats.beforeElements} (${pct(stats.beforeCatHits, stats.beforeElements)}%) -> ${stats.afterCatHits}/${stats.afterElements} (${pct(stats.afterCatHits, stats.afterElements)}%)`);
  console.log(`catalog + 冲刺图库命中: ${stats.beforeSprintHits}/${stats.beforeElements} (${pct(stats.beforeSprintHits, stats.beforeElements)}%) -> ${stats.afterSprintHits}/${stats.afterElements} (${pct(stats.afterSprintHits, stats.afterElements)}%)`);
  console.log(`同义词归一: ${stats.aliasNormalized} 次 | 章级修正: ${stats.chapterOverridden} 次 | registered 刷新: ${stats.registeredUpdated} 次`);
  console.log(`神学禁造像拦截: 移除 ${stats.theologyRemoved} 项, 替换为圣物 ${stats.theologyReplaced} 项 | 时代超前修正: ${stats.eraFixed} 项, 移除 ${stats.eraRemoved} 项`);
  console.log(`同步剔除悬空 shots[].focus: ${stats.danglingFocusPruned} 处`);

  if (stats.unhandledViolations.length > 0) {
    console.error('未处理的时代违规项:');
    for (const v of stats.unhandledViolations) console.error(' ', v);
    process.exit(1);
  }
  if (CHECK_MODE && stats.filesChanged > 0) {
    console.error(`--check 失败: 仍有 ${stats.filesChanged} 个场景文件需要执行 canonicalize-scenes.mjs`);
    process.exit(1);
  }
}

main();
