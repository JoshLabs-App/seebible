/**
 * 将章节场景描述（ChapterSceneSpec）接入无缝地球主地图 StageDirector 舞台。
 * - 地图场景里一律不立人物像、不挂名牌，只摆建筑、器物、动植物，像博物馆沙盘（JOSHUA 2026-12-06、2026-12-16，D-509）；
 *   人物只在下方人物栏站着；
 * - 复用 AssetStreamer（4×4 模糊色块 0ms 占位 + 镜头优先分级加载 + 320ms 平滑淡入）；
 * - 每类资产一个 InstancedMesh，经 StageCrowdRuntime 自动接入 30m 真实地形贴地采样与相机朝向。
 */
import * as THREE from 'three';
import type { AssetCatalog, AssetTier, ChapterSceneSpec, SceneElement } from '../../data/assetLibrary/types';
import { DEFAULT_STAGE_SPAN_KM, zoomForGroundSpanKm } from '../../data/scaleRulerSpec';
import type { MountedStageRuntime, StageBuildEnv, StageCrowdItem, StageCrowdRuntime } from '../StageDirector';
import { AssetStreamer, type TextureFormat } from './AssetStreamer';
import { layoutElements } from './autoLayout';
import { scaleInstanceCount } from './deviceQuality';
import { applySceneSunLook } from './sceneSunLighting';
import { recordChapterPerf } from './perfTelemetry';
import { walkProgress, walkSpotFor, WALK_MS, type SceneWalkMove } from './sceneWalk';

interface MapElementRuntime {
  el: SceneElement;
  mesh: THREE.InstancedMesh;
  /** 只在这几节上台（SceneElement.verses）；null 为整章都在 */
  range: [number, number] | null;
  mat: THREE.MeshBasicMaterial;
  placeholderTex: THREE.Texture;
  tier: AssetTier | 'atlas' | 'ph';
  fadeFrom: number;
  /** 立牌的贴地实例；单件元素换节走位时挪动（D-404） */
  crowd: StageCrowdRuntime;
  home: [number, number];
  move: SceneWalkMove | null;
}

const XY_SCALE = 18;
/** 场景统一比例尺（D-510）：每米多少场景单位；小手持物有最小可见高度，城池、山、天象到上限为止 */
const UNITS_PER_M = 12;
const MIN_H = 8;
const MAX_H = 120;
/** 目录里没写 heightM 时按种类给一个常见高度（米） */
const KIND_HEIGHT_M: Record<string, number> = { building: 6, flora: 5, fauna: 1, prop: 1 };
const Z_OFFSET = 56;
const FADE_MS = 320;
const KTX2_GPU_THRESHOLD_BYTES = 60 * 1024 * 1024;

function resolveCatalogId(catalog: AssetCatalog, id: string): string | null {
  if (catalog.assets[id]) return id;
  return catalog.aliases?.[id] ?? null;
}

function estimateSceneGpuBytes(spec: ChapterSceneSpec, catalog: AssetCatalog): number {
  const seen = new Set<string>();
  let total = 0;
  for (const el of spec.elements) {
    const resolved = resolveCatalogId(catalog, el.asset);
    if (!resolved || seen.has(resolved)) continue;
    const asset = catalog.assets[resolved];
    if (!asset || asset.kind === 'person') continue;
    seen.add(resolved);
    const file = asset.tiers.near ?? asset.tiers.mid;
    if (file) {
      total += Math.round(file.w * file.h * 4 * (4 / 3));
    }
  }
  return total;
}

function parseVerseRange(raw: string): [number, number] | null {
  const nums = raw.match(/\d+/g)?.map(Number).filter((n) => Number.isFinite(n));
  if (!nums || nums.length === 0) return null;
  return nums.length === 1 ? [nums[0], nums[0]] : [nums[0], nums[nums.length - 1]];
}

/** 元素是否在这一节的台上：没写 verses 的整章都在；未知节号（尚未开播）时按第 1 节算 */
function isOnStage(range: [number, number] | null, verse?: number): boolean {
  if (!range) return true;
  const v = typeof verse === 'number' && verse > 0 ? verse : 1;
  return v >= range[0] && v <= range[1];
}

export function buildChapterSceneStage(params: {
  spec: ChapterSceneSpec;
  catalog: AssetCatalog;
  lat: number;
  lon: number;
  env: StageBuildEnv;
  sunColor: THREE.ColorRepresentation;
  hemiSky: THREE.ColorRepresentation;
  hemiGround: THREE.ColorRepresentation;
  initialVerse?: number;
  renderer?: THREE.WebGLRenderer | null;
  /** 露天场景：台口周围多少公里内不铺自动村庄（见 StageManifest.clearKm） */
  clearKm?: number;
}): MountedStageRuntime | null {
  const { spec, catalog, lat, lon, env, sunColor, hemiSky, hemiGround, initialVerse, renderer, clearKm } = params;
  const t0 = performance.now();
  const estimatedGpuBytes = estimateSceneGpuBytes(spec, catalog);
  const format: TextureFormat =
    estimatedGpuBytes > KTX2_GPU_THRESHOLD_BYTES && renderer ? 'ktx2' : 'webp';
  const streamer = new AssetStreamer(catalog, format, renderer ?? undefined);

  // 人物只在人物栏展示（D-509）：场景里的人物元素一律不上地图，只留场景本身
  const renderable = spec.elements
    .filter((el) => {
      const resolved = streamer.resolve(el.asset);
      return resolved !== null && streamer.asset(resolved).kind !== 'person';
    })
    .map((el) => ({
      ...el,
      count: scaleInstanceCount(el.count ?? 1, streamer.quality.instanceScale),
    }));
  if (renderable.length === 0) {
    streamer.dispose();
    return null;
  }

  // 场景时刻光照：地图山影、天空、调色罩与立牌色调跟着 time.sun 走（D-501）
  const sunLook = applySceneSunLook(spec.time);
  const spriteTint = sunLook.spriteTint(env.spriteTint);
  const scene = new THREE.Scene();
  const dirLight = new THREE.DirectionalLight(sunColor, 1.45);
  dirLight.position.set(80, 160, 90);
  const hemiLight = new THREE.HemisphereLight(hemiSky, hemiGround, 0.85);
  scene.add(dirLight, hemiLight);

  const root = new THREE.Group();
  const padGeo = new THREE.PlaneGeometry(240, 180);
  padGeo.rotateX(-Math.PI * 0.5);
  const padMat = new THREE.MeshBasicMaterial({
    map: env.groundPadTex,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const padMesh = new THREE.Mesh(padGeo, padMat);
  padMesh.position.set(0, 0.04, Z_OFFSET);
  root.add(padMesh);

  const layout = layoutElements(renderable);
  const crowds: StageCrowdRuntime[] = [];
  const runtimes = new Map<string, MapElementRuntime>();
  const geos: THREE.BufferGeometry[] = [padGeo];
  const mats: THREE.Material[] = [padMat];
  const phTextures: THREE.Texture[] = [];

  for (const el of renderable) {
    const a = streamer.asset(el.asset);
    const spots = layout.get(el.id) ?? [];
    if (spots.length === 0) continue;

    const scale = el.scale && el.scale >= 0.5 && el.scale <= 3 ? el.scale : 1;
    const realM = a.heightM ?? KIND_HEIGHT_M[a.kind] ?? 1;
    const height = Math.min(MAX_H, Math.min(MAX_H, Math.max(MIN_H, realM * UNITS_PER_M)) * scale);
    const width = height * a.aspect;
    const geo = new THREE.PlaneGeometry(width, height).translate(0, height * 0.5, 0);
    const placeholderTex = streamer.placeholder(el.asset);
    const mat = new THREE.MeshBasicMaterial({
      map: placeholderTex,
      transparent: true,
      alphaTest: 0.04,
      opacity: 0.9,
      side: THREE.DoubleSide,
      color: spriteTint,
      forceSinglePass: true,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
    mesh.frustumCulled = false;

    const items: StageCrowdItem[] = [];
    const dummy = new THREE.Object3D();
    for (let i = 0; i < spots.length; i++) {
      const x = spots[i].x * XY_SCALE;
      const z = spots[i].z * XY_SCALE + Z_OFFSET;
      items.push({ x, y: 0, z, sx: 1, sy: 1, baseY: 0 });
      dummy.position.set(x, 0, z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    const home: [number, number] = [items[0].x, items[0].z];
    const startSpot = items.length === 1 ? walkSpotFor(el, initialVerse && initialVerse > 0 ? initialVerse : 1) : null;
    if (startSpot) {
      items[0].x = startSpot[0] * XY_SCALE;
      items[0].z = startSpot[1] * XY_SCALE + Z_OFFSET;
      dummy.position.set(items[0].x, 0, items[0].z);
      dummy.updateMatrix();
      mesh.setMatrixAt(0, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    root.add(mesh);
    const crowd: StageCrowdRuntime = { mesh, items, lastBearingRad: Number.NaN, dirtyTerrain: true };
    crowds.push(crowd);
    geos.push(geo);
    mats.push(mat);
    phTextures.push(placeholderTex);
    const range = el.verses ? parseVerseRange(el.verses) : null;
    mesh.visible = isOnStage(range, initialVerse);
    runtimes.set(el.id, { el, mesh, range, mat, placeholderTex, tier: 'ph', fadeFrom: 0, crowd, home, move: null });
  }

  if (crowds.length === 0) {
    sunLook.restore();
    padGeo.dispose();
    padMat.dispose();
    streamer.dispose();
    return null;
  }
  scene.add(root);

  let disposed = false;
  const placeAt = (rt: MapElementRuntime, x: number, z: number) => {
    rt.crowd.items[0].x = x;
    rt.crowd.items[0].z = z;
    rt.crowd.dirtyTerrain = true;
  };
  const order = { ph: 0, atlas: 1, far: 1, mid: 2, near: 3 } as const;
  const upgrade = (rt: MapElementRuntime, tier: AssetTier | 'atlas', priority: number): Promise<void> => {
    if (disposed || order[tier] <= order[rt.tier]) return Promise.resolve();
    const p =
      tier === 'atlas'
        ? streamer.atlasFrame(rt.el.asset, priority)
        : streamer.load(rt.el.asset, tier, priority);
    return p
      .then((tex) => {
        if (disposed || order[tier] <= order[rt.tier]) return;
        const wasPh = rt.tier === 'ph';
        rt.tier = tier;
        rt.mat.map = tex;
        rt.mat.needsUpdate = true;
        if (wasPh) rt.fadeFrom = performance.now();
        env.onTextureReady();
      })
      .catch(() => undefined);
  };

  const findShotFocus = (verse?: number): Set<string> => {
    if (!spec.shots.length) return new Set();
    if (typeof verse === 'number') {
      const matched = spec.shots.find((s) => {
        const range = parseVerseRange(s.verses);
        return range ? verse >= range[0] && verse <= range[1] : false;
      });
      if (matched) return new Set(matched.focus);
    }
    return new Set(spec.shots[0].focus);
  };

  const initialFocus = findShotFocus(initialVerse);
  const initialUpgrades: Promise<void>[] = [];
  for (const rt of runtimes.values()) {
    if (rt.el.anchor === 'far') initialUpgrades.push(upgrade(rt, 'far', 20));
    else if (initialFocus.has(rt.el.id)) initialUpgrades.push(upgrade(rt, 'near', 0));
    else initialUpgrades.push(upgrade(rt, 'mid', 10));
  }
  void Promise.all(initialUpgrades).then(() => {
    if (disposed) return;
    recordChapterPerf({
      key: `${spec.book}:${spec.chapter}`,
      book: spec.book,
      chapter: spec.chapter,
      source: 'map',
      format,
      quality: streamer.quality.tier,
      allReadyMs: Math.round(performance.now() - t0),
      downloadedBytes: streamer.stats.downloadedBytes,
      gpuBytes: streamer.stats.gpuBytes,
      requests: streamer.stats.requests,
    });
  });

  return {
    manifest: {
      id: `scene_${spec.book}_${spec.chapter}`,
      lat,
      lon,
      zoom: zoomForGroundSpanKm(DEFAULT_STAGE_SPAN_KM, lat),
      pitch: 54,
      bearing: 0,
      meterScale: 10.5,
      ...(clearKm ? { clearKm } : {}),
      props: [],
      actors: [],
    },
    scene,
    root,
    billboards: [],
    crowds,
    actors: new Map(),
    lastTerrainSampleZoom: -1,
    lastTerrainSampleTime: 0,
    step: (nowMs: number) => {
      let fading = false;
      for (const rt of runtimes.values()) {
        if (!rt.move) continue;
        const k = walkProgress(rt.move, nowMs);
        placeAt(rt, rt.move.fromX + (rt.move.toX - rt.move.fromX) * k, rt.move.fromZ + (rt.move.toZ - rt.move.fromZ) * k);
        if (k >= 1) rt.move = null;
        fading = true; // 走完这一帧也要重画一次，让新落点重新贴地
      }
      for (const rt of runtimes.values()) {
        if (!rt.fadeFrom) continue;
        const k = Math.min(1, (nowMs - rt.fadeFrom) / FADE_MS);
        rt.mat.opacity = 0.45 + 0.55 * k;
        if (k >= 1) rt.fadeFrom = 0;
        else fading = true;
      }
      return fading;
    },
    setFocusVerse: (verse: number) => {
      if (disposed) return;
      let changed = false;
      const wasOn = new Map([...runtimes].map(([id, rt]) => [id, rt.mesh.visible] as const));
      const now = performance.now();
      for (const rt of runtimes.values()) {
        const on = isOnStage(rt.range, verse);
        if (on && rt.crowd.items.length === 1) {
          const spot = walkSpotFor(rt.el, verse);
          const toX = spot ? spot[0] * XY_SCALE : rt.home[0];
          const toZ = spot ? spot[1] * XY_SCALE + Z_OFFSET : rt.home[1];
          const src = rt.el.enterFrom ? runtimes.get(rt.el.enterFrom) : undefined;
          const cur = rt.crowd.items[0];
          if (!wasOn.get(rt.el.id)) {
            // 刚上台：上一幕同一件东西还在台上就从那里挪过来，否则直接摆到位
            const from = src && wasOn.get(src.el.id) ? src.crowd.items[0] : null;
            rt.move = from
              ? { fromX: from.x, fromZ: from.z, toX, toZ, t0: now }
              : { fromX: toX, fromZ: toZ, toX, toZ, t0: now - WALK_MS };
            if (from) placeAt(rt, from.x, from.z);
            changed = true;
          } else if (Math.abs(cur.x - toX) > 0.01 || Math.abs(cur.z - toZ) > 0.01) {
            rt.move = { fromX: cur.x, fromZ: cur.z, toX, toZ, t0: now };
            changed = true;
          }
        }
        if (rt.mesh.visible !== on) {
          rt.mesh.visible = on;
          changed = true;
        }
      }
      if (changed) env.onTextureReady();
      for (const id of findShotFocus(verse)) {
        const rt = runtimes.get(id);
        if (rt && rt.el.anchor !== 'far') upgrade(rt, 'near', 0);
      }
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      sunLook.restore();
      streamer.dispose();
      for (const t of phTextures) t.dispose();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      runtimes.clear();
    },
  };
}
