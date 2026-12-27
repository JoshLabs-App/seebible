/**
 * 远近拉杆「一根杆从现场拉到无限」单测（D-538）。
 * 覆盖：九档刻度、两段换算单调且往返一致、交接回差、交接闸（同一时刻只有一次交接在路上）。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSrc } from './_load.mjs';

const spec = await loadSrc('src/data/scaleRulerSpec.ts');
const zh = await loadSrc('src/i18n/zh.ts');
const en = await loadSrc('src/i18n/en.ts');

test('一根杆九档：3D实景在最底、无限在最顶，位置逐档升高', () => {
  const stops = spec.SCALE_RULER_STOPS;
  // 名字沿用旧沙盘页那排按钮（D-547）：中英文都必须与 i18n 的 cosmic.tiers 逐字相同，不另起名字
  const tierKeys = ['local', 'genesis_all', 'middle_east', 'world_map', 'earth', 'solar', 'galaxy', 'multigalaxy', 'abyss'];
  assert.deepEqual(stops.map((s) => s.label), tierKeys.map((k) => zh.ZH_MESSAGES.cosmic.tiers[k]));
  assert.deepEqual(stops.map((s) => s.labelEn), tierKeys.map((k) => en.EN_MESSAGES.cosmic.tiers[k]));
  assert.deepEqual(stops.map((s) => s.label), ['3D实景', '山谷', '圣地', '中东', '地球', '太阳系', '银河系', '星系群', '无限']);
  // 太空段胶囊上的名字与刻度同一套
  assert.deepEqual([1.7, 2.45, 3.45, 4.85, 7.2].map((lv) => spec.getCosmicBandLabel(lv).label), ['地球', '太阳系', '银河系', '星系群', '无限']);
  assert.equal(stops[0].u, 0);
  assert.equal(stops.at(-1).u, 1);
  for (let i = 1; i < stops.length; i++) assert.ok(stops[i].u > stops[i - 1].u);
  // 地面段带地图镜头，太空段带宇宙层级，一档只属一段
  for (const s of stops) assert.ok((s.zoom !== undefined) !== (s.level !== undefined), s.id);
});

test('交接留回差：往上交出去的线高于往下交回来的线，两段在中间重叠', () => {
  assert.ok(spec.RAIL_TO_GROUND_U < spec.RAIL_TO_SPACE_U);
  assert.ok(spec.RAIL_TO_GROUND_U > 0.5, '交回地图的线必须在「地球」档之上，地球档属于地面段');
  assert.ok(spec.RAIL_SPACE_PREWARM_U < spec.RAIL_TO_SPACE_U);
});

test('地面段：往上拉地图只会越来越远，换算往返一致', () => {
  let prev = Infinity;
  for (let u = 0; u <= spec.RAIL_TO_SPACE_U + 1e-9; u += 0.01) {
    const cam = spec.rulerUToCamera(u);
    assert.ok(cam.zoom <= prev + 1e-9, `u=${u}`);
    prev = cam.zoom;
    assert.ok(Math.abs(spec.zoomToRulerU(cam.zoom) - u) < 1e-6, `u=${u}`);
  }
  // 拉过交接线后地图停在交接那一级，不再往外退
  assert.equal(spec.rulerUToCamera(1).zoom, spec.rulerUToCamera(spec.RAIL_TO_SPACE_U).zoom);
});

test('太空段：往上拉层级只升不降，全程留在太空（不掉回旧沙盘层级），换算往返一致', () => {
  let prev = -Infinity;
  for (let u = 0; u <= 1 + 1e-9; u += 0.01) {
    const lv = spec.rulerUToCosmicLevel(u);
    assert.ok(lv >= 1.24, `u=${u} 层级 ${lv} 低于太空门槛`);
    assert.ok(lv >= prev - 1e-9, `u=${u}`);
    prev = lv;
    if (u >= spec.RAIL_TO_GROUND_U) assert.ok(Math.abs(spec.cosmicLevelToRulerU(lv) - u) < 1e-6, `u=${u}`);
  }
  assert.ok(spec.rulerUToCosmicLevel(1) >= 6.45, '拉到顶必须进「无限」');
  assert.equal(spec.RAIL_SPACE_ENTRY_LEVEL, spec.rulerUToCosmicLevel(spec.RAIL_TO_SPACE_U));
});

test('交接闸：一次交接在路上时，不再发第二次，也不发反方向的', async () => {
  const gate = await loadSrc('src/state/scaleRailHandoff.ts');
  let ran = 0;
  assert.equal(gate.requestRailHandoff('space', () => ran++), true);
  assert.equal(gate.requestRailHandoff('space', () => ran++), false);
  assert.equal(gate.requestRailHandoff('ground', () => ran++), false);
  assert.equal(ran, 1);
  // 对面拉杆挂好才放闸
  gate.settleRailHandoff('ground');
  assert.equal(gate.isRailHandoffPending(), true);
  gate.settleRailHandoff('space');
  assert.equal(gate.isRailHandoffPending(), false);
  assert.equal(gate.requestRailHandoff('ground', () => ran++), true);
  gate.settleRailHandoff('ground');
});

test('交接闸：去太空的交接在切画面前可撤，切画面后不可撤', async () => {
  const gate = await loadSrc('src/state/scaleRailHandoff.ts');
  gate.requestRailHandoff('space', () => undefined);
  gate.cancelRailHandoffToSpace();
  assert.equal(gate.isRailHandoffPending(), false);
  assert.equal(gate.consumeRailHandoffCancel(), true, '被撤销：不切画面');
  assert.equal(gate.consumeRailHandoffCancel(), false, '问过一次即清，不影响之后滚轮进太空');

  gate.requestRailHandoff('space', () => undefined);
  assert.equal(gate.consumeRailHandoffCancel(), false);
  gate.cancelRailHandoffToSpace();
  assert.equal(gate.isRailHandoffPending(), true, '已经开始切画面，撤不掉，等对面挂好');
  gate.settleRailHandoff('space');
});

test('进太空的落点：手拖着就直接落在手的位置；点档位则先落交接那一级再飞过去', async () => {
  const gate = await loadSrc('src/state/scaleRailHandoff.ts');
  const calls = [];
  const set = (lv, instant) => calls.push([lv, instant]);
  gate.applyRailSpaceEntry(set);
  assert.deepEqual(calls, []);
  gate.setRailSpaceEntry(2.2);
  gate.applyRailSpaceEntry(set);
  assert.deepEqual(calls, [[2.2, true]]);
  gate.setRailSpaceEntry(3.45, true);
  gate.applyRailSpaceEntry(set);
  // T9：点档位只先落在交接那一级；飞过去由飞行界面层按时间加速完成（takeRailSpaceFly 取走目标）
  assert.deepEqual(calls.slice(1), [[spec.RAIL_SPACE_ENTRY_LEVEL, true]]);
  gate.applyRailSpaceEntry(set);
  assert.equal(calls.length, 2, '取完即清');
  assert.equal(gate.takeRailSpaceFly(), 3.45);
  assert.equal(gate.takeRailSpaceFly(), null, '取完即清');
  gate.setRailSpaceEntry(2.2);
  assert.equal(gate.takeRailSpaceFly(), null, '手拖着进太空不带飞行目标');
});
