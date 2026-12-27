/**
 * 地名图片落地（D-559）：图片接地阴影 / 渐隐、地形底座压平的纯函数。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSrc } from './_load.mjs';

const pic = await loadSrc('src/engine/seamless/landmarkPictureGround.ts');
const pad = await loadSrc('src/engine/seamless/demPad.ts');

function blob(w, h, x0, y0, x1, y1) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) data.set([200, 160, 90, 255], (y * w + x) * 4);
  return { width: w, height: h, data };
}

test('落地处理：找得到落脚椭圆，落脚在外框底部', () => {
  const img = blob(100, 100, 20, 30, 80, 90);
  const f = pic.findFootprint(img);
  assert.ok(f);
  assert.equal(f.maxY, 89);
  assert.ok(f.cy < f.maxY && f.cy > f.minY, '落脚中心在外框里');
  assert.ok(Math.abs(f.cx - 49.5) < 1, `落脚中心水平居中，实际 ${f.cx}`);
});

test('落地处理：底边落在落脚前缘附近，水平居中，原像素还在', () => {
  const img = blob(100, 100, 20, 30, 80, 90);
  const out = pic.groundPicture(img);
  assert.ok(out.height >= 90 && out.height <= 90 + 20, `底边不能多出太多空白：${out.height}`);
  assert.ok(Math.abs(out.width / 2 - (out.width - 1) / 2) < 1);
  // 图片中心像素仍是原色（不透明）
  const mx = Math.floor(out.width / 2);
  const i = (50 * out.width + mx) * 4;
  assert.equal(out.data[i + 3], 255);
  assert.equal(out.data[i], 200);
});

test('落地处理：落脚区边缘渐隐，上部轮廓保持清晰；阴影在图外一圈出现', () => {
  const img = blob(100, 100, 20, 30, 80, 90);
  const out = pic.groundPicture(img);
  const dx = Math.round(out.width / 2 - 49.5);
  const at = (x, y) => out.data[(y * out.width + x + dx) * 4 + 3];
  assert.equal(at(50, 31), 255, '上部边缘不渐隐');
  assert.ok(at(21, 85) < 255, '落脚区边缘渐隐');
  assert.ok(at(19, 82) > 0, '图外一圈有接地阴影');
});

test('落地处理：全透明图原样返回', () => {
  const img = { width: 8, height: 8, data: new Uint8ClampedArray(8 * 8 * 4) };
  assert.equal(pic.groundPicture(img), img);
});

function terrarium(size, elev) {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const v = elev(i % size, Math.floor(i / size)) + 32768;
    data[i * 4] = Math.floor(v / 256);
    data[i * 4 + 1] = Math.floor(v % 256);
    data[i * 4 + 2] = Math.floor((v - Math.floor(v)) * 256);
    data[i * 4 + 3] = 255;
  }
  return data;
}
const decode = (d, i) => d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;

// z13 瓦片（西奈山一带），底座放在瓦片正中
function tileCenter(z, lat0 = 28.54) {
  const n = 2 ** z;
  const lon = 33.97;
  const x = Math.floor(((lon + 180) / 360) * n);
  const rad = (lat0 * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n);
  return { x, y };
}

test('地形底座：压平中心、四周缓缓接回、远处不动', () => {
  const z = 12;
  const { x, y } = tileCenter(z);
  const size = 64;
  const rough = (i, j) => 1000 + ((i * 7 + j * 13) % 40) * 10; // 起伏 400m
  const data = terrarium(size, rough);
  const orig = Uint8ClampedArray.from(data);
  // 底座摆在这张瓦片中心
  const west = (x / 2 ** z) * 360 - 180;
  const lon = west + 360 / 2 ** z / 2;
  const n = Math.PI - (2 * Math.PI * (y + 0.5)) / 2 ** z;
  const lat = (180 / Math.PI) * Math.atan(Math.sinh(n));
  const pads = [[lon, lat, 1200]];
  const changed = pad.applyPadsToTerrarium(data, size, z, x, y, pads);
  assert.equal(changed, true);
  const c = (size / 2) * size + size / 2;
  const center = decode(data, c);
  assert.ok(Math.abs(center - 1200) < 0.2 * 400 + 1, `中心压向 1200：${center}`);
  const spread = (d) => {
    let lo = 1e9, hi = -1e9;
    for (let j = size / 2 - 3; j < size / 2 + 3; j++) for (let i = size / 2 - 3; i < size / 2 + 3; i++) { const v = decode(d, j * size + i); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    return hi - lo;
  };
  assert.ok(spread(data) < spread(orig) * 0.4, '中心一小块起伏明显变小');
  const far = 0; // 瓦片角落，离底座约 5km，不动
  assert.equal(decode(data, far), decode(orig, far));
});

test('地形底座：不碰底座的瓦片原样放行；远景缩放级不处理', () => {
  const pads = [[33.97, 28.54, 1900]];
  assert.deepEqual(pad.padsTouchingTile(13, 0, 0, pads), []);
  const { x, y } = tileCenter(9);
  assert.deepEqual(pad.padsTouchingTile(9, x, y, pads), [], '缩放 9 的瓦片不做底座');
  const t12 = tileCenter(12);
  assert.equal(pad.padsTouchingTile(12, t12.x, t12.y, pads).length, 1);
  const data = terrarium(16, () => 500);
  assert.equal(pad.applyPadsToTerrarium(data, 16, 12, 0, 0, []), false);
});

test('地形底座表：每项都是 [经度, 纬度, 高程]，且不含耶路撒冷（有三维城）', async () => {
  const { LANDMARK_PADS } = await loadSrc('src/data/landmarkPads.ts');
  assert.ok(LANDMARK_PADS.length > 30);
  for (const p of LANDMARK_PADS) {
    assert.equal(p.length, 5);
    assert.ok(p[4] > 0.2 && p[4] < 0.6, `底座半宽占图宽的比例合理：${p}`);
    assert.ok(p[3] === 0 || p[3] === 1);
    assert.ok(p[0] > 20 && p[0] < 60 && p[1] > 20 && p[1] < 45, `坐标合理：${p}`);
  }
  assert.ok(!LANDMARK_PADS.some(([lon, lat]) => Math.abs(lon - 35.235) < 0.02 && Math.abs(lat - 31.778) < 0.02));
});

test('躺平图：拉成平面、图四周有柔边、画布够容下，空图原样返回', () => {
  const img = blob(120, 100, 10, 30, 110, 80); // 外框 100×50，高宽比 0.5
  const out = pic.flatPicture(img);
  assert.ok(out.height > 50 * 1.7, `竖直方向拉伸：${out.height}`);
  assert.ok(out.width > 100, '四周留出柔边');
  const mid = (Math.floor(out.height / 2) * out.width + Math.floor(out.width / 2)) * 4;
  assert.equal(out.data[mid + 3], 255, '图中心不透明');
  assert.equal(out.data[3], 0, '画布角上全透明');
  const edge = (Math.floor(out.height / 2) * out.width + 26 - 4) * 4; // 图左边外 4 像素：柔边
  assert.ok(out.data[edge + 3] > 0 && out.data[edge + 3] < 200, `外圈有柔边：${out.data[edge + 3]}`);
  const empty = { width: 8, height: 8, data: new Uint8ClampedArray(256) };
  assert.equal(pic.flatPicture(empty), empty);
});

test('躺平图倍率：缩放 13 以下随地图等比，之后放慢', () => {
  const a = pic.flatIconSize(11);
  const b = pic.flatIconSize(13);
  assert.ok(Math.abs(b / a - 4) < 0.2, `两级缩放差 4 倍：${b / a}`);
  assert.ok(pic.flatIconSize(15.5) / pic.flatIconSize(14) < 1.5);
});

test('地形底座半径：直立图按底座实测宽度，窄底座台地小；缩放 15 以上台地不超过图的两倍多', () => {
  const narrow = pad.padRadii(12, 32, false, 0.3);
  const wide = pad.padRadii(12, 32, false, 0.5);
  assert.ok(narrow.flat < wide.flat * 0.7, `底座越窄台地越小：${narrow.flat} vs ${wide.flat}`);
  // 缩放 15.5 时直立图底座半宽的实际地面米数（与 landmarkIconSize 同口径）
  const mpp155 = (156543.03392 * Math.cos((32 * Math.PI) / 180)) / 2 ** 15.5;
  const picHalf = 0.4 * pic.LANDMARK_ICON_CSS_PX * pic.landmarkIconSize(15.5) * mpp155;
  const r = pad.padRadii(12, 32, false, 0.4);
  assert.ok(r.flat / picHalf < 2.2, `直立图台地压平圆盘不超过图底座的 2.2 倍：${(r.flat / picHalf).toFixed(2)}`);
});

test('落地处理（第三轮）：底边就是图的最下沿，阴影在底边前淡出；底座旁有地面色裙边', () => {
  const img = blob(100, 100, 20, 30, 80, 90);
  const out = pic.groundPicture(img);
  assert.ok(out.height <= 92, `底边不留空白：${out.height}`);
  const mx = Math.floor(out.width / 2);
  assert.ok(out.data[((out.height - 1) * out.width + mx) * 4 + 3] < 255 * 0.9, '最下一行不是硬边');
  // 底座左外侧 6 像素：裙边（半透明、颜色偏图的颜色而不是纯黑）
  const dx = Math.round(out.width / 2 - 49.5);
  const i = (80 * out.width + 20 + dx - 6) * 4;
  assert.ok(out.data[i + 3] > 20, `裙边有内容：${out.data[i + 3]}`);
  assert.ok(out.data[i] > 50, `裙边带图的颜色：${out.data[i]}`);
});

test('地形底座半径：躺平图固定地面范围，直立图随缩放；躺平图台地更大更平', () => {
  const f11 = pad.padRadii(11, 28.5, true);
  const f12 = pad.padRadii(12, 28.5, true);
  assert.equal(f11.flat, f12.flat);
  const t11 = pad.padRadii(11, 28.5, false);
  const t13 = pad.padRadii(13, 28.5, false);
  assert.ok(t11.flat >= t13.flat, '直立图缩放越小台地越大（封顶）');
  assert.ok(f12.flat > t13.flat && f12.strength > t13.strength);
});

test('躺平图名单：西奈会幕在内，审计用的六张直立图（含迦百农、所罗门殿）不在内', async () => {
  const { FLAT_LANDMARK_PICTURES } = await loadSrc('src/data/landmarkPads.ts');
  assert.ok(FLAT_LANDMARK_PICTURES.has('sinai_tabernacle'));
  assert.ok(FLAT_LANDMARK_PICTURES.has('ot_nebo'));
  for (const n of ['capernaum_basalt', 'solomon_temple', 'samaria_ivory_palace', 'babylon_ishtar_gate', 'bethlehem_manger_cave', 'temple_beautiful_gate', 'babel_tower'])
    assert.ok(!FLAT_LANDMARK_PICTURES.has(n), n);
});
