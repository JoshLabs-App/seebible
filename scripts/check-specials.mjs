#!/usr/bin/env node
/**
 * 特别章（Epic Chapters）声明式剧本静态与神学考据门禁
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SPECIALS_DIR = path.join(ROOT, 'public/data/specials');
const PUBLIC_DIR = path.join(ROOT, 'public');
const VERSE_COUNTS_PATH = path.join(ROOT, 'scripts/data/verse-counts.json');

const VALID_MOODS = new Set([
  'primeval_dawn',
  'eden_morning',
  'deluge_slate',
  'exodus_amber_night',
  'wilderness_ochre',
  'carmel_ember',
  'galilee_mist',
  'patmos_gold',
]);

const VALID_PHASES = new Set(['setting', 'omen', 'miracle', 'passage', 'aftermath']);

const FORBIDDEN_DEITY_URL_RE = /(?:^|\/)(?:god|yahweh|jehovah|angel|holy_spirit|archangel)(?:_|\.|\/|$)/i;

const errors = [];

if (!fs.existsSync(SPECIALS_DIR)) {
  console.error('缺少特别章目录 public/data/specials');
  process.exit(1);
}

const verseCounts = fs.existsSync(VERSE_COUNTS_PATH)
  ? JSON.parse(fs.readFileSync(VERSE_COUNTS_PATH, 'utf8'))
  : {};

const files = fs
  .readdirSync(SPECIALS_DIR)
  .filter((name) => name.endsWith('.json'))
  .sort();

if (files.length === 0) {
  errors.push('public/data/specials/ 中没有任何特别章 JSON');
}

for (const file of files) {
  const fullPath = path.join(SPECIALS_DIR, file);
  const rel = path.relative(ROOT, fullPath);
  let spec;
  try {
    spec = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  } catch (err) {
    errors.push(`${rel}: JSON 解析失败: ${err.message}`);
    continue;
  }

  for (const field of ['id', 'bookId', 'chapter', 'title', 'terrainProfile', 'acts']) {
    if (spec[field] === undefined || spec[field] === null) {
      errors.push(`${rel}: 缺少必填字段 ${field}`);
    }
  }

  const assetGroups = [
    ...(spec.models || []).map((x) => ({ kind: 'model', ...x })),
    ...(spec.sprites || []).map((x) => ({ kind: 'sprite', ...x })),
    ...(spec.crowds || []).map((x) => ({ kind: 'crowd', ...x })),
  ];

  const entityIds = new Set(assetGroups.map((a) => a.id));

const KNOWN_LOCAL_FORWARD = {
  '/models/egyptian-chariot.glb': [1, 0, 0],
  '/models/galilee-boat.glb': [1, 0, 0],
  '/models/noah-ark-hull.glb': [1, 0, 0],
};

  for (const a of assetGroups) {
    if (!a.url || typeof a.url !== 'string') {
      errors.push(`${rel}: 资产 ${a.id} 缺少 url`);
      continue;
    }
    const disk = path.join(PUBLIC_DIR, a.url.replace(/^\//, ''));
    if (!fs.existsSync(disk)) {
      errors.push(`${rel}: 资产 ${a.id} 引用路径不存在 public${a.url}`);
    }
    if (a.directionalSheet?.url) {
      const sheetDisk = path.join(PUBLIC_DIR, a.directionalSheet.url.replace(/^\//, ''));
      if (!fs.existsSync(sheetDisk)) {
        errors.push(`${rel}: 资产 ${a.id} directionalSheet 路径不存在 public${a.directionalSheet.url}`);
      }
    }
    if (a.kind === 'model' && KNOWN_LOCAL_FORWARD[a.url]) {
      const expectedFwd = KNOWN_LOCAL_FORWARD[a.url];
      if (!Array.isArray(a.localForward) || a.localForward.join(',') !== expectedFwd.join(',')) {
        errors.push(`${rel}: 模型 ${a.id} (${a.url}) 必须声明权威 localForward=${JSON.stringify(expectedFwd)}`);
      }
      if (a.actPositions) {
        for (const [actIdx, ov] of Object.entries(a.actPositions)) {
          if (ov.chaseFrom && Math.abs(ov.rotationY || 0) > 0.45) {
            errors.push(`${rel}: 模型 ${a.id} act[${actIdx}] 移动时附加偏航 rotationY=${ov.rotationY} 过大，会导致横着走`);
          }
        }
      }
    }
    if (a.kind !== 'model' && FORBIDDEN_DEITY_URL_RE.test(a.url)) {
      errors.push(`${rel}: 神学红线违规 — 严禁父神/天使立牌造像 (${a.url})`);
    }
    // 出埃及记 14 章时代门禁：亚伦尚无西奈大祭司袍
    if (spec.id === 'exo-redsea' && a.id === 'aaron' && a.url.includes('high_priest')) {
      errors.push(`${rel}: 时代考据错误 — 出 14 章过红海时亚伦尚未受大祭司袍（出 28）`);
    }
  }

  const extraRiverSources = [
    ...(spec.millionCrowdRiver?.clusterSources ?? []),
    ...(spec.millionCrowdRiver?.animatedClusterSheets ?? []),
    ...(spec.millionCrowdRiver?.pursuerSources ?? []),
  ];
  for (const srcUrl of extraRiverSources) {
    const disk = path.join(PUBLIC_DIR, srcUrl.replace(/^\//, ''));
    if (!fs.existsSync(disk)) {
      errors.push(`${rel}: millionCrowdRiver 引用路径不存在 public${srcUrl}`);
    }
    if (FORBIDDEN_DEITY_URL_RE.test(srcUrl)) {
      errors.push(`${rel}: 神学红线违规 — millionCrowdRiver 严禁父神/天使立牌造像 (${srcUrl})`);
    }
  }

  // 出埃及记 14 章史诗规模硬门禁：出 12:37–38 为上百万人大迁徙，群像实例总规模不得退化成几十人小剧场
  if (spec.id === 'exo-redsea') {
    const totalCrowdInstances = (spec.crowds || []).reduce((sum, c) => sum + (c.count || 0), 0);
    if (totalCrowdInstances < 500) {
      errors.push(`${rel}: 经文尺度不符 — 出埃及过红海为上百万人迁徙，群像实例总数 (${totalCrowdInstances}) 不得低于 500`);
    }
    for (const m of spec.models || []) {
      if (m.url.includes('egyptian-chariot') && !m.attachHorses) {
        errors.push(`${rel}: 埃及战车 ${m.id} 必须设置 attachHorses: true（战车须配战马挽轭，严禁空轭自行）`);
      }
    }
  }
  // 加利利渔船剧本静态门禁：船员必须设 deckHeight，且不可使用未定义坐标
  if (spec.id === 'mrk-storm') {
    for (const sp of spec.sprites || []) {
      if (sp.placement === 'float' && (!sp.deckHeight || sp.deckHeight < 0.35)) {
        errors.push(`${rel}: 船员 ${sp.id} 必须设置 deckHeight >= 0.35m，禁止站立浸没水面`);
      }
    }
  }

  const maxChapterVerse = verseCounts?.[spec.bookId]?.[spec.chapter - 1] ?? null;

  for (const act of spec.acts || []) {
    if (!VALID_MOODS.has(act.mood)) {
      errors.push(`${rel} act[${act.index}]: 非法情绪色板 mood="${act.mood}"（必须使用 8 套色板宪法之一）`);
    }
    if (!VALID_PHASES.has(act.phase)) {
      errors.push(`${rel} act[${act.index}]: 非法叙事拍 phase="${act.phase}"`);
    }
    if (!Array.isArray(act.absenceGuard) || !act.absenceGuard.includes('deity_portrait')) {
      errors.push(`${rel} act[${act.index}]: absenceGuard 必须包含 deity_portrait`);
    }
    for (const fid of act.focusTargets || []) {
      if (!entityIds.has(fid)) {
        errors.push(`${rel} act[${act.index}]: focusTargets 引用了不存在的资产 ID "${fid}"`);
      }
    }
    if (maxChapterVerse && (act.fromVerse < 1 || act.toVerse < 1)) {
      errors.push(`${rel} act[${act.index}]: 非法节号范围 ${act.fromVerse}-${act.toVerse}`);
    }
    if (!act.decreeQuote || act.decreeQuote.length < 6) {
      errors.push(`${rel} act[${act.index}]: 缺少经文引用 decreeQuote`);
    }
  }
}

if (errors.length > 0) {
  console.error(`[check:specials] 发现 ${errors.length} 处错误：`);
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}

console.log(`check:specials 通过（${files.length} 个特别章剧本，资产/色板/神学红线 0 违规）`);
