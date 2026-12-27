#!/usr/bin/env node
/**
 * Wave 3 经文溯源立牌生图脚本（支持 --ids / --sample N / --concurrency / --delay-ms / --overwrite）
 * 读取 assets-source/sprint-raw/queue-art-wave3.json (330 项)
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
const QUEUE_PATH = path.join(RAW_DIR, 'queue-art-wave3.json');
const QA_DIR = path.join(RAW_DIR, '_qa');
const FAIL_PATH = path.join(QA_DIR, 'wave3-art-failures.json');
const MANIFEST_PATH = path.join(RAW_DIR, 'manifest-wave3-art.jsonl');

const args = process.argv.slice(2);
const arg = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
};

const idsArg = arg('--ids', '');
const filesArg = arg('--files', '');
const sampleN = Number(arg('--sample', '0'));
const conc = Math.max(1, Number(arg('--concurrency', '2')));
const delayMs = Math.max(0, Number(arg('--delay-ms', '3500')));
const overwrite = args.includes('--overwrite');
const model = arg('--model', 'gemini-nano-banana-2.1');

function resolveBin() {
  const b = path.join(os.homedir(), '.local/bin/gemini-api');
  return fs.existsSync(b) ? b : 'gemini-api';
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isRetryable = (msg) =>
  !/requests per day/i.test(msg) &&
  /\b(429|500|502|503|504|RESOURCE_EXHAUSTED|UNAVAILABLE|DEADLINE_EXCEEDED|ETIMEDOUT|ECONNRESET|timeout)\b/i.test(msg);

async function runOne(bin, item) {
  const targetPng = path.join(RAW_DIR, item.outRel);
  fs.mkdirSync(path.dirname(targetPng), { recursive: true });
  if (!overwrite && fs.existsSync(targetPng) && fs.statSync(targetPng).size > 20480) {
    return { status: 'skipped', item, path: targetPng };
  }

  const is25Flash = model === 'gemini-2.5-flash-image';
  const tmpOut = is25Flash
    ? targetPng.replace(/\.png$/, '.__tmp.png')
    : targetPng.replace(/\.png$/, '.__tmp.jpg');
  const cmdArgs = [
    'image',
    item.prompt,
    '-m',
    model,
    '--aspect-ratio',
    item.aspect || '3:4',
  ];
  if (!is25Flash) {
    cmdArgs.push('--image-size', item.size || '1K', '--output-mime-type', 'image/jpeg');
  }
  cmdArgs.push('--out', tmpOut, '-o', 'json');

  const backoffs = [4000, 10000];
  let lastErr = '';
  for (let attempt = 0; attempt <= backoffs.length; attempt += 1) {
    try {
      await execFileAsync(bin, cmdArgs, { maxBuffer: 4 * 1024 * 1024, timeout: 150000 });
      if (!fs.existsSync(tmpOut) || fs.statSync(tmpOut).size <= 10240) {
        throw new Error(`临时文件缺失或过小: ${tmpOut}`);
      }
      await execFileAsync('sips', ['-s', 'format', 'png', tmpOut, '--out', targetPng], {
        maxBuffer: 1024 * 1024,
        timeout: 30000,
      });
      try { fs.unlinkSync(tmpOut); } catch {}
      if (!fs.existsSync(targetPng) || fs.statSync(targetPng).size <= 20480) {
        throw new Error(`PNG 转换后过小: ${targetPng}`);
      }
      return { status: 'ok', item, path: targetPng, bytes: fs.statSync(targetPng).size };
    } catch (err) {
      try { if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut); } catch {}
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
  let items;
  if (filesArg) {
    const raw = JSON.parse(fs.readFileSync(path.resolve(ROOT, filesArg), 'utf8'));
    items = Array.isArray(raw) ? raw : raw.items || [];
  } else {
    const q = JSON.parse(fs.readFileSync(QUEUE_PATH, 'utf8'));
    items = q.items || [];
    if (idsArg) {
      const wanted = new Set(idsArg.split(',').map((s) => s.trim()).filter(Boolean));
      items = items.filter((it) => wanted.has(it.id));
    } else if (sampleN > 0) {
      items = items.slice(0, sampleN);
    }
  }

  console.log(`Wave 3 美术启动：model=${model} conc=${conc} delay=${delayMs}ms 目标=${items.length} 张`);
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
        console.log(`[W3-${wid}] SKIP ${it.outRel}`);
      } else if (res.status === 'ok') {
        ok += 1;
        consecutiveErr = 0;
        console.log(`[W3-${wid}] OK   ${it.outRel} (${(res.bytes / 1024).toFixed(0)} KB) [${ok + skipped}/${items.length}]`);
        manifestLines.push(JSON.stringify({ ts: new Date().toISOString(), id: it.id, model, stage: it.stage || '', bytes: res.bytes, outRel: it.outRel }));
        if (delayMs > 0) await sleep(delayMs);
      } else {
        failed += 1;
        consecutiveErr += 1;
        failures.push({ id: it.id, outRel: it.outRel, error: res.error });
        console.error(`[W3-${wid}] FAIL ${it.outRel}: ${res.error.replace(/\s+/g, ' ').slice(0, 180)}`);
        if (consecutiveErr >= 10) {
          aborted = true;
          console.error('[W3-ABORT] 生图连续失败达 10 张，熔断中止！');
          break;
        }
      }
    }
  }

  await Promise.all(Array.from({ length: conc }, (_, i) => worker(i + 1)));
  if (manifestLines.length) fs.appendFileSync(MANIFEST_PATH, manifestLines.join('\n') + '\n');
  fs.mkdirSync(QA_DIR, { recursive: true });
  fs.writeFileSync(FAIL_PATH, JSON.stringify({ ts: new Date().toISOString(), ok, skipped, failed, aborted, failures }, null, 2));
  console.log(`\nWave 3 美术统计：成功 ${ok} / 跳过 ${skipped} / 失败 ${failed}${aborted ? ' (已熔断)' : ''}`);
  if (failed > 0 || aborted) process.exit(1);
}

main().catch((e) => { console.error(e); process.exit(1); });
