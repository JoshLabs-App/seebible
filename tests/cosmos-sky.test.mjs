/**
 * 真实全天星图对齐单测（事项 243 · T3）：
 * 1. 标名恒星：赤经赤纬经「赤道到银道、银道到银河模型坐标」得到的方向，要和 HYG 星表（近邻恒星）里同一颗星在模型里的方向重合（2 度以内）。
 * 2. 同一个方向再按着色器的算法换成星图图面坐标，要落在 NASA 星图按赤经赤纬算出的像素上（4K 图 2 像素以内）。
 * 3. 银心方向落在星图的人马座一带，层级淡入淡出区间符合任务书。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSrc } from './_load.mjs';

const gal = await loadSrc('src/data/cosmicJourney/galactic.ts');
const near = await loadSrc('src/data/cosmicJourney/nearStarCatalog.ts');
const neb = await loadSrc('src/data/cosmicJourney/nebulaCatalog.ts');
const sky = await loadSrc('src/data/cosmicJourney/skyMap.ts');

// 赤经 [时分秒]、赤纬 [度分秒]（J2000，SIMBAD）
const STARS = {
  sirius: { ra: [6, 45, 8.917], dec: [-16, 42, 58.02] },
  vega: { ra: [18, 36, 56.336], dec: [38, 47, 1.28] },
  antares: { ra: [16, 29, 24.46], dec: [-26, 25, 55.2] },
  betelgeuse: { ra: [5, 55, 10.305], dec: [7, 24, 25.43] },
};
const angDeg = (a, b) => (Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180) / Math.PI;

test('标名恒星：模型方向与 HYG 里同一颗星重合（2 度以内），图面落点与赤经赤纬像素一致（2 像素以内）', () => {
  const hyg = near.decodeNearStars();
  for (const [key, s] of Object.entries(STARS)) {
    const [l, b] = neb.equatorialToGalactic(s.ra, s.dec);
    const model = gal.galacticDir(l, b);
    const h = hyg[near.NAMED_STAR_INDEX[key]];
    const hygDir = gal.galacticDir(h.l, h.b);
    assert.ok(angDeg(model, hygDir) < 2, `${key} 与 HYG 差 ${angDeg(model, hygDir).toFixed(3)} 度`);
    const [u, v] = sky.skyUvFromModelDir(model);
    const raH = s.ra[0] + s.ra[1] / 60 + s.ra[2] / 3600;
    const decD = Math.sign(s.dec[0]) * (Math.abs(s.dec[0]) + s.dec[1] / 60 + s.dec[2] / 3600);
    const wantU = 0.5 - raH / 24;
    const wantV = 0.5 + decD / 180;
    const du = Math.min(Math.abs(u - (wantU < 0 ? wantU + 1 : wantU)), 1 - Math.abs(u - (wantU < 0 ? wantU + 1 : wantU))) * 4096;
    const dv = Math.abs(v - wantV) * 2048;
    assert.ok(du < 2 && dv < 2, `${key} 图面差 ${du.toFixed(2)}、${dv.toFixed(2)} 像素`);
  }
});

test('银心方向落在星图的人马座一带（赤经 17.76 时、赤纬 -28.9 度）', () => {
  const [u, v] = sky.skyUvFromModelDir(gal.galacticDir(0, 0));
  assert.ok(Math.abs(u - (1.5 - 17.7603 / 24)) < 0.002, `u=${u}`);
  assert.ok(Math.abs(v - (0.5 - 28.936 / 180)) < 0.002, `v=${v}`);
});

test('银道面（银纬 0）在图面上是一条连续曲线：相邻银经的图面落点不跳（除赤经回绕处）', () => {
  let prev = sky.skyUvFromModelDir(gal.galacticDir(0, 0));
  for (let l = 2; l <= 360; l += 2) {
    const cur = sky.skyUvFromModelDir(gal.galacticDir(l, 0));
    const du = Math.min(Math.abs(cur[0] - prev[0]), 1 - Math.abs(cur[0] - prev[0]));
    assert.ok(du < 0.03 && Math.abs(cur[1] - prev[1]) < 0.03, `银经 ${l} 处跳变`);
    prev = cur;
  }
});

test('层级：1.5 以下不可见、1.75 起满、3.15 起淡出、3.35 起全无；淡出区间内单调', () => {
  assert.equal(sky.skyLevelWeight(1.5), 0);
  assert.equal(sky.skyLevelWeight(1.75), 1);
  assert.equal(sky.skyLevelWeight(3.15), 1);
  assert.equal(sky.skyLevelWeight(3.35), 0);
  let last = 1;
  for (let l = 3.15; l <= 3.35; l += 0.01) {
    const w = sky.skyLevelWeight(l);
    assert.ok(w <= last + 1e-9);
    last = w;
  }
});
