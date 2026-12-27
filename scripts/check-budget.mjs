#!/usr/bin/env node
// 体积预算门禁：构建后量 dist/assets 的 gzip 体积，超预算 exit 1。
// 预算表在 scripts/budget.config.json；确需放宽时改那里并写明理由。
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifySwContentVersions } from './sw-content-versions.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const cfg = JSON.parse(readFileSync(join(root, 'scripts/budget.config.json'), 'utf8'));
const dist = join(root, 'dist');
const gz = (f) => gzipSync(readFileSync(join(dist, f))).length;
const kb = (n) => (n / 1024).toFixed(1) + 'KB';
const fails = [];

// 1) 首屏入口同步加载：entry JS/CSS + 其静态依赖；并单独校验打平后的全量静态预加载上限
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const assetFiles = readdirSync(join(dist, 'assets')).filter((f) => /\.(m?js|css)$/.test(f));
const jsFiles = assetFiles.filter((f) => /\.m?js$/.test(f));
const staticEdgeMap = new Map();
const staticFromRe = /\bfrom\s*["']\.\/([^"']+\.m?js)["']/g;
const staticSideRe = /(?:^|[;{}])\s*import\s*["']\.\/([^"']+\.m?js)["']/g;
for (const f of jsFiles) {
  const code = readFileSync(join(dist, 'assets', f), 'utf8');
  const deps = [];
  for (const re of [staticFromRe, staticSideRe]) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(code)) !== null) {
      if (!deps.includes(m[1])) deps.push(m[1]);
    }
  }
  staticEdgeMap.set(f, deps);
}

const entrySet = new Set();
for (const m of html.matchAll(/<script\b[^>]*src="\/(assets\/[^"]+\.m?js)"/g)) entrySet.add(m[1]);
for (const m of html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="\/(assets\/[^"]+\.css)"/g)) entrySet.add(m[1]);
const walkEntry = (assetRel) => {
  const short = assetRel.replace(/^assets\//, '');
  for (const dep of staticEdgeMap.get(short) ?? []) {
    const depRel = `assets/${dep}`;
    if (!entrySet.has(depRel)) {
      entrySet.add(depRel);
      walkEntry(depRel);
    }
  }
};
for (const f of [...entrySet]) if (f.endsWith('.js') || f.endsWith('.mjs')) walkEntry(f);

const firstTotal = [...entrySet].reduce((a, f) => a + gz(f), 0);
console.log(`入口同步 gzip ${kb(firstTotal)} / 预算 ${cfg.firstLoadKB}KB  (${entrySet.size} 个文件)`);
if (firstTotal > cfg.firstLoadKB * 1024) fails.push(`入口同步 ${kb(firstTotal)} > ${cfg.firstLoadKB}KB`);

// 短链专用的随页预载只在打开 /capernaum 这类地址时触发，单独计、单独设限（D-519），不混进首页预算
const shortPathBlock = html.match(/<script data-short-path-preload>[\s\S]*?<\/script>/)?.[0] ?? '';
if (!shortPathBlock) fails.push('dist/index.html 缺少短链随页预载脚本（scripts/short-path-preload.mjs）');
const shortPathFiles = [...new Set([...shortPathBlock.matchAll(/"\/(assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]))];
const shortPathTotal = shortPathFiles.reduce((a, f) => a + gz(f), 0);
console.log(`短链随页预载 gzip ${kb(shortPathTotal)} / 预算 ${cfg.shortPathPreloadKB}KB  (${shortPathFiles.length} 个文件)`);
if (shortPathTotal > cfg.shortPathPreloadKB * 1024) fails.push(`短链随页预载 ${kb(shortPathTotal)} > ${cfg.shortPathPreloadKB}KB`);
// 寻到 App 博物馆入口的随页预载（D-526）：只在 /museum?embed=1 触发，同样单独计、单独设限
const museumList = html.match(/data-museum-embed'\)\) \{\s*(\[[^\]]*\])\.forEach/)?.[1];
if (!museumList) fails.push('dist/index.html 缺少博物馆内嵌入口预载（vite.config.ts bootPreloadPlugin）');
const museumFiles = JSON.parse(museumList ?? '[]').map((h) => h.slice(1));
const museumTotal = museumFiles.reduce((a, f) => a + gz(f), 0);
console.log(`博物馆内嵌入口预载 gzip ${kb(museumTotal)} / 预算 ${cfg.museumEmbedPreloadKB}KB  (${museumFiles.length} 个文件)`);
if (museumTotal > cfg.museumEmbedPreloadKB * 1024) fails.push(`博物馆内嵌入口预载 ${kb(museumTotal)} > ${cfg.museumEmbedPreloadKB}KB`);
if (museumFiles.some((f) => /maplibre|three|SeamlessAtlasView|personAssets/.test(f))) fails.push('博物馆内嵌入口不得带上地图引擎或立绘目录');
const preloadAll = [...new Set([...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]))];
const preloadTotal = preloadAll.reduce((a, f) => a + gz(f), 0);
const preloadLimitKB = cfg.bootPreloadTotalKB ?? 460;
console.log(`并行预加载总图谱 gzip ${kb(preloadTotal)} / 预算 ${preloadLimitKB}KB  (${preloadAll.length} 个文件)`);
if (preloadTotal > preloadLimitKB * 1024) fails.push(`并行预加载总图谱 ${kb(preloadTotal)} > ${preloadLimitKB}KB`);

// 2) 单个 chunk：按文件名前缀匹配专属预算，其余用默认值
for (const f of assetFiles) {
  const size = gz('assets/' + f);
  const name = f.replace(/-[\w-]{8}\.(m?js|css)$/, '');
  const limit = cfg.chunks[name] ?? cfg.defaultChunkKB;
  if (size > limit * 1024) fails.push(`${f} ${kb(size)} > ${limit}KB`);
}

const findChain = (startFile, forbiddenPrefix) => {
  const queue = [[startFile, [startFile]]];
  const visited = new Set([startFile]);
  while (queue.length > 0) {
    const [cur, chain] = queue.shift();
    for (const dep of staticEdgeMap.get(cur) ?? []) {
      const nextChain = [...chain, dep];
      if (dep.startsWith(forbiddenPrefix)) return nextChain;
      if (!visited.has(dep)) {
        visited.add(dep);
        queue.push([dep, nextChain]);
      }
    }
  }
  return null;
};

for (const [entryPrefix, forbiddenList] of Object.entries(cfg.forbiddenStaticImports ?? {})) {
  const matches = jsFiles.filter((f) => f.replace(/-[\w-]{8}\.m?js$/, '') === entryPrefix);
  for (const entryFile of matches) {
    for (const forbidden of forbiddenList) {
      const hitChain = findChain(entryFile, forbidden);
      if (hitChain) {
        fails.push(`静态依赖红线违规：${hitChain.join(' -> ')}（禁止 ${entryPrefix} 静态依赖 ${forbidden}）`);
      }
    }
  }
}

// 4) 第三/四轮启动红线硬检验（D-341/D-342）：单包 DEM、1:1 内联封面、入口优先级、Worker 预拉、Early Hints Link
const bootPackPath = join(root, 'public/dem-tiles/boot-pack.bin');
if (!existsSync(bootPackPath)) {
  fails.push('缺少首屏单包 DEM 资产 public/dem-tiles/boot-pack.bin');
} else {
  const sz = statSync(bootPackPath).size;
  if (sz > 80 * 1024) fails.push(`public/dem-tiles/boot-pack.bin ${kb(sz)} > 80KB`);
}

const posterPath = join(root, 'public/boot-poster.webp');
if (!existsSync(posterPath)) {
  fails.push('缺少 1:1 创1 首帧静态封面 public/boot-poster.webp');
} else {
  const sz = statSync(posterPath).size;
  if (sz > 14 * 1024) fails.push(`public/boot-poster.webp ${kb(sz)} > 14KB`);
}

if (!html.includes('boot-poster-svg') && !html.includes('data:image/webp;base64,')) {
  fails.push('dist/index.html 必须内联首帧矢量封面 boot-poster-svg（0 请求高清首屏出图）');
}
const htmlGz = gzipSync(Buffer.from(html)).length;
if (htmlGz > 15 * 1024) {
  fails.push(`dist/index.html gzip 体积 ${kb(htmlGz)} > 15KB（单 TCP 拥塞窗口红线）`);
}
const entryScriptIdx = html.search(/<script\b[^>]*type=["']module["'][^>]*src=["']\/assets\/index-/i);
const maplibrePreloadIdx = html.search(/<link\b[^>]*href=["']\/assets\/vendor-maplibre-/i);
if (entryScriptIdx < 0 || maplibrePreloadIdx < 0 || maplibrePreloadIdx < entryScriptIdx) {
  fails.push('dist/index.html 入口 <script type="module"> 必须排在 vendor-maplibre 预加载之前（禁止 HTTP/2 优先级倒挂）');
}
if (!/<link\b[^>]*rel=["']preload["'][^>]*as=["']fetch["'][^>]*crossorigin[^>]*href=["']\/assets\/maplibre-gl-worker-/i.test(html)) {
  fails.push('dist/index.html 缺少指向 maplibre-gl-worker-*.mjs 的 rel="preload" as="fetch" crossorigin');
}

const linkHrefs = [...html.matchAll(/<link\b[^>]*\bhref=["']([^"']+)["']/gi)].map((m) => m[1]);
const seenHrefs = new Set();
for (const h of linkHrefs) {
  if (seenHrefs.has(h)) fails.push(`dist/index.html 存在重复 <link> href: ${h}`);
  seenHrefs.add(h);
}
if (/<link\b[^>]*rel=["']preconnect["'][^>]*\b(?:s3\.amazonaws\.com|server\.arcgisonline\.com|askbible\.me)/i.test(html)) {
  fails.push('dist/index.html 严禁残留过期外域 preconnect（s3/arcgis/askbible）');
}
for (const forbiddenPreload of [
  '/data/beats/gen.json',
  '/data/packs/modern-borders-low.json',
  '/fonts/Noto%20Sans%20Regular/0-255.pbf',
]) {
  if (html.includes(forbiddenPreload)) {
    fails.push(`dist/index.html 严禁预加载非首屏必需数据 ${forbiddenPreload}`);
  }
}

const distHeadersPath = join(dist, '_headers');
if (!existsSync(distHeadersPath)) {
  fails.push('缺少 dist/_headers');
} else {
  const hdrTxt = readFileSync(distHeadersPath, 'utf8');
  const rootSectionMatch = /^\/\s*\n((?:[ \t]+.+\n?)*)/m.exec(hdrTxt);
  const rootHints = rootSectionMatch?.[1] ?? '';
  if (
    !rootHints.includes('Link:') ||
    !rootHints.includes('vendor-maplibre') ||
    !rootHints.includes('maplibre-gl-worker') ||
    !rootHints.includes('/dem-tiles/boot-pack.bin')
  ) {
    fails.push('dist/_headers 的 / 规则必须包含指向 vendor-maplibre、maplibre-gl-worker 与 /dem-tiles/boot-pack.bin 的 Link 预加载头');
  }
}

const distSwPath = join(dist, 'sw.js');
if (!existsSync(distSwPath)) {
  fails.push('缺少 dist/sw.js');
} else {
  const swTxt = readFileSync(distSwPath, 'utf8');
  if (swTxt.includes('/*__SW_CORE_PRECACHE__*/')) {
    fails.push('dist/sw.js 的 /*__SW_CORE_PRECACHE__*/ 占位符未被构建脚本替换');
  }
  if (!swTxt.includes('vendor-maplibre-') || !swTxt.includes('maplibre-gl-worker-')) {
    fails.push('dist/sw.js 必须预缓存 vendor-maplibre 与 maplibre-gl-worker 核心资产');
  }
  // 离线缓存的版本必须由产物内容算出来，不许靠手工改版本号（体检 2026-12-23 H1）
  fails.push(...verifySwContentVersions(dist));
}

if (fails.length) {
  console.error('体积/依赖预算门禁未通过：\n  ' + fails.join('\n  '));
  process.exit(1);
}
console.log('体积与静态依赖预算通过');
