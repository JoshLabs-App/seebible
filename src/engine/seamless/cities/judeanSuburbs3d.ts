/**
 * 大耶路撒冷 5km 城郊生活圈真 3D 地形贴合构建器（仅 4 个 DrawCall + 实时 30m DEM 高程吸附）
 *
 * - DrawCall 1 (`jerusalem-suburban-roads`)：四向辐射石缘古道与环村街巷丝带网格，逐截面贴合 30m DEM 山谷起伏；
 * - DrawCall 2 (`jerusalem-suburban-stone`)：60 处郊野平顶石屋、拱院农庄、葡萄园守望楼、干砌梯田石墙、汲沦溪石拱桥与石圈古井（含 2.8m 护坡基座防悬空）；
 * - DrawCall 3 (`jerusalem-suburban-accents`)：雪松凉棚、关厢集市彩织布篷、暗门窗洞、金色圆形打麦禾场与王园灌溉蓄水池；
 * - DrawCall 4 (`jerusalem-suburban-shadows`)：全员接地软阴影 InstancedMesh，随 DEM 地形同步起伏。
 */

import * as THREE from 'three';
import { type AnchorBuildContext } from '../typesAndTargets';
import { readSceneTokenColor as readTokenColor } from '../sceneTokens';
import { WORLD_SHADOW_DRAG_PER_METER } from '../worldSunRig';
import type { SuburbanRoadSpec, SuburbanStructureSpec } from './suburbanTypes';

interface BuildingPart {
  g: THREE.BufferGeometry;
  col: THREE.Color;
  minY: number;
  maxY: number;
  anchorX: number;
  anchorZ: number;
}

interface VertexAnchorRange {
  startVert: number;
  endVert: number;
  anchorX: number;
  anchorZ: number;
  appliedY: number;
}

interface RoadVertexRef {
  vertIdx: number;
  wx: number;
  wz: number;
  liftY: number;
}

import { appendWorldCivilizationStructure } from '../villages/worldArchitectureParts';
import { getPlasterBumpTexture, getTerracottaRoofBumpTexture, resolveStoneMaterialTextures } from './aoeProceduralTextures';
import { loadCityTexture } from './cityTextureCache';
import { buildDwellingAoe } from './judeanDwellingKit';
import { buildCourtyardAoe, buildMarketAoe, buildTowerAoe } from './judeanCompoundKit';


const DRESSED_LIMESTONE_TEX = '/textures/city/jerusalem_dressed_limestone.webp';
export type SuburbanStoneTone =
  | 'limestone'
  | 'basalt'
  | 'mudbrick'
  | 'sand'
  | 'egypt_mud'
  | 'meso_brick'
  | 'roman_marble';

export interface Suburban3DBuildOptions {
  stoneTone?: SuburbanStoneTone;
  frustumCulled?: boolean;
  centerHubRadius?: number;
  roadAlpha?: number;
}

export interface Suburban3DHandle {
  group: THREE.Group;
  resnapTerrain: (sampleLocalY: (x: number, z: number) => number) => void;
}

function wrapSuburbanPart(
  raw: THREE.BufferGeometry,
  anchorX: number,
  localY: number,
  anchorZ: number,
  col: THREE.Color,
  rotY = 0,
  ox = 0,
  oz = 0,
  uvScale = 0.18,
): BuildingPart {
  const g = raw.index ? raw.toNonIndexed() : raw;
  if (g !== raw) raw.dispose();
  if (rotY !== 0) g.rotateY(rotY);
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  g.translate(anchorX + ox * c + oz * s, localY, anchorZ - ox * s + oz * c);
  if (!g.getAttribute('normal')) g.computeVertexNormals();

  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const norm = g.getAttribute('normal') as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    if (vy < minY) minY = vy;
    if (vy > maxY) maxY = vy;
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    if (ny > 0.6) {
      uv[i * 2] = vx * uvScale;
      uv[i * 2 + 1] = vz * uvScale;
    } else if (nx > 0.6) {
      uv[i * 2] = vz * uvScale;
      uv[i * 2 + 1] = vy * uvScale;
    } else {
      uv[i * 2] = vx * uvScale;
      uv[i * 2 + 1] = vy * uvScale;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return { g, col, minY, maxY, anchorX, anchorZ };
}

function makeSuburbanBox(
  w: number,
  h: number,
  d: number,
  anchorX: number,
  localY: number,
  anchorZ: number,
  col: THREE.Color,
  rotY = 0,
  ox = 0,
  oz = 0,
  uvScale = 0.18,
): BuildingPart {
  return wrapSuburbanPart(new THREE.BoxGeometry(w, h, d), anchorX, localY, anchorZ, col, rotY, ox, oz, uvScale);
}

function makeThreshingDisc(
  radius: number,
  h: number,
  anchorX: number,
  localY: number,
  anchorZ: number,
  col: THREE.Color,
): BuildingPart {
  const raw = new THREE.CylinderGeometry(radius, radius * 1.04, h, 14);
  const g = raw.toNonIndexed();
  raw.dispose();
  g.translate(anchorX, localY, anchorZ);
  g.computeVertexNormals();
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const vy = pos.getY(i);
    if (vy < minY) minY = vy;
    if (vy > maxY) maxY = vy;
    uv[i * 2] = pos.getX(i) * 0.15;
    uv[i * 2 + 1] = pos.getZ(i) * 0.15;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return { g, col, minY, maxY, anchorX, anchorZ };
}

function mergeAnchoredParts(
  parts: BuildingPart[],
  material: THREE.Material,
  name: string,
  topGain = 1.32,
  nwGain = 1.15,
  seGain = 0.52,
): { mesh: THREE.Mesh; ranges: VertexAnchorRange[] } {
  let totalVerts = 0;
  for (const p of parts) totalVerts += p.g.getAttribute('position').count;
  const posOut = new Float32Array(totalVerts * 3);
  const normOut = new Float32Array(totalVerts * 3);
  const uvOut = new Float32Array(totalVerts * 2);
  const colOut = new Float32Array(totalVerts * 3);
  const ranges: VertexAnchorRange[] = [];

  let cursor = 0;
  for (const p of parts) {
    const posAttr = p.g.getAttribute('position') as THREE.BufferAttribute;
    const normAttr = p.g.getAttribute('normal') as THREE.BufferAttribute;
    const count = posAttr.count;
    posOut.set(posAttr.array as ArrayLike<number>, cursor * 3);
    normOut.set(normAttr.array as ArrayLike<number>, cursor * 3);
    uvOut.set((p.g.getAttribute('uv') as THREE.BufferAttribute).array as ArrayLike<number>, cursor * 2);

    const span = Math.max(0.4, p.maxY - p.minY);
    for (let i = 0; i < count; i++) {
      const vy = posAttr.getY(i);
      const nx = normAttr.getX(i);
      const ny = normAttr.getY(i);
      const nz = normAttr.getZ(i);
      const hNorm = Math.max(0, Math.min(1, (vy - p.minY) / span));
      const dir = ny > 0.6 ? topGain : nx > 0.45 || nz > 0.45 ? seGain : nwGain;
      // 非线性墙脚接地 AO（底部 25% 潮湿暗裙）+ 顶部檐线微提亮，强化 AoE2 微缩立体轮廓
      const baseDamp = hNorm < 0.25 ? 0.84 + (hNorm / 0.25) * 0.16 : 1.0;
      const ao = (0.58 + hNorm * 0.42) * baseDamp * dir;
      const idx = (cursor + i) * 3;
      colOut[idx] = Math.min(1, p.col.r * ao);
      colOut[idx + 1] = Math.min(1, p.col.g * ao);
      colOut[idx + 2] = Math.min(1, p.col.b * ao);
    }
    ranges.push({
      startVert: cursor,
      endVert: cursor + count,
      anchorX: p.anchorX,
      anchorZ: p.anchorZ,
      appliedY: 0,
    });
    cursor += count;
    p.g.dispose();
  }

  const geo = new THREE.BufferGeometry();
  const posBuf = new THREE.BufferAttribute(posOut, 3);
  posBuf.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posBuf);
  geo.setAttribute('normal', new THREE.BufferAttribute(normOut, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvOut, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colOut, 3));
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  mesh.frustumCulled = false;
  return { mesh, ranges };
}

function buildSuburbanRoadNetwork(
  ctx: AnchorBuildContext,
  roads: ReadonlyArray<SuburbanRoadSpec>,
  centerHubRadius = 0,
  frustumCulled = false,
  roadAlpha = 0.44,
): { mesh: THREE.Mesh; refs: RoadVertexRef[] } {
  // 暖砂赭石压实古土道色（贴合圣地黄土山坡 + judean_dirt_road.webp 碎石车辙质感）+ 横截面边缘与远端自然羽化至 0 透明
  const cSand = new THREE.Color(readTokenColor('--arch-linen'));
  const cLimestone = new THREE.Color(readTokenColor('--arch-limestone'));
  const cMud = new THREE.Color(readTokenColor('--world-rock-sand'));
  const cCenter = cSand.clone().lerp(cLimestone, 0.4);
  const cEdge = cMud.clone();

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = []; // RGBA (itemSize = 4)，横向边缘与道路远端丝滑渐隐至 alpha=0
  const refs: RoadVertexRef[] = [];

  const pushVert = (wx: number, wz: number, liftY: number, col: THREE.Color, alpha: number) => {
    const vertIdx = positions.length / 3;
    positions.push(wx, liftY, wz);
    uvs.push(wx * 0.06, wz * 0.06);
    colors.push(col.r, col.g, col.b, alpha);
    refs.push({ vertIdx, wx, wz, liftY });
  };

  for (const road of roads) {
    // 将折线按 3.2 场景单位细分，确保跨过汲沦溪谷底与橄榄山坡时丝滑贴地不穿山
    const dense: Array<[number, number]> = [];
    for (let i = 0; i < road.points.length - 1; i++) {
      const [ax, az] = road.points[i];
      const [bx, bz] = road.points[i + 1];
      const dist = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(1, Math.ceil(dist / 3.2));
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        dense.push([ax + (bx - ax) * t, az + (bz - az) * t]);
      }
    }
    const last = road.points[road.points.length - 1];
    dense.push([last[0], last[1]]);

    const coreW = road.width * 0.36;
    const featherW = road.width * (road.hasCurb ? 0.88 : 0.76);
    const normals: Array<[number, number]> = [];
    const alphas: number[] = [];
    for (let i = 0; i < dense.length; i++) {
      const pPrev = dense[Math.max(0, i - 1)];
      const pNext = dense[Math.min(dense.length - 1, i + 1)];
      const dx = pNext[0] - pPrev[0];
      const dz = pNext[1] - pPrev[1];
      const len = Math.max(1e-4, Math.hypot(dx, dz));
      normals.push([-dz / len, dx / len]);

      // 距城心 > 214 单位（约 9.5–11.5km 外缘）的远郊干道末端平滑羽化隐入远山，5km 内外环交界零断层
      const [px, pz] = dense[i];
      const rDist = Math.hypot(px, pz);
      const distFade = Math.max(0, Math.min(1, (262 - rDist) / 48));
      const tipProgress = i / Math.max(1, dense.length - 1);
      const isOuterTipRoad = road.id.startsWith('outer_road_') || road.id.startsWith('outer_lane_');
      const tipFade = isOuterTipRoad
        ? Math.max(0, Math.min(1, (1.0 - tipProgress) / 0.22))
        : 1.0;
      alphas.push(roadAlpha * distFade * (0.18 + 0.82 * tipFade));
    }

    for (let i = 0; i < dense.length - 1; i++) {
      const [x0, z0] = dense[i];
      const [x1, z1] = dense[i + 1];
      const [nx0, nz0] = normals[i];
      const [nx1, nz1] = normals[i + 1];
      const a0 = alphas[i];
      const a1 = alphas[i + 1];

      // 中央暖砂压实古道核心带
      const cl0x = x0 + nx0 * coreW;
      const cl0z = z0 + nz0 * coreW;
      const cr0x = x0 - nx0 * coreW;
      const cr0z = z0 - nz0 * coreW;
      const cl1x = x1 + nx1 * coreW;
      const cl1z = z1 + nz1 * coreW;
      const cr1x = x1 - nx1 * coreW;
      const cr1z = z1 - nz1 * coreW;

      pushVert(cl0x, cl0z, 0.16, cCenter, a0);
      pushVert(cr0x, cr0z, 0.16, cCenter, a0);
      pushVert(cl1x, cl1z, 0.16, cCenter, a1);
      pushVert(cl1x, cl1z, 0.16, cCenter, a1);
      pushVert(cr0x, cr0z, 0.16, cCenter, a0);
      pushVert(cr1x, cr1z, 0.16, cCenter, a1);

      // 左右两侧柔边车辙土肩（从 coreW 渐隐至 featherW alpha=0，无缝融进山坡地形）
      for (const sign of [1, -1]) {
        const in0x = x0 + nx0 * coreW * sign;
        const in0z = z0 + nz0 * coreW * sign;
        const out0x = x0 + nx0 * featherW * sign;
        const out0z = z0 + nz0 * featherW * sign;
        const in1x = x1 + nx1 * coreW * sign;
        const in1z = z1 + nz1 * coreW * sign;
        const out1x = x1 + nx1 * featherW * sign;
        const out1z = z1 + nz1 * featherW * sign;

        pushVert(in0x, in0z, 0.16, cCenter, a0);
        pushVert(out0x, out0z, 0.13, cEdge, 0.0);
        pushVert(in1x, in1z, 0.16, cCenter, a1);
        pushVert(in1x, in1z, 0.16, cCenter, a1);
        pushVert(out0x, out0z, 0.13, cEdge, 0.0);
        pushVert(out1x, out1z, 0.13, cEdge, 0.0);
      }
    }
  }

  // 村庄中心柔边黄土晒场垫盘
  const villageHubs: ReadonlyArray<readonly [number, number, number]> = centerHubRadius > 0 ? [[0, 0, centerHubRadius]] : [];
  const hubSegs = 14;
  for (const [hx, hz, hr] of villageHubs) {
    for (let s = 0; s < hubSegs; s++) {
      const t0 = (s / hubSegs) * Math.PI * 2;
      const t1 = ((s + 1) / hubSegs) * Math.PI * 2;
      pushVert(hx, hz, 0.11, cCenter, 0.30);
      pushVert(hx + Math.cos(t0) * hr, hz + Math.sin(t0) * hr * 0.85, 0.09, cEdge, 0.0);
      pushVert(hx + Math.cos(t1) * hr, hz + Math.sin(t1) * hr * 0.85, 0.09, cEdge, 0.0);
    }
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(new Float32Array(positions), 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 4));
  geo.computeVertexNormals();

  geo.computeBoundingSphere();

  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    side: THREE.DoubleSide, forceSinglePass: true,
  });
  mat.map = loadCityTexture(
    ctx,
    '/textures/city/judean_dirt_road.webp',
    { wrap: true },
    (t) => {
      mat.map = t;
      mat.needsUpdate = true;
    },
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'jerusalem-suburban-roads';
  mesh.frustumCulled = frustumCulled;
  return { mesh, refs };
}

export function buildJudeanSuburbs3D(
  ctx: AnchorBuildContext,
  roads: ReadonlyArray<SuburbanRoadSpec>,
  structures: ReadonlyArray<SuburbanStructureSpec>,
  options?: Suburban3DBuildOptions,
): Suburban3DHandle {
  const group = new THREE.Group();
  group.name = 'jerusalem-suburbs-3d';
  const stoneTone = options?.stoneTone ?? 'limestone';
  const frustumCulled = options?.frustumCulled ?? false;
  const centerHubRadius = options?.centerHubRadius ?? 0;
  const roadAlpha = options?.roadAlpha ?? 0.44;

  const { mesh: roadMesh, refs: roadRefs } = buildSuburbanRoadNetwork(
    ctx,
    roads,
    centerHubRadius,
    frustumCulled,
    roadAlpha,
  );
  group.add(roadMesh);

  const stoneParts: BuildingPart[] = [];
  const roofParts: BuildingPart[] = [];
  const accentParts: BuildingPart[] = [];
  const shadowSlots: Array<{ x: number; z: number; sx: number; sz: number; rotY: number }> = [];

  const cLimestone = ctx.palette.limestone.clone().lerp(new THREE.Color(readTokenColor('--arch-linen')), 0.78);
  const cMud = new THREE.Color(readTokenColor('--world-mudbrick'));
  const cBasalt = new THREE.Color(readTokenColor('--arch-basalt')).lerp(
    new THREE.Color(readTokenColor('--world-rock-basalt')),
    0.34,
  );
  const cSand = new THREE.Color(readTokenColor('--world-rock-sand')).lerp(cMud, 0.35);
  const cEgyptMud = cMud.clone().lerp(cSand, 0.48);
  const cMesoBrick = new THREE.Color(readTokenColor('--world-rock-ochre')).lerp(cMud, 0.55);
  const cRomanMarble = new THREE.Color(readTokenColor('--arch-linen')).lerp(cLimestone, 0.32);
  const cTerracotta = new THREE.Color(readTokenColor('--map-settlement-roof'));
  const cTileRidge = new THREE.Color(readTokenColor('--arch-ram-skin'));
  const cLapis = new THREE.Color(readTokenColor('--arch-blue'));
  const cGranaryStraw = new THREE.Color(readTokenColor('--world-rock-sand'));

  const cStone =
    stoneTone === 'basalt'
      ? cBasalt
      : stoneTone === 'mudbrick'
        ? cMud.clone().lerp(cLimestone, 0.25)
        : stoneTone === 'sand'
          ? cSand
          : stoneTone === 'egypt_mud'
            ? cEgyptMud
            : stoneTone === 'meso_brick'
              ? cMesoBrick
              : stoneTone === 'roman_marble'
                ? cRomanMarble
                : cLimestone;
  const cStoneShade =
    stoneTone === 'basalt'
      ? cBasalt.clone().multiplyScalar(0.76)
      : stoneTone === 'mudbrick' || stoneTone === 'egypt_mud' || stoneTone === 'meso_brick'
        ? cStone.clone().multiplyScalar(0.84)
        : stoneTone === 'sand'
          ? cSand.clone().multiplyScalar(0.84)
          : stoneTone === 'roman_marble'
            ? cRomanMarble.clone().multiplyScalar(0.86)
            : ctx.palette.limestoneShade;
  const cDeep = new THREE.Color(readTokenColor('--world-rock-deep'));
  const cCedar = new THREE.Color(readTokenColor('--arch-cedar'));
  const cWater = new THREE.Color(readTokenColor('--world-water-shallow'));
  const cWheat = new THREE.Color(readTokenColor('--arch-gold')).lerp(cStone, 0.34);
  const cRoofBase = new THREE.Color(readTokenColor('--arch-linen'));
  const awningColors = [
    new THREE.Color(readTokenColor('--arch-scarlet')),
    new THREE.Color(readTokenColor('--arch-linen')),
    new THREE.Color(readTokenColor('--arch-blue')),
    new THREE.Color(readTokenColor('--accent-ochre')),
  ];

  for (let idx = 0; idx < structures.length; idx++) {
    const s = structures[idx];
    const { x, z, w, h, d, rotY: r } = s;
    const pStone = (bw: number, bh: number, bd: number, ox: number, oy: number, oz: number, col = cStone) =>
      stoneParts.push(makeSuburbanBox(bw, bh, bd, x, oy, z, col, r, ox, oz));
    const pRoof = (bw: number, bh: number, bd: number, ox: number, oy: number, oz: number, col = cRoofBase) =>
      roofParts.push(makeSuburbanBox(bw, bh, bd, x, oy, z, col, r, ox, oz, 0.22));
    const pAccent = (bw: number, bh: number, bd: number, ox: number, oy: number, oz: number, col: THREE.Color) =>
      accentParts.push(makeSuburbanBox(bw, bh, bd, x, oy, z, col, r, ox, oz, 0.24));
    const pStoneGeo = (geo: THREE.BufferGeometry, ox: number, oy: number, oz: number, col = cStone) =>
      stoneParts.push(wrapSuburbanPart(geo, x, oy, z, col, r, ox, oz, 0.18));
    const pAccentGeo = (geo: THREE.BufferGeometry, ox: number, oy: number, oz: number, col: THREE.Color) =>
      accentParts.push(wrapSuburbanPart(geo, x, oy, z, col, r, ox, oz, 0.24));

    if (s.kind === 'village_house') {
      // AoE2 式平顶村屋（与城内石屋共用 judeanDwellingKit）；护基深插 2.4m 杜绝陡坡悬空
      buildDwellingAoe(
        { stone: pStone, plaster: pRoof, accent: pAccent },
        { w: w * 0.92, h, d: d * 0.86, plinthSink: 2.4, baseTone: stoneTone === 'limestone' ? undefined : cStone },
        idx * 13 + 5,
      );
      shadowSlots.push({ x, z, sx: w * 1.55, sz: d * 1.55, rotY: r });
    } else if (s.kind === 'courtyard_farm') {
      buildCourtyardAoe({ stone: pStone, plaster: pRoof, accent: pAccent }, { w: w * 0.96, h, d: d * 0.96, plinthSink: 2.4, baseTone: stoneTone === 'limestone' ? undefined : cStone }, idx * 13 + 7);
      shadowSlots.push({ x, z, sx: w * 1.5, sz: d * 1.5, rotY: r });
    } else if (s.kind === 'gate_market') {
      buildMarketAoe({ stone: pStone, plaster: pRoof, accent: pAccent }, { w: w * 0.94, h, d: d * 0.9, plinthSink: 2.4, baseTone: stoneTone === 'limestone' ? undefined : cStone }, idx * 13 + 9);
      shadowSlots.push({ x, z, sx: w * 1.38, sz: d * 1.38, rotY: r });
    } else if (s.kind === 'vineyard_tower') {
      buildTowerAoe({ stone: pStone, plaster: pRoof, accent: pAccent }, { w: w * 0.96, h, d: d * 0.96, plinthSink: 2.4, baseTone: stoneTone === 'limestone' ? undefined : cStone }, idx * 13 + 11);
      shadowSlots.push({ x, z, sx: w * 1.6, sz: d * 1.6, rotY: r });
    } else if (s.kind === 'terrace_wall') {
      pStone(w, h + 1.8, d, 0, h * 0.5 - 0.9, 0, cStoneShade);
      pStone(w * 0.98, 0.28, d * 1.12, 0, h + 0.1, 0, cStone);
      shadowSlots.push({ x, z, sx: w * 1.08, sz: d * 2.1, rotY: r });
    } else if (s.kind === 'threshing_floor') {
      accentParts.push(makeThreshingDisc(w * 0.5, 0.38, x, 0.16, z, cWheat));
      pStone(w * 0.18, 1.35, w * 0.18, w * 0.22, 0.78, -w * 0.14, cWheat);
      pAccent(0.85, 0.75, 0.85, -w * 0.15, 0.52, w * 0.1, cStoneShade);
      shadowSlots.push({ x, z, sx: w * 1.16, sz: d * 1.16, rotY: 0 });
    } else if (s.kind === 'stone_well') {
      pStone(w, h + 1.2, d, 0, h * 0.5 - 0.6, 0, cStone);
      pAccent(w * 0.62, 0.25, d * 0.62, 0, h + 0.04, 0, cWater);
      shadowSlots.push({ x, z, sx: w * 1.5, sz: d * 1.5, rotY: 0 });
    } else if (s.kind === 'garden_pool') {
      pStone(w * 1.02, 2.2, d * 1.02, 0, -0.9, 0, cStoneShade);
      pStone(w, 1.0, 0.85, 0, 0.5, -d * 0.42, cStone);
      pStone(w, 1.0, 0.85, 0, 0.5, d * 0.42, cStoneShade);
      pStone(0.85, 1.0, d, -w * 0.42, 0.5, 0, cStone);
      pStone(0.85, 1.0, d, w * 0.42, 0.5, 0, cStoneShade);
      pAccent(w * 0.78, 0.34, d * 0.74, 0, 0.34, 0, cWater);
      shadowSlots.push({ x, z, sx: w * 1.3, sz: d * 1.3, rotY: r });
    } else if (s.kind === 'kidron_bridge') {
      pStone(w, 2.6, d * 0.92, 0, 0.3, 0, cStone);
      pStone(w, 0.85, 0.65, 0, 1.95, -d * 0.42, cStoneShade);
      pStone(w, 0.85, 0.65, 0, 1.95, d * 0.42, cStoneShade);
      pStone(1.5, 3.2, d * 0.96, -w * 0.36, -0.8, 0, cStoneShade);
      pStone(1.5, 3.2, d * 0.96, w * 0.36, -0.8, 0, cStoneShade);
      pAccent(w * 0.38, 1.8, d * 0.98, 0, -0.2, 0, cDeep);
      shadowSlots.push({ x, z, sx: w * 1.3, sz: d * 1.4, rotY: r });
    } else if (s.kind === 'casemate_wall') {
      // 古以色列铁器时代双层空心城墙（Casemate Wall）：深插坡护基防陡坡裂缝 + 主墙 + 女墙垛口
      pStone(w * 1.04, 3.2, d * 1.24, 0, -1.5, 0, cStoneShade);
      pStone(w * 1.02, h, d, 0, h * 0.5, 0, cStone);
      pStone(w * 1.04, 0.36, d * 1.12, 0, h + 0.16, 0, cStoneShade);
      const merlonCount = Math.max(2, Math.floor(w / 3.4));
      for (let m = 0; m < merlonCount; m++) {
        const mx = -w * 0.36 + (merlonCount === 1 ? 0 : (m / (merlonCount - 1)) * w * 0.72);
        pStone(1.15, 0.65, 0.55, mx, h + 0.58, d * 0.36, cStoneShade);
      }
      shadowSlots.push({ x, z, sx: w * 1.15, sz: d * 1.85, rotY: r });
    } else if (s.kind === 'city_gatehouse') {
      // 考古四室古城门楼：左右双塔 + 深阴影门洞 + 石木跨门楣 + 城楼挑檐
      const tw = w * 0.34;
      pStone(w * 1.08, 3.2, d * 1.12, 0, -1.5, 0, cStoneShade);
      pStone(tw, h, d, -w * 0.33, h * 0.5, 0, cStoneShade);
      pStone(tw, h, d, w * 0.33, h * 0.5, 0, cStone);
      pStone(w * 0.36, h * 0.34, d * 0.88, 0, h * 0.78, 0, cStone);
      pAccent(w * 0.44, 0.32, d * 0.94, 0, h * 0.58, 0, cCedar);
      pAccent(w * 0.34, h * 0.54, d * 1.04, 0, h * 0.27, 0, cDeep);
      pStone(tw * 1.12, 0.55, d * 1.08, -w * 0.33, h + 0.28, 0, cStone);
      pStone(tw * 1.12, 0.55, d * 1.08, w * 0.33, h + 0.28, 0, cStone);
      shadowSlots.push({ x, z, sx: w * 1.45, sz: d * 1.65, rotY: r });
    } else {
      appendWorldCivilizationStructure(s, {
        pStone,
        pAccent,
        pStoneGeo,
        pAccentGeo,
        addShadow: (sx, sz) => shadowSlots.push({ x, z, sx, sz, rotY: r }),
        cStone,
        cStoneShade,
        cDeep,
        cCedar,
        cTerracotta,
        cTileRidge,
        cLapis,
        cLinen: awningColors[1],
        cGranaryStraw,
      });
    }
  }

  const stoneTexSet = resolveStoneMaterialTextures(stoneTone);
  const stoneMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: stoneTone === 'basalt' ? 0.86 : 0.78,
    metalness: 0.03,
    bumpMap: stoneTexSet.bumpMap,
    bumpScale: stoneTexSet.bumpScale,
  });
  if (stoneTexSet.map) {
    stoneMat.map = stoneTexSet.map;
  } else {
    // 石灰岩村落：与耶路撒冷城墙、民居同一张按参考照片取色的米白凿石（D-370 / D-375，JOSHUA「城外村落也统一改成米白石材」）
    stoneMat.map = loadCityTexture(
      ctx,
      DRESSED_LIMESTONE_TEX,
      { wrap: true },
      (t) => {
        stoneMat.map = t;
        stoneMat.needsUpdate = true;
      },
    );
  }
  const roofMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.02,
    bumpMap: getPlasterBumpTexture(),
    bumpScale: 0.24,
  });
  roofMat.map = loadCityTexture(
    ctx,
    // 石灰岩村落屋顶同用米白凿石；玄武岩 / 泥砖地区保留原灰泥贴图
    stoneTexSet.map ? '/textures/city/judean_roof_plaster.webp' : DRESSED_LIMESTONE_TEX,
    { wrap: true },
    (t) => {
      roofMat.map = t;
      roofMat.needsUpdate = true;
    },
  );
  const accentMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.76,
    metalness: 0.04,
    bumpMap: getTerracottaRoofBumpTexture(),
    bumpScale: 0.26,
  });

  const stoneBundle = mergeAnchoredParts(stoneParts, stoneMat, 'jerusalem-suburban-stone', 1.42, 1.22, 0.58);
  const roofBundle =
    roofParts.length > 0
      ? mergeAnchoredParts(roofParts, roofMat, 'jerusalem-suburban-roofs', 1.26, 1.12, 0.68)
      : null;
  const accentBundle = mergeAnchoredParts(accentParts, accentMat, 'jerusalem-suburban-accents', 1.22, 1.08, 0.68);
  stoneBundle.mesh.frustumCulled = frustumCulled;
  accentBundle.mesh.frustumCulled = frustumCulled;
  group.add(stoneBundle.mesh, accentBundle.mesh);
  if (roofBundle) {
    roofBundle.mesh.frustumCulled = frustumCulled;
    group.add(roofBundle.mesh);
  }

  const shGeo = new THREE.PlaneGeometry(1, 1);
  shGeo.rotateX(-Math.PI * 0.5);
  const shMat = new THREE.MeshBasicMaterial({
    map: ctx.shadowTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const shadowMesh = new THREE.InstancedMesh(shGeo, shMat, Math.max(1, shadowSlots.length));
  shadowMesh.name = 'jerusalem-suburban-shadows';
  shadowMesh.frustumCulled = frustumCulled;
  const dummy = new THREE.Object3D();
  const applyShadowSlotMatrix = (sl: { x: number; z: number; sx: number; sz: number; rotY: number }, y: number) => {
    const drag = Math.min(sl.sx, sl.sz) * 0.36 * WORLD_SHADOW_DRAG_PER_METER;
    dummy.position.set(sl.x + drag * 0.5, y, sl.z + drag * 0.5);
    dummy.rotation.set(0, sl.rotY, 0);
    dummy.scale.set(sl.sx + drag * 0.8, 1, sl.sz + drag * 0.8);
    dummy.updateMatrix();
  };
  for (let i = 0; i < shadowSlots.length; i++) {
    applyShadowSlotMatrix(shadowSlots[i], 0.07);
    shadowMesh.setMatrixAt(i, dummy.matrix);
  }
  shadowMesh.instanceMatrix.needsUpdate = true;
  group.add(shadowMesh);

  const resnapBundle = (
    bundle: { mesh: THREE.Mesh; ranges: VertexAnchorRange[] },
    sampleLocalY: (x: number, z: number) => number,
  ) => {
    const pos = bundle.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    let changed = false;
    for (const rg of bundle.ranges) {
      const targetY = sampleLocalY(rg.anchorX, rg.anchorZ);
      const dy = targetY - rg.appliedY;
      if (Math.abs(dy) < 0.01) continue;
      changed = true;
      rg.appliedY = targetY;
      for (let v = rg.startVert; v < rg.endVert; v++) {
        arr[v * 3 + 1] += dy;
      }
    }
    if (changed) {
      pos.needsUpdate = true;
      bundle.mesh.geometry.computeBoundingSphere();
    }
  };

  const resnapTerrain = (sampleLocalY: (x: number, z: number) => number) => {
    resnapBundle(stoneBundle, sampleLocalY);
    if (roofBundle) resnapBundle(roofBundle, sampleLocalY);
    resnapBundle(accentBundle, sampleLocalY);

    const rPos = roadMesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const rArr = rPos.array as Float32Array;
    for (let i = 0; i < roadRefs.length; i++) {
      const rf = roadRefs[i];
      rArr[rf.vertIdx * 3 + 1] = sampleLocalY(rf.wx, rf.wz) + rf.liftY;
    }
    rPos.needsUpdate = true;
    roadMesh.geometry.computeBoundingSphere();

    for (let i = 0; i < shadowSlots.length; i++) {
      const sl = shadowSlots[i];
      applyShadowSlotMatrix(sl, sampleLocalY(sl.x, sl.z) + 0.08);
      shadowMesh.setMatrixAt(i, dummy.matrix);
    }
    shadowMesh.instanceMatrix.needsUpdate = true;
    shadowMesh.computeBoundingSphere();
  };

  return { group, resnapTerrain };
}
