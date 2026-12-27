/**
 * 额外重点 3D 微缩实景构建器（ExtraDioramaScenes）
 *
 * 覆盖三大重点圣经现场：
 * 1. `moriah`  — 《创世记》22 章：摩利亚山石坛献以撒（耶和华以勒）
 * 2. `carmel`  — 《列王纪上》18 章：以利亚迦密山十二石坛求火降临与地中海小云祈雨
 * 3. `calvary` — 《路加福音》23–24 章：各各他山崖、耶路撒冷城垣与园中滚石空坟墓
 *
 * 100% 派生自传入的 tokens.css 调色板对象，零硬编码色值。
 */

import * as THREE from 'three';

export type ExtraDioramaSceneId = 'moriah' | 'carmel' | 'calvary';

export interface ExtraDioramaPalette {
  rockDeep: THREE.Color;
  rockOchre: THREE.Color;
  rockCrest: THREE.Color;
  altarStone: THREE.Color;
  lush: THREE.Color;
  waterDeep: THREE.Color;
  cosmicGold: THREE.Color;
  skyTop: THREE.Color;
}

export function buildExtraDioramaScene(
  kind: ExtraDioramaSceneId,
  sceneGroup: THREE.Group,
  palette: ExtraDioramaPalette,
  loadSprite: (url: string, x: number, z: number, h: number, aspect: number) => void,
  sampleElevation: (x: number, z: number) => number,
): { update: (elapsedSec: number) => void } {
  if (kind === 'moriah') {
    return buildMoriahDiorama(sceneGroup, palette, loadSprite, sampleElevation);
  }
  if (kind === 'carmel') {
    return buildCarmelDiorama(sceneGroup, palette, loadSprite, sampleElevation);
  }
  return buildCalvaryDiorama(sceneGroup, palette, loadSprite, sampleElevation);
}

/**
 * 1. 摩利亚山献以撒（创 22 章）
 */
function buildMoriahDiorama(
  sceneGroup: THREE.Group,
  palette: ExtraDioramaPalette,
  loadSprite: (url: string, x: number, z: number, h: number, aspect: number) => void,
  sampleElevation: (x: number, z: number) => number,
): { update: (elapsedSec: number) => void } {
  const altarX = 2.5;
  const altarZ = -4.5;
  const baseY = sampleElevation(altarX, altarZ);

  const terraceMat = new THREE.MeshLambertMaterial({
    color: palette.rockCrest.clone().lerp(palette.altarStone, 0.45),
  });
  const stoneMat = new THREE.MeshLambertMaterial({ color: palette.altarStone });
  const woodMat = new THREE.MeshLambertMaterial({ color: palette.rockDeep });
  const shrubMat = new THREE.MeshLambertMaterial({ color: palette.lush });

  // 摩利亚山巅三层阶梯石灰岩台地
  const terraces: Array<[number, number, number]> = [
    [5.2, 0.55, 0.0],
    [3.8, 0.5, 0.45],
    [2.6, 0.45, 0.85],
  ];
  for (const [radius, height, dy] of terraces) {
    const tGeo = new THREE.CylinderGeometry(radius * 0.88, radius, height, 7);
    const tMesh = new THREE.Mesh(tGeo, terraceMat);
    tMesh.position.set(altarX, baseY + dy + height * 0.5 - 0.15, altarZ);
    tMesh.receiveShadow = true;
    tMesh.castShadow = true;
    sceneGroup.add(tMesh);
  }

  // 未凿原石叠成的祭坛基座（9 块粗石错落咬合）
  const altarTopBase = baseY + 1.15;
  const rockOffsets: Array<[number, number, number, number]> = [
    [-0.55, 0.2, -0.4, 0.46],
    [0.0, 0.22, -0.48, 0.48],
    [0.55, 0.2, -0.35, 0.44],
    [-0.58, 0.22, 0.2, 0.47],
    [0.56, 0.22, 0.25, 0.45],
    [-0.28, 0.55, -0.1, 0.44],
    [0.28, 0.55, -0.05, 0.45],
    [-0.12, 0.58, 0.34, 0.42],
    [0.04, 0.86, 0.04, 0.52],
  ];
  for (const [ox, oy, oz, r] of rockOffsets) {
    const rGeo = new THREE.DodecahedronGeometry(r, 0);
    const rMesh = new THREE.Mesh(rGeo, stoneMat);
    rMesh.position.set(altarX + ox, altarTopBase + oy, altarZ + oz);
    rMesh.rotation.set(ox * 1.4, oz * 1.8, oy * 0.9);
    rMesh.castShadow = true;
    rMesh.receiveShadow = true;
    sceneGroup.add(rMesh);
  }

  // 坛顶整齐摆放的燔祭木柴（创 22:9）
  for (let i = 0; i < 4; i++) {
    const logGeo = new THREE.CylinderGeometry(0.11, 0.12, 1.35, 8);
    logGeo.rotateZ(Math.PI * 0.5);
    const log = new THREE.Mesh(logGeo, woodMat);
    log.position.set(altarX, altarTopBase + 1.18 + (i % 2) * 0.12, altarZ - 0.24 + i * 0.16);
    log.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.22;
    log.castShadow = true;
    sceneGroup.add(log);
  }

  // 「耶和华以勒」微光余烬与悬空金环
  const emberMat = new THREE.MeshBasicMaterial({
    color: palette.cosmicGold,
    transparent: true,
    opacity: 0.72,
  });
  const emberOrb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 14), emberMat);
  emberOrb.position.set(altarX, altarTopBase + 1.48, altarZ);
  sceneGroup.add(emberOrb);

  const haloMat = new THREE.MeshBasicMaterial({
    color: palette.cosmicGold,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.38,
  });
  const haloRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.32, 32), haloMat);
  haloRing.rotation.x = -Math.PI * 0.5;
  haloRing.position.set(altarX, altarTopBase + 2.35, altarZ);
  sceneGroup.add(haloRing);

  // 东侧稠密小树丛（sabek）——公羊两角扣住之处
  const thicketX = 7.2;
  const thicketZ = -2.0;
  const thicketY = sampleElevation(thicketX, thicketZ);
  const bushNodes: Array<[number, number, number, number]> = [
    [0, 0.55, 0, 0.85],
    [-0.65, 0.42, 0.35, 0.62],
    [0.62, 0.45, -0.28, 0.66],
    [0.15, 0.92, -0.1, 0.58],
  ];
  for (const [bx, by, bz, br] of bushNodes) {
    const bGeo = new THREE.DodecahedronGeometry(br, 1);
    const bMesh = new THREE.Mesh(bGeo, shrubMat);
    bMesh.position.set(thicketX + bx, thicketY + by - 0.1, thicketZ + bz);
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    sceneGroup.add(bMesh);
  }

  // 透明立牌精灵：山巅祭坛、两角扣在稠密小树中的公羊、亚伯拉罕与背柴的以撒、山麓驴队
  loadSprite('/sprites/stone_altar.webp', altarX - 1.35, altarZ + 0.9, 2.35, 1.15);
  loadSprite('/sprites/scenes/moriah_ram_thicket.webp', thicketX + 0.4, thicketZ - 0.2, 2.8, 1.0);
  loadSprite('/sprites/scenes/moriah_abraham_isaac.webp', altarX - 2.0, altarZ + 2.2, 2.65, 1.0);
  loadSprite('/sprites/donkey.webp', -4.2, 4.5, 1.95, 1.1);

  return {
    update: (elapsedSec: number) => {
      const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 2.1);
      emberOrb.scale.setScalar(0.88 + pulse * 0.24);
      emberMat.opacity = 0.58 + pulse * 0.28;
      haloRing.position.y = altarTopBase + 2.3 + Math.sin(elapsedSec * 1.4) * 0.14;
      haloMat.opacity = 0.24 + pulse * 0.26;
    },
  };
}

/**
 * 2. 迦密山十二石坛与海景崖巅（王上 18 章）
 */
function buildCarmelDiorama(
  sceneGroup: THREE.Group,
  palette: ExtraDioramaPalette,
  loadSprite: (url: string, x: number, z: number, h: number, aspect: number) => void,
  sampleElevation: (x: number, z: number) => number,
): { update: (elapsedSec: number) => void } {
  const altarX = 0.0;
  const altarZ = -2.0;
  const baseY = sampleElevation(altarX, altarZ);

  const cliffMat = new THREE.MeshLambertMaterial({ color: palette.rockOchre });
  const stoneMat = new THREE.MeshLambertMaterial({ color: palette.altarStone });
  const waterMat = new THREE.MeshLambertMaterial({
    color: palette.waterDeep,
    transparent: true,
    opacity: 0.86,
  });
  const trenchWaterMat = new THREE.MeshBasicMaterial({
    color: palette.waterDeep.clone().lerp(palette.skyTop, 0.25),
    transparent: true,
    opacity: 0.9,
  });
  const cloudMat = new THREE.MeshLambertMaterial({
    color: palette.skyTop.clone().lerp(palette.altarStone, 0.35),
    transparent: true,
    opacity: 0.92,
  });

  // 西侧地中海海面（贴合迦密山观海崖西麓）
  const seaPlane = new THREE.Mesh(new THREE.PlaneGeometry(24, 38), waterMat);
  seaPlane.rotation.x = -Math.PI * 0.5;
  seaPlane.position.set(-19.5, baseY - 2.6, -2.0);
  seaPlane.receiveShadow = true;
  sceneGroup.add(seaPlane);

  // 迦密山巅石灰岩高台基座
  const plateau = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 5.4, 0.9, 8), cliffMat);
  plateau.position.set(altarX, baseY + 0.3, altarZ);
  plateau.castShadow = true;
  plateau.receiveShadow = true;
  sceneGroup.add(plateau);

  // 坛周环形蓄水沟槽（王上 18:32, 35）
  const trenchY = baseY + 0.78;
  const trenchRing = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.85, 28), trenchWaterMat);
  trenchRing.rotation.x = -Math.PI * 0.5;
  trenchRing.position.set(altarX, trenchY, altarZ);
  sceneGroup.add(trenchRing);

  // 严格 12 块原石垒成的十二石坛（王上 18:31）
  const altarBaseY = baseY + 0.85;
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const radius = i < 8 ? 1.05 : 0.48;
    const layerY = i < 8 ? 0.26 : 0.72;
    const sx = altarX + Math.cos(angle) * radius;
    const sz = altarZ + Math.sin(angle) * radius;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), stoneMat);
    stone.position.set(sx, altarBaseY + layerY, sz);
    stone.rotation.set(i * 0.7, angle, i * 0.4);
    stone.castShadow = true;
    stone.receiveShadow = true;
    sceneGroup.add(stone);
  }

  // 降火升腾光柱与火舌（王上 18:38）
  const flameMat = new THREE.MeshBasicMaterial({
    color: palette.cosmicGold,
    transparent: true,
    opacity: 0.78,
  });
  const flameCore = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.4, 12), flameMat);
  flameCore.position.set(altarX, altarBaseY + 2.0, altarZ);
  sceneGroup.add(flameCore);

  const pillarMat = new THREE.MeshBasicMaterial({
    color: palette.cosmicGold,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
  });
  const firePillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.82, 6.2, 16, 1, true), pillarMat);
  firePillar.position.set(altarX, altarBaseY + 3.9, altarZ);
  sceneGroup.add(firePillar);

  // 地中海面上如人手大的一小片雨云（王上 18:44）
  const cloudGroup = new THREE.Group();
  const puffs: Array<[number, number, number, number]> = [
    [0, 0, 0, 0.95],
    [-0.85, -0.15, 0.2, 0.72],
    [0.82, -0.1, -0.18, 0.78],
    [0.2, 0.35, 0.1, 0.68],
  ];
  for (const [cx, cy, cz, cr] of puffs) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(cr, 12, 12), cloudMat);
    puff.position.set(cx, cy, cz);
    cloudGroup.add(puff);
  }
  cloudGroup.position.set(-14.5, baseY + 3.6, -6.2);
  sceneGroup.add(cloudGroup);

  // 透明立牌精灵：以利亚屈身祷告、十二原石注水石坛与迦密山橡树
  loadSprite('/sprites/scenes/carmel_elijah_praying.webp', altarX - 3.6, altarZ + 1.2, 2.55, 1.0);
  loadSprite('/sprites/scenes/carmel_twelve_stone_altar.webp', altarX + 3.1, altarZ + 0.8, 3.4, 1.0);
  loadSprite('/sprites/sacred_oak.webp', -9.2, -4.8, 3.8, 1.0);

  return {
    update: (elapsedSec: number) => {
      const flicker = 0.5 + 0.5 * Math.sin(elapsedSec * 4.5);
      flameCore.scale.set(0.92 + flicker * 0.14, 0.9 + flicker * 0.25, 0.92 + flicker * 0.14);
      pillarMat.opacity = 0.16 + flicker * 0.14;
      cloudGroup.position.x = -14.5 + Math.sin(elapsedSec * 0.35) * 1.4;
      cloudGroup.position.y = baseY + 3.6 + Math.sin(elapsedSec * 0.9) * 0.18;
    },
  };
}

/**
 * 3. 各各他与园中滚石空坟墓（路 23–24 章 / 约 19–20 章）
 */
function buildCalvaryDiorama(
  sceneGroup: THREE.Group,
  palette: ExtraDioramaPalette,
  loadSprite: (url: string, x: number, z: number, h: number, aspect: number) => void,
  sampleElevation: (x: number, z: number) => number,
): { update: (elapsedSec: number) => void } {
  // 西侧各各他石崖高丘
  const calvaryX = -6.5;
  const calvaryZ = -3.2;

  const gardenMat = new THREE.MeshLambertMaterial({ color: palette.lush });

  // 各各他石灰岩崖巅与古木十架（高清 HD-2D 实景资产）
  loadSprite('/sprites/scenes/calvary_golgotha_cross.webp', calvaryX, calvaryZ, 5.4, 1.0);

  // 东侧园中滚石空坟墓（路 24:1–6）
  const tombX = 3.5;
  const tombZ = -6.5;
  const tombY = sampleElevation(tombX, tombZ);

  // 园中绿地台面
  const gardenPatch = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.8, 0.26, 20), gardenMat);
  gardenPatch.position.set(tombX, tombY + 0.05, tombZ + 0.8);
  gardenPatch.receiveShadow = true;
  sceneGroup.add(gardenPatch);

  // 第一世纪犹太岩凿石窟墓室与滚开圆盘大石门（高清 HD-2D 实景资产）
  loadSprite('/sprites/scenes/calvary_empty_tomb.webp', tombX, tombZ, 5.2, 1.0);

  // 墓穴内透出的复活黎明金光
  const dawnLightMat = new THREE.MeshBasicMaterial({
    color: palette.cosmicGold,
    transparent: true,
    opacity: 0.56,
    side: THREE.DoubleSide,
  });
  const dawnPlane = new THREE.Mesh(new THREE.CircleGeometry(1.15, 24), dawnLightMat);
  dawnPlane.position.set(tombX - 0.15, tombY + 1.15, tombZ + 1.25);
  sceneGroup.add(dawnPlane);

  // 透明立牌精灵：园中橄榄树与耶路撒冷城门远景
  loadSprite('/sprites/sacred_oak.webp', tombX - 3.0, tombZ + 1.6, 3.8, 1.0);
  loadSprite('/sprites/sacred_oak.webp', 13.0, 8.5, 4.1, 1.0);
  loadSprite('/sprites/city_gatehouse.webp', 2.8, 5.5, 5.2, 1.25);

  return {
    update: (elapsedSec: number) => {
      const glow = 0.5 + 0.5 * Math.sin(elapsedSec * 1.8);
      dawnLightMat.opacity = 0.55 + glow * 0.32;
      dawnPlane.scale.setScalar(0.92 + glow * 0.16);
    },
  };
}
