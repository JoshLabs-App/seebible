#!/usr/bin/env node
/**
 * 真实比例耶路撒冷数据门禁（D-355，check:real-jlm）：
 * 1. 外城墙、内墙闭环/多边形闭合（首尾相同），多边形不自交
 * 2. 外城墙面积与 areaHa 误差 ≤ 25%
 * 3. 地标在外城墙内；标 outsideWalls 的必须真在墙外；城门/塔离某道墙 ≤ 40 米
 * 4. 街区顶点在外城墙内（容差 15 米）
 * 5. 出处、确定度必填；人口区间合法
 * 6. eraForChapter 抽样
 */

import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import esbuild from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));

async function load(rel) {
  const res = await esbuild.build({ entryPoints: [join(root, rel)], bundle: true, write: false, format: 'esm', platform: 'node' });
  return import(`data:text/javascript;base64,${Buffer.from(res.outputFiles[0].text).toString('base64')}`);
}

const { REAL_JERUSALEM_PLANS } = await load('src/data/jerusalem/realCityPlans.ts');
const { eraForChapter, templeStateForChapter } = await load('src/data/jerusalem/realCityEra.ts');

const LAT0 = 31.776;
const MX = 111320 * Math.cos((LAT0 * Math.PI) / 180);
const MY = 110880;
const xy = ([lon, lat]) => [lon * MX, lat * MY];

const errors = [];
const fail = (m) => errors.push(m);

function closed(line) {
  const a = line[0], b = line[line.length - 1];
  return a[0] === b[0] && a[1] === b[1];
}
function areaM2(poly) {
  let s = 0;
  for (let i = 0; i < poly.length - 1; i++) {
    const [x1, y1] = xy(poly[i]), [x2, y2] = xy(poly[i + 1]);
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s) / 2;
}
function segX(p1, p2, p3, p4) {
  const d = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const d1 = d(p3, p4, p1), d2 = d(p3, p4, p2), d3 = d(p1, p2, p3), d4 = d(p1, p2, p4);
  return d1 * d2 < 0 && d3 * d4 < 0;
}
function selfIntersects(poly) {
  const n = poly.length - 1;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      if (segX(xy(poly[i]), xy(poly[i + 1]), xy(poly[j]), xy(poly[j + 1]))) return true;
    }
  return false;
}
function inside(pt, poly) {
  const [x, y] = xy(pt);
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = xy(poly[i]), [xj, yj] = xy(poly[j]);
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function distToLine(pt, line) {
  const p = xy(pt);
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const a = xy(line[i]), b = xy(line[i + 1]);
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy));
  }
  return best;
}
const CERTS = new Set(['考古确凿', '主流拟定', '两说并陈']);
function checkSrc(tag, o) {
  if (!o.sourceRef || o.sourceRef.trim().length < 2) fail(`${tag} 缺 sourceRef`);
  if (!CERTS.has(o.certainty)) fail(`${tag} 确定度非法：${o.certainty}`);
}

const ERAS = ['solomon', 'hezekiah', 'nehemiah', 'herod'];
const summary = [];
for (const era of ERAS) {
  const p = REAL_JERUSALEM_PLANS[era];
  if (!p) { fail(`缺时代 ${era}`); continue; }
  if (p.era !== era) fail(`${era} era 字段不符`);
  const outer = p.outerWall.line;
  const T = `[${era}]`;
  checkSrc(`${T} 外城墙`, p.outerWall);
  if (!closed(outer)) fail(`${T} 外城墙未闭环`);
  if (selfIntersects(outer)) fail(`${T} 外城墙自交`);
  const ha = areaM2(outer) / 10000;
  if (Math.abs(ha - p.areaHa) / p.areaHa > 0.25) fail(`${T} 外城墙面积 ${ha.toFixed(1)} ha 与 areaHa ${p.areaHa} 误差超 25%`);
  if (!(p.population[0] > 0 && p.population[0] <= p.population[1])) fail(`${T} 人口区间非法`);
  if (!p.sources?.length) fail(`${T} 缺参考文献`);
  const allWalls = [outer, ...p.innerWalls.map((w) => w.line)];
  for (const w of p.innerWalls) {
    checkSrc(`${T} 内墙 ${w.id}`, w);
    if (w.line.length > 3 && closed(w.line) && selfIntersects(w.line)) fail(`${T} 内墙 ${w.id} 自交`);
  }
  for (const g of p.gates) {
    checkSrc(`${T} 城门 ${g.id}`, g);
    const d = Math.min(...allWalls.map((l) => distToLine(g.at, l)));
    if (d > 40) fail(`${T} 城门 ${g.id} 离最近城墙 ${d.toFixed(0)} 米`);
  }
  for (const q of p.quarters) {
    checkSrc(`${T} 街区 ${q.id}`, q);
    if (!closed(q.polygon)) fail(`${T} 街区 ${q.id} 未闭合`);
    if (selfIntersects(q.polygon)) fail(`${T} 街区 ${q.id} 自交`);
    for (const v of q.polygon) if (!inside(v, outer) && distToLine(v, outer) > 15) fail(`${T} 街区 ${q.id} 顶点 ${v} 出城 ${distToLine(v, outer).toFixed(0)} 米`);
  }
  for (const s of p.streets)
    if (s.kind !== 'road') for (const v of s.line) if (!inside(v, outer) && distToLine(v, outer) > 15) fail(`${T} 街道 ${s.id} 顶点 ${v} 出城`);
  for (const m of p.monuments) {
    checkSrc(`${T} 地标 ${m.id}`, m);
    if (m.size.some((n) => !(n > 0))) fail(`${T} 地标 ${m.id} 尺寸非法`);
    if (m.polygon && (!closed(m.polygon) || selfIntersects(m.polygon))) fail(`${T} 地标 ${m.id} 多边形不闭合或自交`);
    const isIn = inside(m.at, outer);
    const nearWall = Math.min(...allWalls.map((l) => distToLine(m.at, l)));
    if (m.outsideWalls) {
      if (isIn) fail(`${T} 地标 ${m.id} 标了城外却在墙内`);
    } else if (!isIn && !(m.kind === 'tower' && nearWall <= 30)) fail(`${T} 地标 ${m.id} 在外城墙外，需标 outsideWalls`);
  }
  summary.push(`${era} ${ha.toFixed(1)}ha/${p.areaHa}`);
}

const SAMPLES = [
  ['1kgs', 8, 'solomon'], ['1kgs', 12, 'hezekiah'], ['2chr', 5, 'solomon'], ['2chr', 32, 'hezekiah'],
  ['isa', 22, 'hezekiah'], ['neh', 3, 'nehemiah'], ['zech', 1, 'nehemiah'], ['john', 9, 'herod'],
  ['acts', 21, 'herod'], ['2sam', 5, 'solomon'], ['rev', 21, 'herod'],
];
for (const [b, c, want] of SAMPLES) if (eraForChapter(b, c) !== want) fail(`eraForChapter(${b},${c}) 应为 ${want}`);

const TEMPLE_SAMPLES = [
  ['gen', 22, 'none'], ['2sam', 5, 'none'], ['1kgs', 6, 'building'], ['1kgs', 8, 'standing'], ['2kgs', 25, 'ruins'],
  ['lam', 1, 'ruins'], ['ezra', 3, 'building'], ['neh', 3, 'standing'], ['hag', 1, 'building'], ['john', 2, 'standing'],
];
for (const [b, c, want] of TEMPLE_SAMPLES) if (templeStateForChapter(b, c) !== want) fail(`templeStateForChapter(${b},${c}) 应为 ${want}`);

if (errors.length) {
  console.error(`check:real-jlm 失败 ${errors.length} 项：\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`check:real-jlm 通过：${summary.join('，')}`);
