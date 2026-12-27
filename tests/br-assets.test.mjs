// 首屏大文件预压 brotli（scripts/precompress-assets.mjs + worker/br-assets.js）：
// 压哪些只看 wrangler.toml；边缘服务只在浏览器收 br 且预压文件在时才回 br，其余一律交还原路径。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { BR_DIR, brAssetPrefixes, precompressAssets } from '../scripts/precompress-assets.mjs';
import { acceptsBrotli, handleBrotliAsset } from '../worker/br-assets.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = [];
after(() => tmp.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

test('wrangler.toml 列了首屏地图引擎的大文件前缀', () => {
  const p = brAssetPrefixes(ROOT);
  assert.ok(p.includes('vendor-maplibre-'));
  assert.ok(p.includes('maplibre-gl-worker-'));
});

test('只压列了前缀的 js / css，压出来能原样解开', () => {
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'br-assets-'));
  tmp.push(dist);
  fs.mkdirSync(path.join(dist, 'assets'));
  const big = 'function f(){return 1+1}\n'.repeat(4000);
  fs.writeFileSync(path.join(dist, 'assets/vendor-maplibre-AAAA.js'), big);
  fs.writeFileSync(path.join(dist, 'assets/maplibre-gl-worker-BBBB.mjs'), big);
  fs.writeFileSync(path.join(dist, 'assets/other-CCCC.js'), big);
  const done = precompressAssets(dist, ROOT);
  assert.deepEqual(done.map((d) => d.file).sort(), ['maplibre-gl-worker-BBBB.mjs', 'vendor-maplibre-AAAA.js']);
  const back = zlib.brotliDecompressSync(fs.readFileSync(path.join(dist, BR_DIR, 'assets/vendor-maplibre-AAAA.js.br'))).toString();
  assert.equal(back, big);
  assert.ok(!fs.existsSync(path.join(dist, BR_DIR, 'assets/other-CCCC.js.br')));
});

const req = (enc, extra = {}) => new Request('https://kd.askbible.me/assets/vendor-maplibre-AAAA.js', { headers: { ...(enc ? { 'accept-encoding': enc } : {}), ...extra } });
const envWith = (status = 200, ct = 'application/octet-stream') => ({
  ASSETS: { fetch: async () => new Response(status === 200 ? 'BR-BYTES' : 'nope', { status, headers: { 'content-type': ct } }) },
});
const url = new URL('https://kd.askbible.me/assets/vendor-maplibre-AAAA.js');

test('只有 Accept-Encoding 明确带 br 才算收 br', () => {
  assert.equal(acceptsBrotli(req('gzip, deflate, br, zstd')), true);
  assert.equal(acceptsBrotli(req('br')), true);
  assert.equal(acceptsBrotli(req('gzip')), false);
  assert.equal(acceptsBrotli(req('')), false);
  assert.equal(acceptsBrotli(req('xbr')), false);
});

test('收 br 且预压文件在：回 br 与长缓存头', async () => {
  const res = await handleBrotliAsset(req('gzip, br'), envWith(), url);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-encoding'), 'br');
  assert.equal(res.headers.get('content-type'), 'text/javascript; charset=utf-8');
  assert.match(res.headers.get('cache-control'), /immutable/);
  assert.match(res.headers.get('vary'), /Accept-Encoding/);
  assert.equal(await res.text(), 'BR-BYTES');
});

test('不收 br / 带 Range / 预压文件缺失 / 被回成网页 / 路径不对：全部交还原路径', async () => {
  assert.equal(await handleBrotliAsset(req('gzip'), envWith(), url), null);
  assert.equal(await handleBrotliAsset(req('br', { range: 'bytes=0-9' }), envWith(), url), null);
  assert.equal(await handleBrotliAsset(req('br'), envWith(404), url), null);
  assert.equal(await handleBrotliAsset(req('br'), envWith(200, 'text/html'), url), null);
  assert.equal(await handleBrotliAsset(req('br'), envWith(), new URL('https://kd.askbible.me/assets/x/../../etc.js')), null);
  assert.equal(await handleBrotliAsset(req('br'), envWith(), new URL('https://kd.askbible.me/assets/logo.png')), null);
  assert.equal(await handleBrotliAsset(req('br'), {}, url), null);
});
