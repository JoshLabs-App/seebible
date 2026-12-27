/**
 * 全圣经多时代 3D 微缩实景渲染器（MiniDioramaRenderer）
 *
 * 覆盖从「创世之前」到「新约完成」的 6 座高考据交互 3D 现场（连同创 33 章共 7 大历史时代）：
 * 1. `creation` — 《创世记》1 章：严格受造时序第 0–6 日逐日演进（第 0 日渊面黑暗、第 1 日太初光零星辰陆地、第 2 日穹苍、第 3 日旱地草木、第 4 日日月星辰、第 5–6 日万物造齐）；
 * 2. `exodus`   — 《出埃及记》19 & 40 章：南西奈极旱红褐色花岗岩断崖与干涸砾石河谷、旷野会幕居中、十二支派黑山羊绒帐棚四方安营、摩西捧法版下山、白昼云柱 ⇄ 星夜火柱切换；
 * 3. `kingdom`  — 《列王纪上》8 章：摩利亚山所罗门圣殿高台、铜海祭坛、锡安大卫城南麓阶梯石城、四位利未祭司抬约柜上殿、荣光云彩充满圣殿互动；
 * 4. `galilee`  — 《马可福音》4 章 / 《马太福音》4–5 章：海拔 -212m 加利利海、迦百农黑玄武岩渔村与会堂、八福山坡、1986 考古形制古渔舟、狂风大浪 ⇄ 平静如镜切换；
 * 5. `athens`   — 《使徒行传》17 章：雅典古市集彩色柱廊、古凿石阶、亚略巴古大理石岩丘、「未识之神」方坛、156m 高巅雅典卫城帕特农神庙、保罗与希腊哲士立牌；
 * 6. `patmos`   — 《启示录》1 & 21 章：爱琴海拔摩火山岩海崖与启示录石洞、老约翰执笔书卷、七座纯金灯台弧阵、暮色 ⇄ 七灯点亮与新天新地破晓晨曦切换。
 *
 * 100% 读取 tokens.css 唯一设计令牌真源，零硬编码色值。
 */

import * as THREE from 'three';
import type { ChapterCartridge, SceneId } from '../cartridges/types';
import { type ExtraDioramaSceneId } from './ExtraDioramaScenes';

export type MiniDioramaKind = Exclude<SceneId, 'ch33' | 'ch27'>;

import { buildCreationScene as buildCreationSceneImpl, buildExodusScene as buildExodusSceneImpl, buildKingdomScene as buildKingdomSceneImpl } from './miniDiorama/scenesA';
import { buildGalileeScene as buildGalileeSceneImpl, buildAthensScene as buildAthensSceneImpl, buildPatmosScene as buildPatmosSceneImpl } from './miniDiorama/scenesB';
import { buildExtraScene as buildExtraSceneImpl, addOliveGrove as addOliveGroveImpl, createWaterPlane as createWaterPlaneImpl, update as updateImpl } from './miniDiorama/sceneHelpers';

export interface MiniDioramaPalette {
  skyTop: THREE.Color;
  fog: THREE.Color;
  sun: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  rockDeep: THREE.Color;
  rockBasalt: THREE.Color;
  rockOchre: THREE.Color;
  rockSand: THREE.Color;
  rockCrest: THREE.Color;
  lush: THREE.Color;
  reed: THREE.Color;
  waterDeep: THREE.Color;
  waterShallow: THREE.Color;
  waterFoam: THREE.Color;
  trailActive: THREE.Color;
  altarStone: THREE.Color;
  spriteTint: THREE.Color;
  cosmicAbyss: THREE.Color;
  cosmicAtmo: THREE.Color;
  cosmicGold: THREE.Color;
}

export class MiniDioramaRenderer {
  public readonly scene: THREE.Scene;
  public readonly interactiveTargets: THREE.Object3D[] = [];
  /** @internal */ activeKind: MiniDioramaKind = 'galilee';
  /** @internal */ palette: MiniDioramaPalette;
  /** @internal */ onReadyRender?: () => void;

  /** @internal */ sunLight: THREE.DirectionalLight;
  /** @internal */ hemiLight: THREE.HemisphereLight;
  /** @internal */ accentPointLight: THREE.PointLight;
  /** @internal */ rootGroup = new THREE.Group();
  /** @internal */ billboardHolders: THREE.Object3D[] = [];
  /** @internal */ disposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture> = [];

  // ── 1. 创世记 1 章：第 0..6 日严格受造时序组件 ──
  /** @internal */ creationDay = 0;
  /** @internal */ creationLandGroup: THREE.Group | null = null;
  /** @internal */ creationFloraGroup: THREE.Group | null = null;
  /** @internal */ creationLuminariesGroup: THREE.Group | null = null;
  /** @internal */ creationBirdsGroup: THREE.Group | null = null;
  /** @internal */ creationFirstLightMesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial> | null =
    null;

  // ── 2. 出埃及西奈旷野：摩西下山 + 昼间云柱 ⇄ 夜间火柱 ──
  /** @internal */ exodusNightFire = false;
  /** @internal */ exodusFireBlend = 0;
  /** @internal */ mosesHolder: THREE.Group | null = null;
  /** @internal */ mosesCurve: THREE.CatmullRomCurve3 | null = null;
  /** @internal */ mosesProgress = 0.35;
  /** @internal */ pillarMeshes: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>[] = [];

  // ── 3. 王国所罗门圣殿：祭司抬约柜 + 荣光云彩充满圣殿 ──
  /** @internal */ templeGloryOn = false;
  /** @internal */ templeGloryBlend = 0;
  /** @internal */ arkHolder: THREE.Group | null = null;
  /** @internal */ arkCurve: THREE.CatmullRomCurve3 | null = null;
  /** @internal */ arkProgress = 0.35;
  /** @internal */ gloryCloudGroup: THREE.Group | null = null;

  // ── 4. 加利利海：动态风暴/平静水波 + 1986 古渔舟 ──
  /** @internal */ waterUniforms: {
    uTime: { value: number };
    uStorm: { value: number };
    uDeep: { value: THREE.Color };
    uShallow: { value: THREE.Color };
    uFoam: { value: THREE.Color };
  } | null = null;
  /** @internal */ boatHolder: THREE.Group | null = null;
  /** @internal */ boatCurve: THREE.CatmullRomCurve3 | null = null;
  /** @internal */ boatProgress = 0.08;
  /** @internal */ targetBoatProgress = 0.08;
  /** @internal */ stormIntensity = 0;
  /** @internal */ targetStormIntensity = 0;

  // ── 5. 雅典亚略巴古：保罗行进 + 未识之神石坛 ──
  /** @internal */ paulHolder: THREE.Group | null = null;
  /** @internal */ paulCurve: THREE.CatmullRomCurve3 | null = null;
  /** @internal */ paulProgress = 0.56;
  /** @internal */ altarGlowRing: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> | null = null;
  /** @internal */ altarFocusActive = false;

  // ── 6. 拔摩海岛启示录：七金灯台与新天新地破晓晨光 ──
  /** @internal */ patmosLampsLit = false;
  /** @internal */ patmosDawnBlend = 0;
  /** @internal */ extraSceneUpdater: ((elapsedSec: number) => void) | null = null;
  /** @internal */ patmosFlameMeshes: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>[] = [];

  /** @internal */ readonly texLoader = new THREE.TextureLoader();
  /** @internal */ readonly shadowBlobTex: THREE.CanvasTexture;

  constructor(palette: MiniDioramaPalette, onReadyRender?: () => void) {
    this.palette = palette;
    this.onReadyRender = onReadyRender;

    const cs = getComputedStyle(document.documentElement);
    const sc = document.createElement('canvas');
    sc.width = 64;
    sc.height = 64;
    const sctx = sc.getContext('2d')!;
    const grad = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, cs.getPropertyValue('--world-shadow-core').trim());
    grad.addColorStop(0.55, cs.getPropertyValue('--world-shadow-mid').trim());
    grad.addColorStop(1, cs.getPropertyValue('--world-shadow-edge').trim());
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 64, 64);
    this.shadowBlobTex = new THREE.CanvasTexture(sc);

    this.scene = new THREE.Scene();
    this.scene.background = palette.skyTop.clone();
    this.scene.fog = new THREE.FogExp2(palette.fog.getHex(), 0.009);

    this.hemiLight = new THREE.HemisphereLight(
      palette.hemiSky.getHex(),
      palette.hemiGround.getHex(),
      1.18,
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(palette.sun.getHex(), 1.65);
    this.sunLight.position.set(22, 26, 16);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 96;
    this.sunLight.shadow.camera.left = -32;
    this.sunLight.shadow.camera.right = 32;
    this.sunLight.shadow.camera.top = 32;
    this.sunLight.shadow.camera.bottom = -32;
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight);

    this.accentPointLight = new THREE.PointLight(palette.cosmicGold.getHex(), 0, 34);
    this.scene.add(this.accentPointLight);

    this.scene.add(this.rootGroup);
  }

  public getSceneKind(): MiniDioramaKind {
    return this.activeKind;
  }

  public stepCreationDay(): number {
    this.creationDay = this.creationDay >= 6 ? 0 : this.creationDay + 1;
    return this.creationDay;
  }

  public setCreationDay(day: number): void {
    this.creationDay = Math.max(0, Math.min(6, Math.round(day)));
  }

  public toggleExodusPillar(): boolean {
    this.exodusNightFire = !this.exodusNightFire;
    return this.exodusNightFire;
  }

  public toggleTempleGlory(): boolean {
    this.templeGloryOn = !this.templeGloryOn;
    return this.templeGloryOn;
  }

  public toggleStormCalm(): boolean {
    this.targetStormIntensity = this.targetStormIntensity > 0.4 ? 0.0 : 1.0;
    return this.targetStormIntensity < 0.35;
  }

  public setStormIntensity(storm: number): void {
    this.targetStormIntensity = Math.max(0, Math.min(1, storm));
  }

  public stepSailBoat(): number {
    this.targetBoatProgress =
      this.targetBoatProgress >= 0.88 ? 0.08 : Math.min(0.95, this.targetBoatProgress + 0.28);
    return this.targetBoatProgress;
  }

  public toggleAltarFocus(): boolean {
    this.altarFocusActive = !this.altarFocusActive;
    return this.altarFocusActive;
  }

  public togglePatmosLamps(): boolean {
    this.patmosLampsLit = !this.patmosLampsLit;
    return this.patmosLampsLit;
  }

  public setRouteProgress(progress: number): void {
    const p = Math.max(0, Math.min(1, progress));
    this.targetBoatProgress = p;
    this.paulProgress = p;
    this.mosesProgress = p;
    this.arkProgress = p;

    if (this.activeKind === 'creation') {
      if (p < 0.1) this.creationDay = 0;
      else if (p < 0.28) this.creationDay = 1;
      else if (p < 0.48) this.creationDay = 2;
      else if (p < 0.68) this.creationDay = 3;
      else if (p < 0.88) this.creationDay = 4;
      else this.creationDay = 6;
    } else if (this.activeKind === 'exodus') {
      this.exodusNightFire = p >= 0.96;
    } else if (this.activeKind === 'kingdom') {
      this.templeGloryOn = p >= 0.9;
    } else if (this.activeKind === 'patmos') {
      this.patmosLampsLit = p >= 0.5;
    }
  }

  public refreshPalette(palette: MiniDioramaPalette): void {
    this.palette = palette;
    this.hemiLight.color.copy(palette.hemiSky);
    this.hemiLight.groundColor.copy(palette.hemiGround);
    this.sunLight.color.copy(palette.sun);
    if (this.waterUniforms) {
      this.waterUniforms.uDeep.value.copy(palette.waterDeep);
      this.waterUniforms.uShallow.value.copy(palette.waterShallow);
      this.waterUniforms.uFoam.value.copy(palette.waterFoam);
    }
  }

  public sampleElevation(wx: number, wz: number): number {
    switch (this.activeKind) {
      case 'creation':
        return this.sampleCreationLandHeight(wx, wz);
      case 'exodus':
        return this.sampleExodusHeight(wx, wz);
      case 'kingdom':
        return this.sampleKingdomHeight(wx, wz);
      case 'galilee':
        return this.sampleGalileeHeight(wx, wz);
      case 'athens':
        return this.sampleAthensHeight(wx, wz);
      case 'patmos':
        return this.samplePatmosHeight(wx, wz);
      case 'moriah':
        return this.sampleKingdomHeight(wx, wz);
      case 'carmel':
        return this.sampleGalileeHeight(wx, wz);
      case 'calvary':
        return this.sampleAthensHeight(wx, wz);
    }
  }

  /** @internal */ sampleCreationLandHeight(x: number, z: number): number {
    const r = Math.hypot(x - 1.5, z - 1.5);
    const island = Math.exp(-(r * r) / 145.0) * 3.9;
    const ridge = Math.sin(x * 0.22) * Math.cos(z * 0.2) * 0.55;
    return island + ridge - 1.0;
  }

  /** @internal */ sampleExodusHeight(x: number, z: number): number {
    // 南西奈拉哈砾石干谷（西南平坦 +0.35）向东北骤升为红褐色花岗岩西奈主峰（wx=10.5, wz=-11.5, +8.4）
    let h = 0.35 + Math.sin(x * 0.12 + z * 0.08) * 0.22;
    const dCamp = Math.hypot(x + 2.0, z - 3.5);
    if (dCamp < 14.0) {
      h = THREE.MathUtils.lerp(h, 0.32, Math.max(0, 1 - dCamp / 14.0) * 0.85);
    }
    const dPeak = Math.hypot((x - 11.2) * 0.78, (z + 12.0) * 0.86);
    h += Math.exp(-(dPeak * dPeak) / 105.0) * 8.2;
    const dRidge = Math.hypot((x - 19.0) * 0.65, (z + 2.0) * 0.7);
    h += Math.exp(-(dRidge * dRidge) / 130.0) * 4.8;
    const dWestCliff = Math.hypot((x + 20.0) * 0.7, (z + 14.0) * 0.75);
    h += Math.exp(-(dWestCliff * dWestCliff) / 120.0) * 3.8;
    return h;
  }

  /** @internal */ sampleKingdomHeight(x: number, z: number): number {
    // 真实耶路撒冷纵剖面：北巅摩利亚圣殿台地 (+4.2) -> 南脊大卫城 (+1.9) -> 东侧汲沦深谷 (-0.6)
    let h = 0.65 + Math.cos(x * 0.09) * 0.25;
    const dMoriah = Math.hypot((x - 4.2) * 0.85, (z + 6.2) * 0.92);
    h += (1 / (1 + Math.pow(dMoriah / 9.2, 4.2))) * 3.65;
    const dDavid = Math.hypot((x + 10.5) * 0.82, (z - 10.5) * 0.78);
    h += (1 / (1 + Math.pow(dDavid / 8.0, 3.2))) * 1.45;
    // 东侧汲沦溪谷
    const dKidron = Math.abs(x - 16.5);
    h -= Math.exp(-(dKidron * dKidron) / 28.0) * 1.4;
    return h;
  }

  /** @internal */ sampleGalileeHeight(x: number, z: number): number {
    const shoreAxis = -(x * 0.68 + z * 0.78);
    const waveShore = Math.sin(x * 0.14 - z * 0.11) * 1.8 + Math.cos(x * 0.09 + z * 0.12) * 1.1;
    const landMetric = shoreAxis + waveShore - 7.4;

    let h =
      landMetric > 0
        ? 0.28 + Math.pow(landMetric * 0.135, 1.32) * 3.1
        : Math.max(-2.6, landMetric * 0.24);

    const dBeat = Math.hypot(x + 2.0, z + 16.8);
    h += Math.exp(-(dBeat * dBeat) / 72.0) * 3.85;

    const dCap = Math.hypot(x + 12.8, z + 9.2);
    if (dCap < 7.2) {
      h = THREE.MathUtils.lerp(h, 0.95, Math.max(0, 1 - dCap / 7.2) * 0.55);
    }

    if (x > 19.5) {
      const golan = Math.max(0, (x - 19.5) * 0.32 + Math.sin(z * 0.16) * 0.7);
      h = Math.max(h, -0.6 + Math.pow(golan, 1.28) * 1.9);
    }
    return h;
  }

  /** @internal */ sampleAthensHeight(x: number, z: number): number {
    let h = 0.35 + Math.sin(x * 0.08) * Math.cos(z * 0.09) * 0.28;
    const dAgora = Math.hypot(x + 11.5, z + 11.8);
    if (dAgora < 9.5) {
      h = THREE.MathUtils.lerp(h, 0.42, Math.max(0, 1 - dAgora / 9.5) * 0.82);
    }
    const dAreo = Math.hypot((x + 0.2) * 0.88, (z + 1.4) * 1.05);
    h += (1 / (1 + Math.pow(dAreo / 6.2, 3.6))) * 2.85;
    const dAcro = Math.hypot((x - 13.0) * 0.82, (z - 10.2) * 0.94);
    h += (1 / (1 + Math.pow(dAcro / 8.8, 4.4))) * 6.85;
    const dBg = Math.hypot(x - 18.0, z + 18.0);
    h += Math.exp(-(dBg * dBg) / 95.0) * 3.1;
    return h;
  }

  /** @internal */ samplePatmosHeight(x: number, z: number): number {
    // 拔摩海岛西部与中部火山岩崖（+3.2），东侧陡落入爱琴海蔚蓝深水
    const dMain = Math.hypot((x + 4.8) * 0.85, (z + 3.2) * 0.9);
    const dProm = Math.hypot((x - 5.2) * 1.05, (z + 7.2) * 1.15);
    const rock =
      Math.exp(-(dMain * dMain) / 115.0) * 4.4 +
      Math.exp(-(dProm * dProm) / 56.0) * 2.9 +
      Math.sin(x * 0.25) * Math.cos(z * 0.22) * 0.32;
    return rock - 1.25;
  }

  public buildScene(kind: MiniDioramaKind, cartridge: ChapterCartridge): void {
    this.clearCurrent();
    this.activeKind = kind;
    this.scene.background = this.palette.skyTop.clone();
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.palette.fog);
      this.scene.fog.density = 0.009;
    }
    this.sunLight.intensity = 1.65;
    this.hemiLight.intensity = 1.18;
    this.accentPointLight.intensity = 0;

    switch (kind) {
      case 'creation':
        this.buildCreationScene();
        break;
      case 'exodus':
        this.buildExodusScene(cartridge);
        break;
      case 'kingdom':
        this.buildKingdomScene(cartridge);
        break;
      case 'galilee':
        this.buildGalileeScene(cartridge);
        break;
      case 'athens':
        this.buildAthensScene(cartridge);
        break;
      case 'patmos':
        this.buildPatmosScene(cartridge);
        break;
      case 'moriah':
      case 'carmel':
      case 'calvary':
        this.buildExtraScene(kind, cartridge);
        break;
    }
    this.onReadyRender?.();
  }

  /** @internal */ clearCurrent(): void {
    while (this.rootGroup.children.length > 0) {
      this.rootGroup.remove(this.rootGroup.children[0]);
    }
    this.billboardHolders.length = 0;
    this.interactiveTargets.length = 0;
    this.creationLandGroup = null;
    this.creationFloraGroup = null;
    this.creationLuminariesGroup = null;
    this.creationBirdsGroup = null;
    this.creationFirstLightMesh = null;
    this.mosesHolder = null;
    this.mosesCurve = null;
    this.pillarMeshes = [];
    this.arkHolder = null;
    this.arkCurve = null;
    this.gloryCloudGroup = null;
    this.waterUniforms = null;
    this.boatHolder = null;
    this.boatCurve = null;
    this.paulHolder = null;
    this.paulCurve = null;
    this.altarGlowRing = null;
    this.patmosFlameMeshes = [];
    this.extraSceneUpdater = null;
    this.stormIntensity = 0;
    this.targetStormIntensity = 0;
    this.exodusNightFire = false;
    this.exodusFireBlend = 0;
    this.templeGloryOn = false;
    this.templeGloryBlend = 0;
    this.altarFocusActive = false;
    this.patmosLampsLit = false;
    this.patmosDawnBlend = 0;
    this.creationDay = 0;

    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }

  /** @internal */ buildExtraScene(kind: ExtraDioramaSceneId, cartridge: ChapterCartridge): void { return buildExtraSceneImpl.call(this, kind, cartridge); }

  /** @internal */ loadGroundedSprite(
    url: string,
    width: number,
    height: number,
    actorId?: string,
    shadowScale = 0.56,
  ): THREE.Group {
    const holder = new THREE.Group();
    const cleanUrl = url.includes('/sprites/scenes/') ? `${url}?v=clean3` : url;
    const tex = this.texLoader.load(cleanUrl, () => this.onReadyRender?.());
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    this.disposables.push(tex);

    const geo = new THREE.PlaneGeometry(width, height);
    geo.translate(0, height * 0.5, 0);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.18,
      side: THREE.DoubleSide,
      color: this.palette.spriteTint.clone(),
    });
    const depthMat = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: tex,
      alphaTest: 0.35,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.customDepthMaterial = depthMat;
    if (actorId) {
      mesh.userData = { actorId };
      this.interactiveTargets.push(mesh);
    }
    this.disposables.push(geo, mat, depthMat);
    holder.add(mesh);

    // 真实引擎实时半透明接地接触阴影（由 Three.js 实时柔影 + 接触暗晕共同构成，精灵原图 100% 零自带阴影！）
    if (shadowScale > 0) {
      const shGeo = new THREE.PlaneGeometry(width * shadowScale, width * shadowScale * 0.42);
      shGeo.rotateX(-Math.PI * 0.5);
      const shMat = new THREE.MeshBasicMaterial({
        map: this.shadowBlobTex,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      });
      const shMesh = new THREE.Mesh(shGeo, shMat);
      shMesh.position.y = 0.05;
      holder.add(shMesh);
      this.disposables.push(shGeo, shMat);
    }

    this.billboardHolders.push(holder);
    return holder;
  }

  /** @internal */ addOliveGrove(spots: Array<[number, number, number]>, parent?: THREE.Object3D): void { return addOliveGroveImpl.call(this, spots, parent); }

  /** @internal */ addGroundTrail(
    points: readonly [number, number][],
    lift = 0.14,
    isWaterWake = false,
  ): THREE.CatmullRomCurve3 {
    const pts3 = points.map(
      ([x, z]) => new THREE.Vector3(x, Math.max(0.08, this.sampleElevation(x, z)) + lift, z),
    );
    const curve = new THREE.CatmullRomCurve3(pts3);
    const tubeGeo = new THREE.TubeGeometry(curve, 64, isWaterWake ? 0.1 : 0.16, 6, false);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: isWaterWake ? this.palette.waterFoam : this.palette.trailActive,
      transparent: true,
      opacity: isWaterWake ? 0.34 : 0.72,
    });
    const mesh = new THREE.Mesh(tubeGeo, tubeMat);
    this.rootGroup.add(mesh);
    this.disposables.push(tubeGeo, tubeMat);
    return curve;
  }

  /** @internal */ createWaterPlane(size: number, yPos: number, shoreSlopeMode: 'galilee' | 'open'): void { return createWaterPlaneImpl.call(this, size, yPos, shoreSlopeMode); }

  // ── 1. 创世之前至六日创造（严格受造时序，零超前！） ──
  /** @internal */ buildCreationScene(): void { return buildCreationSceneImpl.call(this); }

  // ── 2. 出埃及记 · 西奈山何烈旷野与会幕安营（极旱红褐花岗岩，绝无椰林绿洲！） ──
  /** @internal */ buildExodusScene(cartridge: ChapterCartridge): void { return buildExodusSceneImpl.call(this, cartridge); }

  // ── 3. 王国时代 · 耶路撒冷所罗门圣殿落成（摩利亚山高台 + 抬约柜 + 荣光云彩） ──
  /** @internal */ buildKingdomScene(cartridge: ChapterCartridge): void { return buildKingdomSceneImpl.call(this, cartridge); }

  // ── 4. 福音书 · 加利利海与迦百农（平静风浪 + 古渔舟） ──
  /** @internal */ buildGalileeScene(cartridge: ChapterCartridge): void { return buildGalileeSceneImpl.call(this, cartridge); }

  // ── 5. 使徒行传 · 雅典亚略巴古与帕特农神庙 ──
  /** @internal */ buildAthensScene(cartridge: ChapterCartridge): void { return buildAthensSceneImpl.call(this, cartridge); }

  // ── 6. 启示录 · 拔摩海岛岩崖石洞、老约翰与七座金灯台 ──
  /** @internal */ buildPatmosScene(cartridge: ChapterCartridge): void { return buildPatmosSceneImpl.call(this, cartridge); }

  public update(elapsedSec: number, dtSec: number, cameraTheta: number): void { return updateImpl.call(this, elapsedSec, dtSec, cameraTheta); }

  public dispose(): void {
    this.clearCurrent();
    this.shadowBlobTex.dispose();
  }
}
