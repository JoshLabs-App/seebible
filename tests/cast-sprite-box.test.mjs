// 人物栏立绘大小与占位（D-556 站姿同高同脚底；D-575 宽的多占、躺坐的按真实比例缩小）
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { loadSrc } from './_load.mjs';

const m = await loadSrc('src/components/castSpriteBox.ts');
const MANGER = '/sprites/persons/jesus/infant_manger.webp';
const LOW = [MANGER, '/sprites/persons/moses/infant_basket.webp', '/sprites/persons/invalid_bethesda/prime_mat.webp'];
const H = 146;
const MIN = 58;

/** 与 stage-cast.css 的 margin 同一条算式：占位宽 */
const css = readFileSync(new URL('../src/styles/seamless/stage-cast.css', import.meta.url), 'utf8');
const slotPx = (v) => Math.max(MIN, Number(v['--cast-cw']) * H + 2);

function pixels(n, x0, x1, y0, y1) {
  const d = new Uint8ClampedArray(n * n * 4);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) d[(y * n + x) * 4 + 3] = 255;
  return d;
}

test('样式表里的占位仍按人物实际宽度算，没退回固定负边距', () => {
  assert.match(css, /margin: 0 calc\(\(max\(var\(--cast-slot\), var\(--cast-cw, 0\) \* var\(--cast-h\) \+ 2px\) - var\(--cast-h\)\) \/ 2\)/);
  assert.match(css, /--cast-h: 146px;\s*--cast-slot: 58px;/);
});

test('量像素：方图、窄高图都换算到方形显示框', () => {
  const sq = m.boxFromPixels(pixels(96, 24, 72, 0, 96), 96, 1);
  assert.deepEqual(sq, { h: 1, bottom: 1, w: 0.5, cx: 0.5 });
  const slim = m.boxFromPixels(pixels(96, 0, 96, 0, 96), 96, 0.5);
  assert.deepEqual(slim, { h: 1, bottom: 1, w: 0.5, cx: 0.5 });
  assert.equal(m.boxFromPixels(new Uint8ClampedArray(96 * 96 * 4), 96, 1), null);
});

test('躺、坐的立绘登记的图都在，高度明显低于站姿、宽度不超过一个半最小占位', () => {
  for (const url of LOW) {
    assert.ok(existsSync(new URL(`../public${url}`, import.meta.url)), url);
    const low = m.lowPoseOf(`https://cdn.example${url}?v=1`);
    assert.ok(low, url);
    const s = m.castScale(low.box, url);
    assert.ok(low.box.h * s <= 0.62 * m.STAND_CONTENT, `${url} 太高`);
    assert.ok(low.box.w * s * H <= MIN * 1.5, `${url} 太宽`);
  }
});

test('图没下载完或跨域量不了：登记过的先用登记值，其余原样', () => {
  assert.ok(m.castSpriteVars(undefined, MANGER, false));
  assert.equal(m.castSpriteVars(null, '/sprites/persons/mary/prime_stand.webp', false), undefined);
});

test('占位装得下整个人：宽衣、举角的不压旁边；偏在一边的挪正，镜像后方向相反', () => {
  for (const w of [0.2, 0.3, 0.45, 0.64, 0.95]) {
    const v = m.castSpriteVars({ h: 0.94, bottom: 0.97, w, cx: 0.5 }, '/sprites/x.webp', false);
    assert.ok(slotPx(v) >= w * m.castScale({ h: 0.94, bottom: 0.97, w, cx: 0.5 }, '/sprites/x.webp') * H);
  }
  const off = { h: 0.94, bottom: 0.97, w: 0.3, cx: 0.6 };
  const a = Number(m.castSpriteVars(off, '/sprites/x.webp', false)['--cast-cx']);
  const b = Number(m.castSpriteVars(off, '/sprites/x.webp', true)['--cast-cx']);
  assert.ok(a < 0);
  assert.equal(a, -b);
});
