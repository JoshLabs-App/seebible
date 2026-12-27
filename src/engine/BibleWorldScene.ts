/**
 * 圣经世界 Three.js WebGL2 微缩沙盘核心引擎（V2 · 真实 30m DEM + 片元 PBR 砂岩层理法线 + 真人形轮廓软阴影）
 * 彻底解决 V1 六大硬伤：
 * 1. 真卫星 30m DEM（512x320 网格）+ onBeforeCompile 片元级砂岩颗粒凹凸法线（dFdx/dFdy 微观岩纹）、沉积层横纹与裂隙 AO，零菱形网格锯齿；
 * 2. 菲涅尔天光反射波光河道着色器 + 2,600 簇软羽柽柳/水草丛（Canvas Alpha Grass Tuft Instancing），彻底淘汰丑陋绿方块；
 * 3. HD-2D 立牌配备 MeshDepthMaterial(alphaTest) 投射真人形修长晨光软阴影 + 脚底柔和接地暗晕（Contact Shadow），雅各平日持杖挺立、俯伏时切换礼拜姿态、七拜满切换兄弟相拥高清立牌；
 * 4. 低谷体积晨雾（Altitude Valley Mist）+ 暖金逆光边缘提亮，还原概念图 B 电影级自然古地貌临场感。
 */

import * as THREE from 'three';
import type { ChapterCartridge, SceneId } from '../cartridges/types';
import type { BibleEraId } from '../data/bibleWorldTypes';
import type { CosmicBodyId } from '../data/cosmicScriptures';
import type { WorldCivPinInput } from './cosmic/MiddleEastAtlasSystem';
import type { ThematicLayerFlags } from './cosmic/ThematicMapOverlay';
import {
  GENESIS_ROUTES,
  type GenesisRealmId,
} from '../data/genesisWorldAtlas';
import { BiblicalCaravanSystem } from './BiblicalCaravanSystem';
import {
  CANAAN_DEFAULT_PHI,
  CANAAN_DEFAULT_THETA,
  CosmicUniverseSystem,
} from './CosmicUniverseSystem';
import { GenesisWorldLandmarksSystem } from './GenesisLandmarksBuilder';
import { MiniDioramaRenderer, type MiniDioramaPalette } from './MiniDioramaRenderer';
import {
  sampleLevantElevation,
} from './levantTerrain';

export type { WorldPalette, ProjectedPin, ProjectedRealmLabel, ProjectedRouteLabel, WorldCallbacks } from './bibleWorld/worldHelpers';
import type { WorldPalette, WorldCallbacks } from './bibleWorld/worldHelpers';
import { readPaletteFromTokens, createSoftBlobTexture } from './bibleWorld/worldHelpers';
import { buildDemTerrainMeshImpl, setupLightsImpl, initWorldFromRealDemImpl, syncTerrainUniformColorsImpl } from './bibleWorld/terrainBuild';
import { buildShaderRiversImpl, buildRiparianFoliageTuftsImpl, buildRibbonTrailsImpl } from './bibleWorld/riversFoliage';
import { buildSettlementsAndActorsImpl, buildGenesisContinentLandmarksImpl, buildMiniDioramaPaletteImpl } from './bibleWorld/settlements';
import { bindInputEventsImpl, nudgeLookAtTowardPointerImpl, applyUnifiedZoomDeltaImpl } from './bibleWorld/inputEvents';
import { tickImpl } from './bibleWorld/tickLoop';
import { projectMiniScenePinsImpl, projectLandmarkPinsImpl } from './bibleWorld/pinProjection';
import { flyToGenesisPanoramaImpl, flyToGenesisRealmImpl, flyToMacroSpotImpl, layoutFamilyRanksImpl, updateActorsByProgressImpl, flyToLandmarkImpl, refreshThemePaletteImpl } from './bibleWorld/cameraFlights';
import { setCosmicLevelImpl, stepZoomImpl, handleTapRaycastImpl, flyToGlobeLatLonImpl, setThematicLayersImpl } from './bibleWorld/cosmicControls';
import { switchSceneCartridgeImpl, toggleAthensAltarViewImpl, stepSevenBowsImpl, resetSevenBowsImpl, addAltarStoneImpl, setRouteProgressImpl, disposeImpl } from './bibleWorld/storyActions';
import { resolveAssetUrl } from '../utils/assetUrl';
export class BibleWorldScene {
  private container: HTMLElement;
  cartridge: ChapterCartridge;
  callbacks: WorldCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private palette: WorldPalette;
  private loader = new THREE.TextureLoader();
  private shadowBlobTex = createSoftBlobTexture();

  sunLight!: THREE.DirectionalLight;
  rimLight!: THREE.DirectionalLight;
  hemiLight!: THREE.HemisphereLight;

  terrainMesh?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  continentTerrainMesh?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  worldSkirtMesh?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  continentHoleUniform = { value: 1.0 };
  private genesisLandmarksSystem?: GenesisWorldLandmarksSystem;
  activeGenesisSpotId: string | null = null;
  activeGenesisRealmFilter: GenesisRealmId | null = null;
  private skirtUniforms = {
    uMiddleEastFullTex: { value: new THREE.Texture() },
    uEarthMarbleTex: { value: new THREE.Texture() },
  };
  private terrainUniforms = {
    uTime: { value: 0 },
    uMiddleEastTex: { value: new THREE.Texture() },
    uAtlasBlend: { value: 0 },
    uRockDeep: { value: new THREE.Color() },
    uRockBasalt: { value: new THREE.Color() },
    uRockOchre: { value: new THREE.Color() },
    uRockSand: { value: new THREE.Color() },
    uRockCrest: { value: new THREE.Color() },
    uRiparianLush: { value: new THREE.Color() },
    uRiparianReed: { value: new THREE.Color() },
    uValleyMistColor: { value: new THREE.Color() },
  };
  foliageUniforms = {
    uTime: { value: 0 },
  };
  trailDashMesh?: THREE.Line<THREE.BufferGeometry, THREE.LineDashedMaterial>;
  caravanSystem?: BiblicalCaravanSystem;
  private cosmicSystem: CosmicUniverseSystem;
  private miniDiorama: MiniDioramaRenderer;
  activeSceneId: SceneId = 'ch33';
  cosmicLevel = 0;
  private targetCosmicLevel = 0;
  lastPinSyncMs = 0;
  lastCosmicSyncMs = 0;
  lastLocalCosmicReported = { level: -1, flying: false, macro: false };
  hadLocalPinsCleared = false;
  flightAnim: {
    startUZ: number;
    endUZ: number;
    startPhi: number;
    endPhi: number;
    startTheta: number;
    endTheta: number;
    startTime: number;
    durationMs: number;
    orbitalMode?: 'to-earth' | 'to-solar' | null;
  } | null = null;
  private cosmicOrbit = {
    phi: CANAAN_DEFAULT_PHI,
    theta: CANAAN_DEFAULT_THETA,
    targetPhi: CANAAN_DEFAULT_PHI,
    targetTheta: CANAAN_DEFAULT_THETA,
  };
  cameraRight = new THREE.Vector3(1, 0, 0);
  clockStart = performance.now();
  prevTickNow = performance.now();
  private lastManualInputAt = 0;

  waterMesh?: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  jacobCurve?: THREE.CatmullRomCurve3;
  esauCurve?: THREE.CatmullRomCurve3;

  // 角色与场景交互实体
  jacobActor?: THREE.Group;
  private jacobMesh?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  texJacobStand!: THREE.Texture;
  texJacobBow!: THREE.Texture;
  texEmbrace!: THREE.Texture;

  esauActor?: THREE.Group;
  esauMesh?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  familyRanksGroup = new THREE.Group();
  succothSettlementGroup = new THREE.Group();
  altarFullSprite?: THREE.Group;
  altarStones: THREE.Mesh[] = [];
  private interactiveTargets: THREE.Object3D[] = [];
  private billboardHolders: THREE.Object3D[] = [];

  // 相机与三段抽屉联动状态
  // 解决相机视线偶被近处山肩遮挡：从西北裂谷低处向东南仰望雅博峡谷出山口，河谷、队伍、两岸层岩一览无余！
  private targetLookAt = new THREE.Vector3(20.6, 0.8, -5.3);
  currentLookAt = new THREE.Vector3(20.6, 0.8, -5.3);
  spherical = new THREE.Spherical(13.5, 1.02, -2.35);
  private targetSpherical = new THREE.Spherical(13.5, 1.02, -2.35);
  bottomSheetRatio = 0.38;
  currentFramingShift = 0.38;

  // 剧情与互动状态
  routeProgress = 0.08;
  bowCount = 0;
  altarStoneCount = 0;
  private rankOrderMode: 'scripture' | 'reversed' = 'scripture';
  isReady = false;
  private ch33WorldStarted = false;

  // 触控与桌面触摸板操控状态
  pointers = new Map<number, { x: number; y: number }>();
  pointerDownPos = { x: 0, y: 0, time: 0 };
  dragStarted = false;
  preferredDragMode: 'pan' | 'orbit' = 'pan';
  activeDragMode: 'pan' | 'orbit' = 'pan';
  pinchPrevDist = 0;
  pinchPrevMid: { x: number; y: number } | null = null;
  hadMultiTouch = false;
  gesturePrevScale = 1;
  dioramaMaxEdgeAt = 0;
  globeMinEdgeAt = 0;
  panVel = { x: 0, z: 0 };
  orbitVel = { theta: 0, phi: 0 };
  zoomVel = 0;
  lastPointerMoveAt = 0;
  groundRaycaster = new THREE.Raycaster();
  groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  cleanupInputListeners: (() => void)[] = [];

  private dirtyFrames = 24;
  private isAnimating = false;
  rafId = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, cartridge: ChapterCartridge, callbacks: WorldCallbacks = {}) {
    this.container = container;
    this.cartridge = cartridge;
    this.callbacks = callbacks;
    this.palette = readPaletteFromTokens();
    this.syncTerrainUniformColors();

    const isCompactMobile = typeof window !== 'undefined' && window.innerWidth <= 640;
    this.renderer = new THREE.WebGLRenderer({
      antialias: !isCompactMobile,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCompactMobile ? 1.5 : 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;

    this.scene = new THREE.Scene();
    this.scene.background = this.palette.skyHorizon.clone();
    this.scene.fog = new THREE.FogExp2(this.palette.fog.getHex(), 0.0115);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.5, 9500);
    this.cosmicSystem = new CosmicUniverseSystem(w / h, () => this.requestFrames(8));
    this.miniDiorama = new MiniDioramaRenderer(this.buildMiniDioramaPalette(), () =>
      this.requestFrames(8),
    );
    this.activeSceneId = cartridge.sceneId;
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);

    this.setupLights();
    this.bindInputEvents();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    if (this.activeSceneId === 'ch33' || this.activeSceneId === 'ch27') {
      this.ensureCh33World();
    } else {
      this.requestFrames(24);
    }
  }

  public ensureCh33World(): void {
    if (this.ch33WorldStarted || this.disposed) return;
    this.ch33WorldStarted = true;
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const atlasTex = this.loader.load(resolveAssetUrl('/dem/genesis_atlas_4k.webp'), () => this.requestFrames(8));
    atlasTex.colorSpace = THREE.SRGBColorSpace;
    atlasTex.anisotropy = maxAniso;
    this.terrainUniforms.uMiddleEastTex.value = atlasTex;

    // 同步载入同源 4K 大中东与 4K 全球地球延展底图，彻底消除地图外缘留白断边！
    const meSkirtTex = this.loader.load(resolveAssetUrl('/dem/middle_east_full_hd.webp?v=4k'), () => this.requestFrames(8));
    meSkirtTex.colorSpace = THREE.SRGBColorSpace;
    meSkirtTex.anisotropy = maxAniso;
    this.skirtUniforms.uMiddleEastFullTex.value = meSkirtTex;

    const earthSkirtTex = this.loader.load(resolveAssetUrl('/dem/earth_marble.webp?v=4k'), () => this.requestFrames(8));
    earthSkirtTex.colorSpace = THREE.SRGBColorSpace;
    earthSkirtTex.anisotropy = maxAniso;
    this.skirtUniforms.uEarthMarbleTex.value = earthSkirtTex;
    void this.initWorldFromRealDem();
  }

  private syncTerrainUniformColors(): void {
    return syncTerrainUniformColorsImpl(this);
  }

  private setupLights(): void {
    return setupLightsImpl(this);
  }

  private async initWorldFromRealDem(): Promise<void> {
    return initWorldFromRealDemImpl(this);
  }

  /**
   * 真实 30m DEM 网格 + 片元级程序化砂岩颗粒凹凸法线与层理着色器（零网格折痕、零塑料感）
   */
  buildDemTerrainMesh(): void {
    return buildDemTerrainMeshImpl(this);
  }

  /**
   * 创 33 章近景古水系波光菲涅尔着色器（与 30m DEM 同拓扑网格 + polygonOffset + 视距平滑衰减，彻底杜绝岸边与远景闪烁）
   * 创世全境大湖泊与海洋则直接融合在单层地形着色器中绘制，物理杜绝任何 Z-fighting！
   */
  buildShaderRivers(): void {
    return buildShaderRiversImpl(this);
  }

  /**
   * 沿雅博河与约旦河湿润岸线实例化撒布 2,600 簇软羽芦苇与柽柳灌丛（交叉双面 Alpha 贴图，1 Draw Call）
   */
  buildRiparianFoliageTufts(): void {
    return buildRiparianFoliageTuftsImpl(this);
  }

  /**
   * 贴地古商道丝带（取代 1px 细线，清晰柔润贴合起伏山谷）
   */
  buildRibbonTrails(): void {
    return buildRibbonTrailsImpl(this);
  }

  /**
   * 构建带真人形轮廓软阴影（Custom Alpha Depth Shadow）+ 脚底接地 AO 暗晕的 HD-2D 角色与聚落
   */
  makeGroundedSprite(
    url: string,
    height: number,
    aspect = 1,
    actorId?: string,
    shadowRadius = 0.42,
  ): { holder: THREE.Group; mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial> } {
    const holder = new THREE.Group();

    const tex = this.loader.load(url, () => this.requestFrames(6));
    tex.colorSpace = THREE.SRGBColorSpace;

    const geo = new THREE.PlaneGeometry(height * aspect, height);
    geo.translate(0, height * 0.48, 0);

    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.45,
      roughness: 0.86,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // 核心黑科技：绑定同贴图 Alpha 裁剪深度材质，让阳光投出真实人物/骆驼/帐棚轮廓长阴影，绝无黑方块！
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: tex,
      alphaTest: 0.45,
    });

    if (actorId) {
      mesh.userData = { actorId };
      this.interactiveTargets.push(mesh);
    }
    holder.add(mesh);

    // 脚底贴地柔和接触暗晕（消除纸片飘浮感）
    const blobGeo = new THREE.PlaneGeometry(shadowRadius * 2.1, shadowRadius * 1.45);
    blobGeo.rotateX(-Math.PI / 2);
    const blobMat = new THREE.MeshBasicMaterial({
      map: this.shadowBlobTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
      opacity: 0.65,
    });
    const blob = new THREE.Mesh(blobGeo, blobMat);
    blob.position.y = 0.03;
    blob.renderOrder = 3;
    holder.add(blob);

    this.billboardHolders.push(holder);
    return { holder, mesh };
  }

  buildSettlementsAndActors(): void {
    return buildSettlementsAndActorsImpl(this);
  }

  /**
   * 建造《创世记》1–50 章七大古邦国疆域、19 处独具特色的 3D 微缩古建筑群与三条史诗迁徙路网
   */
  buildGenesisContinentLandmarks(): void {
    return buildGenesisContinentLandmarksImpl(this);
  }

  /**
   * 一键平滑升空饱览整卷《创世记》1–50章全境三维立体沙盘：
   * 方位与《中东地图》《世界地图》100% 严格对齐（上北、下南、左西埃及地中海、右东两河波斯湾，零扭转零畸变）！
   */
  private buildMiniDioramaPalette(): MiniDioramaPalette {
    return buildMiniDioramaPaletteImpl(this);
  }

  /**
   * 切换 3D 实景卡带（创 33 章雅博渡口 / 加利利海耶稣生平 / 雅典亚略巴古保罗传道）
   */
  public switchSceneCartridge(cartridge: ChapterCartridge, instant = false): void {
    return switchSceneCartridgeImpl(this, cartridge, instant);
  }

  public stepCreationDay(): number {
    const day = this.miniDiorama.stepCreationDay();
    this.requestFrames(90);
    return day;
  }

  public toggleExodusPillar(): boolean {
    const isFire = this.miniDiorama.toggleExodusPillar();
    this.requestFrames(90);
    return isFire;
  }

  public toggleTempleGlory(): boolean {
    const on = this.miniDiorama.toggleTempleGlory();
    this.requestFrames(90);
    return on;
  }

  public togglePatmosLamps(): boolean {
    const lit = this.miniDiorama.togglePatmosLamps();
    this.requestFrames(90);
    return lit;
  }

  public toggleGalileeStorm(): boolean {
    const isCalm = this.miniDiorama.toggleStormCalm();
    this.requestFrames(90);
    return isCalm;
  }

  public setGalileeStorm(storm: number): void {
    this.miniDiorama.setStormIntensity(storm);
    this.requestFrames(90);
  }

  public stepGalileeBoat(): number {
    const next = this.miniDiorama.stepSailBoat();
    this.requestFrames(80);
    return next;
  }

  public toggleAthensAltarView(): boolean {
    return toggleAthensAltarViewImpl(this);
  }

  public flyToGenesisPanorama(instant = false): void {
    return flyToGenesisPanoramaImpl(this, instant);
  }

  public flyToGenesisRealm(realmId: GenesisRealmId | null): void {
    return flyToGenesisRealmImpl(this, realmId);
  }

  public setGenesisRouteOverlay(
    routeId: string | null,
    showAll: boolean,
    flyToFit = false,
  ): void {
    this.genesisLandmarksSystem?.setRouteSelection(routeId, showAll);
    if (flyToFit && routeId) {
      const route = GENESIS_ROUTES.find((r) => r.id === routeId);
      if (route && this.genesisLandmarksSystem) {
        let minX = Number.POSITIVE_INFINITY;
        let maxX = Number.NEGATIVE_INFINITY;
        let minZ = Number.POSITIVE_INFINITY;
        let maxZ = Number.NEGATIVE_INFINITY;
        for (const sid of route.spotIds) {
          const e = this.genesisLandmarksSystem.landmarks.get(sid);
          if (!e) continue;
          minX = Math.min(minX, e.wx);
          maxX = Math.max(maxX, e.wx);
          minZ = Math.min(minZ, e.wz);
          maxZ = Math.max(maxZ, e.wz);
        }
        if (Number.isFinite(minX)) {
          this.lastManualInputAt = performance.now();
          this.flightAnim = null;
          this.targetCosmicLevel = 0;
          this.cosmicLevel = 0;
          this.activeGenesisSpotId = null;
          this.activeGenesisRealmFilter = null;
          this.genesisLandmarksSystem.setSelection(null, null);
          const cx = (minX + maxX) * 0.5;
          const cz = (minZ + maxZ) * 0.5;
          const span = Math.max(maxX - minX, (maxZ - minZ) * 1.45, 220);
          // 轻微向西偏移中心，给左侧地中海上方的路线清单留出舒适余量，整条路线与起终点完整入框！
          const radius = Math.max(460, Math.min(3150, span * 1.38 + 220));
          const leftPadOffset = radius > 1400 ? -120 : -35;
          this.targetLookAt.set(cx + leftPadOffset, 1.5, cz - 40);
          this.targetSpherical.set(radius, radius > 1600 ? 0.28 : 0.48, 0.0);
        }
      }
    }
    this.requestFrames(85);
  }

  public flyToMacroSpot(spotId: string): void {
    return flyToMacroSpotImpl(this, spotId);
  }

  placeOnGround(obj: THREE.Object3D, wx: number, wz: number): void {
    obj.position.set(wx, sampleLevantElevation(wx, wz) + 0.02, wz);
  }

  private layoutFamilyRanks(): void {
    return layoutFamilyRanksImpl(this);
  }

  setJacobSpriteTexture(tex: THREE.Texture): void {
    if (!this.jacobMesh) return;
    this.jacobMesh.material.map = tex;
    this.jacobMesh.material.needsUpdate = true;
    const depthMat = this.jacobMesh.customDepthMaterial as THREE.MeshDepthMaterial | undefined;
    if (depthMat) {
      depthMat.map = tex;
      depthMat.needsUpdate = true;
    }
  }

  public toggleRankOrder(): 'scripture' | 'reversed' {
    this.rankOrderMode = this.rankOrderMode === 'scripture' ? 'reversed' : 'scripture';
    this.layoutFamilyRanks();
    return this.rankOrderMode;
  }

  public stepSevenBows(): number {
    return stepSevenBowsImpl(this);
  }

  public resetSevenBows(): void {
    return resetSevenBowsImpl(this);
  }

  public addAltarStone(): number {
    return addAltarStoneImpl(this);
  }

  public setRouteProgress(progress: number): void {
    return setRouteProgressImpl(this, progress);
  }

  updateActorsByProgress(p: number): void {
    return updateActorsByProgressImpl(this, p);
  }

  public flyToLandmark(landmarkId: string, instant = false): void {
    return flyToLandmarkImpl(this, landmarkId, instant);
  }

  public setPreferredDragMode(mode: 'pan' | 'orbit'): void {
    this.preferredDragMode = mode;
    this.activeDragMode = mode;
  }

  public setBottomSheetRatio(ratio: number): void {
    this.bottomSheetRatio = Math.max(0.12, Math.min(0.68, ratio));
    this.requestFrames(24);
  }

  public hasRecentManualInput(withinMs = 12000): boolean {
    return performance.now() - this.lastManualInputAt < withinMs;
  }

  public refreshThemePalette(): void {
    return refreshThemePaletteImpl(this);
  }

  isInsideScrollableUi(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false;
    // 无缝地图整层盖在本舞台之上：里面的目录、全文、人物卡要能正常滚动，地图缩放由它自己处理
    if (target.closest('.seamless-atlas-shell')) return true;
    return Boolean(
      target.closest(
        '.ios-sheet, .ios-scrim, .sheet-scroll-body, .genesis-spot-card, .genesis-map-legend, .starfield-body-ribbon, .bible-era-strip, .bible-map-legend, .bible-legend-scroll, .bible-timeline-dock, .settings-dialog, .acts-strip, .genesis-realms-strip, .scale-tier-list',
      ),
    );
  }

  normalizeWheelDelta(delta: number, deltaMode: number): number {
    if (deltaMode === 1) return delta * 24;
    if (deltaMode === 2) return delta * 240;
    return delta;
  }

  private bindInputEvents(): void {
    return bindInputEventsImpl(this);
  }

  /**
   * 桌面端指针锚定放大（类似 Google Maps / Apple Maps）：
   * 用触摸板双指在埃及、吾珥或亚拉腊山上方向外捏合放大时，视角自然向鼠标指针所指的地理位置贴近，绝不强行弹回地图中央！
   */
  nudgeLookAtTowardPointer(clientX: number, clientY: number, zoomRatio: number): void {
    return nudgeLookAtTowardPointerImpl(this, clientX, clientY, zoomRatio);
  }

  /**
   * 谷歌地球级「近细远宽」渐进指数无极缩放：
   * - 近景（33 章雅博渡口 r=4.5..90）：极细腻可控，轻拉只缓步退开欣赏人物与河谷，绝不一拉跳到小图；
   * - 中景至高空（r=90..3250）：随海拔升高缩放步幅平滑递增（过渡越来越大），畅快拉升至全境古商道与 4K 地球；
   * - 宇宙深空（L=0.28..7.6）：先细品地球与太阳系轨道过渡，再越拉越宽广直入银河与无限！
   */
  applyUnifiedZoomDelta(rawDelta: number, clientX?: number, clientY?: number): void {
    return applyUnifiedZoomDeltaImpl(this, rawDelta, clientX, clientY);
  }

  /**
   * 自然丝滑过渡播放引擎（拒绝生硬跳帧直达！按跨越层级自动分配 2.4s .. 11.0s 电影级匀速对数巡航时长）
   */
  public setCosmicLevel(level: number, instant = false): void {
    return setCosmicLevelImpl(this, level, instant);
  }


  public stepZoom(direction: 'in' | 'out'): void {
    return stepZoomImpl(this, direction);
  }

  handleTapRaycast(clientX: number, clientY: number): void {
    return handleTapRaycastImpl(this, clientX, clientY);
  }

  public setPhysicsLayerVisible(visible: boolean): void {
    this.cosmicSystem.setPhysicsLayerVisible(visible);
    this.requestFrames(16);
  }

  public setSelectedCosmicBody(bodyId: CosmicBodyId | null): void {
    this.cosmicSystem.setSelectedBody(bodyId);
    this.requestFrames(16);
  }

  public setImperialEpoch(epochId: string | null): void {
    this.cosmicSystem.setImperialEpoch(epochId);
    this.requestFrames(24);
  }

  public setThematicLayers(flags: ThematicLayerFlags): void {
    return setThematicLayersImpl(this, flags);
  }

  public setBibleAtlasFilter(
    eraId: BibleEraId | 'all',
    activeRouteId: string | null,
    showAllRoutes: boolean,
    showCivilizations = true,
    selectedLandmarkId: string | null = null,
    selectedCivId: string | null = null,
  ): void {
    this.cosmicSystem.setBibleAtlasFilter(
      eraId,
      activeRouteId,
      showAllRoutes,
      showCivilizations,
      selectedLandmarkId,
      selectedCivId,
    );
    this.requestFrames(24);
  }

  public setWorldCivilizations(list: WorldCivPinInput[]): void {
    this.cosmicSystem.setWorldCivilizations(list);
    this.requestFrames(12);
  }

  /**
   * 丝滑飞越 4K 地球球面至任意真实经纬度（例如一键飞往保罗罗马航线、雅典、中国殷墟、波斯书珊城或加利利海）
   */
  public flyToGlobeLatLon(latDeg: number, lonDeg: number, level = 0.52, instant = false): void {
    return flyToGlobeLatLonImpl(this, latDeg, lonDeg, level, instant);
  }

  public rotateOrbitBy(deltaTheta: number): void {
    if (this.targetCosmicLevel >= 0.055) {
      this.cosmicOrbit.targetTheta += deltaTheta;
    } else {
      this.targetSpherical.theta += deltaTheta;
    }
    this.requestFrames(28);
  }

  /**
   * 宇宙之旅（事项 216）每帧调一次：直接定层级与镜头方位。层级就是右边拉杆的值，
   * 所以拉杆胶囊跟着走；az 是相对「地球指向太阳」方向的方位角。
   */
  public setJourneyPose(level: number, phi: number, az: number): void {
    this.lastManualInputAt = performance.now();
    this.flightAnim = null;
    const clean = Math.max(1.24, Math.min(7.6, level));
    this.cosmicLevel = clean;
    this.targetCosmicLevel = clean;
    const theta = CosmicUniverseSystem.journeyTheta(az);
    this.cosmicOrbit.phi = phi;
    this.cosmicOrbit.targetPhi = phi;
    this.cosmicOrbit.theta = theta;
    this.cosmicOrbit.targetTheta = theta;
    this.requestFrames(6);
  }

  /** 宇宙之旅只往前送层级、不碰方位（人正转着画面看的时候） */
  public setJourneyLevel(level: number): void {
    this.flightAnim = null;
    const clean = Math.max(1.24, Math.min(7.6, level));
    this.cosmicLevel = clean;
    this.targetCosmicLevel = clean;
    this.requestFrames(6);
  }

  /** 手动模式跟着镜头脚本摆方位：只给目标，镜头自己缓过去；就近转，不绕远 */
  public setJourneyOrbitTarget(phi: number, az: number): void {
    const turn = Math.PI * 2;
    const cur = this.cosmicOrbit.targetTheta;
    const gap = (((CosmicUniverseSystem.journeyTheta(az) - cur) % turn) + turn * 1.5) % turn - Math.PI;
    if (Math.abs(gap) < 1e-4 && Math.abs(this.cosmicOrbit.targetPhi - phi) < 1e-4) return;
    this.cosmicOrbit.targetTheta = cur + gap;
    this.cosmicOrbit.targetPhi = phi;
    this.requestFrames(60);
  }

  /** 宇宙之旅画面开着时关掉太空里的自动慢转：暂停就是定住 */
  idleSpinPaused = false;
  public setIdleSpinPaused(paused: boolean): void {
    this.idleSpinPaused = paused;
    this.cosmicSystem.exactPhi = paused;
    this.requestFrames(40);
  }

  /** 当前镜头姿态（接管后再「继续」时从这里平滑接回脚本） */
  public getJourneyPose(): { level: number; phi: number; az: number; levelBusy: boolean; pointerDown: boolean } {
    return {
      level: this.cosmicLevel,
      phi: this.cosmicOrbit.phi,
      az: this.cosmicOrbit.theta - CosmicUniverseSystem.journeyTheta(0),
      levelBusy: Boolean(this.flightAnim) || Math.abs(this.targetCosmicLevel - this.cosmicLevel) > 0.004,
      pointerDown: this.pointers.size > 0,
    };
  }

  /** 镜头脚本在当前层级的方位（界面层每帧给，飞行镜头用它算转头的角度） */
  public setJourneyScriptLook(phi: number, az: number): void {
    this.cosmicSystem.journeyLook = { theta: CosmicUniverseSystem.journeyTheta(az), phi };
  }

  /** 太空镜头此刻的位置与朝向（飞行连续性检查用） */
  public getJourneyCamera(): number[] {
    const c = this.cosmicSystem.camera;
    return [c.position.x, c.position.y, c.position.z, c.quaternion.x, c.quaternion.y, c.quaternion.z, c.quaternion.w];
  }

  /** 宇宙之旅开始或重看：行星排布、地球朝向回到开场的样子 */
  public resetJourneyStage(): void {
    this.cosmicSystem.resetStageClock((performance.now() - this.clockStart) * 0.001);
    this.requestFrames(6);
  }

  public requestFrames(count = 16): void {
    this.dirtyFrames = Math.max(this.dirtyFrames, count);
    if (!this.isAnimating && !this.disposed) {
      this.tick();
    }
  }

  private tick = (): void => tickImpl(this);

  projectMiniScenePins(w: number, h: number): void {
    return projectMiniScenePinsImpl(this, w, h);
  }

  projectLandmarkPins(w: number, h: number): void {
    return projectLandmarkPinsImpl(this, w, h);
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.cosmicSystem.setAspect(w / h);
    this.renderer.setSize(w, h);
    this.requestFrames(8);
  }

  public dispose(): void {
    return disposeImpl(this);
  }
}
