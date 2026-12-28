/**
 * 圣经世界八阶无极对数宇宙连续缩放总控系统（四路天体物理与全域地理仿真总装版）
 *
 * 统合四大高精度专项子渲染器：
 * 1. MiddleEastAtlasSystem + /dem/middle_east_full_hd.webp (2.5K, 8°E..68°E, 8°N..47°N 全区域大中东与四条圣经古道 + 32 处防重叠分级地标)
 * 2. 2K 全球卫星地形水深世界地图 (/dem/earth_marble.webp) + 瑞利大气辉光地球 + 月球公转轨道
 * 3. SolarRenderer (程序光球米粒组织；真实太阳贴图由飞行包 realTextures.ts 接上 + 边缘昏暗 + 丝状日冕与三维磁环日珥 + 木星大红斑与土星卡西尼环缝)
 * 4. MilkyWayRenderer (/cosmic/milky_way_disk.webp 七层体积暗尘埃吸收带 + 三维银心花生核球 + 55,000 颗分层恒星与球状星团 + 180 团电离氢造星云)
 * 5. DeepCosmosRenderer (本星系群四座星系 + 星系场 + 宇宙网丝状结构与空洞，最后收成一点微光)
 */

import * as THREE from 'three';
import type { BibleEraId } from '../data/bibleWorldTypes';
import type { CosmicBodyId } from '../data/cosmicScriptures';
import {
  MiddleEastAtlasSystem,
  type MiniSceneId,
  type PickedGlobeMonument,
  type WorldCivPinInput,
} from './cosmic/MiddleEastAtlasSystem';
import { ImperialTerritoryOverlay } from './cosmic/ImperialTerritoryOverlay';
import {
  ThematicMapOverlay,
  type ThematicLayerFlags,
} from './cosmic/ThematicMapOverlay';
import { CosmicPhysicsOverlay } from './cosmic/CosmicPhysicsOverlay';
import { MilkyWayRenderer } from './cosmic/MilkyWayRenderer';
import { DeepCosmosRenderer } from './cosmic/DeepCosmosRenderer';
import { SolarRenderer, SOLAR_EARTH_ORBIT_R, SOLAR_EARTH_RADIUS } from './cosmic/SolarRenderer';

export interface CosmicAnchorPin {
  id: string;
  label: string;
  subLabel: string;
  targetLevel: number;
  bodyId?: CosmicBodyId;
  isPrimary?: boolean;
  isCompact?: boolean;
  isBelow?: boolean;
  isSelected?: boolean;
  kind?: 'landmark' | 'route' | 'civilization' | 'sea';
  eraId?: BibleEraId;
  routeId?: string;
  landmarkId?: string;
  civilizationId?: string;
  sceneId?: MiniSceneId;
  /** 太空段天体名称的键（界面层按语言从 cosmic.names 取字）；空 = 用 label */
  nameKey?: string;
  /** 名称的不透明度（靠近屏幕边缘淡出） */
  alpha?: number;
  x: number;
  y: number;
  visible: boolean;
}

import {
  type CosmicPalette,
  readCosmicPalette,
  clamp01,
  smooth01,
  EARTH_RADIUS,
  CANAAN_DEFAULT_PHI,
  CANAAN_DEFAULT_THETA,
} from './cosmic/cosmicShared';
export { CANAAN_DEFAULT_PHI, CANAAN_DEFAULT_THETA };

/** 太阳在天上的方位：迦南默认视角的肩后偏 0.6 弧度，交接进太空时地球大半是亮的、一侧露出晨昏线 */
const SUN_THETA = CANAAN_DEFAULT_THETA - 0.6;
const SUN_DIR = new THREE.Vector3(Math.sin(SUN_THETA), 0, Math.cos(SUN_THETA));
/** 公转放慢：真实的行星在一两分钟里几乎不动，原来 92 秒绕太阳一圈像玩具 */
const ORBIT_CALM = 0.03;
import { buildEarthAndMoonShell as buildEarthAndMoonShellImpl } from './cosmic/earthMoonShell';
import { DeferredTextureGate } from './cosmic/deferredTextureGate';
import { buildBackgroundStarfield as buildBackgroundStarfieldImpl } from './cosmic/backgroundStarfield';
import { projectSpaceLabelsImpl } from './cosmic/celestialLabels';
import type { FlightRig } from './cosmic/flightRig';
import { GAL_TILT, WEB_UNIT } from '../data/cosmicJourney/galacticMain';

const NO_TURN = new THREE.Quaternion();

export class CosmicUniverseSystem {
  public readonly scene = new THREE.Scene();
  /**
   * 深空：银河坐标里的一切（银河、本星系群、宇宙网、满天恒星）。每帧先画它，清掉深度后再画近处（地球、太阳系）。
   * deepRoot 每帧被摆到「镜头正好在 deepPos」的位置上，所以远近变化全是镜头真的在移动（docs/COSMIC-JOURNEY.md 第八节）。
   */
  public readonly deepScene = new THREE.Scene();
  /** @internal */ readonly deepRoot = new THREE.Group();
  /** @internal 镜头在银河坐标里的位置（飞行镜头会改写） */ readonly deepPos = new THREE.Vector3();
  /** @internal 银河坐标到世界的转角 */ readonly deepQuat = new THREE.Quaternion();
  private readonly galTilt = new THREE.Quaternion().fromArray(GAL_TILT);
  private readonly tmpQuat = new THREE.Quaternion();
  public readonly camera: THREE.PerspectiveCamera;
  /** @internal */ palette: CosmicPalette;
  /** @internal */ bgColor = new THREE.Color();

  /** @internal */ earthSystemGroup = new THREE.Group();
  /** @internal */ earthMesh!: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  /** @internal */ atmoMesh!: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  /** @internal */ moonMesh!: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  /** @internal */ moonOrbitLine!: THREE.LineLoop<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  /** @internal */ middleEastAtlas: MiddleEastAtlasSystem;
  /** @internal */ imperialOverlay: ImperialTerritoryOverlay;
  /** @internal */ thematicOverlay: ThematicMapOverlay;

  /** @internal */ solarRenderer: SolarRenderer;
  /** @internal */ milkyWayRenderer: MilkyWayRenderer;
  /** @internal */ deepCosmos: DeepCosmosRenderer;
  /** @internal */ physicsOverlay: CosmicPhysicsOverlay;
  /** @internal */ backgroundStars!: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;

  /** @internal */ tmpVec = new THREE.Vector3();
  /** @internal */ tmpEarthWorld = new THREE.Vector3();
  /** @internal */ tmpEarthLocal = new THREE.Vector3();
  /** @internal */ tmpSunWorld = new THREE.Vector3();
  /** @internal */ tmpSunDir = new THREE.Vector3();
  /** @internal */ tmpCamNorm = new THREE.Vector3();
  /** @internal */ readonly defaultSunDir = new THREE.Vector3(0.75, 0.32, 0.58).normalize();
  /** @internal */ extraOrbitPhase = 0;
  /** 公转时钟累积值：全景附近加速，让行星运作看得见（见 updateAndRender） */
  private orbitClockSec = 0;
  private lastElapsedSec = 0;
  private earthSpinAngle = 0;
  private moonOrbitAngle = 4.02;
  /** 宇宙之旅画面开着时为 true：镜头极角不再被「太阳系必须斜着看」的规则改写 */
  public exactPhi = false;
  private exactPhiWeight = 0;
  /** @internal */ selectedBodyId: CosmicBodyId | null = null;
  /** 镜头脚本在当前层级的方位（界面层每帧给）：飞行镜头据此算出人转头看了多少 */
  public journeyLook: { theta: number; phi: number } | null = null;
  /** @internal 飞行镜头、掠过的微粒、小行星带（事项 216 第三轮）：按需下载，镜头第一次进太空才取，没到之前是 null */
  flightRig: FlightRig | null = null;
  private flightRigRequested = false;
  /** @internal */ onReadyRender?: () => void;
  /** @internal 宇宙层大贴图延后加载闸门（D-496）：镜头第一次拉离近景才放行下载 */
  readonly textureGate = new DeferredTextureGate();

  constructor(aspect: number, onReadyRender?: () => void) {
    this.onReadyRender = onReadyRender;
    this.palette = readCosmicPalette();
    this.camera = new THREE.PerspectiveCamera(40, aspect, 0.12, 1800);
    this.deepScene.background = this.bgColor;

    const sunDirLight = new THREE.DirectionalLight(this.palette.sunCore.getHex(), 2.5);
    sunDirLight.position.set(36, 22, -28);
    this.scene.add(sunDirLight);
    this.scene.add(new THREE.AmbientLight(this.palette.atmo.getHex(), 0.36));

    this.buildBackgroundStarfield();
    this.buildEarthAndMoonShell();

    // 挂载全圣经 32 条曲折路线、111 处实测地标、世界同期文明与 19 座奇观建筑球面系统
    this.middleEastAtlas = new MiddleEastAtlasSystem(
      EARTH_RADIUS,
      {
        genesis: this.palette.eraGenesis,
        exodus: this.palette.eraExodus,
        kingdom: this.palette.eraKingdom,
        gospels: this.palette.eraGospels,
        actsPaul: this.palette.eraActsPaul,
        chevronTint: this.palette.spriteTint,
      },
      onReadyRender,
    );
    this.earthSystemGroup.add(this.middleEastAtlas.group);

    this.imperialOverlay = new ImperialTerritoryOverlay(EARTH_RADIUS, onReadyRender);
    this.earthSystemGroup.add(this.imperialOverlay.group);

    this.thematicOverlay = new ThematicMapOverlay(EARTH_RADIUS, onReadyRender);
    this.earthSystemGroup.add(this.thematicOverlay.group);

    // 挂载 NASA 级太阳与八大行星物理渲染器
    this.solarRenderer = new SolarRenderer(
      {
        sunCore: this.palette.sunCore,
        sunCorona: this.palette.sunCorona,
        orbitLine: this.palette.orbitLine,
        earthBlue: this.palette.atmo,
        sandTone: this.palette.earthSand,
        goldTone: this.palette.nebulaGold,
        cyanTone: this.palette.nebulaCyan,
      },
    );

    // 挂载哈勃/ESO 级暗尘埃带四旋臂棒旋银河系渲染器
    this.milkyWayRenderer = new MilkyWayRenderer(
      {
        coreColor: this.palette.galaxyCore,
        armColor: this.palette.galaxyArm,
        roseNebula: this.palette.nebulaRose,
        cyanNebula: this.palette.nebulaCyan,
      },
      onReadyRender,
      this.textureGate,
    );

    // 银河系之外：本星系群、宇宙网、终点微光（事项 216，取代原来的霓虹星云）
    this.deepCosmos = new DeepCosmosRenderer(
      { warm: this.palette.galaxyCore, cool: this.palette.galaxyArm },
      onReadyRender,
      this.textureGate,
    );

    // 挂载宇宙物理定律可视化层（地球磁层护盾 / 太阳光速脉冲波与太阳风 / 银河脉冲星灯塔与引力波 / 宇宙网引力丝络、类星体伽马喷流与 2.725K 宇宙微波背景）
    this.physicsOverlay = new CosmicPhysicsOverlay(
      {
        atmoBlue: this.palette.atmo,
        solarGold: this.palette.sunCorona,
        pulsarCyan: this.palette.nebulaCyan,
        jetRose: this.palette.nebulaRose,
        webLine: this.palette.orbitLine,
      },
      EARTH_RADIUS,
    );
    this.earthSystemGroup.add(this.physicsOverlay.earthMagnetosphereGroup);
    this.solarRenderer.group.add(this.physicsOverlay.solarPhysicsGroup);
    this.milkyWayRenderer.group.add(this.physicsOverlay.galaxyPhysicsGroup);
    this.deepCosmos.group.add(this.physicsOverlay.deepPhysicsGroup);

    this.scene.add(this.deepCosmos.group, this.solarRenderer.group, this.earthSystemGroup);
    this.deepRoot.add(this.deepCosmos.webGroup, this.deepCosmos.localGroup, this.milkyWayRenderer.group);
    this.deepScene.add(this.backgroundStars, this.deepRoot);
  }

  /** 镜头第一次进太空时取飞行镜头那一包（离太阳系里的飞行段还有二十来秒，来得及） */
  private requestFlightRig(): void {
    if (this.flightRigRequested) return;
    this.flightRigRequested = true;
    void import('./cosmic/flightRig').then(({ FlightRig: Rig }) => {
      if (this.disposed) return;
      const has = typeof matchMedia === 'function';
      const rig = new Rig(has && matchMedia('(pointer: coarse)').matches, this.palette.galaxyCore, this.palette.galaxyArm);
      rig.motionFx = !(has && matchMedia('(prefers-reduced-motion: reduce)').matches);
      this.solarRenderer.group.add(rig.belt.mesh);
      this.scene.add(rig.field.object);
      this.deepScene.add(rig.deep);
      this.flightRig = rig;
      this.onReadyRender?.();
    });
  }

  private shaderWarmupScheduled = false;
  private disposed = false;

  /**
   * 第一次进入宇宙后趁空闲把太阳系 / 银河 / 星云 / 深场的着色器全部预编译（D-505，只做一次）。
   * 以前这些层要等拉远到它们第一次出现的那一帧才编译，往外拉到太阳系、银河时会顿一下；
   * 现在用 compileAsync（支持并行编译的设备上不占主线程），编译时临时把隐藏物体设为可见再还原，光源不动。
   */
  public scheduleShaderWarmup(renderer: THREE.WebGLRenderer): void {
    if (this.shaderWarmupScheduled) return;
    this.shaderWarmupScheduled = true;
    const run = () => {
      if (this.disposed) return;
      const shown: THREE.Object3D[] = [];
      this.scene.traverse((o) => {
        if (!o.visible && !(o as THREE.Light).isLight) {
          o.visible = true;
          shown.push(o);
        }
      });
      try {
        void renderer.compileAsync(this.scene, this.camera).catch(() => undefined);
        void renderer.compileAsync(this.deepScene, this.camera).catch(() => undefined);
      } catch {
        /* 预编译只是优化，失败就等用到时再编译 */
      } finally {
        for (const o of shown) o.visible = false;
      }
    };
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number })
      .requestIdleCallback;
    if (ric) ric(run, { timeout: 1500 });
    else window.setTimeout(run, 700);
  }

  /** 放行宇宙层大贴图下载（只生效一次）。镜头离开近景时由 tickLoop 调用，updateAndRender 里再兜底一次。 */
  public ensureTextures(): void {
    this.textureGate.open();
  }

  public setPhysicsLayerVisible(visible: boolean): void {
    this.physicsOverlay.setEnabled(visible);
  }

  public setSelectedBody(bodyId: CosmicBodyId | null): void {
    this.selectedBodyId = bodyId;
    this.solarRenderer.setSelectedBody(bodyId);
  }

  public setBibleAtlasFilter(
    eraId: BibleEraId | 'all',
    activeRouteId: string | null,
    showAllRoutes: boolean,
    showCivilizations = true,
    selectedLandmarkId: string | null = null,
    selectedCivId: string | null = null,
  ): void {
    this.middleEastAtlas.setFilter(
      eraId,
      activeRouteId,
      showAllRoutes,
      showCivilizations,
      selectedLandmarkId,
      selectedCivId,
    );
  }

  public setWorldCivilizations(list: WorldCivPinInput[]): void {
    this.middleEastAtlas.setCivilizations(list);
  }

  public setImperialEpoch(epochId: string | null): void {
    this.imperialOverlay.setActiveEpoch(epochId);
  }

  public setThematicLayers(flags: ThematicLayerFlags): void {
    this.thematicOverlay.setLayers(flags);
  }

  public advanceOrbitPhase(deltaRad: number): void {
    this.extraOrbitPhase += deltaRad;
  }

  public setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  /** @internal */ detRand(seed: number): number {
    const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  /** @internal */ buildBackgroundStarfield(): void { return buildBackgroundStarfieldImpl.call(this); }

  /** 宇宙之旅开始或重看：公转时钟归零、地球转回迦南朝前，行星排布和开场画面每次都一样 */
  public resetStageClock(elapsedSec: number): void {
    void elapsedSec;
    this.orbitClockSec = 0;
    this.earthSpinAngle = 0;
    this.extraOrbitPhase = 0;
  }

  /** 镜头方位角：az 是相对「地球指向太阳」方向的角度（0 = 站在太阳一侧），返回世界里的 theta */
  public static journeyTheta(az: number): number {
    return SUN_THETA + az;
  }

  /**
   * 太阳系整组的缩放：地球到太阳系是一次真的连续拉远，地球视大小 A（半径 / 镜头距离）按
   * ln A = ln A0 − k1·x − k2·x²（x = 层级 − 1.5）走；在入口 1.70 处与地图交出来的地球一样大，
   * 到 2.45 正好是八大行星全景。
   */
  private solarZoom(level: number, camRadius: number): number {
    if (level <= 1.5) return EARTH_RADIUS / SOLAR_EARTH_RADIUS;
    if (level >= 2.45) return 1;
    const a0 = EARTH_RADIUS / 28.5;
    const c1 = Math.log(a0 / 0.123);
    const c2 = Math.log(a0 / (SOLAR_EARTH_RADIUS / 92));
    const x1 = 0.2;
    const x2 = 0.95;
    const k2 = (c2 - (c1 * x2) / x1) / (x2 * x2 - x1 * x2);
    const k1 = (c1 - k2 * x1 * x1) / x1;
    const x = level - 1.5;
    const a = a0 * Math.exp(-k1 * x - k2 * x * x);
    return (a * camRadius) / SOLAR_EARTH_RADIUS;
  }

  /** @internal */ buildEarthAndMoonShell(): void { return buildEarthAndMoonShellImpl.call(this); }

  public updateAndRender(
    renderer: THREE.WebGLRenderer,
    cosmicLevel: number,
    orbitPhi: number,
    orbitTheta: number,
    elapsedSec: number,
    viewportW: number,
    viewportH: number,
  ): CosmicAnchorPin[] {
    this.textureGate.open();
    // 1. 深空背景从深邃夜蓝平滑归于纯粹太初之黑
    const toAbyssBlack = smooth01(4.2, 6.8, cosmicLevel);
    this.bgColor.copy(this.palette.voidBg).lerp(this.palette.abyssBg, toAbyssBlack);

    const dtSec = Math.max(0, Math.min(0.1, elapsedSec - this.lastElapsedSec));
    this.lastElapsedSec = elapsedSec;

    // 2. 全尺度 C0/C1 连续平滑指数视距曲线（解锁低空贴地近赏 L=0.06..1.50！越放大越清晰，保罗航线与世界文明建筑纤毫毕现！）
    let camRadius: number;
    if (cosmicLevel <= 1.5) {
      // L=0.06 (低空特写 ~320km): r=6.42 | L=0.22 (区域近景): r=6.78 | L=0.50 (东地中海): r=7.80 | L=0.72 (保罗全境): r=9.26 | L=1.00 (世界地图): r=12.7 | L=1.50 (蔚蓝地球): r=28.5
      const t = clamp01((cosmicLevel - 0.06) / 1.44);
      const alt = 0.42 * Math.pow(22.5 / 0.42, Math.pow(t, 0.85));
      camRadius = EARTH_RADIUS + alt;
    } else if (cosmicLevel <= 2.45) {
      // L=1.50 -> L=2.45 (地球 -> 太阳系): 与前段对数斜率自然衔接，拉宽至 92 让水星至海王星八大行星、土星环与星标全员从容同框！
      const t = clamp01((cosmicLevel - 1.5) / 0.95);
      camRadius = 28.5 * Math.pow(92.0 / 28.5, t);
    } else if (cosmicLevel <= 3.45) {
      // L=2.45 -> L=3.45 (太阳系 -> 银河系): 平滑 S 曲线过渡至 62，零跳帧！
      camRadius = THREE.MathUtils.lerp(92.0, 62.0, smooth01(2.45, 3.45, cosmicLevel));
    } else if (cosmicLevel <= 5.0) {
      const t = clamp01((cosmicLevel - 3.45) / 1.55);
      camRadius = 62.0 * Math.pow(138.0 / 62.0, t);
    } else {
      const t = clamp01((cosmicLevel - 5.0) / 2.6);
      camRadius = 138.0 * Math.pow(5.2, t);
    }

    const cosmicTiltPhi =
      cosmicLevel < 1.38
        ? orbitPhi
        : THREE.MathUtils.lerp(
            orbitPhi,
            Math.min(1.08, Math.max(0.58, orbitPhi * 0.9)),
            smooth01(1.38, 2.45, cosmicLevel),
          );

    // 宇宙之旅按脚本给的极角原样走（要贴着黄道面看太阳从地球边缘出来）；开关切换时缓过去，不跳
    this.exactPhiWeight += ((this.exactPhi ? 1 : 0) - this.exactPhiWeight) * (1 - Math.exp(-dtSec * 3.2));
    const camPhi = THREE.MathUtils.lerp(cosmicTiltPhi, orbitPhi, this.exactPhiWeight);
    this.camera.position.setFromSphericalCoords(camRadius, camPhi, orbitTheta);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();

    // 满天恒星是银河里的星：飞出银盘就隐去（银河模型接着画同一个银河）
    const starOpacity = (1 - smooth01(3.15, 3.6, cosmicLevel)) * (this.flightRig?.starDim ?? 1);
    this.backgroundStars.visible = starOpacity > 0.004;
    this.backgroundStars.material.uniforms.uOpacity.value = starOpacity;
    this.backgroundStars.material.uniforms.uPx.value = renderer.getPixelRatio() * 1.35;

    // 3. 各层显隐
    const abyssExtinguish = Math.pow(1 - smooth01(5.15, 7.38, cosmicLevel), 1.75);
    // 太阳一进太空段就是实心的（原来 1.52–1.88 半透明淡入，像个灰盘子），到银河尺度才收成一点
    const solarFadeOut = 1 - smooth01(2.52, 2.62, cosmicLevel);
    const solarVis = smooth01(1.5, 1.58, cosmicLevel) * solarFadeOut;
    // 轨道线只在太阳系全景附近淡现
    const orbitLineAlpha = smooth01(1.98, 2.32, cosmicLevel) * (1 - smooth01(2.6, 2.9, cosmicLevel));
    const earthMagnetVis = 1 - smooth01(1.54, 1.86, cosmicLevel);

    // 银河从进太空起就在：在太阳系里看到的银河带，就是银河模型从里面看的样子
    const galaxyFadeIn = smooth01(1.3, 1.6, cosmicLevel);
    const milkyWayFadeInDeep = 1 - smooth01(5.0, 6.4, cosmicLevel);
    const mwOpacity = galaxyFadeIn * milkyWayFadeInDeep * abyssExtinguish;
    const deepFadeIn = smooth01(3.45, 4.15, cosmicLevel) * abyssExtinguish;

    // 3.1 地球到太阳系：一次真的连续拉远（整组一起缩，地球不再相对太阳系单独变小），浮动原点从地球慢慢移到太阳
    const solarAnchor = this.milkyWayRenderer.solarAnchorLocal;
    // 离开太阳系：整个太阳系缩成身后的一个点（之后由近邻恒星里的那颗「太阳」接着画）
    const solarScale = Math.pow(0.02, smooth01(2.46, 2.62, cosmicLevel));
    const zoomZ = this.solarZoom(cosmicLevel, camRadius);
    // 公转时钟：平时极慢（构图稳定），到太阳系全景附近加速到看得见行星绕太阳走
    // （地球约 92 秒一圈、水星约 22 秒；周期比真实，整体加速，界面说明卡明示）
    const orbitRate = THREE.MathUtils.lerp(ORBIT_CALM, 1, smooth01(2.28, 2.45, cosmicLevel) * (1 - smooth01(2.52, 2.66, cosmicLevel)));
    this.orbitClockSec += dtSec * orbitRate;
    const orbitSec = this.orbitClockSec;
    this.solarRenderer.getEarthLocalPosition(orbitSec, this.extraOrbitPhase, this.tmpEarthLocal);
    // 太阳系整组绕竖轴转一个角，使「地球指向太阳」的方向在世界里固定为 SUN_DIR：光线方向全程不变
    const rho = Math.atan2(this.tmpEarthLocal.z, this.tmpEarthLocal.x) - Math.atan2(-SUN_DIR.z, -SUN_DIR.x);
    const earthDist = SOLAR_EARTH_ORBIT_R * zoomZ;
    const halfFrame = camRadius * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    // 地球离画面中心最多这么远：先居中，变小后才慢慢让位给太阳
    const offCenter = Math.min(earthDist, halfFrame * 1.35 * Math.pow(smooth01(1.62, 2.3, cosmicLevel), 1.5));
    const pivot = offCenter / earthDist;

    const showSolarLayer = solarVis > 0.002;
    const sunScale = THREE.MathUtils.lerp(0.16, 1, smooth01(1.95, 2.42, cosmicLevel));
    const planetScale = sunScale;
    this.solarRenderer.group.visible = showSolarLayer;
    if (showSolarLayer) {
      this.solarRenderer.group.scale.setScalar(zoomZ * solarScale);
      this.solarRenderer.group.rotation.y = rho;
      this.solarRenderer.group.position
        .copy(SUN_DIR)
        .multiplyScalar(earthDist * (1 - pivot));
      this.solarRenderer.group.updateMatrixWorld(true);
    }
    // 飞行镜头：太阳系里沿路径向前飞（行星用原大），其余各段只出掠过的微粒；镜头定好后背景星再跟上
    if (cosmicLevel > 1.5) this.requestFlightRig();
    // 银河坐标到世界的转角：太阳系里按真实的 60 度倾角摆，飞出银盘时转成银盘水平（银河全景是按银盘水平摆的）
    this.deepQuat.copy(this.galTilt).slerp(NO_TURN, smooth01(2.5, 3.25, cosmicLevel));
    // 环绕镜头在银河坐标里的位置：太阳系里就在太阳那儿；银河全景以后是绕银心的环绕，越往后离得越远
    this.deepPos
      .copy(this.camera.position)
      .applyQuaternion(this.tmpQuat.copy(this.deepQuat).invert())
      .multiplyScalar(Math.pow(WEB_UNIT / DeepCosmosRenderer.webScale(cosmicLevel), smooth01(3.55, 4.85, cosmicLevel)));
    this.deepPos.lerpVectors(solarAnchor, this.deepPos, smooth01(2.55, 3.25, cosmicLevel));
    this.flightRig?.update({
      renderer,
      camera: this.camera,
      solar: this.solarRenderer,
      moon: this.moonMesh,
      level: cosmicLevel,
      dtSec,
      orbitSec,
      extraPhase: this.extraOrbitPhase,
      solarVis,
      orbitTheta,
      orbitPhi,
      scriptLook: this.journeyLook,
      camRadius,
      deepPos: this.deepPos,
      deepQuat: this.deepQuat,
      galTilt: this.galTilt,
      anchor: solarAnchor,
    });
    this.deepRoot.quaternion.copy(this.deepQuat);
    this.deepRoot.position.copy(this.deepPos).applyQuaternion(this.deepQuat).negate().add(this.camera.position);
    this.deepRoot.updateMatrixWorld(true);
    const deepDist = this.deepPos.length();
    this.backgroundStars.position.copy(this.camera.position);
    this.backgroundStars.quaternion.copy(this.deepQuat);
    if (showSolarLayer) {
      // 离得还近时太阳本体画小一些：太阳系模型里日地距离是压过的，原大会像贴在地球旁的玩具
      const rig = this.flightRig;
      const fw = rig?.weight ?? 0;
      this.solarRenderer.update(
        elapsedSec,
        solarVis,
        this.camera,
        this.extraOrbitPhase,
        0,
        orbitSec,
        orbitLineAlpha * (1 - 0.7 * fw),
        // 飞行中太阳画小一些：越飞越远，它该缩成最亮的一颗星
        THREE.MathUtils.lerp(sunScale, Math.min(sunScale, 0.34), fw),
        planetScale,
        rig && fw > 0 ? { w: fw, camLocal: rig.posLocal, scaleOf: rig.scaleOf } : undefined,
      );
      this.solarRenderer.getEarthWorldPosition(this.tmpEarthWorld);
      this.solarRenderer.getSunWorldPosition(this.tmpSunWorld);
    } else {
      this.tmpEarthWorld.set(0, 0, 0);
      this.tmpSunWorld.copy(SUN_DIR).multiplyScalar(earthDist);
    }

    // 3.2 唯一的一颗地球与月球（中东地图 → 世界地图 → 蔚蓝地球 → 太阳系第三颗行星，全程同一个球）
    const earthOpacity = solarFadeOut;
    this.earthMesh.material.uniforms.uTime.value = elapsedSec;
    // 自转改成累加角：原来是「时间 × 权重」，拖动层级时权重一变地球会猛转
    this.earthSpinAngle += dtSec * 0.012 * smooth01(1.6, 1.9, cosmicLevel);
    this.earthMesh.rotation.y = this.earthSpinAngle;
    // 地轴倾角示意（23.4°）：地月系统层最明显，拉远到太阳系全景后收回
    this.earthMesh.rotation.z = 0.408 * smooth01(1.55, 1.85, cosmicLevel) * (1 - smooth01(2.1, 2.45, cosmicLevel));

    // 月球按真实大小比例（地球的 0.27 倍），距离压近到能和地球同框；地月系统层把公转加速到看得见运作
    // （约 25 秒一圈，真实 27.3 天，说明卡明示加速示意），累加角避免拖层级时跳位
    const moonRate = 0.25 * smooth01(1.5, 1.8, cosmicLevel) * (1 - smooth01(2.05, 2.35, cosmicLevel)) + 0.015;
    this.moonOrbitAngle += dtSec * moonRate;
    const moonTheta = SUN_THETA + this.moonOrbitAngle;
    this.moonMesh.position.set(Math.sin(moonTheta) * 20, 1.6, Math.cos(moonTheta) * 20);

    this.earthSystemGroup.visible = earthOpacity > 0.004;
    if (this.earthSystemGroup.visible) {
      if (cosmicLevel <= 1.5) {
        this.earthSystemGroup.position.set(0, 0, 0);
        this.earthSystemGroup.scale.setScalar(1);
      } else {
        this.earthSystemGroup.position.copy(this.tmpEarthWorld);
        this.earthSystemGroup.scale.setScalar((SOLAR_EARTH_RADIUS / EARTH_RADIUS) * zoomZ * solarScale);
      }

      // 光照：地图尺度用柔和的示意光（整面可读）；进太空后换成真实的太阳方向，有晨昏线、夜面和城市灯
      const realLight = smooth01(1.3, 1.55, cosmicLevel);
      this.tmpSunDir.lerpVectors(this.defaultSunDir, SUN_DIR, realLight).normalize();
      (this.earthMesh.material.uniforms.uSunDir.value as THREE.Vector3).copy(this.tmpSunDir);
      (this.atmoMesh.material.uniforms.uSunDir.value as THREE.Vector3).copy(this.tmpSunDir);
      (this.moonMesh.material.uniforms.uSunDir.value as THREE.Vector3).copy(this.tmpSunDir);
      this.earthMesh.material.uniforms.uRealLight.value = realLight;
      this.atmoMesh.material.uniforms.uRealLight.value = realLight;

      this.earthMesh.material.uniforms.uOpacity.value = earthOpacity;
      this.earthMesh.material.uniforms.uCloudStrength.value = smooth01(1.06, 1.5, cosmicLevel);
      this.atmoMesh.material.uniforms.uOpacity.value =
        earthOpacity * smooth01(0.48, 1.18, cosmicLevel);
      this.moonMesh.material.uniforms.uOpacity.value = earthOpacity * smooth01(1.3, 1.5, cosmicLevel);
      this.moonMesh.visible = cosmicLevel > 1.3;
      this.earthSystemGroup.updateMatrixWorld();
      const atlasRouteVis = (1 - smooth01(1.56, 1.78, cosmicLevel)) * earthOpacity;
      this.middleEastAtlas.update(
        elapsedSec,
        cosmicLevel,
        atlasRouteVis,
        this.camera,
        this.earthSystemGroup.matrixWorld,
      );
      this.imperialOverlay.update(elapsedSec, atlasRouteVis);
      this.thematicOverlay.update(elapsedSec, atlasRouteVis);
      this.moonOrbitLine.visible = cosmicLevel >= 1.45 && cosmicLevel <= 2.15;
    }

    // 3.3 银河：固定在银河坐标的原点，不缩放；离得很远时换成和别的星系一样的画法
    this.milkyWayRenderer.group.visible = mwOpacity > 0.004;
    if (this.milkyWayRenderer.group.visible) {
      // 银河全景附近让星盘缓慢转起来（太阳一圈约 2.3 亿年，动画加速示意，说明卡明示）
      const galaxySpin = 0.011 * smooth01(2.95, 3.3, cosmicLevel) * (1 - smooth01(3.85, 4.25, cosmicLevel));
      this.milkyWayRenderer.update(elapsedSec, mwOpacity, smooth01(4.5, 7.3, Math.log(Math.max(1, deepDist))), this.camera, galaxySpin);
    }

    // 3.4 银河系之外：本星系群 → 宇宙网 → 终点一点微光
    this.deepCosmos.update(
      elapsedSec,
      cosmicLevel,
      this.camera,
      deepDist,
      camRadius,
      viewportH,
      renderer.getPixelRatio(),
    );

    // 3.5 更新宇宙物理定律分层可视化（地球磁层 / 太阳光速脉冲波 / 脉冲星灯塔与引力波 / 宇宙网引力丝络与类星体射线）
    this.physicsOverlay.update(
      elapsedSec,
      cosmicLevel,
      earthMagnetVis,
      solarVis,
      mwOpacity * smooth01(2.9, 3.3, cosmicLevel),
      deepFadeIn,
    );

    // 4. 先画深空，清掉深度，再画近处；两遍只有远近裁面不同
    const cam = this.camera;
    const clip = (near: number, far: number) => {
      cam.near = near;
      cam.far = far;
      cam.updateProjectionMatrix();
    };
    clip(Math.max(0.01, deepDist * 2e-4), 4e7);
    renderer.render(this.deepScene, cam);
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.clearDepth();
    clip(cosmicLevel > 3.4 ? 1 : 0.12, cosmicLevel > 3.4 ? 9000 : 1800);
    renderer.render(this.scene, cam);
    renderer.autoClear = autoClear;
    // 太空段的名称要投影远近两遍的东西：裁面放到最宽
    if (cosmicLevel >= 1.26) clip(0.01, 4e7);

    // 5. 按当前尺度投影无重叠地标与天体回跳锚点
    this.tmpCamNorm.copy(this.camera.position).normalize();

    if (cosmicLevel >= 0.055 && cosmicLevel < 1.26) {
      // 全圣经历史路线（含保罗四次旅行）与同时期世界主要文明智能球面标注（覆盖低空特写 <-> 中东全图 <-> 世界地图全尺度！）
      const basePins = this.middleEastAtlas.projectPins(
        this.camera,
        this.earthSystemGroup.matrixWorld,
        cosmicLevel,
        viewportW,
        viewportH,
      );
      const thematicPins: CosmicAnchorPin[] = this.thematicOverlay
        .projectLabels(
          this.camera,
          viewportW,
          viewportH,
          this.earthSystemGroup.matrixWorld,
        )
        .map((t) => ({
          id: `thematic_${t.id}`,
          label: t.label,
          subLabel: t.sub,
          targetLevel: t.kind === 'tribe' ? 0.24 : 0.28,
          kind: t.kind === 'road' ? 'route' : 'landmark',
          isCompact: t.kind === 'tribe',
          x: t.x,
          y: t.y,
          visible: true,
        }));
      return [...basePins, ...thematicPins];
    }

    return projectSpaceLabelsImpl.call(this, cosmicLevel, viewportW, viewportH, THREE.MathUtils.lerp(sunScale, Math.min(sunScale, 0.34), this.flightRig?.weight ?? 0));
  }

  public getGlobePanScale(cosmicLevel: number): number {
    const t = clamp01((cosmicLevel - 0.06) / 1.44);
    const alt = 0.42 * Math.pow(22.5 / 0.42, Math.pow(t, 0.85));
    return Math.max(0.11, Math.min(1.15, alt / 3.4));
  }

  public pickGlobeMonument(ndc: THREE.Vector2): PickedGlobeMonument | null {
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, this.camera);
    return this.middleEastAtlas.pickMonument(raycaster);
  }

  public dispose(): void {
    this.disposed = true;
    this.earthMesh.geometry.dispose();
    this.earthMesh.material.dispose();
    this.atmoMesh.geometry.dispose();
    this.atmoMesh.material.dispose();
    this.middleEastAtlas.dispose();
    this.imperialOverlay.dispose();
    this.thematicOverlay.dispose();
    this.solarRenderer.dispose();
    this.milkyWayRenderer.dispose();
    this.deepCosmos.dispose();
    this.physicsOverlay.dispose();
    this.flightRig?.dispose();
  }
}
