import * as THREE from 'three';

type Disposable = { dispose: () => void };

function readCssColor(varName: string, fallbackVar?: string): THREE.Color {
  const cs = getComputedStyle(document.documentElement);
  const raw = cs.getPropertyValue(varName).trim() || (fallbackVar ? cs.getPropertyValue(fallbackVar).trim() : '');
  const c = new THREE.Color();
  if (raw) c.set(raw);
  return c;
}

interface ColoredPart {
  geo: THREE.BufferGeometry;
  color: THREE.Color;
  x: number;
  y: number;
  z: number;
  rx?: number;
  ry?: number;
  rz?: number;
}

/**
 * 纯 Three.js 顶点色几何体合批器：把多个不同材质色块的部件合并为单一 Mesh（1 个 DrawCall），
 * 零外部依赖、零运行时色值字面量、兼顾阴影与跨视角稳定性。
 */
function mergeColoredParts(
  name: string,
  parts: ColoredPart[],
  roughness: number,
  metalness: number,
  disposables: Disposable[],
): THREE.Mesh {
  const transformed: Array<{ pos: Float32Array; norm: Float32Array; count: number; color: THREE.Color }> = [];
  let totalVerts = 0;
  const mat4 = new THREE.Matrix4();
  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3(1, 1, 1);
  const posVec = new THREE.Vector3();

  for (const p of parts) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
    if (p.geo.index) p.geo.dispose();
    euler.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0);
    quat.setFromEuler(euler);
    posVec.set(p.x, p.y, p.z);
    mat4.compose(posVec, quat, scale);
    g.applyMatrix4(mat4);
    if (!g.getAttribute('normal')) g.computeVertexNormals();

    const posAttr = g.getAttribute('position') as THREE.BufferAttribute;
    const normAttr = g.getAttribute('normal') as THREE.BufferAttribute;
    transformed.push({
      pos: new Float32Array(posAttr.array as ArrayLike<number>),
      norm: new Float32Array(normAttr.array as ArrayLike<number>),
      count: posAttr.count,
      color: p.color,
    });
    totalVerts += posAttr.count;
    g.dispose();
  }

  const posOut = new Float32Array(totalVerts * 3);
  const normOut = new Float32Array(totalVerts * 3);
  const colOut = new Float32Array(totalVerts * 3);

  let cursor = 0;
  for (const item of transformed) {
    posOut.set(item.pos, cursor * 3);
    normOut.set(item.norm, cursor * 3);
    for (let i = 0; i < item.count; i++) {
      const idx = (cursor + i) * 3;
      colOut[idx] = item.color.r;
      colOut[idx + 1] = item.color.g;
      colOut[idx + 2] = item.color.b;
    }
    cursor += item.count;
  }

  const mergedGeo = new THREE.BufferGeometry();
  mergedGeo.setAttribute('position', new THREE.BufferAttribute(posOut, 3));
  mergedGeo.setAttribute('normal', new THREE.BufferAttribute(normOut, 3));
  mergedGeo.setAttribute('color', new THREE.BufferAttribute(colOut, 3));
  mergedGeo.computeBoundingBox();
  mergedGeo.computeBoundingSphere();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness,
    metalness,
  });
  disposables.push(mergedGeo, mat);

  const mesh = new THREE.Mesh(mergedGeo, mat);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * 构建封闭、里外抹松香、三百×五十×三十肘平顶方舟（Tebah，单 DrawCall 合批 Mesh）
 * 坐标系：底面在 y=0，X ∈ [-50, +50]（船首尾长），Z ∈ [-8.33, +8.33]（船宽），Y ∈ [0, 11.2]。
 */
export function buildClosedTebahArkMesh(disposables: Disposable[]): THREE.Group {
  const root = new THREE.Group();
  root.name = 'closed-tebah-ark';

  const pitchColor = readCssColor('--arch-pitch');
  const cedarColor = readCssColor('--arch-cedar');
  const acaciaColor = readCssColor('--arch-acacia');
  const darkWoodColor = readCssColor('--arch-bronze-dark');
  const goatHairColor = readCssColor('--arch-goat-hair');

  const parts: ColoredPart[] = [];
  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    color: THREE.Color,
  ): void => {
    parts.push({ geo: new THREE.BoxGeometry(w, h, d), color, x, y, z });
  };

  // 1. 重型龙骨底座与浸水抹松香下船体（y = 0..4.5）
  addBox(96.0, 1.0, 14.8, 0, 0.5, 0, darkWoodColor);
  addBox(98.5, 3.6, 15.8, 0, 2.7, 0, pitchColor);

  // 2. 歌斐木主体封闭船壁与微收窄船首尾端墙
  addBox(99.2, 5.0, 16.4, 0, 6.9, 0, cedarColor);
  for (const sx of [-1, 1]) {
    addBox(1.8, 8.8, 15.2, sx * 49.4, 4.9, 0, darkWoodColor);
    addBox(1.4, 9.6, 12.2, sx * 50.1, 5.1, 0, pitchColor);
  }

  // 3. 左右舷水平木板接缝箍带与 11 道垂直强固木肋
  for (const sy of [4.6, 6.2, 7.8, 9.2]) {
    for (const sz of [-8.28, 8.28]) {
      addBox(98.4, 0.34, 0.24, 0, sy, sz, acaciaColor);
    }
  }
  for (let i = -5; i <= 5; i++) {
    const xPos = i * 8.6;
    for (const sz of [-8.32, 8.32]) {
      addBox(0.95, 8.4, 0.38, xPos, 5.2, sz, darkWoodColor);
    }
  }

  // 4. 创 6:16 一肘高顶下透光带（内凹深色木格窗带 y = 9.4..10.1）
  addBox(97.6, 0.72, 15.6, 0, 9.75, 0, goatHairColor);
  for (let i = -11; i <= 11; i++) {
    const xPos = i * 4.2;
    for (const sz of [-7.92, 7.92]) {
      addBox(0.55, 0.78, 0.32, xPos, 9.75, sz, acaciaColor);
    }
  }

  // 5. 封闭平顶微拱木盖（抹厚松香防雨水，略出檐遮蔽窗带，y = 10.1..11.24）
  addBox(101.2, 0.55, 17.6, 0, 10.38, 0, pitchColor);
  addBox(100.6, 0.52, 11.4, 0, 10.75, 0, darkWoodColor);
  addBox(100.2, 0.38, 4.6, 0, 11.05, 0, acaciaColor);

  // 6. 创 6:16 右舷旁侧封闭舱门框与厚木门（+Z 侧）
  addBox(4.8, 5.2, 0.48, 12.5, 4.5, 8.36, darkWoodColor);
  addBox(3.6, 4.4, 0.56, 12.5, 4.3, 8.42, acaciaColor);
  addBox(3.6, 0.35, 0.72, 12.5, 2.0, 8.50, pitchColor);

  root.add(mergeColoredParts('closed-tebah-ark-mesh', parts, 0.82, 0.04, disposables));
  return root;
}

/**
 * 构建双匹佩戴青铜与皮革胸铠挽具的古代埃及战马（单 DrawCall 合批 Mesh，沿 +X 轴奔驰）
 */
export function buildWarhorsePairGroup(
  chariotFrontX: number,
  disposables: Disposable[],
): THREE.Group {
  const team = new THREE.Group();
  team.name = 'chariot-warhorse-team';

  const coatMain = readCssColor('--arch-ram-skin', '--arch-bronze');
  const coatDark = readCssColor('--arch-bronze-dark', '--arch-pitch');
  const maneHair = readCssColor('--arch-goat-hair', '--arch-pitch');
  const bronzeGear = readCssColor('--arch-gold', '--arch-bronze');
  const woodShaft = readCssColor('--arch-acacia', '--arch-cedar');

  const parts: ColoredPart[] = [];
  const pushPart = (
    geo: THREE.BufferGeometry,
    color: THREE.Color,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ): void => {
    parts.push({ geo, color, x, y, z, rx, ry, rz });
  };

  const yokeX = chariotFrontX + 0.05;
  pushPart(new THREE.CylinderGeometry(0.045, 0.045, 1.32, 8), woodShaft, yokeX, 1.18, 0, Math.PI / 2, 0, 0);
  pushPart(new THREE.BoxGeometry(0.14, 0.08, 1.24), bronzeGear, yokeX, 1.22, 0);

  for (const [zOffset, s] of [
    [-0.50, 1],
    [0.50, -1],
  ] as const) {
    const hx = yokeX + 0.18;
    // 躯干、胸铠、脖颈、鬃毛、马头、双耳、马尾
    pushPart(new THREE.BoxGeometry(1.18, 0.48, 0.42), coatMain, hx, 1.04, zOffset);
    pushPart(new THREE.CylinderGeometry(0.22, 0.21, 1.16, 10), coatMain, hx, 1.06, zOffset, 0, 0, Math.PI / 2);
    pushPart(new THREE.BoxGeometry(0.26, 0.42, 0.46), bronzeGear, hx + 0.48, 1.06, zOffset, 0, 0, -0.18);
    pushPart(new THREE.BoxGeometry(0.28, 0.56, 0.24), coatMain, hx + 0.62, 1.38, zOffset, 0, 0, -0.52);
    pushPart(new THREE.BoxGeometry(0.10, 0.54, 0.08), maneHair, hx + 0.50, 1.44, zOffset, 0, 0, -0.52);
    pushPart(new THREE.BoxGeometry(0.42, 0.22, 0.19), coatMain, hx + 0.88, 1.56, zOffset, 0, 0, -0.45);
    pushPart(new THREE.BoxGeometry(0.20, 0.15, 0.15), coatDark, hx + 1.02, 1.46, zOffset, 0, 0, -0.45);
    pushPart(new THREE.BoxGeometry(0.06, 0.11, 0.05), coatDark, hx + 0.78, 1.69, zOffset - 0.06);
    pushPart(new THREE.BoxGeometry(0.06, 0.11, 0.05), coatDark, hx + 0.78, 1.69, zOffset + 0.06);
    pushPart(new THREE.BoxGeometry(0.42, 0.12, 0.11), maneHair, hx - 0.74, 1.02, zOffset, 0, 0, 0.42);
    // 四条奔驰马腿（蹄底均 >= 0）
    pushPart(new THREE.BoxGeometry(0.11, 0.78, 0.10), coatDark, hx + 0.44 + s * 0.14, 0.50, zOffset - 0.14, 0, 0, 0.34 * s);
    pushPart(new THREE.BoxGeometry(0.11, 0.78, 0.10), coatMain, hx + 0.42 - s * 0.10, 0.46, zOffset + 0.14, 0, 0, -0.22 * s);
    pushPart(new THREE.BoxGeometry(0.13, 0.82, 0.12), coatMain, hx - 0.46 - s * 0.12, 0.43, zOffset - 0.14, 0, 0, -0.26 * s);
    pushPart(new THREE.BoxGeometry(0.13, 0.82, 0.12), coatDark, hx - 0.44 + s * 0.10, 0.43, zOffset + 0.14, 0, 0, 0.18 * s);
  }

  for (const sz of [-0.48, 0.48]) {
    pushPart(new THREE.BoxGeometry(0.75, 0.04, 0.04), woodShaft, yokeX - 0.18, 1.12, sz, 0, 0, -0.12);
  }

  team.add(mergeColoredParts('chariot-warhorse-team-mesh', parts, 0.72, 0.12, disposables));
  return team;
}
