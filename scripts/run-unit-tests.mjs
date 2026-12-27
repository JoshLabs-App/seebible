#!/usr/bin/env node
/**
 * 前端纯函数单测入口：node 内置 test runner 跑 tests/*.test.mjs（零新依赖）。
 * 被测 TS 模块经 tests/_load.mjs 用 esbuild 内存打包后 import，不污染 tsconfig。
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const r = spawnSync(process.execPath, ['--test', 'tests/*.test.mjs'], { cwd: root, stdio: 'inherit' });
process.exit(r.status === 0 ? 0 : 1);
