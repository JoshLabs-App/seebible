/**
 * 地名图片「落地」处理（D-559）：小图是一张立在屏幕上的手绘贴片，原样贴在山脊上会像悬在半空。
 * 图片文件本身不动，下载后在内存里做三件事再交给地图：
 * 1. 找出图片的「落脚处」（底部那一圈沙地 / 石座的中心），在它下面铺一层柔和的接地阴影；
 * 2. 落脚处边缘的不透明度按到边缘的距离渐隐，沙地不再是一刀切的硬边；
 * 3. 图片底边改到落脚椭圆的前缘，地名点落在落脚处而不是图片最底端的空白上。
 * 纯函数、不依赖浏览器接口，tests/landmark-picture-ground.test.mjs 直接测。
 */

/** 地名图在各缩放级的显示倍率（图层 icon-size 与地形底座共用同一份，改这里两边一起变） */
export const LANDMARK_ICON_SIZE_STOPS: readonly (readonly [number, number])[] = [
  [8.6, 0.3],
  [11, 0.48],
  [12.6, 1],
  [15.5, 1.5],
];
/** 地名小图（304 像素、2 倍像素比）在倍率 1 时的屏幕边长 */
export const LANDMARK_ICON_CSS_PX = 152;

export function landmarkIconSize(zoom: number): number {
  const st = LANDMARK_ICON_SIZE_STOPS;
  if (zoom <= st[0][0]) return st[0][1];
  for (let i = 1; i < st.length; i++) {
    if (zoom <= st[i][0]) {
      const [z0, v0] = st[i - 1];
      const [z1, v1] = st[i];
      return v0 + ((v1 - v0) * (zoom - z0)) / (z1 - z0);
    }
  }
  return st[st.length - 1][1];
}

export interface RgbaImage {
  width: number;
  height: number;
  /** 非预乘 RGBA，和 canvas getImageData 一致 */
  data: Uint8ClampedArray<ArrayBuffer>;
}

/** 视作「有东西」的不透明度下限 */
const SOLID = 40;

export interface GroundFootprint {
  /** 落脚椭圆中心（原图像素） */
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  /** 不透明像素外框 */
  minY: number;
  maxY: number;
  bandTop: number;
}

/** 从透明度算落脚处：外框底部一条带里不透明像素的横向范围就是底座宽度 */
export function findFootprint(img: RgbaImage): GroundFootprint | null {
  const { width: w, height: h, data } = img;
  let minX = w;
  let maxX = -1;
  let minY = h;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] < SOLID) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) return null;
  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const bandH = Math.max(6, Math.min(0.3 * bw, 0.5 * bh));
  const bandTop = Math.max(minY, Math.round(maxY - bandH));
  let bx0 = w;
  let bx1 = -1;
  let sumX = 0;
  let sumA = 0;
  for (let y = bandTop; y <= maxY; y++) {
    for (let x = 0; x < w; x++) {
      const a = data[(y * w + x) * 4 + 3];
      if (a < SOLID) continue;
      if (x < bx0) bx0 = x;
      if (x > bx1) bx1 = x;
      sumX += x * a;
      sumA += a;
    }
  }
  const bandW = Math.max(8, bx1 - bx0 + 1);
  const rx = bandW * 0.5;
  return {
    cx: sumA > 0 ? sumX / sumA : (minX + maxX) / 2,
    cy: maxY - bandH * 0.42,
    rx,
    ry: Math.max(rx * 0.3, bandH * 0.45),
    minY,
    maxY,
    bandTop,
  };
}

/** 到最近透明像素的距离（3-4 倒角，两遍扫描，304×304 约 1ms） */
function edgeDistance(img: RgbaImage): Float32Array {
  const { width: w, height: h, data } = img;
  const INF = 1e6;
  const d = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) d[i] = data[i * 4 + 3] < SOLID ? 0 : INF;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (d[i] === 0) continue;
      let v = d[i];
      if (x > 0) v = Math.min(v, d[i - 1] + 1);
      if (y > 0) {
        v = Math.min(v, d[i - w] + 1);
        if (x > 0) v = Math.min(v, d[i - w - 1] + 1.414);
        if (x < w - 1) v = Math.min(v, d[i - w + 1] + 1.414);
      }
      d[i] = v;
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (d[i] === 0) continue;
      let v = d[i];
      if (x < w - 1) v = Math.min(v, d[i + 1] + 1);
      if (y < h - 1) {
        v = Math.min(v, d[i + w] + 1);
        if (x > 0) v = Math.min(v, d[i + w - 1] + 1.414);
        if (x < w - 1) v = Math.min(v, d[i + w + 1] + 1.414);
      }
      d[i] = v;
    }
  }
  return d;
}

function smooth(t: number): number {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return c * c * (3 - 2 * c);
}

export interface GroundOptions {
  /** 接触阴影最深处的不透明度 */
  shadowAlpha?: number;
  /** 边缘渐隐宽度（原图像素） */
  feather?: number;
}

/**
 * 返回新图（D-561 第三轮：直立图也要「牢牢站在地上」）：水平方向落脚中心在正中（icon-anchor: bottom 时地名点就在落脚处），
 * 底边是落脚椭圆前缘，所有接地效果都在底边之前淡出，所以地名点就压在地面接触线上；原图不动。
 * 从下往上叠四层：
 * 1. 地面色裙边：落脚带轮廓放大模糊，沿用底座自己的颜色压暗，像一圈和地面揉在一起的尘土 / 沙地；
 * 2. 宽阴影：椭圆，比底座宽一圈；
 * 3. 接触阴影：落脚带轮廓往下压一截再模糊，紧贴底座，最深；
 * 4. 图本身：落脚带两侧和最下沿渐隐，露出下面的裙边和阴影。
 * 找不到不透明像素就原样返回。
 */
export function groundPicture(img: RgbaImage, opts: GroundOptions = {}): RgbaImage {
  const foot = findFootprint(img);
  if (!foot) return img;
  const shadowAlpha = opts.shadowAlpha ?? 0.78;
  const feather = opts.feather ?? 6;
  const { width: w, height: h, data } = img;
  const dist = edgeDistance(img);
  const bandH = Math.max(6, foot.maxY - foot.bandTop);

  const wideRx = foot.rx * 1.3;
  const wideRy = foot.ry * 1.45;
  const rAp = Math.max(5, Math.round(foot.rx * 0.16));
  const rAo = Math.max(3, Math.round(foot.rx * 0.07));
  const padX = Math.ceil(Math.max(wideRx - foot.rx, rAp * 2.2) + 6);
  const halfW = Math.ceil(Math.max(foot.cx, w - foot.cx) + padX);
  const outW = halfW * 2;
  const outH = foot.maxY + 2; // 底边就是图的最下沿：地名点正好压在接地线上，不留空白
  const dx = Math.round(halfW - foot.cx);
  const sink = Math.round(bandH * 0.2); // 接触阴影比落脚带往下压一截

  // 落脚带（预乘），放到输出画布坐标里，供两次模糊
  const band = new Float32Array(outW * outH * 4);
  for (let y = foot.bandTop; y <= Math.min(foot.maxY, h - 1, outH - 1); y++) {
    for (let x = 0; x < w; x++) {
      const si = (y * w + x) * 4;
      const al = data[si + 3] / 255;
      if (al <= 0) continue;
      const o = (y * outW + x + dx) * 4;
      band[o] = data[si] * al;
      band[o + 1] = data[si + 1] * al;
      band[o + 2] = data[si + 2] * al;
      band[o + 3] = al;
    }
  }
  const apron = blurPremul(band, outW, outH, rAp);
  const ao = blurPremul(band, outW, outH, rAo);

  const out = new Uint8ClampedArray(outW * outH * 4);
  const fadeFrom = foot.bandTop - 0.1 * bandH;
  const fadeFull = foot.bandTop + 0.75 * bandH;
  const rimFrom = foot.maxY - 0.3 * bandH; // 图最下沿向地面渐隐
  const bottomFade = Math.max(4, foot.ry * 0.35);
  const sideFade = Math.max(4, padX * 0.7);

  for (let y = 0; y < outH; y++) {
    const wy = smooth((outH - 1 - y) / bottomFade);
    for (let x = 0; x < outW; x++) {
      const win = wy * smooth(Math.min(x, outW - 1 - x) / sideFade);
      const oi = (y * outW + x) * 4;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      const over = (cr: number, cg: number, cb: number, ca: number) => {
        if (ca <= 0) return;
        const oa = ca + a * (1 - ca);
        r = (cr * ca + r * a * (1 - ca)) / oa;
        g = (cg * ca + g * a * (1 - ca)) / oa;
        b = (cb * ca + b * a * (1 - ca)) / oa;
        a = oa;
      };
      // 1. 地面色裙边
      const ai = oi;
      const ba = apron[ai + 3];
      if (ba > 0.002) over((apron[ai] / ba) * 0.78, (apron[ai + 1] / ba) * 0.76, (apron[ai + 2] / ba) * 0.72, Math.min(1, ba * 1.6) * 0.62 * win);
      // 2. 宽阴影
      const ex = (x - (foot.cx + dx)) / wideRx;
      const ey = (y - foot.cy) / wideRy;
      const e = Math.sqrt(ex * ex + ey * ey);
      if (e < 1) over(52, 36, 20, shadowAlpha * 0.5 * (1 - smooth(e)) ** 0.8 * win);
      // 3. 接触阴影（落脚带轮廓下压后模糊）
      const sy = y - sink;
      if (sy >= 0) {
        const aa = ao[(sy * outW + x) * 4 + 3];
        if (aa > 0.002) over(46, 30, 16, Math.min(1, aa * 1.9) * shadowAlpha * win);
      }
      // 4. 图本身
      const sx = x - dx;
      if (sx >= 0 && sx < w && y < h) {
        const si = (y * w + sx) * 4;
        let pa = data[si + 3] / 255;
        if (pa > 0) {
          const wf = smooth((y - fadeFrom) / Math.max(1, fadeFull - fadeFrom));
          pa *= 1 - 0.6 * wf * (1 - smooth(dist[y * w + sx] / feather));
          pa *= 1 - 0.25 * smooth((y - rimFrom) / Math.max(1, foot.maxY - rimFrom));
          if (pa > 0) over(data[si], data[si + 1], data[si + 2], pa);
        }
      }
      out[oi] = r;
      out[oi + 1] = g;
      out[oi + 2] = b;
      out[oi + 3] = a * 255;
    }
  }
  return { width: outW, height: outH, data: out };
}

/** 躺平图在竖直方向的拉伸倍数：原图按 2:1 斜侧面画，躺平后在俯仰约 56 度的镜头里正好还原成原来的样子 */
export const FLAT_STRETCH = 1.8;
export const FLAT_STRETCH_BLOCK = 1.25;
/** 躺平图的缩放倍率：随地图一起放大（地面上的东西大小不变）到缩放 13，之后放慢，免得铺满屏幕 */
export const FLAT_ICON_SIZE_STOPS: readonly (readonly [number, number])[] = [
  [9, 0.077],
  [11, 0.31],
  [13, 1.23],
  [14, 1.7],
  [15.5, 2.1],
];

export function flatIconSize(zoom: number): number {
  const st = FLAT_ICON_SIZE_STOPS;
  if (zoom <= st[0][0]) return st[0][1];
  for (let i = 1; i < st.length; i++) {
    if (zoom <= st[i][0]) {
      const [z0, v0] = st[i - 1];
      const [z1, v1] = st[i];
      return v0 + ((v1 - v0) * (zoom - z0)) / (z1 - z0);
    }
  }
  return st[st.length - 1][1];
}

/** 一遍盒式模糊（预乘 RGBA）：horizontal 为真沿 x，否则沿 y */
function boxPass(src: Float32Array, dst: Float32Array, w: number, h: number, r: number, horizontal: boolean): void {
  const win = 2 * r + 1;
  const lines = horizontal ? h : w;
  const len = horizontal ? w : h;
  const at = (line: number, t: number) => {
    const c = t < 0 ? 0 : t >= len ? len - 1 : t;
    return (horizontal ? line * w + c : c * w + line) * 4;
  };
  for (let line = 0; line < lines; line++) {
    for (let c = 0; c < 4; c++) {
      let acc = 0;
      for (let t = -r; t <= r; t++) acc += src[at(line, t) + c];
      for (let t = 0; t < len; t++) {
        dst[(horizontal ? line * w + t : t * w + line) * 4 + c] = acc / win;
        acc += src[at(line, t + r + 1) + c] - src[at(line, t - r) + c];
      }
    }
  }
}

/** 三遍盒式模糊近似高斯 */
function blurPremul(src: Float32Array, w: number, h: number, r: number): Float32Array {
  let a: Float32Array = Float32Array.from(src);
  let b: Float32Array = new Float32Array(src.length);
  for (let pass = 0; pass < 3; pass++) {
    boxPass(a, b, w, h, r, true);
    boxPass(b, a, w, h, r, false);
  }
  return a;
}

export interface FlatOptions {
  stretch?: number;
  /** 图边向内渐隐宽度（原图像素） */
  feather?: number;
  /** 图边向外铺一圈地面色的宽度 */
  halo?: number;
}

/**
 * 躺平版：把斜侧面画法的小图拉成「从正上方看」的平面（竖直方向拉伸），图边向内渐隐、
 * 向外铺一圈沿用图边颜色的柔边（比图边略暗，像接地阴影），整张图当作贴在地面上的一块。
 * 输出画布 = 原图外框拉伸后四周各加一圈柔边；图层用 icon-anchor: center，地名点在图正中。
 */
export function flatPicture(img: RgbaImage, opts: FlatOptions = {}): RgbaImage {
  const foot = findFootprint(img);
  if (!foot) return img;
  const feather = opts.feather ?? 12;
  const halo = Math.round(opts.halo ?? 26);
  const { width: w, height: h, data } = img;
  // 外框（findFootprint 只给 minY/maxY，横向再扫一遍）
  let minX = w;
  let maxX = -1;
  for (let y = foot.minY; y <= foot.maxY; y++)
    for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] >= SOLID) { if (x < minX) minX = x; if (x > maxX) maxX = x; }
  const bw = maxX - minX + 1;
  const bh = foot.maxY - foot.minY + 1;
  // 本来就偏方的「地块」图（高宽比超过 0.85）少拉一些，免得躺平后变成又长又扁的条
  const k = opts.stretch ?? (bh / bw > 0.85 ? FLAT_STRETCH_BLOCK : FLAT_STRETCH);
  const ow = bw + 2 * halo;
  const oh = Math.round(bh * k) + 2 * halo;
  const px = new Float32Array(ow * oh * 4); // 预乘
  const sx0 = minX - halo;
  const sy0 = foot.minY;
  for (let y = 0; y < oh; y++) {
    const sy = (y - halo) / k + sy0;
    const y0 = Math.floor(sy);
    const fy = sy - y0;
    for (let x = 0; x < ow; x++) {
      const sx = x + sx0;
      if (sx < 0 || sx >= w - 1 || y0 < 0 || y0 >= h - 1) continue;
      const x0 = Math.floor(sx);
      const fx = sx - x0;
      let r = 0, g = 0, b = 0, a = 0;
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const wgt = (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy);
          const i = ((y0 + dy) * w + x0 + dx) * 4;
          const al = (data[i + 3] / 255) * wgt;
          r += data[i] * al; g += data[i + 1] * al; b += data[i + 2] * al; a += al;
        }
      }
      const o = (y * ow + x) * 4;
      px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = a;
    }
  }
  // 距离（在拉伸后的图上算，渐隐宽度才是等宽的）
  const mask: RgbaImage = { width: ow, height: oh, data: new Uint8ClampedArray(ow * oh * 4) };
  for (let i = 0; i < ow * oh; i++) mask.data[i * 4 + 3] = Math.min(255, px[i * 4 + 3] * 255);
  const dist = edgeDistance(mask);
  const blur = blurPremul(px, ow, oh, Math.max(3, Math.round(halo / 3)));
  const out = new Uint8ClampedArray(ow * oh * 4);
  for (let i = 0; i < ow * oh; i++) {
    const a0 = px[i * 4 + 3];
    // 图本体：边缘向内渐隐
    const inner = a0 * smooth(dist[i] / feather);
    // 外圈：沿用图边颜色的模糊，压暗两成，只在图外出现，越远越淡
    const ba = blur[i * 4 + 3];
    const halo01 = Math.min(1, ba * 1.6) * 0.62 * (a0 > 0.02 ? 0 : 1);
    const hr = ba > 0.001 ? (blur[i * 4] / ba) * 0.78 : 0;
    const hg = ba > 0.001 ? (blur[i * 4 + 1] / ba) * 0.78 : 0;
    const hb = ba > 0.001 ? (blur[i * 4 + 2] / ba) * 0.78 : 0;
    const pr = a0 > 0 ? px[i * 4] / a0 : 0;
    const pg = a0 > 0 ? px[i * 4 + 1] / a0 : 0;
    const pb = a0 > 0 ? px[i * 4 + 2] / a0 : 0;
    // 图本体盖在外圈上：外圈在图边内侧一小段也保留，渐隐时露出的是接近图边的颜色而不是透明
    const haloUnder = Math.min(1, ba * 1.6) * 0.62;
    const ua = Math.max(halo01, a0 > 0.02 ? haloUnder : 0);
    const oa = inner + ua * (1 - inner);
    if (oa <= 0) continue;
    out[i * 4] = (pr * inner + hr * ua * (1 - inner)) / oa;
    out[i * 4 + 1] = (pg * inner + hg * ua * (1 - inner)) / oa;
    out[i * 4 + 2] = (pb * inner + hb * ua * (1 - inner)) / oa;
    out[i * 4 + 3] = oa * 255;
  }
  return { width: ow, height: oh, data: out };
}
