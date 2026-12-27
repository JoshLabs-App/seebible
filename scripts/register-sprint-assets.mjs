#!/usr/bin/env node
/**
 * 增量将 253 张冲刺新立牌（props-ext / sacred / buildings / persons-hd / fauna / flora）
 * 登记进 src/data/assetLibrary/registry.json（零修改/零删除既有 200 项，避免冲突或别名重复）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REG_PATH = path.join(ROOT, 'src/data/assetLibrary/registry.json');
const QUEUE_PATH = path.join(ROOT, 'assets-source/sprint-raw/queue-3x4.json');
const SCENES_DIR = path.join(ROOT, 'public/data/scenes');

const PROP_ID_OVERRIDES = {
  crown_of_thorns: 'crown_thorn',
  passover_bread_cup: 'bread_wine',
  galilee_boat_sail: 'fishing_boat',
};

const DIRS = [
  { bucket: 'props-ext', prefix: 'prop', kind: 'prop', sizeM: 0.85 },
  { bucket: 'sacred', prefix: 'prop', kind: 'prop', sizeM: 1.8 },
  { bucket: 'buildings', prefix: 'building', kind: 'building', sizeM: 1.8 },
  { bucket: 'persons-hd', prefix: 'person', kind: 'person', sizeM: 1.0 },
  { bucket: 'fauna', prefix: 'fauna', kind: 'fauna', sizeM: 0.7 },
  { bucket: 'flora', prefix: 'flora', kind: 'flora', sizeM: 1.5 },
];

function collectSceneRefs() {
  const refs = new Map();
  if (!fs.existsSync(SCENES_DIR)) return refs;
  for (const book of fs.readdirSync(SCENES_DIR).sort()) {
    const bdir = path.join(SCENES_DIR, book);
    if (!fs.statSync(bdir).isDirectory() || book.startsWith('_')) continue;
    for (const f of fs.readdirSync(bdir)) {
      if (!f.endsWith('.json') || !/^\d+$/.test(f.slice(0, -5))) continue;
      const spec = JSON.parse(fs.readFileSync(path.join(bdir, f), 'utf8'));
      for (const el of spec.elements || []) {
        if (!el.asset) continue;
        if (!refs.has(el.asset)) refs.set(el.asset, new Set());
        if (el.ref) refs.get(el.asset).add(el.ref);
      }
    }
  }
  return refs;
}

function main() {
  const reg = JSON.parse(fs.readFileSync(REG_PATH, 'utf8'));
  const beforeCount = reg.assets.length;

  const queueMeta = new Map();
  if (fs.existsSync(QUEUE_PATH)) {
    const q = JSON.parse(fs.readFileSync(QUEUE_PATH, 'utf8'));
    for (const it of q.items || []) {
      queueMeta.set(it.id, { zh: it.zh, ref: it.ref });
    }
  }

  const sceneRefs = collectSceneRefs();
  const knownIds = new Set();
  const existingSrcs = new Set();
  for (const a of reg.assets) {
    knownIds.add(a.id);
    for (const al of a.aliases || []) knownIds.add(al);
    existingSrcs.add(a.src);
  }

  let added = 0;
  let skippedExistingSrc = 0;
  for (const cfg of DIRS) {
    const dirPath = path.join(ROOT, 'public/sprites', cfg.bucket);
    if (!fs.existsSync(dirPath)) continue;
    const files = fs.readdirSync(dirPath).filter((f) => f.endsWith('.webp')).sort();

    for (const fname of files) {
      const stem = fname.slice(0, -5);
      const src = `public/sprites/${cfg.bucket}/${fname}`;
      if (existingSrcs.has(src)) {
        skippedExistingSrc += 1;
        continue;
      }

      let baseName = stem;
      if (cfg.bucket === 'props-ext') {
        if (stem.startsWith('prop_')) baseName = stem.slice(5);
        else if (stem.startsWith('vehicle_')) baseName = stem.slice(8);
        else if (stem.startsWith('vessel_')) baseName = stem.slice(7);
        if (PROP_ID_OVERRIDES[baseName]) baseName = PROP_ID_OVERRIDES[baseName];
      }

      let mainId = `${cfg.prefix}.${baseName}`;
      if (knownIds.has(mainId)) {
        mainId = `${cfg.prefix}.${stem}_hd`;
        if (knownIds.has(mainId)) {
          let idx = 2;
          while (knownIds.has(`${cfg.prefix}.${stem}_hd${idx}`)) idx += 1;
          mainId = `${cfg.prefix}.${stem}_hd${idx}`;
        }
      }
      knownIds.add(mainId);

      const candidateAliases = [];
      if (cfg.bucket === 'props-ext') {
        candidateAliases.push(`prop.${stem}`);
        if (stem.startsWith('prop_')) candidateAliases.push(`prop.${stem.slice(5)}`);
      } else if (cfg.bucket === 'sacred') {
        candidateAliases.push(`sacred.${stem}`);
      }
      const aliases = [];
      for (const al of candidateAliases) {
        if (al !== mainId && !knownIds.has(al)) {
          aliases.push(al);
          knownIds.add(al);
        }
      }

      const meta = queueMeta.get(stem) || queueMeta.get(baseName);
      const refs = new Set();
      if (meta?.ref) refs.add(meta.ref);
      for (const key of [mainId, ...aliases]) {
        const s = sceneRefs.get(key);
        if (s) for (const r of s) refs.add(r);
      }

      reg.assets.push({
        id: mainId,
        kind: cfg.kind,
        zh: meta?.zh || stem,
        src,
        sizeM: cfg.sizeM,
        aliases,
        evidence: {
          scripture: [...refs].slice(0, 8),
          archaeology: '全书原图冲刺库增量登记（3:4 竖版透明立牌），待逐项精审',
          status: 'draft',
        },
      });
      existingSrcs.add(src);
      added += 1;
    }
  }

  fs.writeFileSync(REG_PATH, `${JSON.stringify(reg, null, 2)}\n`, 'utf8');
  console.log(
    `registry.json 增量登记完成：原有 ${beforeCount} 项 -> 新增 ${added} 项（已存在跳过 ${skippedExistingSrc} 项）-> 总计 ${reg.assets.length} 项`,
  );
}

main();
