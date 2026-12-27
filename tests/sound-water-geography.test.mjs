/**
 * 水声与地貌对得上（O-69）：海边海浪、加利利海湖水、河溪流水、内陆不放水声。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { applyWaterGeography } from '../scripts/sound-script/water-geography.mjs';

const run = (beat, amb, book = 'acts', ch = 1, pinned) => {
  const text = `${beat.title || ''} ${beat.event || ''} ${beat.placeLabel || ''}`;
  applyWaterGeography(book, ch, beat, text, amb, pinned);
  return amb;
};

test('海边的港口保留海港声，内陆只是提到港口名的去掉', () => {
  assert.ok(run({ placeId: 'ap_joppa', placeLabel: '约帕硝皮匠西门家', title: '彼得在约帕见异象' }, { harbor_dockside: 0.19 }).harbor_dockside);
  assert.equal(run({ placeId: 'ap_jerusalem', placeLabel: '耶路撒冷', title: '送扫罗下该撒利亚' }, { harbor_dockside: 0.19 }).harbor_dockside, undefined);
  assert.equal(run({ placeId: 'gp_caesarea_philippi', placeLabel: '该撒利亚腓立比境内', title: '彼得认基督' }, { harbor_dockside: 0.19 }, 'matt', 16).harbor_dockside, undefined);
  assert.equal(run({ placeId: 'ap_joppa', placeLabel: '吕大', title: '医好以尼雅' }, { harbor_dockside: 0.19 }).harbor_dockside, undefined);
});

test('加利利海是湖：海浪换成湖水，船声换成湖上木船声', () => {
  const amb = run({ placeId: 'gp_capernaum', placeLabel: '加利利海边', title: '夜渡加利利海平静风浪' }, { deep_ocean: 0.17, ship_creak_sail: 0.19 }, 'mark', 4);
  assert.equal(amb.deep_ocean, undefined);
  assert.ok(amb.lake_water && amb.lake_boat);
  assert.equal(amb.ship_creak_sail, undefined);
  assert.equal(amb.river_brook, undefined);
});

test('「河东」是地界、井没有流水：去掉流水声；真在河边的保留', () => {
  assert.equal(run({ placeId: 'ex_nebo', placeLabel: '约旦河东摩押地', title: '设河东三逃城' }, { river_brook: 0.18 }, 'deu', 4).river_brook, undefined);
  assert.equal(run({ placeId: 'gen_haran', placeLabel: '拿鹤城外的水井', title: '井旁遇见利百加' }, { river_brook: 0.18 }, 'gen', 24).river_brook, undefined);
  assert.ok(run({ placeId: 'ex_gilgal', placeLabel: '约旦河渡口', title: '约柜入河断流' }, { river_brook: 0.22 }, 'josh', 3).river_brook);
  assert.ok(run({ placeId: 'gp_bethany_jordan', placeLabel: '约但河外伯大尼', title: '安得烈跟从主' }, { river_brook: 0.18 }, 'john', 1).river_brook);
});

test('逐卷逐章专门规则定下的水声不按关键词删', () => {
  assert.ok(run({ placeId: 'ke_jerusalem_temple', placeLabel: '写作地未明记', title: '耶和华是我的牧者' }, { river_brook: 0.2 }, 'ps', 23, new Set(['river_brook'])).river_brook);
});

test('已编译的声景剧本：徒 10 是海港海浪；加利利海各章没有海浪；该撒利亚腓立比没有海港声', () => {
  const load = (b) => JSON.parse(fs.readFileSync(new URL(`../public/data/sound-script/${b}.json`, import.meta.url), 'utf8')).chapters;
  for (const beat of load('acts')['10']) {
    assert.ok(beat.amb.harbor_dockside, `徒 10:${beat.from} 应有海港海浪`);
    assert.equal(beat.amb.river_brook, undefined);
  }
  for (const [b, chs] of [['mark', [4, 5, 6]], ['matt', [8, 13, 14]], ['john', [6, 21]], ['luke', [5, 8]]]) {
    for (const ch of chs) for (const beat of load(b)[String(ch)]) assert.equal(beat.amb.deep_ocean, undefined, `${b} ${ch}:${beat.from} 加利利海不该放海浪`);
  }
  for (const beat of load('matt')['16']) assert.equal(beat.amb.harbor_dockside, undefined);
});
