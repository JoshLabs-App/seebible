/**
 * 全以色列圣地 3D 村庄实例构建器（4 大风貌材质 + 村底卫星羽化地垫 + 中近景 2 级 LOD + 安全 dispose）
 */

import * as THREE from 'three';
import type { IsraelBiomeId, IsraelSettlementSpec } from '../../../data/israelSettlementCatalog';
import type { JudeanFoliageKind } from '../cities/livingCityTypes';
import { buildJudeanSuburbs3D, type SuburbanStoneTone } from '../cities/judeanSuburbs3d';
import {
  createSoftSmokeTexture,
  createSolidUnitShadowTexture,
} from '../cities/livingCityPrimitives';
import { type AnchorBuildContext, type SeamlessBasemapStyle } from '../typesAndTargets';
import { readSceneTokenColor as readTokenColor } from '../sceneTokens';
import { generateIsraelVillagePlan, type VillageHearthSpec } from './israelVillageGenerator';
import { buildVillageLivingLife } from './villageLivingLife';

export type VillageDetailLevel = 'mid' | 'near';

export interface IsraelVillageInstance {
  spec: IsraelSettlementSpec;
  scene: THREE.Scene;
  root: THREE.Group;
  lastTerrainZoom: number;
  lastTerrainAttemptMs: number;
  terrainRetries: number;
  hasValidTerrain: boolean;
  suppressed?: boolean;
  lastUsedMs: number;
  resnapTerrain: (sampleLocalY: (x: number, z: number) => number) => void;
  setDetailLevel: (level: VillageDetailLevel) => void;
  setBasemapStyle: (style: SeamlessBasemapStyle) => void;
  stepAnimation: (
    elapsedSec: number,
    bearingRad: number,
    zoom: number,
    pitchDeg: number,
    effectiveMeterScale: number,
  ) => boolean;
  getCrowdMode?: () => string;
  dispose: () => void;
}

const STONE_TONE_BY_BIOME: Record<IsraelBiomeId, SuburbanStoneTone> = {
  judean_highland: 'limestone',
  galilee_basalt: 'basalt',
  jordan_oasis: 'mudbrick',
  coastal_negev: 'sand',
  egypt_nile: 'egypt_mud',
  mesopotamia_mudbrick: 'meso_brick',
  greco_roman: 'roman_marble',
};

const PAD_TOKEN_BY_BIOME: Record<IsraelBiomeId, string> = {
  judean_highland: '--world-rock-sand',
  galilee_basalt: '--world-rock-basalt',
  jordan_oasis: '--world-mudbrick',
  coastal_negev: '--world-rock-ochre',
  egypt_nile: '--world-rock-sand',
  mesopotamia_mudbrick: '--world-mudbrick',
  greco_roman: '--world-rock-ochre',
};

let sharedUnitShadowTex: THREE.DataTexture | null = null;
let sharedSmokeTex: THREE.DataTexture | null = null;

function getSharedUnitShadow(ctx: AnchorBuildContext): THREE.DataTexture {
  if (!sharedUnitShadowTex) sharedUnitShadowTex = createSolidUnitShadowTexture(ctx);
  return sharedUnitShadowTex;
}

function getSharedSmoke(): THREE.DataTexture {
  if (!sharedSmokeTex) sharedSmokeTex = createSoftSmokeTexture();
  return sharedSmokeTex;
}

function createVillagePadTexture(biome: IsraelBiomeId, seed: number, kind: IsraelSettlementSpec['kind']): THREE.DataTexture {
  const size = 96;
  const data = new Uint8Array(size * size * 4);
  const baseCol = new THREE.Color(readTokenColor(PAD_TOKEN_BY_BIOME[biome]));
  const shadeCol = new THREE.Color(readTokenColor('--world-rock-deep'));
  const plazaCol = new THREE.Color(readTokenColor('--arch-limestone-shade')).lerp(baseCol, 0.45);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / (size - 1)) * 2 - 1;
      const v = (y / (size - 1)) * 2 - 1;
      const r = Math.hypot(u, v);
      const n = Math.sin(x * 0.41 + seed) * Math.cos(y * 0.37 - seed) * 0.06;
      const falloff = Math.max(0, Math.min(1, (1.0 - (r + n)) / 0.68));
      const smooth = falloff * falloff * (3 - 2 * falloff);
      const grain = (((x * 13 + y * 29 + seed) % 7) / 7) * 0.16;
      const col = baseCol.clone().lerp(shadeCol, grain + r * 0.14);
      if (kind !== 'nomad_camp' && kind !== 'wilderness_outpost' && r < 0.34) {
        // 城心浅石铺装压实感（外围条块农田已按 JOSHUA 2026-12-15 决定移除）
        const paving = (((x + seed) % 4 === 0 || (y + seed) % 4 === 0) ? 0.18 : 0.48) * (1 - r / 0.34);
        col.lerp(plazaCol, paving);
      }
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(col.r * 255);
      data[idx + 1] = Math.round(col.g * 255);
      data[idx + 2] = Math.round(col.b * 255);
      data[idx + 3] = Math.round(smooth * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** 图片立牌资产表（全部复用已入库精灵，零新美术；JOSHUA 2026-12-15「村落换图片风格」） */
const HOUSE_SPRITE_BY_BIOME: Record<IsraelBiomeId, string> = {
  judean_highland: '/sprites/buildings/judean_stone_house_a.webp',
  galilee_basalt: '/sprites/buildings/cana_stone_house.webp',
  jordan_oasis: '/sprites/mudbrick_homestead.webp',
  coastal_negev: '/sprites/buildings/judean_stone_house_a.webp',
  egypt_nile: '/sprites/genesis/mudbrick_courtyard.webp',
  mesopotamia_mudbrick: '/sprites/genesis/mudbrick_courtyard.webp',
  greco_roman: '/sprites/buildings/judean_courtyard_villa.webp',
};

const STRUCTURE_SPRITE: Partial<Record<string, string>> = {
  village_house: '', // 由 HOUSE_SPRITE_BY_BIOME 按风貌带取
  courtyard_farm: '/sprites/genesis/goshen_farmstead.webp',
  gate_market: '/sprites/genesis/mudbrick_market.webp',
  vineyard_tower: '/sprites/buildings/judean_watchtower_gate.webp',
  stone_well: '/sprites/genesis/stone_well.webp',
  city_gatehouse: '/sprites/buildings/judean_watchtower_gate.webp',
  corner_watchtower: '/sprites/buildings/judean_watchtower_gate.webp',
  // casemate_wall / terrace_wall / threshing_floor / garden_pool / kidron_bridge /
  // harbor_pier / egypt_* / ziggurat_*：低矮或地标级构件不上立牌，由垫盘肌理与锚点实景表现
};

const FOLIAGE_SPRITE: Record<JudeanFoliageKind, { url: string; aspect: number }> = {
  olive: { url: '/sprites/flora/olive_tree.webp', aspect: 0.82 },
  cypress: { url: '/sprites/wave3/flora/tree_various.webp', aspect: 0.46 },
  fig: { url: '/sprites/wave3/flora/sycamore_tree.webp', aspect: 0.95 },
  scrub: { url: '/sprites/wave3/flora/desert_shrub.webp', aspect: 1.1 },
  palm: { url: '/sprites/flora/date_palm.webp', aspect: 0.6 },
};

const VILLAGE_SPRITE_TEX_CACHE = new Map<string, THREE.Texture>();

function getVillageSpriteTexture(
  ctx: AnchorBuildContext,
  url: string,
  onTextureReady?: () => void,
): THREE.Texture {
  const hit = VILLAGE_SPRITE_TEX_CACHE.get(url);
  if (hit) return hit;
  const tex = ctx.texLoader.load(url, () => onTextureReady?.());
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  VILLAGE_SPRITE_TEX_CACHE.set(url, tex);
  return tex;
}

export function buildIsraelVillageInstance(
  spec: IsraelSettlementSpec,
  ctx: AnchorBuildContext,
  envSunColor: THREE.Color,
  envHemiSky: THREE.Color,
  envHemiGround: THREE.Color,
): IsraelVillageInstance {
  const plan = generateIsraelVillagePlan(spec);
  const shadowCtx: AnchorBuildContext = { ...ctx, shadowTex: getSharedUnitShadow(ctx) };

  const scene = new THREE.Scene();
  const dirLight = new THREE.DirectionalLight(envSunColor, 1.48);
  dirLight.position.set(80, 165, 95);
  const hemiLight = new THREE.HemisphereLight(envHemiSky, envHemiGround, 0.92);
  scene.add(dirLight, hemiLight);

  const root = new THREE.Group();
  root.name = `israel-village-${spec.id}`;
  scene.add(root);

  // 1. 村底 10x10 DEM 贴地羽化融合曲面垫盘（卫星模式下加强覆盖现代路网，附城心铺装与外围农田耕垄肌理）
  const padTex = createVillagePadTexture(spec.biome, spec.seed, spec.kind);
  const padGeo = new THREE.PlaneGeometry(plan.padRadius * 2.1, plan.padRadius * 2.1, 10, 10);
  padGeo.rotateX(-Math.PI / 2);
  const padPosAttr = padGeo.getAttribute('position') as THREE.BufferAttribute;
  padPosAttr.setUsage(THREE.DynamicDrawUsage);
  const padVertXZ: Array<[number, number]> = [];
  for (let i = 0; i < padPosAttr.count; i++) {
    padVertXZ.push([padPosAttr.getX(i), padPosAttr.getZ(i)]);
  }
  const padMat = new THREE.MeshBasicMaterial({
    map: padTex,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const padMesh = new THREE.Mesh(padGeo, padMat);
  padMesh.name = 'village-demodern-pad';
  padMesh.position.set(0, 0.05, 0);
  root.add(padMesh);

  // 2. 古驴道与城心铺装（贴地涂装保留图片风格；建筑本体不再用 3D 几何体）
  const suburbs = buildJudeanSuburbs3D(shadowCtx, plan.roads, [], {
    stoneTone: STONE_TONE_BY_BIOME[spec.biome],
    frustumCulled: true,
    centerHubRadius: spec.ringOnly || spec.kind === 'wilderness_outpost' ? 0 : spec.radiusUnits * 0.42,
    roadAlpha: 0.40,
  });
  root.add(suburbs.group);

  // 3. 建筑 / 帐棚 / 树木全部改为图片立牌（2.5D 图版风格，与圣地锚点实景同一机制；JOSHUA 2026-12-15）
  const spriteHolders: Array<{ holder: THREE.Group; x: number; z: number }> = [];
  const addImageSprite = (
    url: string,
    x: number,
    z: number,
    width: number,
    height: number,
    shadowScale: number,
  ): void => {
    const holder = new THREE.Group();
    const tex = getVillageSpriteTexture(ctx, url, () => ctx.onTextureReady?.());
    const geo = new THREE.PlaneGeometry(width, height);
    geo.translate(0, height * 0.5, 0);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.16,
      side: THREE.DoubleSide, forceSinglePass: true,
      color: ctx.palette.spriteTint,
    });
    const mesh = new THREE.Mesh(geo, mat);
    holder.add(mesh);
    if (shadowScale > 0) {
      const shGeo = new THREE.PlaneGeometry(width * shadowScale, width * shadowScale * 0.44);
      shGeo.rotateX(-Math.PI * 0.5);
      const shMat = new THREE.MeshBasicMaterial({
        map: shadowCtx.shadowTex,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      });
      const shMesh = new THREE.Mesh(shGeo, shMat);
      shMesh.position.y = 0.08;
      holder.add(shMesh);
    }
    holder.position.set(x, 0, z);
    holder.userData.baseY = 0;
    root.add(holder);
    spriteHolders.push({ holder, x, z });
  };

  for (const st of plan.structures) {
    const url = st.kind === 'village_house' ? HOUSE_SPRITE_BY_BIOME[spec.biome] : STRUCTURE_SPRITE[st.kind];
    if (!url) continue;
    const width = Math.max(st.w, st.d) * 1.14;
    addImageSprite(url, st.x, st.z, width, Math.max(st.h * 1.3, width * 0.8), 0.55);
  }
  for (let i = 0; i < plan.tents.length; i++) {
    const t = plan.tents[i];
    addImageSprite(
      i % 2 === 0 ? '/sprites/nomad_tent_black.webp' : '/sprites/bedouin_tent.webp',
      t.x,
      t.z,
      t.w * 1.3,
      t.h * 1.5,
      0.5,
    );
  }
  for (const f of plan.foliage) {
    const conf = FOLIAGE_SPRITE[f.kind];
    addImageSprite(conf.url, f.pos[0], f.pos[2], f.height * conf.aspect, f.height * 1.12, 0.34);
  }

  // 4. 近景专属层（炊烟 + 少量 8 向慢行百姓与羊群，mid 级别自动隐藏零消耗）
  const nearGroup = new THREE.Group();
  nearGroup.name = 'village-near-life';
  nearGroup.visible = false;
  root.add(nearGroup);

  const smokeSeeds: Array<{
    hearth: VillageHearthSpec;
    originY: number;
    phase: number;
    speed: number;
    size: number;
  }> = [];
  for (let hIdx = 0; hIdx < plan.hearths.length; hIdx++) {
    const h = plan.hearths[hIdx];
    for (let p = 0; p < 3; p++) {
      smokeSeeds.push({
        hearth: h,
        originY: h.roofOffsetY,
        phase: (p / 3 + hIdx * 0.27) % 1,
        speed: 0.14 + (p % 2) * 0.04,
        size: 1.65 + (p % 2) * 0.45,
      });
    }
  }
  let smokeMesh: THREE.InstancedMesh | null = null;
  if (smokeSeeds.length > 0) {
    const sGeo = new THREE.PlaneGeometry(1, 1);
    const sMat = new THREE.MeshBasicMaterial({
      map: getSharedSmoke(),
      color: new THREE.Color(readTokenColor('--arch-smoke')),
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      side: THREE.DoubleSide, forceSinglePass: true,
    });
    smokeMesh = new THREE.InstancedMesh(sGeo, sMat, smokeSeeds.length);
    smokeMesh.frustumCulled = false;
    nearGroup.add(smokeMesh);
  }

  // 8 向高密度活人潮（zoom >= 13.6 时才懒建挂载，避免远景首屏实例化与拉图）
  let livingLife: ReturnType<typeof buildVillageLivingLife> | null = null;
  let lastSampleLocalY: ((x: number, z: number) => number) | null = null;
  const ensureLivingLife = () => {
    if (livingLife) return livingLife;
    livingLife = buildVillageLivingLife(spec, plan, shadowCtx, getSharedUnitShadow(ctx));
    root.add(livingLife.group);
    if (lastSampleLocalY) livingLife.resnapTerrain(lastSampleLocalY);
    return livingLife;
  };

  const dummy = new THREE.Object3D();

  const resnapTerrain = (sampleLocalY: (x: number, z: number) => number) => {
    lastSampleLocalY = sampleLocalY;
    padMesh.position.y = 0.05;
    for (let i = 0; i < padVertXZ.length; i++) {
      const [wx, wz] = padVertXZ[i];
      padPosAttr.setY(i, sampleLocalY(wx, wz));
    }
    padPosAttr.needsUpdate = true;
    padGeo.computeBoundingSphere();

    suburbs.resnapTerrain(sampleLocalY);
    for (const sh of spriteHolders) {
      sh.holder.position.y = sampleLocalY(sh.x, sh.z);
      sh.holder.userData.baseY = sh.holder.position.y;
    }

    for (const sb of smokeSeeds) {
      sb.originY = sampleLocalY(sb.hearth.x, sb.hearth.z) + sb.hearth.roofOffsetY;
    }
    livingLife?.resnapTerrain(sampleLocalY);
  };

  let currentDetail: VillageDetailLevel = 'mid';
  const setDetailLevel = (level: VillageDetailLevel) => {
    currentDetail = level;
    nearGroup.visible = level === 'near';
  };

  const setBasemapStyle = (style: SeamlessBasemapStyle) => {
    padMat.opacity = style === 'satellite' ? 0.76 : 0.38;
  };

  const stepAnimation = (
    elapsedSec: number,
    bearingRad: number,
    zoom: number,
    pitchDeg: number,
    effectiveMeterScale: number,
  ): boolean => {
    let activeAnim = false;
    // 图片立牌逐帧朝向相机（与锚点实景 billboards 同一机制）
    for (const sh of spriteHolders) {
      if (sh.holder.rotation.y !== bearingRad) {
        sh.holder.rotation.y = bearingRad;
        activeAnim = true;
      }
    }
    if (currentDetail === 'near' && smokeMesh) {
      // 炊烟定格在各自相位，不逐帧飘动，免得地图不动也每帧重画（D-404）
      for (let i = 0; i < smokeSeeds.length; i++) {
        const sb = smokeSeeds[i];
        const hr = sb.phase % 1;
        const sc = sb.size * (0.45 + hr * 0.8) * Math.max(0.06, 1 - Math.max(0, hr - 0.45) * 1.7);
        dummy.position.set(
          sb.hearth.x + hr * 2.8 + Math.sin(i * 1.7) * 0.6 * hr,
          sb.originY + hr * 10.5,
          sb.hearth.z + hr * 1.5,
        );
        dummy.rotation.set(0, bearingRad, 0);
        dummy.scale.set(sc, sc * 1.15, 1);
        dummy.updateMatrix();
        smokeMesh.setMatrixAt(i, dummy.matrix);
      }
      smokeMesh.instanceMatrix.needsUpdate = true;
    }

    if (zoom >= 13.6) ensureLivingLife();
    if (livingLife?.update(elapsedSec, bearingRad, zoom, pitchDeg, effectiveMeterScale)) {
      activeAnim = true;
    }
    return activeAnim;
  };

  const dispose = () => {
    padTex.dispose();
    scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
      for (const mt of mats) {
        const std = mt as THREE.MeshStandardMaterial;
        if (
          std.map instanceof THREE.DataTexture &&
          std.map !== sharedUnitShadowTex &&
          std.map !== sharedSmokeTex &&
          !std.map.userData?.shared
        ) {
          std.map.dispose();
        }
        if (std.bumpMap instanceof THREE.DataTexture && !std.bumpMap.userData?.shared) {
          std.bumpMap.dispose();
        }
        mt.dispose();
      }
    });
  };

  return {
    spec,
    scene,
    root,
    lastTerrainZoom: -1,
    lastTerrainAttemptMs: 0,
    terrainRetries: 0,
    hasValidTerrain: false,
    lastUsedMs: performance.now(),
    resnapTerrain,
    setDetailLevel,
    setBasemapStyle,
    stepAnimation,
    getCrowdMode: () => (livingLife ? livingLife.getCrowdMode() : 'hidden'),
    dispose,
  };
}
