#!/usr/bin/env node
/**
 * 按 assets-manifest.json 从 R2 拉回大文件到原路径，并校验 SHA-256。
 * 大文件不进 Git（见 docs/assets-r2.md），本地/构建需要时跑这个脚本还原。
 * 格式沿用 AskBible 的同名脚本；本仓有 8 千多文件，与原版两点不同：
 * 1. 下载改并发（默认 24），冷启动才真正下载；
 * 2. 本地状态文件 .assets-fetch-state.json（已 gitignore）记录上次拉回的
 *    大小/修改时间/哈希，文件没动过就免哈希快速跳过（全量哈希要几十秒）；
 *    本地文件被改过（比如刚重新生成的图、还没上传更新清单）时绝不覆盖，
 *    只警告——先按 docs/assets-r2.md 的流程上传并更新清单。
 *
 * 用法：
 *   node scripts/fetch-assets.mjs                  拉全部（本地已有且一致则跳过）
 *   node scripts/fetch-assets.mjs --batch public-sprites
 *   node scripts/fetch-assets.mjs --check          只校验本地文件（全量哈希），不下载
 *   node scripts/fetch-assets.mjs --concurrency 8  限制并发下载数
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = path.join(root, "assets-manifest.json");
const statePath = path.join(root, ".assets-fetch-state.json");
const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const batchIdx = args.indexOf("--batch");
const batch = batchIdx >= 0 ? args[batchIdx + 1] : null;
const concIdx = args.indexOf("--concurrency");
const concurrency = Math.max(1, Math.min(64, Number(concIdx >= 0 ? args[concIdx + 1] : 24) || 24));

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const publicBase = String(manifest.publicBase || "").replace(/\/+$/, "");
let assets = manifest.assets || [];
if (batch) assets = assets.filter((a) => a.batch === batch);
if (assets.length === 0) {
  console.error(`[fetch-assets] 没有匹配的资产（batch=${batch || "全部"}）`);
  process.exit(1);
}
let state = {};
try {
  state = JSON.parse(fs.readFileSync(statePath, "utf8"));
} catch {
  state = {};
}

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}
function remember(asset, dest) {
  const st = fs.statSync(dest);
  state[asset.path] = { size: st.size, mtimeMs: Math.round(st.mtimeMs), sha256: asset.sha256 };
}

let ok = 0;
let skipped = 0;
const failed = [];
const locallyModified = [];
const todo = [];
for (const asset of assets) {
  const dest = path.join(root, asset.path);
  if (fs.existsSync(dest)) {
    const st = fs.statSync(dest);
    const rec = state[asset.path];
    if (!checkOnly && rec && rec.sha256 === asset.sha256 && rec.size === st.size && rec.mtimeMs === Math.round(st.mtimeMs)) {
      skipped += 1;
      continue;
    }
    if (st.size === asset.size && sha256(fs.readFileSync(dest)) === asset.sha256) {
      skipped += 1;
      remember(asset, dest);
      continue;
    }
    // 本地文件与清单不一致：若它正是上次拉回的旧版（状态记录对得上），可安全更新；
    // 否则视为本地改动（新生成的图还没上传），绝不覆盖。
    const isOldFetchedCopy =
      rec && rec.sha256 !== asset.sha256 && rec.size === st.size && rec.mtimeMs === Math.round(st.mtimeMs);
    if (!isOldFetchedCopy) {
      if (checkOnly) failed.push(`${asset.path}（本地缺失或哈希不一致）`);
      else locallyModified.push(asset.path);
      continue;
    }
  } else if (checkOnly) {
    failed.push(`${asset.path}（本地缺失或哈希不一致）`);
    continue;
  }
  todo.push(asset);
}

async function fetchOne(asset) {
  const url = `${publicBase}/${asset.r2Key.split("/").map(encodeURIComponent).join("/")}`;
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length !== asset.size) throw new Error(`大小不一致 ${buf.length} != ${asset.size}`);
      if (sha256(buf) !== asset.sha256) throw new Error("SHA-256 不一致");
      const dest = path.join(root, asset.path);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, buf);
      remember(asset, dest);
      return;
    } catch (err) {
      lastErr = err;
      if (attempt < 2) await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
    }
  }
  throw lastErr;
}

let cursor = 0;
async function worker() {
  while (cursor < todo.length) {
    const asset = todo[cursor];
    cursor += 1;
    try {
      await fetchOne(asset);
      ok += 1;
      if (ok % 1000 === 0) console.log(`[fetch-assets] 已拉取 ${ok}/${todo.length}`);
    } catch (err) {
      failed.push(`${asset.path}（${err.message}）`);
    }
  }
}
await Promise.all(Array.from({ length: Math.min(concurrency, todo.length || 1) }, worker));

if (!checkOnly) {
  try {
    fs.writeFileSync(statePath, JSON.stringify(state));
  } catch {
    // 状态文件写不进去只影响下次速度，不影响本次结果
  }
}
console.log(
  `[fetch-assets] 完成：拉取 ${ok}，本地已一致跳过 ${skipped}，本地改动未覆盖 ${locallyModified.length}，失败 ${failed.length}，共 ${assets.length}`,
);
for (const p of locallyModified.slice(0, 20)) {
  console.warn(`[fetch-assets] ⚠ 本地文件与清单不一致，未覆盖：${p}（新图请先上传并更新清单，见 docs/assets-r2.md）`);
}
if (locallyModified.length > 20) console.warn(`[fetch-assets] ⚠ …其余 ${locallyModified.length - 20} 个本地改动未列出`);
if (failed.length > 0) {
  for (const f of failed.slice(0, 50)) console.error(`[fetch-assets] ✗ ${f}`);
  if (failed.length > 50) console.error(`[fetch-assets] ✗ …其余 ${failed.length - 50} 个失败未列出`);
  process.exit(1);
}
