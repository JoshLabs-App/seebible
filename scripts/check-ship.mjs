#!/usr/bin/env node
// 上线门禁（JOSHUA 2026-12-08）：构建后、部署前，用真 Chrome 打开本地 dist，
// 按 scripts/ship-gate.config.json 量「打开速度」和「版面溢出」，任何一项超标 exit 1 拦下部署。
// 规范：docs/SHIP-GATE.md。超标先修；修不动就停下请 JOSHUA 决定是否放宽，AI 不得自行改上限。
// 【测量前提 D-497】耗时类指标（FCP/LCP/TBT/可交互）受本机 CPU 负载影响很大：历史 O-44/O-47 两次
// 因本机负载高（多个并行任务）误判超标，降到空闲后同一构建全绿。跑本门禁前请确认本机空闲
// （`uptime` load average 明显低于 CPU 核数），否则时间指标可能是假阳性；首屏字节数不受负载影响，属真实值。
// 云端构建机不跑本项（无真 Chrome），改由发布后 `npm run postdeploy:verify` 对线上实测。
// 用法：node scripts/check-ship.mjs [--runs N] [--only desktop|mobile] [--page /路径] [--json]
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { homedir } from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const cfg = JSON.parse(readFileSync(join(root, 'scripts/ship-gate.config.json'), 'utf8'));
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const RUNS = Number(arg('--runs') || cfg.runs || 3);
const ONLY = arg('--only');
const PAGE = arg('--page');
const dist = join(root, 'dist');
const fails = [], hints = [], tighten = [], worst = {};

// ---- 0. 上限必须有出处 + 强制历史考据/GLB/棘轮防削弱硬卡（D-360） ----
const decisions = readFileSync(join(root, 'docs/DECISIONS.md'), 'utf8');
for (const [prof, items] of Object.entries(cfg.limits))
  for (const [k, v] of Object.entries(items))
    if (!v.ref || !decisions.includes(`## ${v.ref} `)) fails.push(`配置 ${prof}.${k} 的 ref「${v.ref}」在 DECISIONS.md 找不到：上限改动必须有 JOSHUA 批准记录`);

for (const gateScript of ['scripts/check-archaeology-sources.mjs', 'scripts/check-glb.mjs', 'scripts/check-gate-integrity.mjs']) {
  try {
    execFileSync(process.execPath, [join(root, gateScript)], { cwd: root, stdio: 'inherit' });
  } catch {
    console.error(`\n历史考据硬门禁失败（${gateScript}），已拦下部署。`);
    process.exit(1);
  }
}

const LIVE = arg('--base'); // D-392：--base https://kd.askbible.me 直接测线上（发布后补测），不读本地 dist
if (!LIVE && !existsSync(join(dist, 'index.html'))) { console.error('没有 dist/，先 npm run build'); process.exit(1); }

// ---- 1. 本地静态服务（仅本地测 dist 时启动；--base 测线上时不监听本地端口，避免无 dist/ 时被探活撞出 ENOENT） ----
let server = null;
let base = LIVE ? LIVE.replace(/\/$/, '') : '';
if (!LIVE) {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
    '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.m4a': 'audio/mp4', '.woff2': 'font/woff2',
    '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.pbf': 'application/x-protobuf', '.webmanifest': 'application/manifest+json' };
  const GZIP_EXTS = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.wasm', '.webmanifest']);
  const gzCache = new Map();
  server = createServer((req, res) => {
    let p = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
    let f = join(dist, p);
    if (!f.startsWith(dist) || !existsSync(f) || statSync(f).isDirectory()) f = join(dist, 'index.html');
    const ext = extname(f);
    const ctype = MIME[ext] || 'application/octet-stream';
    const ae = String(req.headers['accept-encoding'] || '');
    if (GZIP_EXTS.has(ext) && ae.includes('gzip')) {
      let gz = gzCache.get(f);
      if (!gz) { gz = gzipSync(readFileSync(f)); gzCache.set(f, gz); }
      res.writeHead(200, { 'content-type': ctype, 'content-encoding': 'gzip', 'vary': 'accept-encoding', 'cache-control': 'no-store' });
      res.end(gz);
      return;
    }
    res.writeHead(200, { 'content-type': ctype, 'cache-control': 'no-store' });
    res.end(readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
}

function loadPlaywright() {
  const dirs = [join(root, 'node_modules/playwright-core'), join(root, 'node_modules/playwright')];
  const npx = join(homedir(), '.npm/_npx');
  for (const d of existsSync(npx) ? readdirSync(npx) : []) dirs.push(join(npx, d, 'node_modules/playwright-core'));
  for (const p of dirs) if (existsSync(p)) return createRequire(import.meta.url)(p);
  throw new Error('找不到 playwright-core（先跑一次 npx playwright-core --version）');
}

// 页面内采集（15 秒观察窗结束时）：FCP / LCP / 长任务 TBT / 溢出元素
const COLLECT = `new Promise((done) => {
  const ignore = ${JSON.stringify(cfg.overflow.ignore)}; const tol = ${cfg.overflow.tolerancePx};
  let lcp = 0, tbt = 0;
  new PerformanceObserver((l) => { for (const e of l.getEntries()) lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) tbt += Math.max(0, e.duration - 50); }).observe({ type: 'longtask', buffered: true });
  const finish = () => setTimeout(() => {
    const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 99999;
    const W = innerWidth, clipped = (el) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX; if (o !== 'visible') return true; } return false; };
    const bad = [];
    for (const el of document.body.querySelectorAll('*')) {
      if (ignore.some((s) => el.matches(s))) continue;
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
      if ((r.right > W + tol || r.left < -tol) && !clipped(el)) {
        const id = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.') : '');
        bad.push(id + ' [' + Math.round(r.left) + '→' + Math.round(r.right) + ' / ' + W + ']'); if (bad.length >= 6) break;
      }
    }
    const docOverflow = document.documentElement.scrollWidth - W;
    done({ fcpMs: fcp, lcpMs: lcp || fcp, tbtMs: tbt, docOverflow, bad });
  }, 300);
  let doneFlag = false;
  const finishOnce = () => { if (doneFlag) return; doneFlag = true; finish(); };
  if (document.readyState === 'complete') finishOnce(); else { addEventListener('load', finishOnce, { once: true }); setTimeout(finishOnce, 4000); }
})`;

const QUIET_MS = 3000, MAX_WAIT = 30000, BG_WINDOW = 15000;
const withTimeout = (p, ms, label) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(label)), ms))]);
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const report = [];
let browser;
try {
  const pw = loadPlaywright();
  const launch = async () => (browser = await pw.chromium.launch({ channel: 'chrome', headless: true }));
  await launch();
  for (const [prof, vp] of Object.entries(cfg.profiles)) {
    if (ONLY && ONLY !== prof) continue;
    for (const pg of cfg.pages) {
      if (PAGE && PAGE !== pg.path) continue;
      const samples = []; let overflow = null, crashes = [];
      for (let i = 0; i < RUNS; i++) {
        // 渲染进程被挤掉会连带整个浏览器退出：记崩溃并重开，后面几轮照测
        if (!browser.isConnected()) { crashes.push('浏览器整体退出'); await launch(); }
        // 手机用真实安卓 UA：画质档位按 UA 判手机，桌面 UA 会被误判成高档
        const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile, hasTouch: !!vp.isMobile, deviceScaleFactor: vp.isMobile ? 3 : 1, ...(vp.userAgent ? { userAgent: vp.userAgent } : {}) });
        try {
          const page = await ctx.newPage();
          page.on('crash', () => crashes.push('崩溃'));
          const cdp = await ctx.newCDPSession(page);
          await cdp.send('Network.enable');
          await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
          await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: cfg.network.latencyMs,
            downloadThroughput: cfg.network.downloadKbps * 128, uploadThroughput: cfg.network.uploadKbps * 128 });
          if (vp.cpuSlowdown > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: vp.cpuSlowdown });
          // 网络账：CDP 记每个请求的下载字节与时间点（媒体流/长连接不算）
          const t0 = Date.now(); const got = []; let reqs = [];
          cdp.on('Network.requestWillBeSent', (e) => { if (!/^(data|blob):/.test(e.request.url) && !['Media', 'WebSocket', 'EventSource'].includes(e.type)) reqs.push(Date.now() - t0); });
          const end = (e) => { if (e.encodedDataLength) got.push([Date.now() - t0, e.encodedDataLength]); };
          cdp.on('Network.loadingFinished', end); cdp.on('Network.loadingFailed', end);
          await page.addInitScript(() => { window.__lt = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push([e.startTime, e.startTime + e.duration]); }).observe({ type: 'longtask', buffered: true }); });
          await page.goto(base + ((LIVE && pg.livePath) || pg.path), { waitUntil: 'domcontentloaded', timeout: 60000 });
          // 可用时间：页面自报 performance.mark('app-ready') 优先；否则 TTI = 首次出画后主线程连续 QUIET_MS 无长任务的起点
          let readyMs = MAX_WAIT;
          while (Date.now() - t0 < MAX_WAIT) {
            await page.waitForTimeout(250);
            const st = await withTimeout(
              page.evaluate(() => ({ mark: performance.getEntriesByName('app-ready')[0]?.startTime,
                fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime, lt: window.__lt, now: performance.now() })),
              15000,
              'ready 轮询超时',
            );
            if (st.mark != null) { readyMs = st.mark; break; }
            if (st.fcp == null) continue;
            let cand = st.fcp, found = null;
            for (const [s0, e0] of st.lt.filter(([, e]) => e > st.fcp).sort((x, y) => x[0] - y[0])) { if (s0 - cand >= QUIET_MS) { found = cand; break; } cand = Math.max(cand, e0); }
            if (found == null && st.now - cand >= QUIET_MS) found = cand;
            if (found != null) { readyMs = found; break; }
          }
          const sumKB = (t) => got.filter(([at]) => at <= t).reduce((x, [, n]) => x + n, 0) / 1024;
          if (Date.now() - t0 < BG_WINDOW) await page.waitForTimeout(BG_WINDOW - (Date.now() - t0));
          if (vp.cpuSlowdown > 1) await withTimeout(cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }), 4000, 'CPU 复位超时').catch(() => {});
          const m = { ...(await withTimeout(page.evaluate(COLLECT), 10000, 'COLLECT 结算超时')), readyMs, firstKB: sumKB(readyMs + 200),
            requests: reqs.filter((t) => t <= readyMs + 200).length, bg15sKB: sumKB(BG_WINDOW) };
          samples.push(m);
          if (!overflow) overflow = { docOverflow: m.docOverflow, bad: m.bad };
        } catch (e) { crashes.push(e.message.split('\n')[0]); console.error(`${prof} ${pg.name} 第${i + 1}次失败：${e.message.split('\n')[0]}`); }
        finally { await withTimeout(ctx.close(), 5000, 'ctx 关闭超时').catch(() => {}); }
      }
      if (crashes.length) fails.push(`崩溃 ${prof} ${pg.name}：${RUNS} 次里 ${crashes.length} 次页面崩溃/打不开（${crashes[0]}）`);
      if (!samples.length) continue;
      const row = { profile: prof, page: pg.name, path: pg.path };
      for (const k of Object.keys(cfg.limits[prof])) {
        const v = Math.round(med(samples.map((s) => s[k])));
        const { limit, target, ref } = cfg.limits[prof][k];
        row[k] = v;
        if (v > limit) fails.push(`速度 ${prof} ${pg.name} ${k}=${v} > 上限 ${limit}（${ref}）`);
        else if (target != null && v > target) hints.push(`${prof} ${pg.name} ${k}=${v}，目标 ${target}`);
        const key = prof + '.' + k; worst[key] = Math.max(worst[key] ?? 0, v);
      }
      if (overflow.docOverflow > cfg.overflow.tolerancePx || overflow.bad.length)
        fails.push(`溢出 ${prof}(${vp.width}px) ${pg.name}：页面横向多出 ${overflow.docOverflow}px；越界元素 ${overflow.bad.join('，') || '无'}`);
      row.overflow = overflow.docOverflow; row.overflowEls = overflow.bad.length;
      report.push(row);
      console.log(`${prof.padEnd(7)} ${pg.name}  FCP ${row.fcpMs}  LCP ${row.lcpMs}  可交互 ${row.readyMs}  TBT ${row.tbtMs}  首屏 ${row.firstKB}KB/${row.requests}个  15秒内共 ${row.bg15sKB}KB  溢出 ${row.overflow}px/${row.overflowEls}处`);
    }
  }
} finally {
  try { if (browser) await withTimeout(browser.close(), 5000, 'browser 关闭超时').catch(() => {}); } catch {}
  server?.close();
  server?.closeAllConnections?.();
}

for (const [key, v] of Object.entries(worst)) { const [prof, k] = key.split('.'); const { limit } = cfg.limits[prof][k];
  if (v < limit * 0.7) tighten.push(`${prof}.${k} 各页最大 ${v}，上限 ${limit}`); }
if (hints.length) console.log('\n未达目标（不拦，排进优化）：\n  ' + hints.join('\n  '));
if (tighten.length) console.log('\n远低于上限（可直接收紧，不用问）：\n  ' + tighten.join('\n  '));
if (process.argv.includes('--json')) console.log(JSON.stringify({ report, fails, hints, tighten }));
if (fails.length) {
  console.error('\n上线检查未通过（D-577 先上线后检查：新版可能已在线上，修好再发或退回上一版）：\n  ' + fails.join('\n  '));
  console.error('\n处理办法（docs/SHIP-GATE.md）：先修到达标；修不动就停下，把「哪项、实测、上限、原因、可选方案」报给 JOSHUA，由他决定是否放宽。AI 不得自行改上限。');
  process.exit(1);
}
console.log('上线检查通过（速度 + 溢出）');
// item 49：本机完整测 dist 且全过，才写通过标记（--base/--only/--page/--runs 都不算完整）
if (!LIVE && !ONLY && !PAGE && !arg('--runs')) execFileSync(process.execPath, [fileURLToPath(new URL('./ship-pass.mjs', import.meta.url)), 'write'], { stdio: 'inherit' });
