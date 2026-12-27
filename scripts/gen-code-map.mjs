#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  const res = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) res.push(...walk(p));
    else if (/\.(ts|tsx|css)$/.test(ent.name)) res.push(p);
  }
  return res.sort();
}

const rows = walk(SRC).map((file) => {
  const rel = path.relative(ROOT, file);
  const text = fs.readFileSync(file, 'utf8');
  const firstDoc = text.match(/\/\*\*([\s\S]*?)\*\//);
  const summary = firstDoc
    ? firstDoc[1]
        .split('\n')
        .map((s) => s.replace(/^\s*\*\s?/, '').trim())
        .find((s) => s.length > 0) || ''
    : '';
  return `| \`${rel}\` | ${summary} |`;
});

// 不许手改 / 改前必读：生成文件与门禁配置（手写清单，变动时改这里）
const NO_TOUCH = [
  ['docs/CODE_MAP.md', '生成文件，`npm run map` 重生成'],
  ['dist/pack-manifest.json · dist/dlc-manifest.json', '构建生成'],
  ['apps/*/app-pack', '`npm run android:sync` / `ios:sync` 生成'],
  ['public/data/kandao-chapter-index.json', '`npm run index` 生成'],
  ['scripts/boundaries.config.json', '依赖方向门禁，放宽须写 DECISIONS（D-13）'],
  ['scripts/budget.config.json', '体积预算门禁，放宽须写 DECISIONS（D-321）'],
  ['public/sw.js', '改缓存策略要同时想清旧外壳/旧 chunk 兜底（D-322）'],
  ['src/utils/assetUrl.ts · scripts/gen-pack-manifest.mjs', 'Core Pack 收录规则两处必须一致'],
];

// 同名防坑：src 下同名不同目录的文件（自动检测）
const byBase = new Map();
for (const f of walk(SRC)) {
  const b = path.basename(f);
  if (b === 'index.ts' || b === 'types.ts') continue;
  byBase.set(b, [...(byBase.get(b) || []), path.relative(ROOT, f)]);
}
const dupRows = [...byBase.entries()]
  .filter(([, v]) => v.length > 1)
  .map(([b, v]) => `| \`${b}\` | ${v.map((x) => `\`${x}\``).join(' / ')} |`);

const md = `# CODE_MAP — 圣经世界代码地图

> 由 \`npm run map\` 自动生成，开工先读本图按需切片。\`npm run check:map\` 检查是否过期（已挂进 \`npm run fast\`）。

## 不许手改 / 改前必读

| 路径 | 原因 |
| :--- | :--- |
${NO_TOUCH.map(([a, b]) => `| \`${a}\` | ${b} |`).join('\n')}

## 同名防坑（同名不同文件，改前确认是哪一个）

| 文件名 | 位置 |
| :--- | :--- |
${dupRows.join('\n') || '| — | 无 |'}

另：精灵图同图异路径统一走根目录，见 \`src/data/spriteAliases.ts\`。

## 文件职责

| 文件路径 | 职责摘要 |
| :--- | :--- |
${rows.join('\n')}
`;

const out = path.join(ROOT, 'docs/CODE_MAP.md');
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
  if (cur !== md) {
    console.error('[map] docs/CODE_MAP.md 已过期：新增/删除/改了文件头注释后请跑 `npm run map` 并一起提交');
    process.exit(1);
  }
  console.log('[map] 代码地图是最新的');
} else {
  fs.writeFileSync(out, md, 'utf8');
  console.log(`已生成 docs/CODE_MAP.md (${rows.length} 个文件)`);
}
