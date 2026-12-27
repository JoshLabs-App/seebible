#!/usr/bin/env node
/**
 * 贴顶文件冻结门禁（D-497）：三个接近 800 行硬顶的大文件，当前行数即上限。
 *
 * 这三个文件内部是密集闭包的单一组件/引擎模块，机械拆分会破坏 hook/作用域依赖，
 * 收益为负、风险为正。与其现在拆，不如冻结行数：禁止再增长，要加东西就必须先真正拆分。
 * 这样「再加东西先拆」从 HANDOFF 里的一句提醒变成自动拦截。
 * 若确需增长：先做实质拆分，再用 --update 把新的（更小的）行数写成新上限。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const capPath = join(root, 'scripts/file-caps.json');
const update = process.argv.includes('--update');
const caps = JSON.parse(readFileSync(capPath, 'utf8'));

const fails = [];
const warns = [];
for (const [rel, limit] of Object.entries(caps)) {
  const lines = readFileSync(join(root, rel), 'utf8').split('\n').length;
  if (update) {
    caps[rel] = lines;
    continue;
  }
  if (lines > limit) fails.push(`${rel}: ${lines} 行 > 冻结上限 ${limit}（先拆分再加，勿直接放宽）`);
  else if (limit - lines <= 20) warns.push(`${rel}: ${lines} 行，距上限仅 ${limit - lines} 行——再加东西前请先规划拆分`);
}
for (const w of warns) console.warn(`[file-cap] 提醒：${w}`);

if (update) {
  writeFileSync(capPath, JSON.stringify(caps, null, 2) + '\n', 'utf8');
  console.log('[file-cap] 已把当前行数写成新上限');
  process.exit(0);
}
if (fails.length) {
  console.error('[file-cap] 冻结上限拦截：\n  ' + fails.join('\n  '));
  process.exit(1);
}
console.log(`[file-cap] 通过：${Object.keys(caps).length} 个贴顶文件均未增长`);
process.exit(0);
