#!/usr/bin/env node
/**
 * 把 scripts/data/asset-real-heights.json 的真实高度（米）写进资产登记源与资产目录的 heightM（D-510）。
 * 之后跑 python3 scripts/assets-build.py --shards-only 刷新分卷目录。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const HEIGHTS = path.join(ROOT, 'scripts/data/asset-real-heights.json');
const REGISTRY = path.join(ROOT, 'src/data/assetLibrary/registry.json');
const CATALOG = path.join(ROOT, 'public/assetlib/catalog.json');

const heights = JSON.parse(fs.readFileSync(HEIGHTS, 'utf8'));
delete heights._说明;

const reg = JSON.parse(fs.readFileSync(REGISTRY, 'utf8'));
let regHits = 0;
for (const a of reg.assets) {
  if (heights[a.id] !== undefined) {
    a.heightM = heights[a.id];
    regHits++;
  } else delete a.heightM;
}
fs.writeFileSync(REGISTRY, JSON.stringify(reg, null, 2) + '\n');

const cat = JSON.parse(fs.readFileSync(CATALOG, 'utf8'));
let catHits = 0;
for (const [id, a] of Object.entries(cat.assets)) {
  if (heights[id] !== undefined) {
    a.heightM = heights[id];
    catHits++;
  } else delete a.heightM;
}
fs.writeFileSync(CATALOG, JSON.stringify(cat));

const missing = Object.keys(heights).filter((id) => !cat.assets[id]);
console.log(`[real-heights] 登记源 ${regHits} 条、目录 ${catHits} 条写入 heightM${missing.length ? `；目录里没有：${missing.join(', ')}` : ''}`);
if (missing.length) process.exit(1);
