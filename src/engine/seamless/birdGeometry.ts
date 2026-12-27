/**
 * 飞鸟剪影几何（零贴图 1 DrawCall InstancedMesh，D-498）。
 *
 * 原实现每侧翅膀只有 3 个顶点（单三角形），俯视时就是两个等腰三角，
 * 一眼看出是纸飞机而不是鸟（D-498：让「三角」不再明显）。本模块改为
 * 沿展向多段细分的前缘/后缘双曲线剪影：翼尖后掠、翼面微上反、后缘略长于
 * 前缘，形成真实猛禽/海鸥的掠翼轮廓，俯视不再呈规则三角。
 *
 * 躯干为细长纺锤（头喙连到尾羽），与双翼在肩部自然衔接。
 */

import * as THREE from 'three';

export interface BirdSilhouetteOptions {
  /** 半展长（单侧） */
  span?: number;
  /** 翼尖后掠量：翼尖 z 相对翼根 z 的偏移（负值向后掠） */
  tipSweep?: number;
  /** 翼尖上反高度 */
  dihedral?: number;
  /** 展向细分段数（越大越平滑，代价是顶点数） */
  segments?: number;
  /** 躯干长度（头喙到尾羽） */
  bodyLength?: number;
  /** 躯干最大半宽 */
  bodyHalfWidth?: number;
}

const DEFAULTS: Required<BirdSilhouetteOptions> = {
  span: 1.0,
  tipSweep: -0.46,
  dihedral: 0.15,
  segments: 4,
  bodyLength: 1.02,
  bodyHalfWidth: 0.1,
};

function pushTri(
  out: number[],
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  c: readonly [number, number, number],
): void {
  out.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
}

export function createBirdSilhouetteGeometry(opts: BirdSilhouetteOptions = {}): THREE.BufferGeometry {
  const o = { ...DEFAULTS, ...opts };
  const verts: number[] = [];

  const rootLeadZ = o.bodyLength * 0.26;
  const rootTrailZ = -o.bodyLength * 0.14;
  const tipLeadZ = rootLeadZ + o.tipSweep * 0.62;
  const tipTrailZ = rootTrailZ + o.tipSweep;

  for (const side of [-1, 1] as const) {
    // 前缘：翼根到翼尖，带自然后掠弧度（不是直边）
    const lead = (t: number): [number, number, number] => {
      const x = side * o.span * Math.pow(t, 0.9);
      const z = rootLeadZ + (tipLeadZ - rootLeadZ) * (t * t * 0.6 + t * 0.4);
      const y = o.dihedral * t * t;
      return [x, y, z];
    };
    // 后缘：略长于前缘，形成鹰/鸥式「镰刀翼」轮廓，而非等腰三角
    const trail = (t: number): [number, number, number] => {
      const x = side * o.span * Math.pow(t, 0.9) * 0.97;
      const z = rootTrailZ + (tipTrailZ - rootTrailZ) * (t * t * 0.72 + t * 0.28);
      const y = o.dihedral * t * t * 0.82;
      return [x, y, z];
    };

    for (let s = 0; s < o.segments; s++) {
      const t0 = s / o.segments;
      const t1 = (s + 1) / o.segments;
      pushTri(verts, lead(t0), lead(t1), trail(t0));
      pushTri(verts, lead(t1), trail(t1), trail(t0));
    }
  }

  // 躯干纺锤：头喙、肩、腰、尾羽（左右两半，共 4 个三角）
  const hl = o.bodyLength * 0.52;
  const hl2 = o.bodyLength * 0.1;
  const hl3 = -o.bodyLength * 0.16;
  const tailZ = -o.bodyLength * 0.5;
  const w = o.bodyHalfWidth;
  const tailW = w * 0.28;
  // 右侧
  pushTri(verts, [0, 0, hl], [w, 0, hl2], [w * 0.78, 0, hl3]);
  pushTri(verts, [0, 0, hl], [w * 0.78, 0, hl3], [tailW, 0, tailZ]);
  // 左侧
  pushTri(verts, [0, 0, hl], [-w * 0.78, 0, hl3], [-w, 0, hl2]);
  pushTri(verts, [0, 0, hl], [-tailW, 0, tailZ], [-w * 0.78, 0, hl3]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts), 3));
  geo.computeVertexNormals();
  return geo;
}
