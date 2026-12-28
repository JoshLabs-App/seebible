#!/usr/bin/env node
/**
 * 本机检查通过标记（item 49）：记下哪版代码完整测过。D-577 起先上线、后检查，没有标记不再拦构建。
 * - `write`：check:ship 本机完整通过后自动调用，把「代码指纹」写进 .ship-pass.json（需提交进仓库）。
 * - `verify`：cf:build 第一步调用；指纹对不上只打印提醒「上线后要补测」，照常构建。
 * 代码指纹 = HEAD 里除 docs/、*.md、标记文件本身之外所有文件的 git 对象清单的哈希，
 * 所以纯文档改动不用重测；不依赖 git 历史（Cloudflare 浅克隆也能算）。
 * 历史：以前要在提交说明写 `Ship-Gate-Exempt: <原因>` 才能免标记上线，D-577 起不再需要。
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const MARK = '.ship-pass.json';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
const exempt = (p) => p === MARK || p.startsWith('docs/') || p.endsWith('.md');

export function fingerprint() {
  const lines = git('ls-tree', '-r', 'HEAD').split('\n').filter(Boolean)
    .filter((l) => !exempt(l.slice(l.indexOf('\t') + 1)));
  return createHash('sha256').update(lines.join('\n')).digest('hex').slice(0, 16);
}

const cmd = process.argv[2];
if (cmd === 'write') {
  const dirty = git('status', '--porcelain').split('\n').filter(Boolean)
    .filter((l) => !exempt(l.slice(3).replace(/^"|"$/g, '')));
  if (dirty.length) {
    console.log(`[ship-pass] 工作区有未提交的代码改动（${dirty.length} 处），测的不是已提交版本，不写通过标记。先提交再跑 npm run check:ship。`);
    process.exit(0);
  }
  writeFileSync(MARK, JSON.stringify({ fingerprint: fingerprint(), at: new Date().toISOString(), head: git('rev-parse', '--short', 'HEAD').trim() }, null, 2) + '\n');
  console.log(`[ship-pass] 已写 ${MARK}（指纹 ${fingerprint()}）；把它提交进 main。`);
} else if (cmd === 'verify') {
  const want = fingerprint();
  const got = existsSync(MARK) ? JSON.parse(readFileSync(MARK, 'utf8')).fingerprint : null;
  if (got === want) { console.log(`[ship-pass] 通过：代码指纹 ${want} 与本机门禁通过标记一致`); process.exit(0); }
  // 先上线、后检查（D-577）：没有标记只提醒，不拦构建
  console.log(`[ship-pass] 提醒：这版代码（指纹 ${want}）还没有本机检查的通过标记（标记 ${got ?? '不存在'}）。照常构建上线；上线后要补跑 npm run test:flows:dist 和 npm run check:ship（D-577，docs/SHIP-GATE.md 第六节）。`);
} else {
  console.error('用法：node scripts/ship-pass.mjs write|verify'); process.exit(2);
}
