#!/usr/bin/env node
/**
 * npm run route-shots（D-548）：给有行程的章出路线静态图（正俯视、整条路线、本章那一段标出、只有当时的地名）。
 * 默认只重出路线数据变了的章；--all 全部重出；--only gen.12,acts.16 指定章；--base <网址> 用已经开着的站点（不给就自己起开发服）。
 * 一批 12 章，批与批之间看本机负载（超过 --max-load，默认 14，就等一等）。产物 public/route-shots/*.webp + index.json。
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { loadavg, tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildPlan, INDEX_PATH, OUT_DIR, ROOT, SIZES } from './plan.mjs';

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const all = args.includes('--all');
const only = flag('--only')?.split(',').map((s) => s.trim()) ?? null;
const maxLoad = Number(flag('--max-load') ?? 14);
const PYTHON = process.env.ROUTE_SHOTS_PYTHON ?? '/opt/homebrew/opt/python@3.14/bin/python3.14';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const plan = await buildPlan();
mkdirSync(OUT_DIR, { recursive: true });
const index = existsSync(INDEX_PATH) ? JSON.parse(readFileSync(INDEX_PATH, 'utf8')) : { chapters: {} };
const stale = plan.filter((c) => (only ? only.includes(c.key) : all || index.chapters[c.key]?.hash !== c.hash || SIZES.some((s) => !existsSync(join(OUT_DIR, c.files[s.width])))));
const gone = Object.keys(index.chapters).filter((k) => !plan.some((c) => c.key === k));
console.log(`有行程的章 ${plan.length}，这次要出 ${stale.length} 章${gone.length ? `，清掉已没有行程的 ${gone.length} 章` : ''}`);

let server = null;
let base = flag('--base');
if (stale.length && !base) {
  const port = 5290 + Math.floor(Math.random() * 60);
  server = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
  base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 60; i++) { try { if ((await fetch(base)).ok) break; } catch { /* 还没起来 */ } await sleep(500); }
}

const tmp = mkdtempSync(join(tmpdir(), 'route-shots-'));
const done = [];
const failed = [];
try {
  for (let i = 0; i < stale.length; i += 12) {
    while (loadavg()[0] > maxLoad) { console.log(`本机负载 ${loadavg()[0].toFixed(1)}，等 30 秒`); await sleep(30000); }
    const batch = stale.slice(i, i + 12);
    const jobs = batch.map((c) => `${c.key}=/?embed=1&shot=1&audio=muted&lang=zh-CN&route=${c.route}&book=${c.book}&ch=${c.chapter}`);
    const run = spawnSync(PYTHON, [join(ROOT, 'scripts/route-shots/capture.py'), base, tmp, ...jobs], { encoding: 'utf8' });
    if (run.status !== 0) console.error(run.stderr.split('\n').slice(-3).join('\n'));
    for (const c of batch) {
      const png = join(tmp, `${c.key}.png`);
      if (!existsSync(png)) { failed.push(c.key); continue; }
      const bytes = {};
      for (const s of SIZES) {
        const file = join(OUT_DIR, c.files[s.width]);
        const webp = spawnSync('cwebp', ['-quiet', '-resize', String(s.width), '0', '-size', String(s.target), '-pass', '6', '-m', '6', png, '-o', file]);
        if (webp.status !== 0) { failed.push(c.key); break; }
        bytes[s.width] = statSync(file).size;
      }
      if (failed.includes(c.key)) continue;
      index.chapters[c.key] = { book: c.book, chapter: c.chapter, route: c.route, namedRoutes: c.namedRoutes, hash: c.hash, files: c.files, bytes };
      done.push(c.key);
    }
    console.log(`已出 ${done.length}/${stale.length}${failed.length ? `，失败 ${failed.length}` : ''}`);
  }
} finally {
  server?.kill();
  rmSync(tmp, { recursive: true, force: true });
}
for (const k of gone) {
  for (const f of Object.values(index.chapters[k].files ?? {})) if (existsSync(join(OUT_DIR, f))) unlinkSync(join(OUT_DIR, f));
  delete index.chapters[k];
}
const sorted = Object.fromEntries(plan.filter((c) => index.chapters[c.key]).map((c) => [c.key, index.chapters[c.key]]));
writeFileSync(INDEX_PATH, `${JSON.stringify({ version: 1, sizes: SIZES.map((s) => s.width), ratio: '8:5', chapters: sorted }, null, 1)}\n`);
console.log(`这次重出的章：${done.join(' ') || '无'}`);
if (failed.length) { console.error(`没出成的章：${failed.join(' ')}`); process.exit(1); }
