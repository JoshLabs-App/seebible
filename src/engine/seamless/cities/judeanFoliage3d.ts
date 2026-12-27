/**
 * 耶路撒冷与犹大山地（海拔 750–820m）AoE2 决定版立体叶片剪影植被构建器
 *
 * 彻底淘汰实心圆球体（黏土球感）与平视盆景纸片立牌，改用「3D 弯曲主枝干 + 交叉曲面叶片花束（Leaf-Cluster Bouquet）」：
 * 1. olive（古油橄榄树 Olea europaea）：短粗分叉灰褐老干 + 错落展开的银绿细叶枝簇；
 * 2. cypress（地中海柱状丝柏 Cupressus sempervirens）：挺拔收尖的深翠层叠针叶簇；
 * 3. fig（庭院无花果/石榴果树 Ficus carica）：低矮舒展宽叶簇，点缀民居合院与池畔；
 * 4. scrub（犹大石灰岩玛基斯刺灌丛 Sarcopoterium）：贴地暖黄绿灌丛枝簇，嵌于坡地与岩旁；
 * 5. palm（低地河谷椰枣树，仅用于约旦河谷/绿洲）：微弯高干 + 放射状羽叶簇。
 *
 * 性能：全城及周边村落合并为仅 3 个 GPU InstancedMesh（树影 + 树干 + 2×2 叶片图集单 DrawCall），
 * 法线向上偏置柔和日光 + 顶点内暗外亮 AO + `alphaTest: 0.38` 锐利叶缘剪影，360° 俯视通透自然。
 */

import * as THREE from 'three';
import { type AnchorBuildContext } from '../typesAndTargets';
import { readSceneTokenColor as readTokenColor } from '../sceneTokens';
import type { CityFoliageSpec, JudeanFoliageKind } from './livingCityTypes';
import { addGroundContactShadow } from './livingCityPrimitives';

export interface DistantFoliageSpot {
  kind: JudeanFoliageKind;
  pos: [number, number, number];
  height: number;
  shadowRadius: number;
}

interface TrunkSlot {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  scale: THREE.Vector3;
  color: THREE.Color;
}

interface PuffSlot {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  scale: THREE.Vector3;
  color: THREE.Color;
  cell: [number, number];
}

function detHash(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

let sharedLeafAtlasTex: THREE.Texture | null = null;
let sharedLeafAtlasLoaded = false;

function getSharedLeafAtlasTexture(ctx: AnchorBuildContext): THREE.Texture {
  if (!sharedLeafAtlasTex) {
    sharedLeafAtlasTex = ctx.texLoader.load('/textures/city/judean_leaf_cards.webp', () => {
      sharedLeafAtlasLoaded = true;
      ctx.onTextureReady();
    });
    sharedLeafAtlasTex.colorSpace = THREE.SRGBColorSpace;
    sharedLeafAtlasTex.minFilter = THREE.LinearMipmapLinearFilter;
    sharedLeafAtlasTex.magFilter = THREE.LinearFilter;
  } else if (sharedLeafAtlasLoaded) {
    ctx.onTextureReady();
  }
  return sharedLeafAtlasTex;
}

function patchFoliageLeafAtlasMaterial(mat: THREE.MeshStandardMaterial): void {
  mat.customProgramCacheKey = () => 'judean-foliage-2x2-leaf-cards-v1';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <uv_pars_vertex>',
        '#include <uv_pars_vertex>\nattribute vec2 aLeafCell;\nvarying vec2 vLeafCell;',
      )
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvLeafCell = aLeafCell;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\nvarying vec2 vLeafCell;')
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec2 safeLeafUv = clamp(vMapUv, 0.015, 0.985);
          vec2 leafAtlasUv = vec2((safeLeafUv.x + vLeafCell.x) * 0.5, ((1.0 - vLeafCell.y) + safeLeafUv.y) * 0.5);
          vec4 sampledDiffuseColor = texture2D( map, leafAtlasUv );
          #ifdef DECODE_VIDEO_TEXTURE
            sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
          #endif
          diffuseColor *= sampledDiffuseColor;
        #endif`,
      );
  };
  mat.needsUpdate = true;
}

function pushCurvedLeafCard(
  positions: number[],
  normals: number[],
  uvs: number[],
  colors: number[],
  indices: number[],
  segs: number,
  rotYaw: number,
  tiltX: number,
  rollZ: number,
  width: number,
  height: number,
  yCenter: number,
  archDepth: number,
  aoBottom: number,
  aoTop: number,
): void {
  const baseVert = positions.length / 3;
  const euler = new THREE.Euler(tiltX, rotYaw, rollZ, 'YXZ');
  const q = new THREE.Quaternion().setFromEuler(euler);
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();

  const cols = segs + 1;
  for (let iy = 0; iy <= segs; iy++) {
    const tv = iy / segs;
    for (let ix = 0; ix <= segs; ix++) {
      const tu = ix / segs;
      const lx = (tu - 0.5) * width;
      const ly = (tv - 0.42) * height;
      const uNorm = tu * 2 - 1;
      const vNorm = tv * 2 - 1;
      const lz = archDepth * (1 - uNorm * uNorm * 0.65 - vNorm * vNorm * 0.45);

      v.set(lx, ly, lz).applyQuaternion(q);
      v.y += yCenter;
      positions.push(v.x, v.y, v.z);

      // AoE2/吉卜力植被柔光法线：主要朝上受日光，兼具轻微外散立体感
      n.set(uNorm * 0.25, 0.72, 0.65).normalize().applyQuaternion(q);
      const nx = n.x * 0.42;
      const ny = Math.max(0.42, n.y * 0.42 + 0.68);
      const nz = n.z * 0.42;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      normals.push(nx / nLen, ny / nLen, nz / nLen);

      uvs.push(tu, tv);
      const ao = aoBottom + (aoTop - aoBottom) * tv;
      colors.push(ao, ao, ao);
    }
  }

  for (let iy = 0; iy < segs; iy++) {
    for (let ix = 0; ix < segs; ix++) {
      const a = baseVert + iy * cols + ix;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
}

/** 构建 3D 交叉曲面叶片花束几何（detail=2 精装 6 面片 / detail=1 流式村庄 4 面片） */
function createLeafClusterBouquetGeometry(detail: 1 | 2 = 2): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const segs = detail === 2 ? 2 : 1;
  const cardScale = detail === 1 ? 1.24 : 1.12;
  // 3 片斜向环绕舒展叶片簇（构筑 360° 俯视蓬松轮廓）
  for (let k = 0; k < 3; k++) {
    const yaw = (k * Math.PI * 2) / 3 + 0.22;
    pushCurvedLeafCard(positions, normals, uvs, colors, indices, segs, yaw, 0.74, (k - 1) * 0.14, 1.78 * cardScale, 1.66 * cardScale, 0.04, 0.26, 0.84, 1.28);
  }
  if (detail === 2) {
    // 2 片偏直立交叉枝叶（保证低仰角侧面观察饱满不扁）
    pushCurvedLeafCard(positions, normals, uvs, colors, indices, segs, 0.65, 0.26, 0.12, 1.62 * cardScale, 1.72 * cardScale, 0.12, 0.20, 0.82, 1.26);
    pushCurvedLeafCard(positions, normals, uvs, colors, indices, segs, 2.24, 0.28, -0.1, 1.60 * cardScale, 1.68 * cardScale, 0.10, 0.20, 0.82, 1.26);
  }
  // 1 片顶部穹顶叶冠（俯视不露空心）
  pushCurvedLeafCard(positions, normals, uvs, colors, indices, segs, 0.42, 1.24, 0.08, 1.68 * cardScale, 1.58 * cardScale, 0.28, 0.30, 0.92, 1.32);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

/** 构建上窄下宽的圆润树干/主枝段几何（原点在底端 y=0，高度 1.0） */
function createBranchSegmentGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.62, 1.0, 1.0, 7, 1);
  geo.translate(0, 0.5, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const vy = pos.getY(i);
    const shade = 0.78 + vy * 0.24;
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade;
    colors[i * 3 + 2] = shade;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

const UP_AXIS = new THREE.Vector3(0, 1, 0);

function pushBranchBetween(
  slots: TrunkSlot[],
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  radiusBottom: number,
  color: THREE.Color,
): void {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  if (len < 0.04) return;
  const quat = new THREE.Quaternion().setFromUnitVectors(UP_AXIS, dir.clone().normalize());
  slots.push({
    pos: p0.clone(),
    quat,
    scale: new THREE.Vector3(radiusBottom, len, radiusBottom),
    color: color.clone(),
  });
}

export interface BuildFoliageOptions {
  lodDetail?: 1 | 2;
  instancedShadows?: boolean;
  frustumCulled?: boolean;
}

export function buildJudean3DFoliage(
  shadowCtx: AnchorBuildContext,
  parent: THREE.Object3D,
  nearSpecs: ReadonlyArray<CityFoliageSpec>,
  distantSpots: ReadonlyArray<DistantFoliageSpot>,
  options?: BuildFoliageOptions,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'judean-3d-foliage';
  const lodDetail = options?.lodDetail ?? 2;
  const useInstancedShadows = options?.instancedShadows ?? true;
  const frustumCulled = options?.frustumCulled ?? false;

  const cBaseWhite = shadowCtx.palette.spriteTint.clone();
  const cOlive = new THREE.Color(readTokenColor('--flora-olive-canopy'));
  const cOliveSilver = new THREE.Color(readTokenColor('--flora-olive-silver'));
  const cOliveShade = new THREE.Color(readTokenColor('--flora-olive-shade'));
  const cCypress = new THREE.Color(readTokenColor('--flora-cypress-deep'));
  const cCypressTip = new THREE.Color(readTokenColor('--flora-cypress-tip'));
  const cFig = new THREE.Color(readTokenColor('--flora-fig-canopy'));
  const cScrub = new THREE.Color(readTokenColor('--flora-scrub-dry'));
  const cTrunk = new THREE.Color(readTokenColor('--flora-trunk-olive'));

  const leafTint = (tokenCol: THREE.Color, mixAmt: number, gain: number): THREE.Color =>
    cBaseWhite.clone().lerp(tokenCol, mixAmt).multiplyScalar(gain);

  const trunks: TrunkSlot[] = [];
  const puffs: PuffSlot[] = [];
  const shadowSlots: Array<{ bx: number; by: number; bz: number; sx: number; sz: number; yaw: number }> = [];
  const suburbanTrees: Array<{
    bx: number;
    bz: number;
    baseY: number;
    trunkStart: number;
    trunkEnd: number;
    puffStart: number;
    puffEnd: number;
    shadowIndex: number;
    shadowMesh: THREE.Object3D | null;
  }> = [];

  const allItems: Array<{ kind: JudeanFoliageKind; pos: [number, number, number]; height: number; shadowRadius: number; isNear: boolean }> = [
    ...nearSpecs.map((s) => ({ kind: s.kind, pos: s.pos, height: s.height, shadowRadius: s.shadowRadius, isNear: true })),
    ...distantSpots.map((s) => ({ ...s, isNear: false })),
  ];

  for (let idx = 0; idx < allItems.length; idx++) {
    const item = allItems[idx];
    const [bx, by, bz] = item.pos;
    const h = item.height;
    const trunkStart = trunks.length;
    const puffStart = puffs.length;
    let shadowMesh: THREE.Object3D | null = null;
    const seed = idx * 37.17 + bx * 1.9 + bz * 2.3;
    const yaw = detHash(seed) * Math.PI * 2;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const rotXZ = (lx: number, lz: number): [number, number] => [
      lx * cosY - lz * sinY,
      lx * sinY + lz * cosY,
    ];

    let shadowIndex = -1;
    if (item.shadowRadius > 0) {
      const sMult = item.kind === 'cypress' ? 1.8 : item.kind === 'palm' ? 1.95 : 2.4;
      const sx = item.shadowRadius * sMult;
      const sz = item.shadowRadius * (sMult * 0.82);
      if (useInstancedShadows) {
        shadowIndex = shadowSlots.length;
        shadowSlots.push({ bx: bx + 0.38, by: by + 0.07, bz: bz + 0.28, sx, sz, yaw: 0 });
      } else {
        addGroundContactShadow(
          shadowCtx,
          parent,
          sx,
          sz,
          bx + 0.38,
          by + 0.07,
          bz + 0.28,
          item.isNear ? 0.82 : 0.66,
        );
        shadowMesh = parent.children[parent.children.length - 1] ?? null;
      }
    }

    if (item.kind === 'olive') {
      const trunkTopY = by + h * 0.36;
      const leanX = (detHash(seed + 1) - 0.5) * h * 0.08;
      const leanZ = (detHash(seed + 2) - 0.5) * h * 0.08;
      const pBase = new THREE.Vector3(bx, by - 0.08, bz);
      const pFork = new THREE.Vector3(bx + leanX, trunkTopY, bz + leanZ);
      const barkCol = cTrunk.clone().multiplyScalar(0.94 + detHash(seed + 3) * 0.16);
      pushBranchBetween(trunks, pBase, pFork, h * 0.078, barkCol);

      const boughAngles = [0, 2.12, 4.25];
      for (let b = 0; b < 3; b++) {
        const ba = yaw + boughAngles[b] + (detHash(seed + 10 + b) - 0.5) * 0.45;
        const spread = h * (0.24 + detHash(seed + 20 + b) * 0.08);
        const bEnd = new THREE.Vector3(
          pFork.x + Math.cos(ba) * spread,
          by + h * (0.58 + detHash(seed + 30 + b) * 0.08),
          pFork.z + Math.sin(ba) * spread,
        );
        pushBranchBetween(trunks, pFork, bEnd, h * 0.044, barkCol);

        const tone = cOlive.clone().lerp(cOliveSilver, 0.28 + detHash(seed + 40 + b) * 0.5).lerp(cOliveShade, b === 1 ? 0.16 : 0);
        const rx = h * (0.27 + detHash(seed + 50 + b) * 0.05);
        const ry = h * (0.18 + detHash(seed + 60 + b) * 0.04);
        const rz = h * (0.25 + detHash(seed + 70 + b) * 0.05);
        puffs.push({
          pos: new THREE.Vector3(bEnd.x, bEnd.y + ry * 0.42, bEnd.z),
          quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ba, 0)),
          scale: new THREE.Vector3(rx, ry, rz),
          color: leafTint(tone, 0.18, 1.18),
          cell: [0, 0],
        });
      }

      const topClusters: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
        [0.0, 0.78, 0.0, 0.30, 0.20, 0.72],
        [0.18, 0.70, -0.14, 0.24, 0.17, 0.45],
        [-0.19, 0.67, 0.15, 0.23, 0.17, 0.28],
        [0.13, 0.73, 0.18, 0.22, 0.16, 0.55],
        [-0.14, 0.72, -0.17, 0.22, 0.16, 0.38],
      ];
      for (let k = 0; k < topClusters.length; k++) {
        const [ox, oy, oz, rHoriz, rVert, silverMix] = topClusters[k];
        const [rxzX, rxzZ] = rotXZ(ox * h, oz * h);
        const tone = cOlive.clone().lerp(cOliveSilver, silverMix * (0.65 + detHash(seed + 80 + k) * 0.35));
        puffs.push({
          pos: new THREE.Vector3(bx + leanX + rxzX, by + oy * h, bz + leanZ + rxzZ),
          quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw + k * 1.1, 0)),
          scale: new THREE.Vector3(h * rHoriz, h * rVert, h * rHoriz * 0.94),
          color: leafTint(tone, 0.16, 1.14 + detHash(seed + 84 + k) * 0.14),
          cell: [0, 0],
        });
      }
    } else if (item.kind === 'cypress') {
      const barkCol = cTrunk.clone().multiplyScalar(0.84);
      pushBranchBetween(
        trunks,
        new THREE.Vector3(bx, by - 0.06, bz),
        new THREE.Vector3(bx, by + h * 0.35, bz),
        h * 0.042,
        barkCol,
      );
      const tiers: ReadonlyArray<readonly [number, number, number]> = [
        [0.32, 0.16, 0.21],
        [0.48, 0.17, 0.22],
        [0.64, 0.145, 0.21],
        [0.79, 0.105, 0.19],
        [0.91, 0.068, 0.15],
      ];
      for (let t = 0; t < tiers.length; t++) {
        const [tyFrac, radFrac, hFrac] = tiers[t];
        const jx = (detHash(seed + 90 + t) - 0.5) * h * 0.018;
        const jz = (detHash(seed + 98 + t) - 0.5) * h * 0.018;
        const tone = cCypress.clone().lerp(cCypressTip, (t / (tiers.length - 1)) * 0.72 + detHash(seed + t) * 0.15);
        puffs.push({
          pos: new THREE.Vector3(bx + jx, by + h * tyFrac, bz + jz),
          quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw + t * 0.7, 0)),
          scale: new THREE.Vector3(h * radFrac, h * hFrac, h * radFrac * 0.96),
          color: leafTint(tone, 0.18, 0.96 + (t / tiers.length) * 0.14),
          cell: [1, 0],
        });
      }
    } else if (item.kind === 'fig') {
      const barkCol = cTrunk.clone().multiplyScalar(1.04);
      const pBase = new THREE.Vector3(bx, by - 0.05, bz);
      const pFork = new THREE.Vector3(bx, by + h * 0.28, bz);
      pushBranchBetween(trunks, pBase, pFork, h * 0.068, barkCol);
      const lobes: ReadonlyArray<readonly [number, number, number, number, number]> = [
        [0.0, 0.66, 0.0, 0.34, 0.25],
        [0.19, 0.55, 0.11, 0.26, 0.20],
        [-0.18, 0.54, 0.13, 0.25, 0.19],
        [0.02, 0.56, -0.20, 0.26, 0.20],
      ];
      for (let k = 0; k < lobes.length; k++) {
        const [ox, oy, oz, rh, rv] = lobes[k];
        const [rxX, rxZ] = rotXZ(ox * h, oz * h);
        const tone = cFig.clone().lerp(cOliveSilver, detHash(seed + 110 + k) * 0.24);
        puffs.push({
          pos: new THREE.Vector3(bx + rxX, by + oy * h, bz + rxZ),
          quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw + k * 0.9, 0)),
          scale: new THREE.Vector3(h * rh, h * rv, h * rh * 0.95),
          color: leafTint(tone, 0.18, 1.0 + detHash(seed + 115 + k) * 0.12),
          cell: [0, 1],
        });
      }
    } else if (item.kind === 'palm') {
      const leanX = Math.cos(yaw) * h * 0.09;
      const leanZ = Math.sin(yaw) * h * 0.09;
      const barkCol = cTrunk.clone().lerp(cScrub, 0.22);
      const p0 = new THREE.Vector3(bx, by - 0.06, bz);
      const p1 = new THREE.Vector3(bx + leanX * 0.35, by + h * 0.44, bz + leanZ * 0.35);
      const p2 = new THREE.Vector3(bx + leanX, by + h * 0.84, bz + leanZ);
      pushBranchBetween(trunks, p0, p1, h * 0.056, barkCol);
      pushBranchBetween(trunks, p1, p2, h * 0.044, barkCol);

      const frondCount = 6;
      for (let f = 0; f < frondCount; f++) {
        const fa = yaw + (f / frondCount) * Math.PI * 2 + (detHash(seed + 140 + f) - 0.5) * 0.25;
        const reach = h * (0.25 + detHash(seed + 150 + f) * 0.06);
        const tone = cFig.clone().lerp(cOlive, 0.35 + detHash(seed + 160 + f) * 0.35);
        puffs.push({
          pos: new THREE.Vector3(p2.x + Math.cos(fa) * reach, p2.y - h * 0.02, p2.z + Math.sin(fa) * reach),
          quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.24, -fa, 0)),
          scale: new THREE.Vector3(h * 0.12, h * 0.08, h * 0.27),
          color: leafTint(tone, 0.2, 1.04),
          cell: [1, 0],
        });
      }
      puffs.push({
        pos: new THREE.Vector3(p2.x, p2.y + h * 0.05, p2.z),
        quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)),
        scale: new THREE.Vector3(h * 0.14, h * 0.09, h * 0.14),
        color: leafTint(cFig, 0.18, 1.06),
        cell: [1, 0],
      });
    } else {
      const cushions: ReadonlyArray<readonly [number, number, number, number, number]> = [
        [0.0, 0.40, 0.0, 0.56, 0.42],
        [0.34, 0.30, 0.20, 0.40, 0.31],
        [-0.30, 0.28, -0.17, 0.38, 0.29],
      ];
      for (let k = 0; k < cushions.length; k++) {
        const [ox, oy, oz, rh, rv] = cushions[k];
        const [rxX, rxZ] = rotXZ(ox * h, oz * h);
        const tone = cScrub.clone().lerp(cOlive, detHash(seed + 130 + k) * 0.42);
        puffs.push({
          pos: new THREE.Vector3(bx + rxX, by + oy * h, bz + rxZ),
          quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw + k * 1.3, 0)),
          scale: new THREE.Vector3(h * rh, h * rv, h * rh * 0.92),
          color: leafTint(tone, 0.2, 0.98 + detHash(seed + 135 + k) * 0.12),
          cell: [1, 1],
        });
      }
    }

    if (Math.abs(bx) > 35 || bz < -31 || bz > 45 || useInstancedShadows) {
      suburbanTrees.push({
        bx,
        bz,
        baseY: by,
        trunkStart,
        trunkEnd: trunks.length,
        puffStart,
        puffEnd: puffs.length,
        shadowIndex,
        shadowMesh,
      });
    }
  }

  const dummy = new THREE.Object3D();
  let trunkInstRef: THREE.InstancedMesh | null = null;
  let puffInstRef: THREE.InstancedMesh | null = null;
  let shadowInstRef: THREE.InstancedMesh | null = null;

  if (shadowSlots.length > 0) {
    const shGeo = new THREE.PlaneGeometry(1, 1);
    shGeo.rotateX(-Math.PI * 0.5);
    const shMat = new THREE.MeshBasicMaterial({
      map: shadowCtx.shadowTex,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
    });
    const shInst = new THREE.InstancedMesh(shGeo, shMat, shadowSlots.length);
    shInst.name = 'judean-tree-shadows';
    shInst.renderOrder = -2;
    shInst.frustumCulled = frustumCulled;
    for (let i = 0; i < shadowSlots.length; i++) {
      const sl = shadowSlots[i];
      dummy.position.set(sl.bx, sl.by, sl.bz);
      dummy.rotation.set(0, sl.yaw, 0);
      dummy.scale.set(sl.sx, 1, sl.sz);
      dummy.updateMatrix();
      shInst.setMatrixAt(i, dummy.matrix);
    }
    shInst.instanceMatrix.needsUpdate = true;
    shInst.computeBoundingSphere();
    shadowInstRef = shInst;
    group.add(shInst);
  }

  if (trunks.length > 0) {
    const trunkGeo = createBranchSegmentGeometry();
    const trunkMat = new THREE.MeshStandardMaterial({
      color: cBaseWhite,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
    });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, trunks.length);
    trunkInstRef = trunkInst;
    trunkInst.name = 'judean-tree-trunks';
    trunkInst.frustumCulled = frustumCulled;
    for (let i = 0; i < trunks.length; i++) {
      const t = trunks[i];
      dummy.position.copy(t.pos);
      dummy.quaternion.copy(t.quat);
      dummy.scale.copy(t.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      trunkInst.setColorAt(i, t.color);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    if (trunkInst.instanceColor) trunkInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    group.add(trunkInst);
  }

  if (puffs.length > 0) {
    const puffGeo = createLeafClusterBouquetGeometry(lodDetail);
    const cellArr = new Float32Array(puffs.length * 2);
    for (let i = 0; i < puffs.length; i++) {
      cellArr[i * 2] = puffs[i].cell[0];
      cellArr[i * 2 + 1] = puffs[i].cell[1];
    }
    puffGeo.setAttribute('aLeafCell', new THREE.InstancedBufferAttribute(cellArr, 2));

    const leafTex = getSharedLeafAtlasTexture(shadowCtx);
    const puffMat = new THREE.MeshStandardMaterial({
      color: cBaseWhite,
      map: leafTex,
      vertexColors: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.85,
      metalness: 0.0,
    });
    patchFoliageLeafAtlasMaterial(puffMat);

    const puffInst = new THREE.InstancedMesh(puffGeo, puffMat, puffs.length);
    puffInstRef = puffInst;
    puffInst.name = 'judean-tree-canopies';
    puffInst.frustumCulled = frustumCulled;
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      dummy.position.copy(p.pos);
      dummy.quaternion.copy(p.quat);
      dummy.scale.copy(p.scale);
      dummy.updateMatrix();
      puffInst.setMatrixAt(i, dummy.matrix);
      puffInst.setColorAt(i, p.color);
    }
    puffInst.instanceMatrix.needsUpdate = true;
    if (puffInst.instanceColor) puffInst.instanceColor.needsUpdate = true;
    puffInst.computeBoundingSphere();
    group.add(puffInst);
  }

  group.userData.resnapTerrain = (sampleLocalY: (x: number, z: number) => number) => {
    let trunkDirty = false;
    let puffDirty = false;
    let shadowDirty = false;
    for (const st of suburbanTrees) {
      if (Math.abs(st.bx) <= 35 && st.bz >= -31 && st.bz <= 45) continue;
      const targetY = sampleLocalY(st.bx, st.bz);
      const dy = targetY - st.baseY;
      if (trunkInstRef && st.trunkEnd > st.trunkStart) {
        trunkDirty = true;
        for (let k = st.trunkStart; k < st.trunkEnd; k++) {
          const tk = trunks[k];
          dummy.position.set(tk.pos.x, tk.pos.y + dy, tk.pos.z);
          dummy.quaternion.copy(tk.quat);
          dummy.scale.copy(tk.scale);
          dummy.updateMatrix();
          trunkInstRef.setMatrixAt(k, dummy.matrix);
        }
      }
      if (puffInstRef && st.puffEnd > st.puffStart) {
        puffDirty = true;
        for (let k = st.puffStart; k < st.puffEnd; k++) {
          const pf = puffs[k];
          dummy.position.set(pf.pos.x, pf.pos.y + dy, pf.pos.z);
          dummy.quaternion.copy(pf.quat);
          dummy.scale.copy(pf.scale);
          dummy.updateMatrix();
          puffInstRef.setMatrixAt(k, dummy.matrix);
        }
      }
      if (shadowInstRef && st.shadowIndex >= 0) {
        shadowDirty = true;
        const sl = shadowSlots[st.shadowIndex];
        dummy.position.set(sl.bx, targetY + 0.07, sl.bz);
        dummy.rotation.set(0, sl.yaw, 0);
        dummy.scale.set(sl.sx, 1, sl.sz);
        dummy.updateMatrix();
        shadowInstRef.setMatrixAt(st.shadowIndex, dummy.matrix);
      } else if (st.shadowMesh) {
        st.shadowMesh.position.y = targetY + 0.07;
      }
    }
    if (trunkDirty && trunkInstRef) {
      trunkInstRef.instanceMatrix.needsUpdate = true;
      trunkInstRef.computeBoundingSphere();
    }
    if (puffDirty && puffInstRef) {
      puffInstRef.instanceMatrix.needsUpdate = true;
      puffInstRef.computeBoundingSphere();
    }
    if (shadowDirty && shadowInstRef) {
      shadowInstRef.instanceMatrix.needsUpdate = true;
      shadowInstRef.computeBoundingSphere();
    }
  };

  return group;
}
