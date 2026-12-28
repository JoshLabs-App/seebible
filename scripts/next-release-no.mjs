#!/usr/bin/env node
/**
 * U-10 / D-376 / 云端发布：算本次发布编号，只往 stdout 打一个数字，供 SEEBIBLE_RELEASE_NO 注入。
 *
 * 规则：编号 = max(线上 pack-manifest.json 的 releaseNo + 1, 保底号)，保底号 = 400 + git 提交总数（2026-12-12 起算，当时线上 V1010、提交 593，保底号低于线上号，只作防倒退下限）。
 * - 线上清单可读：以线上为准往上加一，保底号只是防倒退的下限；
 * - 线上清单读不到：重试 3 次，仍读不到就退出非 0，停止发布（宁可不发也不让编号倒退）。
 *   只有一种例外：线上清单确实没有 releaseNo 字段（首次发布），则从 1001 起算。
 * - Cloudflare 构建机可能是浅克隆，数提交数前先 git fetch --unshallow，拿不到完整历史就只用线上编号。
 * 不依赖任何本机文件或 git tag，本机和 Cloudflare 构建机得到同一规则的结果。
 */
import { execSync } from 'node:child_process';

const URL = process.env.SEEBIBLE_MANIFEST_URL || 'https://kd.askbible.me/pack-manifest.json';
const START = 1001;

function commitFloor() {
  try {
    const git = (c) => execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (git('git rev-parse --is-shallow-repository') === 'true') {
      try { git('git fetch --unshallow --quiet'); } catch { /* 已无可补或无网络，下面按现有历史数 */ }
      if (git('git rev-parse --is-shallow-repository') === 'true') return 0;
    }
    return 400 + Number(git('git rev-list --count HEAD'));
  } catch {
    return 0;
  }
}

async function readOnline() {
  let lastErr;
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(URL, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return Number((await res.json()).releaseNo);
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
    }
  }
  throw lastErr;
}

try {
  const prev = await readOnline();
  const online = Number.isFinite(prev) && prev >= START ? prev + 1 : START;
  const floor = commitFloor();
  const next = Math.max(online, floor);
  console.error(`本次发布编号 V${next}（线上下一号 ${online}，提交数保底 ${floor || '不可用'}）`);
  process.stdout.write(String(next));
} catch (err) {
  console.error(`读不到线上发布清单（${URL}）：${err.message}；停止发布`);
  process.exit(1);
}
