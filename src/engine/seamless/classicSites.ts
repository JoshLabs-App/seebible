/**
 * 九大核心 3D 实景锚点构建函数（迦百农、雅博渡口、圣殿、西奈、雅典、拔摩岛、各各他、迦密山、亚拉腊方舟）
 */

import * as THREE from 'three';
import {
  addBlendedGroundPad,
  addInstancedSpriteCrowd,
  addOliveTrees,
  addSpriteBillboard,
  seededRand,
} from './anchorPrimitives';
import type { AnchorBuildContext } from './typesAndTargets';

export function buildCapernaumAnchor(ctx: AnchorBuildContext): THREE.Group {
  const root = new THREE.Group();
  addBlendedGroundPad(ctx, root, 72, 34, -2, -12, 0.78);
  addSpriteBillboard(ctx, root, '/sprites/scenes/capernaum_synagogue_clean.webp', 28, 28, -8, 0, -15, 0.58);
  addSpriteBillboard(ctx, root, '/sprites/scenes/capernaum_basalt.webp', 17, 17, 15, 0, -9, 0.56);
  addSpriteBillboard(ctx, root, '/sprites/scenes/capernaum_basalt.webp', 14, 14, -23, 0, -6, 0.52);
  addSpriteBillboard(ctx, root, '/sprites/scenes/galilee_teacher.webp', 12.5, 12.5, -2, 0, 0, 0.5);

  const pierMat = new THREE.MeshStandardMaterial({
    map: ctx.stonePierTex,
    roughness: 0.92,
  });
  const pier = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.1, 18), pierMat);
  pier.position.set(1.5, 0.55, 16);
  root.add(pier);

  const postMat = new THREE.MeshStandardMaterial({ color: ctx.palette.cedar, roughness: 0.88 });
  const postGeo = new THREE.CylinderGeometry(0.28, 0.34, 2.2, 6);
  for (const [px, pz] of [
    [-0.9, 10],
    [3.9, 10],
    [-0.9, 17],
    [3.9, 17],
    [-0.9, 23.5],
    [3.9, 23.5],
  ]) {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(px, 1.1, pz);
    root.add(post);
  }

  const boatsGroup = new THREE.Group();
  boatsGroup.name = 'animated-boats';
  addSpriteBillboard(ctx, boatsGroup, '/sprites/scenes/galilee_boat.webp', 15.5, 15.5, -6, 0.2, 24, 0.42);
  addSpriteBillboard(ctx, boatsGroup, '/sprites/scenes/galilee_boat.webp', 11.5, 11.5, 11, 0.2, 31, 0.4);
  root.add(boatsGroup);

  addOliveTrees(ctx, root, [
    [-21, -17, 1.15],
    [22, -14, 1.08],
    [6, -22, 1.18],
    [-16, -5, 0.92],
    [13, -4, 0.9],
  ]);

  return root;
}

export function buildJabbokCh33Anchor(ctx: AnchorBuildContext): THREE.Group {
  const root = new THREE.Group();
  const rand = seededRand(3302);

  addBlendedGroundPad(ctx, root, 72, 44, 0, 2, 0.34);
  addSpriteBillboard(ctx, root, '/sprites/jacob_esau_embrace_hd.webp', 6.4, 6.4, 0, 0, 2, 0.45);

  addSpriteBillboard(ctx, root, '/sprites/matriarch.webp', 6.0, 6.0, -16, 0, -4, 0.44);
  addSpriteBillboard(ctx, root, '/sprites/matriarch.webp', 6.0, 6.0, -13, 0, -11, 0.44);
  addSpriteBillboard(ctx, root, '/sprites/townswoman.webp', 4.4, 4.4, -20, 0, -6, 0.38);
  addSpriteBillboard(ctx, root, '/sprites/townswoman.webp', 4.3, 4.3, -17, 0, -13, 0.38);
  addSpriteBillboard(ctx, root, '/sprites/townswoman.webp', 4.4, 4.4, -22, 0, -2, 0.38);
  addSpriteBillboard(ctx, root, '/sprites/townswoman.webp', 4.3, 4.3, -19, 0, -10, 0.38);

  addSpriteBillboard(ctx, root, '/sprites/matriarch.webp', 6.1, 6.1, -30, 0, -12, 0.44);
  for (const [cx, cz] of [
    [-34, -8],
    [-35, -14],
    [-31, -18],
    [-38, -11],
    [-37, -17],
    [-33, -21],
  ]) {
    addSpriteBillboard(ctx, root, '/sprites/patriarch.webp', 5.4, 5.4, cx, 0, cz, 0.4);
  }

  addSpriteBillboard(ctx, root, '/sprites/matriarch.webp', 6.1, 6.1, -46, 0, -20, 0.44);
  addSpriteBillboard(ctx, root, '/sprites/townswoman.webp', 4.1, 4.1, -49, 0, -22, 0.36);

  const scatterInEllipse = (
    cx: number,
    cz: number,
    rx: number,
    rz: number,
    count: number,
    minScale = 0.88,
    scaleSpan = 0.2,
  ) => {
    const out: Array<{ x: number; y: number; z: number; sx: number; sy: number }> = [];
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const rad = Math.sqrt(rand());
      const sc = minScale + rand() * scaleSpan;
      out.push({
        x: cx + Math.cos(a) * rx * rad,
        y: 0,
        z: cz + Math.sin(a) * rz * rad,
        sx: sc,
        sy: sc,
      });
    }
    return out;
  };

  const giftGoats = scatterInEllipse(-20, 24, 15, 9.5, 220, 0.86, 0.24);
  addSpriteBillboard(ctx, root, '/sprites/clansman.webp', 5.6, 5.6, -4, 0, 24, 0.42);

  const giftSheep = scatterInEllipse(-54, 24, 15, 9.5, 220, 0.86, 0.24);
  addSpriteBillboard(ctx, root, '/sprites/clansman.webp', 5.6, 5.6, -37, 0, 24, 0.42);

  const giftCamels: Array<{ x: number; y: number; z: number; sx: number; sy: number }> = [];
  for (let i = 0; i < 30; i++) {
    const a = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand());
    const mx = -82 + Math.cos(a) * 11 * rad;
    const mz = 24 + Math.sin(a) * 7.5 * rad;
    const msc = 0.92 + rand() * 0.16;
    giftCamels.push({ x: mx, y: 0, z: mz, sx: msc, sy: msc });
    giftCamels.push({
      x: mx - 1.6 - rand() * 0.8,
      y: 0,
      z: mz + (rand() - 0.5) * 1.4,
      sx: 0.56,
      sy: 0.56,
    });
  }
  addSpriteBillboard(ctx, root, '/sprites/clansman.webp', 5.6, 5.6, -69, 0, 24, 0.42);

  const giftCattle = scatterInEllipse(-106, 24, 12, 8, 50, 0.9, 0.2);
  addSpriteBillboard(ctx, root, '/sprites/clansman.webp', 5.6, 5.6, -93, 0, 24, 0.42);

  const giftDonkeys = [
    ...scatterInEllipse(-128, 24, 9, 6.5, 20, 0.92, 0.14),
    ...scatterInEllipse(-130, 25, 8, 5.5, 10, 0.64, 0.1),
  ];
  addSpriteBillboard(ctx, root, '/sprites/clansman.webp', 5.6, 5.6, -118, 0, 24, 0.42);

  const ownSheep = [
    ...scatterInEllipse(-202, -16, 22, 12, 240, 0.86, 0.24),
    ...scatterInEllipse(-246, -24, 21, 12, 220, 0.86, 0.24),
  ];
  const ownCattle = scatterInEllipse(-174, -36, 18, 10, 100, 0.88, 0.22);
  const ownCamels = scatterInEllipse(-224, -48, 18, 9, 60, 0.9, 0.2);
  const ownDonkeys = scatterInEllipse(-180, -10, 15, 8, 60, 0.88, 0.2);

  addInstancedSpriteCrowd(ctx, root, '/sprites/sheep.webp', 3.0, 3.0, [
    ...giftGoats,
    ...giftSheep,
    ...ownSheep,
  ]);
  addInstancedSpriteCrowd(ctx, root, '/sprites/cattle.webp', 4.6, 4.6, [
    ...giftCattle,
    ...ownCattle,
  ]);
  addInstancedSpriteCrowd(ctx, root, '/sprites/camel.webp', 6.0, 6.0, [
    ...giftCamels,
    ...ownCamels,
  ]);
  addInstancedSpriteCrowd(ctx, root, '/sprites/donkey.webp', 4.1, 4.1, [
    ...giftDonkeys,
    ...ownDonkeys,
  ]);

  addSpriteBillboard(ctx, root, '/sprites/shepherd_dog.webp', 3.2, 3.2, -16, 0, 12, 0.36);
  addSpriteBillboard(ctx, root, '/sprites/shepherd_dog.webp', 3.2, 3.2, -168, 0, -14, 0.36);

  const hunters: Array<{ x: number; y: number; z: number; sx: number; sy: number }> = [];
  const retainers: Array<{ x: number; y: number; z: number; sx: number; sy: number }> = [];
  const depthCols = 25;
  const rankWidth = 16;
  for (let d = 0; d < depthCols; d++) {
    for (let w = 0; w < rankWidth; w++) {
      const lateral = (w / (rankWidth - 1) - 0.5) * 2;
      const dist = 20 + d * 3.9;
      const dirX = 0.96;
      const dirZ = -0.22;
      const perpX = -dirZ;
      const perpZ = dirX;
      const spread = 24 + d * 0.55;
      const x = dist * dirX + lateral * spread * perpX + (rand() - 0.5) * 3.2;
      const z = 2 + dist * dirZ + lateral * spread * perpZ + (rand() - 0.5) * 2.8;
      const sc = 0.94 + rand() * 0.12;
      const item = { x, y: 0, z, sx: -sc, sy: sc };
      if ((d + w) % 3 !== 0 && hunters.length < 260) {
        hunters.push(item);
      } else {
        retainers.push(item);
      }
    }
  }
  addInstancedSpriteCrowd(ctx, root, '/sprites/esau.webp', 5.8, 5.8, hunters);
  addInstancedSpriteCrowd(ctx, root, '/sprites/clansman.webp', 5.8, 5.8, retainers);

  return root;
}

export function buildJerusalemTempleAnchor(ctx: AnchorBuildContext): THREE.Group {
  const root = new THREE.Group();
  addBlendedGroundPad(ctx, root, 70, 58, 0, 2, 0.68);

  const matShade = new THREE.MeshStandardMaterial({
    color: ctx.palette.limestoneShade,
    roughness: 0.84,
  });
  const platform = new THREE.Mesh(new THREE.BoxGeometry(44, 3.2, 28), matShade);
  platform.position.set(0, 1.6, 0);
  root.add(platform);

  addSpriteBillboard(ctx, root, '/sprites/world/solomon_temple.webp', 36, 36, 0, 3.2, -4, 0.56);
  addSpriteBillboard(ctx, root, '/sprites/scenes/kingdom_ark_priests.webp', 14, 14, 2, 3.2, 11, 0.5);
  addSpriteBillboard(ctx, root, '/sprites/genesis/salem_moriah_city.webp', 20, 20, -24, 0, 14, 0.56);

  return root;
}

export function buildSinaiAnchor(ctx: AnchorBuildContext): THREE.Group {
  const root = new THREE.Group();
  addBlendedGroundPad(ctx, root, 72, 56, 0, 0, 0.62);

  addSpriteBillboard(ctx, root, '/sprites/world/sinai_tabernacle.webp', 32, 32, 0, 0, -4, 0.58);
  addSpriteBillboard(ctx, root, '/sprites/scenes/exodus_moses.webp', 12, 12, -10, 0, 12, 0.48);
  addSpriteBillboard(ctx, root, '/sprites/scenes/exodus_covenant_altar.webp', 12, 12, 11, 0, 11, 0.52);
  addSpriteBillboard(ctx, root, '/sprites/nomad_tent_black.webp', 15, 15, -24, 0, -12, 0.54);
  addSpriteBillboard(ctx, root, '/sprites/nomad_tent_black.webp', 15, 15, 24, 0, -10, 0.54);

  return root;
}

export function buildAthensAnchor(ctx: AnchorBuildContext): THREE.Group {
  const root = new THREE.Group();
  addBlendedGroundPad(ctx, root, 66, 52, 0, 0, 0.65);

  addSpriteBillboard(ctx, root, '/sprites/world/athens_parthenon.webp', 34, 34, 8, 0, -14, 0.56);
  addSpriteBillboard(ctx, root, '/sprites/scenes/athens_paul.webp', 12, 12, -8, 0, 8, 0.48);
  addSpriteBillboard(ctx, root, '/sprites/scenes/athens_philosophers.webp', 14, 14, 10, 0, 11, 0.5);
  addSpriteBillboard(ctx, root, '/sprites/scenes/athens_unknown_god_altar.webp', 10, 10, -17, 0, -1, 0.5);

  return root;
}

export function buildPatmosAnchor(ctx: AnchorBuildContext): THREE.Group {
  const root = new THREE.Group();
  addBlendedGroundPad(ctx, root, 44, 36, 0, 0, 0.55);

  // 拔摩岛仅为使徒约翰被放逐的荒僻岩石小岛；七教会位于小亚细亚本土而非岛上，室外只留启示录石洞与耐旱橄榄树
  addSpriteBillboard(ctx, root, '/sprites/scenes/patmos_grotto.webp', 24, 24, -4, 0, -3, 0.55);
  addOliveTrees(ctx, root, [
    [-18, 6, 0.85],
    [14, -6, 0.8],
  ]);

  return root;
}

export function buildCalvaryAnchor(ctx: AnchorBuildContext): THREE.Group {
  const root = new THREE.Group();
  addBlendedGroundPad(ctx, root, 56, 46, 0, 0, 0.65);

  addSpriteBillboard(ctx, root, '/sprites/scenes/calvary_golgotha_cross.webp', 22, 22, -8, 0, -6, 0.52);
  addSpriteBillboard(ctx, root, '/sprites/scenes/calvary_empty_tomb.webp', 18, 18, 13, 0, 7, 0.54);
  addOliveTrees(ctx, root, [
    [-18, 8, 0.95],
    [19, -9, 1.05],
  ]);

  return root;
}

export function buildCarmelAnchor(ctx: AnchorBuildContext): THREE.Group {
  const root = new THREE.Group();
  addBlendedGroundPad(ctx, root, 60, 48, 0, 0, 0.65);

  addSpriteBillboard(ctx, root, '/sprites/scenes/carmel_twelve_stone_altar.webp', 22, 22, 6, 0, -4, 0.56);
  addSpriteBillboard(ctx, root, '/sprites/scenes/carmel_elijah_praying.webp', 13, 13, -11, 0, 6, 0.48);
  addOliveTrees(ctx, root, [
    [-19, -11, 1.1],
    [18, 9, 0.95],
  ]);

  return root;
}

export function buildAraratArkAnchor(ctx: AnchorBuildContext): THREE.Group {
  const root = new THREE.Group();
  addBlendedGroundPad(ctx, root, 76, 56, 0, 0, 0.62);

  // 方舟由本章布景（sceneKinds 的 ark）摆出，地标不再自带一只，免得同屏两只
  addSpriteBillboard(ctx, root, '/sprites/stone_altar.webp', 12, 12, 20, 0, 12, 0.52);

  return root;
}
