#!/usr/bin/env node
/**
 * 图片体积与格式静态门禁（D-327）：
 * 1. public/sprites/：严禁未压缩 .png/.jpg/.jpeg，单张 .webp <= 350 KB
 * 2. public/assetlib/lib/：far <= 8 KB，mid <= 40 KB，near <= 150 KB，ktx2 <= 200 KB，atlas-far <= 300 KB
 * 3. public/dem/ 与 public/cosmic/：单张 <= 2.5 MB
 * 仅对极少数存量基线大图做精确路径 + 字节封顶白名单，绝不给新增图留口子。
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.ktx2']);
const UNCOMPRESSED_EXTS = new Set(['.png', '.jpg', '.jpeg']);

const KB = 1024;
const MB = 1024 * 1024;
const LIMIT_SPRITE = 350 * KB;
const LIMIT_DEM_COSMIC = Math.round(2.5 * MB);
const ASSETLIB_LIMITS = [
  [/^far\..+\.webp$/, 8 * KB, 'assetlib far 档'],
  [/^mid\..+\.webp$/, 40 * KB, 'assetlib mid 档'],
  [/^near\..+\.webp$/, 150 * KB, 'assetlib near 档'],
  [/\.ktx2$/, 200 * KB, 'assetlib KTX2 档'],
  [/^atlas-far\..+\.webp$/, 300 * KB, 'assetlib 远景图集'],
];

/** 精确路径基线白名单（含字节封顶，防止存量继续膨胀） */
const BASELINE_WHITELIST = new Map([
  [
    'public/assetlib/lib/atlas-far.148d264c.webp',
    {
      maxBytes: 2653950,
      reason:
        '存量基线：952 项全书远景合批图集（D-499 接入飞鸟专图 fauna.bird、拆分独立 fauna.dove 并换白鸽专图后重建），重建扩编随资产库更新',
    },
  ],
  [
    'public/dem/genesis_atlas_4k.webp',
    { maxBytes: 3138456, reason: '存量基线：创世记全境 4K 高程地貌总图，需保持 4K 精度' },
  ],
]);

const SCAN_DIRS = [
  'public/sprites',
  'public/dem',
  'public/cosmic',
  'public/assetlib/lib',
];

function walkImages(relDir, out) {
  const absDir = path.join(ROOT, relDir);
  if (!fs.existsSync(absDir)) return;
  for (const ent of fs.readdirSync(absDir, { withFileTypes: true })) {
    const abs = path.join(absDir, ent.name);
    if (ent.isDirectory()) {
      walkImages(path.join(relDir, ent.name), out);
    } else if (ent.isFile()) {
      const ext = path.extname(ent.name).toLowerCase();
      if (IMAGE_EXTS.has(ext)) {
        out.push({
          rel: path.relative(ROOT, abs).split(path.sep).join('/'),
          name: ent.name,
          ext,
          bytes: fs.statSync(abs).size,
        });
      }
    }
  }
}

const files = [];
for (const dir of SCAN_DIRS) walkImages(dir, files);
files.sort((a, b) => a.rel.localeCompare(b.rel));

const errors = [];
let totalBytes = 0;
let whitelistedHits = 0;

for (const f of files) {
  totalBytes += f.bytes;
  const wl = BASELINE_WHITELIST.get(f.rel);
  if (wl) {
    whitelistedHits += 1;
    if (f.bytes > wl.maxBytes) {
      errors.push(
        `${f.rel} (${f.bytes} B > 白名单封顶 ${wl.maxBytes} B；原因：${wl.reason})`,
      );
    }
    continue;
  }

  if (f.rel.startsWith('public/sprites/')) {
    if (UNCOMPRESSED_EXTS.has(f.ext)) {
      errors.push(`${f.rel} (${f.bytes} B, 禁止未压缩格式 ${f.ext}，需转为 .webp <= ${LIMIT_SPRITE} B)`);
      continue;
    }
    if (f.bytes > LIMIT_SPRITE) {
      errors.push(`${f.rel} (${f.bytes} B > 上限 ${LIMIT_SPRITE} B / 350 KB)`);
    }
  } else if (f.rel.startsWith('public/assetlib/lib/')) {
    const matched = ASSETLIB_LIMITS.find(([re]) => re.test(f.name));
    if (!matched) {
      errors.push(`${f.rel} (${f.bytes} B, 非标准 assetlib 命名/格式，允许 far/mid/near/atlas-far .webp 或 .ktx2)`);
      continue;
    }
    const [, limit, label] = matched;
    if (f.bytes > limit) {
      errors.push(`${f.rel} (${f.bytes} B > ${label}上限 ${limit} B)`);
    }
  } else if (f.rel.startsWith('public/dem/') || f.rel.startsWith('public/cosmic/')) {
    if (f.bytes > LIMIT_DEM_COSMIC) {
      errors.push(`${f.rel} (${f.bytes} B > 上限 ${LIMIT_DEM_COSMIC} B / 2.5 MB)`);
    }
  }
}

const totalMB = (totalBytes / MB).toFixed(2);
if (errors.length > 0) {
  console.error(`[check-images] 失败：发现 ${errors.length} 项图片违规（共扫描 ${files.length} 张，${totalMB} MB）：`);
  for (const err of errors) console.error(`  - ${err}`);
  process.exit(1);
}

console.log(
  `[check-images] 通过：扫描 ${files.length} 张图片，总计 ${totalMB} MB（精确基线白名单 ${whitelistedHits}/${BASELINE_WHITELIST.size} 项）`,
);
