#!/usr/bin/env node
/**
 * 依据 dist/pack-manifest.json 的 Core Pack 清单精确同步到 Android 内置离线包目录：
 * apps/seebible-android/app/src/main/assets/app-pack/
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const MANIFEST_PATH = path.join(DIST_DIR, 'pack-manifest.json');
const TARGET_DIR = path.join(ROOT, 'apps/seebible-android/app/src/main/assets/app-pack');

if (!fs.existsSync(MANIFEST_PATH)) {
  console.error('缺少 dist/pack-manifest.json，请先运行 npm run build');
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
if (!Array.isArray(manifest.files)) {
  console.error('dist/pack-manifest.json 格式无效：缺少 files 数组');
  process.exit(1);
}

fs.rmSync(TARGET_DIR, { recursive: true, force: true });
fs.mkdirSync(TARGET_DIR, { recursive: true });

fs.copyFileSync(MANIFEST_PATH, path.join(TARGET_DIR, 'pack-manifest.json'));
let fileCount = 1;
let totalBytes = fs.statSync(path.join(TARGET_DIR, 'pack-manifest.json')).size;

for (const item of manifest.files) {
  const srcPath = path.join(DIST_DIR, item.path);
  const dstPath = path.join(TARGET_DIR, item.path);
  if (!fs.existsSync(srcPath)) {
    console.error(`缺少 Core Pack 产物文件: ${srcPath}`);
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(dstPath), { recursive: true });
  fs.copyFileSync(srcPath, dstPath);
  fileCount += 1;
  totalBytes += fs.statSync(dstPath).size;
}

const totalMb = (totalBytes / (1024 * 1024)).toFixed(2);
console.log(
  `android:sync 完成 (${fileCount} 个文件, ${totalMb} MB) -> apps/seebible-android/app/src/main/assets/app-pack/`,
);
