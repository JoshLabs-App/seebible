/**
 * 古水系 / 约旦河谷几何纯函数单测。
 * 覆盖：退化输入、端点守恒、包围盒、弓形弧对称性与 Catmull-Rom 平滑不丢首尾。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSrc } from './_load.mjs';

const geo = await loadSrc('src/engine/seamless/waterwaysGeoJson.ts');

const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

test('computeLonLatBounds：空输入返回 null', () => {
  assert.equal(geo.computeLonLatBounds([]), null);
});

test('computeLonLatBounds：正确取经纬度极值', () => {
  assert.deepEqual(
    geo.computeLonLatBounds([[35.5, 31.8], [34.2, 32.5], [36.1, 30.9]]),
    [[34.2, 30.9], [36.1, 32.5]],
  );
});

test('buildQuadraticArc：重合点退化为两个端点', () => {
  const arc = geo.buildQuadraticArc([35, 31], [35, 31], 12, 1);
  assert.equal(arc.length, 2);
  assert.deepEqual(arc[0], [35, 31]);
  assert.deepEqual(arc[1], [35, 31]);
});

test('buildQuadraticArc：端点守恒，steps 决定采样点数', () => {
  const p1 = [34, 31], p2 = [36, 32];
  const arc = geo.buildQuadraticArc(p1, p2, 10, 1);
  assert.equal(arc.length, 11);
  assert.deepEqual(arc[0], p1);
  assert.deepEqual(arc[arc.length - 1], p2);
});

test('buildQuadraticArc：bowSign 翻转只改变弯曲方向，不改端点', () => {
  const p1 = [34, 31], p2 = [36, 32];
  const up = geo.buildQuadraticArc(p1, p2, 12, 1);
  const down = geo.buildQuadraticArc(p1, p2, 12, -1);
  for (let i = 1; i < up.length - 1; i++) {
    assert.ok(!near(up[i][0], down[i][0]) || !near(up[i][1], down[i][1]));
  }
  assert.deepEqual(up.at(-1), down.at(-1));
});

test('smoothCatmullRom：少于两点原样返回，两点走弓形弧', () => {
  assert.deepEqual(geo.smoothCatmullRom([[1, 2]]), [[1, 2]]);
  assert.equal(geo.smoothCatmullRom([[0, 0], [1, 1]], 8).length, 9);
});

test('smoothCatmullRom：多点平滑首尾守恒且点数 = (n-1)*steps+1', () => {
  const pts = [[0, 0], [1, 2], [3, 1], [4, 3]];
  const steps = 6;
  const out = geo.smoothCatmullRom(pts, steps);
  assert.equal(out.length, (pts.length - 1) * steps + 1);
  assert.deepEqual(out[0], pts[0]);
  assert.deepEqual(out.at(-1), pts.at(-1));
  for (const p of out) assert.ok(Number.isFinite(p[0]) && Number.isFinite(p[1]));
});

test('smoothRouteWayPoints：lat/lon 交换后平滑（ Bishop 约定）', () => {
  // wayPoints 是 [lat, lon]，内部交换为 [lon, lat] 再平滑
  const raw = [[31, 35], [32, 36], [33, 37]];
  const out = geo.smoothRouteWayPoints(raw, 4);
  assert.equal(out.length, (raw.length - 1) * 4 + 1);
  assert.deepEqual(out[0], [35, 31]);
  assert.deepEqual(out.at(-1), [37, 33]);
});

test('smoothClosedRing：退化环（<4 点）原样返回', () => {
  const ring = [[0, 0], [1, 0], [1, 1]];
  assert.deepEqual(geo.smoothClosedRing(ring, 6), ring);
});

test('smoothClosedRing：闭合环平滑后首尾仍闭合', () => {
  const ring = [[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]];
  const out = geo.smoothClosedRing(ring, 4);
  assert.ok(out.length > ring.length);
  assert.ok(near(out[0][0], out.at(-1)[0], 1e-6) && near(out[0][1], out.at(-1)[1], 1e-6));
});
