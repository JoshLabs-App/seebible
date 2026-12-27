/**
 * 「图片与数据来源」页数据单测（事项 243 · T7）：
 * 1. 每条 published 的图集记录与贴图记录都出现在来源页数据里，署名原文、授权名原样；hold 的不出现；以后加一条自动多一行。
 * 2. 静态部分必有的组与行都在，写了 pending 的行有中英「待核」说明。
 * 3. 蛇夫座 ρ 云的距离行同时写出 460 与 390 光年和出处；天文馆 weic2316a 的距离出处与它一致。
 * 4. HYG 近邻星表的可下载文件与内置星表一致（改了星表要重新跑 scripts/gen-near-stars-csv.mjs）。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadSrc } from './_load.mjs';
import { buildNearStarsCsv, CSV_PATH } from '../scripts/gen-near-stars-csv.mjs';

const src = await loadSrc('src/data/cosmos/cosmosSources.ts');
const read = (p) => JSON.parse(readFileSync(new URL(`../public/data/packs/cosmos/${p}`, import.meta.url), 'utf8'));
const sources = read('sources.json');
const exhibits = read('exhibits.json').items;
const textures = read('textures.json').items;

const rowsOf = (groups) => groups.flatMap((g) => g.rows);

test('图集与贴图：每条 published 都出现，署名与授权原样', () => {
  const rows = rowsOf(src.buildSourceGroups(sources, exhibits, textures));
  for (const e of exhibits.filter((x) => x.status === 'published')) {
    const r = rows.find((x) => x.id === e.id);
    assert.ok(r, `图集 ${e.id} 没出现`);
    assert.equal(r.credit, e.credit);
    assert.equal(r.license.name, e.license.name);
    assert.equal(r.pageUrl, e.pageUrl);
  }
  for (const t of textures.filter((x) => x.status === 'published')) {
    const r = rows.find((x) => x.id === t.id);
    assert.ok(r, `贴图 ${t.id} 没出现`);
    assert.equal(r.credit, t.credit);
    assert.equal(r.license.name, t.license.name);
  }
});

test('以后加一条 published 自动多一行；hold 的不出现', () => {
  const before = rowsOf(src.buildSourceGroups(sources, exhibits, textures)).length;
  const extraE = { ...exhibits[0], id: 'zz-new', status: 'published' };
  const extraT = { ...textures[0], id: 'zz-tex', status: 'published' };
  const holdE = { ...exhibits[0], id: 'zz-hold', status: 'hold' };
  const holdT = { ...textures[0], id: 'zz-hold-tex', status: 'hold' };
  const rows = rowsOf(src.buildSourceGroups(sources, [...exhibits, extraE, holdE], [...textures, extraT, holdT]));
  assert.equal(rows.length, before + 2);
  assert.ok(rows.some((r) => r.id === 'zz-new') && rows.some((r) => r.id === 'zz-tex'));
  assert.ok(!rows.some((r) => r.id === 'zz-hold' || r.id === 'zz-hold-tex'));
});

test('贴图按来源站点分组：NASA 与 Solar System Scope 各一组，未知站点进「其他」', () => {
  const g = src.textureGroups(textures);
  assert.deepEqual(g.map((x) => x.id), ['textures-nasa', 'textures-sss']);
  assert.ok(g[0].rows.some((r) => r.id === 'moon') && g[0].rows.some((r) => r.id === 'nasa-starmap'));
  assert.ok(g[1].rows.some((r) => r.id === 'jupiter'));
  const odd = [{ ...textures[0], id: 'odd', pageUrl: 'https://example.org/x' }];
  assert.deepEqual(src.textureGroups(odd).map((x) => x.id), ['textures-other']);
});

test('每组都标类型；静态组的必有项都在；pending 有中英说明', () => {
  const groups = src.buildSourceGroups(sources, exhibits, textures);
  for (const g of groups) assert.ok(g.kinds.length >= 1, `${g.id} 没标类型`);
  const ids = new Set(rowsOf(groups).map((r) => r.id));
  for (const id of ['eox-s2cloudless-2024', 'terrarium', 'nasa-black-marble-2016', 'esri-world-imagery', 'hyg-v41', 'rho-oph-distance', 'galactic-center-distance']) {
    assert.ok(ids.has(id), `缺 ${id}`);
  }
  for (const r of rowsOf(groups)) if (r.pending) assert.ok(r.pending.zh && r.pending.en);
  const order = groups.map((g) => g.id);
  assert.ok(order.indexOf('earth-day') < order.indexOf('textures-nasa') && order.indexOf('near-stars') < order.indexOf('gallery'));
});

test('ρ 云距离：来源页与天文馆记录写同一套出处，两个数都在', () => {
  const rho = sources.groups.flatMap((g) => g.rows).find((r) => r.id === 'rho-oph-distance');
  const text = `${rho.credit} ${rho.creditNote.zh} ${rho.edits.zh}`;
  assert.match(text, /Bontemps/);
  assert.match(text, /140 ± 10 pc/);
  assert.match(text, /390 光年/);
  const web = exhibits.find((e) => e.id === 'weic2316a');
  assert.equal(web.distanceLy, 460);
  assert.match(web.distanceSource, /Bontemps/);
  assert.match(web.distanceSource, /390 光年/);
  assert.match(web.distanceNote, /390/);
  assert.ok(!web.unverified.includes('distance'));
});

test('HYG：可下载的 CSV 与内置星表一致，来源行写 CC BY-SA 4.0', async () => {
  const csv = await buildNearStarsCsv();
  assert.equal(readFileSync(CSV_PATH, 'utf8'), csv, 'near-stars-hyg41.csv 过期，请重跑 node scripts/gen-near-stars-csv.mjs');
  const hyg = sources.groups.flatMap((g) => g.rows).find((r) => r.id === 'hyg-v41');
  assert.equal(hyg.license.name, 'CC BY-SA 4.0');
  assert.equal(hyg.download.path, '/data/packs/cosmos/near-stars-hyg41.csv');
  assert.match(csv, /CC BY-SA 4\.0/);
  const head = readFileSync(new URL('../src/data/cosmicJourney/nearStarCatalog.ts', import.meta.url), 'utf8').slice(0, 2500);
  assert.match(head, /HYG/);
  assert.match(head, /CC BY-SA 4\.0/);
});

test('不背书声明中英都在', () => {
  assert.equal(src.NOT_ENDORSED.zh, '本应用不是 NASA、ESA、CSA、STScI、ESO 的官方产品，也没有得到它们的背书。');
  assert.match(src.NOT_ENDORSED.en, /not endorsed by them/);
  assert.deepEqual(sources.disclaimer, src.NOT_ENDORSED);
});
