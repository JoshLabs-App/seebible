import type { MiniDioramaRenderer } from '../MiniDioramaRenderer';
import * as THREE from 'three';
import type { ChapterCartridge } from '../../cartridges/types';
import { resolvePersonSprite } from '../../data/personAssets';
import { SCENE_SCALE } from './sceneScale';

/** 从 MiniDioramaRenderer 原样搬出的方法（this 为 MiniDioramaRenderer 实例） */

export function buildCreationScene(this: MiniDioramaRenderer): void {
  this.createWaterPlane(86, 0.0, 'open');

  // 第一日：纯太初圣光光晕球（创 1:3，独立于第四日太阳！）
  const lightGeo = new THREE.SphereGeometry(4.2, 24, 24);
  const lightMat = new THREE.MeshBasicMaterial({
    color: this.palette.sun.clone(),
    transparent: true,
    opacity: 0,
  });
  this.creationFirstLightMesh = new THREE.Mesh(lightGeo, lightMat);
  this.creationFirstLightMesh.position.set(-8, 12, -16);
  this.creationFirstLightMesh.userData = { actorId: 'creation_stage' };
  this.interactiveTargets.push(this.creationFirstLightMesh);
  this.rootGroup.add(this.creationFirstLightMesh);
  this.disposables.push(lightGeo, lightMat);

  // 第三日：旱地露出（第 0–2 日物理隐藏在水下，第 3 日优雅升起！）
  this.creationLandGroup = new THREE.Group();
  const landGeo = new THREE.PlaneGeometry(52, 52, 84, 84);
  landGeo.rotateX(-Math.PI * 0.5);
  const pos = landGeo.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  const col = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = this.sampleCreationLandHeight(x, z);
    pos.setY(i, y);
    if (y < 0.25) col.copy(this.palette.rockSand);
    else if (y < 1.8) col.copy(this.palette.reed);
    else col.copy(this.palette.lush);
    cols[i * 3] = col.r;
    cols[i * 3 + 1] = col.g;
    cols[i * 3 + 2] = col.b;
  }
  landGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  landGeo.computeVertexNormals();
  const landMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const landMesh = new THREE.Mesh(landGeo, landMat);
  landMesh.receiveShadow = true;
  landMesh.userData = { actorId: 'creation_stage' };
  this.interactiveTargets.push(landMesh);
  this.creationLandGroup.add(landMesh);
  this.creationLandGroup.visible = false;
  this.rootGroup.add(this.creationLandGroup);
  this.disposables.push(landGeo, landMat);

  // 第三日：原始自然青草果树（零人工农田！）
  this.creationFloraGroup = new THREE.Group();
  this.addOliveGrove(
    [
      [1.5, 1.5, 1.35],
      [-2.8, 3.2, 1.1],
      [4.8, -1.2, 1.2],
      [-1.2, -3.6, 1.05],
      [5.6, 4.4, 0.96],
      [-5.2, 0.6, 1.15],
      [0.4, 6.2, 0.92],
      [3.2, -5.0, 1.0],
      [-4.0, -4.8, 0.88],
      [7.4, 1.2, 0.94],
    ],
    this.creationFloraGroup,
  );
  this.creationFloraGroup.visible = false;
  this.rootGroup.add(this.creationFloraGroup);

  // 第四日：太阳、明月与 360 颗繁星（第 0–3 日严格 0 出现！）
  this.creationLuminariesGroup = new THREE.Group();
  const sunOrbGeo = new THREE.SphereGeometry(2.1, 24, 24);
  const sunOrbMat = new THREE.MeshBasicMaterial({ color: this.palette.cosmicGold });
  const sunOrb = new THREE.Mesh(sunOrbGeo, sunOrbMat);
  sunOrb.position.set(16, 17, -18);

  const moonOrbGeo = new THREE.SphereGeometry(1.15, 20, 20);
  const moonOrbMat = new THREE.MeshBasicMaterial({ color: this.palette.altarStone });
  const moonOrb = new THREE.Mesh(moonOrbGeo, moonOrbMat);
  moonOrb.position.set(-15, 14, -14);

  const starPos = new Float32Array(360 * 3);
  for (let i = 0; i < 360; i++) {
    const a = i * 2.399963;
    const r = 22 + (i % 19) * 1.4;
    const y = 9 + ((i * 7) % 18);
    starPos[i * 3] = Math.cos(a) * r;
    starPos[i * 3 + 1] = y;
    starPos[i * 3 + 2] = Math.sin(a) * r;
  }
  const starsGeo = new THREE.BufferGeometry();
  starsGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starsMat = new THREE.PointsMaterial({
    color: this.palette.sun,
    size: 0.42,
    transparent: true,
    opacity: 0.88,
  });
  const stars = new THREE.Points(starsGeo, starsMat);
  this.creationLuminariesGroup.add(sunOrb, moonOrb, stars);
  this.creationLuminariesGroup.visible = false;
  this.rootGroup.add(this.creationLuminariesGroup);
  this.disposables.push(sunOrbGeo, sunOrbMat, moonOrbGeo, moonOrbMat, starsGeo, starsMat);

  // 第五至六日：穹苍飞鸟环翔
  this.creationBirdsGroup = new THREE.Group();
  const birdGeo = new THREE.ConeGeometry(0.22, 0.72, 4);
  birdGeo.rotateX(Math.PI * 0.5);
  const birdMat = new THREE.MeshBasicMaterial({ color: this.palette.altarStone });
  for (let b = 0; b < 9; b++) {
    const bird = new THREE.Mesh(birdGeo, birdMat);
    const ang = (b / 9) * Math.PI * 2;
    bird.position.set(Math.cos(ang) * (5.5 + (b % 3) * 2.2), 5.6 + (b % 3) * 0.9, Math.sin(ang) * 6.5);
    bird.rotation.y = -ang;
    this.creationBirdsGroup.add(bird);
  }
  this.creationBirdsGroup.visible = false;
  this.rootGroup.add(this.creationBirdsGroup);
  this.disposables.push(birdGeo, birdMat);
}

export function buildExodusScene(this: MiniDioramaRenderer, cartridge: ChapterCartridge): void {
  const terrainGeo = new THREE.PlaneGeometry(82, 82, 112, 112);
  terrainGeo.rotateX(-Math.PI * 0.5);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = this.sampleExodusHeight(x, z);
    pos.setY(i, y);

    if (y > 4.2) {
      // 西奈主峰赤褐花岗岩断崖
      c.copy(this.palette.rockDeep).lerp(this.palette.rockBasalt, 0.45);
    } else if (y > 1.4) {
      c.copy(this.palette.rockBasalt).lerp(this.palette.rockOchre, 0.5);
    } else {
      // 干涸砾石河谷与荒漠沙砾
      c.copy(this.palette.rockOchre).lerp(this.palette.rockSand, 0.58);
    }
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  this.rootGroup.add(terrainMesh);
  this.disposables.push(terrainGeo, terrainMat);

  // 营心：旷野会幕完整 45m 圣幕院落（比周围黑帐棚大 5 倍，庄严居中！）
  const tabernacle = this.loadGroundedSprite(
    '/sprites/world/sinai_tabernacle.webp',
    SCENE_SCALE.tabernacleComplex,
    SCENE_SCALE.tabernacleComplex,
    'sinai_tabernacle',
  );
  tabernacle.position.set(-1.5, this.sampleExodusHeight(-1.5, 2.5) - 0.1, 2.5);
  this.rootGroup.add(tabernacle);

  // 十二支派普通黑山羊绒帐棚按东西南北四方拱卫会幕（自然民用小帐棚体量，与宏伟会幕拉开鲜明对比！）
  const campCoords: Array<[number, number, number]> = [
    [-11.5, 3.2, SCENE_SCALE.tribalTent],
    [-13.2, 7.6, SCENE_SCALE.tribalTent * 1.08],
    [-9.8, 10.2, SCENE_SCALE.tribalTent * 0.96],
    [-5.2, 12.2, SCENE_SCALE.tribalTent * 1.04],
    [0.6, 12.5, SCENE_SCALE.tribalTent],
    [6.4, 10.6, SCENE_SCALE.tribalTent * 1.05],
    [9.4, 5.2, SCENE_SCALE.tribalTent],
    [8.2, -0.4, SCENE_SCALE.tribalTent * 0.94],
    [-12.2, -3.5, SCENE_SCALE.tribalTent * 0.98],
    [-8.5, -7.2, SCENE_SCALE.tribalTent * 1.06],
    [-3.5, -8.5, SCENE_SCALE.tribalTent],
    [-14.8, 1.2, SCENE_SCALE.tribalTent * 0.92],
  ];
  for (const [tx, tz, sz] of campCoords) {
    const tent = this.loadGroundedSprite('/sprites/nomad_tent_black.webp', sz, sz);
    tent.position.set(tx, this.sampleExodusHeight(tx, tz) - 0.08, tz);
    this.rootGroup.add(tent);
  }

  // 出 24:4 山脚筑坛与十二根原石立柱（高清 HD-2D 圣经实景资产）
  const covenantAltar = this.loadGroundedSprite(
    '/sprites/scenes/exodus_covenant_altar.webp',
    5.2,
    5.2,
    'sinai_covenant_altar',
    0.5,
  );
  covenantAltar.position.set(4.2, this.sampleExodusHeight(4.2, -3.2) - 0.14, -3.2);
  this.rootGroup.add(covenantAltar);

  // 摩西捧两块法版下西奈山路径与立牌（严格单人基准比例 1.0x）
  this.mosesCurve = this.addGroundTrail(cartridge.jacobRoutePoints, 0.14);
  const mosesSprite = resolvePersonSprite('moses', 'stage3b_exodus_bronze', {
    lifeStage: 'prime',
  }).spriteUrl;
  this.mosesHolder = this.loadGroundedSprite(
    mosesSprite,
    SCENE_SCALE.humanSingle,
    SCENE_SCALE.humanSingle,
    'exodus_moses',
  );
  const mp = this.mosesCurve.getPointAt(0.5);
  this.mosesHolder.position.set(mp.x, this.sampleExodusHeight(mp.x, mp.z), mp.z);
  this.rootGroup.add(this.mosesHolder);

  // 会幕正上方昼间云柱 / 夜间火柱多层立体光柱
  this.pillarMeshes = [];
  for (let k = 0; k < 6; k++) {
    const rBot = 0.72 + k * 0.16;
    const rTop = 0.85 + k * 0.24;
    const cylGeo = new THREE.CylinderGeometry(rTop, rBot, 2.2, 16);
    const cylMat = new THREE.MeshLambertMaterial({
      color: this.palette.altarStone.clone(),
      emissive: this.palette.cosmicGold.clone(),
      emissiveIntensity: 0.08,
      transparent: true,
      opacity: 0.78 - k * 0.08,
    });
    const seg = new THREE.Mesh(cylGeo, cylMat);
    seg.position.set(-1.5, this.sampleExodusHeight(-1.5, 2.5) + 3.2 + k * 1.9, 2.5);
    seg.userData = { actorId: 'sinai_tabernacle' };
    this.interactiveTargets.push(seg);
    this.rootGroup.add(seg);
    this.pillarMeshes.push(seg);
    this.disposables.push(cylGeo, cylMat);
  }
  this.accentPointLight.position.set(-1.5, 8.5, 2.5);
}

export function buildKingdomScene(this: MiniDioramaRenderer, cartridge: ChapterCartridge): void {
  const terrainGeo = new THREE.PlaneGeometry(80, 80, 108, 108);
  terrainGeo.rotateX(-Math.PI * 0.5);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = this.sampleKingdomHeight(x, z);
    pos.setY(i, y);

    if (y > 3.5) {
      c.copy(this.palette.altarStone).lerp(this.palette.rockCrest, 0.45);
    } else if (y > 1.5) {
      c.copy(this.palette.rockSand).lerp(this.palette.rockCrest, 0.35);
    } else {
      c.copy(this.palette.reed).lerp(this.palette.rockSand, 0.45);
    }
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  this.rootGroup.add(terrainMesh);
  this.disposables.push(terrainGeo, terrainMat);

  // 圣殿山石砌台壁与登殿石阶
  const wallMat = new THREE.MeshLambertMaterial({ color: this.palette.altarStone });
  for (let s = 0; s < 8; s++) {
    const t = s / 7;
    const sx = THREE.MathUtils.lerp(-5.8, 1.5, t);
    const sz = THREE.MathUtils.lerp(5.8, -2.5, t);
    const stGeo = new THREE.BoxGeometry(2.6, 0.32, 0.8);
    const st = new THREE.Mesh(stGeo, wallMat);
    st.position.set(sx, this.sampleKingdomHeight(sx, sz) + 0.1, sz);
    st.rotation.y = Math.PI * 0.25;
    this.rootGroup.add(st);
    this.disposables.push(stGeo);
  }
  this.disposables.push(wallMat);

  // 摩利亚山所罗门第一圣殿（7.4x 史诗级王室圣殿体量，巍然俯瞰大卫城民居与祭司！）
  const temple = this.loadGroundedSprite(
    '/sprites/world/solomon_temple.webp',
    SCENE_SCALE.solomonTemple,
    SCENE_SCALE.solomonTemple,
    'solomon_temple',
  );
  temple.position.set(3.5, this.sampleKingdomHeight(3.5, -7.5) - 0.18, -7.5);
  this.rootGroup.add(temple);

  // 外院铜海（王上 7:23，与宏伟圣殿协调的巨型铸铜洗濯盆）
  const bronzeMat = new THREE.MeshLambertMaterial({ color: this.palette.rockOchre });
  const basinGeo = new THREE.CylinderGeometry(1.45, 1.05, 0.95, 20);
  const basin = new THREE.Mesh(basinGeo, bronzeMat);
  basin.position.set(10.2, this.sampleKingdomHeight(10.2, -1.5) + 0.48, -1.5);
  const waterDiskGeo = new THREE.CircleGeometry(1.32, 20);
  waterDiskGeo.rotateX(-Math.PI * 0.5);
  const waterDiskMat = new THREE.MeshBasicMaterial({ color: this.palette.waterShallow });
  const waterDisk = new THREE.Mesh(waterDiskGeo, waterDiskMat);
  waterDisk.position.set(10.2, this.sampleKingdomHeight(10.2, -1.5) + 0.98, -1.5);
  this.rootGroup.add(basin, waterDisk);
  this.disposables.push(bronzeMat, basinGeo, waterDiskGeo, waterDiskMat);

  // 南麓锡安大卫城石构古城与民居院落（明显低于圣殿近一半高度，主次层次分明！）
  const davidCity = this.loadGroundedSprite(
    '/sprites/genesis/salem_moriah_city.webp',
    SCENE_SCALE.cityQuarter,
    SCENE_SCALE.cityQuarter,
  );
  davidCity.position.set(-11.5, this.sampleKingdomHeight(-11.5, 11.2) - 0.15, 11.2);
  this.rootGroup.add(davidCity);
  const courtSide = this.loadGroundedSprite(
    '/sprites/genesis/mudbrick_courtyard.webp',
    SCENE_SCALE.houseSmall,
    SCENE_SCALE.houseSmall,
  );
  courtSide.position.set(-14.2, this.sampleKingdomHeight(-14.2, 4.8) - 0.12, 4.8);
  this.rootGroup.add(courtSide);

  // 利未祭司抬约柜步上圣殿石阶（人体比例衬托圣殿宏大柱门）
  this.arkCurve = this.addGroundTrail(cartridge.jacobRoutePoints, 0.14);
  this.arkHolder = this.loadGroundedSprite(
    '/sprites/scenes/kingdom_ark_priests.webp',
    SCENE_SCALE.arkProcession,
    SCENE_SCALE.arkProcession,
    'kingdom_ark',
  );
  const ap = this.arkCurve.getPointAt(0.45);
  this.arkHolder.position.set(ap.x, this.sampleKingdomHeight(ap.x, ap.z), ap.z);
  this.rootGroup.add(this.arkHolder);

  // 所罗门王与大祭司立于摩利亚圣殿高台铜海前（王上 8 章献殿祝祷）
  const solomonSprite = resolvePersonSprite('solomon', 'stage3c_iron_kingdom', {
    lifeStage: 'prime',
  }).spriteUrl;
  const solomonHolder = this.loadGroundedSprite(
    solomonSprite,
    SCENE_SCALE.humanSingle,
    SCENE_SCALE.humanSingle,
    'kingdom_solomon',
    0.46,
  );
  solomonHolder.position.set(7.4, this.sampleKingdomHeight(7.4, -2.6), -2.6);
  this.rootGroup.add(solomonHolder);

  const priestSprite = resolvePersonSprite('aaron', 'stage3b_exodus_bronze', {
    fallbackRole: 'priest',
  }).spriteUrl;
  const highPriestHolder = this.loadGroundedSprite(
    priestSprite,
    SCENE_SCALE.humanSingle,
    SCENE_SCALE.humanSingle,
    'kingdom_high_priest',
    0.46,
  );
  highPriestHolder.position.set(8.8, this.sampleKingdomHeight(8.8, -0.4), -0.4);
  this.rootGroup.add(highPriestHolder);

  // 荣光云彩群（王上 8:10–11，温暖柔和覆庇圣殿庭院）
  this.gloryCloudGroup = new THREE.Group();
  const cloudGeo = new THREE.DodecahedronGeometry(1.9, 1);
  const cloudMat = new THREE.MeshLambertMaterial({
    color: this.palette.sun.clone(),
    emissive: this.palette.cosmicGold.clone(),
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0,
  });
  const puffOffsets: Array<[number, number, number, number]> = [
    [3.5, 4.4, -7.2, 1.35],
    [0.8, 3.8, -5.6, 1.15],
    [6.4, 3.9, -6.4, 1.2],
    [4.2, 5.6, -8.4, 1.25],
    [2.2, 4.8, -9.2, 1.05],
    [5.5, 3.4, -4.2, 0.95],
  ];
  for (const [px, py, pz, s] of puffOffsets) {
    const puff = new THREE.Mesh(cloudGeo, cloudMat);
    puff.position.set(px, this.sampleKingdomHeight(px, pz) + py, pz);
    puff.scale.set(s * 1.35, s * 0.72, s * 1.25);
    this.gloryCloudGroup.add(puff);
  }
  this.rootGroup.add(this.gloryCloudGroup);
  this.disposables.push(cloudGeo, cloudMat);

  this.addOliveGrove([
    [18.5, -5.2, 1.18],
    [19.8, 1.4, 1.22],
    [17.6, 7.2, 1.05],
    [-5.6, -12.8, 1.12],
    [-10.2, -9.5, 1.0],
    [10.8, -14.2, 1.15],
  ]);
  this.accentPointLight.position.set(3.5, 10.5, -6.5);
}
