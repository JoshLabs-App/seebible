/**
 * 全圣地与列邦城邑「活人潮 + 过日子状态 + 城外农耕生产 + 盘旋飞鸟」统一运行时模块
 * - 复用 cities/crowdRuntime.ts（多图集混编 / 衣色轻染 / 结伴走走停停 / 10% 孩童 / 广场围圈对话 / 城门双卫兵 / 脚底阴影）；
 * - 异步复用 cities/jerusalemCityLife.ts（市集讨价 / 城门长老 / 井边妇人 / 孩童追跑 / 推磨 / 拴驴 / 歇脚），保住 chunk 预算；
 * - 城外铺设贴地耕地与低矮石土田埂 + 拉犁双牛（plow_oxen_pair.webp）+ 2–3 群吃草羊群 + 高空盘旋飞鸟。
 */

import * as THREE from 'three';
import type { IsraelSettlementSpec } from '../../../data/israelSettlementCatalog';
import { loadCityTexture } from '../cities/cityTextureCache';
import { buildCirclingBirds, type CirclingBirdsHandle } from '../cities/circlingBirds';
import { buildCrowdSystem, type CrowdSystem } from '../cities/crowdRuntime';
import type { CityLifeHandle } from '../cities/jerusalemCityLife';
import {
  JERUSALEM_CITY_LIFE_TEMPLATES,
  resolveCityLifeScene,
  type CityLifeAnchorKind,
  type CityLifeScene,
} from '../cities/jerusalemCityLifeSpec';
import type { CityCrowdSpec, CityEraPhase, CityWaypoint } from '../cities/livingCityTypes';
import { readSceneTokenColor as readTokenColor } from '../sceneTokens';
import type { AnchorBuildContext } from '../typesAndTargets';
import type { IsraelVillagePlan } from './israelVillageGenerator';
import {
  createCrowdMotionLodState,
  estimatePersonScreenPx,
  stepCrowdMotionLod,
} from '../crowdMotionLod';
import { resolveVillagePopulation } from './villagePopulationCatalog';

export interface VillageLivingLifeHandle {
  group: THREE.Group;
  resnapTerrain: (sampleLocalY: (x: number, z: number) => number) => void;
  update: (
    elapsedSec: number,
    bearingRad: number,
    zoom: number,
    pitchDeg: number,
    effectiveMeterScale: number,
  ) => boolean;
  getCrowdMode: () => string;
}

interface PlotDef {
  cx: number;
  cz: number;
  w: number;
  d: number;
  rotY: number;
  kind: 'wheat' | 'garden' | 'plowed';
}

interface AnimalSpot {
  x: number;
  y: number;
  z: number;
  flip: number;
  scale: number;
}

const S = (n: string) => `/sprites/crowd/${n}_8dir.webp`;

function hash01(seed: number, salt: number): number {
  const v = Math.sin(seed * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function clampLand(spec: IsraelSettlementSpec, x: number, z: number): boolean {
  if (spec.ringOnly && Math.hypot(x, z) < 34) return false;
  if (!spec.landAngleRange) return true;
  const [aMin, aMax] = spec.landAngleRange;
  const a = Math.atan2(z, x);
  const normA = a < aMin - Math.PI ? a + Math.PI * 2 : a > aMax + Math.PI ? a - Math.PI * 2 : a;
  return normA >= aMin && normA <= aMax;
}

function guardSpriteForBiome(spec: IsraelSettlementSpec): string {
  if (spec.biome === 'egypt_nile') return S('egypt_guard');
  if (spec.biome === 'mesopotamia_mudbrick') return S('meso_citizen');
  if (spec.biome === 'greco_roman') return S('greco_roman_citizen');
  return S('israel_warrior');
}

function buildRingWaypoints(cx: number, cz: number, r: number): CityWaypoint[] {
  const pts: CityWaypoint[] = [];
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r]);
  }
  return pts;
}

function deriveCrowdSpecs(spec: IsraelSettlementSpec, plan: IsraelVillagePlan): CityCrowdSpec[] {
  const cohorts = resolveVillagePopulation(spec.biome, spec.kind, spec.tier, Boolean(spec.isUnnamed));
  const primary = cohorts[0] ?? { url: S('ot_man_1'), weight: 1, scale: 0.98, speedRange: [1.4, 1.8] as const };
  const mix = cohorts.slice(1).map((c) => c.url);
  if (mix.length === 0) mix.push(S('ot_woman_1'), S('ot_elder'));

  const isTier1 = !spec.isUnnamed && spec.tier === 1;
  const isUnnamed = Boolean(spec.isUnnamed);
  const walkTotal = isUnnamed ? (spec.kind === 'nomad_camp' ? 20 : 26) : spec.kind === 'wilderness_outpost' ? 16 : isTier1 ? 84 : 58;
  const personH = 4.65;
  const specs: CityCrowdSpec[] = [];

  const tracks = [...plan.crowdPaths];
  // 补充外环步行巡游与城内广场交叉动线，避免人物只挤在一条路
  const rOuter = spec.ringOnly ? 44 : Math.max(18, spec.radiusUnits * 0.62);
  if (tracks.length < 3 && !spec.landAngleRange && !spec.ringOnly) {
    tracks.push(buildRingWaypoints(0, 0, rOuter * 0.72));
  }

  tracks.forEach((tr, idx) => {
    if (tr.length < 2) return;
    const n = Math.max(4, Math.round(walkTotal / Math.max(1, tracks.length)));
    specs.push({
      id: `${spec.id}_walk_${idx}`,
      name: `${spec.id}-walk-${idx}`,
      url: primary.url,
      mix,
      count: n,
      height: personH,
      speed: 1.55,
      dirCols: 5,
      animRows: 4,
      strideMetersPerFrame: 0.85,
      aspect: 1,
      eraPhases: ['first_temple', 'second_temple'],
      attireEra: 'old_testament_civilian',
      sourceRef: spec.sourceRef,
      allowBounce: false,
      shadowRadius: 0.95,
      laneWidth: 3.4,
      waypoints: tr.map(([x, _y, z]) => [x, 0, z]),
    });
  });

  // 进出城门或营地商道驼队
  const mainTrack = plan.crowdPaths[0];
  if (mainTrack && mainTrack.length >= 2 && spec.kind !== 'wilderness_outpost') {
    specs.push({
      id: `${spec.id}_caravan`,
      name: `${spec.id}-caravan`,
      url: S('camel'),
      count: isUnnamed ? 2 : isTier1 ? 5 : 3,
      height: personH * 1.24,
      speed: 1.25,
      dirCols: 5,
      animRows: 4,
      strideMetersPerFrame: 0.95,
      aspect: 1,
      eraPhases: ['first_temple', 'second_temple'],
      attireEra: 'desert_caravan',
      sourceRef: spec.sourceRef,
      allowBounce: false,
      shadowRadius: 1.35,
      waypoints: mainTrack.map(([x, _y, z]) => [x, 0, z]),
    });
  }

  // 广场/水井/城门驻足聚谈圆圈（每圈 5–6 人面朝圈心） + 城门双卫兵
  const gatherAnchors = plan.structures.filter(
    (s) => s.kind === 'gate_market' || s.kind === 'stone_well' || s.kind === 'roman_agora' || s.kind === 'city_gatehouse' || s.kind === 'egypt_pylon',
  );
  gatherAnchors.slice(0, 3).forEach((st, idx) => {
    const isGate = st.kind === 'city_gatehouse' || st.kind === 'egypt_pylon';
    const gx = st.x + Math.cos(st.rotY) * (isGate ? -3.8 : 2.8);
    const gz = st.z + Math.sin(st.rotY) * (isGate ? -3.8 : 2.8);
    if (!clampLand(spec, gx, gz)) return;
    specs.push({
      id: `${spec.id}_gather_${idx}`,
      name: `${spec.id}-gather-${idx}`,
      url: primary.url,
      mix,
      count: isUnnamed ? 4 : 6,
      height: personH,
      speed: 0,
      dirCols: 5,
      animRows: 4,
      strideMetersPerFrame: 0.8,
      aspect: 1,
      eraPhases: ['first_temple', 'second_temple'],
      attireEra: 'old_testament_civilian',
      sourceRef: spec.sourceRef,
      allowBounce: false,
      shadowRadius: 0.95,
      gather: true,
      waypoints: buildRingWaypoints(gx, gz, 2.6),
    });
    if (isGate && !isUnnamed) {
      specs.push({
        id: `${spec.id}_guard_${idx}`,
        name: `${spec.id}-guard`,
        url: guardSpriteForBiome(spec),
        count: 2,
        height: personH,
        speed: 0,
        dirCols: 5,
        animRows: 4,
        strideMetersPerFrame: 0.8,
        aspect: 1,
        eraPhases: ['first_temple', 'second_temple'],
        attireEra: 'iron_age_israel',
        sourceRef: spec.sourceRef,
        allowBounce: false,
        shadowRadius: 0.95,
        gather: true,
        waypoints: buildRingWaypoints(st.x, st.z, Math.max(2.6, st.d * 0.65)),
      });
    }
  });

  return specs;
}

/** 为全圣地/列邦城邑派生 5–8 处“过日子”多状态场景（优先摆在城内空地与城门广场，不再落到荒坡） */
function deriveVillageLifeScenes(spec: IsraelSettlementSpec, plan: IsraelVillagePlan): CityLifeScene[] {
  if (spec.kind === 'wilderness_outpost') return [];
  const scale = 1.12;
  const placed: Array<{ x: number; z: number; r: number }> = [];
  const isClear = (x: number, z: number, r: number): boolean => {
    if (!clampLand(spec, x, z)) return false;
    for (const s of plan.structures) {
      if (Math.hypot(x - s.x, z - s.z) < Math.max(s.w, s.d) * 0.5 + r) return false;
    }
    for (const t of plan.tents) {
      if (Math.hypot(x - t.x, z - t.z) < Math.max(t.w, t.d) * 0.54 + r) return false;
    }
    for (const p of placed) {
      if (Math.hypot(x - p.x, z - p.z) < p.r + r + 0.8) return false;
    }
    return true;
  };

  const wantIds: ReadonlyArray<{ tmplId: string; anchorKind: CityLifeAnchorKind }> = spec.isUnnamed
    ? [
        { tmplId: 'life_women_mill_nw', anchorKind: 'courtyard' },
        { tmplId: 'life_children_south', anchorKind: 'street_open' },
        { tmplId: 'life_women_chat_se', anchorKind: 'courtyard' },
        { tmplId: 'life_tethered_donkeys', anchorKind: 'gate_inner' },
      ]
    : [
        { tmplId: 'life_market_south', anchorKind: 'market_stall' },
        { tmplId: 'life_gate_elders_east', anchorKind: 'gate_inner' },
        { tmplId: 'life_women_mill_nw', anchorKind: 'courtyard' },
        { tmplId: 'life_children_nw', anchorKind: 'street_open' },
        { tmplId: 'life_women_chat_se', anchorKind: 'courtyard' },
        { tmplId: 'life_porters_talk', anchorKind: 'street_open' },
        { tmplId: 'life_tethered_donkeys', anchorKind: 'gate_inner' },
        { tmplId: 'life_wayside_rest', anchorKind: 'wall_foot' },
      ];

  const scenes: CityLifeScene[] = [];
  const radii = spec.ringOnly ? [36, 40, 44] : spec.isUnnamed ? [4, 7.5, 11] : [6, 10, 14, 18];
  const [aMin, aMax] = spec.landAngleRange ?? [0, Math.PI * 2];

  for (let i = 0; i < wantIds.length; i++) {
    const item = wantIds[i];
    const tmpl = JERUSALEM_CITY_LIFE_TEMPLATES.find((t) => t.id === item.tmplId);
    if (!tmpl) continue;
    const rad = Math.max(tmpl.area.halfX, tmpl.area.halfZ) * scale + 0.4;
    let found: [number, number, number] | null = null;
    for (let attempt = 0; attempt < 32; attempt++) {
      const frac = ((i * 7 + attempt * 3 + (spec.seed % 11)) % 31) / 31;
      const ang = aMin + frac * (aMax - aMin);
      const r = radii[attempt % radii.length];
      const cx = Math.cos(ang) * r;
      const cz = Math.sin(ang) * r;
      if (isClear(cx, cz, rad)) {
        found = [cx, cz, ang + Math.PI];
        break;
      }
    }
    if (!found) continue;
    placed.push({ x: found[0], z: found[1], r: rad });
    scenes.push(resolveCityLifeScene(tmpl, { kind: item.anchorKind, x: found[0], y: 0, z: found[1], rotY: found[2] }, scale));
  }
  return scenes;
}

/** 生成城外贴地耕地网格（1 个合批 Mesh，逐顶点吸附 DEM） */
/** 村里房屋与村民步行路线占到多远（排布单位）：耕地要铺在这圈以外的郊野 */
function settledRadius(plan: IsraelVillagePlan): number {
  let r = 0;
  for (const st of plan.structures) r = Math.max(r, Math.hypot(st.x, st.z) + Math.max(st.w, st.d) * 0.5);
  for (const tr of plan.crowdPaths) for (const [x, , z] of tr) r = Math.max(r, Math.hypot(x, z));
  return r;
}

function buildOuterFarmPlots(spec: IsraelSettlementSpec, plan: IsraelVillagePlan): {
  mesh: THREE.Mesh;
  oxenSpots: AnimalSpot[];
  resnap: (sampleLocalY: (x: number, z: number) => number) => void;
} | null {
  if (spec.kind === 'nomad_camp' || spec.kind === 'wilderness_outpost') return null;
  const plotCount = spec.isUnnamed ? 2 : spec.tier === 1 ? 5 : 4;
  const [aMin, aMax] = spec.landAngleRange ?? [0, Math.PI * 2];
  // 牛犁地在城外田里（申 22:10、王上 19:19），不在房屋和人流中间：田块内缘离开村里最外的房屋与步行路线（D-403）
  const oldR = spec.ringOnly ? 52 : spec.isUnnamed ? 22 : spec.radiusUnits * 0.86;
  const maxR = spec.ringOnly ? 74 : Math.max(oldR, spec.radiusUnits * 1.2);
  const baseR = Math.min(maxR, Math.max(oldR, settledRadius(plan) + 10));
  const plots: PlotDef[] = [];
  const kinds: readonly PlotDef['kind'][] = ['wheat', 'garden', 'plowed'];

  for (let i = 0; i < plotCount; i++) {
    const frac = spec.landAngleRange ? (i + 0.5) / plotCount : (i + (spec.seed % 5) * 0.1) / plotCount;
    const ang = aMin + frac * (aMax - aMin);
    const r = baseR + (i % 2) * 7.5;
    const cx = Math.cos(ang) * r;
    const cz = Math.sin(ang) * r;
    if (!clampLand(spec, cx, cz)) continue;
    plots.push({
      cx,
      cz,
      w: spec.isUnnamed ? 9.5 : 13.5,
      d: spec.isUnnamed ? 7.5 : 10.5,
      rotY: ang + 0.35,
      kind: kinds[(i + spec.seed) % kinds.length],
    });
  }
  if (plots.length === 0) return null;

  const cWheat = new THREE.Color(readTokenColor('--arch-gold')).lerp(new THREE.Color(readTokenColor('--world-rock-sand')), 0.25);
  const cGarden = new THREE.Color(readTokenColor('--flora-olive-canopy'));
  const cPlowed = new THREE.Color(readTokenColor('--world-mudbrick')).lerp(new THREE.Color(readTokenColor('--world-rock-deep')), 0.38);
  const cRidge = new THREE.Color(readTokenColor('--world-rock-basalt'));

  const positions: number[] = [];
  const colors: number[] = [];
  const vertXZ: Array<[number, number, number]> = [];
  const oxenSpots: AnimalSpot[] = [];

  for (let pIdx = 0; pIdx < plots.length; pIdx++) {
    const p = plots[pIdx];
    const cos = Math.cos(p.rotY);
    const sin = Math.sin(p.rotY);
    const baseCol = p.kind === 'wheat' ? cWheat : p.kind === 'garden' ? cGarden : cPlowed;
    const rows = 4;
    const cols = 4;
    const pushQuad = (x0: number, z0: number, x1: number, z1: number, col: THREE.Color, lift: number) => {
      const pts: Array<[number, number]> = [
        [x0, z0],
        [x1, z0],
        [x1, z1],
        [x0, z0],
        [x1, z1],
        [x0, z1],
      ];
      for (const [lx, lz] of pts) {
        const wx = p.cx + lx * cos + lz * sin;
        const wz = p.cz - lx * sin + lz * cos;
        positions.push(wx, lift, wz);
        colors.push(col.r, col.g, col.b);
        vertXZ.push([wx, wz, lift]);
      }
    };
    // 周围低矮田埂
    pushQuad(-p.w * 0.54, -p.d * 0.54, p.w * 0.54, p.d * 0.54, cRidge, 0.04);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lx0 = -p.w * 0.48 + (c / cols) * p.w * 0.96;
        const lx1 = -p.w * 0.48 + ((c + 1) / cols) * p.w * 0.96 - 0.16;
        const lz0 = -p.d * 0.48 + (r / rows) * p.d * 0.96;
        const lz1 = -p.d * 0.48 + ((r + 1) / rows) * p.d * 0.96 - 0.16;
        const stripe = baseCol.clone().multiplyScalar(r % 2 === 0 ? 1.06 : 0.88);
        pushQuad(lx0, lz0, lx1, lz1, stripe, 0.09);
      }
    }
    if (p.kind === 'plowed') {
      oxenSpots.push({ x: p.cx, y: 0.12, z: p.cz, flip: pIdx % 2 === 0 ? 1 : -1, scale: 1.05 });
    }
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(new Float32Array(positions), 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'village-outer-farm-plots';
  mesh.frustumCulled = true;

  const resnap = (sampleLocalY: (x: number, z: number) => number) => {
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < vertXZ.length; i++) {
      const [wx, wz, lift] = vertXZ[i];
      arr[i * 3 + 1] = sampleLocalY(wx, wz) + lift;
    }
    posAttr.needsUpdate = true;
    geo.computeBoundingSphere();
  };
  return { mesh, oxenSpots, resnap };
}

export function buildVillageLivingLife(
  spec: IsraelSettlementSpec,
  plan: IsraelVillagePlan,
  ctx: AnchorBuildContext,
  shadowTex: THREE.DataTexture,
): VillageLivingLifeHandle {
  const group = new THREE.Group();
  group.name = `village-living-life-${spec.id}`;

  // 1. 高密度多状态步行人潮 + 城门双卫兵 + 广场围圈谈话 + 商队驼队
  const crowdSpecs = deriveCrowdSpecs(spec, plan);
  const crowdSystem: CrowdSystem = buildCrowdSystem(ctx, group, crowdSpecs, shadowTex);

  // 2. 异步挂载“过日子”多状态生活场景（市集讨价/长老议事/推磨/井边/孩童追跑/拴驴/歇脚）
  let lifeHandle: CityLifeHandle | null = null;
  let lastGroundSnap = (x: number, z: number) => 0 * (x + z);
  const lifePhase: CityEraPhase =
    spec.biome === 'greco_roman' || spec.landmarkIds.some((id) => id.startsWith('gp_') || id.startsWith('ap_'))
      ? 'second_temple'
      : 'first_temple';
  const scenes = deriveVillageLifeScenes(spec, plan);
  if (scenes.length > 0) {
    void import('../cities/jerusalemCityLife').then((mod) => {
      lifeHandle = mod.buildJerusalemCityLife(ctx, scenes);
      lifeHandle.group.name = `village-city-life-${spec.id}`;
      group.add(lifeHandle.group);
      ctx.onTextureReady();
    });
  }

  // 3. 城外贴地耕地与田埂 + 拉犁耕牛 + 多群羊群
  const farms = buildOuterFarmPlots(spec, plan);
  if (farms) group.add(farms.mesh);

  const oxenCoords = farms?.oxenSpots ?? [];
  let oxenMesh: THREE.InstancedMesh | null = null;
  if (oxenCoords.length > 0) {
    const oxGeo = new THREE.PlaneGeometry(3.8, 3.8);
    oxGeo.translate(0, 1.9, 0);
    const oxMat = new THREE.MeshBasicMaterial({
      transparent: true,
      alphaTest: 0.22,
      side: THREE.DoubleSide, forceSinglePass: true,
      color: ctx.palette.spriteTint,
    });
    oxMat.map = loadCityTexture(ctx, '/sprites/fauna/plow_oxen_pair.webp', {}, (t) => {
      oxMat.map = t;
      oxMat.needsUpdate = true;
    });
    oxenMesh = new THREE.InstancedMesh(oxGeo, oxMat, oxenCoords.length);
    oxenMesh.name = 'village-plow-oxen';
    oxenMesh.frustumCulled = false;
    group.add(oxenMesh);
  }

  // 2–3 群吃草羊群（比原来放大人数与分群真实感）
  const sheepCount = spec.isUnnamed ? 10 : spec.kind === 'nomad_camp' ? 28 : 22;
  const sheepCoords: AnimalSpot[] = [];
  const shGeo = new THREE.PlaneGeometry(2.35, 2.35);
  shGeo.translate(0, 1.17, 0);
  const shMat = new THREE.MeshBasicMaterial({
    transparent: true,
    alphaTest: 0.22,
    side: THREE.DoubleSide, forceSinglePass: true,
    color: ctx.palette.spriteTint,
  });
  shMat.map = loadCityTexture(ctx, '/sprites/sheep.webp', {}, (t) => {
    shMat.map = t;
    shMat.needsUpdate = true;
  });
  const sheepMesh = new THREE.InstancedMesh(shGeo, shMat, sheepCount);
  sheepMesh.name = 'village-grazing-sheep';
  sheepMesh.frustumCulled = false;
  group.add(sheepMesh);

  const [aMin, aMax] = spec.landAngleRange ?? [0, Math.PI * 2];
  const rPasture = spec.ringOnly ? 42 : spec.isUnnamed ? 17 : Math.max(24, spec.radiusUnits * 0.68);
  const flockCount = spec.isUnnamed ? 2 : 3;
  for (let i = 0; i < sheepCount; i++) {
    const flockIdx = i % flockCount;
    const flockAng = aMin + ((flockIdx + 0.45) / flockCount) * (aMax - aMin) + (spec.seed % 7) * 0.08;
    const fx = Math.cos(flockAng) * (rPasture + flockIdx * 3.5);
    const fz = Math.sin(flockAng) * (rPasture + flockIdx * 3.5);
    const spread = 5.4;
    sheepCoords.push({
      x: fx + (hash01(spec.seed + i, 1) - 0.5) * spread,
      y: 0.06,
      z: fz + (hash01(spec.seed + i, 2) - 0.5) * spread,
      flip: i % 2 === 0 ? 1 : -1,
      scale: 0.86 + hash01(spec.seed + i, 3) * 0.28,
    });
  }

  // 4. 上空缓慢盘旋飞鸟 / 海鸥（轻盈小巧贴近城郭屋顶上方）
  const birds: CirclingBirdsHandle = buildCirclingBirds({
    count: spec.isUnnamed ? 5 : spec.tier === 1 ? 9 : 7,
    radiusMin: spec.isUnnamed ? 6 : 8,
    radiusMax: spec.isUnnamed ? 14 : 20,
    altitudeMin: 8,
    altitudeMax: 13,
    birdScale: 0.38,
    seed: spec.seed + 31,
    isCoastal: spec.kind === 'coastal_port' || Boolean(spec.landAngleRange),
  });
  group.add(birds.mesh);

  let terrainVersion = 1;
  let birdBaseY = 0;
  let lastAnimalBearing = Number.NaN;
  const crowdLodState = createCrowdMotionLodState();
  const dummy = new THREE.Object3D();

  const resnapTerrain = (sampleLocalY: (x: number, z: number) => number) => {
    lastGroundSnap = sampleLocalY;
    terrainVersion++;
    birdBaseY = sampleLocalY(0, 0);
    lastAnimalBearing = Number.NaN;
    crowdSystem.resnap(sampleLocalY, () => false);
    farms?.resnap(sampleLocalY);
    for (const o of oxenCoords) o.y = sampleLocalY(o.x, o.z) + 0.08;
    for (const sc of sheepCoords) sc.y = sampleLocalY(sc.x, sc.z) + 0.06;
  };

  const update = (
    elapsedSec: number,
    bearingRad: number,
    zoom: number,
    pitchDeg: number,
    effectiveMeterScale: number,
  ): boolean => {
    const personPx = estimatePersonScreenPx(zoom, spec.lat, pitchDeg, effectiveMeterScale, 3.2);
    const lod = stepCrowdMotionLod(crowdLodState, personPx, elapsedSec);

    crowdSystem.update(lod.animClockSec, bearingRad, zoom, undefined, lastGroundSnap, lod);
    if (lifeHandle) {
      lifeHandle.group.visible = lod.visible;
      if (lod.visible) {
        lifeHandle.update(lod.animClockSec, bearingRad, lifePhase, { at: lastGroundSnap, version: terrainVersion });
      }
    }

    const showFauna = zoom >= 12.2 || lod.visible;
    if (oxenMesh) oxenMesh.visible = showFauna;
    sheepMesh.visible = showFauna;

    if (showFauna && (lod.walking || Math.abs(bearingRad - lastAnimalBearing) >= 0.004)) {
      lastAnimalBearing = bearingRad;
      if (oxenMesh) {
        for (let i = 0; i < oxenCoords.length; i++) {
          const o = oxenCoords[i];
          const sway = lod.walking ? Math.sin(lod.animClockSec * 0.8 + i) * 0.65 : 0;
          dummy.position.set(o.x + sway, o.y, o.z);
          dummy.rotation.set(0, bearingRad, 0);
          dummy.scale.set(o.flip * o.scale, o.scale, 1);
          dummy.updateMatrix();
          oxenMesh.setMatrixAt(i, dummy.matrix);
        }
        oxenMesh.instanceMatrix.needsUpdate = true;
      }
      for (let i = 0; i < sheepCoords.length; i++) {
        const sc = sheepCoords[i];
        dummy.position.set(sc.x, sc.y, sc.z);
        dummy.rotation.set(0, bearingRad, 0);
        dummy.scale.set(sc.flip * sc.scale, sc.scale, 1);
        dummy.updateMatrix();
        sheepMesh.setMatrixAt(i, dummy.matrix);
      }
      sheepMesh.instanceMatrix.needsUpdate = true;
    }

    birds.mesh.visible = lod.walking;
    if (lod.walking) birds.update(lod.animClockSec, birdBaseY);
    return lod.walking || (lod.visible && lod.opacity < 0.995);
  };

  return { group, resnapTerrain, update, getCrowdMode: () => crowdLodState.mode };
}
