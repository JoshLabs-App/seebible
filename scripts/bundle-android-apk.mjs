#!/usr/bin/env node
// 仅用于本机把最新正式签名 APK 拷贝到 dist/downloads/（备用工具；D-423 起正式安卓包已迁至 Cloudflare R2 公开桶，请使用 npm run apk:publish）。
// 前提：已跑过 npm run build（dist 已就绪）。打包失败直接退出，不让发布带着坏的下载链接上线。
import { execSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const run = (cmd, cwd) => execSync(cmd, { stdio: 'inherit', cwd });

function findApksigner() {
  const sdkRoot = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || path.join(os.homedir(), 'Library/Android/sdk');
  const buildToolsDir = path.join(sdkRoot, 'build-tools');
  if (!existsSync(buildToolsDir)) return null;
  const versions = readdirSync(buildToolsDir).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  for (let i = versions.length - 1; i >= 0; i--) {
    const candidate = path.join(buildToolsDir, versions[i], 'apksigner');
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

run('node scripts/sync-android-pack.mjs');
run('./gradlew assembleRelease -q', 'apps/seebible-android');
const apk = 'apps/seebible-android/app/build/outputs/apk/release/app-release.apk';
if (readFileSync(apk).subarray(0, 2).toString() !== 'PK') throw new Error('安卓包不是有效 APK');
const apksigner = findApksigner();
if (apksigner) {
  const certInfo = execSync(`"${apksigner}" verify --print-certs "${apk}"`, { encoding: 'utf8' });
  if (!/Signer #1 certificate DN:/i.test(certInfo) || /CN=Android Debug/i.test(certInfo)) {
    throw new Error(`安全阻断：正式 APK 签名校验失败或仍使用 Debug 签名:\n${certInfo}`);
  }
}
mkdirSync('dist/downloads', { recursive: true });
copyFileSync(apk, 'dist/downloads/seebible-android.apk');
console.log(`[apk] 已放入 dist/downloads/seebible-android.apk（${(statSync(apk).size / 1048576).toFixed(1)}MB）`);
