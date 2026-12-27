#!/usr/bin/env node
/**
 * 统一 Python 解释器探测（消除「裸 python3 没装 numpy 导致门禁崩溃」）。
 *
 * 背景：本机默认 python3（Xcode CLT）不带 numpy / Pillow，而门禁脚本
 * check:visual-spec / check:realism / check:tableaux / check:asset-style 都要这两个库。
 * 过去各脚本各写各的：有的用裸 'python3'，有的写死 homebrew 绝对路径，
 * 结果同一条 npm run fast 在本机崩、在构建机过。这里集中探测一次，全局复用。
 *
 * 候选优先级：环境变量 SEEBIBLE_PYTHON > homebrew python3.14 > homebrew python3 >
 * /usr/local/bin/python3 > PATH 里的 python3。
 * 门禁用 pythonBin()（要求已装 numpy+Pillow）；安装依赖用 pythonAnyBin()（只要求解释器存在）。
 */

import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

export const PY_CANDIDATES = [
  process.env.SEEBIBLE_PYTHON,
  '/opt/homebrew/opt/python@3.14/bin/python3.14',
  '/opt/homebrew/bin/python3',
  '/usr/local/bin/python3',
  'python3',
].filter(Boolean);

const DEPS_PROBE = 'import numpy, PIL; print(numpy.__version__, PIL.__version__)';

function exists(bin) {
  return bin === 'python3' || bin === 'python' || existsSync(bin);
}

function probe(bin) {
  if (!exists(bin)) return null;
  try {
    const version = execFileSync(bin, ['-c', DEPS_PROBE], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 10000,
    }).trim();
    return { bin, version };
  } catch {
    return null;
  }
}

/** 返回第一个装了 numpy + Pillow 的 { bin, version }，没有则 null。 */
export function findPythonWithDeps() {
  for (const bin of PY_CANDIDATES) {
    const hit = probe(bin);
    if (hit) return hit;
  }
  return null;
}

let cachedBin = null;

/** 门禁专用：返回装了 numpy + Pillow 的解释器路径，缓存结果；找不到抛清晰错误。 */
export function pythonBin() {
  if (cachedBin) return cachedBin;
  const hit = findPythonWithDeps();
  if (!hit) {
    throw new Error(
      '[py-bin] 找不到装了 numpy + Pillow 的 Python。候选：' + PY_CANDIDATES.join(' / ') +
      '。本机执行：python3 -m pip install -r scripts/requirements-build.txt（或设 SEEBIBLE_PYTHON 指向已装库解释器）',
    );
  }
  cachedBin = hit.bin;
  return cachedBin;
}

/** 安装依赖专用：返回第一个存在的解释器路径（不强求已装库）。 */
export function pythonAnyBin() {
  return PY_CANDIDATES.find(exists) || 'python3';
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const hit = findPythonWithDeps();
  console.log(hit ? `${hit.bin}  numpy ${hit.version}` : 'NO_PYTHON_WITH_DEPS');
  process.exit(hit ? 0 : 1);
}
