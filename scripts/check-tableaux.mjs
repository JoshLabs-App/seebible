#!/usr/bin/env node
// 章节场景大画面合理性门禁（D-492）：调用 scripts/check-tableaux.py，逐卡带、逐段经文核对
// 同地面同比例、脚落地、远近遮挡、主事件不被挡、手机 / iPad / 电脑画面范围与宽屏铺满。
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pythonBin } from './py-bin.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
try {
  execFileSync(pythonBin(), [join(root, 'scripts/check-tableaux.py')], { stdio: 'inherit', cwd: root });
} catch {
  process.exit(1);
}
