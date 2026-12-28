#!/usr/bin/env node
/**
 * 宇宙天文馆照片上传到 Cloudflare R2 公开桶（joshlabs-releases）。事项 243 · T4。
 * 做法照 scripts/publish-android-apk-r2.mjs：令牌读 CLOUDFLARE_API_TOKEN 或 ~/.config/cloudflare/token，不进 git、不打印。
 *
 * 目录约定：<dir>/<官方编号>/{thumb.<h8>.webp, screen.<h8>.webp, tiles-<s8>/...}（scripts/process-cosmos-images.py 的输出）。
 * 传到：<prefix>/<官方编号>/…，默认 prefix = seebible/cosmos/img。文件名带内容哈希，改图就换名字、不覆盖。
 *
 * 常用命令：
 *   node scripts/publish-cosmos-r2.mjs --dir <out 目录>                  # 上传整个目录
 *   node scripts/publish-cosmos-r2.mjs --dir <out 目录> --only weic2216b,weic2205a
 *   node scripts/publish-cosmos-r2.mjs --dir <out 目录> --dry-run         # 只列计划，不写 R2
 *   node scripts/publish-cosmos-r2.mjs --dir <out 目录> --verify-only     # 只逐个 HEAD 探活
 *
 * 规则：已存在且大小一致的跳过；上传后逐个 HEAD 公网地址（要 200 且大小一致）；
 *       上传前查桶总用量，超过 --max-gb（默认 6）就停下（退出码 2）。
 * 环境变量（均可选）：CLOUDFLARE_ACCOUNT_ID、R2_RELEASES_BUCKET、R2_RELEASES_BASE_URL。
 */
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
const PREFIX = arg('--prefix', 'seebible/cosmos/img').replace(/^\/+|\/+$/g, '');
const PUBLIC_BASE = (arg('--public-base', process.env.R2_RELEASES_BASE_URL || 'https://dl.askbible.me')).replace(/\/+$/, '');
const DIR = arg('--dir', '');
const ONLY = (arg('--only', '') || '').split(',').map((s) => s.trim()).filter(Boolean);
const MAX_GB = Number(arg('--max-gb', '6'));
const CONCURRENCY = Number(arg('--concurrency', '6'));
const DRY_RUN = has('--dry-run');
const VERIFY_ONLY = has('--verify-only');
const NO_VERIFY = has('--no-verify');
const CACHE_CONTROL = 'public, max-age=31536000, immutable';
const CONTENT_TYPES = { '.webp': 'image/webp', '.json': 'application/json; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png' };
// 不上传的本地记录文件
const SKIP_NAMES = new Set(['files.json', '.DS_Store']);

function resolveToken() {
  if (process.env.CLOUDFLARE_API_TOKEN?.trim()) return process.env.CLOUDFLARE_API_TOKEN.trim();
  for (const p of [
    path.join(os.homedir(), '.config', 'cloudflare', 'token'),
    path.join(os.homedir(), 'Desktop', 'APP', '00', 'cloudflare', 'token'),
  ]) {
    if (existsSync(p)) {
      const val = readFileSync(p, 'utf8').trim();
      if (val) return val;
    }
  }
  return '';
}

function httpsRequest(urlStr, { method = 'GET', headers = {}, body = null, timeoutMs = 120_000 } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const req = https.request(
      { protocol: u.protocol, hostname: u.hostname, port: u.port || 443, path: u.pathname + u.search, method, headers, timeout: timeoutMs, autoSelectFamily: true },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve({ status: res.statusCode || 0, headers: res.headers, body: Buffer.concat(chunks) }));
        res.on('error', reject);
      },
    );
    req.on('timeout', () => req.destroy(new Error(`传输超时 ${method} ${u.pathname}`)));
    req.on('error', reject);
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
      if (attempt < retries) await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
  throw new Error(`${label}: ${lastErr.message}`);
}

function walk(dir, base = dir, out = []) {
  for (const name of readdirSync(dir).sort()) {
    if (SKIP_NAMES.has(name) || name.includes('.tmp.')) continue;
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, base, out);
    else out.push({ full, rel: path.relative(base, full).split(path.sep).join('/'), size: statSync(full).size });
  }
  return out;
}

const encKey = (key) => key.split('/').map(encodeURIComponent).join('/');
const publicUrl = (key) => `${PUBLIC_BASE}/${key.split('/').map(encodeURIComponent).join('/')}`;

async function putObject(token, key, buf, contentType) {
  const url = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/r2/buckets/${BUCKET}/objects/${encKey(key)}`;
  return withRetry(`PUT ${key}`, async () => {
    const res = await httpsRequest(url, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Length': String(buf.length), 'Content-Type': contentType, 'Cache-Control': CACHE_CONTROL },
      body: buf,
      timeoutMs: 300_000,
    });
    if (res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res.status} ${res.body.toString('utf8').slice(0, 200)}`);
  });
}

async function headPublic(key) {
  const res = await httpsRequest(publicUrl(key), { method: 'HEAD', headers: { 'Cache-Control': 'no-cache' }, timeoutMs: 60_000 });
  return { status: res.status, size: Number(res.headers['content-length'] || -1), headers: res.headers };
}

// 桶总用量：先试 REST 用量接口，不行就用 GraphQL 分析接口；都不行返回 null（会提示，但不阻断 --dry-run）
async function bucketUsageBytes(token) {
  const auth = { Authorization: `Bearer ${token}` };
  try {
    const r = await httpsRequest(`https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/r2/buckets/${BUCKET}/usage`, { headers: auth, timeoutMs: 30_000 });
    if (r.status === 200) {
      const j = JSON.parse(r.body.toString('utf8'));
      const v = j?.result?.payloadSize ?? j?.result?.payload_size;
      if (Number.isFinite(Number(v))) return Number(v) + Number(j?.result?.metadataSize ?? 0);
    }
  } catch { /* 下一个办法 */ }
  try {
    const since = new Date(Date.now() - 3 * 86400_000).toISOString();
    const query = `query { viewer { accounts(filter:{accountTag:"${ACCOUNT_ID}"}) { r2StorageAdaptiveGroups(limit:1, filter:{bucketName:"${BUCKET}", datetime_geq:"${since}"}, orderBy:[datetime_DESC]) { max { payloadSize metadataSize objectCount } } } } }`;
    const body = Buffer.from(JSON.stringify({ query }));
    const r = await httpsRequest('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json', 'Content-Length': String(body.length) }, body, timeoutMs: 30_000 });
    const j = JSON.parse(r.body.toString('utf8'));
    const m = j?.data?.viewer?.accounts?.[0]?.r2StorageAdaptiveGroups?.[0]?.max;
    if (m) return Number(m.payloadSize) + Number(m.metadataSize || 0);
  } catch { /* 无 */ }
  return null;
}

async function pool(items, n, fn) {
  let i = 0;
  const workers = Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
}

if (!DIR || !existsSync(DIR)) {
  console.error('[cosmos-r2] 需要 --dir <输出目录>（里面是 <官方编号>/ 子目录）');
  process.exit(1);
}
const ids = readdirSync(DIR).filter((n) => statSync(path.join(DIR, n)).isDirectory()).filter((n) => !ONLY.length || ONLY.includes(n)).sort();
if (!ids.length) {
  console.error('[cosmos-r2] 没找到要上传的编号目录');
  process.exit(1);
}
const plan = [];
for (const id of ids) for (const f of walk(path.join(DIR, id))) plan.push({ id, ...f, key: `${PREFIX}/${id}/${f.rel}` });
const totalBytes = plan.reduce((s, f) => s + f.size, 0);
console.log(`[cosmos-r2] ${ids.length} 个编号，${plan.length} 个文件，${(totalBytes / 1048576).toFixed(2)} MB；桶 ${BUCKET}；前缀 ${PREFIX}`);

if (DRY_RUN) {
  for (const id of ids) {
    const fs = plan.filter((f) => f.id === id);
    console.log(`  ${id}: ${fs.length} 个文件，${(fs.reduce((s, f) => s + f.size, 0) / 1024).toFixed(0)} KB，例 ${publicUrl(fs[0].key)}`);
  }
  console.log('[cosmos-r2] --dry-run 结束，未写入 R2。');
  process.exit(0);
}

const token = resolveToken();
if (!token && !VERIFY_ONLY) {
  console.error('[cosmos-r2] 缺少 Cloudflare API Token：请设置 CLOUDFLARE_API_TOKEN 或配置 ~/.config/cloudflare/token');
  process.exit(1);
}

if (!VERIFY_ONLY) {
  const used = await bucketUsageBytes(token);
  if (used == null) {
    console.warn('[cosmos-r2] 警告：读不到桶总用量，继续（本次只增加 ' + (totalBytes / 1048576).toFixed(1) + ' MB）');
  } else {
    console.log(`[cosmos-r2] 桶当前总用量 ${(used / 1073741824).toFixed(3)} GB（上限 ${MAX_GB} GB）`);
    if ((used + totalBytes) / 1073741824 > MAX_GB) {
      console.error(`[cosmos-r2] 上传后将超过 ${MAX_GB} GB，停下上报。`);
      process.exit(2);
    }
  }
  let uploaded = 0, skipped = 0, failed = 0;
  await pool(plan, CONCURRENCY, async (f) => {
    try {
      const h = await withRetry(`HEAD ${f.key}`, () => headPublic(f.key), 2).catch(() => ({ status: 0 }));
      if (h.status === 200 && h.size === f.size) { skipped++; return; }
      const ext = path.extname(f.full).toLowerCase();
      await putObject(token, f.key, readFileSync(f.full), CONTENT_TYPES[ext] || 'application/octet-stream');
      uploaded++;
    } catch (e) {
      failed++;
      console.error(`[cosmos-r2] 上传失败 ${f.key}：${e.message}`);
    }
  });
  console.log(`[cosmos-r2] 上传 ${uploaded}，跳过已存在 ${skipped}，失败 ${failed}`);
  if (failed) process.exit(1);
}

if (!NO_VERIFY) {
  let ok = 0;
  const bad = [];
  await pool(plan, CONCURRENCY * 2, async (f) => {
    try {
      const h = await withRetry(`HEAD ${f.key}`, async () => {
        const r = await headPublic(f.key);
        if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
        return r;
      }, 3);
      if (h.size !== f.size) bad.push(`${f.key} 大小不符（本地 ${f.size}，线上 ${h.size}）`);
      else if (!/immutable/.test(String(h.headers['cache-control'] || ''))) bad.push(`${f.key} 缺 immutable 缓存头：${h.headers['cache-control'] || '(无)'}`);
      else ok++;
    } catch (e) {
      bad.push(`${f.key} ${e.message}`);
    }
  });
  console.log(`[cosmos-r2] 公网 HEAD 探活：通过 ${ok} / ${plan.length}`);
  if (bad.length) {
    for (const b of bad.slice(0, 20)) console.error('  ✗ ' + b);
    process.exit(1);
  }
}
