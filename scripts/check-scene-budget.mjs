#!/usr/bin/env node
/**
 * 全书章节场景性能预算静态门禁（D-326 第 8 条）：
 * 遍历 public/data/scenes/index.json 中全部书卷与章节，依据首镜 focus 与 anchor 档位，
 * 核对去重后首开下载（<= 3 MB）、估算显存（<= 150 MB，> 60 MB 模拟切 KTX2）与绘制批次（<= 50）。
 */
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MAX_DOWNLOAD_BYTES = 3 * 1024 * 1024;
const MAX_GPU_BYTES = 150 * 1024 * 1024;
const MAX_DRAW_CALLS = 50;
const KTX2_SWITCH_BYTES = 60 * 1024 * 1024;
const TIER_RANK = { far: 0, mid: 1, near: 2 };

function readJson(relPath) {
  return JSON.parse(readFileSync(join(ROOT, relPath), 'utf8'));
}

function resolveAssetId(catalog, id) {
  if (catalog.assets?.[id]) return id;
  const alias = catalog.aliases?.[id];
  return alias && catalog.assets?.[alias] ? alias : null;
}

function estimateChapterBudget(scene, catalog) {
  const focus = new Set(scene.shots?.[0]?.focus ?? []);
  const byAsset = new Map();

  for (const el of scene.elements ?? []) {
    const resolvedId = resolveAssetId(catalog, el.asset);
    if (!resolvedId) continue;
    const tier = el.anchor === 'far' ? 'far' : focus.has(el.id) ? 'near' : 'mid';
    const prev = byAsset.get(resolvedId);
    if (!prev || TIER_RANK[tier] > TIER_RANK[prev]) {
      byAsset.set(resolvedId, tier);
    }
  }

  let downloadBytes = 0;
  let gpuBytes = 0;

  for (const [assetId, tier] of byAsset) {
    const asset = catalog.assets[assetId];
    const file = asset.tiers?.[tier] ?? asset.tiers?.mid ?? asset.tiers?.far;
    if (!file) continue;
    downloadBytes += file.bytes;
    gpuBytes += Math.round(file.w * file.h * 4 * (4 / 3));
  }

  if (gpuBytes > KTX2_SWITCH_BYTES) {
    let ktx2Download = 0;
    let ktx2Gpu = 0;
    for (const [assetId, tier] of byAsset) {
      const asset = catalog.assets[assetId];
      const ktx2 = asset.ktx2?.[tier];
      const file = asset.tiers?.[tier] ?? asset.tiers?.mid ?? asset.tiers?.far;
      if (ktx2) {
        ktx2Download += ktx2.bytes;
        ktx2Gpu += Math.round(ktx2.bytes * 1.25);
      } else if (file) {
        ktx2Download += file.bytes;
        ktx2Gpu += Math.round(file.w * file.h * 4 * (4 / 3));
      }
    }
    downloadBytes = ktx2Download;
    gpuBytes = ktx2Gpu;
  }

  return {
    downloadBytes,
    gpuBytes,
    drawCalls: byAsset.size + 1,
  };
}

const scenesIndex = readJson('public/data/scenes/index.json');
const catalog = readJson('public/assetlib/catalog.json');
const books = scenesIndex.books ?? {};

let totalChapters = 0;
let maxDownload = { bytes: 0, label: '-' };
let maxGpu = { bytes: 0, label: '-' };
let maxDrawCalls = { count: 0, label: '-' };
const failures = [];

for (const [book, chapters] of Object.entries(books)) {
  for (const ch of chapters) {
    totalChapters += 1;
    const label = `${book}/${ch}`;
    const scene = readJson(`public/data/scenes/${book}/${ch}.json`);
    const metrics = estimateChapterBudget(scene, catalog);

    if (metrics.downloadBytes > maxDownload.bytes) {
      maxDownload = { bytes: metrics.downloadBytes, label };
    }
    if (metrics.gpuBytes > maxGpu.bytes) {
      maxGpu = { bytes: metrics.gpuBytes, label };
    }
    if (metrics.drawCalls > maxDrawCalls.count) {
      maxDrawCalls = { count: metrics.drawCalls, label };
    }

    const reasons = [];
    if (metrics.downloadBytes > MAX_DOWNLOAD_BYTES) {
      reasons.push(`下载 ${(metrics.downloadBytes / 1024).toFixed(1)} KB > 3072 KB`);
    }
    if (metrics.gpuBytes > MAX_GPU_BYTES) {
      reasons.push(`显存 ${(metrics.gpuBytes / (1024 * 1024)).toFixed(1)} MB > 150 MB`);
    }
    if (metrics.drawCalls > MAX_DRAW_CALLS) {
      reasons.push(`批次 ${metrics.drawCalls} > 50`);
    }
    if (reasons.length > 0) {
      failures.push(`${label}: ${reasons.join('，')}`);
    }
  }
}

if (failures.length > 0) {
  console.error(`[check-scene-budget] 发现 ${failures.length} 章超出预算：\n  ` + failures.join('\n  '));
  process.exit(1);
}

const maxDlKb = (maxDownload.bytes / 1024).toFixed(1);
const maxGpuMb = (maxGpu.bytes / (1024 * 1024)).toFixed(1);
console.log(
  `[check-scene-budget] 通过：${totalChapters} 章，最重章下载 ${maxDlKb} KB / 3072 KB（${maxDownload.label}），显存 ${maxGpuMb} MB / 150 MB（${maxGpu.label}），批次 ${maxDrawCalls.count} / 50（${maxDrawCalls.label}）`,
);
