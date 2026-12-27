#!/usr/bin/env node
/**
 * Wave 2 全量音频升维并发脚本：调用 `gemini-api music -m lyria-3.5`
 * 读取 assets-source/sprint-raw/queue-audio-wave2.json (118 条)
 * 输出 assets-source/sprint-raw/audio-hd/wave2/<subDir>/<id>.mp3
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
const QUEUE_PATH = path.join(RAW_DIR, 'queue-audio-wave2.json');
const OUT_BASE = path.join(RAW_DIR, 'audio-hd/wave2');
const QA_DIR = path.join(RAW_DIR, '_qa');
const FAIL_PATH = path.join(QA_DIR, 'wave2-audio-failures.json');
const MANIFEST_PATH = path.join(RAW_DIR, 'manifest-wave2-audio.jsonl');

const args = process.argv.slice(2);
const arg = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
};
const conc = Math.max(1, Number(arg('--concurrency', '4')));
const delayMs = Math.max(0, Number(arg('--delay-ms', '0')));
const limit = Number(arg('--limit', '1000'));
const dryRun = args.includes('--dry-run');
const model = 'lyria-3.5';

function resolveBin() {
  const b = path.join(os.homedir(), '.local/bin/gemini-api');
  return fs.existsSync(b) ? b : 'gemini-api';
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isRetryable = (msg) => /\b(429|500|502|503|504|RESOURCE_EXHAUSTED|UNAVAILABLE|DEADLINE_EXCEEDED|ETIMEDOUT|ECONNRESET|timeout)\b/i.test(msg);
const isRecitation = (msg) => /\b(recitation|copyright|safety)\b/i.test(msg);

async function runOne(bin, item) {
  const outDir = path.join(OUT_BASE, item.subDir);
  fs.mkdirSync(outDir, { recursive: true });
  const target = path.join(outDir, `${item.id}.mp3`);

  if (fs.existsSync(target) && fs.statSync(target).size > 4096) {
    return { status: 'skipped', item, path: target };
  }

  let prompt = item.prompt;
  let recitationRetried = false;
  const backoffs = [4000, 10000];
  let retryIdx = 0;

  while (true) {
    try {
      const { stdout } = await execFileAsync(
        bin,
        ['music', prompt, '-m', model, '--out', target, '-o', 'json'],
        { maxBuffer: 4 * 1024 * 1024, timeout: 150000 },
      );
      if (!fs.existsSync(target) || fs.statSync(target).size <= 4096) {
        throw new Error(`音频文件过小或缺失: ${target}`);
      }
      return { status: 'ok', item, path: target, bytes: fs.statSync(target).size, meta: stdout.trim() };
    } catch (err) {
      const msg = String(err.stderr || err.stdout || err.message || err);
      if (isRecitation(msg) && !recitationRetried) {
        recitationRetried = true;
        prompt = item.subDir === 'bgm'
          ? `75-second gentle original acoustic Near Eastern chamber instrumental (${item.id.replace(/_/g, ' ')}), warm kinnor harp and strings, completely original composition, no lyrics, no vocals.`
          : `11-second original realistic natural sound effect (${item.id.replace(/_/g, ' ')}), pure outdoor acoustic texture, no music, no voices, no copyrighted elements.`;
        continue;
      }
      if (retryIdx < backoffs.length && isRetryable(msg)) {
        await sleep(backoffs[retryIdx++]);
        continue;
      }
      return { status: 'failed', item, error: msg.slice(0, 500) };
    }
  }
}

async function main() {
  const q = JSON.parse(fs.readFileSync(QUEUE_PATH, 'utf8'));
  const items = (q.items || []).slice(0, limit);
  console.log(`Wave 2 音频启动：model=${model} conc=${conc} 目标=${items.length} 条`);

  if (dryRun) {
    for (const it of items.slice(0, 4)) {
      console.log(`[DRY-RUN] ${it.subDir}/${it.id} -> ${it.targetPublicPath}\n  ${it.prompt.slice(0, 140)}...`);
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
        console.log(`[A-W${wid}] SKIP ${it.subDir}/${it.id}`);
      } else if (res.status === 'ok') {
        ok += 1;
        consecutiveErr = 0;
        console.log(`[A-W${wid}] OK   ${it.subDir}/${it.id} (${(res.bytes / 1024).toFixed(0)} KB) [${ok + skipped}/${items.length}]`);
        manifestLines.push(JSON.stringify({ ts: new Date().toISOString(), id: it.id, subDir: it.subDir, bytes: res.bytes, path: path.relative(ROOT, res.path) }));
        if (delayMs > 0) await sleep(delayMs);
      } else {
        failed += 1;
        consecutiveErr += 1;
        failures.push({ id: it.id, subDir: it.subDir, error: res.error });
        console.error(`[A-W${wid}] FAIL ${it.subDir}/${it.id}: ${res.error.replace(/\s+/g, ' ').slice(0, 180)}`);
        if (consecutiveErr >= 10) {
          aborted = true;
          console.error('[A-ABORT] 音频连续失败达 10 条，熔断中止！');
          break;
        }
      }
    }
  }

  await Promise.all(Array.from({ length: conc }, (_, i) => worker(i + 1)));
  if (manifestLines.length) fs.appendFileSync(MANIFEST_PATH, manifestLines.join('\n') + '\n');
  fs.mkdirSync(QA_DIR, { recursive: true });
  fs.writeFileSync(FAIL_PATH, JSON.stringify({ ts: new Date().toISOString(), ok, skipped, failed, aborted, failures }, null, 2));
  console.log(`\nWave 2 音频统计：成功 ${ok} / 跳过 ${skipped} / 失败 ${failed}${aborted ? ' (已熔断)' : ''}`);
  if (failed > 0 || aborted) process.exit(1);
}

main().catch((e) => { console.error(e); process.exit(1); });
