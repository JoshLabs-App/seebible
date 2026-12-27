#!/usr/bin/env node
/**
 * 门禁批量执行器（D-497）：逐项跑完所有 fast 门禁，汇总失败项后统一非零退出。
 *
 * 取代过去 package.json 里一长串 `A && B && C ...` 的写法。旧写法有两个坑：
 *  1. 任一环崩溃/超时，后面的门禁全被跳过——本地看着「跑过了」，其实一半没跑；
 *  2. 外部用管道取退出码（`npm run fast | tee`）时拿到的是管道末端的状态，真实失败被掩盖。
 * 本执行器跑完全部项再退出，逐项打印 PASS/FAIL，末尾给汇总，退出码取失败项是否存在。
 *
 * 门禁列表从 package.json 的 gates 数组读取（兼容旧的 scripts.fast && 链），单一真源。
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

const gates = Array.isArray(pkg.gates)
  ? pkg.gates
  : (pkg.scripts.fast || '').split('&&').map((s) => s.trim().match(/^npm run (\S+)/)?.[1]).filter(Boolean);

if (!gates.length) {
  console.error('[run-gates] 无法从 package.json 的 scripts.fast 解析出门禁列表');
  process.exit(2);
}

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const results = [];
const started = Date.now();

for (const gate of gates) {
  process.stdout.write(`\n===== ${gate} =====\n`);
  const r = spawnSync(npm, ['run', gate], { cwd: root, stdio: 'inherit' });
  const ok = r.status === 0;
  results.push({ gate, ok, status: r.status, signal: r.signal });
  if (!ok) console.error(`[run-gates] ${gate} 失败（status=${r.status} signal=${r.signal || '-'}）——继续跑其余门禁`);
}

const failed = results.filter((r) => !r.ok);
const secs = ((Date.now() - started) / 1000).toFixed(1);

console.log(`\n========== 门禁汇总 ${secs}s ==========`);
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.gate}`);
if (failed.length) {
  console.error(`\n${failed.length}/${results.length} 项门禁失败：${failed.map((r) => r.gate).join(', ')}`);
  process.exit(1);
}
console.log(`\n全部 ${results.length} 项门禁通过`);
process.exit(0);
