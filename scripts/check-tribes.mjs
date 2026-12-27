#!/usr/bin/env node
/**
 * 十二支派分地数据门禁（check:tribes）：
 * 1. 每个支派（利未除外）至少一块疆界；每块疆界都属于清单里的支派
 * 2. 每个外圈、内圈至少 3 点且不自交
 * 3. 疆界之间互不重叠（犹大地业中挖空的西缅除外）：网格采样，每点最多落在一块里
 * 4. 每个支派的代表城邑落在本支派疆界内，标签点也在本块之内
 * 5. 经文出处、简介必填；颜色令牌在 tribe-tokens.css 里定义了浅色、深色两套
 * 6. 分地旅程（tribeAllotmentJourney.ts）：每站的支派、疆界都存在；十二个分地支派与利未各到一站；
 *    分段次序为 河东 → 吉甲 → 示罗 → 利未，章节不倒退，且落在本段所属的章（书 13 / 14–17 / 18–19 / 21）
 */

import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';

const root = fileURLToPath(new URL('..', import.meta.url));
const DATA = 'src/data/twelveTribes.ts';

async function load(rel) {
  let esbuild = null;
  try {
    esbuild = (await import('esbuild')).default;
  } catch {
    esbuild = null;
  }
  if (!esbuild) return import(pathToFileURL(join(root, rel)).href);
  const res = await esbuild.build({ entryPoints: [join(root, rel)], bundle: true, write: false, format: 'esm', platform: 'node' });
  return import(`data:text/javascript;base64,${Buffer.from(res.outputFiles[0].text).toString('base64')}`);
}

const { TWELVE_TRIBES, TWELVE_TRIBES_TERRITORIES } = await load(DATA);
const { ALLOTMENT_PHASES, ALLOTMENT_STOPS } = await load('src/data/tribeAllotmentJourney.ts');

const errors = [];
const fail = (m) => errors.push(m);

/** [lat, lon] 环，射线法判断点是否在环内 */
function inRing(lat, lon, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ai, oi] = ring[i];
    const [aj, oj] = ring[j];
    if (ai > lat !== aj > lat && lon < ((oj - oi) * (lat - ai)) / (aj - ai) + oi) inside = !inside;
  }
  return inside;
}
function inTerritory(lat, lon, t) {
  if (!inRing(lat, lon, t.points)) return false;
  return !(t.holes ?? []).some((h) => inRing(lat, lon, h));
}
function segCross(p1, p2, p3, p4) {
  const d = (a, b, c) => (c[1] - a[1]) * (b[0] - a[0]) - (b[1] - a[1]) * (c[0] - a[0]);
  const d1 = d(p3, p4, p1);
  const d2 = d(p3, p4, p2);
  const d3 = d(p1, p2, p3);
  const d4 = d(p1, p2, p4);
  return d1 * d2 < 0 && d3 * d4 < 0;
}
function selfIntersects(ring) {
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (Math.abs(i - j) <= 1 || (i === 0 && j === n - 1)) continue;
      if (segCross(ring[i], ring[(i + 1) % n], ring[j], ring[(j + 1) % n])) return true;
    }
  }
  return false;
}

const tribeIds = new Set(TWELVE_TRIBES.map((t) => t.id));
if (TWELVE_TRIBES.length !== 13) fail(`支派清单应有 12 个分地支派加利未，共 13 项，实为 ${TWELVE_TRIBES.length}`);
if (!tribeIds.has('levi')) fail('缺少利未支派（没有地业，但要在清单里说明）');

const tokenCss = readFileSync(join(root, 'src/styles/tribe-tokens.css'), 'utf8');
const darkStart = tokenCss.indexOf("[data-theme='dark']");
const lightCss = tokenCss.slice(0, darkStart);
const darkCss = tokenCss.slice(darkStart);

for (const tribe of TWELVE_TRIBES) {
  if (!tribe.bookRef || !tribe.summary) fail(`${tribe.id} 缺经文出处或简介`);
  if (!lightCss.includes(`${tribe.colorToken}:`)) fail(`${tribe.id} 的颜色令牌 ${tribe.colorToken} 没有浅色定义`);
  if (!darkCss.includes(`${tribe.colorToken}:`)) fail(`${tribe.id} 的颜色令牌 ${tribe.colorToken} 没有深色定义`);
  const territories = TWELVE_TRIBES_TERRITORIES.filter((t) => t.tribeId === tribe.id);
  if (tribe.id === 'levi') {
    if (territories.length) fail('利未没有地业（书 13:14），不应画疆界');
    continue;
  }
  if (!territories.length) fail(`${tribe.id} 没有疆界`);
  if (!tribe.places.length) fail(`${tribe.id} 缺代表城邑`);
  for (const p of tribe.places) {
    if (!p.ref) fail(`${tribe.id} 的 ${p.name} 缺出处`);
    if (!territories.some((t) => inTerritory(p.lat, p.lon, t))) fail(`${tribe.id} 的 ${p.name} (${p.lat}, ${p.lon}) 不在本支派疆界内`);
  }
}

const seen = new Set();
for (const t of TWELVE_TRIBES_TERRITORIES) {
  if (seen.has(t.id)) fail(`疆界 id 重复：${t.id}`);
  seen.add(t.id);
  if (!tribeIds.has(t.tribeId)) fail(`${t.id} 指向不存在的支派 ${t.tribeId}`);
  if (!t.bookRef || !t.summary || !t.name) fail(`${t.id} 缺名称、出处或简介`);
  for (const ring of [t.points, ...(t.holes ?? [])]) {
    if (ring.length < 3) fail(`${t.id} 的环少于 3 点`);
    if (selfIntersects(ring)) fail(`${t.id} 的环自交`);
    for (const [lat, lon] of ring) {
      if (!(lat > 29 && lat < 34.5 && lon > 33 && lon < 37.5)) fail(`${t.id} 有点超出迦南地范围：${lat}, ${lon}`);
    }
  }
  if (!inTerritory(t.center[0], t.center[1], t)) fail(`${t.id} 的标签点不在本块疆界内`);
}

// 分地旅程
const PHASE_CHAPTERS = { east: [13, 13], gilgal: [14, 17], shiloh: [18, 19], levi: [21, 21] };
const phaseOrder = ALLOTMENT_PHASES.map((p) => p.id);
if (phaseOrder.join(',') !== 'east,gilgal,shiloh,levi') fail(`分地旅程的分段次序应为 east,gilgal,shiloh,levi，实为 ${phaseOrder.join(',')}`);
const territoryIds = new Set(TWELVE_TRIBES_TERRITORIES.map((t) => t.id));
const toured = new Set();
const stopIds = new Set();
let lastPhase = 0;
let lastPos = 0;
for (const stop of ALLOTMENT_STOPS) {
  if (stopIds.has(stop.id)) fail(`分地旅程站 id 重复：${stop.id}`);
  stopIds.add(stop.id);
  if (!tribeIds.has(stop.tribeId)) fail(`分地旅程 ${stop.id} 指向不存在的支派 ${stop.tribeId}`);
  toured.add(stop.tribeId);
  for (const tid of stop.territoryIds) {
    if (!territoryIds.has(tid)) fail(`分地旅程 ${stop.id} 指向不存在的疆界 ${tid}`);
    const terr = TWELVE_TRIBES_TERRITORIES.find((t) => t.id === tid);
    if (terr && terr.tribeId !== stop.tribeId) fail(`分地旅程 ${stop.id} 的疆界 ${tid} 不属于 ${stop.tribeId}`);
  }
  if (stop.tribeId === 'levi' ? stop.territoryIds.length : !stop.territoryIds.length) {
    fail(`分地旅程 ${stop.id}：只有利未一站看全部支派，其余每站都要指明疆界`);
  }
  const pIdx = phaseOrder.indexOf(stop.phase);
  if (pIdx < 0) fail(`分地旅程 ${stop.id} 的分段 ${stop.phase} 不存在`);
  if (pIdx < lastPhase) fail(`分地旅程 ${stop.id} 的分段倒退了`);
  lastPhase = Math.max(lastPhase, pIdx);
  const [c0, c1] = PHASE_CHAPTERS[stop.phase] ?? [0, 0];
  if (stop.chapter < c0 || stop.chapter > c1) fail(`分地旅程 ${stop.id} 在书 ${stop.chapter} 章，不属于「${stop.phase}」段的书 ${c0}–${c1} 章`);
  if (!(stop.verseStart >= 1 && stop.verseEnd >= stop.verseStart && stop.verseEnd - stop.verseStart <= 2)) fail(`分地旅程 ${stop.id} 的节数不对（只摘一两节）`);
  const pos = stop.chapter * 1000 + stop.verseStart;
  if (pos < lastPos) fail(`分地旅程 ${stop.id} 的经文比上一站靠前，次序乱了`);
  lastPos = pos;
  if (!stop.title || !stop.note) fail(`分地旅程 ${stop.id} 缺标题或说明`);
}
for (const t of TWELVE_TRIBES) if (!toured.has(t.id)) fail(`分地旅程没有走到 ${t.id}`);

// 网格采样（错开半格，避开共享顶点），每个采样点最多落在一块疆界里
let samples = 0;
const overlaps = new Map();
for (let lat = 30.5031; lat < 33.7; lat += 0.0137) {
  for (let lon = 33.7029; lon < 36.8; lon += 0.0137) {
    const hits = TWELVE_TRIBES_TERRITORIES.filter((t) => inTerritory(lat, lon, t));
    if (hits.length) samples++;
    if (hits.length > 1) {
      const key = hits.map((h) => h.id).sort().join(' + ');
      overlaps.set(key, (overlaps.get(key) ?? 0) + 1);
    }
  }
}
for (const [key, n] of overlaps) fail(`疆界重叠：${key}（${n} 个采样点）`);
if (samples < 2000) fail(`采样点过少（${samples}），疆界可能画坏了`);

if (errors.length) {
  console.error(`check:tribes 未通过（${errors.length} 项）：`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`check:tribes 通过：${TWELVE_TRIBES.length} 个支派、${TWELVE_TRIBES_TERRITORIES.length} 块疆界、${samples} 个采样点无重叠，代表城邑都在本支派境内；分地旅程 ${ALLOTMENT_STOPS.length} 站次序无误。`);
