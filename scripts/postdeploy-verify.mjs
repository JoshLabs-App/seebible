#!/usr/bin/env node
/**
 * 发布后实测：对线上站点跑 Cloudflare 构建机上跑不了的检查。
 * 用法：npm run postdeploy:verify [-- --base https://kd.askbible.me] [--expect-release N] [--skip-deeplink] [--skip-speed] [--skip-apk]
 * 1. /healthz.txt 与 /pack-manifest.json 可读，releaseNo 合法（给了 --expect-release 则必须等于它）；
 * 2. 安卓包 R2 公开直链与旧路径 /downloads/seebible-android.apk（302 跳转至 R2）可达且 Content-Type 与大小合法；
 * 3. 网址落地门禁 check-deeplink-landing.py --base 线上（需要装有 Playwright 的 Python，找不到则警告跳过，--skip-deeplink 也可显式跳过）。
 * 4. 手机 / 电脑打开速度与版面溢出补测：check-ship --base 线上（需要真 Chrome；没有 Chrome 的环境加 --skip-speed 并在本机补测）。
 * 任一必过项失败 exit 1。
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { PY_CANDIDATES } from './py-bin.mjs';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const has = (k) => process.argv.includes(k);
const base = (arg('--base') || process.env.SEEBIBLE_SITE || 'https://kd.askbible.me').replace(/\/$/, '');
const expect = arg('--expect-release');
const fails = [], warns = [];

async function get(path, method = 'GET') {
  return fetch(base + path, { method, cache: 'no-store', signal: AbortSignal.timeout(20000) });
}

try {
  const h = await get('/healthz.txt');
  if (!h.ok) fails.push(`/healthz.txt HTTP ${h.status}`);
} catch (e) { fails.push(`/healthz.txt 读不到：${e.message}`); }

try {
  const res = await get('/pack-manifest.json');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const no = Number((await res.json()).releaseNo);
  if (!Number.isFinite(no) || no < 1001) fails.push(`pack-manifest.json 的 releaseNo 不合法：${no}`);
  else if (expect && no !== Number(expect)) fails.push(`线上 releaseNo=${no}，期望 ${expect}（部署可能还没生效或被别的发布覆盖）`);
  else console.log(`线上发布编号 V${no}`);
} catch (e) { fails.push(`/pack-manifest.json 读不到：${e.message}`); }

const APK_R2_URL = (process.env.SEEBIBLE_APK_URL || 'https://dl.askbible.me/seebible/android/seebible-android.apk').trim();

if (!has('--skip-apk')) {
  try {
    const r2Res = await fetch(APK_R2_URL, { method: 'HEAD', redirect: 'follow', cache: 'no-store', signal: AbortSignal.timeout(30000) });
    const ct = String(r2Res.headers.get('content-type') || '');
    const cl = Number(r2Res.headers.get('content-length') || 0);
    if (!r2Res.ok) fails.push(`R2 安卓包直链 HTTP ${r2Res.status}（${APK_R2_URL}）`);
    else if (!ct.includes('application/vnd.android.package-archive')) fails.push(`R2 安卓包 Content-Type 异常：${ct}`);
    else if (cl < 1024 * 1024) fails.push(`R2 安卓包体积异常：${cl} 字节`);
    else console.log(`R2 安卓包直链可达（${(cl / 1048576).toFixed(2)} MB，${APK_R2_URL}）`);
  } catch (e) {
    fails.push(`R2 安卓包直链读不到：${e.message}`);
  }

  try {
    const legacy = await fetch(base + '/downloads/seebible-android.apk', { method: 'HEAD', redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(20000) });
    const loc = legacy.headers.get('location') || '';
    if (legacy.status === 302 && loc === APK_R2_URL) {
      console.log(`旧路径 /downloads/seebible-android.apk 正确 302 跳转至 R2`);
    } else if (legacy.ok) {
      console.log('旧路径 /downloads/seebible-android.apk 可达');
    } else {
      fails.push(`旧路径 /downloads/seebible-android.apk 异常（HTTP ${legacy.status}，Location=${loc || '无'}）`);
    }
  } catch (e) {
    fails.push(`旧路径 /downloads/seebible-android.apk 读不到：${e.message}`);
  }
}

if (!has('--skip-deeplink')) {
  const py = [process.env.PLAYWRIGHT_PYTHON, ...PY_CANDIDATES].find((p) => p && (p === 'python3' || existsSync(p)));
  const probe = spawnSync(py, ['-c', 'import playwright'], { stdio: 'ignore' });
  if (probe.status !== 0) warns.push('找不到装有 Playwright 的 Python，网址落地门禁没跑（设 PLAYWRIGHT_PYTHON 指向它）');
  else {
    const r = spawnSync(py, ['scripts/check-deeplink-landing.py', '--base', base], { stdio: 'inherit' });
    if (r.status !== 0) fails.push('网址落地门禁（check-deeplink-landing）未通过');
  }
}

// 手机 / 电脑打开速度补测（D-392：check:ship 不再放构建里，改发布后对线上测；需要真 Chrome，没有就警告跳过）
if (!has('--skip-speed')) {
  const r = spawnSync(process.execPath, ['scripts/check-ship.mjs', '--base', base], { stdio: 'inherit' });
  if (r.status !== 0) fails.push('速度与版面溢出补测（check-ship --base 线上）未通过：先修；修不动停下报 JOSHUA，不得改上限');
}

for (const w of warns) console.warn(`警告：${w}`);
if (fails.length) { console.error('发布后实测未通过：\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('发布后实测通过');
