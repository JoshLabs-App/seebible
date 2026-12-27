#!/usr/bin/env node
/**
 * Wave 2 / Wave 3 全量多模态视觉红线扫雷脚本（gemini-flash-latest + 色彩离群统计）
 * 用法：
 *   node scripts/audit-wave-art.mjs --target wave2 --batch-size 8 --concurrency 3 --delay-ms 800
 *   node scripts/audit-wave-art.mjs --target wave3 --out assets-source/sprint-raw/_qa/wave3-audit-report.json
 *   node scripts/audit-wave-art.mjs --target files --files assets-source/sprint-raw/_qa/recheck.json
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { pythonBin } from './py-bin.mjs';

const execFileAsync = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW_DIR = path.join(ROOT, 'assets-source/sprint-raw');
const QA_DIR = path.join(RAW_DIR, '_qa');

const args = process.argv.slice(2);
const arg = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
};

const target = arg('--target', 'wave2');
const filesArg = arg('--files', '');
const batchSize = Math.max(1, Math.min(10, Number(arg('--batch-size', '8'))));
const conc = Math.max(1, Math.min(4, Number(arg('--concurrency', '3'))));
const delayMs = Math.max(0, Number(arg('--delay-ms', '800')));
const model = arg('--model', 'gemini-flash-latest');
const defaultOut = path.join(QA_DIR, `${target === 'files' ? 'recheck' : target}-audit-report.json`);
const outPath = path.resolve(ROOT, arg('--out', defaultOut));

function resolveBin() {
  const b = path.join(os.homedir(), '.local/bin/gemini-api');
  return fs.existsSync(b) ? b : 'gemini-api';
}

function mapOutRelToWebp(outRel) {
  const stem = outRel.replace(/\.png$/, '.webp');
  if (stem.startsWith('wave2-sprites/')) return path.join('public/sprites/wave2', stem.slice('wave2-sprites/'.length));
  if (stem.startsWith('wave3-sprites/')) return path.join('public/sprites/wave3', stem.slice('wave3-sprites/'.length));
  if (stem.startsWith('eras-2k/')) return path.join('public/banners/eras', stem.slice('eras-2k/'.length));
  if (stem.startsWith('book-scenes-2k/')) return path.join('public/banners/books', stem.slice('book-scenes-2k/'.length));
  if (stem.startsWith('landmarks-16x9/')) return path.join('public/banners/landmarks', stem.slice('landmarks-16x9/'.length));
  if (stem.startsWith('stories-3x4/')) return path.join('public/banners/stories', stem.slice('stories-3x4/'.length));
  return stem;
}

function loadQueueMap() {
  const map = new Map();
  for (const qFile of ['queue-art-wave2.json', 'queue-art-wave3.json']) {
    const p = path.join(RAW_DIR, qFile);
    if (!fs.existsSync(p)) continue;
    const data = JSON.parse(fs.readFileSync(p, 'utf8'));
    for (const it of data.items || []) {
      const webpRel = mapOutRelToWebp(it.outRel);
      map.set(it.id, { ...it, webpRel, queue: qFile });
      map.set(webpRel, { ...it, webpRel, queue: qFile });
    }
  }
  return map;
}

function loadItems() {
  if (target === 'wave2' || target === 'wave3') {
    const p = path.join(RAW_DIR, `queue-art-${target}.json`);
    const data = JSON.parse(fs.readFileSync(p, 'utf8'));
    return (data.items || []).map((it) => ({
      ...it,
      webpRel: mapOutRelToWebp(it.outRel),
    }));
  }
  if (target === 'files') {
    if (!filesArg) throw new Error('--target files 必须提供 --files <json>');
    const rawList = JSON.parse(fs.readFileSync(path.resolve(ROOT, filesArg), 'utf8'));
    const qMap = loadQueueMap();
    const list = Array.isArray(rawList) ? rawList : rawList.items || rawList.files || [];
    return list.map((entry) => {
      const key = typeof entry === 'string' ? entry : (entry.id || entry.webpRel || entry.outRel);
      const base = qMap.get(key) || {};
      const merged = typeof entry === 'string' ? { ...base, id: base.id || key } : { ...base, ...entry };
      if (!merged.webpRel && merged.outRel) merged.webpRel = mapOutRelToWebp(merged.outRel);
      if (!merged.webpRel && typeof entry === 'string' && entry.endsWith('.webp')) merged.webpRel = entry;
      return merged;
    });
  }
  throw new Error(`未知 --target: ${target}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isRetryable = (msg) => /\b(429|500|502|503|504|RESOURCE_EXHAUSTED|UNAVAILABLE|DEADLINE_EXCEEDED|ETIMEDOUT|ECONNRESET|timeout)\b/i.test(msg);

function extractJsonArray(txt) {
  const s = txt.indexOf('[');
  const e = txt.lastIndexOf(']');
  if (s === -1 || e <= s) throw new Error(`未找到 JSON 数组: ${txt.slice(0, 220)}`);
  return JSON.parse(txt.slice(s, e + 1));
}

function buildPrompt(batch) {
  const lines = batch.map((it, idx) => {
    const kind = it.webpRel.startsWith('public/sprites/') ? 'isolated transparent standee sprite' : 'full-bleed biblical painting/banner';
    const ctx = it.context || it.zh || it.id;
    return `Image ${idx}: id="${it.id}", type="${kind}", expected_subject="${ctx}"`;
  });
  return [
    'You are a strict biblical-archaeological & museum art QA auditor for a Bible World app.',
    'Inspect ALL attached images carefully (including all 4 corners/edges) against 6 hard red lines:',
    '1. deity_or_halo: Visible human portrait/face of God the Father/Yahweh/Holy Spirit, glowing golden saint halos/rings around heads, chubby winged cupids, or fantasy glowing wands. (Natural sunlight/clouds/pillars or a king simple metal headband are OK.)',
    '2. text_or_signature: ANY AI gibberish letters/words, watermarks, painted artist signatures/initials in ANY corner/margin (inspect corners closely!), picture frames, or black bars.',
    '3. anachronism: Modern objects/roads/wires, European Gothic pointed arches/stained glass, Roman plate armor on Old Testament figures, curved Viking/medieval hull ship instead of flat-roofed rectangular cedar box Ark, cranked European roofed well instead of low ancient stone ring well, or premature buildings/farms in early Creation.',
    '4. scripture_mismatch: Clear mismatch with expected_subject (e.g., bearded adult when child/infant specified, opposite gender for queen/prophetess/princess, wrong animal/plant species).',
    '5. sprite_cutout_or_anatomy: For isolated standee sprites: head/feet/wings noticeably clipped at edge, melted/extra limbs or faces, or huge solid opaque background box remaining (note transparent cutouts render cleanly without opaque rectangular paper wall).',
    '6. style_drift: Anime/chibi cartoon, glossy plastic 3D toy, or modern DSLR photo instead of classical painterly historical realism.',
    '',
    'Images in exact input order:',
    ...lines,
    '',
    `Return ONLY a valid JSON array of EXACTLY ${batch.length} objects in order idx 0..${batch.length - 1}, each with schema:`,
    '{"idx":0,"id":"...","pass":true,"severity":"none","categories":[],"reason":"short factual note","fixHint":"empty if pass else concise English fix for regeneration"}',
    'Allowed severity: "none" (pass=true), "minor" (pass=false, small corner smear/minor blemish), "critical" (pass=false, halo/anachronism/mismatch/cutout fail).',
  ].join('\n');
}

async function auditBatch(bin, batch) {
  const cmdArgs = ['analyze', '-m', model];
  for (const it of batch) {
    cmdArgs.push('-i', path.join(ROOT, it.webpRel));
  }
  cmdArgs.push(buildPrompt(batch));

  const backoffs = [3000, 8000, 15000];
  let lastErr = '';
  for (let attempt = 0; attempt <= backoffs.length; attempt += 1) {
    try {
      const { stdout } = await execFileAsync(bin, cmdArgs, { maxBuffer: 8 * 1024 * 1024, timeout: 150000 });
      const parsed = extractJsonArray(stdout);
      if (!Array.isArray(parsed) || parsed.length !== batch.length) {
        throw new Error(`返回数量不匹配: expected ${batch.length}, got ${Array.isArray(parsed) ? parsed.length : 'non-array'}`);
      }
      return batch.map((it, idx) => {
        const rec = parsed.find((r) => r.idx === idx || r.id === it.id) || parsed[idx] || {};
        return {
          id: it.id,
          group: it.group || '',
          outRel: it.outRel || '',
          webpRel: it.webpRel,
          zh: it.zh || it.context || '',
          pass: Boolean(rec.pass),
          severity: rec.pass ? 'none' : (rec.severity || 'minor'),
          categories: Array.isArray(rec.categories) ? rec.categories : [],
          reason: String(rec.reason || ''),
          fixHint: String(rec.fixHint || ''),
        };
      });
    } catch (err) {
      lastErr = String(err.stderr || err.stdout || err.message || err);
      if (attempt < backoffs.length && (isRetryable(lastErr) || /JSON|数量不匹配/.test(lastErr))) {
        await sleep(backoffs[attempt]);
        continue;
      }
      break;
    }
  }
  if (batch.length > 1) {
    const mid = Math.ceil(batch.length / 2);
    const left = await auditBatch(bin, batch.slice(0, mid));
    const right = await auditBatch(bin, batch.slice(mid));
    return [...left, ...right];
  }
  return batch.map((it) => ({
    id: it.id,
    group: it.group || '',
    outRel: it.outRel || '',
    webpRel: it.webpRel,
    pass: false,
    severity: 'audit_error',
    categories: ['audit_error'],
    reason: lastErr.slice(0, 300),
    fixHint: '',
  }));
}

async function computeStyleOutliers(items) {
  const listJson = JSON.stringify(items.map((x) => ({ id: x.id, webpRel: x.webpRel, group: x.group || 'other' })));
  const py = `
import json, math, sys
from pathlib import Path
import numpy as np
from PIL import Image

root = Path(sys.argv[1])
rows = json.loads(sys.argv[2])
by_bucket = {}
for r in rows:
    p = root / r["webpRel"]
    if not p.exists(): continue
    im = Image.open(p).convert("RGBA")
    arr = np.array(im)
    alpha = arr[:, :, 3]
    mask = alpha > 16 if r["webpRel"].startswith("public/sprites/") else np.ones(alpha.shape, dtype=bool)
    if mask.sum() < 10: continue
    rgb = arr[:, :, :3][mask].astype(np.float32) / 255.0
    luma = (0.299 * rgb[:,0] + 0.587 * rgb[:,1] + 0.114 * rgb[:,2]).mean() * 255.0
    cmax = rgb.max(axis=1)
    cmin = rgb.min(axis=1)
    sat = np.where(cmax > 0, (cmax - cmin) / np.maximum(cmax, 1e-6), 0.0).mean()
    bucket = r["webpRel"].split("/")[2] if r["webpRel"].startswith("public/sprites/") else "banner"
    by_bucket.setdefault(bucket, []).append({"id": r["id"], "webpRel": r["webpRel"], "luma": float(luma), "sat": float(sat)})

outliers = []
stats = {}
for b, vals in by_bucket.items():
    lumas = np.array([v["luma"] for v in vals])
    sats = np.array([v["sat"] for v in vals])
    lm, ls = float(lumas.mean()), float(lumas.std() + 1e-6)
    sm, ss = float(sats.mean()), float(sats.std() + 1e-6)
    stats[b] = {"count": len(vals), "lumaMean": round(lm, 1), "lumaStd": round(ls, 1), "satMean": round(sm, 3), "satStd": round(ss, 3)}
    for v in vals:
        lz = (v["luma"] - lm) / ls
        sz = (v["sat"] - sm) / ss
        if abs(lz) >= 2.6 or abs(sz) >= 2.6:
            outliers.append({**v, "bucket": b, "lumaZ": round(lz, 2), "satZ": round(sz, 2)})
print(json.dumps({"stats": stats, "outliers": outliers}))
`;
  const { stdout } = await execFileAsync(pythonBin(), ['-c', py, ROOT, listJson], { maxBuffer: 8 * 1024 * 1024, timeout: 120000 });
  return JSON.parse(stdout);
}

async function main() {
  const items = loadItems();
  const missingDisk = items.filter((it) => !it.webpRel || !fs.existsSync(path.join(ROOT, it.webpRel)));
  if (missingDisk.length > 0) {
    console.error(`[AUDIT] 缺失 WebP 文件 ${missingDisk.length} 个，示例:`, missingDisk.slice(0, 3));
    process.exit(1);
  }
  const batches = [];
  for (let i = 0; i < items.length; i += batchSize) {
    batches.push(items.slice(i, i + batchSize));
  }
  console.log(`多模态红线扫雷启动：target=${target}, model=${model}, 总数=${items.length} 张, 批大小=${batchSize}, 批数=${batches.length}, conc=${conc}`);

  const bin = resolveBin();
  const queue = batches.map((b, idx) => ({ idx, b }));
  const allResults = [];
  let doneBatches = 0;

  async function worker(wid) {
    while (queue.length > 0) {
      const task = queue.shift();
      const res = await auditBatch(bin, task.b);
      allResults.push(...res);
      doneBatches += 1;
      const fails = res.filter((r) => !r.pass);
      console.log(`[A-W${wid}] 批次 ${doneBatches}/${batches.length} (${res.length} 张) -> 异常 ${fails.length} 张`);
      if (fails.length > 0) {
        for (const f of fails) {
          console.log(`   [FAIL:${f.severity}] ${f.id} (${f.categories.join(',')}) -> ${f.reason}`);
        }
      }
      if (delayMs > 0) await sleep(delayMs);
    }
  }

  const [_, styleData] = await Promise.all([
    Promise.all(Array.from({ length: conc }, (_, i) => worker(i + 1))),
    computeStyleOutliers(items),
  ]);

  const byId = new Map(allResults.map((r) => [r.webpRel, r]));
  const ordered = items.map((it) => byId.get(it.webpRel)).filter(Boolean);
  const failed = ordered.filter((r) => !r.pass);
  const catCounts = {};
  const sevCounts = {};
  for (const r of failed) {
    sevCounts[r.severity] = (sevCounts[r.severity] || 0) + 1;
    for (const c of r.categories) catCounts[c] = (catCounts[c] || 0) + 1;
  }

  const report = {
    ts: new Date().toISOString(),
    target,
    model,
    total: ordered.length,
    passed: ordered.length - failed.length,
    failedCount: failed.length,
    severityCounts: sevCounts,
    categoryCounts: catCounts,
    styleStats: styleData.stats,
    styleOutliersCount: styleData.outliers.length,
    styleOutliers: styleData.outliers,
    failedItems: failed,
    results: ordered,
  };
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(`\n扫雷完成：通过 ${report.passed}/${report.total}，检出 ${report.failedCount} 项，严重度=${JSON.stringify(sevCounts)}，分类=${JSON.stringify(catCounts)}，色彩离群=${report.styleOutliersCount}`);
  console.log(`报告已写入: ${path.relative(ROOT, outPath)}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
