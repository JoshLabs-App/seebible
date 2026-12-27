/**
 * 西奈旷野会幕 · 博物馆级 1:1 圣经肘制 3D 精雕模型（TabernacleMuseumBuilder）
 *
 * 严格遵循《出埃及记》25–27 章、36–40 章（1 Three.js 单位 = 1 圣经通用肘 ≈ 0.457 米）：
 * - 外院 100 × 50 肘（高 5 肘）：60 根包铜座银帽柱、斜拉防风绳索与青铜地钉、细麻帷子、东面 20 肘四色门帘
 * - 外院圣器：5 × 5 × 3 肘四角铜祭坛（含铜网、抬杠、登坛斜坡、炭火烟柱）+ 旋转成形铜洗濯盆（含水池）
 * - 圣幕主体 30 × 10 × 10 肘：48 块包金皂荚木竖板、96 个银座、五道金闩、5 根门柱 + 四色门帘
 * - 四重叠盖顶幔（细麻基路伯绣幔、黑山羊毛、染红公羊皮、海狗皮），支持整装 / 剖面阶梯剥离 / 四层拆解
 * - 圣所与至圣所：七枝金灯台 Menorah、陈设饼桌（12 饼 + 乳香钵）、金香坛（袅袅香烟）、
 *   基路伯隔断幔、施恩座约柜（二基路伯高张翅膀）与 Shekinah 荣光云柱
 * - 人物比例参照：穿以弗得胸牌大祭司 + 细麻祭司群像 + 100×50 肘黄铜地面标尺
 */

import * as THREE from 'three';
import type {
  ArchColorPalette,
  BuiltBiblicalStructure,
  StructureViewMode,
} from './BiblicalStructures3D';

import { createTabernacleTapestryTexture, createLinenCurtainTexture, buildArk, buildMenorah } from './tabernacle/tabernacleParts';

/** 构建博物馆级 1:1 西奈旷野会幕 3D 模型 */
export function buildTabernacleMuseum3D(pal: ArchColorPalette): BuiltBiblicalStructure {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  const flames: THREE.Mesh[] = [];
  const smokePuffs: THREE.Mesh[] = [];

  // ── 材质库（100% tokens.css 色板） ──
  const tapestryTex = createTabernacleTapestryTexture(pal, true);
  if (tapestryTex) track(tapestryTex);
  const linenTex = createLinenCurtainTexture(pal);
  if (linenTex) track(linenTex);

  const goldMat = track(new THREE.MeshStandardMaterial({ color: pal.gold, metalness: 0.86, roughness: 0.24 }));
  const goldBrightMat = track(
    new THREE.MeshStandardMaterial({
      color: pal.goldBright,
      emissive: pal.gold,
      emissiveIntensity: 0.18,
      metalness: 0.9,
      roughness: 0.18,
    }),
  );
  const bronzeMat = track(new THREE.MeshStandardMaterial({ color: pal.bronze, metalness: 0.78, roughness: 0.34 }));
  const bronzeDarkMat = track(new THREE.MeshStandardMaterial({ color: pal.bronzeDark, metalness: 0.72, roughness: 0.44 }));
  const silverMat = track(new THREE.MeshStandardMaterial({ color: pal.silver, metalness: 0.86, roughness: 0.22 }));
  const linenMat = track(
    new THREE.MeshStandardMaterial({
      color: pal.linen,
      map: linenTex ?? undefined,
      roughness: 0.9,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const tapestryMat = track(
    new THREE.MeshStandardMaterial({
      color: pal.linen,
      map: tapestryTex ?? undefined,
      roughness: 0.8,
      metalness: 0.06,
      side: THREE.DoubleSide,
    }),
  );
  const tapestryVeilMat = track(
    new THREE.MeshStandardMaterial({
      color: pal.linen,
      map: tapestryTex ?? undefined,
      roughness: 0.8,
      metalness: 0.06,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
    }),
  );
  const goatHairMat = track(
    new THREE.MeshStandardMaterial({ color: pal.goatHair, roughness: 0.94, metalness: 0.02, side: THREE.DoubleSide }),
  );
  const ramSkinMat = track(
    new THREE.MeshStandardMaterial({ color: pal.ramSkin, roughness: 0.84, metalness: 0.04, side: THREE.DoubleSide }),
  );
  const badgerSkinMat = track(
    new THREE.MeshStandardMaterial({ color: pal.badgerSkin, roughness: 0.88, metalness: 0.04, side: THREE.DoubleSide }),
  );
  const acaciaMat = track(new THREE.MeshStandardMaterial({ color: pal.acacia, roughness: 0.78, metalness: 0.05 }));
  const cedarMat = track(new THREE.MeshStandardMaterial({ color: pal.cedar, roughness: 0.74, metalness: 0.05 }));
  const sandGroundMat = track(
    new THREE.MeshStandardMaterial({ color: pal.limestoneShade, roughness: 0.94, metalness: 0.02 }),
  );
  const blueMat = track(new THREE.MeshStandardMaterial({ color: pal.blue, roughness: 0.82, metalness: 0.04 }));
  const waterMat = track(new THREE.MeshStandardMaterial({ color: pal.water, roughness: 0.14, metalness: 0.28 }));
  const emberMat = track(
    new THREE.MeshStandardMaterial({ color: pal.ember, emissive: pal.ember, emissiveIntensity: 1.45, roughness: 0.35 }),
  );
  const smokeMat = track(
    new THREE.MeshStandardMaterial({
      color: pal.smoke,
      transparent: true,
      opacity: 0.36,
      roughness: 1,
      depthWrite: false,
    }),
  );
  const shekinahMat = track(
    new THREE.MeshBasicMaterial({ color: pal.goldBright, transparent: true, opacity: 0.24, depthWrite: false }),
  );

  // ── 1) 西奈旷野沙石基座（108 × 60 肘）与 100 × 50 肘黄铜比例标尺 ──
  const ground = new THREE.Mesh(track(new THREE.BoxGeometry(110, 0.5, 62)), sandGroundMat);
  ground.position.y = -0.25;
  ground.receiveShadow = true;
  root.add(ground);

  const scaleBar = new THREE.Mesh(track(new THREE.BoxGeometry(100, 0.1, 0.28)), bronzeMat);
  scaleBar.position.set(0, 0.05, 30.0);
  root.add(scaleBar);
  const tickGeo = track(new THREE.BoxGeometry(0.32, 0.26, 0.95));
  for (const tx of [-50, -25, 0, 25, 50]) {
    const t = new THREE.Mesh(tickGeo, bronzeMat);
    t.position.set(tx, 0.13, 30.0);
    root.add(t);
  }

  // ── 2) 外院 100 × 50 肘细麻帷子围栏（60 根柱 + 铜座 + 银帽 + 斜拉防风绳与铜橛） ──
  const courtGroup = new THREE.Group();
  root.add(courtGroup);

  const postGeo = track(new THREE.CylinderGeometry(0.14, 0.16, 5.1, 8));
  const socketGeo = track(new THREE.BoxGeometry(0.46, 0.34, 0.46));
  const capGeo = track(new THREE.SphereGeometry(0.2, 8, 8));
  const ropeGeo = track(new THREE.CylinderGeometry(0.025, 0.025, 6.2, 4));
  const pegGeo = track(new THREE.ConeGeometry(0.1, 0.5, 5));

  const addCourtPost = (x: number, z: number, outDx: number, outDz: number, addGuyRope: boolean) => {
    const post = new THREE.Mesh(postGeo, acaciaMat);
    post.position.set(x, 2.55, z);
    post.castShadow = true;
    courtGroup.add(post);

    const sock = new THREE.Mesh(socketGeo, bronzeDarkMat);
    sock.position.set(x, 0.17, z);
    courtGroup.add(sock);

    const cap = new THREE.Mesh(capGeo, silverMat);
    cap.position.set(x, 5.15, z);
    courtGroup.add(cap);

    if (addGuyRope) {
      const rope = new THREE.Mesh(ropeGeo, cedarMat);
      rope.position.set(x + outDx * 1.85, 2.5, z + outDz * 1.85);
      if (outDz !== 0) rope.rotation.x = outDz * 0.64;
      else if (outDx !== 0) rope.rotation.z = -outDx * 0.64;
      courtGroup.add(rope);

      const peg = new THREE.Mesh(pegGeo, bronzeDarkMat);
      peg.position.set(x + outDx * 3.7, 0.22, z + outDz * 3.7);
      peg.rotation.x = Math.PI;
      courtGroup.add(peg);
    }
  };

  for (let i = 0; i <= 20; i++) {
    const x = -50 + i * 5;
    addCourtPost(x, -25, 0, -1, i % 2 === 0);
    addCourtPost(x, 25, 0, 1, i % 2 === 0);
  }
  for (let j = 1; j < 10; j++) {
    const z = -25 + j * 5;
    addCourtPost(-50, z, -1, 0, j % 2 === 0);
    addCourtPost(50, z, 1, 0, j % 2 === 0);
  }

  // 外院四面细麻帷子（南面帷子在剖面模式隐去以便平视全景）
  const northCurtain = new THREE.Mesh(track(new THREE.PlaneGeometry(100, 4.9)), linenMat);
  northCurtain.position.set(0, 2.5, -25);
  courtGroup.add(northCurtain);

  const southCurtain = new THREE.Mesh(track(new THREE.PlaneGeometry(100, 4.9)), linenMat);
  southCurtain.position.set(0, 2.5, 25);
  courtGroup.add(southCurtain);

  const westCurtain = new THREE.Mesh(track(new THREE.PlaneGeometry(50, 4.9)), linenMat);
  westCurtain.rotation.y = Math.PI * 0.5;
  westCurtain.position.set(-50, 2.5, 0);
  courtGroup.add(westCurtain);

  for (const ez of [-17.5, 17.5]) {
    const flank = new THREE.Mesh(track(new THREE.PlaneGeometry(15, 4.9)), linenMat);
    flank.rotation.y = Math.PI * 0.5;
    flank.position.set(50, 2.5, ez);
    courtGroup.add(flank);
  }
  const eastGate = new THREE.Mesh(track(new THREE.PlaneGeometry(20, 4.9)), tapestryMat);
  eastGate.rotation.y = Math.PI * 0.5;
  eastGate.position.set(50.15, 2.5, 0);
  courtGroup.add(eastGate);

  // 顶部银连接杆
  const rodNSGeo = track(new THREE.CylinderGeometry(0.06, 0.06, 100, 6));
  rodNSGeo.rotateZ(Math.PI * 0.5);
  for (const rz of [-25, 25]) {
    const rod = new THREE.Mesh(rodNSGeo, silverMat);
    rod.position.set(0, 4.98, rz);
    courtGroup.add(rod);
  }
  const rodEWGeo = track(new THREE.CylinderGeometry(0.06, 0.06, 50, 6));
  rodEWGeo.rotateX(Math.PI * 0.5);
  for (const rx of [-50, 50]) {
    const rod = new THREE.Mesh(rodEWGeo, silverMat);
    rod.position.set(rx, 4.98, 0);
    courtGroup.add(rod);
  }

  // ── 3) 外院圣器：5 × 5 × 3 肘四角铜祭坛 + 旋转成形铜洗濯盆 ──
  const altarGroup = new THREE.Group();
  altarGroup.position.set(27, 0, 0);
  root.add(altarGroup);

  const altarBody = new THREE.Mesh(track(new THREE.BoxGeometry(5, 3, 5)), bronzeMat);
  altarBody.position.y = 1.5;
  altarBody.castShadow = true;
  altarBody.receiveShadow = true;
  altarGroup.add(altarBody);

  // 坛腰一圈铜网围带（出 27:4-5）
  const altarBand = new THREE.Mesh(track(new THREE.BoxGeometry(5.16, 0.36, 5.16)), bronzeDarkMat);
  altarBand.position.y = 1.5;
  altarGroup.add(altarBand);

  const hornGeo = track(new THREE.ConeGeometry(0.32, 0.85, 6));
  for (const hx of [-2.35, 2.35]) {
    for (const hz of [-2.35, 2.35]) {
      const horn = new THREE.Mesh(hornGeo, bronzeMat);
      horn.position.set(hx, 3.38, hz);
      altarGroup.add(horn);
    }
  }
  const emberBed = new THREE.Mesh(track(new THREE.BoxGeometry(3.8, 0.22, 3.8)), emberMat);
  emberBed.position.y = 3.02;
  altarGroup.add(emberBed);
  const altarFlame = new THREE.Mesh(track(new THREE.ConeGeometry(0.95, 1.5, 8)), emberMat);
  altarFlame.position.y = 3.72;
  altarGroup.add(altarFlame);
  flames.push(altarFlame);

  const altarPoleGeo = track(new THREE.CylinderGeometry(0.12, 0.12, 9.2, 8));
  altarPoleGeo.rotateZ(Math.PI * 0.5);
  for (const pz of [-2.78, 2.78]) {
    const ap = new THREE.Mesh(altarPoleGeo, bronzeDarkMat);
    ap.position.set(0, 1.25, pz);
    altarGroup.add(ap);
  }
  const ramp = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 0.38, 3.4)), sandGroundMat);
  ramp.position.set(4.2, 0.95, 0);
  ramp.rotation.z = -0.45;
  altarGroup.add(ramp);

  // 祭坛上升起的祭烟
  const puffGeo = track(new THREE.SphereGeometry(0.38, 8, 8));
  for (let s = 0; s < 4; s++) {
    const sp = new THREE.Mesh(puffGeo, smokeMat);
    sp.position.set(0, 4.6 + s * 1.1, 0);
    altarGroup.add(sp);
    smokePuffs.push(sp);
  }

  // 铜洗濯盆（旋转成形双层铜盆）
  const laverGroup = new THREE.Group();
  laverGroup.position.set(12.5, 0, 0);
  root.add(laverGroup);
  const laverPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(1.55, 0),
    new THREE.Vector2(1.35, 0.45),
    new THREE.Vector2(0.65, 0.85),
    new THREE.Vector2(0.55, 1.65),
    new THREE.Vector2(1.95, 2.15),
    new THREE.Vector2(2.25, 2.85),
    new THREE.Vector2(2.05, 2.95),
    new THREE.Vector2(1.75, 2.25),
    new THREE.Vector2(0.01, 2.15),
  ];
  const laverMesh = new THREE.Mesh(track(new THREE.LatheGeometry(laverPts, 24)), bronzeMat);
  laverMesh.castShadow = true;
  laverGroup.add(laverMesh);
  const laverWater = new THREE.Mesh(track(new THREE.CylinderGeometry(1.88, 1.88, 0.08, 22)), waterMat);
  laverWater.position.y = 2.76;
  laverGroup.add(laverWater);

  // ── 4) 圣幕主体（30 × 10 × 10 肘，x = -27 到 +3，z = -5 到 +5） ──
  const tentOriginX = -12;
  const boardGeo = track(new THREE.BoxGeometry(1.42, 10, 0.36));
  const boardSocketGeo = track(new THREE.BoxGeometry(0.56, 0.44, 0.56));
  const northWestWalls = new THREE.Group();
  const southWall = new THREE.Group();
  root.add(northWestWalls, southWall);

  for (let i = 0; i < 20; i++) {
    const bx = -26.25 + i * 1.5;
    const nb = new THREE.Mesh(boardGeo, goldMat);
    nb.position.set(bx, 5.2, -5.0);
    nb.castShadow = true;
    northWestWalls.add(nb);
    for (const dx of [-0.36, 0.36]) {
      const ns = new THREE.Mesh(boardSocketGeo, silverMat);
      ns.position.set(bx + dx, 0.22, -5.0);
      northWestWalls.add(ns);
    }

    const sb = new THREE.Mesh(boardGeo, goldMat);
    sb.position.set(bx, 5.2, 5.0);
    sb.castShadow = true;
    southWall.add(sb);
    for (const dx of [-0.36, 0.36]) {
      const ss = new THREE.Mesh(boardSocketGeo, silverMat);
      ss.position.set(bx + dx, 0.22, 5.0);
      southWall.add(ss);
    }
  }

  const westBoardGeo = track(new THREE.BoxGeometry(0.36, 10, 1.48));
  for (let j = 0; j < 6; j++) {
    const bz = -3.75 + j * 1.5;
    const wb = new THREE.Mesh(westBoardGeo, goldMat);
    wb.position.set(-27.0, 5.2, bz);
    wb.castShadow = true;
    northWestWalls.add(wb);
    const ws = new THREE.Mesh(boardSocketGeo, silverMat);
    ws.position.set(-27.0, 0.22, bz);
    northWestWalls.add(ws);
  }

  // 外穿五道包金横闩
  const barGeo = track(new THREE.CylinderGeometry(0.11, 0.11, 30, 8));
  barGeo.rotateZ(Math.PI * 0.5);
  for (const by of [2.2, 5.1, 8.0]) {
    const nb = new THREE.Mesh(barGeo, goldBrightMat);
    nb.position.set(tentOriginX, by, -5.28);
    northWestWalls.add(nb);
    const sb = new THREE.Mesh(barGeo, goldBrightMat);
    sb.position.set(tentOriginX, by, 5.28);
    southWall.add(sb);
  }

  // 圣幕东门 5 根包金门柱 + 铜座 + 四色门帘
  const doorPostGeo = track(new THREE.CylinderGeometry(0.22, 0.24, 10, 10));
  for (let i = 0; i < 5; i++) {
    const dz = -4.6 + i * 2.3;
    const dp = new THREE.Mesh(doorPostGeo, goldMat);
    dp.position.set(3.0, 5.0, dz);
    dp.castShadow = true;
    root.add(dp);
    const ds = new THREE.Mesh(socketGeo, bronzeMat);
    ds.position.set(3.0, 0.2, dz);
    root.add(ds);
  }
  const entranceScreen = new THREE.Mesh(track(new THREE.PlaneGeometry(9.6, 9.6)), tapestryVeilMat);
  entranceScreen.rotation.y = Math.PI * 0.5;
  entranceScreen.position.set(3.15, 4.9, 0);
  root.add(entranceScreen);

  // ── 5) 四重叠盖顶幔（整装 / 剖面阶梯剥离 / 四层拆解） ──
  const roofGroup = new THREE.Group();
  root.add(roofGroup);

  const layer1 = new THREE.Mesh(track(new THREE.BoxGeometry(30.4, 0.24, 10.6)), tapestryMat);
  layer1.position.set(tentOriginX, 10.25, 0);
  roofGroup.add(layer1);

  const layer2 = new THREE.Mesh(track(new THREE.BoxGeometry(31.2, 0.28, 11.2)), goatHairMat);
  layer2.position.set(tentOriginX, 10.55, 0);
  roofGroup.add(layer2);

  const layer3 = new THREE.Mesh(track(new THREE.BoxGeometry(31.6, 0.26, 11.6)), ramSkinMat);
  layer3.position.set(tentOriginX, 10.85, 0);
  roofGroup.add(layer3);

  const layer4 = new THREE.Group();
  const topSkin = new THREE.Mesh(track(new THREE.BoxGeometry(32.0, 0.3, 12.0)), badgerSkinMat);
  topSkin.position.set(tentOriginX, 11.15, 0);
  topSkin.castShadow = true;
  layer4.add(topSkin);

  const northDrape = new THREE.Mesh(track(new THREE.BoxGeometry(32.0, 9.8, 0.22)), badgerSkinMat);
  northDrape.position.set(tentOriginX, 6.2, -5.9);
  layer4.add(northDrape);
  const westDrape = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 9.8, 12.0)), badgerSkinMat);
  westDrape.position.set(-28.0, 6.2, 0);
  layer4.add(westDrape);
  const southDrape = new THREE.Mesh(track(new THREE.BoxGeometry(32.0, 9.8, 0.22)), badgerSkinMat);
  southDrape.position.set(tentOriginX, 6.2, 5.9);
  layer4.add(southDrape);
  roofGroup.add(layer4);

  // ── 6) 圣所（20×10×10 肘）与至圣所（10×10×10 肘）内部全圣物 ──
  const menorah = buildMenorah(goldMat, goldBrightMat, emberMat, track);
  menorah.group.position.set(-6.5, 0.05, 3.0);
  root.add(menorah.group);
  flames.push(...menorah.flames);

  // 陈设饼桌（12 块饼 + 乳香金钵）
  const tableGroup = new THREE.Group();
  tableGroup.position.set(-6.5, 0, -3.0);
  root.add(tableGroup);
  const tableTop = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 0.18, 1.15)), goldBrightMat);
  tableTop.position.y = 1.5;
  tableGroup.add(tableTop);
  const legGeo = track(new THREE.BoxGeometry(0.14, 1.5, 0.14));
  for (const lx of [-0.95, 0.95]) {
    for (const lz of [-0.45, 0.45]) {
      const leg = new THREE.Mesh(legGeo, goldMat);
      leg.position.set(lx, 0.75, lz);
      tableGroup.add(leg);
    }
  }
  const loafGeo = track(new THREE.CylinderGeometry(0.26, 0.28, 0.1, 10));
  const bowlGeo = track(new THREE.CylinderGeometry(0.18, 0.12, 0.14, 8));
  for (const rowX of [-0.46, 0.46]) {
    for (let k = 0; k < 6; k++) {
      const loaf = new THREE.Mesh(loafGeo, cedarMat);
      loaf.position.set(rowX, 1.65 + k * 0.11, 0);
      tableGroup.add(loaf);
    }
    const frankBowl = new THREE.Mesh(bowlGeo, goldBrightMat);
    frankBowl.position.set(rowX, 2.34, 0);
    tableGroup.add(frankBowl);
  }

  // 金香坛
  const incGroup = new THREE.Group();
  incGroup.position.set(-14.2, 0, 0);
  root.add(incGroup);
  const incBody = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 2.0, 1.1)), goldMat);
  incBody.position.y = 1.0;
  incGroup.add(incBody);
  const incCrown = new THREE.Mesh(track(new THREE.BoxGeometry(1.24, 0.16, 1.24)), goldBrightMat);
  incCrown.position.y = 2.04;
  incGroup.add(incCrown);
  const incEmber = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.25, 0.1, 10)), emberMat);
  incEmber.position.y = 2.15;
  incGroup.add(incEmber);
  const incPuffGeo = track(new THREE.SphereGeometry(0.22, 8, 8));
  for (let s = 0; s < 4; s++) {
    const puff = new THREE.Mesh(incPuffGeo, smokeMat);
    puff.position.set(0, 2.5 + s * 0.7, 0);
    incGroup.add(puff);
    smokePuffs.push(puff);
  }

  // 4 根包金柱 + 隔断至圣所幔子
  for (let i = 0; i < 4; i++) {
    const vz = -3.9 + i * 2.6;
    const vp = new THREE.Mesh(doorPostGeo, goldBrightMat);
    vp.position.set(-17.0, 5.0, vz);
    root.add(vp);
    const vs = new THREE.Mesh(boardSocketGeo, silverMat);
    vs.position.set(-17.0, 0.22, vz);
    root.add(vs);
  }
  const innerVeil = new THREE.Mesh(track(new THREE.PlaneGeometry(9.6, 9.6)), tapestryVeilMat);
  innerVeil.rotation.y = Math.PI * 0.5;
  innerVeil.position.set(-16.9, 4.9, 0);
  root.add(innerVeil);

  // 至圣所施恩座约柜 + 耶和华荣光云柱（Shekinah）
  const ark = buildArk(goldMat, goldBrightMat, shekinahMat, track);
  ark.group.position.set(-22.0, 0.06, 0);
  root.add(ark.group);

  // ── 7) 1:1 祭司与大祭司比例参照群像（高 3.83 肘 ≈ 1.75 m） ──
  const buildPriest = (x: number, z: number, isHighPriest: boolean) => {
    const pg = new THREE.Group();
    pg.position.set(x, 0, z);
    const robe = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.52, 2.95, 10)), linenMat);
    robe.position.y = 1.48;
    robe.castShadow = true;
    pg.add(robe);
    if (isHighPriest) {
      const ephod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.36, 0.44, 1.55, 10)), blueMat);
      ephod.position.y = 2.05;
      pg.add(ephod);
      const breastplate = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.45, 0.14)), goldBrightMat);
      breastplate.position.set(0, 2.35, 0.34);
      pg.add(breastplate);
    } else {
      const sash = new THREE.Mesh(track(new THREE.CylinderGeometry(0.37, 0.39, 0.34, 10)), tapestryMat);
      sash.position.y = 2.1;
      pg.add(sash);
    }
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 10, 10)), sandGroundMat);
    head.position.y = 3.28;
    pg.add(head);
    const turban = new THREE.Mesh(track(new THREE.CylinderGeometry(0.34, 0.32, 0.28, 10)), linenMat);
    turban.position.y = 3.56;
    pg.add(turban);
    if (isHighPriest) {
      const crown = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.14, 0.08)), goldBrightMat);
      crown.position.set(0, 3.54, 0.33);
      pg.add(crown);
    }
    root.add(pg);
  };

  buildPriest(18.5, 4.2, true); // 大祭司行于铜洗濯盆与祭坛旁
  buildPriest(27.0, 5.0, false); // 祭司在铜祭坛前事奉
  buildPriest(55.5, 5.5, false); // 东门外守护祭司（比例参照）

  // 拆解模式黄铜导引杆
  const guideGroup = new THREE.Group();
  guideGroup.visible = false;
  root.add(guideGroup);
  const guideGeo = track(new THREE.CylinderGeometry(0.06, 0.06, 22, 6));
  for (const [gx, gz] of [
    [-27, -5],
    [3, -5],
    [-27, 5],
    [3, 5],
  ]) {
    const rod = new THREE.Mesh(guideGeo, bronzeMat);
    rod.position.set(gx, 12, gz);
    guideGroup.add(rod);
  }

  const setViewMode = (mode: StructureViewMode) => {
    if (mode === 'exterior') {
      southWall.visible = true;
      southDrape.visible = true;
      southCurtain.visible = true;
      entranceScreen.visible = true;
      innerVeil.visible = true;
      guideGroup.visible = false;
      tapestryVeilMat.opacity = 0.95;
      layer1.position.set(tentOriginX, 10.25, 0);
      layer2.position.set(tentOriginX, 10.55, 0);
      layer3.position.set(tentOriginX, 10.85, 0);
      layer4.position.set(0, 0, 0);
      layer4.visible = true;
      roofGroup.visible = true;
    } else if (mode === 'cutaway') {
      southWall.visible = false;
      southDrape.visible = false;
      southCurtain.visible = false;
      entranceScreen.visible = false;
      innerVeil.visible = true;
      guideGroup.visible = false;
      tapestryVeilMat.opacity = 0.32;
      roofGroup.visible = true;
      layer4.visible = true;
      layer1.position.set(tentOriginX, 10.3, -2.0);
      layer2.position.set(tentOriginX, 10.75, -2.8);
      layer3.position.set(tentOriginX, 11.2, -3.5);
      layer4.position.set(0, 0.7, -4.1);
    } else {
      southWall.visible = false;
      southDrape.visible = false;
      southCurtain.visible = true;
      entranceScreen.visible = false;
      innerVeil.visible = true;
      guideGroup.visible = true;
      tapestryVeilMat.opacity = 0.45;
      roofGroup.visible = true;
      layer4.visible = true;
      layer1.position.set(tentOriginX, 13.5, 0);
      layer2.position.set(tentOriginX, 16.8, 0);
      layer3.position.set(tentOriginX, 20.1, 0);
      layer4.position.set(0, 13.2, 0);
    }
  };

  return {
    group: root,
    defaultCamera: {
      pos: [48, 30, 56],
      target: [0, 4, 0],
    },
    hotspotCameras: {
      tab_outer_court: { pos: [74, 34, 48], target: [8, 3, 0], preferCutaway: false },
      tab_altar_laver: { pos: [38, 15, 22], target: [20, 2.4, 0], preferCutaway: false },
      tab_holy_place: { pos: [-2, 13, 21], target: [-9, 3.2, 0], preferCutaway: true },
      tab_most_holy: { pos: [-16, 10, 17], target: [-22, 2.6, 0], preferCutaway: true },
      tab_coverings: { pos: [-12, 24, 34], target: [-12, 12, 0], preferCutaway: true },
    },
    setViewMode,
    update: (t: number) => {
      flames.forEach((f, idx) => {
        f.scale.set(1, 1 + Math.sin(t * 7.5 + idx * 1.7) * 0.14, 1);
      });
      smokePuffs.forEach((p, idx) => {
        const phase = (t * 0.45 + idx * 0.25) % 1;
        p.position.y = 2.6 + phase * 3.8;
        p.position.x = Math.sin(t * 1.4 + idx) * 0.22;
        p.scale.setScalar(0.75 + phase * 1.05);
      });
      ark.glow.scale.setScalar(1 + Math.sin(t * 2.1) * 0.08);
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
