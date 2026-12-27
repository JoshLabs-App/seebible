#!/usr/bin/env node
/**
 * 生成全系列共用资产库清单 public/assetlib/shared-manifest.json（D-326 #5）。
 * 供 AskBible、听到、圣经游戏、圣经世界跨站统一索引与读取。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const ORIGIN = 'https://kd.askbible.me';
const CATALOG_PATH = path.join(ROOT, 'public/assetlib/catalog.json');
const CATALOG_INDEX_PATH = path.join(ROOT, 'public/assetlib/catalog-index.json');
const OUTPUT_PATH = path.join(ROOT, 'public/assetlib/shared-manifest.json');

function toAbsUrl(relUrl) {
  if (!relUrl || typeof relUrl !== 'string') return null;
  if (relUrl.startsWith('http://') || relUrl.startsWith('https://')) return relUrl;
  return `${ORIGIN}${relUrl.startsWith('/') ? '' : '/'}${relUrl}`;
}

function readJson(filePath) {
  if (!fs.existsSync(filePath)) {
    console.error(`缺少必要文件: ${path.relative(ROOT, filePath)}`);
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

const catalog = readJson(CATALOG_PATH);
const catalogIndex = readJson(CATALOG_INDEX_PATH);

const rawAssets = catalog.assets && typeof catalog.assets === 'object' ? catalog.assets : {};
const rawAliases = catalog.aliases && typeof catalog.aliases === 'object' ? catalog.aliases : {};

const byKind = {};
const assets = {};

for (const id of Object.keys(rawAssets).sort()) {
  const entry = rawAssets[id];
  const kind = entry.kind || 'unknown';
  byKind[kind] = (byKind[kind] || 0) + 1;

  const evidence = entry.evidence && typeof entry.evidence === 'object' ? entry.evidence : {};
  const tiers = entry.tiers && typeof entry.tiers === 'object' ? entry.tiers : {};
  const ktx2 = entry.ktx2 && typeof entry.ktx2 === 'object' ? entry.ktx2 : {};

  assets[id] = {
    kind,
    zh: entry.zh ?? '',
    sizeM: entry.sizeM ?? null,
    aspect: entry.aspect ?? null,
    hash: entry.hash ?? null,
    status: evidence.status ?? null,
    scripture: Array.isArray(evidence.scripture) ? evidence.scripture : [],
    farUrl: toAbsUrl(tiers.far?.url),
    midUrl: toAbsUrl(tiers.mid?.url),
    nearUrl: toAbsUrl(tiers.near?.url),
    ktx2NearUrl: toAbsUrl(ktx2.near?.url),
  };
}

const aliases = {};
for (const key of Object.keys(rawAliases).sort()) {
  aliases[key] = rawAliases[key];
}

const books = {};
const rawBooks = catalogIndex.books && typeof catalogIndex.books === 'object' ? catalogIndex.books : {};
for (const bookId of Object.keys(rawBooks).sort()) {
  const info = rawBooks[bookId];
  books[bookId] = {
    url: toAbsUrl(info.url),
    bytes: info.bytes ?? null,
    assetCount: info.assetCount ?? null,
  };
}

const manifest = {
  schemaVersion: 1,
  origin: ORIGIN,
  catalogIndexUrl: `${ORIGIN}/assetlib/catalog-index.json`,
  catalogUrl: toAbsUrl(catalogIndex.fallbackUrl || '/assetlib/catalog.json'),
  totalAssets: Object.keys(assets).length,
  byKind,
  books,
  aliases,
  assets,
};

fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
const bytes = fs.statSync(OUTPUT_PATH).size;
console.log(
  `[shared-manifest] 已生成 ${path.relative(ROOT, OUTPUT_PATH)} (${manifest.totalAssets} 个资产, ${(bytes / 1024).toFixed(1)} KB)`,
);
