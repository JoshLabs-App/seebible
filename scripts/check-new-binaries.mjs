#!/usr/bin/env node
/**
 * check-new-binaries — 禁止「新增」大二进制进 git，不动存量。
 *
 * 定位：只拦即将进版本库的文件——暂存区新增（git add 过的 A 状态）
 * 与未跟踪且未被 ignore 的文件。已跟踪的存量大文件（历史沉没成本）一律不管，
 * 避免把 508 MB 老仓库逼着重写历史。CI 上 clone 后无 staged/untracked，天然 no-op。
 *
 * 与 check-images 互补：后者只管 public/ 下图片按目录设上限；本门禁覆盖全仓
 * 任意路径的任意大文件（glb / ktx2 / m4a / 字体 / 打包产物等），统一阈值。
 *
 * 白名单必须写理由——确实需要的大文件（如应用商店截图）显式登记，防止暗门。
 * 用法：node scripts/check-new-binaries.mjs [--json]
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CFG = JSON.parse(readFileSync(join(ROOT, 'scripts/new-binary-caps.json'), 'utf8'));
const MAX = Math.round(CFG.maxMB * 1024 * 1024);
const asJson = process.argv.includes('--json');

function gitLines(args) {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .split('\0')
      .map((s) => s.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

// staged 新增 + untracked（排除 .gitignore 命中的）。用 -z 应对含空格/中文路径。
const staged = gitLines(['diff', '--cached', '--name-only', '--diff-filter=A', '-z']);
const untracked = gitLines(['ls-files', '--others', '--exclude-standard', '-z']);
const candidates = [...new Set([...staged, ...untracked])];

const violations = [];
const whitelisted = [];
let checked = 0;

for (const rel of candidates) {
  const abs = join(ROOT, rel);
  let bytes;
  try {
    const st = statSync(abs);
    if (!st.isFile()) continue;
    bytes = st.size;
  } catch {
    continue; // 已删除/竞态，交给别的门禁
  }
  checked++;
  if (bytes <= MAX) continue;
  if (CFG.allow?.[rel]) {
    whitelisted.push({ rel, bytes, reason: CFG.allow[rel] });
    continue;
  }
  violations.push({ rel, bytes });
}

const mb = (b) => (b / 1048576).toFixed(2);

if (asJson) {
  console.log(JSON.stringify({ maxMB: CFG.maxMB, checked, violations, whitelisted }, null, 2));
} else {
  for (const w of whitelisted) console.log(`[check-new-binaries] 白名单放行 ${mb(w.bytes)} MB ${w.rel} — ${w.reason}`);
  if (violations.length) {
    console.error(`[check-new-binaries] 失败：${violations.length} 个待提交文件超过 ${CFG.maxMB} MB：`);
    for (const v of violations) console.error(`  ${mb(v.bytes)} MB  ${v.rel}`);
    console.error('处理方式：① 拆小/外链/进 gitignore；② 确实要入库则在 scripts/new-binary-caps.json 的 allow 里登记并写明理由。');
    process.exit(1);
  }
  console.log(`[check-new-binaries] 通过：扫描 ${checked} 个待提交文件，无新增大二进制（阈值 ${CFG.maxMB} MB，存量不管）`);
}
