#!/usr/bin/env node
/**
 * 资产抠底洁净度与风格一致性门禁入口（D-327 第 10 条）。
 * 转发至 scripts/check-asset-style.py 并透传退出码。
 */

import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pythonBin } from './py-bin.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const scriptPath = path.join(__dirname, 'check-asset-style.py');

try {
  execFileSync(pythonBin(), [scriptPath], { stdio: 'inherit' });
} catch (err) {
  process.exit(typeof err?.status === 'number' ? err.status : 1);
}
