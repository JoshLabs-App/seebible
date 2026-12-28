#!/usr/bin/env node
/**
 * 按 assets-manifest.json 把本地大文件上传到 Cloudflare R2，并回读校验。
 * 仿 scripts/publish-cosmos-r2.mjs 的 token 读取方式：
 * 环境变量 CLOUDFLARE_API_TOKEN，或 ~/.config/cloudflare/token，
 * 或 ~/Desktop/APP/00/cloudflare/token 文件。绝不打印 token。
 * 格式沿用 AskBible 的同名脚本；本仓文件多，上传改小并发（默认 6），
 * Cloudflare API 有速率上限，大批上传请用 --batch 分批跑。
 *
 * 用法：
 *   node scripts/upload-assets-r2.mjs                  上传清单全部
 *   node scripts/upload-assets-r2.mjs --batch public-sprites
 *   node scripts/upload-assets-r2.mjs --dry-run        只核对本地文件与清单，不上传
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || "652050e08d4a384c7cbe975ea02fb52c";
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const batchIdx = args.indexOf("--batch");
const batch = batchIdx >= 0 ? args[batchIdx + 1] : null;
const concIdx = args.indexOf("--concurrency");
const concurrency = Math.max(1, Math.min(16, Number(concIdx >= 0 ? args[concIdx + 1] : 6) || 6));

const manifest = JSON.parse(fs.readFileSync(path.join(root, "assets-manifest.json"), "utf8"));
const bucket = manifest.bucket;
const publicBase = String(manifest.publicBase || "").replace(/\/+$/, "");
let assets = manifest.assets || [];
if (batch) assets = assets.filter((a) => a.batch === batch);
if (assets.length === 0) {
  console.error(`[upload-assets-r2] 没有匹配的资产（batch=${batch || "全部"}）`);
  process.exit(1);
}

function resolveToken() {
  if (process.env.CLOUDFLARE_API_TOKEN) return process.env.CLOUDFLARE_API_TOKEN.trim();
  for (const tokenPath of [
    path.join(os.homedir(), ".config", "cloudflare", "token"),
    path.join(os.homedir(), "Desktop", "APP", "00", "cloudflare", "token"),
  ]) {
    if (fs.existsSync(tokenPath)) return fs.readFileSync(tokenPath, "utf8").trim();
  }
  return "";
}

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function contentTypeFor(p) {
  if (p.endsWith(".png")) return "image/png";
  if (p.endsWith(".webp")) return "image/webp";
  if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
  if (p.endsWith(".ktx2")) return "image/ktx2";
  if (p.endsWith(".glb")) return "model/gltf-binary";
  if (p.endsWith(".m4a")) return "audio/mp4";
  if (p.endsWith(".mp3")) return "audio/mpeg";
  if (p.endsWith(".mp4")) return "video/mp4";
  if (p.endsWith(".json")) return "application/json; charset=utf-8";
  return "application/octet-stream";
}

const token = dryRun ? "" : resolveToken();
if (!dryRun && !token) {
  console.error("[upload-assets-r2] 缺少 CLOUDFLARE_API_TOKEN（或 ~/.config/cloudflare/token），无法写入 R2");
  process.exit(1);
}

let ok = 0;
const failed = [];
async function uploadOne(asset) {
  const src = path.join(root, asset.path);
  if (!fs.existsSync(src)) throw new Error("本地文件不存在，先跑 npm run assets:fetch");
  const buf = fs.readFileSync(src);
  if (buf.length !== asset.size) throw new Error(`大小与清单不一致 ${buf.length} != ${asset.size}`);
  if (sha256(buf) !== asset.sha256) throw new Error("SHA-256 与清单不一致，文件已改动，先更新清单");
  if (dryRun) return;
  const key = asset.r2Key.split("/").map(encodeURIComponent).join("/");
  const url = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/r2/buckets/${bucket}/objects/${key}`;
  const res = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": contentTypeFor(asset.path),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
    body: buf,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.success) throw new Error(`R2 PUT HTTP ${res.status}`);
  const back = await fetch(`${publicBase}/${key}`);
  if (!back.ok) throw new Error(`回读 HTTP ${back.status}`);
  const got = Buffer.from(await back.arrayBuffer());
  if (sha256(got) !== asset.sha256) throw new Error("回读 SHA-256 不一致");
}

let cursor = 0;
async function worker() {
  while (cursor < assets.length) {
    const asset = assets[cursor];
    cursor += 1;
    try {
      await uploadOne(asset);
      ok += 1;
      if (ok % 500 === 0) console.log(`[upload-assets-r2] 已完成 ${ok}/${assets.length}`);
    } catch (err) {
      failed.push(`${asset.path}（${err.message}）`);
    }
  }
}
await Promise.all(Array.from({ length: Math.min(concurrency, assets.length) }, worker));

console.log(`[upload-assets-r2] 完成：成功 ${ok}，失败 ${failed.length}，共 ${assets.length}`);
if (failed.length > 0) {
  for (const f of failed.slice(0, 50)) console.error(`[upload-assets-r2] ✗ ${f}`);
  if (failed.length > 50) console.error(`[upload-assets-r2] ✗ …其余 ${failed.length - 50} 个失败未列出`);
  process.exit(1);
}
