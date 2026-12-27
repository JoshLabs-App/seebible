#!/usr/bin/env node
/**
 * 批量调用 Google Gemini API (`gemini-api music -m lyria-3.5`) 生成圣经世界电影级长配乐与音效母带。
 * 解析源：docs/AUDIO-UPGRADE-PROMPTS-45.md（21 首 HD BGM + 25 条史诗 SFX）。
 * 输出目录：assets-source/sprint-raw/audio-hd/{bgm,sfx}/（受 .gitignore 保护，支持断点续跑）。
 *
 * 用法：
 *   node scripts/gen-music-lyria.mjs --dry-run
 *   node scripts/gen-music-lyria.mjs --kind bgm --concurrency 3
 *   node scripts/gen-music-lyria.mjs --kind all --concurrency 3 --limit 5
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOC_PATH = path.join(ROOT, 'docs/AUDIO-UPGRADE-PROMPTS-45.md');
const OUT_BASE = path.join(ROOT, 'assets-source/sprint-raw/audio-hd');

const args = process.argv.slice(2);
const arg = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
};
const dryRun = args.includes('--dry-run');
const kind = arg('--kind', 'bgm'); // bgm | sfx | all
const model = arg('--model', 'lyria-3.5');
const conc = Math.max(1, Number(arg('--concurrency', '3')));
const limit = Number(arg('--limit', '1000'));

function resolveGeminiBin() {
  const localBin = path.join(os.homedir(), '.local/bin/gemini-api');
  if (fs.existsSync(localBin)) return localBin;
  return 'gemini-api';
}

function parsePromptsDoc(mdText) {
  const items = [];
  const headingRe = /^#{3,4}\s+(BGM-\d+|增补母带|SFX-\d+)\s*·\s*`([a-z0-9_]+)`\s*—\s*(.+)$/gm;
  const matches = [...mdText.matchAll(headingRe)];

  for (let i = 0; i < matches.length; i += 1) {
    const m = matches[i];
    const code = m[1] === '增补母带' ? 'BGM-20B' : m[1];
    const id = m[2];
    const title = m[3].trim();
    const start = m.index;
    const end = i + 1 < matches.length ? matches[i + 1].index : mdText.length;
    const block = mdText.slice(start, end);

    const targetMatch = block.match(/-\s*\*\*目标(?:文件|路径)\*\*：`([^`]+)`/);
    const promptMatch = block.match(/-\s*\*\*生成 Prompt\*\*：[\s\S]*?```text\n([\s\S]*?)\n```/);
    if (!promptMatch) continue;

    const itemKind = code.startsWith('SFX') ? 'sfx' : 'bgm';
    items.push({
      code,
      kind: itemKind,
      id,
      title,
      targetPubPath: targetMatch ? targetMatch[1] : null,
      prompt: promptMatch[1].trim(),
    });
  }
  return items;
}

function findExisting(dir, id) {
  if (!fs.existsSync(dir)) return null;
  for (const ext of ['.wav', '.mp3', '.m4a', '.ogg', '.flac']) {
    const p = path.join(dir, `${id}${ext}`);
    if (fs.existsSync(p) && fs.statSync(p).size > 4096) return p;
  }
  return null;
}

async function main() {
  const mdText = fs.readFileSync(DOC_PATH, 'utf8');
  const allItems = parsePromptsDoc(mdText);
  const filtered = allItems
    .filter((it) => kind === 'all' || it.kind === kind)
    .slice(0, limit);

  console.log(`解析 ${DOC_PATH} 完成：总条目 ${allItems.length}（BGM ${allItems.filter((x) => x.kind === 'bgm').length} / SFX ${allItems.filter((x) => x.kind === 'sfx').length}），本次筛选 (${kind})：${filtered.length} 条`);

  const bin = resolveGeminiBin();
  if (dryRun) {
    for (const it of filtered.slice(0, 3)) {
      const outDir = path.join(OUT_BASE, it.kind);
      const outPrefix = path.join(outDir, `${it.id}.mp3`);
      console.log(`\n[DRY-RUN] ${it.code} (${it.id}) -> ${outPrefix}`);
      console.log(`  CMD: ${bin} music "<prompt ${it.prompt.length} chars>" -m ${model} --out ${outPrefix}`);
      console.log(`  PROMPT HEAD: ${it.prompt.slice(0, 140)}...`);
    }
    try {
      const { stdout } = await execFileAsync(bin, ['music', filtered[0].prompt, '-m', model, '--out', path.join(OUT_BASE, filtered[0].kind, `${filtered[0].id}.mp3`), '--dry-run']);
      if (stdout.trim()) console.log('[CLI --dry-run stdout]', stdout.trim());
    } catch (err) {
      if (err.stderr) console.log('[CLI --dry-run preview]', String(err.stderr).trim().split('\n').slice(0, 6).join('\n'));
    }
    return;
  }

  // Verify auth before starting batch
  try {
    const { stdout } = await execFileAsync(bin, ['whoami', '-o', 'json']);
    const who = JSON.parse(stdout);
    const hasKey = who?.credentials?.['api-key']?.source !== 'unset' || who?.credentials?.['access-token']?.source !== 'unset';
    if (!hasKey) {
      console.error('错误：gemini-api 尚未配置凭据。请先在终端运行：gemini-api configure --api-key "<你的 Google AI Studio Key>"');
      process.exit(3);
    }
  } catch (err) {
    console.error('错误：无法验证 gemini-api 认证状态：', err.message);
    process.exit(3);
  }

  const queue = [...filtered];
  let ok = 0;
  let skipped = 0;
  let failed = 0;

  async function worker(wid) {
    while (queue.length) {
      const it = queue.shift();
      const outDir = path.join(OUT_BASE, it.kind);
      fs.mkdirSync(outDir, { recursive: true });
      const existing = findExisting(outDir, it.id);
      if (existing) {
        skipped += 1;
        console.log(`[W${wid}] SKIP ${it.code} ${it.id} (已存在 ${path.basename(existing)})`);
        continue;
      }
      const outTarget = path.join(outDir, `${it.id}.mp3`);
      try {
        const { stdout } = await execFileAsync(bin, ['music', it.prompt, '-m', model, '--out', outTarget, '-o', 'json'], {
          maxBuffer: 4 * 1024 * 1024,
        });
        ok += 1;
        console.log(`[W${wid}] OK   ${it.code} ${it.id}: ${stdout.trim()}`);
      } catch (err) {
        failed += 1;
        console.error(`[W${wid}] FAIL ${it.code} ${it.id}: ${err.stderr || err.message}`);
      }
    }
  }

  await Promise.all(Array.from({ length: conc }, (_, i) => worker(i + 1)));
  console.log(`\n完成统计：成功 ${ok} / 跳过 ${skipped} / 失败 ${failed}`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
