#!/usr/bin/env node
/**
 * 扫描 dist/ 产物目录并生成分级内容寻址清单：
 * 1. dist/pack-manifest.json：Core Pack（内置进 Android/iOS 壳，控制在 ≤ 8 MB）
 * 2. dist/dlc-manifest.json：DLC Pack（扩展数据表、全量人物分片、高精 DEM、音频与扩展立牌，由 CDN 按需流式加载）
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const CORE_MANIFEST_PATH = path.join(DIST_DIR, 'pack-manifest.json');
const PREVIEW_MANIFEST_PATH = path.join(DIST_DIR, 'pack-manifest-preview.json');
const DLC_MANIFEST_PATH = path.join(DIST_DIR, 'dlc-manifest.json');

const argv = process.argv.slice(2);
const channelFlagIdx = argv.indexOf('--channel');
const requestedChannel = channelFlagIdx >= 0 ? String(argv[channelFlagIdx + 1] || '').trim().toLowerCase() : 'stable';
const isPromotePreview = argv.includes('--promote-preview');

if (isPromotePreview) {
  if (!fs.existsSync(PREVIEW_MANIFEST_PATH)) {
    console.error('缺少 dist/pack-manifest-preview.json，无法晋升为 stable');
    process.exit(1);
  }
  const previewData = JSON.parse(fs.readFileSync(PREVIEW_MANIFEST_PATH, 'utf8'));
  if (!Array.isArray(previewData.files) || !previewData.bundleId) {
    console.error('dist/pack-manifest-preview.json 格式无效');
    process.exit(1);
  }
  const promoted = { ...previewData, channel: 'stable' };
  const tmpPath = `${CORE_MANIFEST_PATH}.tmp-${process.pid}`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(promoted, null, 2)}\n`, 'utf8');
  fs.renameSync(tmpPath, CORE_MANIFEST_PATH);
  console.log(`已将 preview 清单晋升为 stable: bundleId=${promoted.bundleId}`);
  process.exit(0);
}

if (!fs.existsSync(DIST_DIR)) {
  console.error('缺少构建产物目录 dist/，请先执行 vite build');
  process.exit(1);
}

const NON_CORE_ROOT_FILES = new Set(['icon-512.png', 'icon-192.png', 'apple-touch-icon.png', 'warm.html']);
const CORE_EXACT_DATA = new Set([
  'dem-tiles/boot-pack.bin',
  'endpoints.json',
  'data/kandao-chapter-index.json',
  'data/packs/modern-borders-low.json',
  'data/beats/gen.json',
  'data/beats/exo.json',
  'data/sound-script/gen.json',
  'data/sound-script/exo.json',
  'fonts/Noto Sans Regular/0-255.pbf',
  'fonts/Noto Sans Regular/8192-8447.pbf',
  'sprites/patriarch.webp',
  'sprites/matriarch.webp',
  'sprites/matriarch_walk1.webp',
  'sprites/matriarch_walk2.webp',
  'sprites/jacob_bow.webp',
  'sprites/esau.webp',
  'sprites/clansman.webp',
  'sprites/townswoman.webp',
  'sprites/camel.webp',
  'sprites/cattle.webp',
  'sprites/donkey.webp',
  'sprites/sheep.webp',
  'sprites/shepherd_dog.webp',
  'sprites/sacred_oak.webp',
]);

function isCoreAsset(rel) {
  if (!rel.includes('/')) return !NON_CORE_ROOT_FILES.has(rel);
  if (rel.startsWith('assets/')) return true;
  if (rel.startsWith('icons/') || rel.startsWith('sibling-apps/')) return true;
  if (CORE_EXACT_DATA.has(rel)) return true;
  if (rel.startsWith('sprites/archetypes/') || rel.startsWith('sprites/props/')) return true;
  return false;
}

function collectFiles(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === '.DS_Store') continue;
    if (dir === DIST_DIR && (ent.name === 'downloads' || ent.name === '_headers' || ent.name === '_redirects' || ent.name === 'site' || ent.name === 'route-shots' || ent.name === '_br')) continue; // _br：边缘服务用的预压文件，不进离线包 // route-shots：给 AskBible 读经页用的按章路线图（D-548），不进 App 离线包
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      const relDir = path.relative(DIST_DIR, full).split(path.sep).join('/');
      if (relDir === 'audio-bank/audition') continue;
      collectFiles(full, out);
    } else if (ent.isFile()) {
      if (full === CORE_MANIFEST_PATH || full === PREVIEW_MANIFEST_PATH || full === DLC_MANIFEST_PATH) continue;
      out.push(full);
    }
  }
  return out;
}

function buildManifest(entries, builtAt, extra = {}) {
  const files = [...entries].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const totalBytes = files.reduce((sum, item) => sum + item.size, 0);
  const fileCount = files.length;
  const bundleDigestInput = files.map((item) => `${item.path}:${item.sha256}`).join('\n');
  const bundleId = crypto.createHash('sha256').update(bundleDigestInput).digest('hex').slice(0, 12);
  return {
    schemaVersion: 1,
    shellProtocolVersion: 1,
    // iOS/Android 旧版 PackStore 解码兼容字段，不可移除
    hostProtocol: 1,
    entry: 'index.html',
    appId: 'me.askbible.seebible',
    channel: requestedChannel === 'preview' ? 'preview' : 'stable',
    bundleId,
    builtAt,
    // U-10 / D-376：第几次发布（给人看的 V 编号来源，下次发布读它 +1）；防回滚仍只比 bundleId / builtAt
    ...(Number(process.env.SEEBIBLE_RELEASE_NO) > 0 ? { releaseNo: Number(process.env.SEEBIBLE_RELEASE_NO) } : {}),
    totalBytes,
    fileCount,
    ...extra,
    files,
  };
}

const rawFiles = collectFiles(DIST_DIR);
const coreEntries = [];
const dlcEntries = [];

for (const full of rawFiles) {
  const rel = path.relative(DIST_DIR, full).split(path.sep).join('/');
  const buf = fs.readFileSync(full);
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  const item = { path: rel, size: buf.byteLength, sha256 };
  if (isCoreAsset(rel)) {
    coreEntries.push(item);
  } else {
    dlcEntries.push(item);
  }
}

const builtAt = new Date().toISOString();
const isPreviewChannel = requestedChannel === 'preview';
const coreManifest = buildManifest(coreEntries, builtAt);
const dlcManifest = buildManifest(dlcEntries, builtAt, { tier: 'dlc' });

if (isPreviewChannel) {
  fs.writeFileSync(PREVIEW_MANIFEST_PATH, `${JSON.stringify(coreManifest, null, 2)}\n`, 'utf8');
} else {
  fs.writeFileSync(CORE_MANIFEST_PATH, `${JSON.stringify(coreManifest, null, 2)}\n`, 'utf8');
}
fs.writeFileSync(DLC_MANIFEST_PATH, `${JSON.stringify(dlcManifest, null, 2)}\n`, 'utf8');

const coreMb = (coreManifest.totalBytes / (1024 * 1024)).toFixed(2);
const dlcMb = (dlcManifest.totalBytes / (1024 * 1024)).toFixed(2);
console.log(
  `${isPreviewChannel ? 'pack-manifest-preview' : 'pack-manifest'} (Core): ${coreManifest.fileCount} 个文件, ${coreMb} MB, bundleId=${coreManifest.bundleId}, channel=${coreManifest.channel}`,
);
console.log(
  `dlc-manifest  (DLC):  ${dlcManifest.fileCount} 个文件, ${dlcMb} MB, bundleId=${dlcManifest.bundleId}`,
);
