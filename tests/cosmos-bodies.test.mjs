/**
 * 太空段天体真实贴图的升降档规则与小标签对应表单测（事项 243 · T2）。
 * 1. 升降档：靠近的那一颗升、别的退回；有迟滞，不在边界上来回换；离开太空释放。
 * 2. 标签表：太空段层级到标签的对应、天体到标签的对应，与任务书一致；中英成对。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSrc } from './_load.mjs';

const tier = await loadSrc('src/data/cosmicJourney/textureTier.ts');
const kinds = await loadSrc('src/data/cosmosKinds.ts');

test('升降档：都远就都不升；最近的那颗超过阈值才升', () => {
  assert.equal(tier.pickNearBody([{ id: 'jupiter', ratio: 0.01 }, { id: 'saturn', ratio: 0.02 }], null), null);
  assert.equal(tier.pickNearBody([{ id: 'jupiter', ratio: 0.2 }, { id: 'saturn', ratio: 0.02 }], null), 'jupiter');
  assert.equal(tier.pickNearBody([], null), null);
});

test('升降档：同一时间只有一颗；别的颗要大得多才换；已升的那颗低于退档阈值才退', () => {
  // 木星已升，土星比木星大一点点：不换
  assert.equal(tier.pickNearBody([{ id: 'jupiter', ratio: 0.1 }, { id: 'saturn', ratio: 0.11 }], 'jupiter'), 'jupiter');
  // 土星大得多：换
  assert.equal(tier.pickNearBody([{ id: 'jupiter', ratio: 0.08 }, { id: 'saturn', ratio: 0.3 }], 'jupiter'), 'saturn');
  // 木星落到升档阈值与退档阈值之间：仍保持（迟滞）
  assert.equal(tier.pickNearBody([{ id: 'jupiter', ratio: 0.05 }], 'jupiter'), 'jupiter');
  // 木星低于退档阈值：退回
  assert.equal(tier.pickNearBody([{ id: 'jupiter', ratio: 0.03 }], 'jupiter'), null);
  assert.ok(tier.DEMOTE_RATIO < tier.PROMOTE_RATIO);
});

test('释放：层级低于 1.2 或高于 2.85 释放；进来要在 1.28 到 2.7 之间才开始取，取了以后到释放线之前都留着', () => {
  assert.equal(tier.bodyTexturesWanted(1.0, false), false);
  assert.equal(tier.bodyTexturesWanted(1.1, true), false);
  assert.equal(tier.bodyTexturesWanted(1.5, false), true);
  assert.equal(tier.bodyTexturesWanted(2.8, false), false);
  assert.equal(tier.bodyTexturesWanted(2.8, true), true);
  assert.equal(tier.bodyTexturesWanted(3.45, true), false);
});

test('标签：层级到标签的表与任务书一致', () => {
  const at = (l) => kinds.cosmosKindAtLevel(l)?.kind ?? null;
  assert.equal(at(1.2), null);
  assert.equal(at(1.6), 'photo'); // 地球
  assert.equal(at(1.8), 'photo'); // 月球
  assert.equal(kinds.cosmosKindAtLevel(1.6).note.zh, '卫星影像');
  assert.equal(kinds.cosmosKindAtLevel(1.8).note.zh, '月球勘测轨道器相机拼图');
  assert.equal(at(2.0), 'synthetic'); // 太阳与行星
  assert.equal(at(2.45), 'synthetic');
  assert.equal(at(2.86), 'synthetic'); // 恒星星空
  assert.equal(at(3.0), 'synthetic');
  assert.equal(at(3.45), 'schematic'); // 星云、星团、星系
  assert.equal(at(5.7), 'schematic'); // 宇宙网
  assert.equal(at(7.2), 'schematic'); // 无限
  const rows = kinds.LEVEL_KIND_TABLE;
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i].from > rows[i - 1].from, '表按层级从小到大');
});

test('标签：天体到标签；四种类型、说明都中英成对', () => {
  assert.equal(kinds.BODY_KIND.moon.kind, 'photo');
  assert.equal(kinds.BODY_KIND.earth.kind, 'photo');
  for (const id of ['sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']) assert.equal(kinds.BODY_KIND[id].kind, 'synthetic', id);
  assert.equal(kinds.BODY_KIND.jupiter.note.zh, '据 NASA 数据加工的贴图，不是一张照片');
  assert.deepEqual(Object.keys(kinds.COSMOS_KIND_LABEL).sort(), ['artist', 'photo', 'schematic', 'synthetic']);
  assert.equal(kinds.COSMOS_KIND_LABEL.photo.zh, '实拍');
  assert.equal(kinds.COSMOS_KIND_LABEL.synthetic.zh, '合成纹理');
  assert.equal(kinds.COSMOS_KIND_LABEL.schematic.zh, '示意');
  assert.equal(kinds.COSMOS_KIND_LABEL.artist.zh, '艺术家构想');
  for (const l of Object.values(kinds.COSMOS_KIND_LABEL)) assert.ok(l.zh && l.en);
  for (const row of kinds.LEVEL_KIND_TABLE) assert.ok(row.info.note.zh && row.info.note.en);
  // 银河、星云、无限不在天体表里，按层级取
  assert.equal(kinds.cosmosKindForBody('galaxy', 3.45).kind, 'schematic');
  assert.equal(kinds.cosmosKindForBody('infinity', 7.2).kind, 'schematic');
});

test('标签：真实贴图没在用（关了、断网、取不到）就如实退回「示意」，地球的卫星影像不受影响', () => {
  const off = { bodies: false, sky: false };
  assert.equal(kinds.cosmosKindAtLevel(1.6, off).kind, 'photo');
  assert.equal(kinds.cosmosKindAtLevel(1.8, off).kind, 'schematic');
  assert.equal(kinds.cosmosKindAtLevel(2.0, off).kind, 'schematic');
  assert.equal(kinds.cosmosKindAtLevel(2.86, off).kind, 'schematic');
  assert.equal(kinds.cosmosKindAtLevel(2.0, { bodies: true, sky: false }).kind, 'synthetic');
  assert.equal(kinds.cosmosKindAtLevel(2.86, { bodies: true, sky: false }).kind, 'schematic');
  assert.equal(kinds.cosmosKindForBody('jupiter', 2.12, off).kind, 'schematic');
  assert.equal(kinds.cosmosKindForBody('earth', 1.6, off).kind, 'photo');
});
