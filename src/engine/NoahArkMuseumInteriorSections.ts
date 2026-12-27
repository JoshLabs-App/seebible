/** 挪亚方舟博物馆模型：内部甲板与人物比例参照分段构建（自 NoahArkMuseumBuilder 原样拆出）。 */
import * as THREE from 'three';
import { buildContouredDeck } from './NoahArkHullGeometry';
import type { NoahArkMuseumContext } from './NoahArkMuseumBuilder';
import type { buildArkDoorAndRamp, buildArkRoofAndTsohar } from './NoahArkMuseumHullSections';

export function buildArkInteriorDecks(c: NoahArkMuseumContext & ReturnType<typeof buildArkRoofAndTsohar>) {
  const { pal, root, track, flames, timberDarkMat, cedarDeckMat, bronzeMat, goldStrawMat, linenMat, stoneMat, emberMat, halfL, halfW, hullH, baseY, upperDeckGroup, middleDeckGroup, eaveY } = c;
  // ── 6) 内部弧形巨木肋骨 + 三层贴合船形甲板 + 分间格舱 Qinnim + 粮草与居室 ──
  const deck1Y = baseY + 3.0;
  const deck2Y = baseY + 6.0;

  // 中层与上层贴合船形的歌斐木甲板
  const midDeckMesh = new THREE.Mesh(track(buildContouredDeck(halfL, halfW, 0.95, 0.32, 1.4)), cedarDeckMat);
  midDeckMesh.position.y = deck1Y;
  midDeckMesh.receiveShadow = true;
  middleDeckGroup.add(midDeckMesh);

  const upDeckMesh = new THREE.Mesh(track(buildContouredDeck(halfL, halfW, 0.93, 0.32, 1.8)), cedarDeckMat);
  upDeckMesh.position.y = deck2Y;
  upDeckMesh.receiveShadow = true;
  upperDeckGroup.add(upDeckMesh);

  // 贯穿三层的双列巨型歌斐木立柱 + 横梁 + 左舷内贴弧形肋骨
  const colGeo = track(new THREE.BoxGeometry(0.46, hullH - 0.4, 0.46));
  const beamCrossGeo = track(new THREE.BoxGeometry(0.42, 0.42, halfW * 1.84));
  for (let x = -30; x <= 30; x += 6) {
    for (const cz of [-2.5, 2.5]) {
      const col = new THREE.Mesh(colGeo, timberDarkMat);
      col.position.set(x, baseY + (hullH - 0.4) * 0.5, cz);
      col.castShadow = true;
      root.add(col);
    }
    const cb = new THREE.Mesh(beamCrossGeo, timberDarkMat);
    cb.position.set(x, eaveY - 0.35, 0);
    root.add(cb);
  }

  // 下层重舱（baseY）：厚木围栏、石质饮水槽与压舱石脊
  const stallWallGeo = track(new THREE.BoxGeometry(0.24, 2.5, 4.8));
  const railBarGeo = track(new THREE.BoxGeometry(5.6, 0.16, 0.16));
  const troughGeo = track(new THREE.BoxGeometry(2.2, 0.55, 0.95));
  for (let x = -30; x <= 30; x += 6) {
    if (x >= -18 && x <= -12) continue;
    for (const sz of [-5.0, 5.0]) {
      const sw = new THREE.Mesh(stallWallGeo, timberDarkMat);
      sw.position.set(x, baseY + 1.45, sz);
      root.add(sw);
    }
  }
  for (let x = -27; x <= 27; x += 6) {
    if (x >= -18 && x <= -12) continue;
    for (const ry of [baseY + 0.9, baseY + 1.6, baseY + 2.2]) {
      const rb = new THREE.Mesh(railBarGeo, cedarDeckMat);
      rb.position.set(x, ry, -2.55);
      root.add(rb);
    }
    // 隔舱内石质饮水槽与草垛
    const trough = new THREE.Mesh(troughGeo, stoneMat);
    trough.position.set(x, baseY + 0.55, -3.5);
    root.add(trough);
  }
  const ballast = new THREE.Mesh(track(new THREE.BoxGeometry(64, 0.36, 2.6)), stoneMat);
  ballast.position.set(0, baseY + 0.5, 0);
  root.add(ballast);

  // 中层分间格舱 Qinnim + 粮草谷物、双耳陶罐与木箱储藏舱（创 6:14, 21）
  for (let x = -30; x <= 30; x += 6) {
    for (const sz of [-5.0, 5.0]) {
      const sw = new THREE.Mesh(stallWallGeo, timberDarkMat);
      sw.position.set(x, deck1Y + 1.5, sz);
      middleDeckGroup.add(sw);
    }
  }
  const baleGeo = track(new THREE.BoxGeometry(1.9, 1.05, 1.3));
  const amphoraPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.24, 0.04),
    new THREE.Vector2(0.42, 0.52),
    new THREE.Vector2(0.36, 0.94),
    new THREE.Vector2(0.16, 1.16),
    new THREE.Vector2(0.24, 1.32),
  ];
  const jarGeo = track(new THREE.LatheGeometry(amphoraPts, 12));
  const crateGeo = track(new THREE.BoxGeometry(1.45, 1.15, 1.45));
  for (let x = -21; x <= 21; x += 6) {
    for (let row = 0; row < 2; row++) {
      const bale = new THREE.Mesh(baleGeo, goldStrawMat);
      bale.position.set(x - 1.3, deck1Y + 0.82 + row * 1.02, -4.6);
      middleDeckGroup.add(bale);
    }
    for (let j = 0; j < 3; j++) {
      const jar = new THREE.Mesh(jarGeo, bronzeMat);
      jar.position.set(x + 1.4, deck1Y + 0.32, -5.6 + j * 1.15);
      middleDeckGroup.add(jar);
    }
    if (x % 12 === 0) {
      const crate = new THREE.Mesh(crateGeo, timberDarkMat);
      crate.position.set(x + 0.2, deck1Y + 0.9, 4.4);
      middleDeckGroup.add(crate);
    }
  }

  // 层间木质斜梯（含上通观测天窗的直梯）
  const stairGeo = track(new THREE.BoxGeometry(6.4, 0.24, 2.1));
  const stair1 = new THREE.Mesh(stairGeo, cedarDeckMat);
  stair1.position.set(-12, baseY + 1.75, 0);
  stair1.rotation.z = 0.44;
  root.add(stair1);
  const stair2 = new THREE.Mesh(stairGeo, cedarDeckMat);
  stair2.position.set(14, deck1Y + 1.75, 0);
  stair2.rotation.z = 0.44;
  middleDeckGroup.add(stair2);

  // 上层：挪亚一家东段居室（木桌、长凳、地毯、卧榻、书卷箱、天窗木梯）+ 禽鸟轻仓
  const livingDiv = new THREE.Mesh(track(new THREE.BoxGeometry(0.3, 2.75, halfW * 1.7)), cedarDeckMat);
  livingDiv.position.set(16, deck2Y + 1.65, 0);
  upperDeckGroup.add(livingDiv);

  const rug = new THREE.Mesh(track(new THREE.BoxGeometry(7.2, 0.06, 4.8)), goldStrawMat);
  rug.position.set(23, deck2Y + 0.34, -0.8);
  upperDeckGroup.add(rug);

  const diningTable = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 0.22, 2.3)), timberDarkMat);
  diningTable.position.set(23, deck2Y + 1.3, -1.0);
  upperDeckGroup.add(diningTable);
  const benchGeo = track(new THREE.BoxGeometry(4.0, 0.18, 0.65));
  for (const bz of [-2.6, 0.6]) {
    const bench = new THREE.Mesh(benchGeo, cedarDeckMat);
    bench.position.set(23, deck2Y + 0.78, bz);
    upperDeckGroup.add(bench);
  }
  const cotGeo = track(new THREE.BoxGeometry(3.0, 0.45, 1.45));
  for (const cx of [27.5, 31.8]) {
    const cot = new THREE.Mesh(cotGeo, linenMat);
    cot.position.set(cx, deck2Y + 0.55, -4.2);
    upperDeckGroup.add(cot);
  }
  // 通往创 8:6 观测天窗的木梯
  const hatchLadder = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 3.2, 1.3)), timberDarkMat);
  hatchLadder.position.set(22, deck2Y + 1.9, 3.2);
  hatchLadder.rotation.z = -0.32;
  upperDeckGroup.add(hatchLadder);

  // 禽鸟轻仓双层木格笼
  const cageGeo = track(new THREE.BoxGeometry(4.8, 1.55, 3.4));
  for (let x = -27; x <= 11; x += 6) {
    const cage = new THREE.Mesh(cageGeo, cedarDeckMat);
    cage.position.set(x, deck2Y + 1.08, -4.8);
    upperDeckGroup.add(cage);
  }

  // 分层拆解模式垂直黄铜对齐导引线（仅在 exploded 显示）
  const guideGroup = new THREE.Group();
  guideGroup.visible = false;
  root.add(guideGroup);
  const guideGeo = track(new THREE.CylinderGeometry(0.055, 0.055, 22, 6));
  for (const [gx, gz] of [
    [-30, -6.5],
    [30, -6.5],
    [-30, 6.5],
    [30, 6.5],
  ]) {
    const gRod = new THREE.Mesh(guideGeo, bronzeMat);
    gRod.position.set(gx, 12, gz);
    guideGroup.add(gRod);
  }

  // 舱内温暖油灯点光
  const lampOrbGeo = track(new THREE.SphereGeometry(0.28, 10, 10));
  const lampCoords: Array<[number, number, number]> = [
    [-20, deck1Y + 2.3, 0],
    [2, deck1Y + 2.3, 0],
    [23, deck2Y + 1.62, -1.0],
    [-10, deck2Y + 2.3, 0],
  ];
  lampCoords.forEach(([lx, ly, lz]) => {
    const orb = new THREE.Mesh(lampOrbGeo, emberMat);
    orb.position.set(lx, ly, lz);
    root.add(orb);
    flames.push(orb);

    const pt = new THREE.PointLight(pal.goldBright.getHex(), 1.5, 36, 1.5);
    pt.position.set(lx, ly, lz);
    root.add(pt);
  });
  return { guideGroup };
}

export function buildArkFamilyAndScale(c: NoahArkMuseumContext & ReturnType<typeof buildArkDoorAndRamp>) {
  const { pal, root, track, timberDarkMat, cedarDeckMat, bronzeMat, goldStrawMat, linenMat, stoneMat, halfW, doorX } = c;
  // ── 7) 挪亚一家八口 + 真实比例参照物（创 7:7, 13 · 彼前 3:20） ──
  const lushMat = track(
    new THREE.MeshStandardMaterial({
      color: pal.olive ?? pal.gold,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const woolWhiteMat = linenMat;
  const cattleMat = timberDarkMat;
  const cloakBlueMat = track(
    new THREE.MeshStandardMaterial({
      color: pal.blue,
      roughness: 0.86,
      metalness: 0.03,
    }),
  );
  const cloakRedMat = track(
    new THREE.MeshStandardMaterial({
      color: pal.ramSkin,
      roughness: 0.86,
      metalness: 0.03,
    }),
  );

  // 辅助：构建 1:1 古近东人物（高 ~1.28 场景单位 = 3.83 肘 ≈ 1.75 m）
  const buildHuman = (opts: {
    x: number;
    y: number;
    z: number;
    rotY?: number;
    robeMat: THREE.Material;
    cloakMat: THREE.Material;
    isFemale?: boolean;
    hasStaff?: boolean;
    hasBeard?: boolean;
    heightScale?: number;
  }) => {
    const g = new THREE.Group();
    g.position.set(opts.x, opts.y, opts.z);
    if (opts.rotY !== undefined) g.rotation.y = opts.rotY;
    const sc = opts.heightScale ?? 1.0;
    g.scale.setScalar(sc);

    const robe = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.25, 1.0, 10)), opts.robeMat);
    robe.position.y = 0.5;
    robe.castShadow = true;
    g.add(robe);

    const cloak = new THREE.Mesh(track(new THREE.CylinderGeometry(0.17, 0.23, 0.56, 10)), opts.cloakMat);
    cloak.position.y = 0.72;
    cloak.castShadow = true;
    g.add(cloak);

    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 10, 10)), stoneMat);
    head.position.y = 1.14;
    g.add(head);

    if (opts.isFemale) {
      // 古近东女眷包头巾披肩
      const veil = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.2, 0.34, 10)), opts.cloakMat);
      veil.position.set(0, 1.08, -0.02);
      g.add(veil);
    } else if (opts.hasBeard) {
      const beard = new THREE.Mesh(track(new THREE.ConeGeometry(0.08, 0.16, 8)), linenMat);
      beard.rotation.x = Math.PI;
      beard.position.set(0, 1.02, 0.11);
      g.add(beard);
    }

    if (opts.hasStaff) {
      const staff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.026, 0.03, 1.44, 6)), cedarDeckMat);
      staff.position.set(0.28, 0.72, 0.08);
      g.add(staff);
    }
    root.add(g);
    return g;
  };

  // 挪亚一家八口（4 男 4 女，沿登船木坡前缘与坡道上成群集结，真实比例对照方舟宏伟入口！）
  // 1-2. 挪亚与挪亚之妻（站于木坡最前缘，手持牧杖仰望方舟）
  buildHuman({
    x: doorX + 2.8,
    y: 0,
    z: halfW + 8.6,
    rotY: -0.35,
    robeMat: linenMat,
    cloakMat: timberDarkMat,
    hasStaff: true,
    hasBeard: true,
  });
  buildHuman({
    x: doorX + 3.9,
    y: 0,
    z: halfW + 8.9,
    rotY: -0.45,
    robeMat: linenMat,
    cloakMat: cloakBlueMat,
    isFemale: true,
    heightScale: 0.94,
  });

  // 3-4. 闪与妻子（正登上木坡下段）
  buildHuman({
    x: doorX - 0.6,
    y: 0.42,
    z: halfW + 6.8,
    rotY: 0.15,
    robeMat: cedarDeckMat,
    cloakMat: cloakRedMat,
    hasStaff: true,
  });
  buildHuman({
    x: doorX + 0.5,
    y: 0.52,
    z: halfW + 6.4,
    rotY: 0.1,
    robeMat: linenMat,
    cloakMat: goldStrawMat,
    isFemale: true,
    heightScale: 0.94,
  });

  // 5-6. 含与妻子（在木坡右侧整备粮草木箱）
  buildHuman({
    x: doorX - 3.6,
    y: 0,
    z: halfW + 8.2,
    rotY: 0.4,
    robeMat: linenMat,
    cloakMat: cloakBlueMat,
  });
  buildHuman({
    x: doorX - 4.7,
    y: 0,
    z: halfW + 8.5,
    rotY: 0.35,
    robeMat: cedarDeckMat,
    cloakMat: cloakRedMat,
    isFemale: true,
    heightScale: 0.95,
  });

  // 7-8. 雅弗与妻子（站在木坡中上段靠近门框处）
  buildHuman({
    x: doorX - 0.7,
    y: 1.05,
    z: halfW + 4.1,
    rotY: 0.05,
    robeMat: goldStrawMat,
    cloakMat: timberDarkMat,
  });
  buildHuman({
    x: doorX + 0.6,
    y: 1.15,
    z: halfW + 3.6,
    rotY: -0.1,
    robeMat: linenMat,
    cloakMat: cloakBlueMat,
    isFemale: true,
    heightScale: 0.93,
  });

  // 坡旁补给木箱与麻袋（衬托一家八口登舟前整备）
  const dockCrate = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.8, 1.1)), timberDarkMat);
  dockCrate.position.set(doorX - 3.0, 0.4, halfW + 7.4);
  dockCrate.castShadow = true;
  root.add(dockCrate);

  // 一对古近东黄牛（肩高 ~1.1 场景单位 = 1.5m）与一对绵羊，作为动物体积参照
  const buildOx = (ox: number, oy: number, oz: number, rotY: number) => {
    const og = new THREE.Group();
    og.position.set(ox, oy, oz);
    og.rotation.y = rotY;
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.64, 1.45)), cattleMat);
    body.position.y = 0.76;
    body.castShadow = true;
    og.add(body);
    const head = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.42, 0.5)), cattleMat);
    head.position.set(0, 0.88, 0.86);
    og.add(head);
    const legGeo = track(new THREE.BoxGeometry(0.14, 0.52, 0.14));
    for (const lx of [-0.22, 0.22]) {
      for (const lz of [-0.52, 0.52]) {
        const leg = new THREE.Mesh(legGeo, cattleMat);
        leg.position.set(lx, 0.26, lz);
        og.add(leg);
      }
    }
    root.add(og);
  };
  buildOx(doorX + 5.8, 0, halfW + 6.6, -0.5);
  buildOx(doorX + 7.0, 0, halfW + 7.2, -0.45);

  const buildSheep = (sx: number, sy: number, sz: number, rotY: number) => {
    const sg = new THREE.Group();
    sg.position.set(sx, sy, sz);
    sg.rotation.y = rotY;
    const body = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 8, 8)), woolWhiteMat);
    body.scale.set(0.85, 0.85, 1.35);
    body.position.y = 0.44;
    body.castShadow = true;
    sg.add(body);
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.14, 8, 8)), timberDarkMat);
    head.position.set(0, 0.55, 0.44);
    sg.add(head);
    root.add(sg);
  };
  buildSheep(doorX + 1.4, 0, halfW + 7.8, -0.2);
  buildSheep(doorX + 2.0, 0, halfW + 8.3, -0.35);

  // 垂直 30 肘黄铜高度参照立柱（紧邻一家八口与方舟，10 / 20 / 30 肘刻度清晰对照 3.8 肘人体高度！）
  const heightPost = new THREE.Mesh(track(new THREE.CylinderGeometry(0.1, 0.12, 10.0, 8)), bronzeMat);
  heightPost.position.set(doorX + 9.2, 5.0, halfW + 4.4);
  heightPost.castShadow = true;
  root.add(heightPost);
  const tickArmGeo = track(new THREE.BoxGeometry(1.1, 0.14, 0.14));
  for (const ty of [3.33, 6.67, 10.0]) {
    const arm = new THREE.Mesh(tickArmGeo, bronzeMat);
    arm.position.set(doorX + 8.7, ty, halfW + 4.4);
    root.add(arm);
  }

  // 古近东黎巴嫩香柏树与橄榄树（1:1 真实高大树木参照：高 10~13 场景单位 ≈ 14~18 米，衬托方舟体量）
  const buildCedarTree = (tx: number, tz: number, hScale: number) => {
    const tg = new THREE.Group();
    tg.position.set(tx, 0, tz);
    tg.scale.setScalar(hScale);
    const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.55, 7.5, 8)), timberDarkMat);
    trunk.position.y = 3.75;
    trunk.castShadow = true;
    tg.add(trunk);
    // 黎巴嫩香柏特有的水平分层伞状树冠
    const crownSpecs: Array<[number, number, number]> = [
      [5.8, 3.6, 1.3],
      [7.6, 3.0, 1.2],
      [9.2, 2.2, 1.1],
      [10.5, 1.3, 0.9],
    ];
    for (const [cy, cr, ch] of crownSpecs) {
      const tier = new THREE.Mesh(track(new THREE.CylinderGeometry(cr * 0.72, cr, ch, 10)), lushMat);
      tier.position.y = cy;
      tier.castShadow = true;
      tg.add(tier);
    }
    root.add(tg);
  };
  buildCedarTree(-43, halfW + 14.5, 1.15);
  buildCedarTree(-37, halfW + 17.5, 0.85);
  buildCedarTree(34, halfW + 15.0, 1.05);
  return {};
}
