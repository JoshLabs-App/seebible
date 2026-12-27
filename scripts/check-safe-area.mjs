#!/usr/bin/env node
/**
 * 安全区（刘海 / 灵动岛）门禁（2026-12-26 听到女性专题事故后补）：
 * 壳全屏延伸进岛区，避让靠网页 CSS。主流程已用 --safe-top 令牌，
 * 漏的全是独立页/次要吸顶栏。本闸两道：
 *  1. 全仓扫 src 下全部 css 与 public 下全部 css/html 里 sticky/fixed + top:0 的栏，
 *     同块必须含 safe-area-inset-top / --safe-top / --native-safe-top；
 *  2. 点名断言已知顶部容器（沙盒、资产台、官网三页）含顶部安全区。
 * 容器内吸顶（如弹窗内部滚动头）登记 ALLOW 并写明理由。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ALLOW = [
  { file: 'public/museum-assets.html', selector: '.modal-head', why: '弹窗内部滚动头，top:0 相对弹窗盒而非屏幕' },
];
const MUST_HAVE = [
  { file: 'src/packs/sandbox/sandbox.css', selector: '.sb-shell', token: 'var(--safe-top)', why: '微包沙盒容器（顶栏含返回按钮）' },
  { file: 'public/museum-assets.html', selector: 'header', token: 'safe-area-inset-top', why: '资产浏览台吸顶顶栏' },
  { file: 'public/site/home.html', selector: '.wrap', token: 'safe-area-inset-top', why: '官网首页容器' },
  { file: 'public/site/download.html', selector: '.wrap', token: 'safe-area-inset-top', why: '官网下载页容器' },
  { file: 'public/site/privacy.html', selector: '.wrap', token: 'safe-area-inset-top', why: '官网隐私页容器' },
];

function walk(dir, exts) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(full, exts));
    else if (exts.some((e) => ent.name.endsWith(e))) out.push(full);
  }
  return out;
}

function blocks(file) {
  const css = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    out.push({
      selector: m[1].replace(/\s+/g, ' ').trim().split(';').pop().trim(),
      body: m[2].replace(/\s+/g, ''),
    });
  }
  return out;
}

const errors = [];
const files = [
  ...walk(path.join(ROOT, 'src'), ['.css']),
  ...walk(path.join(ROOT, 'public'), ['.css', '.html']),
];
for (const file of files) {
  const rel = path.relative(ROOT, file);
  for (const b of blocks(file)) {
    const topBar = (b.body.includes('position:sticky') || b.body.includes('position:fixed'))
      && /(^|;)top:0(px)?(;|$)/.test(b.body);
    if (!topBar) continue;
    const hasSafe = b.body.includes('safe-area-inset-top')
      || b.body.includes('--safe-top') || b.body.includes('--native-safe-top');
    if (hasSafe) continue;
    if (ALLOW.some((a) => a.file === rel && b.selector.includes(a.selector))) continue;
    errors.push(`${rel} :: ${b.selector} 吸顶/固定贴屏幕顶部却无顶部安全区，栏内按键会被刘海/灵动岛挡住`);
  }
}
for (const req of MUST_HAVE) {
  const hit = blocks(path.join(ROOT, req.file))
    .some((b) => b.selector.includes(req.selector) && b.body.includes(req.token));
  if (!hit) errors.push(`${req.file} :: ${req.selector} 缺少 ${req.token}（${req.why}）`);
}
if (errors.length) {
  console.error('[check:safe-area] 失败：\n' + errors.join('\n'));
  process.exit(1);
}
console.log(`[check:safe-area] 通过：扫 ${files.length} 个样式/静态页文件，吸顶栏与点名顶部容器均含顶部安全区`);
