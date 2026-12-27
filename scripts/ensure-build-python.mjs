#!/usr/bin/env node
/**
 * Cloudflare 构建机 / 本机 Python 库自检与安装（D-393，D-497 统一入口）。
 * 门禁 check:visual-spec / check:realism / check:tableaux / check:asset-style 要 numpy + Pillow。
 * 与 scripts/py-bin.mjs 共用同一套解释器候选，避免「装到 A、门禁跑 B」的错位：
 * - 任一候选能 import 就直接通过；
 * - 只在 Cloudflare 构建机或 CI（WORKERS_CI / CI）上按 requirements-build.txt 安装，装完再验；
 * - 本机缺库只报错说明，不动本机 Python（本机请装到 homebrew python3.14 或设 SEEBIBLE_PYTHON）。
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findPythonWithDeps, pythonAnyBin } from './py-bin.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const req = path.join(root, 'scripts/requirements-build.txt');

let have = findPythonWithDeps();
if (have) { console.log(`[python] numpy / Pillow 已就绪（${have.bin}: ${have.version}）`); process.exit(0); }

if (!process.env.WORKERS_CI && !process.env.CI) {
  console.error('[python] 所有候选解释器都缺 numpy 或 Pillow，门禁跑不了。候选见 scripts/py-bin.mjs。本机请：python3 -m pip install -r scripts/requirements-build.txt，或设 SEEBIBLE_PYTHON 指向已装库的解释器。');
  process.exit(1);
}

const target = pythonAnyBin();
const base = ['-m', 'pip', 'install', '--disable-pip-version-check', '--quiet', '-r', req];
for (const extra of [[], ['--user'], ['--user', '--break-system-packages']]) {
  try {
    execFileSync(target, [...base, ...extra], { stdio: 'inherit' });
  } catch { continue; }
  have = findPythonWithDeps();
  if (have) { console.log(`[python] 已在构建机安装 numpy / Pillow（${have.bin}: ${have.version}）`); process.exit(0); }
}
console.error('[python] 构建机安装 numpy / Pillow 失败，停止构建（线上保持旧版）。');
process.exit(1);
