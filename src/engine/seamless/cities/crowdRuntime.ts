/**
 * 活主城行人运行时（D-355）：按图集合并实例池 —— 每张图集只有 1 个 InstancedMesh（多组共用，DrawCall 比按组更少），
 * 外加全员 1 个脚底阴影 InstancedMesh。成员行为由 crowdMemberPlan 确定性规划，逐帧闭式求位置，不用 Math.random。
 * 与城、坐标单位无关：输入只是 CityCrowdSpec[]（一条折线 waypoints + count + url/mix + 身高 height + 步速 speed），
 * 任何城（含 D-355 真实比例新城）直接 buildCrowdSystem(ctx, root, specs, shadowTex) 后每帧 update 即可。
 */
import * as THREE from 'three';
import type { AnchorBuildContext } from '../typesAndTargets';
import { readSceneTokenColor } from '../sceneTokens';
import { computeEightDirCell, patchInstancedDirectionalMaterial, type EightDirCell } from '../../spectacle/directionalSpriteSheet';
import type { CrowdMotionLodFrame } from '../crowdMotionLod';
import { loadCityTexture } from './cityTextureCache';
import { buildPathSegments, PERSON_FOOT_SHADOW_OPACITY, samplePolyline } from './livingCityPrimitives';
import type { CityCrowdSpec, CityEraPhase } from './livingCityTypes';
import { ATTIRE_TINT_TOKENS, memberMotionAt, planCrowdMembers, type CrowdMemberPlan } from './crowdMemberPlan';

interface AtlasPool {
  mesh: THREE.InstancedMesh;
  mat: THREE.MeshBasicMaterial;
  dirAttr: THREE.InstancedBufferAttribute | null;
  rowAttr: THREE.InstancedBufferAttribute | null;
  cols: number;
  rows: number;
  standRow: number;
  dirty: boolean;
}

interface CrowdRt {
  spec: CityCrowdSpec;
  isOuterRing: boolean;
  lastStepSec: number;
  lastStepBearing: number;
  wasActive: boolean | null;
  hasStaticPose: boolean;
  prevDirs: Array<EightDirCell | undefined>;
  rawWaypoints: Array<[number, number, number]>;
  segments: ReturnType<typeof buildPathSegments>['segments'];
  totalLen: number;
  members: CrowdMemberPlan[];
  pools: AtlasPool[];
  slots: number[];
  shadowOffset: number;
}

export interface CrowdSystem {
  /** phase 不传 = 全部在场（按时代分组建的新城）；groundAt 传了就逐帧取脚下高度（盖过折线自带的 y） */
  update(
    tActive: number,
    bearingRad: number,
    zoom: number,
    phase?: CityEraPhase,
    groundAt?: (x: number, z: number) => number,
    lod?: CrowdMotionLodFrame,
  ): void;
  count: number;
  resnap(sampleLocalY: (x: number, z: number) => number, isSuburbanPt: (x: number, z: number) => boolean): void;
}

/** 站立帧：4 帧步态里双腿最并拢的一帧（按图集下半身像素宽度量出；渔夫/工匠图集是第 0 行） */
function standRowFor(url: string, rows: number): number {
  if (rows < 4) return 0;
  return /galilee_fisherman/.test(url) ? 0 : 2;
}

/** 衣服轻染：只染低饱和布料，避开偏暖的肤色与很暗的头发/阴影 */
function patchClothTint(mat: THREE.MeshBasicMaterial): void {
  const prevCompile = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => `${prevKey()}-cloth-tint`;
  mat.onBeforeCompile = (shader, renderer) => {
    prevCompile.call(mat, shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', '')
      .replace(
        'diffuseColor *= sampledDiffuseColor;',
        `vec3 clothTex = sampledDiffuseColor.rgb;
          float warmSkin = clamp((clothTex.r - clothTex.b) * 4.0 - 0.35, 0.0, 1.0) * clamp((clothTex.r - clothTex.g) * 6.0, 0.0, 1.0);
          float clothMask = (1.0 - warmSkin) * smoothstep(0.08, 0.22, dot(clothTex, vec3(0.3333)));
          #ifdef USE_COLOR
            clothTex *= mix(vec3(1.0), vColor.rgb, clothMask);
          #endif
          diffuseColor *= vec4(clothTex, sampledDiffuseColor.a);`,
      );
  };
}

function createPool(
  ctx: AnchorBuildContext,
  parent: THREE.Object3D,
  url: string,
  cols: number,
  rows: number,
  count: number,
  tinted: boolean,
): AtlasPool {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshBasicMaterial({
    transparent: true,
    alphaTest: 0.22,
    side: THREE.DoubleSide, forceSinglePass: true,
    color: ctx.palette.spriteTint,
  });
  mat.map = loadCityTexture(ctx, url, { noMipmap: cols > 1 || rows > 1, transparentPlaceholder: true }, (t) => {
    mat.map = t;
    mat.needsUpdate = true;
  });
  let dirAttr: THREE.InstancedBufferAttribute | null = null;
  let rowAttr: THREE.InstancedBufferAttribute | null = null;
  if (cols > 1 || rows > 1) {
    patchInstancedDirectionalMaterial(mat, cols, rows);
    if (tinted) patchClothTint(mat);
    dirAttr = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2);
    dirAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aDirCell', dirAttr);
    if (rows > 1) {
      rowAttr = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
      rowAttr.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aAnimRow', rowAttr);
    }
  }
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = `city-crowd:${url.split('/').pop()}`;
  mesh.frustumCulled = false;
  parent.add(mesh);
  return { mesh, mat, dirAttr, rowAttr, cols, rows, standRow: standRowFor(url, rows), dirty: true };
}

const dummy = new THREE.Object3D();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const WHITE = new THREE.Color(1, 1, 1);

export function buildCrowdSystem(
  ctx: AnchorBuildContext,
  root: THREE.Object3D,
  specs: CityCrowdSpec[],
  unitShadowTex: THREE.Texture,
): CrowdSystem {
  // 1) 规划每组成员，统计每张图集需要多少实例
  const crowds: CrowdRt[] = [];
  const atlasCount = new Map<string, { n: number; cols: number; rows: number; tinted: boolean }>();
  let shadowSlots = 0;
  specs.forEach((spec, ci) => {
    const { segments, totalLen } = buildPathSegments(spec.waypoints);
    const members = planCrowdMembers(spec, ci, totalLen);
    for (const m of members) {
      const a = atlasCount.get(m.url) ?? { n: 0, cols: 5, rows: 4, tinted: false };
      if (m.url === spec.url) {
        a.cols = spec.dirCols;
        a.rows = Math.max(1, spec.animRows ?? 1);
      }
      a.n++;
      a.tinted ||= m.tintIndex >= 0;
      atlasCount.set(m.url, a);
    }
    crowds.push({
      spec,
      isOuterRing: spec.id.startsWith('outer_'),
      lastStepSec: -10,
      lastStepBearing: Number.NaN,
      wasActive: null,
      hasStaticPose: false,
      prevDirs: new Array<EightDirCell | undefined>(members.length),
      rawWaypoints: spec.waypoints.map((w) => [w[0], w[1], w[2]]),
      segments,
      totalLen,
      members,
      pools: [],
      slots: [],
      shadowOffset: shadowSlots,
    });
    shadowSlots += members.length;
  });

  // 2) 每图集 1 个 InstancedMesh
  const tintColors = ATTIRE_TINT_TOKENS.map((t) => new THREE.Color(readSceneTokenColor(t)));
  const pools = new Map<string, AtlasPool>();
  const nextSlot = new Map<string, number>();
  for (const [url, a] of atlasCount) {
    pools.set(url, createPool(ctx, root, url, a.cols, a.rows, a.n, a.tinted));
    nextSlot.set(url, 0);
  }
  const tmpColor = new THREE.Color();
  for (const cr of crowds) {
    for (const m of cr.members) {
      const pool = pools.get(m.url)!;
      const slot = nextSlot.get(m.url)!;
      nextSlot.set(m.url, slot + 1);
      cr.pools.push(pool);
      cr.slots.push(slot);
      if (atlasCount.get(m.url)!.tinted) {
        if (m.tintIndex >= 0) tmpColor.copy(WHITE).lerp(tintColors[m.tintIndex], m.tintMix);
        else tmpColor.copy(WHITE);
        pool.mesh.setColorAt(slot, tmpColor);
      }
    }
  }

  const shadowGeo = new THREE.PlaneGeometry(2.65, 1.75);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: unitShadowTex,
    transparent: true,
    opacity: PERSON_FOOT_SHADOW_OPACITY,
    depthWrite: false,
  });
  const shadowMesh = new THREE.InstancedMesh(
    shadowGeo,
    shadowMat,
    Math.max(1, shadowSlots),
  );
  shadowMesh.name = 'jerusalem-crowd-foot-shadows';
  shadowMesh.frustumCulled = false;
  root.add(shadowMesh);

  function update(
    tActive: number,
    bearingRad: number,
    zoom: number,
    phase?: CityEraPhase,
    groundAt?: (x: number, z: number) => number,
    lod?: CrowdMotionLodFrame,
  ): void {
    if (lod && !lod.visible) {
      for (const pool of pools.values()) pool.mesh.visible = false;
      shadowMesh.visible = false;
      return;
    }
    const opacity = lod ? lod.opacity : 1;
    const isWalking = lod ? lod.walking : tActive > 0;
    const animSec = lod ? lod.animClockSec : tActive;
    for (const pool of pools.values()) {
      pool.mesh.visible = true;
      pool.mat.opacity = opacity;
    }
    shadowMesh.visible = true;
    shadowMat.opacity = PERSON_FOOT_SHADOW_OPACITY * opacity;

    const toCamX = Math.sin(bearingRad);
    const toCamZ = Math.cos(bearingRad);
    let shadowDirty = false;
    for (const cr of crowds) {
      const active = !phase || cr.spec.eraPhases.includes(phase);
      if (!active) {
        if (cr.wasActive !== false) {
          for (let i = 0; i < cr.members.length; i++) {
            cr.pools[i].mesh.setMatrixAt(cr.slots[i], ZERO);
            cr.pools[i].dirty = true;
            shadowMesh.setMatrixAt(cr.shadowOffset + i, ZERO);
          }
          shadowDirty = true;
          cr.wasActive = false;
          cr.hasStaticPose = false;
        }
        continue;
      }
      if (!isWalking) {
        if (
          cr.wasActive &&
          cr.hasStaticPose &&
          Math.abs(bearingRad - cr.lastStepBearing) < 0.004
        ) {
          continue;
        }
      } else if (
        // 8–11km 远景外环行人仅 3–4px 高：降频至 20Hz（相机旋转时仍即时跟随）
        cr.wasActive &&
        cr.isOuterRing &&
        zoom < 12.6 &&
        cr.lastStepSec >= 0 &&
        Math.abs(animSec - cr.lastStepSec) < 0.05 &&
        Math.abs(bearingRad - cr.lastStepBearing) < 0.004
      ) {
        continue;
      }
      cr.wasActive = true;
      cr.hasStaticPose = !isWalking;
      cr.lastStepSec = animSec;
      cr.lastStepBearing = bearingRad;
      shadowDirty = true;
      const spec = cr.spec;
      const stride = Math.max(0.15, spec.strideMetersPerFrame ?? 0.68);
      for (let i = 0; i < cr.members.length; i++) {
        const m = cr.members[i];
        const pool = cr.pools[i];
        const slot = cr.slots[i];
        const mo = memberMotionAt(m, spec.speed, animSec);
        const s = samplePolyline(cr.segments, cr.totalLen, mo.dist);
        let fx = s.dx * mo.travelSign;
        let fz = s.dz * mo.travelSign;
        if (mo.stopped) {
          if (m.stopFacing === 1) {
            fx = -fx;
            fz = -fz;
          } else if (m.stopFacing === 2 || m.stopFacing === 3) {
            const side = m.stopFacing === 2 ? 1 : -1;
            const ox = fx;
            fx = -fz * side;
            fz = ox * side;
          }
        }

        let flipX = 1;
        if (pool.dirAttr && pool.cols > 1) {
          const cell = computeEightDirCell(fx, fz, toCamX, toCamZ, cr.prevDirs[i]);
          cr.prevDirs[i] = cell;
          pool.dirAttr.setXY(slot, cell.col, cell.flipX);
        } else if (spec.grazeMode && spec.speed === 0) {
          flipX = i % 2 === 0 ? 1 : -1;
        } else {
          flipX = -fz * toCamX + fx * toCamZ < 0 ? -1 : 1;
        }
        if (pool.rowAttr && pool.rows > 1) {
          let row: number;
          if (!isWalking || mo.stopped) row = pool.standRow;
          else if (spec.speed > 0 && animSec > 0) row = Math.floor(mo.walked / stride + m.frameOffset) % pool.rows;
          else row = pool.standRow;
          pool.rowAttr.setX(slot, row);
        }

        const grazeDip =
          isWalking && spec.grazeMode ? 1.0 - 0.14 * Math.max(0, Math.sin(animSec * 0.9 + i * 1.7)) : 1.0;
        const spreadX = spec.grazeMode ? Math.sin(i * 2.37) * 2.1 : 0;
        const spreadZ = spec.grazeMode ? Math.cos(i * 1.91) * 1.9 : 0;
        const h = spec.height * m.scale;
        const px = s.x + spreadX - s.dz * m.lateral;
        const pz = s.z + spreadZ + s.dx * m.lateral;
        const py = groundAt ? groundAt(px, pz) : s.y;
        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, bearingRad, 0);
        dummy.scale.set(h * spec.aspect * flipX, h * grazeDip, 1);
        dummy.updateMatrix();
        pool.mesh.setMatrixAt(slot, dummy.matrix);
        pool.dirty = true;

        dummy.position.set(px + 0.088 * spec.height, py + 0.05, pz + 0.068 * spec.height);
        dummy.rotation.set(0, 0, 0);
        const sRad = spec.shadowRadius * m.scale * 0.75;
        dummy.scale.set(sRad, 1, sRad);
        dummy.updateMatrix();
        shadowMesh.setMatrixAt(cr.shadowOffset + i, dummy.matrix);
      }
    }
    for (const pool of pools.values()) {
      if (!pool.dirty) continue;
      pool.dirty = false;
      pool.mesh.instanceMatrix.needsUpdate = true;
      if (pool.dirAttr) pool.dirAttr.needsUpdate = true;
      if (pool.rowAttr) pool.rowAttr.needsUpdate = true;
    }
    if (shadowDirty) shadowMesh.instanceMatrix.needsUpdate = true;
  }

  // 坡地防半身被埋（JOSHUA 2026-12-08）：城郊路径每 ≤2 单位加密一个点，
  // 每点取脚下中心与四周 1 单位内最高处，避免稀疏路点之间直线插值钻进隆起的坡面
  const RESNAP_STEP = 2.0;
  const FOOT_R = 1.0;
  function resnap(sampleLocalY: (x: number, z: number) => number, isSuburbanPt: (x: number, z: number) => boolean): void {
    const footY = (x: number, z: number): number =>
      Math.max(
        sampleLocalY(x, z),
        sampleLocalY(x + FOOT_R, z),
        sampleLocalY(x - FOOT_R, z),
        sampleLocalY(x, z + FOOT_R),
        sampleLocalY(x, z - FOOT_R),
      ) + 0.08;
    for (const cr of crowds) {
      let changed = false;
      const raw = cr.rawWaypoints;
      const pts: Array<[number, number, number]> = [];
      for (let k = 0; k < raw.length; k++) {
        const [ax, ay, az] = raw[k];
        const aSub = isSuburbanPt(ax, az);
        pts.push(aSub ? [ax, footY(ax, az), az] : [ax, ay, az]);
        if (aSub) changed = true;
        if (k === raw.length - 1) break;
        const [bx, , bz] = raw[k + 1];
        if (!aSub && !isSuburbanPt(bx, bz)) continue;
        const n = Math.floor(Math.hypot(bx - ax, bz - az) / RESNAP_STEP);
        for (let j = 1; j <= n; j++) {
          const t = j / (n + 1);
          const x = ax + (bx - ax) * t;
          const z = az + (bz - az) * t;
          if (!isSuburbanPt(x, z)) continue;
          pts.push([x, footY(x, z), z]);
          changed = true;
        }
      }
      if (changed) {
        const rebuilt = buildPathSegments(pts);
        cr.segments = rebuilt.segments;
        cr.totalLen = rebuilt.totalLen;
        cr.lastStepSec = -10;
      }
    }
  }

  return { update, resnap, count: shadowSlots };
}
