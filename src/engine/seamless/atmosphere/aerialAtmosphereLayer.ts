/**
 * 空中俯视大气生态层（单群自主飞鸟 + 柔和漂移流云）。
 * 不画风线、不画地面移动阴影、不画任何下落的雨滴 / 白色粒子（D-367 / D-383 / D-389，
 * JOSHUA「风不好看」「方块云影去掉」「白色的东西从上往下走，不好看」），门禁 check-no-wind-lines.mjs。
 * - 纯程序化 2 个 InstancedMesh DrawCall，零外部图片请求；
 * - 全部颜色 100% 源自 tokens.css（readTokenColor）；
 * - 基于经纬度世界锚点偏移，拖动地图时云、鸟留在真实世界空间内流过，不粘屏。
 *
 * 飞鸟行为（JOSHUA 2026-12-14 拍板）：
 * 1. 鸟群由随机定时器「自主孵化」，与拖图手势完全无关——手动地图不再触发鸟群；
 * 2. 全屏同一时刻只出现一群（6–12 只），一群飞完、清场之后才排下一群；
 * 3. 一群必须整体飞出屏幕视野才清场，绝不允许在画面中途凭空消失；
 * 4. 空闲等鸟期间不逐帧重画（仍守 D-404 省电契约），只有一群在飞时才借
 *    render 返回 true 维持 ~24fps 的轻量重画，飞行结束即归零帧。
 */

import * as maplibregl from 'maplibre-gl';
import * as THREE from 'three';
import { readTokenColor } from '../typesAndTargets';
import { createBirdSilhouetteGeometry } from '../birdGeometry';

export interface AtmosphereRenderArgs {
  map: maplibregl.Map;
  renderer: THREE.WebGLRenderer;
  camera: THREE.Camera;
  projMatrix: THREE.Matrix4;
  elapsedSec: number;
  bearingRad: number;
  zoom: number;
  activeMotion?: boolean;
}

const MIN_ZOOM = 9.2;
const SCALE_METERS = 22.0;
const CLOUD_COUNT = 12;
const SPAN_HALF = 190; // 局部范围 ±190 单位（约 ±4.2km），流云仍在此范围内环绕

/** 单群鸟的规模区间：全屏永远只有一群 */
const MIN_FLOCK_BIRDS = 6;
const MAX_FLOCK_BIRDS = 12;
/** 两群之间的随机空窗（毫秒）：一群清场后等这么久才孵下一群 */
const SPAWN_DELAY_MIN_MS = 7000;
const SPAWN_DELAY_MAX_MS = 16000;
/** 定时器到点但视口未就绪（缩放不够/还没首帧）时的重试间隔 */
const SPAWN_RETRY_MS = 3000;
/** 首群孵化延迟：进入地图后先安静一会儿再飞来第一群 */
const FIRST_SPAWN_DELAY_MS = 4500;
/** 单群最长在场时间保险丝（秒）：防止异常投影下鸟群赖着不走 */
const FLOCK_MAX_AGE_SEC = 120;
/** NDC 出屏判定余量：|x|、|y| 超出 1.28 倍 w 才算真正离开画面（含鸟群散布宽度） */
const OFFSCREEN_MARGIN = 1.32;
/** 沿航向探测出屏点的最大距离（局部单位） */
const PROBE_MAX_DIST = 320;
/** 孵化点在出屏点之外再外推的距离：保证整群（含 ±20 沿航向散布）初始就在画面外 */
const SPAWN_MARGIN = 30;

let sharedCloudTexture: THREE.DataTexture | null = null;

function createSoftCloudTexture(): THREE.DataTexture {
  if (sharedCloudTexture) return sharedCloudTexture;
  const S = 128;
  const data = new Uint8Array(S * S * 4);
  const puffs: ReadonlyArray<readonly [number, number, number, number]> = [
    [0.0, 0.02, 0.42, 0.92],
    [-0.24, 0.06, 0.30, 0.72],
    [0.26, 0.04, 0.32, 0.75],
    [-0.10, -0.14, 0.28, 0.65],
    [0.14, 0.14, 0.26, 0.62],
  ];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x / (S - 1)) * 2 - 1;
      const v = (y / (S - 1)) * 2 - 1;
      let acc = 0;
      for (const [px, py, pr, w] of puffs) {
        const d = Math.hypot((u - px) / pr, (v - py) / (pr * 0.85));
        if (d < 1.0) {
          const s = 1 - d * d;
          acc += s * s * w;
        }
      }
      const edgeFade = Math.max(0, Math.min(1, (0.96 - Math.hypot(u, v)) / 0.25));
      const a = Math.min(1, acc * 0.55) * edgeFade;
      const idx = (y * S + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(a * 255);
    }
  }
  const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.userData.shared = true;
  tex.needsUpdate = true;
  sharedCloudTexture = tex;
  return tex;
}

function createBirdWingGeometry(): THREE.BufferGeometry {
  // D-498：改用掠翼剪影几何，俯视不再是一眼可见的三角纸飞机
  return createBirdSilhouetteGeometry({
    span: 1.0,
    tipSweep: -0.5,
    dihedral: 0.16,
    segments: 4,
    bodyLength: 1.1,
    bodyHalfWidth: 0.11,
  });
}

function wrapCoord(v: number, spanHalf: number): number {
  const full = spanHalf * 2;
  return ((((v + spanHalf) % full) + full) % full) - spanHalf;
}

interface FlockMember {
  /** 沿航向的散布偏移（局部单位） */
  along: number;
  /** 垂直航向的散布偏移（局部单位） */
  across: number;
  /** 个体速度抖动（0.94–1.06，保持群体聚拢感） */
  jitter: number;
  /** 个体大小 */
  scale: number;
  /** 摆翅与浮沉相位 */
  phase: number;
}

interface ActiveFlock {
  /** 世界锚点坐标系下的群心起点（不随地图平移，鸟留在真实地理空间） */
  anchorWX: number;
  anchorWZ: number;
  dirX: number;
  dirZ: number;
  /** 群速（局部单位/秒） */
  speed: number;
  alt: number;
  spawnWallMs: number;
  /** 是否已有鸟进入过视野：只有进过屏的群才允许「整群出屏即清场」，防止孵化瞬间被误杀 */
  hasEnteredView: boolean;
  members: FlockMember[];
}

export class AerialAtmosphereLayer {
  private readonly scene = new THREE.Scene();
  private readonly birdMesh: THREE.InstancedMesh;
  private readonly cloudMesh: THREE.InstancedMesh;
  private readonly cloudTex: THREE.DataTexture;
  private readonly dummy = new THREE.Object3D();
  private readonly clipVec = new THREE.Vector4();
  private readonly rotXMat = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  private readonly localMat = new THREE.Matrix4();
  private readonly scaleVec = new THREE.Vector3();
  private readonly projLocalMat = new THREE.Matrix4();
  private lastMatrixStepSec = -10;
  private lastElevLat = Number.NaN;
  private lastElevLon = Number.NaN;
  private cachedBaseElev = 120;
  /** 只在有人操作或旁白播放时走的动画时钟（流云沿用）；空闲时云定格，地图不再逐帧重画（D-404） */
  private animClock = 0;
  private lastElapsedSec = Number.NaN;
  private wasAnimating = true;

  /** 当前在飞的那一群；null = 空场等鸟 */
  private flock: ActiveFlock | null = null;
  private spawnTimerId: number | null = null;
  private lastMap: maplibregl.Map | null = null;
  private lastSeenZoom = Number.NaN;
  /** 最近一帧的 worldShift（世界锚点偏移），孵化时把群心换算成世界锚点坐标 */
  private lastShiftX = 0;
  private lastShiftZ = 0;
  private lastFlockBirdCount = 0;
  private flockEverSpawned = false;
  private disposed = false;

  private readonly clouds: Array<{
    x0: number;
    z0: number;
    vx: number;
    vz: number;
    alt: number;
    sx: number;
    sz: number;
    rot: number;
  }> = [];

  public constructor() {
    const cBird = new THREE.Color(readTokenColor('--world-rock-deep'));
    const cCloud = new THREE.Color(readTokenColor('--arch-linen')).lerp(
      new THREE.Color(readTokenColor('--world-sky-horizon')),
      0.5,
    );

    const birdGeo = createBirdWingGeometry();
    const birdMat = new THREE.MeshBasicMaterial({ color: cBird, side: THREE.DoubleSide });
    this.birdMesh = new THREE.InstancedMesh(birdGeo, birdMat, MAX_FLOCK_BIRDS);
    this.birdMesh.frustumCulled = false;
    this.birdMesh.count = 0;
    this.birdMesh.visible = false;

    this.cloudTex = createSoftCloudTexture();
    const cloudGeo = new THREE.PlaneGeometry(1, 1);
    cloudGeo.rotateX(-Math.PI / 2);
    const cloudMat = new THREE.MeshBasicMaterial({
      map: this.cloudTex,
      color: cCloud,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.cloudMesh = new THREE.InstancedMesh(cloudGeo, cloudMat, CLOUD_COUNT);
    this.cloudMesh.frustumCulled = false;

    this.scene.add(this.birdMesh, this.cloudMesh);

    // 初始化 12 朵柔云（流云仍是常驻环绕，与鸟群无关）
    for (let i = 0; i < CLOUD_COUNT; i++) {
      const ang = (i / CLOUD_COUNT) * Math.PI * 2;
      const rad = 35 + (i % 4) * 36;
      this.clouds.push({
        x0: Math.cos(ang) * rad,
        z0: Math.sin(ang) * rad,
        vx: 1.65 + (i % 3) * 0.35,
        vz: 0.72 + (i % 2) * 0.25,
        alt: 46 + (i % 3) * 8,
        sx: 46 + (i % 4) * 14,
        sz: 34 + (i % 3) * 11,
        rot: (i * 0.7) % Math.PI,
      });
    }

    // 第一群鸟：进入地图后安静几秒再随机飞来，之后每群清场再随机空窗
    this.scheduleNextSpawn(FIRST_SPAWN_DELAY_MS + Math.random() * 4000);
  }

  /** 排下一次孵化；同一时刻只允许一个定时器 */
  private scheduleNextSpawn(delayMs?: number): void {
    if (this.spawnTimerId !== null) {
      clearTimeout(this.spawnTimerId);
      this.spawnTimerId = null;
    }
    if (this.disposed) return;
    const delay =
      delayMs ?? SPAWN_DELAY_MIN_MS + Math.random() * (SPAWN_DELAY_MAX_MS - SPAWN_DELAY_MIN_MS);
    this.spawnTimerId = window.setTimeout(() => {
      this.spawnTimerId = null;
      this.trySpawnFlock();
    }, delay);
  }

  /** 定时器到点：视口没就绪就再等等，就绪且空场才孵化一群 */
  private trySpawnFlock(): void {
    if (this.disposed) return;
    if (this.flock !== null) return; // 已有一群在飞，绝不再叠一群
    if (
      this.lastMap === null ||
      Number.isNaN(this.lastSeenZoom) ||
      this.lastSeenZoom < MIN_ZOOM
    ) {
      this.scheduleNextSpawn(SPAWN_RETRY_MS);
      return;
    }
    this.spawnFlock();
    // 空场期间渲染循环已停，孵化后主动敲一帧把循环叫醒
    this.lastMap.triggerRepaint();
  }

  /**
   * 孵化一群：随机航向、随机高度、随机群速；
   * 群心放在「沿反航向离开画面」的出屏点之外，保证整群从画面外入场、横穿视野、再整体飞出对面。
   */
  private spawnFlock(): void {
    const dirAng = Math.random() * Math.PI * 2;
    const dirX = Math.cos(dirAng);
    const dirZ = Math.sin(dirAng);
    const alt = 18 + Math.random() * 26;

    // 以最近一帧的局部投影矩阵做视锥出屏判定（局部原点 = 当前地图中心）
    const proj = this.projLocalMat;
    const insideView = (x: number, z: number): boolean => {
      this.clipVec.set(x, alt, z, 1).applyMatrix4(proj);
      const w = this.clipVec.w;
      return (
        w > 0 &&
        Math.abs(this.clipVec.x) < OFFSCREEN_MARGIN * w &&
        Math.abs(this.clipVec.y) < OFFSCREEN_MARGIN * w &&
        this.clipVec.z < w &&
        this.clipVec.z > -w
      );
    };
    // 从局部原点沿 (dx,dz) 走，第一次出屏的距离（原点已在屏外则返回 0）
    const exitDist = (dx: number, dz: number): number => {
      if (!insideView(0, 0)) return 0;
      let lo = 0;
      let hi = 4;
      while (hi <= PROBE_MAX_DIST && insideView(dx * hi, dz * hi)) {
        lo = hi;
        hi *= 2;
      }
      if (hi > PROBE_MAX_DIST) return PROBE_MAX_DIST;
      for (let k = 0; k < 22; k++) {
        const mid = (lo + hi) / 2;
        if (insideView(dx * mid, dz * mid)) lo = mid;
        else hi = mid;
      }
      return hi;
    };

    // 反航向的出屏距离 = 入场距离；再外推 SPAWN_MARGIN，让含散布的整群初始都在画面外
    const entryDist = Math.min(exitDist(-dirX, -dirZ), PROBE_MAX_DIST);
    const cx = -dirX * (entryDist + SPAWN_MARGIN);
    const cz = -dirZ * (entryDist + SPAWN_MARGIN);
    // 群速按全程纵深自适应：俯视越深视锥纵深越长，速度等比放大，
    // 保证屏幕上「入场→横穿→离场」节奏恒定在 ~17s，不会出现长时间地平线爬行
    const crossEstimate = entryDist * 2 + SPAWN_MARGIN * 2;
    const speed = Math.min(46, Math.max(16, crossEstimate / 17));

    const n = MIN_FLOCK_BIRDS + Math.floor(Math.random() * (MAX_FLOCK_BIRDS - MIN_FLOCK_BIRDS + 1));
    const members: FlockMember[] = [];
    for (let i = 0; i < n; i++) {
      members.push({
        along: (Math.random() - 0.5) * 40,
        across: (Math.random() - 0.5) * 22,
        jitter: 0.94 + Math.random() * 0.12,
        scale: 1.05 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
      });
    }

    this.flock = {
      anchorWX: cx + this.lastShiftX,
      anchorWZ: cz + this.lastShiftZ,
      dirX,
      dirZ,
      speed,
      alt,
      spawnWallMs: performance.now(),
      hasEnteredView: false,
      members,
    };
    this.birdMesh.count = n;
    this.flockEverSpawned = true;
  }

  /** 一群整体清场：回到空场状态，随机空窗后孵下一群 */
  private despawnFlock(): void {
    if (this.flock !== null) {
      this.lastFlockBirdCount = this.flock.members.length;
      this.flock = null;
    }
    this.birdMesh.count = 0;
    this.birdMesh.visible = false;
    this.scheduleNextSpawn();
  }

  public render(args: AtmosphereRenderArgs): boolean {
    const { map, renderer, camera, projMatrix, zoom, activeMotion = true } = args;
    this.lastMap = map;
    this.lastSeenZoom = zoom;
    if (zoom < MIN_ZOOM) return false;
    const dt = Number.isNaN(this.lastElapsedSec) ? 0 : Math.max(0, Math.min(0.1, args.elapsedSec - this.lastElapsedSec));
    this.lastElapsedSec = args.elapsedSec;
    if (activeMotion) this.animClock += dt;
    const elapsedSec = this.animClock;
    const justStopped = this.wasAnimating && !activeMotion;
    this.wasAnimating = activeMotion;

    const fadeZoom = Math.min(1, Math.max(0, (zoom - MIN_ZOOM) / 1.4));

    const center = map.getCenter();
    const cosLat = Math.max(0.2, Math.cos((center.lat * Math.PI) / 180));
    const metersPerDegLon = 111320 * cosLat;
    const metersPerDegLat = 111320;
    // 世界锚点偏移：地图移动时云和鸟保持真实地理流向，不会黏着镜头走
    const worldShiftX = (center.lng * metersPerDegLon) / SCALE_METERS;
    const worldShiftZ = (-center.lat * metersPerDegLat) / SCALE_METERS;
    if (
      Number.isNaN(this.lastElevLat) ||
      Math.abs(center.lat - this.lastElevLat) > 0.0005 ||
      Math.abs(center.lng - this.lastElevLon) > 0.0005
    ) {
      const queried = map.queryTerrainElevation([center.lng, center.lat]);
      if (queried !== null) {
        this.cachedBaseElev = queried;
        this.lastElevLat = center.lat;
        this.lastElevLon = center.lng;
      }
    }
    const baseElev = this.cachedBaseElev;

    // 局部投影矩阵先合成：鸟群出屏判定与孵化定位都依赖它
    const merc = maplibregl.MercatorCoordinate.fromLngLat([center.lng, center.lat], baseElev + 2.0);
    const scale = merc.meterInMercatorCoordinateUnits() * SCALE_METERS;
    this.localMat
      .makeTranslation(merc.x, merc.y, merc.z)
      .scale(this.scaleVec.set(scale, -scale, scale))
      .multiply(this.rotXMat);
    this.projLocalMat.copy(projMatrix).multiply(this.localMat);

    const flockActive = this.flock !== null;
    const shouldUpdateInstances =
      flockActive ||
      movedSinceLastCheck(worldShiftX, worldShiftZ, this.lastShiftX, this.lastShiftZ) ||
      justStopped ||
      Math.abs(elapsedSec - this.lastMatrixStepSec) >= 0.016;

    if (shouldUpdateInstances) {
      this.lastMatrixStepSec = elapsedSec;
      this.lastShiftX = worldShiftX;
      this.lastShiftZ = worldShiftZ;

      // 1. 飞鸟：单群状态机，飞行进度走真实墙钟（不依赖手势时钟）
      this.birdMesh.visible = flockActive;
      if (this.flock !== null) {
        const fl = this.flock;
        const ageSec = (performance.now() - fl.spawnWallMs) / 1000;
        const wallNow = ageSec;
        const perpX = -fl.dirZ;
        const perpZ = fl.dirX;
        let allOffscreen = true;        for (let i = 0; i < fl.members.length; i++) {
          const m = fl.members[i];
          const travel = fl.speed * m.jitter * ageSec;
          const wx =
            fl.anchorWX + fl.dirX * (travel + m.along) + perpX * m.across - worldShiftX;
          const wz =
            fl.anchorWZ + fl.dirZ * (travel + m.along) + perpZ * m.across - worldShiftZ;
          const flap = Math.sin(wallNow * 8.8 + m.phase);
          const wingScaleY = 0.55 + Math.abs(flap) * 0.95;
          const heading = Math.atan2(fl.dirX, -fl.dirZ);

          this.dummy.position.set(wx, fl.alt + Math.sin(wallNow * 1.4 + m.phase) * 0.8, wz);
          this.dummy.rotation.set(0, -heading, flap * 0.16);
          this.dummy.scale.set(m.scale * fadeZoom, m.scale * wingScaleY, m.scale * fadeZoom);
          this.dummy.updateMatrix();
          this.birdMesh.setMatrixAt(i, this.dummy.matrix);

          // 出屏判定：整群每只都离开视野才算飞完，绝不在画面中途清场
          this.clipVec.set(wx, fl.alt, wz, 1).applyMatrix4(this.projLocalMat);
          const w = this.clipVec.w;
          const onScreen =
            w > 0 &&
            Math.abs(this.clipVec.x) < OFFSCREEN_MARGIN * w &&
            Math.abs(this.clipVec.y) < OFFSCREEN_MARGIN * w &&
            this.clipVec.z < w &&
            this.clipVec.z > -w;
          if (onScreen) {
            allOffscreen = false;
            fl.hasEnteredView = true;
          }
        }
        this.birdMesh.instanceMatrix.needsUpdate = true;
        // 清场条件：进过视野之后整群出屏才算飞完；孵化瞬间「尚未入屏」不算
        if ((fl.hasEnteredView && allOffscreen) || ageSec > FLOCK_MAX_AGE_SEC) this.despawnFlock();
      }

      // 2. 流云（沿用交互时钟，行为不变）
      const cloudMat = this.cloudMesh.material as THREE.MeshBasicMaterial;
      cloudMat.opacity = 0.22 * fadeZoom;

      for (let i = 0; i < CLOUD_COUNT; i++) {
        const c = this.clouds[i];
        const cx = wrapCoord(c.x0 + c.vx * elapsedSec - worldShiftX * 0.72, SPAN_HALF * 1.15);
        const cz = wrapCoord(c.z0 + c.vz * elapsedSec - worldShiftZ * 0.72, SPAN_HALF * 1.15);
        this.dummy.position.set(cx, c.alt, cz);
        this.dummy.rotation.set(0, c.rot, 0);
        this.dummy.scale.set(c.sx * fadeZoom, 1, c.sz * fadeZoom);
        this.dummy.updateMatrix();
        this.cloudMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.cloudMesh.instanceMatrix.needsUpdate = true;
    }

    camera.projectionMatrix = this.projLocalMat;
    renderer.resetState();
    renderer.render(this.scene, camera);

    if (typeof window !== 'undefined') {
      (window as unknown as Record<string, unknown>).__atmosphereAudit = {
        birdCount: this.flock !== null ? this.flock.members.length : this.lastFlockBirdCount,
        flockActive: this.flock !== null,
        flockSeen: this.flockEverSpawned,
        cloudCount: CLOUD_COUNT,
      };
    }

    return activeMotion || justStopped || this.flock !== null;
  }

  public dispose(): void {
    this.disposed = true;
    if (this.spawnTimerId !== null) {
      clearTimeout(this.spawnTimerId);
      this.spawnTimerId = null;
    }
    this.lastMap = null;
    if (!this.cloudTex.userData?.shared) this.cloudTex.dispose();
    this.scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
      for (const mt of mats) mt.dispose();
    });
  }
}

/** 地图是否移动过（世界锚点偏移变化超阈值） */
function movedSinceLastCheck(
  shiftX: number,
  shiftZ: number,
  lastX: number,
  lastZ: number,
): boolean {
  return Math.abs(shiftX - lastX) > 0.05 || Math.abs(shiftZ - lastZ) > 0.05;
}
