import type { MiniDioramaRenderer } from '../MiniDioramaRenderer';
import * as THREE from 'three';
import type { ChapterCartridge } from '../../cartridges/types';
import { resolvePersonSprite } from '../../data/personAssets';
import { SCENE_SCALE } from './sceneScale';

/** 从 MiniDioramaRenderer 原样搬出的方法（this 为 MiniDioramaRenderer 实例） */

export function buildGalileeScene(this: MiniDioramaRenderer, cartridge: ChapterCartridge): void {
  const terrainGeo = new THREE.PlaneGeometry(78, 78, 108, 108);
  terrainGeo.rotateX(-Math.PI * 0.5);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = this.sampleGalileeHeight(x, z);
    pos.setY(i, y);

    if (y < -0.15) {
      c.copy(this.palette.waterDeep).lerp(this.palette.rockBasalt, 0.35);
    } else if (y < 0.55) {
      c.copy(this.palette.rockBasalt).lerp(this.palette.rockSand, 0.42);
    } else if (y < 2.2) {
      c.copy(this.palette.reed).lerp(this.palette.rockSand, 0.25);
    } else {
      c.copy(this.palette.lush).lerp(this.palette.reed, Math.min(1, (y - 2.2) / 3.8));
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  this.rootGroup.add(terrainMesh);
  this.disposables.push(terrainGeo, terrainMat);

  this.createWaterPlane(76, 0.04, 'galilee');

  // 迦百农黑玄武岩石码头低矮石堤（贴水砌筑的玄武岩方石块，绝不突兀浮块）
  const pierMat = new THREE.MeshLambertMaterial({ color: this.palette.rockDeep });
  const stoneSizes: Array<[number, number, number, number, number]> = [
    [-8.4, -4.6, 1.3, 0.24, 1.15],
    [-7.4, -3.9, 1.25, 0.2, 1.05],
    [-6.5, -3.2, 1.15, 0.16, 0.95],
  ];
  for (const [px, pz, sw, sh, sd] of stoneSizes) {
    const g = new THREE.BoxGeometry(sw, sh, sd);
    const m = new THREE.Mesh(g, pierMat);
    m.position.set(px, 0.08, pz);
    m.rotation.y = -0.68;
    this.rootGroup.add(m);
    this.disposables.push(g);
  }
  this.disposables.push(pierMat);

  // 严格体量比例对比：宏伟迦百农石砌会堂 (9.6) > 两栋渔夫黑石屋 (5.35) > 侧翼小石屋 (3.85) > 8m 考古木渔舟 (4.35) > 人物立牌 (2.45)
  const basaltVillage = this.loadGroundedSprite(
    '/sprites/scenes/capernaum_basalt.webp',
    SCENE_SCALE.houseCluster,
    SCENE_SCALE.houseCluster,
  );
  basaltVillage.position.set(-10.8, this.sampleGalileeHeight(-10.8, -7.0) - 0.1, -7.0);
  this.rootGroup.add(basaltVillage);

  const synagogue = this.loadGroundedSprite(
    '/sprites/scenes/capernaum_synagogue_clean.webp',
    SCENE_SCALE.civicHall + 0.4,
    SCENE_SCALE.civicHall + 0.4,
  );
  synagogue.position.set(-15.4, this.sampleGalileeHeight(-15.4, -12.6) - 0.12, -12.6);
  this.rootGroup.add(synagogue);

  const teacherGroup = this.loadGroundedSprite(
    '/sprites/scenes/galilee_teacher.webp',
    SCENE_SCALE.humanTrio,
    SCENE_SCALE.humanTrio,
    'galilee_teacher',
    0.48,
  );
  teacherGroup.position.set(-8.9, this.sampleGalileeHeight(-8.9, -5.8), -5.8);
  this.rootGroup.add(teacherGroup);

  const sideHut = this.loadGroundedSprite(
    '/sprites/scenes/capernaum_basalt.webp',
    SCENE_SCALE.houseSmall,
    SCENE_SCALE.houseSmall,
  );
  sideHut.position.set(-16.8, this.sampleGalileeHeight(-16.8, -5.0) - 0.1, -5.0);
  this.rootGroup.add(sideHut);

  // 迦百农岸边加利利渔夫立牌（太 4:18-22）
  const fishermanSprite = resolvePersonSprite('galilee_fisherman', 'stage4_galilee_first_century', {
    fallbackRole: 'clansman',
  }).spriteUrl;
  const fishermanHolder = this.loadGroundedSprite(
    fishermanSprite,
    SCENE_SCALE.humanSingle,
    SCENE_SCALE.humanSingle,
    'galilee_fisherman',
    0.44,
  );
  fishermanHolder.position.set(-13.8, this.sampleGalileeHeight(-13.8, -3.2), -3.2);
  this.rootGroup.add(fishermanHolder);

  this.boatCurve = this.addGroundTrail(cartridge.jacobRoutePoints, 0.08, true);
  this.boatHolder = this.loadGroundedSprite(
    '/sprites/scenes/galilee_boat.webp',
    SCENE_SCALE.boatMigdal,
    SCENE_SCALE.boatMigdal,
    'galilee_boat',
    0.46,
  );
  this.boatProgress = 0.08;
  this.targetBoatProgress = 0.08;
  const startPt = this.boatCurve.getPointAt(this.boatProgress);
  this.boatHolder.position.set(startPt.x, 0.12, startPt.z);
  this.rootGroup.add(this.boatHolder);

  this.addOliveGrove([
    [-3.8, -15.4, 1.15],
    [-0.4, -17.8, 1.25],
    [2.6, -15.2, 0.96],
    [-6.5, -14.2, 1.08],
    [-13.5, -15.6, 1.12],
    [-18.2, -10.8, 1.0],
    [-9.2, -11.4, 0.88],
    [-4.6, -11.6, 0.92],
    [4.5, -18.6, 1.18],
    [-14.6, -2.5, 0.85],
  ]);
}

export function buildAthensScene(this: MiniDioramaRenderer, cartridge: ChapterCartridge): void {
  const terrainGeo = new THREE.PlaneGeometry(78, 78, 112, 112);
  terrainGeo.rotateX(-Math.PI * 0.5);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = this.sampleAthensHeight(x, z);
    pos.setY(i, y);

    if (y > 5.4) {
      c.copy(this.palette.altarStone).lerp(this.palette.rockCrest, 0.35);
    } else if (y > 2.4) {
      c.copy(this.palette.altarStone).lerp(this.palette.rockSand, 0.38);
    } else if (y > 0.95) {
      c.copy(this.palette.rockSand).lerp(this.palette.reed, 0.42);
    } else {
      c.copy(this.palette.rockCrest).lerp(this.palette.rockSand, 0.52);
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  this.rootGroup.add(terrainMesh);
  this.disposables.push(terrainGeo, terrainMat);

  const stepMat = new THREE.MeshLambertMaterial({ color: this.palette.altarStone });
  for (let s = 0; s < 8; s++) {
    const t = s / 7;
    const sx = THREE.MathUtils.lerp(-6.8, -3.2, t);
    const sz = THREE.MathUtils.lerp(-7.2, -3.4, t);
    const sy = this.sampleAthensHeight(sx, sz);
    const stepGeo = new THREE.BoxGeometry(2.1, 0.28, 0.65);
    const step = new THREE.Mesh(stepGeo, stepMat);
    step.position.set(sx, sy + 0.08, sz);
    step.rotation.y = Math.PI * 0.25;
    this.rootGroup.add(step);
    this.disposables.push(stepGeo);
  }
  this.disposables.push(stepMat);

  // 雅典卫城帕特农神庙（8.2x 史诗级古典奇观体量！）> 古市集彩色柱廊 (4.6x) > 亚略巴古石坛 > 保罗 (1.0x) 与哲士 (1.4x)
  const parthenon = this.loadGroundedSprite(
    '/sprites/world/athens_parthenon.webp',
    SCENE_SCALE.parthenonWonder,
    SCENE_SCALE.parthenonWonder,
  );
  parthenon.position.set(12.6, this.sampleAthensHeight(12.6, 9.8) - 0.2, 9.8);
  this.rootGroup.add(parthenon);

  const agoraStoa = this.loadGroundedSprite(
    '/sprites/scenes/athens_stoa_altar.webp',
    SCENE_SCALE.civicHall,
    SCENE_SCALE.civicHall,
  );
  agoraStoa.position.set(-11.5, this.sampleAthensHeight(-11.5, -11.8) - 0.14, -11.8);
  this.rootGroup.add(agoraStoa);

  // 亚略巴古大理石岩丘古凿议事石阶与讲台（重现战神山议会现场）
  const areopagusCouncil = this.loadGroundedSprite(
    '/sprites/scenes/athens_areopagus_council.webp',
    6.4,
    6.4,
    'areopagus_hill',
    0.48,
  );
  areopagusCouncil.position.set(-1.2, this.sampleAthensHeight(-1.2, -1.0) - 0.16, -1.0);
  this.rootGroup.add(areopagusCouncil);

  // 「未识之神（ΑΓΝΩΣΤΩ ΘΕΩ）」古典彭忒利孔白大理石祭坛碑铭（高清 HD-2D 资产）
  const ax = 3.4;
  const az = -3.2;
  const ay = this.sampleAthensHeight(ax, az);
  const unknownGodAltar = this.loadGroundedSprite(
    '/sprites/scenes/athens_unknown_god_altar.webp',
    2.85,
    2.85,
    'unknown_god_altar',
    0.56,
  );
  unknownGodAltar.position.set(ax, ay - 0.06, az);
  this.rootGroup.add(unknownGodAltar);

  const ringGeo = new THREE.RingGeometry(0.96, 1.32, 36);
  ringGeo.rotateX(-Math.PI * 0.5);
  const ringMat = new THREE.MeshBasicMaterial({
    color: this.palette.trailActive,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });
  this.altarGlowRing = new THREE.Mesh(ringGeo, ringMat);
  this.altarGlowRing.position.set(ax, ay + 0.06, az);
  this.rootGroup.add(this.altarGlowRing);
  this.disposables.push(ringGeo, ringMat);

  this.paulCurve = this.addGroundTrail(cartridge.jacobRoutePoints, 0.12);
  const paulSprite = resolvePersonSprite('paul', 'stage5_greco_roman_acts', {
    lifeStage: 'prime',
  }).spriteUrl;
  this.paulHolder = this.loadGroundedSprite(
    paulSprite,
    SCENE_SCALE.humanSingle,
    SCENE_SCALE.humanSingle,
    'athens_paul',
    0.46,
  );
  this.paulProgress = 0.65;
  const paulPt = this.paulCurve.getPointAt(this.paulProgress);
  this.paulHolder.position.set(paulPt.x, this.sampleAthensHeight(paulPt.x, paulPt.z), paulPt.z);
  this.rootGroup.add(this.paulHolder);

  const philosophers = this.loadGroundedSprite(
    '/sprites/scenes/athens_philosophers.webp',
    SCENE_SCALE.humanQuartet,
    SCENE_SCALE.humanQuartet,
    'athens_philosophers',
    0.5,
  );
  philosophers.position.set(1.6, this.sampleAthensHeight(1.6, 0.4), 0.4);
  this.rootGroup.add(philosophers);

  this.addOliveGrove([
    [-16.2, -7.8, 1.12],
    [-7.4, -16.2, 1.06],
    [-4.5, -13.4, 0.92],
    [-8.2, 2.2, 1.15],
    [-5.4, 6.8, 1.02],
    [4.2, -10.5, 1.18],
    [7.8, -5.6, 0.96],
    [1.8, 9.6, 1.14],
    [5.6, 14.2, 1.08],
    [18.8, -2.4, 1.2],
  ]);
}

export function buildPatmosScene(this: MiniDioramaRenderer, cartridge: ChapterCartridge): void {
  const terrainGeo = new THREE.PlaneGeometry(78, 78, 108, 108);
  terrainGeo.rotateX(-Math.PI * 0.5);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = this.samplePatmosHeight(x, z);
    pos.setY(i, y);

    if (y < 0.05) {
      c.copy(this.palette.waterDeep);
    } else if (y < 1.2) {
      c.copy(this.palette.rockBasalt).lerp(this.palette.rockSand, 0.36);
    } else {
      c.copy(this.palette.altarStone).lerp(this.palette.rockSand, 0.48);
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

  this.createWaterPlane(82, 0.02, 'open');

  const grotto = this.loadGroundedSprite(
    '/sprites/scenes/patmos_grotto.webp',
    SCENE_SCALE.patmosGrotto,
    SCENE_SCALE.patmosGrotto,
  );
  grotto.position.set(-6.5, this.samplePatmosHeight(-6.5, -5.2) - 0.16, -5.2);
  this.rootGroup.add(grotto);

  const johnSprite = resolvePersonSprite('john', 'stage5_greco_roman_acts', {
    lifeStage: 'elder',
  }).spriteUrl;
  const john = this.loadGroundedSprite(
    johnSprite,
    SCENE_SCALE.humanSingle,
    SCENE_SCALE.humanSingle,
    'patmos_john',
    0.46,
  );
  john.position.set(-1.8, this.samplePatmosHeight(-1.8, -1.5), -1.5);
  this.rootGroup.add(john);

  this.addGroundTrail(cartridge.jacobRoutePoints, 0.12);

  // 启 1:12 七座金灯台弧阵（精工纯金灯台立牌 + 可点亮交互光焰）
  const flameGeo = new THREE.SphereGeometry(0.24, 12, 12);
  this.patmosFlameMeshes = [];

  for (let i = 0; i < 7; i++) {
    const ang = -1.25 + (i / 6) * 2.5;
    const lx = 5.4 + Math.cos(ang) * 3.1;
    const lz = -7.2 + Math.sin(ang) * 3.1;
    const ly = Math.max(0.25, this.samplePatmosHeight(lx, lz));

    const standSprite = this.loadGroundedSprite(
      '/sprites/scenes/patmos_lampstand.webp',
      2.25,
      2.25,
      'patmos_lampstands',
      0.45,
    );
    standSprite.position.set(lx, ly - 0.04, lz);
    this.rootGroup.add(standSprite);

    const flameMat = new THREE.MeshBasicMaterial({
      color: this.palette.sun.clone(),
      transparent: true,
      opacity: 0.32,
    });
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(lx, ly + 2.08, lz);
    this.patmosFlameMeshes.push(flame);
    this.disposables.push(flameMat);
    this.rootGroup.add(flame);
  }
  this.disposables.push(flameGeo);

  this.addOliveGrove([
    [-10.4, -1.8, 1.05],
    [-8.5, 2.2, 0.92],
    [-3.2, -9.2, 1.08],
    [-11.8, -7.8, 0.98],
  ]);
  this.accentPointLight.position.set(5.4, 5.8, -7.2);
}
