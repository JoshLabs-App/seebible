/** 挪亚方舟船体放样几何与歌斐木纹理辅助函数（自 NoahArkMuseumBuilder 原样拆出）。 */
import * as THREE from 'three';
import type { ArchColorPalette } from './BiblicalStructures3D';

/** 沿船长 x ∈ [-50, +50] 的半宽包络系数（中段平直最大容积，首尾流畅收束） */
export function beamEnvelope(x: number, halfL: number): number {
  const ax = Math.abs(x);
  const flatLen = halfL * 0.62; // -31 到 +31 为全宽中段
  if (ax <= flatLen) return 1.0;
  const t = Math.min(1, (ax - flatLen) / (halfL - flatLen));
  return Math.max(0.055, Math.pow(Math.cos(t * Math.PI * 0.485), 0.72));
}

/** 船舷垂直剖面曲线：v ∈ [0,1] 从平底舭部圆弧过渡到满宽中段与微内收上舷 */
export function sectionProfile(v: number): number {
  if (v < 0.15) {
    const t = v / 0.15;
    return 0.6 + 0.28 * Math.sin(t * Math.PI * 0.5);
  }
  if (v < 0.55) {
    const t = (v - 0.15) / 0.4;
    return 0.88 + 0.12 * Math.sin(t * Math.PI * 0.5);
  }
  const t = (v - 0.55) / 0.45;
  return 1.0 - 0.065 * t * t;
}

/** 船舷纵向上扬（Sheer Line）：首尾优雅微翘，打破僵硬盒感 */
export function sheerLift(x: number, halfL: number): number {
  const ax = Math.abs(x);
  const start = halfL * 0.56;
  if (ax <= start) return 0;
  const t = (ax - start) / (halfL - start);
  return 1.15 * t * t;
}

/** 生成横向歌斐木叠板 + 水线以下深褐松香防水层纹理 */
export function createArkPlankingTexture(pal: ArchColorPalette): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cedar = pal.cedar;
  const acacia = pal.acacia;
  const pitch = pal.pitch;
  const tmp = new THREE.Color();

  const rows = 26;
  const rowH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    // Three.js UV: v=0 在底（对应 canvas y=512），v=1 在顶（y=0）
    const y = r * rowH;
    const isPitchZone = r >= Math.floor(rows * 0.68); // 底部约 32% 为厚涂松香水线区
    const baseCol = isPitchZone ? pitch : acacia;
    const altCol = isPitchZone ? acacia : cedar;

    const planksPerRow = 6;
    const pw = 512 / planksPerRow;
    const shift = ((r * 37) % 100) / 100;

    for (let c = -1; c <= planksPerRow; c++) {
      const hash = ((r * 19 + c * 43) & 15) / 15;
      tmp.copy(baseCol).lerp(altCol, isPitchZone ? hash * 0.2 : 0.18 + hash * 0.34);
      ctx.fillStyle = tmp.getStyle();
      ctx.fillRect((c + shift) * pw, y + 0.8, pw - 1.2, rowH - 1.6);
    }

    // 横向松香嵌缝暗线
    ctx.fillStyle = pitch.getStyle();
    ctx.globalAlpha = isPitchZone ? 0.55 : 0.42;
    ctx.fillRect(0, y, 512, 1.8);
    ctx.globalAlpha = 1;
  }

  // 水线松香柔和过渡带
  const wlY = Math.floor(rows * 0.68) * rowH;
  const grad = ctx.createLinearGradient(0, wlY - 14, 0, wlY + 14);
  grad.addColorStop(0, 'transparent');
  grad.addColorStop(1, pitch.getStyle());
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = grad;
  ctx.fillRect(0, wlY - 14, 512, 28);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3.5, 1);
  return tex;
}

/** 放样构建指定 X 区间与左右舷（side = -1 左舷 / +1 右舷）的流畅曲面船壳 */
export function buildLoftedHullSide(
  xStart: number,
  xEnd: number,
  xSegs: number,
  vSegs: number,
  side: 1 | -1,
  halfL: number,
  halfW: number,
  hullH: number,
  baseY: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ix = 0; ix <= xSegs; ix++) {
    const tx = ix / xSegs;
    const x = xStart + (xEnd - xStart) * tx;
    const env = beamEnvelope(x, halfL);
    const lift = sheerLift(x, halfL);

    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs;
      const z = side * halfW * env * sectionProfile(v);
      const y = baseY + v * (hullH + lift);
      positions.push(x, y, z);
      uvs.push((x + halfL) / (halfL * 2), v);
    }
  }

  const stride = vSegs + 1;
  for (let ix = 0; ix < xSegs; ix++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = ix * stride + iv;
      const b = (ix + 1) * stride + iv;
      const c = (ix + 1) * stride + (iv + 1);
      const d = ix * stride + (iv + 1);
      if (side === 1) {
        indices.push(a, b, c, a, c, d);
      } else {
        indices.push(a, c, b, a, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** 放样构建平底船底板与各层贴合船形的甲板 */
export function buildContouredDeck(
  halfL: number,
  halfW: number,
  scaleFactor: number,
  thickness: number,
  xInset = 0.8,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const steps = 40;
  const xMin = -halfL + xInset;
  const xMax = halfL - xInset;

  for (let i = 0; i <= steps; i++) {
    const x = xMin + ((xMax - xMin) * i) / steps;
    const z = halfW * beamEnvelope(x, halfL) * scaleFactor;
    if (i === 0) shape.moveTo(x, z);
    else shape.lineTo(x, z);
  }
  for (let i = steps; i >= 0; i--) {
    const x = xMin + ((xMax - xMin) * i) / steps;
    const z = -halfW * beamEnvelope(x, halfL) * scaleFactor;
    shape.lineTo(x, z);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
  });
  // Extrude 沿 +Z，旋转到 XZ 平面且厚度向上 (+Y)
  geo.rotateX(-Math.PI * 0.5);
  return geo;
}

/** 放样构建缓坡人字防暴雨屋顶（贴合首尾收束弧线 + 屋檐微悬挑） */
export function buildLoftedGableRoof(
  halfL: number,
  halfW: number,
  eaveY: number,
  ridgeRise: number,
  side: 1 | -1,
): THREE.BufferGeometry {
  const xSegs = 44;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ix = 0; ix <= xSegs; ix++) {
    const x = -halfL + (ix / xSegs) * halfL * 2;
    const env = beamEnvelope(x, halfL);
    const lift = sheerLift(x, halfL);
    const eaveZ = side * (halfW * env * 0.96 + 0.72);
    const ridgeZ = side * Math.min(1.65, halfW * env * 0.25);

    // 内脊点（紧贴中央采光脊楼侧壁）
    positions.push(x, eaveY + lift + ridgeRise, ridgeZ);
    uvs.push(ix / xSegs, 0);
    // 外檐点
    positions.push(x, eaveY + lift - 0.15, eaveZ);
    uvs.push(ix / xSegs, 1);
  }

  for (let ix = 0; ix < xSegs; ix++) {
    const a = ix * 2;
    const b = ix * 2 + 1;
    const c = (ix + 1) * 2 + 1;
    const d = (ix + 1) * 2;
    if (side === 1) {
      indices.push(a, c, b, a, d, c);
    } else {
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

