/**
 * 嵌入标点接口（宿主专题主图）：网址 markers 解析、清洗、入站白名单、出站 targetOrigin、取景缩放。
 * 接口格式与 AskBible 侧约定死，改字段名 / 消息 type 前先看 embedMarkers.ts 头注。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSrc } from './_load.mjs';

const mod = await loadSrc('src/features/seamless/embedMarkers.ts');
const { sanitizeEmbedMarkers, parseEmbedMarkersParam, isAllowedHostOrigin, hostTargetOrigin, embedMarkersBounds, embedMarkerFocusZoom } = mod;

test('网址 markers + selected 解析，含 level 与 kind:paul', () => {
  const markers = [
    { id: 'peter', lat: 41.9, lng: 12.45, title: '彼得 · 罗马', level: 'tradition' },
    { id: 'paul', lat: 37.98, lng: 23.72, title: '保罗 · 雅典', level: 'bible', kind: 'paul' },
    { id: 'thomas', lat: 13.08, lng: 80.27, title: '多马 · 印度', level: 'legend' },
  ];
  const q = `?embed=1&markers=${encodeURIComponent(JSON.stringify(markers))}&selected=paul`;
  const parsed = parseEmbedMarkersParam(q);
  assert.equal(parsed.selectedId, 'paul');
  assert.deepEqual(parsed.markers, markers);
});

test('没带 markers 或 JSON 解不开：空标点，地图照常开', () => {
  assert.deepEqual(parseEmbedMarkersParam('?embed=1'), { markers: [], selectedId: null });
  assert.deepEqual(parseEmbedMarkersParam('?embed=1&markers=not-json').markers, []);
  assert.deepEqual(parseEmbedMarkersParam('?embed=1&markers=%7B%7D').markers, []);
});

test('清洗：字段不全、坐标越界、id 重复丢掉，未知 level / kind 照收或去掉', () => {
  const out = sanitizeEmbedMarkers([
    { id: 'a', lat: 31.7, lng: 35.2, title: '耶路撒冷' },
    { id: 'a', lat: 1, lng: 1, title: '重复' },
    { id: 'b', lat: 999, lng: 35.2, title: '越界' },
    { id: 'c', lat: '31', lng: 35.2, title: '坐标不是数' },
    { lat: 31, lng: 35, title: '没 id' },
    { id: 'd', lat: 31, lng: 35, title: '' },
    { id: 'e', lat: 31, lng: 35, title: '未知等级', level: 'maybe', kind: 'paul' },
    'junk',
    null,
  ]);
  assert.deepEqual(out.map((m) => m.id), ['a', 'e']);
  assert.equal(out[1].level, undefined);
  assert.equal(out[1].kind, 'paul');
  assert.deepEqual(sanitizeEmbedMarkers('nope'), []);
});

test('入站白名单：AskBible 三源 + localhost 任意端口，其余忽略', () => {
  for (const ok of ['https://askbible.me', 'https://xd.askbible.me', 'https://www.askbible.me', 'http://localhost:5173', 'http://127.0.0.1:8080', 'https://localhost']) {
    assert.equal(isAllowedHostOrigin(ok), true, ok);
  }
  for (const bad of ['https://evil.example', 'https://askbible.me.evil.example', 'https://sub.askbible.me', 'http://askbible.me', '', 'null']) {
    assert.equal(isAllowedHostOrigin(bad), false, bad);
  }
});

test('出站 targetOrigin：优先 referrer 源，拿不到才 *', () => {
  assert.equal(hostTargetOrigin('https://askbible.me/apostles'), 'https://askbible.me');
  assert.equal(hostTargetOrigin(''), '*');
  assert.equal(hostTargetOrigin('not a url'), '*');
});

test('取景：范围与定位缩放（专题图约 5~6 级，单点 7.5，近距离封顶 9）', () => {
  const med = [
    { id: 'a', lat: 31.7, lng: 35.2, title: '耶路撒冷' },
    { id: 'b', lat: 41.9, lng: 12.45, title: '罗马' },
    { id: 'c', lat: 37.98, lng: 23.72, title: '雅典' },
  ];
  assert.deepEqual(embedMarkersBounds(med), [[12.45, 31.7], [35.2, 41.9]]);
  assert.equal(embedMarkersBounds([]), null);
  const z = embedMarkerFocusZoom(med, 900, 600);
  assert.ok(z >= 5 && z <= 6.5, `zoom ${z}`);
  assert.equal(embedMarkerFocusZoom([med[0]], 900, 600), 7.5);
  const near = [
    { id: 'a', lat: 31.78, lng: 35.23, title: '甲' },
    { id: 'b', lat: 31.79, lng: 35.24, title: '乙' },
  ];
  assert.equal(embedMarkerFocusZoom(near, 900, 600), 9);
});
