#!/usr/bin/env node
/**
 * 门禁防削弱锁 & 多城独立盲审哈希绑定校验（check:gate-lock）：
 * 1. 验证 scripts/gate-lock.json 引用的决策号（D-361）在 docs/DECISIONS.md 真实存在；
 * 2. 校验各历史与三维门禁脚本未被静默缩水或删空关键断言（长度与核心断言计数 >= gate-lock.json 下限）；
 * 3. 逐一计算 jerusalem / babylon / capernaum 定案卡与各自权威 GLB 资产的联合 SHA-256，
 *    要求 docs/archaeology/reviews/<cityId>.review.json 全部存在、联合哈希 100% 匹配且 verdict === "PASS"。
 */

import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const fails = [];

const CITY_BUNDLES = {
  jerusalem: [
    'src/data/archaeology/jerusalem.dossier.json',
    'public/models/solomon-temple.glb',
    'public/models/solomon-bronze-altar.glb',
    'public/models/zerubbabel-temple.glb',
    'public/models/second-temple-stone-altar.glb',
  ],
  babylon: [
    'src/data/archaeology/babylon.dossier.json',
    'public/models/ishtar-gate.glb',
    'public/models/babel-tower.glb',
  ],
  capernaum: [
    'src/data/archaeology/capernaum.dossier.json',
    'public/models/capernaum-synagogue.glb',
    'public/models/galilee-boat.glb',
  ],
  ur_shinar: [
    'src/data/archaeology/ur_shinar.dossier.json',
    'public/models/ur-ziggurat.glb',
    'public/models/noah-ark-hull.glb',
  ],
  sinai_tabernacle: [
    'src/data/archaeology/sinai_tabernacle.dossier.json',
    'public/models/tabernacle.glb',
    'public/models/ark-covenant.glb',
    'public/models/bronze-altar.glb',
    'public/models/menorah.glb',
    'public/models/showbread-table.glb',
    'public/models/golden-incense-altar.glb',
  ],
  jericho_shiloh: [
    'src/data/archaeology/jericho_shiloh.dossier.json',
    'public/models/jericho-walls.glb',
  ],
  nineveh_susa: [
    'src/data/archaeology/nineveh_susa.dossier.json',
    'public/models/nineveh-gate.glb',
    'public/models/persepolis-apadana.glb',
  ],
  bethlehem_nazareth: [
    'src/data/archaeology/bethlehem_nazareth.dossier.json',
    'public/models/bethlehem-manger-cave.glb',
  ],
  athens_ephesus: [
    'src/data/archaeology/athens_ephesus.dossier.json',
    'public/models/areopagus-parthenon.glb',
    'public/models/ephesus-theater.glb',
    'public/models/corinth-bema.glb',
  ],
  rome_patmos: [
    'src/data/archaeology/rome_patmos.dossier.json',
    'public/models/rome-colosseum.glb',
    'public/models/roman-grain-ship.glb',
    'public/models/patmos-grotto.glb',
  ],
  // 文物馆没有 3D 模型，锁定案卡与冻结史料
  artifact_witness: [
    'src/data/archaeology/artifact_witness.dossier.json',
    'docs/sources-frozen/artifact_witness/manifest.json',
  ],
  egypt_goshen: [
    'src/data/archaeology/egypt_goshen.dossier.json',
    'docs/sources-frozen/egypt_goshen/manifest.json',
  ],
  manuscripts_codices: [
    'src/data/archaeology/manuscripts_codices.dossier.json',
    'docs/sources-frozen/manuscripts_codices/manifest.json',
  ],
  near_east_records: [
    'src/data/archaeology/near_east_records.dossier.json',
    'docs/sources-frozen/near_east_records/manifest.json',
  ],
  seals_coins_finds: [
    'src/data/archaeology/seals_coins_finds.dossier.json',
    'docs/sources-frozen/seals_coins_finds/manifest.json',
  ],
  rome_early_church: [
    'src/data/archaeology/rome_early_church.dossier.json',
    'docs/sources-frozen/rome_early_church/manifest.json',
  ],
  sites_excavations: [
    'src/data/archaeology/sites_excavations.dossier.json',
    'docs/sources-frozen/sites_excavations/manifest.json',
  ],
  byzantine_holy_land: [
    'src/data/archaeology/byzantine_holy_land.dossier.json',
    'docs/sources-frozen/byzantine_holy_land/manifest.json',
  ],
  ritual_traditions: [
    'src/data/archaeology/ritual_traditions.dossier.json',
    'docs/sources-frozen/ritual_traditions/manifest.json',
  ],
};

function computeBundleSha256(files) {
  const h = createHash('sha256');
  const perFile = {};
  for (const rel of files) {
    const abs = join(ROOT, rel);
    if (!existsSync(abs)) {
      fails.push(`缺失核心考古锁定文件: ${rel}`);
      continue;
    }
    const buf = readFileSync(abs);
    const fHash = createHash('sha256').update(buf).digest('hex');
    perFile[rel] = fHash;
    h.update(`${rel}:${fHash}\n`);
  }
  return { combinedSha256: h.digest('hex'), perFile };
}

function measureGateScripts() {
  const targets = [
    'scripts/check-archaeology-sources.mjs',
    'scripts/check-glb.mjs',
    'scripts/check-real-jerusalem.mjs',
    'scripts/check-cities.mjs',
    'scripts/check-world-realism.mjs',
  ];
  const stats = {};
  for (const rel of targets) {
    const abs = join(ROOT, rel);
    if (!existsSync(abs)) {
      fails.push(`缺失门禁脚本: ${rel}`);
      continue;
    }
    const text = readFileSync(abs, 'utf8');
    const lines = text.split('\n').length;
    const assertHits = (text.match(/fails\.push|errs\.append|errors\.push|violations\.push/g) ?? []).length;
    stats[rel] = { lines, assertHits };
  }
  return stats;
}

const cityHashes = {};
for (const [cityId, files] of Object.entries(CITY_BUNDLES)) {
  cityHashes[cityId] = computeBundleSha256(files);
}
const scriptStats = measureGateScripts();

if (process.argv.includes('--print-hashes')) {
  console.log(JSON.stringify({ cityHashes, scriptStats }, null, 2));
  process.exit(fails.length ? 1 : 0);
}

const lockPath = join(ROOT, 'scripts/gate-lock.json');
if (!existsSync(lockPath)) {
  fails.push('缺少 scripts/gate-lock.json 防削弱锁');
} else {
  const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
  const decisions = readFileSync(join(ROOT, 'docs/DECISIONS.md'), 'utf8');
  if (!lock.ref || !decisions.includes(`## ${lock.ref} `)) {
    fails.push(`gate-lock.json 的 ref "${lock.ref}" 在 docs/DECISIONS.md 中不存在`);
  }
  for (const [rel, floor] of Object.entries(lock.scripts ?? {})) {
    const cur = scriptStats[rel];
    if (!cur) continue;
    if (cur.lines < floor.minLines) {
      fails.push(`${rel}: 行数被缩减至 ${cur.lines} < 下限 ${floor.minLines}（未经审批擅自削弱门禁）`);
    }
    if (cur.assertHits < floor.minAssertHits) {
      fails.push(`${rel}: 断言数量被缩减至 ${cur.assertHits} < 下限 ${floor.minAssertHits}（未经审批擅自删除检查项）`);
    }
  }
}

const shortSummary = [];
for (const cityId of Object.keys(CITY_BUNDLES)) {
  const reviewPath = join(ROOT, `docs/archaeology/reviews/${cityId}.review.json`);
  const expectedSha = cityHashes[cityId]?.combinedSha256 ?? '';
  if (!existsSync(reviewPath)) {
    fails.push(`缺少独立盲审单 docs/archaeology/reviews/${cityId}.review.json`);
    continue;
  }
  const rev = JSON.parse(readFileSync(reviewPath, 'utf8'));
  if (rev.verdict !== 'PASS') {
    fails.push(`${cityId} 盲审未通过: verdict=${rev.verdict}`);
  }
  if (rev.bundleSha256 !== expectedSha) {
    fails.push(
      `${cityId} 考古定案/GLB 资产已改动但未重跑审理签名！(review=${String(rev.bundleSha256).slice(0, 12)}, 当前=${expectedSha.slice(0, 12)})`,
    );
  }
  shortSummary.push(`${cityId}:${expectedSha.slice(0, 8)}`);
}

if (fails.length > 0) {
  console.error(`[check:gate-lock] 未通过（${fails.length} 项）：\n - ` + fails.join('\n - '));
  process.exit(1);
}

console.log(`[check:gate-lock] 通过（防削弱锁有效 + ${shortSummary.length} 馆盲审 PASS 哈希匹配：${shortSummary.join(', ')}）`);
