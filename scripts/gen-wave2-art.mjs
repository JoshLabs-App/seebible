#!/usr/bin/env node
/**
 * Wave 2 全量生图并发脚本：调用 `gemini-api image -m gemini-nano-banana-2.1`
 * 读取 assets-source/sprint-raw/queue-art-wave2.json (555 张: s1 / s3a / s3b / s3c)
 * 支持 --group s1|s3a|s3b|s3c|all  --concurrency 6  --limit 1000  --dry-run
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW_DIR = path.join(ROOT, 'assets-source/sprint-raw');
const QUEUE_PATH = path.join(RAW_DIR, 'queue-art-wave2.json');
const QA_DIR = path.join(RAW_DIR, '_qa');
const FAIL_PATH = path.join(QA_DIR, 'wave2-art-failures.json');
const MANIFEST_PATH = path.join(RAW_DIR, 'manifest-wave2-art.jsonl');

const args = process.argv.slice(2);
const arg = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
};
const group = arg('--group', 'all');
const conc = Math.max(1, Number(arg('--concurrency', '6')));
const delayMs = Math.max(0, Number(arg('--delay-ms', '0')));
const limit = Number(arg('--limit', '2000'));
const dryRun = args.includes('--dry-run');
const model = 'gemini-nano-banana-2.1';

function resolveBin() {
  const b = path.join(os.homedir(), '.local/bin/gemini-api');
  return fs.existsSync(b) ? b : 'gemini-api';
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isRetryable = (msg) => /\b(429|500|502|503|504|RESOURCE_EXHAUSTED|UNAVAILABLE|DEADLINE_EXCEEDED|ETIMEDOUT|ECONNRESET|timeout)\b/i.test(msg);

async function runOne(bin, item) {
  const targetPng = path.join(RAW_DIR, item.outRel);
  fs.mkdirSync(path.dirname(targetPng), { recursive: true });
  if (fs.existsSync(targetPng) && fs.statSync(targetPng).size > 20480) {
    return { status: 'skipped', item, path: targetPng };
  }

  const tmpJpg = targetPng.replace(/\.png$/, '.__tmp.jpg');
  const cmdArgs = [
    'image',
    item.prompt,
    '-m',
    model,
    '--aspect-ratio',
    item.aspect,
    '--image-size',
    item.size,
    '--output-mime-type',
    'image/jpeg',
    '--out',
    tmpJpg,
    '-o',
    'json',
  ];

  const backoffs = [4000, 10000];
  let lastErr = '';
  for (let attempt = 0; attempt <= backoffs.length; attempt += 1) {
    try {
      await execFileAsync(bin, cmdArgs, { maxBuffer: 4 * 1024 * 1024, timeout: 150000 });
      if (!fs.existsSync(tmpJpg) || fs.statSync(tmpJpg).size <= 10240) {
        throw new Error(`临时文件缺失或过小: ${tmpJpg}`);
      }
      await execFileAsync('sips', ['-s', 'format', 'png', tmpJpg, '--out', targetPng], {
        maxBuffer: 1024 * 1024,
        timeout: 30000,
      });
      try { fs.unlinkSync(tmpJpg); } catch {}
      if (!fs.existsSync(targetPng) || fs.statSync(targetPng).size <= 20480) {
        throw new Error(`PNG 转换后过小: ${targetPng}`);
      }
      return { status: 'ok', item, path: targetPng, bytes: fs.statSync(targetPng).size };
    } catch (err) {
      try { if (fs.existsSync(tmpJpg)) fs.unlinkSync(tmpJpg); } catch {}
      lastErr = String(err.stderr || err.stdout || err.message || err);
      if (attempt < backoffs.length && isRetryable(lastErr)) {
        await sleep(backoffs[attempt]);
        continue;
      }
      break;
    }
  }
  return { status: 'failed', item, error: lastErr.slice(0, 500) };
}

async function main() {
  const q = JSON.parse(fs.readFileSync(QUEUE_PATH, 'utf8'));
  const items = (q.items || [])
    .filter((it) => group === 'all' || it.group === group)
    .slice(0, limit);

  console.log(`Wave 2 美术启动：group=${group} model=${model} conc=${conc} 目标=${items.length} 张`);
  if (dryRun) {
    for (const g of ['s1', 's3a', 's3b', 's3c']) {
      const sample = items.find((x) => x.group === g);
      if (sample) console.log(`[DRY-RUN ${g}] ${sample.aspect} ${sample.size} -> ${sample.outRel}\n  ${sample.prompt.slice(0, 140)}...`);
    }
    return;
  }

  const bin = resolveBin();
  const queue = [...items];
  let ok = 0, skipped = 0, failed = 0, consecutiveErr = 0, aborted = false;
  const failures = [];
  const manifestLines = [];

  async function worker(wid) {
    while (queue.length && !aborted) {
      const it = queue.shift();
      const res = await runOne(bin, it);
      if (res.status === 'skipped') {
        skipped += 1;
        console.log(`[I-W${wid}] SKIP ${it.group} ${it.outRel}`);
      } else if (res.status === 'ok') {
        ok += 1;
        consecutiveErr = 0;
        console.log(`[I-W${wid}] OK   ${it.group} ${it.aspect}/${it.size} ${it.outRel} (${(res.bytes / 1024).toFixed(0)} KB) [${ok + skipped}/${items.length}]`);
        manifestLines.push(JSON.stringify({ ts: new Date().toISOString(), id: it.id, group: it.group, aspect: it.aspect, size: it.size, bytes: res.bytes, outRel: it.outRel }));
        if (delayMs > 0) await sleep(delayMs);
      } else {
        failed += 1;
        consecutiveErr += 1;
        failures.push({ id: it.id, group: it.group, outRel: it.outRel, error: res.error });
        console.error(`[I-W${wid}] FAIL ${it.group} ${it.outRel}: ${res.error.replace(/\s+/g, ' ').slice(0, 180)}`);
        if (consecutiveErr >= 10) {
          aborted = true;
          console.error('[I-ABORT] 生图连续失败达 10 张，熔断中止！');
          break;
        }
      }
    }
  }

  await Promise.all(Array.from({ length: conc }, (_, i) => worker(i + 1)));
  if (manifestLines.length) fs.appendFileSync(MANIFEST_PATH, manifestLines.join('\n') + '\n');
  fs.mkdirSync(QA_DIR, { recursive: true });
  fs.writeFileSync(FAIL_PATH, JSON.stringify({ ts: new Date().toISOString(), group, ok, skipped, failed, aborted, failures }, null, 2));
  console.log(`\nWave 2 美术统计：成功 ${ok} / 跳过 ${skipped} / 失败 ${failed}${aborted ? ' (已熔断)' : ''}`);
  if (failed > 0 || aborted) process.exit(1);
}

main().catch((e) => { console.error(e); process.exit(1); });
