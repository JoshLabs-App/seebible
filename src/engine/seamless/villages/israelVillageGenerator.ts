/**
 * 古以色列三大考古原型程序化村镇生成器（忠实于铁器时代与新约时期考古发掘平面）
 *
 * 1. 设防城镇（walled_town / coastal_port / oasis_town — 参照 Tel Be'er Sheva 别是巴古丘 & Tel Lachish 拉吉）：
 *    - 闭合卵形空心双层城墙（Casemate Wall）+ 唯一主城门楼（city_gatehouse）+ 门前单一细弯驴道；
 *    - 贴墙四室屋内环带（书 2:15）+ 城心密实马赛克石屋群 + 城外打麦禾场/梯田/果园；
 * 2. 普通山村与湖村（hill_village / lakeside_village — 参照拿撒勒 / 迦百农 / Izbet Sartah 宗族 *Insula* 复合庭院）：
 *    - 2–3 个紧实抱团的宗族大院（6–8 户墙贴墙围出公共中庭与古井），1 条蜿蜒细驴道贯穿；
 * 3. 游牧营地与旷野哨所（nomad_camp / wilderness_outpost）：
 *    - 半月弧黑山羊绒帐棚 + 石圈古井或瞭望台，1 条极淡牧道。
 */

import type { IsraelBiomeId, IsraelSettlementSpec } from '../../../data/israelSettlementCatalog';
import { WORLD_HIGHLAND_MESO_IDS } from '../../../data/worldSettlementRegions';
import type { SuburbanRoadSpec, SuburbanStructureKind, SuburbanStructureSpec } from '../cities/suburbanTypes';
import type { DistantFoliageSpot } from '../cities/judeanFoliage3d';
import type { JudeanFoliageKind } from '../cities/livingCityTypes';
import { buildWorldCivilizationPlan, type VillageHearthSpec } from './worldCivilizationPlans';

export type { VillageHearthSpec };

export interface VillageTentSpec {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
}

export interface IsraelVillagePlan {
  roads: SuburbanRoadSpec[];
  structures: SuburbanStructureSpec[];
  tents: VillageTentSpec[];
  foliage: DistantFoliageSpot[];
  hearths: VillageHearthSpec[];
  crowdPaths: Array<Array<[number, number, number]>>;
  padRadius: number;
}

function makePrng(seed: number): () => number {
  let s = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickFoliageKind(biome: IsraelBiomeId, r: number, landmarkId?: string): JudeanFoliageKind {
  if (biome === 'egypt_nile') {
    if (r < 0.56) return 'palm';
    if (r < 0.80) return 'fig';
    return 'scrub';
  }
  if (biome === 'mesopotamia_mudbrick') {
    if (landmarkId && WORLD_HIGHLAND_MESO_IDS.has(landmarkId)) {
      if (r < 0.44) return 'cypress';
      if (r < 0.78) return 'olive';
      return 'scrub';
    }
    if (r < 0.52) return 'palm';
    if (r < 0.78) return 'fig';
    return 'scrub';
  }
  if (biome === 'jordan_oasis') {
    if (r < 0.46) return 'palm';
    if (r < 0.72) return 'fig';
    return 'scrub';
  }
  if (biome === 'coastal_negev') {
    if (r < 0.56) return 'scrub';
    if (r < 0.80) return 'olive';
    return 'fig';
  }
  if (biome === 'galilee_basalt') {
    if (r < 0.42) return 'olive';
    if (r < 0.74) return 'fig';
    if (r < 0.88) return 'cypress';
    return 'scrub';
  }
  if (biome === 'greco_roman') {
    // 地中海希腊罗马带（禁用沙漠椰枣 palm，严选柏木/橄榄/无花果/灌丛）
    if (r < 0.36) return 'cypress';
    if (r < 0.72) return 'olive';
    if (r < 0.88) return 'fig';
    return 'scrub';
  }
  // judean_highland（严格禁用 palm）
  if (r < 0.48) return 'olive';
  if (r < 0.72) return 'cypress';
  if (r < 0.86) return 'fig';
  return 'scrub';
}

function pickInlandAngle(spec: IsraelSettlementSpec, rand: () => number): number {
  if (spec.landAngleRange) {
    const [minA, maxA] = spec.landAngleRange;
    return minA + rand() * (maxA - minA);
  }
  return rand() * Math.PI * 2;
}

function clampToLandAngle(spec: IsraelSettlementSpec, x: number, z: number): boolean {
  if (!spec.landAngleRange) return true;
  const [minA, maxA] = spec.landAngleRange;
  const a = Math.atan2(z, x);
  const normA = a < minA - Math.PI ? a + Math.PI * 2 : a > maxA + Math.PI ? a - Math.PI * 2 : a;
  return normA >= minA && normA <= maxA;
}

export function generateIsraelVillagePlan(spec: IsraelSettlementSpec): IsraelVillagePlan {
  const rand = makePrng(spec.seed + 17);
  const roads: SuburbanRoadSpec[] = [];
  const structures: SuburbanStructureSpec[] = [];
  const tents: VillageTentSpec[] = [];
  const hearths: VillageHearthSpec[] = [];
  const crowdPaths: Array<Array<[number, number, number]>> = [];
  const placed: Array<{ x: number; z: number; rad: number }> = [];

  const canPlace = (x: number, z: number, rad: number): boolean => {
    if (spec.ringOnly && Math.hypot(x, z) < 31.5) return false;
    if (!clampToLandAngle(spec, x, z)) return false;
    for (const p of placed) {
      if (Math.hypot(x - p.x, z - p.z) < rad + p.rad) return false;
    }
    return true;
  };

  const pushHouse = (
    id: string,
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rotY: number,
    radOverride = 1.6,
    allowHearth = true,
  ) => {
    placed.push({ x, z, rad: radOverride });
    structures.push({
      id: `${spec.id}_${id}`,
      kind: 'village_house',
      x,
      z,
      w,
      h,
      d,
      rotY,
      sourceRef: spec.sourceRef,
    });
    if (allowHearth && hearths.length < 8 && rand() < 0.55) {
      hearths.push({ x: x - w * 0.1, z: z - d * 0.08, roofOffsetY: h * 0.92 });
    }
  };

  const tryPlaceOutskirt = (
    id: string,
    kind: SuburbanStructureKind,
    w: number,
    h: number,
    d: number,
    rMin: number,
    rMax: number,
    cx = 0,
    cz = 0,
  ): boolean => {
    const rad = Math.max(w, d) * 0.6;
    for (let attempt = 0; attempt < 26; attempt++) {
      const ang = pickInlandAngle(spec, rand);
      const r = rMin + rand() * Math.max(2, rMax - rMin);
      const x = cx + Math.cos(ang) * r;
      const z = cz + Math.sin(ang) * r;
      if (!canPlace(x, z, rad)) continue;
      placed.push({ x, z, rad });
      structures.push({
        id: `${spec.id}_${id}`,
        kind,
        x,
        z,
        w,
        h,
        d,
        rotY: ang + (rand() - 0.5) * 0.5,
        sourceRef: spec.sourceRef,
      });
      return true;
    }
    return false;
  };

  /** 考古 *Insula* 宗族复合院落：6–8 户平顶石屋围出公共中庭（拿撒勒 / 迦百农 / Izbet Sartah 原型） */
  const placeInsulaCompound = (prefix: string, cx: number, cz: number, rotBase: number, hasWell: boolean) => {
    const slots: ReadonlyArray<readonly [number, number, number, number, number]> = [
      [0, -5.6, 5.2, 4.3, 0],
      [-4.9, -5.2, 4.9, 4.1, 0.06],
      [4.9, -5.2, 4.9, 4.1, -0.06],
      [-6.2, 0.2, 4.8, 4.1, Math.PI * 0.5],
      [6.2, 0.2, 4.8, 4.1, -Math.PI * 0.5],
      [-4.6, 5.3, 5.0, 4.2, Math.PI],
      [4.6, 5.3, 5.0, 4.2, Math.PI],
    ];
    const cos = Math.cos(rotBase);
    const sin = Math.sin(rotBase);
    for (let i = 0; i < slots.length; i++) {
      const [lx, lz, w, d, lRot] = slots[i];
      const wx = cx + lx * cos + lz * sin;
      const wz = cz - lx * sin + lz * cos;
      if (spec.ringOnly && Math.hypot(wx, wz) < 31.5) continue;
      if (!clampToLandAngle(spec, wx, wz)) continue;
      const h = 4.4 + rand() * 1.4;
      pushHouse(`${prefix}_h${i}`, wx, wz, w, h, d, rotBase + lRot, 2.0, i === 1);
    }
    if (hasWell && canPlace(cx, cz, 1.5)) {
      placed.push({ x: cx, z: cz, rad: 1.5 });
      structures.push({
        id: `${spec.id}_${prefix}_well`,
        kind: 'stone_well',
        x: cx,
        z: cz,
        w: 2.3,
        h: 1.3,
        d: 2.3,
        rotY: 0,
        sourceRef: spec.sourceRef,
      });
    }
    // 阻断内部空庭不被外围农业/树木误入
    placed.push({ x: cx, z: cz, rad: 8.6 });
  };

  // 默认椭圆/聚落中心（贴水城市向内陆略偏确保闭合城墙 100% 坐落陆地）
  const inlandMid = spec.landAngleRange
    ? (spec.landAngleRange[0] + spec.landAngleRange[1]) * 0.5
    : Math.PI * 0.45;
  const isWorldCivilization =
    spec.kind === 'egyptian_city' ||
    spec.kind === 'mesopotamian_city' ||
    spec.kind === 'greco_roman_city';
  const isFortifiedTown =
    !spec.ringOnly &&
    (spec.kind === 'walled_town' || spec.kind === 'coastal_port' || spec.kind === 'oasis_town');

  let townCx = 0;
  let townCz = 0;
  let treeMinR = spec.ringOnly ? 33 : 18;

  if (isWorldCivilization) {
    const worldRes = buildWorldCivilizationPlan(spec, rand, {
      canPlace,
      clampToLandAngle,
      pickInlandAngle,
      tryPlaceOutskirt,
      placed,
      roads,
      structures,
      hearths,
      crowdPaths,
    });
    townCx = worldRes.townCx;
    townCz = worldRes.townCz;
    treeMinR = worldRes.treeMinR;
  } else if (spec.kind === 'wilderness_outpost') {
    tryPlaceOutskirt('tower_0', 'vineyard_tower', 4.2, 7.0, 4.2, spec.ringOnly ? 33 : 2, 16);
    tryPlaceOutskirt('well_0', 'stone_well', 2.6, 1.4, 2.6, spec.ringOnly ? 34 : 6, 18);
    tryPlaceOutskirt('house_0', 'village_house', 5.0, 4.4, 4.2, spec.ringOnly ? 34 : 8, 22);
    tents.push({ x: -10, z: 8, w: 6.2, h: 2.7, d: 4.6, rotY: 0.4 });
    roads.push({
      id: `${spec.id}_trail`,
      width: 1.8,
      hasCurb: false,
      points: [[-26, 18], [-10, 8], [2, 2], [22, -14]],
    });
    treeMinR = spec.ringOnly ? 33 : 10;
  } else if (spec.kind === 'nomad_camp') {
    tryPlaceOutskirt('well_0', 'stone_well', 2.8, 1.5, 2.8, 1, 7);
    tryPlaceOutskirt('farm_0', 'courtyard_farm', 6.2, 4.1, 5.2, 9, 18);
    pushHouse('store_0', 8.5, -6.5, 4.8, 4.0, 4.1, -0.35, 2.5, true);
    const tentCount = spec.isUnnamed ? 4 : 8;
    const [tMin, tMax] = spec.landAngleRange ?? [0.15 * Math.PI, 1.85 * Math.PI];
    for (let t = 0; t < tentCount; t++) {
      const ang = tMin + ((t + 0.5) / tentCount) * (tMax - tMin) + (rand() - 0.5) * 0.16;
      const r = 13 + (t % 2) * 5.5 + rand() * 3;
      const tx = Math.cos(ang) * r;
      const tz = Math.sin(ang) * r;
      if (!canPlace(tx, tz, 3.6)) continue;
      placed.push({ x: tx, z: tz, rad: 3.4 });
      tents.push({
        x: tx,
        z: tz,
        w: 6.6 + (t === 0 ? 2.2 : rand() * 1.6),
        h: 2.8 + (t === 0 ? 0.5 : rand() * 0.5),
        d: 4.8 + rand() * 1.2,
        rotY: ang + Math.PI * 0.5,
      });
    }
    roads.push({
      id: `${spec.id}_drove_trail`,
      width: 1.9,
      hasCurb: false,
      points: [[-36, 14], [-14, 6], [0, 1], [18, -8], [38, -18]],
    });
    crowdPaths.push([[-24, 0.08, 10], [-8, 0.08, 4], [6, 0.08, -2], [22, 0.08, -10], [6, 0.08, -2], [-8, 0.08, 4], [-24, 0.08, 10]]);
    treeMinR = 16;
  } else if (isFortifiedTown && !spec.isUnnamed) {
    // ── 原型 A：Tel Be'er Sheva 别是巴古丘设防城（闭合卵形空心城墙 + 唯一主城门 + 贴墙四室屋 + 城外果园） ──
    const rx = spec.tier === 1 ? 24 : 20;
    const rz = rx * 0.80;
    if (spec.landAngleRange) {
      townCx = Math.cos(inlandMid) * (rx + 3);
      townCz = Math.sin(inlandMid) * (rx + 3);
    }
    const wallSegs = 12;
    const gateIdx = Math.round(((inlandMid / (Math.PI * 2)) * wallSegs + wallSegs) % wallSegs);
    const gateTheta = (gateIdx / wallSegs) * Math.PI * 2;
    const gateNx = Math.cos(gateTheta);
    const gateNz = Math.sin(gateTheta);
    const gateX = townCx + rx * gateNx;
    const gateZ = townCz + rz * gateNz;

    for (let s = 0; s < wallSegs; s++) {
      const th = (s / wallSegs) * Math.PI * 2;
      const wx = townCx + rx * Math.cos(th);
      const wz = townCz + rz * Math.sin(th);
      if (s === gateIdx) {
        structures.push({
          id: `${spec.id}_main_gate`,
          kind: 'city_gatehouse',
          x: wx,
          z: wz,
          w: 8.6,
          h: 7.4,
          d: 5.0,
          rotY: Math.atan2(gateNx, gateNz),
          sourceRef: spec.sourceRef,
        });
      } else {
        const tx = -rx * Math.sin(th);
        const tz = rz * Math.cos(th);
        const segLen = ((2 * Math.PI * Math.hypot(tx, tz)) / wallSegs) * 1.12;
        structures.push({
          id: `${spec.id}_casemate_${s}`,
          kind: 'casemate_wall',
          x: wx,
          z: wz,
          w: segLen,
          h: 4.8,
          d: 2.1,
          rotY: Math.atan2(-tz, tx),
          sourceRef: spec.sourceRef,
        });
      }
      placed.push({ x: wx, z: wz, rad: 3.4 });
    }
    // 四隅外凸角楼（避开城门并保护沿海方向）
    for (let c = 0; c < 4; c++) {
      const ca = gateTheta + Math.PI * 0.28 + c * (Math.PI * 0.5);
      if (Math.abs(Math.atan2(Math.sin(ca - gateTheta), Math.cos(ca - gateTheta))) < 0.38) continue;
      const tx = townCx + (rx + 0.7) * Math.cos(ca);
      const tz = townCz + (rz + 0.7) * Math.sin(ca);
      if (!clampToLandAngle(spec, tx, tz)) continue;
      structures.push({
        id: `${spec.id}_ctw_${c}`,
        kind: 'corner_watchtower',
        x: tx,
        z: tz,
        w: 4.1,
        h: 7.8,
        d: 4.1,
        rotY: ca,
        sourceRef: spec.sourceRef,
      });
    }
    if (spec.kind === 'coastal_port' && spec.landAngleRange) {
      const seaAng = inlandMid + Math.PI;
      structures.push({
        id: `${spec.id}_harbor_pier`,
        kind: 'harbor_pier',
        x: townCx + Math.cos(seaAng) * (rx + 4.5),
        z: townCz + Math.sin(seaAng) * (rz + 4.5),
        w: 10.6,
        h: 5.4,
        d: 5.8,
        rotY: seaAng,
        sourceRef: spec.sourceRef,
      });
    }

    // 贴墙四室屋环带（书 2:15：紧贴城墙内缘，主城门口留出小广场）
    const ringHouseCount = 12;
    for (let i = 0; i < ringHouseCount; i++) {
      const th = (i / ringHouseCount) * Math.PI * 2;
      if (Math.abs(Math.atan2(Math.sin(th - gateTheta), Math.cos(th - gateTheta))) < 0.42) continue;
      const hx = townCx + rx * 0.75 * Math.cos(th);
      const hz = townCz + rz * 0.75 * Math.sin(th);
      const tx = -rx * Math.sin(th);
      const tz = rz * Math.cos(th);
      pushHouse(`${spec.id}_ring_h${i}`, hx, hz, 4.9, 4.5 + (i % 3) * 0.55, 4.2, Math.atan2(-tz, tx), 1.9, i % 4 === 0);
    }

    // 城门内小广场水井 & 集市摊（得 4:1）
    const plazaX = townCx + rx * 0.48 * gateNx;
    const plazaZ = townCz + rz * 0.48 * gateNz;
    structures.push({
      id: `${spec.id}_gate_well`,
      kind: 'stone_well',
      x: plazaX + 2.2,
      z: plazaZ - 1.8,
      w: 2.3,
      h: 1.3,
      d: 2.3,
      rotY: 0,
      sourceRef: spec.sourceRef,
    });
    structures.push({
      id: `${spec.id}_gate_market`,
      kind: 'gate_market',
      x: plazaX - 2.6,
      z: plazaZ + 2.1,
      w: 4.8,
      h: 3.1,
      d: 3.4,
      rotY: Math.atan2(gateNx, gateNz),
      sourceRef: spec.sourceRef,
    });

    // 城心密实屋块（紧挨马赛克屋顶群）
    const coreOffsets: ReadonlyArray<readonly [number, number, number]> = [
      [-4.8, -3.2, 0.1],
      [0.2, -3.4, 0.05],
      [5.0, -3.0, -0.08],
      [-4.6, 2.0, Math.PI],
      [0.4, 2.2, Math.PI],
      [5.2, 2.0, Math.PI - 0.1],
      [-2.2, -8.2, 0.05],
      [2.8, -8.0, -0.05],
    ];
    for (let i = 0; i < coreOffsets.length; i++) {
      const [ox, oz, rOff] = coreOffsets[i];
      const hx = townCx + ox;
      const hz = townCz + oz;
      if (Math.hypot(hx - plazaX, hz - plazaZ) < 5.5) continue;
      pushHouse(`core_${i}`, hx, hz, 4.8, 4.7 + (i % 3) * 0.65, 4.3, rOff, 1.8, i === 2);
    }
    if (spec.kind === 'oasis_town') {
      structures.push({
        id: `${spec.id}_oasis_pool`,
        kind: 'garden_pool',
        x: townCx + rx + 12,
        z: townCz - 4,
        w: 6.8,
        h: 1.2,
        d: 5.2,
        rotY: 0.2,
        sourceRef: spec.sourceRef,
      });
    }
    // 加利利/犹大新约时期城镇广场一侧设第一世纪石头会堂（仅 gospels/acts_paul 时代城镇）
    const isNtTown =
      !spec.isUnnamed &&
      (spec.biome === 'judean_highland' || spec.biome === 'galilee_basalt') &&
      (spec.landmarkIds.some((id) => id.startsWith('gp_') || id.startsWith('ap_')));
    if (isNtTown && canPlace(townCx - gateNx * 6.5, townCz - gateNz * 6.5, 4.4)) {
      structures.push({
        id: `${spec.id}_synagogue`,
        kind: 'synagogue_hall',
        x: townCx - gateNx * 6.5,
        z: townCz - gateNz * 6.5,
        w: 7.4,
        h: 5.6,
        d: 6.0,
        rotY: Math.atan2(gateNx, gateNz),
        sourceRef: spec.sourceRef,
      });
    }
    // 阻断城内全部空间，确保城外农业与树木绝不长进城内
    placed.push({ x: townCx, z: townCz, rad: rx + 3.5 });

    // 城外农业设施（打麦禾场、葡萄园守护楼、干砌梯田、城外小农庄）
    const outMinR = rx + 7;
    const outMaxR = rx + 26;
    tryPlaceOutskirt('thresh_0', 'threshing_floor', 8.8, 0.5, 8.8, outMinR, outMaxR, townCx, townCz);
    tryPlaceOutskirt('tower_0', 'vineyard_tower', 3.9, 6.8, 3.9, outMinR, outMaxR, townCx, townCz);
    tryPlaceOutskirt('farm_out', 'courtyard_farm', 6.8, 4.6, 5.6, outMinR, outMaxR, townCx, townCz);
    if (spec.biome === 'judean_highland' || spec.biome === 'galilee_basalt') {
      tryPlaceOutskirt('terrace_0', 'terrace_wall', 15.0, 1.7, 1.1, outMinR + 2, outMaxR, townCx, townCz);
      tryPlaceOutskirt('terrace_1', 'terrace_wall', 14.0, 1.7, 1.1, outMinR + 4, outMaxR, townCx, townCz);
    }

    // 唯一细弯古驴道从山外连到主城门口 + 城内窄环街
    const approachPts: Array<[number, number]> = [
      [gateX + gateNx * 36 - gateNz * 8, gateZ + gateNz * 36 + gateNx * 8],
      [gateX + gateNx * 22 - gateNz * 3, gateZ + gateNz * 22 + gateNx * 3],
      [gateX + gateNx * 10 + gateNz * 2, gateZ + gateNz * 10 - gateNx * 2],
      [gateX + gateNx * 1.5, gateZ + gateNz * 1.5],
      [plazaX, plazaZ],
    ];
    roads.push({ id: `${spec.id}_donkey_approach`, width: 2.4, hasCurb: false, points: approachPts });

    const innerRingPts: Array<[number, number]> = [];
    for (let s = 0; s <= 10; s++) {
      const a = gateTheta + (s / 10) * Math.PI * 2;
      innerRingPts.push([townCx + rx * 0.54 * Math.cos(a), townCz + rz * 0.54 * Math.sin(a)]);
    }
    roads.push({ id: `${spec.id}_inner_lane`, width: 1.9, hasCurb: false, points: innerRingPts });

    crowdPaths.push(innerRingPts.map(([px, pz]) => [px, 0.08, pz]));
    const fullWalk = [...approachPts, ...[...approachPts].reverse().slice(1)];
    crowdPaths.push(fullWalk.map(([px, pz]) => [px, 0.08, pz]));
    treeMinR = rx + 6.5;
  } else {
    // ── 原型 B：普通农业山村 & 加利利湖村（无名村用 1 团宗族小院，有名村用 2–3 团） ──
    const compoundCenters: Array<{ x: number; z: number; rot: number }> = spec.ringOnly
      ? [
          { x: Math.cos(inlandMid - 0.52) * 42, z: Math.sin(inlandMid - 0.52) * 42, rot: inlandMid },
          { x: Math.cos(inlandMid + 0.52) * 42, z: Math.sin(inlandMid + 0.52) * 42, rot: inlandMid + 0.4 },
        ]
      : spec.isUnnamed
        ? [
            { x: -6.5, z: -2.0, rot: (spec.seed % 11) * 0.25 },
            { x: 8.0, z: 4.0, rot: -(spec.seed % 7) * 0.22 },
          ]
        : spec.landAngleRange
          ? [
              { x: Math.cos(inlandMid) * 14, z: Math.sin(inlandMid) * 14, rot: inlandMid },
              { x: Math.cos(inlandMid - 0.42) * 29, z: Math.sin(inlandMid - 0.42) * 29, rot: inlandMid - 0.3 },
              { x: Math.cos(inlandMid + 0.42) * 29, z: Math.sin(inlandMid + 0.42) * 29, rot: inlandMid + 0.3 },
            ]
          : [
              { x: -9.5, z: -7.0, rot: 0.22 },
              { x: 10.0, z: -5.0, rot: -0.28 },
              { x: 0.5, z: 12.5, rot: 0.45 },
            ];

    if (spec.isUnnamed) {
      // 无名小村仅 4–6 户紧凑农舍 + 1 口水井 + 1 座禾场，轻盈不抢主城风头
      pushHouse('hamlet_h0', -7.5, -4.5, 4.9, 4.3, 4.1, 0.2, 1.9, true);
      pushHouse('hamlet_h1', -2.0, -5.2, 4.7, 4.5, 4.0, -0.1, 1.9, false);
      pushHouse('hamlet_h2', -8.0, 2.2, 4.8, 4.1, 4.0, 1.4, 1.9, false);
      pushHouse('hamlet_h3', 6.5, 2.8, 5.1, 4.4, 4.2, -0.4, 1.9, true);
      pushHouse('hamlet_h4', 10.2, -2.6, 4.6, 4.2, 3.9, 1.2, 1.9, false);
      if (canPlace(0, 0, 1.5)) {
        placed.push({ x: 0, z: 0, rad: 1.5 });
        structures.push({ id: `${spec.id}_well`, kind: 'stone_well', x: 0, z: 0, w: 2.2, h: 1.3, d: 2.2, rotY: 0, sourceRef: spec.sourceRef });
      }
      placed.push({ x: 0, z: 0, rad: 14 });
    } else {
      compoundCenters.forEach((c, idx) => {
        placeInsulaCompound(`insula_${idx}`, c.x, c.z, c.rot, idx === 0);
      });
    }

    // 村外农耕设施（打麦禾场、葡萄园守护小屋、石砌梯田）
    const outRMin = spec.ringOnly ? 36 : 24;
    const outRMax = spec.radiusUnits * 0.94;
    tryPlaceOutskirt('thresh_0', 'threshing_floor', 8.4, 0.5, 8.4, outRMin, outRMax);
    tryPlaceOutskirt('tower_0', 'vineyard_tower', 3.8, 6.5, 3.8, outRMin, outRMax);
    if (spec.biome === 'judean_highland' || spec.biome === 'galilee_basalt') {
      tryPlaceOutskirt('terrace_0', 'terrace_wall', 14.5, 1.7, 1.1, outRMin, outRMax);
      tryPlaceOutskirt('terrace_1', 'terrace_wall', 13.5, 1.7, 1.1, outRMin, outRMax);
    }

    // 1 条贴山坡蜿蜒细驴道（穿过团块间弯巷，彻底告别车轮放射网）
    const lanePts: Array<[number, number]> = spec.ringOnly
      ? compoundCenters.map((c) => [c.x, c.z])
      : [
          [compoundCenters[0].x - 24, compoundCenters[0].z - 14],
          [compoundCenters[0].x - 3, compoundCenters[0].z + 8],
          [0, 1.5],
          [compoundCenters[1].x + 3, compoundCenters[1].z + 8],
          [compoundCenters[1].x + 24, compoundCenters[1].z - 12],
        ];
    roads.push({ id: `${spec.id}_village_lane`, width: 2.1, hasCurb: false, points: lanePts });
    const roundPts = [...lanePts, ...[...lanePts].reverse().slice(1)];
    crowdPaths.push(roundPts.map(([px, pz]) => [px, 0.08, pz]));
    if (compoundCenters.length >= 3) {
      const loopB: Array<[number, number, number]> = [
        [compoundCenters[0].x + 6, 0.08, compoundCenters[0].z + 8],
        [compoundCenters[2].x, 0.08, compoundCenters[2].z - 8],
        [compoundCenters[1].x - 6, 0.08, compoundCenters[1].z + 8],
        [compoundCenters[0].x + 6, 0.08, compoundCenters[0].z + 8],
      ];
      crowdPaths.push(loopB);
    }
    treeMinR = spec.ringOnly ? 34 : 21;
  }

  // 按风貌生态带在城外/村外山坡生成真 3D 植被（绝不长进城墙或宗族大院中庭）
  const foliage: DistantFoliageSpot[] = [];
  const treeTarget = spec.isUnnamed ? 10 : spec.kind === 'wilderness_outpost' ? 10 : spec.tier === 1 ? 24 : 18;
  const treeMaxR = Math.max(treeMinR + 18, spec.radiusUnits * 1.06);
  for (let i = 0; i < treeTarget * 3 && foliage.length < treeTarget; i++) {
    const ang = pickInlandAngle(spec, rand);
    const r = treeMinR + rand() * (treeMaxR - treeMinR);
    const fx = townCx + Math.cos(ang) * r;
    const fz = townCz + Math.sin(ang) * r;
    if (!canPlace(fx, fz, 2.2)) continue;
    placed.push({ x: fx, z: fz, rad: 2.0 });
    const primaryLandmarkId = spec.landmarkIds[0];
    const kind = pickFoliageKind(spec.biome, rand(), primaryLandmarkId);
    const height =
      kind === 'scrub'
        ? 1.5 + rand() * 1.0
        : kind === 'cypress'
          ? 6.0 + rand() * 2.3
          : kind === 'palm'
            ? 6.4 + rand() * 2.2
            : 4.1 + rand() * 2.1;
    foliage.push({
      kind,
      pos: [fx, 0, fz],
      height,
      shadowRadius: kind === 'scrub' ? height * 0.45 : height * 0.28,
    });
  }

  return {
    roads,
    structures,
    tents,
    foliage,
    hearths,
    crowdPaths,
    padRadius: spec.radiusUnits * 1.12,
  };
}
