/**
 * 圣经列邦三大文明程序化城邑布局器：
 * 1. egyptian_city（古埃及尼罗河风貌）：轴线双塔门神庙 + 圣池水苑 + 对称泥砖粮仓与连排住宅区 + 泥砖护墙；
 * 2. mesopotamian_city（美索不达米亚/波斯）：中心三阶塔庙（Ziggurat）+ 泥砖城郭与门楼 + 密实平顶院落群；
 * 3. greco_roman_city（希腊罗马地中海）：希波丹姆正交大道（Cardo / Decumanus）+ 中央阿哥拉柱廊广场 + 红陶瓦四合院街坊；
 *    完美适配 ringOnly（雅典/拔摩外环留白）与 landAngleRange（贴海港口全内陆偏移，零建筑入海）。
 */
import type { IsraelSettlementSpec } from '../../../data/israelSettlementCatalog';
import type { SuburbanRoadSpec, SuburbanStructureKind, SuburbanStructureSpec } from '../cities/suburbanTypes';

export interface VillageHearthSpec {
  x: number;
  z: number;
  roofOffsetY: number;
}

export interface WorldPlanContext {
  canPlace: (x: number, z: number, rad: number) => boolean;
  clampToLandAngle: (spec: IsraelSettlementSpec, x: number, z: number) => boolean;
  pickInlandAngle: (spec: IsraelSettlementSpec, rand: () => number) => number;
  tryPlaceOutskirt: (
    id: string,
    kind: SuburbanStructureKind,
    w: number,
    h: number,
    d: number,
    rMin: number,
    rMax: number,
    cx?: number,
    cz?: number,
  ) => boolean;
  placed: Array<{ x: number; z: number; rad: number }>;
  roads: SuburbanRoadSpec[];
  structures: SuburbanStructureSpec[];
  hearths: VillageHearthSpec[];
  crowdPaths: Array<Array<[number, number, number]>>;
}

function pushWorldStruct(
  spec: IsraelSettlementSpec,
  ctx: WorldPlanContext,
  id: string,
  kind: SuburbanStructureKind,
  x: number,
  z: number,
  w: number,
  h: number,
  d: number,
  rotY: number,
  rad: number,
  allowHearth = false,
  rand?: () => number,
): boolean {
  if (!ctx.canPlace(x, z, rad)) return false;
  ctx.placed.push({ x, z, rad });
  ctx.structures.push({
    id: `${spec.id}_${id}`,
    kind,
    x,
    z,
    w,
    h,
    d,
    rotY,
    sourceRef: spec.sourceRef,
  });
  if (allowHearth && ctx.hearths.length < 8 && rand && rand() < 0.55) {
    ctx.hearths.push({ x: x - w * 0.1, z: z - d * 0.08, roofOffsetY: h * 0.92 });
  }
  return true;
}

function addRectangularWalls(
  spec: IsraelSettlementSpec,
  ctx: WorldPlanContext,
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  wallH: number,
  gateSideAngle: number,
  gateKind: SuburbanStructureKind,
  gateW: number,
  gateH: number,
): { gateX: number; gateZ: number } {
  const segCount = 16;
  for (let i = 0; i < segCount; i++) {
    const th = (i / segCount) * Math.PI * 2;
    const dGate = Math.abs(Math.atan2(Math.sin(th - gateSideAngle), Math.cos(th - gateSideAngle)));
    if (dGate < 0.28) continue;
    const wx = cx + Math.cos(th) * rx;
    const wz = cz + Math.sin(th) * rz;
    if (spec.ringOnly && Math.hypot(wx, wz) < 31.5) continue;
    if (!ctx.clampToLandAngle(spec, wx, wz)) continue;
    const tx = -rx * Math.sin(th);
    const tz = rz * Math.cos(th);
    const rotY = Math.atan2(-tz, tx);
    ctx.structures.push({
      id: `${spec.id}_w${i}`,
      kind: 'casemate_wall',
      x: wx,
      z: wz,
      w: ((Math.PI * 2 * Math.max(rx, rz)) / segCount) * 1.12,
      h: wallH,
      d: 2.8,
      rotY,
      sourceRef: spec.sourceRef,
    });
  }
  const gateX = cx + Math.cos(gateSideAngle) * rx;
  const gateZ = cz + Math.sin(gateSideAngle) * rz;
  if (ctx.clampToLandAngle(spec, gateX, gateZ)) {
    ctx.structures.push({
      id: `${spec.id}_main_gate`,
      kind: gateKind,
      x: gateX,
      z: gateZ,
      w: gateW,
      h: gateH,
      d: 4.8,
      rotY: Math.atan2(Math.cos(gateSideAngle), Math.sin(gateSideAngle)),
      sourceRef: spec.sourceRef,
    });
  }
  // 四隅外凸守望角楼（AoE2 设防城轮廓锚点，避开城门并受 ringOnly/陆地角度保护）
  const cornerOffsets: ReadonlyArray<number> = [
    Math.PI * 0.25,
    Math.PI * 0.75,
    Math.PI * 1.25,
    Math.PI * 1.75,
  ];
  cornerOffsets.forEach((ca, idx) => {
    const dGate = Math.abs(Math.atan2(Math.sin(ca - gateSideAngle), Math.cos(ca - gateSideAngle)));
    if (dGate < 0.36) return;
    const tx = cx + Math.cos(ca) * (rx + 0.8);
    const tz = cz + Math.sin(ca) * (rz + 0.8);
    if (spec.ringOnly && Math.hypot(tx, tz) < 31.5) return;
    if (!ctx.clampToLandAngle(spec, tx, tz)) return;
    ctx.structures.push({
      id: `${spec.id}_ctw${idx}`,
      kind: 'corner_watchtower',
      x: tx,
      z: tz,
      w: 4.4,
      h: wallH + 3.2,
      d: 4.4,
      rotY: ca,
      sourceRef: spec.sourceRef,
    });
  });
  return { gateX, gateZ };
}

/** 生成列邦三大文明城邑，并返回城外树带起始半径 `treeMinR` */
export function buildWorldCivilizationPlan(
  spec: IsraelSettlementSpec,
  rand: () => number,
  ctx: WorldPlanContext,
): { townCx: number; townCz: number; treeMinR: number } {
  const inlandMid = spec.landAngleRange
    ? (spec.landAngleRange[0] + spec.landAngleRange[1]) * 0.5
    : 0;
  const isTier1 = spec.tier === 1;
  const shiftDist = spec.ringOnly ? 44 : spec.landAngleRange ? (isTier1 ? 36 : 28) : 0;
  const townCx = Math.cos(inlandMid) * shiftDist;
  const townCz = Math.sin(inlandMid) * shiftDist;

  if (spec.isUnnamed) {
    const isRoman = spec.kind === 'greco_roman_city';
    const hKind: SuburbanStructureKind = isRoman ? 'roman_villa' : 'village_house';
    const slots: ReadonlyArray<readonly [number, number]> = [[-8, -5], [7, -6], [-7, 6], [8, 5], [0, -10]];
    slots.forEach(([ox, oz], i) => {
      pushWorldStruct(spec, ctx, `un_${i}`, hKind, ox, oz, 5.0, 4.3 + (i % 2) * 0.5, 4.3, (i % 2) * 0.5, 2.0, i < 2, rand);
    });
    pushWorldStruct(spec, ctx, 'un_well', 'stone_well', 0, 1, 2.3, 1.3, 2.3, 0, 1.6);
    ctx.placed.push({ x: 0, z: 0, rad: 14 });
    const lane: Array<[number, number]> = [[-22, 10], [-4, 2], [4, -1], [22, -10]];
    ctx.roads.push({ id: `${spec.id}_un_lane`, width: 2.1, hasCurb: false, points: lane });
    ctx.crowdPaths.push([...lane, ...[...lane].reverse().slice(1)].map(([x, z]) => [x, 0.08, z]));
    return { townCx: 0, townCz: 0, treeMinR: 16 };
  }

  if (spec.kind === 'egyptian_city') {
    const rx = isTier1 ? 30 : 23;
    const rz = isTier1 ? 26 : 20;
    const gateAng = spec.landAngleRange ? inlandMid : Math.PI * 0.5;
    const gx = Math.cos(gateAng);
    const gz = Math.sin(gateAng);
    const { gateX, gateZ } = addRectangularWalls(
      spec,
      ctx,
      townCx,
      townCz,
      rx,
      rz,
      6.4,
      gateAng,
      'egypt_pylon',
      isTier1 ? 13.5 : 10.5,
      9.4,
    );

    // 圣池（莲花水苑）+ 殿前双塔门礼拜广场 + 古埃及圆锥泥砖粮仓
    pushWorldStruct(spec, ctx, 'sacred_pool', 'garden_pool', townCx - gx * 6, townCz - gz * 6, 8.2, 1.3, 6.2, gateAng, 4.5);
    pushWorldStruct(spec, ctx, 'temple_market', 'gate_market', townCx + gx * 8, townCz + gz * 8, 5.4, 3.2, 3.8, gateAng, 2.8);
    pushWorldStruct(spec, ctx, 'granary_main', 'egypt_granary', townCx - gx * 13, townCz - gz * 12, 8.0, 5.2, 6.6, gateAng, 4.2);

    // 对称泥砖平顶院落与粮仓群
    const slots: ReadonlyArray<readonly [number, number]> = [
      [-12, -10],
      [-5, -11],
      [6, -11],
      [12, -10],
      [-13, -3],
      [13, -3],
      [-12, 5],
      [12, 5],
      [-7, 11],
      [7, 11],
      [-16, 1],
      [16, 1],
    ];
    slots.forEach(([ox, oz], i) => {
      const kind: SuburbanStructureKind = i % 3 === 0 ? 'courtyard_farm' : 'village_house';
      pushWorldStruct(
        spec,
        ctx,
        `eg_h${i}`,
        kind,
        townCx + ox,
        townCz + oz,
        kind === 'courtyard_farm' ? 6.8 : 5.2,
        4.4 + (i % 3) * 0.65,
        kind === 'courtyard_farm' ? 5.6 : 4.5,
        (i % 2) * Math.PI * 0.5,
        2.1,
        i % 4 === 0,
        rand,
      );
    });

    ctx.placed.push({ x: townCx, z: townCz, rad: Math.max(rx, rz) + 2 });
    const axisPts: Array<[number, number]> = [
      [gateX + gx * 28, gateZ + gz * 28],
      [gateX, gateZ],
      [townCx, townCz],
      [townCx - gx * 14, townCz - gz * 14],
    ];
    ctx.roads.push({ id: `${spec.id}_nile_axis`, width: 3.1, hasCurb: true, points: axisPts });
    ctx.crowdPaths.push([...axisPts, ...[...axisPts].reverse().slice(1)].map(([x, z]) => [x, 0.08, z]));
    return { townCx, townCz, treeMinR: Math.max(rx, rz) + 5.5 };
  }

  if (spec.kind === 'mesopotamian_city') {
    const rx = isTier1 ? 32 : 24;
    const rz = isTier1 ? 28 : 21;
    const gateAng = spec.landAngleRange ? inlandMid : Math.PI * 0.5;
    const gx = Math.cos(gateAng);
    const gz = Math.sin(gateAng);
    const { gateX, gateZ } = addRectangularWalls(
      spec,
      ctx,
      townCx,
      townCz,
      rx,
      rz,
      7.2,
      gateAng,
      'city_gatehouse',
      isTier1 ? 11.2 : 9.0,
      8.8,
    );

    // 城心泥砖阶梯塔庙（Ziggurat）+ 神庙圣水池
    pushWorldStruct(
      spec,
      ctx,
      'ziggurat',
      'ziggurat_terrace',
      townCx - gx * 4,
      townCz - gz * 4,
      isTier1 ? 14.5 : 11.2,
      isTier1 ? 11.8 : 9.2,
      isTier1 ? 14.5 : 11.2,
      0.12,
      7.4,
    );
    pushWorldStruct(spec, ctx, 'meso_well', 'stone_well', townCx + gx * 11, townCz + gz * 9, 2.5, 1.4, 2.5, 0, 1.8);
    pushWorldStruct(spec, ctx, 'meso_mkt', 'gate_market', townCx + gx * 14, townCz + gz * 12, 5.2, 3.2, 3.6, gateAng, 2.5);

    // 密实粘合的泥砖民居街区（环绕中心塔庙）
    const blocks: ReadonlyArray<readonly [number, number]> = [
      [-15, -12],
      [-9, -13],
      [9, -13],
      [15, -12],
      [-17, -4],
      [17, -4],
      [-17, 4],
      [17, 4],
      [-14, 12],
      [-7, 13],
      [7, 13],
      [14, 12],
      [-11, 0],
      [11, 0],
    ];
    blocks.forEach(([ox, oz], i) => {
      pushWorldStruct(
        spec,
        ctx,
        `ms_h${i}`,
        'village_house',
        townCx + ox,
        townCz + oz,
        5.0,
        4.6 + (i % 3) * 0.7,
        4.4,
        (i % 4) * (Math.PI * 0.5),
        2.0,
        i % 3 === 0,
        rand,
      );
    });

    ctx.placed.push({ x: townCx, z: townCz, rad: Math.max(rx, rz) + 2 });
    ctx.tryPlaceOutskirt('ms_thresh', 'threshing_floor', 8.6, 0.5, 8.6, rx + 7, rx + 22, townCx, townCz);
    ctx.tryPlaceOutskirt('ms_farm', 'courtyard_farm', 6.8, 4.5, 5.6, rx + 7, rx + 22, townCx, townCz);

    const processionalPts: Array<[number, number]> = [
      [gateX + gx * 28, gateZ + gz * 28],
      [gateX, gateZ],
      [townCx + gx * 9, townCz + gz * 9],
      [townCx - gx * 12, townCz - gz * 12],
    ];
    ctx.roads.push({ id: `${spec.id}_processional`, width: 3.0, hasCurb: true, points: processionalPts });
    ctx.crowdPaths.push(
      [...processionalPts, ...[...processionalPts].reverse().slice(1)].map(([x, z]) => [x, 0.08, z]),
    );
    return { townCx, townCz, treeMinR: Math.max(rx, rz) + 6 };
  }

  // ── 原型 C：greco_roman_city（希腊罗马地中海石砌柱廊城 & 红陶瓦街坊） ──
  const axisRot = spec.landAngleRange ? inlandMid : 0.14;
  const rx = spec.ringOnly ? 26 : isTier1 ? 33 : 24;
  const rz = spec.ringOnly ? 22 : isTier1 ? 28 : 21;

  // 若非既有 3D 奇观外环（ringOnly），中央安置阿哥拉石柱廊广场；ringOnly 只铺外环街坊防穿模
  if (!spec.ringOnly) {
    pushWorldStruct(
      spec,
      ctx,
      'agora',
      'roman_agora',
      townCx,
      townCz,
      isTier1 ? 13.8 : 10.6,
      isTier1 ? 7.6 : 6.4,
      isTier1 ? 8.8 : 7.0,
      axisRot,
      6.4,
    );
    pushWorldStruct(spec, ctx, 'forum_mkt', 'gate_market', townCx + 10.5, townCz + 7.5, 5.4, 3.3, 3.6, axisRot, 2.8);
    if (spec.landAngleRange) {
      // 地中海沿海港口城市：向海一侧补充石砌防波堤与港口红瓦库房
      const seaAng = inlandMid + Math.PI;
      const px = townCx + Math.cos(seaAng) * (rx + 5);
      const pz = townCz + Math.sin(seaAng) * (rz + 5);
      pushWorldStruct(spec, ctx, 'harbor_pier', 'harbor_pier', px, pz, 11.5, 5.6, 6.2, seaAng, 5.2);
    }
    if (isTier1) {
      addRectangularWalls(
        spec,
        ctx,
        townCx,
        townCz,
        rx,
        rz,
        6.8,
        spec.landAngleRange ? inlandMid : Math.PI * 0.5,
        'city_gatehouse',
        10.5,
        8.2,
      );
    }
  }

  // 希波丹姆正交街区（4x3 红陶瓦四合院排屋群，严格绕开中心 31.5u 奇观圈与海岸线）
  const villaOffsets: ReadonlyArray<readonly [number, number]> = spec.ringOnly
    ? [
        [-14, -10],
        [-7, -11],
        [7, -11],
        [14, -10],
        [-15, 0],
        [15, 0],
        [-14, 10],
        [14, 10],
      ]
    : [
        [-15, -13],
        [-8, -13],
        [0, -14],
        [8, -13],
        [15, -13],
        [-16, -5],
        [16, -5],
        [-16, 4],
        [16, 4],
        [-15, 13],
        [-8, 13],
        [0, 14],
        [8, 13],
        [15, 13],
      ];
  const cos = Math.cos(axisRot);
  const sin = Math.sin(axisRot);
  villaOffsets.forEach(([lx, lz], i) => {
    const wx = townCx + lx * cos + lz * sin;
    const wz = townCz - lx * sin + lz * cos;
    pushWorldStruct(
      spec,
      ctx,
      `gr_v${i}`,
      'roman_villa',
      wx,
      wz,
      5.8,
      4.5 + (i % 3) * 0.55,
      5.0,
      axisRot + (i % 2) * (Math.PI * 0.5),
      2.3,
      i % 4 === 1,
      rand,
    );
  });

  if (!spec.ringOnly) {
    ctx.placed.push({ x: townCx, z: townCz, rad: Math.max(rx, rz) + 2 });
  }
  // Cardo & Decumanus 帝国大理石铺路十字轴
  const span = isTier1 ? 36 : 26;
  const cardo: Array<[number, number]> = [
    [townCx - span * cos, townCz + span * sin],
    [townCx, townCz],
    [townCx + span * cos, townCz - span * sin],
  ];
  const decumanus: Array<[number, number]> = [
    [townCx - span * sin, townCz - span * cos],
    [townCx, townCz],
    [townCx + span * sin, townCz + span * cos],
  ];
  ctx.roads.push({ id: `${spec.id}_cardo`, width: 2.8, hasCurb: true, points: cardo });
  ctx.roads.push({ id: `${spec.id}_decumanus`, width: 2.5, hasCurb: true, points: decumanus });
  ctx.crowdPaths.push([...cardo, ...[...cardo].reverse().slice(1)].map(([x, z]) => [x, 0.08, z]));
  ctx.crowdPaths.push([...decumanus, ...[...decumanus].reverse().slice(1)].map(([x, z]) => [x, 0.08, z]));

  return { townCx, townCz, treeMinR: Math.max(rx, rz) + 5.5 };
}
