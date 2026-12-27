#!/usr/bin/env node
// 复刻 AskBible 发布门禁「地图打开」的档位（CPU 慢 4 倍 + 延迟 150ms / 下行 1.6Mbps / 上行 750kbps，新开无缓存环境），
// 量嵌入地图页（AskBible 冷开时放进 iframe 的同一个地址）从发出请求到画布可见的毫秒数，并统计这段时间下载的字节数。
// 用法：node scripts/measure-embed-open.mjs [--base https://kd.askbible.me] [--runs 3] [--list]（--list 按完成先后列出第一轮每个请求的起止毫秒与字节）
// 不会常驻：每轮开一个无头 Chrome 用完即关。
import { homedir } from 'node:os';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const BASE = arg('--base', 'https://kd.askbible.me').replace(/\/$/, '');
const RUNS = Number(arg('--runs', '3'));
const LIST = process.argv.includes('--list');
const PATH = '/?book=gen&ch=1&embed=1&ref=askbible-panorama&lang=zh&hud=0&seamless=1&tab=read&bottomOffset=68';

function findPlaywright() {
  const root = join(homedir(), '.npm/_npx');
  for (const d of readdirSync(root)) {
    const p = join(root, d, 'node_modules/playwright-core/index.mjs');
    if (existsSync(p)) return p;
  }
  throw new Error('找不到 npx 缓存的 playwright-core：先跑 npx playwright-core --version');
}
const { chromium } = await import(findPlaywright());

const results = [];
for (let i = 0; i < RUNS; i++) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN' });
    const pg = await ctx.newPage();
    const s = await ctx.newCDPSession(pg);
    await s.send('Network.enable');
    await s.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
    await s.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const reqs = new Map();
    s.on('Network.requestWillBeSent', (e) => reqs.set(e.requestId, { url: e.request.url, bytes: 0, done: false, t0: e.timestamp }));
    s.on('Network.loadingFinished', (e) => { const r = reqs.get(e.requestId); if (r) { r.bytes = e.encodedDataLength; r.done = true; r.t1 = e.timestamp; } });
    const t0 = Date.now();
    await pg.goto(BASE + PATH, { waitUntil: 'commit' });
    await pg.waitForSelector('canvas', { state: 'visible', timeout: 30000 });
    const ms = Date.now() - t0;
    const done = [...reqs.values()].filter((r) => r.done);
    const kb = done.reduce((a, r) => a + r.bytes, 0) / 1024;
    results.push({ ms, kb: +kb.toFixed(1), n: done.length });
    if (LIST && i === 0) {
      const base = Math.min(...[...reqs.values()].map((r) => r.t0));
      for (const r of done.sort((a, b) => a.t1 - b.t1)) console.log(`${((r.t0 - base) * 1000).toFixed(0).padStart(6)} → ${((r.t1 - base) * 1000).toFixed(0).padStart(6)}ms ${(r.bytes / 1024).toFixed(1).padStart(7)}KB ${r.url.replace(BASE, '').slice(0, 90)}`);
    }
    console.log(`run ${i + 1}: 画布可见 ${ms}ms，已完成下载 ${kb.toFixed(1)}KB / ${done.length} 个请求`);
  } finally { await browser.close(); }
}
const med = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
console.log(`中位：${med(results.map((r) => r.ms))}ms，${med(results.map((r) => r.kb))}KB`);
