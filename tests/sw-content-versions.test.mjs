// 离线缓存内容指纹（体检 H1）：不带版本的目录，文件一换指纹就得变；没换就不能变；只动一个目录不牵连别的目录。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import {
  SW_CONTENT_PLACEHOLDER,
  computeContentVersions,
  readStampedVersions,
  readSwPrefixes,
  stampSwContentVersions,
  verifySwContentVersions,
} from '../scripts/sw-content-versions.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SW_SOURCE = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');

const tmpDirs = [];
after(() => tmpDirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

function makeDist(files) {
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'sw-content-'));
  tmpDirs.push(dist);
  fs.writeFileSync(path.join(dist, 'sw.js'), SW_SOURCE);
  for (const [rel, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dist, rel)), { recursive: true });
    fs.writeFileSync(path.join(dist, rel), body);
  }
  return dist;
}

const BASE = {
  'sprites/a.webp': 'a1',
  'sprites/map/b.webp': 'b1',
  'models/m.glb': 'm1',
  'assetlib/catalog-index.json': '{"v":1}',
  'assetlib/lib/x/near.aaaa1111.webp': 'hashed-1',
  'assets/index-abc123.js': 'js-1',
  'boot-poster.webp': 'poster-1',
  'dem-tiles/boot-pack.bin': 'dem-1',
  'audio/x.m4a': 'audio-1',
};

test('sw.js 的缓存优先目录都算指纹，文件名自带哈希的两个目录不算', () => {
  const { versioned, hashed } = readSwPrefixes(SW_SOURCE);
  assert.deepEqual(hashed, ['/assets/', '/assetlib/lib/']);
  for (const p of ['/dem/', '/sprites/', '/textures/', '/cosmic/', '/assetlib/', '/models/', '/dem-tiles/', '/fonts/', '/basis/', '/boot-poster.webp', '/audio/', '/audio-bank/']) {
    assert.ok(versioned.includes(p), `${p} 应算内容指纹`);
  }
  assert.ok(!versioned.includes('/assets/'));
});

test('内容没变指纹不变；换一个文件只有它所在目录的指纹变', () => {
  const a = computeContentVersions(makeDist(BASE), SW_SOURCE);
  const same = computeContentVersions(makeDist(BASE), SW_SOURCE);
  assert.deepEqual(a, same, '同样的文件在另一个目录里重算，指纹应完全一样');

  const replaced = computeContentVersions(makeDist({ ...BASE, 'sprites/map/b.webp': 'b2' }), SW_SOURCE);
  assert.notEqual(replaced['/sprites/'], a['/sprites/'], '原地替换一张图，/sprites/ 指纹必须变');
  for (const p of Object.keys(a).filter((k) => k !== '/sprites/')) assert.equal(replaced[p], a[p], `${p} 没动，指纹不该变`);

  const added = computeContentVersions(makeDist({ ...BASE, 'models/new.glb': 'n1' }), SW_SOURCE);
  assert.notEqual(added['/models/'], a['/models/'], '新增文件，指纹必须变');
  const { 'models/m.glb': _gone, ...withoutModel } = BASE;
  assert.notEqual(computeContentVersions(makeDist(withoutModel), SW_SOURCE)['/models/'], a['/models/'], '删文件，指纹必须变');

  const catalog = computeContentVersions(makeDist({ ...BASE, 'assetlib/catalog-index.json': '{"v":2}' }), SW_SOURCE);
  assert.notEqual(catalog['/assetlib/'], a['/assetlib/'], '资产目录 JSON 改了，/assetlib/ 指纹必须变');
  const lib = computeContentVersions(makeDist({ ...BASE, 'assetlib/lib/x/near.bbbb2222.webp': 'hashed-2' }), SW_SOURCE);
  assert.equal(lib['/assetlib/'], a['/assetlib/'], '文件名自带哈希的 /assetlib/lib/ 不参与指纹');

  const poster = computeContentVersions(makeDist({ ...BASE, 'boot-poster.webp': 'poster-2' }), SW_SOURCE);
  assert.notEqual(poster['/boot-poster.webp'], a['/boot-poster.webp']);
});

test('写进 sw.js 后：占位符消失、能读回、把关通过；之后产物再变把关要拦', () => {
  const dist = makeDist(BASE);
  assert.equal(verifySwContentVersions(dist).length, 1, '没写指纹时把关应报错');
  const versions = stampSwContentVersions(dist);
  const stamped = fs.readFileSync(path.join(dist, 'sw.js'), 'utf8');
  assert.ok(!stamped.includes(SW_CONTENT_PLACEHOLDER));
  assert.deepEqual(readStampedVersions(stamped), versions);
  assert.deepEqual(verifySwContentVersions(dist), []);
  fs.writeFileSync(path.join(dist, 'sprites/a.webp'), 'a2');
  assert.ok(verifySwContentVersions(dist).some((m) => m.includes('/sprites/')), '指纹和产物对不上时把关应报错');
});

/** 在沙箱里把 sw.js 跑起来，取出它算的缓存名 */
function loadSw(source) {
  const sandbox = { self: { addEventListener() {}, location: { origin: 'https://kd.askbible.me' } }, caches: {}, URL, fetch() {} };
  vm.runInNewContext(`${source}\nself.__t = { ACTIVE_CACHES, ASSET_CACHE, assetCacheFor, contentPrefixOf };`, sandbox);
  return sandbox.self.__t;
}

test('sw.js：带指纹的目录各用自己的缓存，内容变了缓存名跟着变，旧缓存不在保留名单里', () => {
  const dist1 = makeDist(BASE);
  stampSwContentVersions(dist1);
  const sw1 = loadSw(fs.readFileSync(path.join(dist1, 'sw.js'), 'utf8'));
  const dist2 = makeDist({ ...BASE, 'sprites/a.webp': 'a2' });
  stampSwContentVersions(dist2);
  const sw2 = loadSw(fs.readFileSync(path.join(dist2, 'sw.js'), 'utf8'));

  const oldSprites = sw1.assetCacheFor('/sprites/a.webp');
  const newSprites = sw2.assetCacheFor('/sprites/a.webp');
  assert.match(oldSprites, /^seebible-content-sprites-[0-9a-f]{12}$/);
  assert.notEqual(newSprites, oldSprites);
  assert.ok(!sw2.ACTIVE_CACHES.has(oldSprites), '旧的 /sprites/ 缓存应在升级时被清掉');
  assert.ok(sw2.ACTIVE_CACHES.has(newSprites));
  assert.equal(sw2.assetCacheFor('/models/m.glb'), sw1.assetCacheFor('/models/m.glb'), '没动的目录缓存名不变，不白白重新下载');

  assert.equal(sw2.assetCacheFor('/assets/index-abc123.js'), sw2.ASSET_CACHE);
  assert.equal(sw2.assetCacheFor('/assetlib/lib/x/near.aaaa1111.webp'), sw2.ASSET_CACHE);
  assert.match(sw2.assetCacheFor('/assetlib/catalog-index.json'), /^seebible-content-assetlib-[0-9a-f]{12}$/);
  assert.match(sw2.assetCacheFor('/boot-poster.webp'), /^seebible-content-boot-poster-webp-[0-9a-f]{12}$/);
});

test('没经过构建的 sw.js 源文件照常能用（全部退回原缓存）', () => {
  const sw = loadSw(SW_SOURCE);
  assert.equal(sw.contentPrefixOf('/sprites/a.webp'), null);
  assert.equal(sw.assetCacheFor('/sprites/a.webp'), sw.ASSET_CACHE);
});
