/**
 * 离线缓存的内容指纹（体检 2026-12-23 H1）。
 *
 * public/sw.js 里按「缓存优先」返回的目录，除了文件名自带内容哈希的（HASHED_NAME_PREFIXES），
 * 其余文件名都不带版本，会被原地替换；以前靠手工改 CACHE_VERSION 才清缓存，忘了改老用户就一直看旧文件。
 * 这里按构建产物里的真实文件给每个目录算一个指纹写进 dist/sw.js，缓存名带指纹：
 * 目录里任何文件增、删、改，指纹就变，旧缓存在 Service Worker 的 activate 里清掉。目录名单只认 sw.js 里那一份。
 *
 * 构建时由 vite.config.ts 的 closeBundle 调 stampSwContentVersions；scripts/check-budget.mjs 用 verifySwContentVersions 把关。
 * 单独运行只打印、不改文件：node scripts/sw-content-versions.mjs [--dist dist]
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SW_CONTENT_PLACEHOLDER = '/*__SW_CONTENT_VERSIONS__*/';
const CACHE_FIRST_LISTS = ['CORE_ONLY_PREFIXES', 'IMMUTABLE_PREFIXES', 'AUDIO_PREFIXES'];

function readPrefixList(swSource, name) {
  const m = swSource.match(new RegExp(`const ${name} = (\\[[^\\]]*\\]);`));
  if (!m) throw new Error(`sw.js 里找不到 ${name}，内容指纹算不了`);
  const list = JSON.parse(m[1].replace(/'/g, '"'));
  if (!Array.isArray(list) || list.some((p) => typeof p !== 'string' || !p.startsWith('/'))) {
    throw new Error(`sw.js 的 ${name} 不是路径前缀数组`);
  }
  return list;
}

/** 从 sw.js 读出要算指纹的目录（缓存优先、文件名不带哈希）和不用算的目录（文件名自带哈希） */
export function readSwPrefixes(swSource) {
  const hashed = readPrefixList(swSource, 'HASHED_NAME_PREFIXES');
  const all = [...new Set(CACHE_FIRST_LISTS.flatMap((name) => readPrefixList(swSource, name)))];
  return { versioned: all.filter((p) => !hashed.includes(p)), hashed };
}

function walk(dir, out) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === '.DS_Store') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full, out);
    else if (ent.isFile()) out.push(full);
  }
  return out;
}

/** 某个前缀在产物里对应的全部文件（站内路径，已排序），不含文件名自带哈希的子目录 */
export function listPrefixFiles(distDir, prefix, hashed = []) {
  const rel = prefix.replace(/^\/+/, '');
  const base = prefix.endsWith('/') ? path.join(distDir, rel) : path.dirname(path.join(distDir, rel));
  if (!fs.existsSync(base)) return [];
  const files = prefix.endsWith('/')
    ? walk(base, [])
    : fs.readdirSync(base, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(base, e.name));
  return files
    .map((full) => ({ full, url: `/${path.relative(distDir, full).split(path.sep).join('/')}`.normalize('NFC') }))
    .filter((f) => f.url.startsWith(prefix) && !hashed.some((h) => f.url.startsWith(h)))
    .sort((a, b) => (a.url < b.url ? -1 : a.url > b.url ? 1 : 0));
}

/** 各目录的内容指纹：{ '/sprites/': '12 位十六进制', ... }，只跟文件路径和文件内容有关，跟机器、时间无关 */
export function computeContentVersions(distDir, swSource) {
  const { versioned, hashed } = readSwPrefixes(swSource);
  const versions = {};
  for (const prefix of versioned) {
    const h = crypto.createHash('sha256');
    for (const f of listPrefixFiles(distDir, prefix, hashed)) {
      h.update(`${f.url}\0${crypto.createHash('sha256').update(fs.readFileSync(f.full)).digest('hex')}\n`);
    }
    versions[prefix] = h.digest('hex').slice(0, 12);
  }
  return versions;
}

/** 读出已经写进 sw.js 的指纹表；占位符还在（没写过）返回 null */
export function readStampedVersions(swSource) {
  if (swSource.includes(SW_CONTENT_PLACEHOLDER)) return null;
  const block = swSource.match(/const CONTENT_VERSIONS = \{([\s\S]*?)\n\};/);
  if (!block) return null;
  const versions = {};
  for (const m of block[1].matchAll(/'([^']+)': '([0-9a-f]{12})',/g)) versions[m[1]] = m[2];
  return versions;
}

/** 把指纹表写进 dist/sw.js（替换占位符），返回指纹表 */
export function stampSwContentVersions(distDir) {
  const swPath = path.join(distDir, 'sw.js');
  const swSource = fs.readFileSync(swPath, 'utf8');
  if (!swSource.includes(SW_CONTENT_PLACEHOLDER)) {
    throw new Error(`dist/sw.js 里没有占位符 ${SW_CONTENT_PLACEHOLDER}，内容指纹写不进去`);
  }
  const versions = computeContentVersions(distDir, swSource);
  const lines = Object.entries(versions).map(([prefix, v]) => `'${prefix}': '${v}',`).join('\n  ');
  fs.writeFileSync(swPath, swSource.replace(SW_CONTENT_PLACEHOLDER, lines), 'utf8');
  return versions;
}

/** 发布前把关：dist/sw.js 里的指纹必须齐全，而且和按 dist 现有文件重算的一致。返回问题列表（空 = 通过） */
export function verifySwContentVersions(distDir) {
  const swSource = fs.readFileSync(path.join(distDir, 'sw.js'), 'utf8');
  const stamped = readStampedVersions(swSource);
  if (!stamped) return [`dist/sw.js 的 ${SW_CONTENT_PLACEHOLDER} 占位符未被构建替换，离线缓存不会随内容更新`];
  const fresh = computeContentVersions(distDir, swSource);
  const fails = [];
  for (const [prefix, v] of Object.entries(fresh)) {
    if (!stamped[prefix]) fails.push(`dist/sw.js 缺 ${prefix} 的内容指纹`);
    else if (stamped[prefix] !== v) fails.push(`dist/sw.js 里 ${prefix} 的内容指纹 ${stamped[prefix]} 与产物实际内容 ${v} 不符`);
  }
  return fails;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--dist');
  const distDir = path.resolve(i >= 0 ? process.argv[i + 1] : 'dist');
  const swSource = fs.readFileSync(path.join(distDir, 'sw.js'), 'utf8');
  const { hashed } = readSwPrefixes(swSource);
  const fresh = computeContentVersions(distDir, swSource);
  const stamped = readStampedVersions(swSource) ?? {};
  for (const [prefix, v] of Object.entries(fresh)) {
    const n = listPrefixFiles(distDir, prefix, hashed).length;
    console.log(`${prefix.padEnd(20)} ${v}  ${String(n).padStart(5)} 个文件  sw.js 里：${stamped[prefix] ?? '未写入'}`);
  }
}
