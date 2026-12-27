/**
 * 陆路行程的线不压在地中海、死海、加利利海和亚喀巴湾头上（O-45 事项 45，D-578）。
 * 只查走路和骑驼的行程：船行（徒、拿、太 8 等）、渡海的分幕不在内。底图水面不在仓库里做不了逐点比对，
 * 这里用一条粗略的东地中海海岸线加几块水面多边形，目的是拦住「两点连直线穿过海」这种明显的错。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadSrc } from './_load.mjs';

// 东地中海海岸（东经、北纬，自南向北）。线以西是海
const COAST = [[32.3, 31.27], [33.5, 31.08], [34.22, 31.3], [34.45, 31.52], [34.55, 31.67], [34.64, 31.8], [34.75, 32.05], [34.88, 32.5], [35.0, 32.82], [35.07, 32.92], [35.12, 33.1], [35.19, 33.27], [35.37, 33.56], [35.5, 33.9], [35.82, 34.44], [35.88, 34.89], [35.78, 35.52], [35.9, 35.8]];
const TOL = 0.03;
function coastLon(lat) {
  for (let i = 1; i < COAST.length; i++) {
    const [a, b] = [COAST[i - 1], COAST[i]];
    if (lat >= Math.min(a[1], b[1]) && lat <= Math.max(a[1], b[1]) && a[1] !== b[1]) return a[0] + ((b[0] - a[0]) * (lat - a[1])) / (b[1] - a[1]);
  }
  return null;
}
const inPoly = (x, y, poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi, xj, yj] = [poly[i][0], poly[i][1], poly[j][0], poly[j][1]];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
// 死海（含南盆地）与加利利海，粗轮廓；亚喀巴湾头
const DEAD_SEA = [[35.5, 31.77], [35.56, 31.74], [35.55, 31.6], [35.5, 31.45], [35.47, 31.3], [35.45, 31.1], [35.42, 31.05], [35.38, 31.2], [35.4, 31.4], [35.43, 31.6], [35.45, 31.74]];
const GALILEE = [[35.55, 32.89], [35.62, 32.86], [35.65, 32.78], [35.6, 32.7], [35.55, 32.72], [35.52, 32.8]];
const AQABA = [[34.88, 29.5], [35.0, 29.5], [34.96, 29.3], [34.9, 29.0], [34.7, 29.0], [34.78, 29.3]];

/** 返回压在水面上的采样点（经纬度）；每段每 2 公里左右取一点 */
function wet(lonLatPath) {
  const bad = [];
  for (let i = 0; i < lonLatPath.length; i++) {
    const [a, b] = [lonLatPath[Math.max(0, i - 1)], lonLatPath[i]];
    const n = Math.max(1, Math.ceil(Math.hypot((b[0] - a[0]) * 95, (b[1] - a[1]) * 111) / 2));
    for (let k = 0; k <= n; k++) {
      const p = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      const cl = p[1] > 31.0 && p[1] < 35.9 && p[0] > 32 && p[0] < 36.1 ? coastLon(p[1]) : null;
      if (cl !== null && p[0] < cl - TOL) bad.push(p);
      else if (inPoly(p[0], p[1], DEAD_SEA) || inPoly(p[0], p[1], GALILEE) || inPoly(p[0], p[1], AQABA)) bad.push(p);
    }
  }
  return bad;
}

const SEA_SHOT_JOURNEYS = new Set(['jonah', 'jonah_sea']);
const SHOT_FILES = { genesis: ['GEN_SHOTS', 'RUTH_SHOTS'], wilderness: ['EXOD_SHOTS', 'NUM_SHOTS'], conquest: ['JOSH_SHOTS', 'JUDG_SHOTS'], samuel: ['SAM1_SHOTS', 'SAM2_SHOTS'], kings: ['KGS1_SHOTS', 'KGS2_SHOTS'], chronicles: ['CHR1_SHOTS', 'CHR2_SHOTS'], postexile: ['EZRA_SHOTS', 'NEH_SHOTS'] };

test('旧约按章运镜里的陆路行程不压在海、死海、加利利海上', async () => {
  const problems = [];
  for (const [file, names] of Object.entries(SHOT_FILES)) {
    const mod = await loadSrc(`src/data/chapterShots/${file}.ts`);
    for (const name of names) {
      for (const j of Object.values(mod[name].journeys)) {
        if (SEA_SHOT_JOURNEYS.has(j.id)) continue;
        const bad = wet(j.points.map((p) => [p.lon, p.lat]));
        if (bad.length) problems.push(`${name}.${j.id} 压水 ${bad.length} 点，如 ${bad[0].map((x) => x.toFixed(2))}`);
      }
    }
  }
  const { PROPHET_SHOTS } = await loadSrc('src/data/chapterShots/prophets.ts');
  for (const [id, b] of Object.entries(PROPHET_SHOTS)) {
    if (id === 'jonah') continue;
    for (const j of Object.values(b.journeys)) {
      const bad = wet(j.points.map((p) => [p.lon, p.lat]));
      if (bad.length) problems.push(`${id}.${j.id} 压水 ${bad.length} 点，如 ${bad[0].map((x) => x.toFixed(2))}`);
    }
  }
  assert.deepEqual(problems, []);
});

test('行程包里旧约的步行、骑驼、车队行程不压在水面上', () => {
  const pack = JSON.parse(readFileSync(new URL('../public/data/packs/journey-transitions.json', import.meta.url), 'utf8'));
  const SEA = new Set(['roman_ship', 'galilee_boat', 'ark', 'aerial_cut', 'epistle_courier']);
  const problems = [];
  for (const e of pack.entries) {
    if (!Array.isArray(e.waypoints) || e.waypoints.length < 2 || SEA.has(e.mode) || ['matt', 'mark', 'luke', 'john', 'acts', 'jonah'].includes(e.bookId)) continue;
    const bad = wet(e.waypoints);
    if (bad.length) problems.push(`${e.id} 压水 ${bad.length} 点，如 ${bad[0].map((x) => x.toFixed(2))}`);
  }
  assert.deepEqual(problems, []);
});
