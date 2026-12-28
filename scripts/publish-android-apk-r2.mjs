#!/usr/bin/env node
/**
 * 本机独立发布安卓正式 APK 至 Cloudflare R2 公开桶（joshlabs-releases）：
 * - 让「云端自动发网页/热更（cf:build）」与「本机发安卓新壳（apk:publish）」彻底解耦。
 * - 默认行为：构建网页包 -> 同步至安卓壳 -> Gradle assembleRelease -> 验正式签名 -> 原子上传 R2 -> 真实公网探活。
 *
 * 常用命令：
 *   npm run apk:publish                              # 完整构建并上传最新 APK
 *   npm run apk:publish -- --skip-build              # 复用当前 dist/ 打 APK 并上传
 *   npm run apk:publish -- --apk /path/to/app.apk    # 直接校验并上传现成正式签名 APK
 *   npm run apk:publish -- --dry-run                 # 仅构建/校验并打印上传计划，不写入 R2
 *
 * 环境变量（均可选，绝不写入仓库）：
 *   CLOUDFLARE_API_TOKEN   默认读取 ~/.config/cloudflare/token 或 ~/Desktop/APP/00/cloudflare/token
 *   CLOUDFLARE_ACCOUNT_ID  默认 652050e08d4a384c7cbe975ea02fb52c
 *   R2_RELEASES_BUCKET     默认 joshlabs-releases
 *   R2_RELEASES_PREFIX     默认 seebible/android
 *   R2_RELEASES_BASE_URL   默认 https://dl.askbible.me
 */

import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';

const argv = process.argv.slice(2);
const arg = (flag, fallback) => {
  const i = argv.indexOf(flag);
  return i >= 0 && i + 1 < argv.length ? argv[i + 1] : fallback;
};
const has = (flag) => argv.includes(flag);

const ACCOUNT_ID = (process.env.CLOUDFLARE_ACCOUNT_ID || '652050e08d4a384c7cbe975ea02fb52c').trim();
const BUCKET = (arg('--bucket', process.env.R2_RELEASES_BUCKET || 'joshlabs-releases')).trim();
const PREFIX = (arg('--prefix', process.env.R2_RELEASES_PREFIX || 'seebible/android')).replace(/^\/+|\/+$/g, '');
const PUBLIC_BASE = (arg('--public-base', process.env.R2_RELEASES_BASE_URL || 'https://dl.askbible.me')).replace(/\/+$/, '');
const LATEST_OBJECT_NAME = 'seebible-android.apk';
const DOWNLOAD_FILENAME = 'SeeBible-Android.apk';
const DEFAULT_APK = 'apps/seebible-android/app/build/outputs/apk/release/app-release.apk';

const APK_ARG = arg('--apk', '');
const SKIP_BUILD = has('--skip-build');
const DRY_RUN = has('--dry-run');
const NO_VERIFY = has('--no-verify');

const run = (cmd, cwd) => execSync(cmd, { stdio: 'inherit', cwd });

function resolveToken() {
  if (process.env.CLOUDFLARE_API_TOKEN?.trim()) return process.env.CLOUDFLARE_API_TOKEN.trim();
  const candidates = [
    path.join(os.homedir(), '.config', 'cloudflare', 'token'),
    path.join(os.homedir(), 'Desktop', 'APP', '00', 'cloudflare', 'token'),
  ];
  for (const p of candidates) {
    if (existsSync(p)) {
      const val = readFileSync(p, 'utf8').trim();
      if (val) return val;
    }
  }
  return '';
}

function findAndroidTool(toolName) {
  const sdkRoot = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || path.join(os.homedir(), 'Library/Android/sdk');
  const buildToolsDir = path.join(sdkRoot, 'build-tools');
  if (!existsSync(buildToolsDir)) return null;
  const versions = readdirSync(buildToolsDir).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  for (let i = versions.length - 1; i >= 0; i--) {
    const candidate = path.join(buildToolsDir, versions[i], toolName);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function parseGradleVersion() {
  const gradlePath = 'apps/seebible-android/app/build.gradle.kts';
  if (!existsSync(gradlePath)) return { appId: 'me.askbible.seebible', versionName: '0.0.0', versionCode: 0 };
  const text = readFileSync(gradlePath, 'utf8');
  const appId = text.match(/applicationId\s*=\s*"([^"]+)"/)?.[1] || 'me.askbible.seebible';
  const versionName = text.match(/versionName\s*=\s*"([^"]+)"/)?.[1] || '0.0.0';
  const versionCode = Number(text.match(/versionCode\s*=\s*(\d+)/)?.[1] || 0);
  return { appId, versionName, versionCode };
}

function inspectApkMetadata(apkPath) {
  const fallback = parseGradleVersion();
  let { appId, versionName, versionCode } = fallback;
  const aapt2 = findAndroidTool('aapt2');
  if (aapt2) {
    try {
      const out = execSync(`"${aapt2}" dump badging "${apkPath}"`, { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 });
      const pkgLine = out.split('\n').find((l) => l.startsWith('package:')) || '';
      const nameM = pkgLine.match(/name='([^']+)'/);
      const codeM = pkgLine.match(/versionCode='(\d+)'/);
      const verM = pkgLine.match(/versionName='([^']+)'/);
      if (nameM) appId = nameM[1];
      if (codeM) versionCode = Number(codeM[1]);
      if (verM) versionName = verM[1];
    } catch {
      // Fallback to gradle metadata if aapt2 fails
    }
  }

  let packReleaseNo = null;
  let packBundleId = null;
  try {
    const rawManifest = execSync(`unzip -p "${apkPath}" assets/app-pack/pack-manifest.json`, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 4 * 1024 * 1024,
    });
    const m = JSON.parse(rawManifest);
    if (Number.isFinite(Number(m.releaseNo))) packReleaseNo = Number(m.releaseNo);
    if (typeof m.bundleId === 'string') packBundleId = m.bundleId;
  } catch {
    // Optional embedded pack-manifest
  }

  return { appId, versionName, versionCode, packReleaseNo, packBundleId };
}

function httpsRequest(urlStr, { method = 'GET', headers = {}, body = null, connectTimeoutMs = 30_000, timeoutMs = 300_000 } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    let settled = false;
    let connectTimer = null;
    const done = (err, val) => {
      if (settled) return;
      settled = true;
      if (connectTimer) clearTimeout(connectTimer);
      if (err) reject(err);
      else resolve(val);
    };

    const req = https.request(
      {
        protocol: u.protocol,
        hostname: u.hostname,
        port: u.port || 443,
        path: u.pathname + u.search,
        method,
        headers,
        timeout: timeoutMs,
        autoSelectFamily: true,
        autoSelectFamilyAttemptTimeout: 5000,
      },
      (res) => {
        if (connectTimer) {
          clearTimeout(connectTimer);
          connectTimer = null;
        }
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          done(null, {
            status: res.statusCode || 0,
            headers: res.headers,
            body: Buffer.concat(chunks),
          });
        });
        res.on('error', (err) => done(err));
      },
    );
    connectTimer = setTimeout(() => {
      req.destroy(new Error(`建连超时 (${connectTimeoutMs}ms): ${method} ${urlStr}`));
    }, connectTimeoutMs);
    req.on('socket', (sock) => {
      sock.once('secureConnect', () => {
        if (connectTimer) {
          clearTimeout(connectTimer);
          connectTimer = null;
        }
      });
    });
    req.on('timeout', () => req.destroy(new Error(`传输超时 (${timeoutMs}ms): ${method} ${urlStr}`)));
    req.on('error', (err) => done(err));
    if (body) req.end(body);
    else req.end();
  });
}

async function withRetry(label, fn, retries = 4) {
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        const waitMs = 2000 * attempt;
        console.warn(`[r2-apk] ${label} 第 ${attempt} 次失败（${err.message}），${waitMs}ms 后重试...`);
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
  }
  throw lastErr;
}

async function putR2Object(token, objectKey, buffer, headers) {
  const encodedKey = objectKey.split('/').map(encodeURIComponent).join('/');
  const apiUrl = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/r2/buckets/${BUCKET}/objects/${encodedKey}`;
  return withRetry(`PUT ${objectKey}`, async () => {
    const res = await httpsRequest(apiUrl, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Length': String(buffer.length),
        ...headers,
      },
      body: buffer,
      timeoutMs: 300_000,
    });
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`HTTP ${res.status}: ${res.body.toString('utf8').slice(0, 300)}`);
    }
    return res;
  });
}

async function verifyPublicDownload(apkUrl, expectedSize, expectedSha256, latestJsonUrl) {
  const head = await withRetry(`HEAD ${apkUrl}`, async () => {
    const res = await httpsRequest(apkUrl, { method: 'HEAD', headers: { 'Cache-Control': 'no-cache' }, timeoutMs: 60_000 });
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
    return res;
  });

  const ct = String(head.headers['content-type'] || '');
  const cl = Number(head.headers['content-length'] || 0);
  if (!ct.includes('application/vnd.android.package-archive')) {
    throw new Error(`公网 APK Content-Type 异常：${ct}`);
  }
  if (cl !== expectedSize) {
    throw new Error(`公网 APK 大小不符：期望 ${expectedSize}，实测 ${cl}`);
  }

  // 读取前 4 字节确认 ZIP 魔数 PK\x03\x04（不重复拉整包以节省等待，完整 sha256 由 latest.json 记录）
  const rangeRes = await withRetry(`RANGE ${apkUrl}`, async () => {
    const res = await httpsRequest(apkUrl, {
      method: 'GET',
      headers: { Range: 'bytes=0-3', 'Cache-Control': 'no-cache' },
      timeoutMs: 60_000,
    });
    if (res.status !== 206 && res.status !== 200) throw new Error(`HTTP ${res.status}`);
    return res;
  });
  if (rangeRes.body.subarray(0, 2).toString() !== 'PK') {
    throw new Error('公网 APK 字节头不是有效 ZIP/APK');
  }

  const metaRes = await withRetry(`GET ${latestJsonUrl}`, async () => {
    const res = await httpsRequest(latestJsonUrl, { method: 'GET', headers: { 'Cache-Control': 'no-cache' }, timeoutMs: 60_000 });
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
    return res;
  });
  const meta = JSON.parse(metaRes.body.toString('utf8'));
  if (meta.sha256 !== expectedSha256 || Number(meta.size) !== expectedSize) {
    throw new Error('公网 latest.json 与刚上传的 APK 摘要不符');
  }
  console.log(`[r2-apk] 公网实测通过：HTTP 200, ${ct}, ${(cl / 1048576).toFixed(2)} MB, sha256=${expectedSha256.slice(0, 12)}...`);
}

let apkPath = APK_ARG;
if (!apkPath) {
  if (!SKIP_BUILD) {
    run('npm run build');
  }
  run('node scripts/sync-android-pack.mjs');
  run('./gradlew assembleRelease -q', 'apps/seebible-android');
  apkPath = DEFAULT_APK;
}

if (!existsSync(apkPath)) {
  console.error(`[r2-apk] 找不到 APK 文件：${apkPath}`);
  process.exit(1);
}

const apkBuf = readFileSync(apkPath);
if (apkBuf.subarray(0, 2).toString() !== 'PK') {
  console.error(`[r2-apk] 文件头不是有效 APK（缺少 PK 魔数）：${apkPath}`);
  process.exit(1);
}
if (apkBuf.length < 1024 * 1024) {
  console.error(`[r2-apk] APK 仅 ${apkBuf.length} 字节，疑似不完整，拒绝上传`);
  process.exit(1);
}

const apksigner = findAndroidTool('apksigner');
if (apksigner) {
  const certInfo = execSync(`"${apksigner}" verify --print-certs "${apkPath}"`, { encoding: 'utf8' });
  if (!/Signer #1 certificate DN:/i.test(certInfo) || /CN=Android Debug/i.test(certInfo)) {
    console.error(`[r2-apk] 安全阻断：APK 签名校验失败或仍为 Debug 签名：\n${certInfo}`);
    process.exit(1);
  }
} else {
  console.warn('[r2-apk] 警告：未找到 apksigner，跳过本地签名证书检查');
}

const meta = inspectApkMetadata(apkPath);
const sha256 = crypto.createHash('sha256').update(apkBuf).digest('hex');
const size = statSync(apkPath).size;
const versionedFilename = `seebible-v${meta.versionName}-b${meta.versionCode}.apk`;
const versionedKey = `${PREFIX}/${versionedFilename}`;
const latestKey = `${PREFIX}/${LATEST_OBJECT_NAME}`;
const latestJsonKey = `${PREFIX}/latest.json`;

const latestUrl = `${PUBLIC_BASE}/${latestKey}`;
const versionedUrl = `${PUBLIC_BASE}/${versionedKey}`;
const latestJsonUrl = `${PUBLIC_BASE}/${latestJsonKey}`;

const manifestObj = {
  app: 'seebible',
  appId: meta.appId,
  versionName: meta.versionName,
  versionCode: meta.versionCode,
  packReleaseNo: meta.packReleaseNo,
  packBundleId: meta.packBundleId,
  fileName: DOWNLOAD_FILENAME,
  size,
  sha256,
  url: latestUrl,
  versionedUrl,
  updatedAt: new Date().toISOString(),
};
const manifestBuf = Buffer.from(JSON.stringify(manifestObj, null, 2) + '\n', 'utf8');

console.log(`[r2-apk] 准备发布：${meta.appId} v${meta.versionName} (build ${meta.versionCode}), ${(size / 1048576).toFixed(2)} MB (${size} bytes)`);
console.log(`[r2-apk] SHA-256: ${sha256}`);
console.log(`[r2-apk] R2 桶: ${BUCKET}`);
console.log(`[r2-apk] 版本归档: ${versionedUrl}`);
console.log(`[r2-apk] 固定直链: ${latestUrl}`);
console.log(`[r2-apk] 元数据清单: ${latestJsonUrl}`);

if (DRY_RUN) {
  console.log('[r2-apk] --dry-run 模式结束，未写入 R2。');
  process.exit(0);
}

const token = resolveToken();
if (!token) {
  console.error('[r2-apk] 缺少 Cloudflare API Token：请设置 CLOUDFLARE_API_TOKEN 或配置 ~/.config/cloudflare/token');
  process.exit(1);
}

// 1. 先上传不可变版本归档
await putR2Object(token, versionedKey, apkBuf, {
  'Content-Type': 'application/vnd.android.package-archive',
  'Content-Disposition': `attachment; filename="SeeBible-Android-v${meta.versionName}-b${meta.versionCode}.apk"`,
  'Cache-Control': 'public, max-age=31536000, immutable',
});
console.log(`[r2-apk] 已上传版本归档：${versionedKey}`);

// 2. 再覆盖固定最新下载入口（5 分钟短缓存 + must-revalidate，更新后无需手清缓存）
await putR2Object(token, latestKey, apkBuf, {
  'Content-Type': 'application/vnd.android.package-archive',
  'Content-Disposition': `attachment; filename="${DOWNLOAD_FILENAME}"`,
  'Cache-Control': 'public, max-age=300, must-revalidate',
});
console.log(`[r2-apk] 已更新最新直链：${latestKey}`);

// 3. 最后原子更新 latest.json
await putR2Object(token, latestJsonKey, manifestBuf, {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, no-cache, must-revalidate',
});
console.log(`[r2-apk] 已更新版本清单：${latestJsonKey}`);

if (!NO_VERIFY) {
  await verifyPublicDownload(latestUrl, size, sha256, latestJsonUrl);
}
