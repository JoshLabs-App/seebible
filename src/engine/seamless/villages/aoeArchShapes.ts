/**
 * AoE2 决定版多文明 3D 建筑非盒形几何原语工厂（梯形收分塔台 / 双坡山墙顶 / 四坡歇山瓦顶 / 泥砖圆锥粮仓 / 圆柱）
 * 所有函数均返回独立非索引化 BufferGeometry（含世界尺度 UV 与顶点法线），直接合批进 judeanSuburbs3d 零增 DrawCall。
 */

import * as THREE from 'three';

function finalizeGeo(raw: THREE.BufferGeometry, uvScale: number): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw;
  if (g !== raw) raw.dispose();
  g.computeVertexNormals();
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const norm = g.getAttribute('normal') as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    if (ny > 0.58) {
      uv[i * 2] = vx * uvScale;
      uv[i * 2 + 1] = vz * uvScale;
    } else if (nx > 0.58) {
      uv[i * 2] = vz * uvScale;
      uv[i * 2 + 1] = vy * uvScale;
    } else {
      uv[i * 2] = vx * uvScale;
      uv[i * 2 + 1] = vy * uvScale;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

function buildIndexedTris(verts: number[], indices: number[], uvScale: number): THREE.BufferGeometry {
  const raw = new THREE.BufferGeometry();
  raw.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  raw.setIndex(indices);
  return finalizeGeo(raw, uvScale);
}

/** 梯形收分台体（中心在局部 (0, 0, 0)，底面 -h/2，顶面 +h/2）：埃及双塔门斜壁 / 美索不达米亚阶梯基座 / 斜坡护基 */
export function createTaperedFrustumGeometry(
  wBot: number,
  dBot: number,
  wTop: number,
  dTop: number,
  h: number,
  uvScale = 0.18,
): THREE.BufferGeometry {
  const x0 = wBot * 0.5;
  const z0 = dBot * 0.5;
  const x1 = wTop * 0.5;
  const z1 = dTop * 0.5;
  const y0 = -h * 0.5;
  const y1 = h * 0.5;
  const verts = [
    -x0, y0, -z0,  x0, y0, -z0,  x0, y0,  z0, -x0, y0,  z0,
    -x1, y1, -z1,  x1, y1, -z1,  x1, y1,  z1, -x1, y1,  z1,
  ];
  const indices = [
    0, 1, 2, 0, 2, 3, // 底
    4, 6, 5, 4, 7, 6, // 顶
    3, 2, 6, 3, 6, 7, // +Z
    1, 0, 4, 1, 4, 5, // -Z
    2, 1, 5, 2, 5, 6, // +X
    0, 3, 7, 0, 7, 4, // -X
  ];
  return buildIndexedTris(verts, indices, uvScale);
}

/** 双坡山墙屋顶（山墙沿 X 轴展开，屋脊沿 Z 轴，中心在底面以上 h/2） */
export function createGableRoofGeometry(
  w: number,
  h: number,
  d: number,
  uvScale = 0.24,
): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const y0 = -h * 0.5;
  const y1 = h * 0.5;
  const verts = [
    -hw, y0, -hd, // 0 后左
    hw, y0, -hd,  // 1 后右
    hw, y0, hd,   // 2 前右
    -hw, y0, hd,  // 3 前左
    0, y1, -hd,   // 4 后脊
    0, y1, hd,    // 5 前脊
  ];
  const indices = [
    0, 1, 2, 0, 2, 3, // 底
    3, 2, 5,          // 前山墙
    1, 0, 4,          // 后山墙
    0, 3, 5, 0, 5, 4, // 左坡
    2, 1, 4, 2, 4, 5, // 右坡
  ];
  return buildIndexedTris(verts, indices, uvScale);
}

/** 四坡歇山红陶瓦顶（罗马合院中庭宅，屋脊沿 X 轴方向） */
export function createHipRoofGeometry(
  w: number,
  h: number,
  d: number,
  ridgeRatio = 0.54,
  uvScale = 0.24,
): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const hr = hw * Math.max(0.1, Math.min(0.9, ridgeRatio));
  const y0 = -h * 0.5;
  const y1 = h * 0.5;
  const verts = [
    -hw, y0, -hd, // 0 后左
    hw, y0, -hd,  // 1 后右
    hw, y0, hd,   // 2 前右
    -hw, y0, hd,  // 3 前左
    -hr, y1, 0,   // 4 左脊端
    hr, y1, 0,    // 5 右脊端
  ];
  const indices = [
    0, 1, 2, 0, 2, 3, // 底
    3, 2, 5, 3, 5, 4, // 前坡 +Z
    1, 0, 4, 1, 4, 5, // 后坡 -Z
    0, 3, 4,          // 左坡 -X
    2, 1, 5,          // 右坡 +X
  ];
  return buildIndexedTris(verts, indices, uvScale);
}

/** 泥砖蜂窝圆锥粮仓穹顶（古埃及高辨识度粮仓集群，底面在 -h/2） */
export function createBeehiveDomeGeometry(
  radius: number,
  h: number,
  segments = 10,
  uvScale = 0.22,
): THREE.BufferGeometry {
  const raw = new THREE.LatheGeometry(
    [
      new THREE.Vector2(radius, -h * 0.5),
      new THREE.Vector2(radius * 0.96, -h * 0.14),
      new THREE.Vector2(radius * 0.78, h * 0.18),
      new THREE.Vector2(radius * 0.44, h * 0.4),
      new THREE.Vector2(radius * 0.08, h * 0.5),
    ],
    segments,
  );
  return finalizeGeo(raw, uvScale);
}

/** 细收分石质圆柱（替代方块柱子，用于罗马阿哥拉柱廊、会堂立柱、海港灯柱） */
export function createRoundColumnGeometry(
  rBot: number,
  rTop: number,
  h: number,
  segments = 8,
  uvScale = 0.22,
): THREE.BufferGeometry {
  const raw = new THREE.CylinderGeometry(rTop, rBot, h, segments);
  return finalizeGeo(raw, uvScale);
}
