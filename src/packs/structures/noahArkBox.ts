/**
 * 挪亚平顶方舟 Tebah 3D 微包（创 6:14–16 1:1 精确比例 300 × 50 × 30 肘）
 * 1 场景单位 = 3 肘（长 100.0 × 宽 16.67 × 高 10.0，严格 6 : 1 : 0.6，零尖船头/风帆/舵）
 */

import * as THREE from 'three';
import type {
  ArchColorPalette,
  BuiltBiblicalStructure,
  StructureViewMode,
} from '../../engine/BiblicalStructures3D';
import { createMaterialKit } from './sharedMaterials';
import { buildNoahArkBoxDecks } from './noahArkBoxDecks';

export function buildNoahArk3D(pal: ArchColorPalette): BuiltBiblicalStructure {
  const root = new THREE.Group();
  const mats = createMaterialKit(pal);
  const geos: THREE.BufferGeometry[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const flames: THREE.Mesh[] = [];

  const L = 100.0;
  const W = 16.67;
  const H = 10.0;
  const keelH = 0.85;

  const frontHull = new THREE.Group();
  const roofGroup = new THREE.Group();
  const upperDeckGroup = new THREE.Group();
  const middleDeckGroup = new THREE.Group();
  root.add(frontHull, roofGroup, upperDeckGroup, middleDeckGroup);

  // ── 1) 建造场木质船台枕木与主龙骨 ──
  const cribGeo = trackG(new THREE.BoxGeometry(2.2, keelH, W + 3.2));
  for (let x = -44; x <= 44; x += 11) {
    const crib = new THREE.Mesh(cribGeo, mats.acacia);
    crib.position.set(x, keelH * 0.5, 0);
    crib.receiveShadow = true;
    crib.castShadow = true;
    root.add(crib);
  }

  const bottomPlate = new THREE.Mesh(trackG(new THREE.BoxGeometry(L, 0.72, W)), mats.pitch);
  bottomPlate.position.y = keelH + 0.36;
  bottomPlate.castShadow = true;
  bottomPlate.receiveShadow = true;
  root.add(bottomPlate);

  const keelBeamGeo = trackG(new THREE.BoxGeometry(L + 0.6, 0.45, 0.9));
  for (const kz of [-W * 0.36, 0, W * 0.36]) {
    const kb = new THREE.Mesh(keelBeamGeo, mats.acacia);
    kb.position.set(0, keelH + 0.08, kz);
    root.add(kb);
  }

  const baseY = keelH + 0.72;
  const deck1Y = baseY + 3.05;
  const deck2Y = baseY + 6.1;
  const topWallH = H - 1.35;

  // ── 2) 涂松香歌斐木外箱壁 ──
  const backWall = new THREE.Mesh(trackG(new THREE.BoxGeometry(L, topWallH, 0.62)), mats.pitch);
  backWall.position.set(0, baseY + topWallH * 0.5, -W * 0.5 + 0.31);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  root.add(backWall);

  const backInner = new THREE.Mesh(trackG(new THREE.BoxGeometry(L - 1.4, topWallH - 0.2, 0.14)), mats.cedar);
  backInner.position.set(0, baseY + topWallH * 0.5, -W * 0.5 + 0.68);
  root.add(backInner);

  const endWallGeo = trackG(new THREE.BoxGeometry(0.68, topWallH, W));
  const cornerPostGeo = trackG(new THREE.BoxGeometry(1.05, H, 1.05));
  for (const side of [-1, 1]) {
    const ex = side * (L * 0.5 - 0.34);
    const ew = new THREE.Mesh(endWallGeo, mats.pitch);
    ew.position.set(ex, baseY + topWallH * 0.5, 0);
    ew.castShadow = true;
    ew.receiveShadow = true;
    root.add(ew);

    const endInner = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.14, topWallH - 0.2, W - 1.4)), mats.cedar);
    endInner.position.set(ex - side * 0.4, baseY + topWallH * 0.5, 0);
    root.add(endInner);

    for (const cz of [-W * 0.5 + 0.25, W * 0.5 - 0.25]) {
      const cp = new THREE.Mesh(cornerPostGeo, mats.acacia);
      cp.position.set(side * (L * 0.5 - 0.25), baseY + H * 0.5 - 0.2, cz);
      cp.castShadow = true;
      if (cz > 0) frontHull.add(cp);
      else root.add(cp);
    }
  }

  const extRibGeo = trackG(new THREE.BoxGeometry(0.52, topWallH, 0.42));
  for (let x = -45; x <= 45; x += 5) {
    const nRib = new THREE.Mesh(extRibGeo, mats.acacia);
    nRib.position.set(x, baseY + topWallH * 0.5, -W * 0.5 - 0.12);
    root.add(nRib);
    const sRib = new THREE.Mesh(extRibGeo, mats.acacia);
    sRib.position.set(x, baseY + topWallH * 0.5, W * 0.5 + 0.12);
    frontHull.add(sRib);
  }
  const strakeGeo = trackG(new THREE.BoxGeometry(L + 0.4, 0.36, 0.34));
  for (const sy of [baseY + 0.35, deck1Y, deck2Y, baseY + topWallH - 0.15]) {
    const ns = new THREE.Mesh(strakeGeo, mats.acacia);
    ns.position.set(0, sy, -W * 0.5 - 0.08);
    root.add(ns);
    const ss = new THREE.Mesh(strakeGeo, mats.acacia);
    ss.position.set(0, sy, W * 0.5 + 0.08);
    frontHull.add(ss);
  }

  const frontWall = new THREE.Mesh(trackG(new THREE.BoxGeometry(L, topWallH, 0.62)), mats.pitch);
  frontWall.position.set(0, baseY + topWallH * 0.5, W * 0.5 - 0.31);
  frontWall.castShadow = true;
  frontWall.receiveShadow = true;
  frontHull.add(frontWall);

  // ── 3) 船旁唯一密封大门与带扶手登船宽木坡 ──
  const doorX = -18;
  const doorFrame = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.6, 5.4, 1.05)), mats.acacia);
  doorFrame.position.set(doorX, baseY + 2.75, W * 0.5 + 0.06);
  frontHull.add(doorFrame);

  const doorLeaf = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.6, 4.6, 0.36)), mats.cedar);
  doorLeaf.position.set(doorX, baseY + 2.55, W * 0.5 + 0.42);
  frontHull.add(doorLeaf);

  const hingeGeo = trackG(new THREE.BoxGeometry(3.5, 0.24, 0.44));
  for (const hy of [baseY + 1.3, baseY + 2.55, baseY + 3.8]) {
    const h = new THREE.Mesh(hingeGeo, mats.bronzeDark);
    h.position.set(doorX, hy, W * 0.5 + 0.44);
    frontHull.add(h);
  }

  const rampGroup = new THREE.Group();
  rampGroup.position.set(doorX, 0, W * 0.5 + 0.4);
  root.add(rampGroup);
  const rampDeck = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.0, 0.28, 7.6)), mats.cedar);
  rampDeck.position.set(0, keelH * 0.5 + 0.45, 3.6);
  rampDeck.rotation.x = 0.22;
  rampDeck.receiveShadow = true;
  rampDeck.castShadow = true;
  rampGroup.add(rampDeck);
  const railGeo = trackG(new THREE.BoxGeometry(0.16, 0.16, 7.6));
  const postRampGeo = trackG(new THREE.BoxGeometry(0.18, 1.15, 0.18));
  for (const rx of [-1.88, 1.88]) {
    const rail = new THREE.Mesh(railGeo, mats.acacia);
    rail.position.set(rx, keelH * 0.5 + 1.45, 3.6);
    rail.rotation.x = 0.22;
    rampGroup.add(rail);
    for (const rz of [0.8, 3.6, 6.4]) {
      const p = new THREE.Mesh(postRampGeo, mats.acacia);
      p.position.set(rx, keelH * 0.5 + 0.72 - rz * 0.12, rz);
      rampGroup.add(p);
    }
  }

  // ── 4) 顶下一肘连续透光通风环带 Tsohar 与悬挑平顶 ──
  const louverY = baseY + topWallH + 0.58;
  const louverPostGeo = trackG(new THREE.BoxGeometry(0.32, 1.15, 0.32));
  for (let x = -48; x <= 48; x += 2.5) {
    const nlp = new THREE.Mesh(louverPostGeo, mats.cedar);
    nlp.position.set(x, louverY, -W * 0.5 + 0.35);
    roofGroup.add(nlp);
    const slp = new THREE.Mesh(louverPostGeo, mats.cedar);
    slp.position.set(x, louverY, W * 0.5 - 0.35);
    roofGroup.add(slp);
  }
  for (let z = -6.5; z <= 6.5; z += 2.6) {
    for (const ex of [-L * 0.5 + 0.35, L * 0.5 - 0.35]) {
      const elp = new THREE.Mesh(louverPostGeo, mats.cedar);
      elp.position.set(ex, louverY, z);
      roofGroup.add(elp);
    }
  }

  const roofY = baseY + topWallH + 1.32;
  const mainRoof = new THREE.Mesh(trackG(new THREE.BoxGeometry(L + 3.2, 0.55, W + 3.6)), mats.pitch);
  mainRoof.position.set(0, roofY, 0);
  mainRoof.castShadow = true;
  mainRoof.receiveShadow = true;
  roofGroup.add(mainRoof);

  const ridgeCap = new THREE.Mesh(trackG(new THREE.BoxGeometry(L + 3.4, 0.42, 4.4)), mats.acacia);
  ridgeCap.position.set(0, roofY + 0.42, 0);
  roofGroup.add(ridgeCap);

  const rafterGeo = trackG(new THREE.BoxGeometry(0.42, 0.38, W + 3.0));
  for (let x = -46; x <= 46; x += 4.6) {
    const raf = new THREE.Mesh(rafterGeo, mats.acacia);
    raf.position.set(x, roofY - 0.35, 0);
    roofGroup.add(raf);
  }

  const hatchFrame = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.2, 0.65, 3.6)), mats.cedar);
  hatchFrame.position.set(28, roofY + 0.48, 3.2);
  roofGroup.add(hatchFrame);
  const hatchLid = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.8, 0.2, 3.2)), mats.acacia);
  hatchLid.position.set(28, roofY + 1.45, 2.0);
  hatchLid.rotation.x = -0.58;
  roofGroup.add(hatchLid);
  const doveBody = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.32, 10, 8)), mats.linen);
  doveBody.scale.set(1.3, 0.85, 0.8);
  doveBody.position.set(29.8, roofY + 0.98, 4.4);
  roofGroup.add(doveBody);
  const doveWing = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.12, 0.38, 0.9)), mats.linen);
  doveWing.position.set(29.8, roofY + 1.12, 4.4);
  doveWing.rotation.x = 0.25;
  roofGroup.add(doveWing);

  // ── 5) 内部三层甲板与分间格舱 ──
  buildNoahArkBoxDecks({
    root,
    upperDeckGroup,
    middleDeckGroup,
    mats,
    pal,
    trackG,
    flames,
    L,
    W,
    baseY,
    deck1Y,
    deck2Y,
    topWallH,
    doorX,
  });

  const setViewMode = (mode: StructureViewMode) => {
    if (mode === 'exterior') {
      frontHull.visible = true;
      roofGroup.visible = true;
      roofGroup.position.set(0, 0, 0);
      upperDeckGroup.position.set(0, 0, 0);
      middleDeckGroup.position.set(0, 0, 0);
    } else if (mode === 'cutaway') {
      frontHull.visible = false;
      roofGroup.visible = true;
      roofGroup.position.set(0, 0.2, 0);
      upperDeckGroup.position.set(0, 0, 0);
      middleDeckGroup.position.set(0, 0, 0);
    } else {
      frontHull.visible = false;
      roofGroup.visible = true;
      roofGroup.position.set(0, 11.5, 0);
      upperDeckGroup.position.set(0, 6.2, 0);
      middleDeckGroup.position.set(0, 2.8, 0);
    }
  };

  return {
    group: root,
    defaultCamera: {
      pos: [44, 21, 56],
      target: [0, 5.2, 0],
    },
    hotspotCameras: {
      ark_hull: { pos: [52, 20, 52], target: [0, 5.2, 0], preferCutaway: false },
      ark_window: { pos: [38, 16, 22], target: [22, 10.2, 1], preferCutaway: false },
      ark_upper_deck: { pos: [26, 13, 22], target: [28, 8.2, -1], preferCutaway: true },
      ark_middle_deck: { pos: [6, 9.8, 22], target: [2, 5.2, -2], preferCutaway: true },
      ark_lower_door: { pos: [-22, 8.5, 24], target: [-18, 3.2, 8], preferCutaway: false },
    },
    setViewMode,
    update: (t: number) => {
      flames.forEach((f, idx) => {
        const sc = 1 + Math.sin(t * 6.4 + idx * 1.9) * 0.14;
        f.scale.setScalar(sc);
      });
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.dispose();
    },
  };
}
