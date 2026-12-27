/**
 * 3D 航路载具与尾迹运行时（Three.js CustomLayer 子模块）
 *
 * - 支持 GLB 3D 载具异步缓存加载（roman-grain-ship / galilee-boat / noah-ark-hull / egyptian-chariot）；
 * - 8 向骆驼商队（camel_8dir.webp）与出埃及云柱程序化造型；
 * - 徒步 / 被掳行旅：三人小队（村落同款 8 向手绘人物）+ 静态地面影子，只在路线推进时迈步（D-507）；
 * - 高空光学尺度补偿（zoom < 12 平滑保底约 34px，防高空缩成 1px）；
 * - 海船加挂船尾 V 形水波尾迹 + 风浪纵摇横摇；全部颜色取自 tokens.css。
 */

import * as maplibregl from 'maplibre-gl';
import * as THREE from 'three';
import type { JourneyWeather, TravelMode } from '../../data/journeys/types';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { computeEightDirCell } from '../spectacle/directionalSpriteSheet';
import { mapDioramasOn } from './museumFocusState';
import { readTokenColor } from './typesAndTargets';

export interface VoyageFrameMatrixInput {
  renderer: THREE.WebGLRenderer;
  camera: THREE.Camera;
  mainMatrix: THREE.Matrix4;
  fallbackMatrix: THREE.Matrix4;
  projectionTransition: number;
  zoom: number;
  elapsedSec: number;
  bearingRad: number;
}

export interface VoyageRenderContext extends VoyageFrameMatrixInput {
  map: maplibregl.Map;
  lon: number;
  lat: number;
  headingDeg: number;
  mode: TravelMode;
  weather?: JourneyWeather;
  onAssetReady: () => void;
}

interface GlbAssetMeta {
  url: string;
  realMeters: number;
  minPxFar: number;
  fallbackSprite: string;
  isMaritime: boolean;
}

/** 徒步行旅小队：领头一人在前，两人随后（局部坐标，前方为 -Z）；图集与村落人群同款 8 向手绘人物 */
const WALKER_PARTIES: Partial<Record<TravelMode, readonly string[]>> = {
  foot_party: ['/sprites/crowd/shepherd_8dir.webp', '/sprites/crowd/ot_man_1_8dir.webp', '/sprites/crowd/galilee_fisherman_8dir.webp'],
  exile_march: ['/sprites/crowd/ot_man_1_8dir.webp', '/sprites/crowd/ot_woman_1_8dir.webp', '/sprites/crowd/ot_elder_8dir.webp'],
};
const WALKER_SLOTS: readonly [number, number][] = [[0, -4.2], [-3.6, 3.4], [3.8, 4.6]];
const WALKER_HEIGHT = 13;

/** 船、方舟、战车平时用手绘图片（D-520）；原图船头、车辕都朝左 */
const VEHICLE_PICTURES: Partial<Record<TravelMode, { url: string; aspect: number }>> = {
  roman_ship: { url: '/sprites/props-ext/vessel_roman_grain_ship.webp', aspect: 768 / 692 },
  galilee_boat: { url: '/sprites/props-ext/vessel_galilee_boat_sail.webp', aspect: 756 / 768 },
  ark: { url: '/sprites/genesis/noah_ark.webp', aspect: 1 },
  chariot_army: { url: '/sprites/props-ext/vehicle_egypt_chariot.webp', aspect: 768 / 628 },
  exodus_pillar: { url: '/sprites/sacred/pillar_of_cloud.webp', aspect: 1 },
};

interface WalkerSprite {
  mesh: THREE.Mesh;
  tex: THREE.Texture;
  /** 各人迈步相位错开，免得三人齐步像阅兵 */
  phase: number;
}

const GLB_META: Partial<Record<TravelMode, GlbAssetMeta>> = {
  roman_ship: {
    url: '/models/roman-grain-ship.glb',
    realMeters: 36,
    minPxFar: 38,
    fallbackSprite: '/sprites/props-ext/vessel_roman_grain_ship.webp',
    isMaritime: true,
  },
  galilee_boat: {
    url: '/models/galilee-boat.glb',
    realMeters: 12,
    minPxFar: 32,
    fallbackSprite: '/sprites/props-ext/vessel_galilee_boat_sail.webp',
    isMaritime: true,
  },
  ark: {
    url: '/models/noah-ark-hull.glb',
    realMeters: 135,
    minPxFar: 42,
    fallbackSprite: '/sprites/props-ext/vessel_tarshish_ship.webp',
    isMaritime: true,
  },
  chariot_army: {
    url: '/models/egyptian-chariot.glb',
    realMeters: 8,
    minPxFar: 28,
    fallbackSprite: '/sprites/crowd/camel_8dir.webp',
    isMaritime: false,
  },
};

function createWakeTexture(foamColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    // V 形船尾泡沫波纹（前窄后宽，向后消散）
    for (let i = 0; i < 2; i++) {
      const sign = i === 0 ? -1 : 1;
      const grad = ctx.createLinearGradient(64, 10, 64 + sign * 48, 124);
      grad.addColorStop(0, foamColor);
      grad.addColorStop(1, readTokenColor('--world-tuft-mask-clear'));
      ctx.strokeStyle = grad;
      ctx.lineWidth = 5;
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.moveTo(64 + sign * 4, 8);
      ctx.quadraticCurveTo(64 + sign * 24, 62, 64 + sign * 52, 124);
      ctx.stroke();
    }
    const centerGrad = ctx.createLinearGradient(64, 12, 64, 118);
    centerGrad.addColorStop(0, foamColor);
    centerGrad.addColorStop(1, readTokenColor('--world-tuft-mask-clear'));
    ctx.fillStyle = centerGrad;
    ctx.globalAlpha = 0.32;
    ctx.beginPath();
    ctx.moveTo(60, 12);
    ctx.lineTo(68, 12);
    ctx.lineTo(90, 118);
    ctx.lineTo(38, 118);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class VoyageVehicleRuntime {
  private scene = new THREE.Scene();
  private headingGroup = new THREE.Group();
  private motionGroup = new THREE.Group();
  private texLoader = new THREE.TextureLoader();
  private pictureMesh: THREE.Mesh | null = null;
  private glbCache = new Map<string, THREE.Group>();
  private glbLoading = new Set<string>();
  private spriteTexCache = new Map<string, THREE.Texture>();
  private wakeMesh: THREE.Mesh | null = null;
  private activeKey = '';
  private activeGlbAttached = false;
  private camelMesh: THREE.Mesh | null = null;
  private camelTex: THREE.Texture | null = null;
  private beaconRing: THREE.Mesh | null = null;
  private walkers: WalkerSprite[] = [];
  private lastPos: [number, number] | null = null;
  private walkUntilSec = 0;
  private lastElapsedSec = 0;
  private lightsReady = false;
  private lastScreenDriftPx = 0;

  constructor() {
    this.headingGroup.add(this.motionGroup);
    this.scene.add(this.headingGroup);
  }

  private ensureLights(): void {
    if (this.lightsReady) return;
    this.lightsReady = true;
    const hemi = new THREE.HemisphereLight(
      new THREE.Color(readTokenColor('--world-hemi-sky')),
      new THREE.Color(readTokenColor('--world-hemi-ground')),
      1.35,
    );
    const dir = new THREE.DirectionalLight(new THREE.Color(readTokenColor('--world-sun')), 1.75);
    dir.position.set(1.2, 2.2, 1.1);
    this.scene.add(hemi, dir);
  }

  private clearMotionGroup(): void {
    while (this.motionGroup.children.length > 0) {
      const child = this.motionGroup.children[0];
      this.motionGroup.remove(child);
    }
    this.wakeMesh = null;
    this.camelMesh = null;
    this.camelTex = null;
    this.beaconRing = null;
    for (const w of this.walkers) w.tex.dispose();
    this.walkers = [];
    this.lastPos = null;
    this.pictureMesh = null;
    this.activeGlbAttached = false;
  }

  private loadTextureCached(url: string, onReady: () => void): THREE.Texture {
    const full = resolveAssetUrl(url);
    const cached = this.spriteTexCache.get(full);
    if (cached) return cached;
    const tex = this.texLoader.load(full, () => onReady());
    tex.colorSpace = THREE.SRGBColorSpace;
    this.spriteTexCache.set(full, tex);
    return tex;
  }

  private attachNormalizedGlb(prototype: THREE.Group, realMeters: number): void {
    const clone = prototype.clone(true);
    // 所有仓库载具 GLB 在 Blender 中均以 +X 为车头/船首，绕 Y 旋转 +PI/2 对齐局部前方 (-Z)
    clone.rotation.set(0, Math.PI * 0.5, 0);
    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const nativeLen = Math.max(0.01, size.z, size.x);
    const norm = realMeters / nativeLen;
    clone.scale.setScalar(norm);
    clone.position.set(-center.x * norm, -box.min.y * norm, -center.z * norm);
    this.motionGroup.add(clone);
  }

  private addWakePlane(realMeters: number): void {
    const wakeTex = createWakeTexture(readTokenColor('--world-water-foam'));
    const geo = new THREE.PlaneGeometry(realMeters * 0.85, realMeters * 2.1);
    geo.rotateX(-Math.PI * 0.5);
    const mat = new THREE.MeshBasicMaterial({
      map: wakeTex,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      side: THREE.DoubleSide, forceSinglePass: true,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 0.25, realMeters * 1.15);
    this.motionGroup.add(mesh);
    this.wakeMesh = mesh;
  }

  private addGroundBeaconRing(radius: number): void {
    if (!mapDioramasOn()) return; // 脚下光环属于三维队标，图片不配
    const geo = new THREE.RingGeometry(radius * 0.72, radius, 28);
    geo.rotateX(-Math.PI * 0.5);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(readTokenColor('--arch-gold-bright')),
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide, forceSinglePass: true,
    });
    const ring = new THREE.Mesh(geo, mat);
    ring.position.set(0, 0.2, 0);
    this.motionGroup.add(ring);
    this.beaconRing = ring;
  }

  private buildModeVisual(mode: TravelMode, onAssetReady: () => void): void {
    this.ensureLights();
    this.clearMotionGroup();

    const picture = mapDioramasOn() ? undefined : VEHICLE_PICTURES[mode];
    if (picture) {
      const width = GLB_META[mode]?.realMeters ?? 16;
      const geo = new THREE.PlaneGeometry(width, width / picture.aspect);
      geo.translate(0, (width / picture.aspect) * 0.5, 0);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          map: this.loadTextureCached(picture.url, onAssetReady),
          transparent: true,
          alphaTest: 0.2,
          side: THREE.DoubleSide, forceSinglePass: true,
          color: new THREE.Color(readTokenColor('--world-sprite-tint')),
        }),
      );
      this.motionGroup.add(mesh);
      this.pictureMesh = mesh;
      return;
    }

    const glbMeta = GLB_META[mode];
    if (glbMeta) {
      if (glbMeta.isMaritime) this.addWakePlane(glbMeta.realMeters);
      this.addGroundBeaconRing(glbMeta.realMeters * 0.55);

      const cached = this.glbCache.get(glbMeta.url);
      if (cached) {
        this.attachNormalizedGlb(cached, glbMeta.realMeters);
        this.activeGlbAttached = true;
        return;
      }

      // GLB 就绪前先挂精灵占位，避免空白帧
      const tex = this.loadTextureCached(glbMeta.fallbackSprite, onAssetReady);
      const geo = new THREE.PlaneGeometry(glbMeta.realMeters * 0.9, glbMeta.realMeters * 0.72);
      geo.translate(0, glbMeta.realMeters * 0.36, 0);
      const placeholder = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          alphaTest: 0.2,
          side: THREE.DoubleSide, forceSinglePass: true,
          color: new THREE.Color(readTokenColor('--world-sprite-tint')),
        }),
      );
      placeholder.name = 'glb-placeholder';
      this.motionGroup.add(placeholder);

      if (!this.glbLoading.has(glbMeta.url)) {
        this.glbLoading.add(glbMeta.url);
        void import('three/examples/jsm/loaders/GLTFLoader.js')
          .then(({ GLTFLoader }) => {
            new GLTFLoader().load(
              resolveAssetUrl(glbMeta.url),
              (gltf) => {
                this.glbCache.set(glbMeta.url, gltf.scene);
                this.glbLoading.delete(glbMeta.url);
                if (this.activeKey.startsWith(`${mode}:`)) {
                  const ph = this.motionGroup.getObjectByName('glb-placeholder');
                  if (ph) this.motionGroup.remove(ph);
                  if (!this.activeGlbAttached) {
                    this.attachNormalizedGlb(gltf.scene, glbMeta.realMeters);
                    this.activeGlbAttached = true;
                  }
                }
                onAssetReady();
              },
              undefined,
              () => {
                this.glbLoading.delete(glbMeta.url);
              },
            );
          })
          .catch(() => {
            this.glbLoading.delete(glbMeta.url);
          });
      }
      return;
    }

    if (mode === 'camel_caravan') {
      const tex = this.loadTextureCached('/sprites/crowd/camel_8dir.webp', onAssetReady).clone();
      tex.needsUpdate = true;
      tex.repeat.set(1 / 5, 1 / 4);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.camelTex = tex;
      const geo = new THREE.PlaneGeometry(16, 16);
      geo.translate(0, 8, 0);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          alphaTest: 0.22,
          side: THREE.DoubleSide, forceSinglePass: true,
          color: new THREE.Color(readTokenColor('--world-sprite-tint')),
        }),
      );
      this.motionGroup.add(mesh);
      this.camelMesh = mesh;
      this.addGroundBeaconRing(10);
      return;
    }

    if (mode === 'exodus_pillar') {
      const colGeo = new THREE.CylinderGeometry(2.2, 4.2, 26, 16, 1, true);
      colGeo.translate(0, 13, 0);
      const colMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(readTokenColor('--world-sun')),
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide, forceSinglePass: false,
        depthWrite: false,
      });
      this.motionGroup.add(new THREE.Mesh(colGeo, colMat));
      this.addGroundBeaconRing(9);
      return;
    }

    const party = WALKER_PARTIES[mode] ?? (mapDioramasOn() ? undefined : WALKER_PARTIES.foot_party);
    if (party) {
      this.buildWalkerParty(party, onAssetReady);
      return;
    }

    // 其余未单列的陆路方式：小号暖金队标
    const coneGeo = new THREE.ConeGeometry(4.5, 12, 16);
    coneGeo.rotateX(-Math.PI * 0.5);
    coneGeo.translate(0, 3.2, 0);
    const coneMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(readTokenColor('--world-trail-active')),
      emissive: new THREE.Color(readTokenColor('--arch-gold')),
      emissiveIntensity: 0.45,
      roughness: 0.45,
    });
    this.motionGroup.add(new THREE.Mesh(coneGeo, coneMat));
    this.addGroundBeaconRing(8);
  }

  /**
   * 徒步行旅（JOSHUA 2026-12-16 嫌约 11 路线上的金色锥形 + 脉冲光环不好看）：
   * 换成三个手绘行人，脚下一块淡影子；不加光环、不脉动，只在路线推进时迈步（D-404 动必有因）。
   */
  private buildWalkerParty(party: readonly string[], onAssetReady: () => void): void {
    // 柔边地面影子：令牌 --world-shadow-core 渐到 --world-shadow-edge，不画实色圆片
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const g2d = canvas.getContext('2d');
    if (g2d) {
      const grad = g2d.createRadialGradient(32, 32, 2, 32, 32, 31);
      grad.addColorStop(0, readTokenColor('--world-shadow-core'));
      grad.addColorStop(0.55, readTokenColor('--world-shadow-mid'));
      grad.addColorStop(1, readTokenColor('--world-shadow-edge'));
      g2d.fillStyle = grad;
      g2d.fillRect(0, 0, 64, 64);
    }
    const shadowGeo = new THREE.PlaneGeometry(2, 2);
    shadowGeo.rotateX(-Math.PI * 0.5);
    const shadow = new THREE.Mesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(canvas),
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      }),
    );
    shadow.scale.set(7.5, 1, 9.5);
    shadow.position.set(0, 0.15, 0.4);
    this.motionGroup.add(shadow);

    party.forEach((url, i) => {
      const tex = this.loadTextureCached(url, onAssetReady).clone();
      tex.needsUpdate = true;
      tex.repeat.set(1 / 5, 1 / 4);
      tex.offset.set(0, 3 / 4);
      tex.colorSpace = THREE.SRGBColorSpace;
      const geo = new THREE.PlaneGeometry(WALKER_HEIGHT, WALKER_HEIGHT);
      geo.translate(0, WALKER_HEIGHT * 0.5, 0);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          alphaTest: 0.22,
          side: THREE.DoubleSide, forceSinglePass: true,
          color: new THREE.Color(readTokenColor('--world-sprite-tint')),
        }),
      );
      const [x, z] = WALKER_SLOTS[i] ?? [0, 0];
      mesh.position.set(x, 0, z);
      this.motionGroup.add(mesh);
      this.walkers.push({ mesh, tex, phase: i * 1.3 });
    });
  }

  private updateWalkers(ctx: VoyageRenderContext, headingRad: number): void {
    // 位置在变才迈步；到站或暂停 0.4 秒后站定
    const moved = !this.lastPos || Math.abs(this.lastPos[0] - ctx.lon) + Math.abs(this.lastPos[1] - ctx.lat) > 1e-7;
    this.lastPos = [ctx.lon, ctx.lat];
    this.lastElapsedSec = ctx.elapsedSec;
    if (moved) this.walkUntilSec = ctx.elapsedSec + 0.4;
    const walking = ctx.elapsedSec < this.walkUntilSec;
    const cell = computeEightDirCell(
      Math.sin(headingRad),
      -Math.cos(headingRad),
      Math.sin(ctx.bearingRad),
      Math.cos(ctx.bearingRad),
    );
    for (const w of this.walkers) {
      const row = walking ? Math.floor(ctx.elapsedSec * 5 + w.phase) % 4 : 0;
      w.tex.offset.set(cell.col / 5, (3 - row) / 4);
      w.mesh.rotation.y = ctx.bearingRad + headingRad;
      w.mesh.scale.x = cell.flipX;
    }
  }

  public isVehicleReady(): boolean {
    return this.motionGroup.children.length > 0;
  }

  /** 行人刚停步还没站定：再要一两帧画成站姿，免得停在迈步半途 */
  public needsSettleFrame(): boolean {
    return this.walkers.length > 0 && this.lastElapsedSec < this.walkUntilSec + 0.1;
  }

  public getScreenDriftPx(): number {
    return this.lastScreenDriftPx;
  }

  public render(ctx: VoyageRenderContext): boolean {
    const key = `${ctx.mode}:${ctx.weather ?? 'calm'}`;
    if (this.activeKey !== key) {
      this.activeKey = key;
      this.buildModeVisual(ctx.mode, ctx.onAssetReady);
    }

    const glbMeta = GLB_META[ctx.mode];
    const realMeters = glbMeta?.realMeters ?? 16;
    const minPxFar = glbMeta?.minPxFar ?? 28;
    const isMaritime = Boolean(glbMeta?.isMaritime);

    // 全缩放光学尺度补偿：近景保底 46px 清晰展示船体与桅帆，高空保底 minPxFar (38px) 防缩成像素点
    const cosLat = Math.max(0.2, Math.cos((ctx.lat * Math.PI) / 180));
    const metersPerPixel = (78271.517 * cosLat) / Math.pow(2, ctx.zoom);
    const nearMix = Math.min(1, Math.max(0, (ctx.zoom - 6) / 5));
    const minPx = minPxFar + nearMix * (48 - minPxFar);
    const minMeters = minPx * metersPerPixel;
    const targetMeters = Math.max(realMeters, minMeters);
    const opticalScale = Math.max(1, targetMeters / realMeters);

    const headingRad = (ctx.headingDeg * Math.PI) / 180;
    this.headingGroup.rotation.set(0, -headingRad, 0);

    // 动效：海船波浪横摇/纵摇，风浪天气加大振幅；地面光标脉动
    if (isMaritime) {
      const stormMul = ctx.weather === 'storm' ? 2.4 : ctx.weather === 'headwind' ? 1.5 : 1;
      const spd = ctx.weather === 'storm' ? 3.4 : 2.1;
      this.motionGroup.position.y = Math.sin(ctx.elapsedSec * spd) * 0.45 * stormMul;
      this.motionGroup.rotation.z = Math.sin(ctx.elapsedSec * (spd * 0.85)) * 0.065 * stormMul;
      this.motionGroup.rotation.x = Math.cos(ctx.elapsedSec * (spd * 0.65)) * 0.04 * stormMul;
      if (this.wakeMesh) {
        const pulse = 0.92 + 0.14 * Math.sin(ctx.elapsedSec * 4.2);
        this.wakeMesh.scale.set(1, 1, pulse);
      }
    } else {
      this.motionGroup.position.y = 0;
      this.motionGroup.rotation.set(0, 0, 0);
    }

    if (this.camelMesh && this.camelTex) {
      // 8 向精灵朝向实时适配当前相机方位角与路线切线
      const dx = Math.sin(headingRad);
      const dz = -Math.cos(headingRad);
      const toCamX = Math.sin(ctx.bearingRad);
      const toCamZ = Math.cos(ctx.bearingRad);
      const cell = computeEightDirCell(dx, dz, toCamX, toCamZ);
      const row = Math.floor(ctx.elapsedSec * 6) % 4;
      this.camelTex.offset.set(cell.col / 5, (3 - row) / 4);
      this.camelMesh.rotation.y = ctx.bearingRad + headingRad;
      this.camelMesh.scale.x = cell.flipX;
    }

    if (this.pictureMesh) {
      // 图片始终正对镜头，按行进方向左右翻面
      this.pictureMesh.rotation.y = ctx.bearingRad + headingRad;
      this.pictureMesh.scale.x = Math.sin(headingRad - ctx.bearingRad) >= 0 ? -1 : 1;
    }

    if (this.walkers.length > 0) this.updateWalkers(ctx, headingRad);

    if (this.beaconRing) {
      const s = 0.92 + 0.16 * Math.sin(ctx.elapsedSec * 3.2);
      this.beaconRing.scale.set(s, s, 1);
    }

    const groundElev = ctx.map.queryTerrainElevation([ctx.lon, ctx.lat]) ?? 0;
    const elev = groundElev + (isMaritime ? 0.6 : 0.8);
    const m = maplibregl.MercatorCoordinate.fromLngLat([ctx.lon, ctx.lat], elev);
    const scale = m.meterInMercatorCoordinateUnits() * opticalScale;
    const rotX = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), Math.PI / 2);
    const localMerc = new THREE.Matrix4()
      .makeTranslation(m.x, m.y, m.z)
      .scale(new THREE.Vector3(scale, -scale, scale))
      .multiply(rotX);
    const mMerc = ctx.fallbackMatrix.clone().multiply(localMerc);

    const tr = Math.min(1, Math.max(0, ctx.projectionTransition));
    let finalMatrix: THREE.Matrix4;
    if (tr <= 0.001) {
      finalMatrix = mMerc;
    } else {
      const GLOBE_RADIUS = 6371008.8;
      const lonRad = (ctx.lon * Math.PI) / 180;
      const latRad = (ctx.lat * Math.PI) / 180;
      const sinLon = Math.sin(lonRad);
      const cosLon = Math.cos(lonRad);
      const sinLat = Math.sin(latRad);
      const cosLatSphere = Math.cos(latRad);
      const spherePos = new THREE.Vector3(sinLon * cosLatSphere, sinLat, cosLon * cosLatSphere);
      const east = new THREE.Vector3(cosLon, 0, -sinLon).normalize();
      const up = spherePos.clone();
      const south = new THREE.Vector3().crossVectors(east, up).normalize();
      const sGlobe = opticalScale / GLOBE_RADIUS;
      const posGlobe = spherePos.multiplyScalar(1 + elev / GLOBE_RADIUS);
      const localGlobe = new THREE.Matrix4()
        .makeBasis(east.multiplyScalar(sGlobe), up.multiplyScalar(sGlobe), south.multiplyScalar(sGlobe))
        .setPosition(posGlobe);
      const mGlobe = ctx.mainMatrix.clone().multiply(localGlobe);
      if (tr >= 0.999) {
        finalMatrix = mGlobe;
      } else {
        finalMatrix = new THREE.Matrix4();
        const me = mMerc.elements;
        const ge = mGlobe.elements;
        const fe = finalMatrix.elements;
        for (let i = 0; i < 16; i++) fe[i] = me[i] * (1 - tr) + ge[i] * tr;
      }
    }

    const e = finalMatrix.elements;
    if (Math.abs(e[15]) > 1e-6) {
      const rect = ctx.map.getCanvas().getBoundingClientRect();
      const px = ((e[12] / e[15]) * 0.5 + 0.5) * rect.width;
      const py = (0.5 - (e[13] / e[15]) * 0.5) * rect.height;
      const mapPt = ctx.map.project([ctx.lon, ctx.lat]);
      this.lastScreenDriftPx = Math.hypot(px - mapPt.x, py - mapPt.y);
    }

    ctx.camera.projectionMatrix = finalMatrix;
    ctx.renderer.resetState();
    ctx.renderer.render(this.scene, ctx.camera);
    return true;
  }

  public dispose(): void {
    this.clearMotionGroup();
    for (const tex of this.spriteTexCache.values()) tex.dispose();
    this.spriteTexCache.clear();
  }
}
