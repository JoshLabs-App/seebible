/**
 * Three.js CustomLayer 投影矩阵同步、逐体真实地形贴地采样与锚点生命周期辅助
 */

import * as maplibregl from 'maplibre-gl';
import * as THREE from 'three';
import { addWorldSunRig } from './worldSunRig';
import { applySiteDim, isSiteLit } from './siteDimming';
import { ALL_BIBLE_LANDMARKS, type BibleEraId } from '../../data/bibleAllRoutes';
import { resolveTimelineSiteFilter, type TimelineStopId } from '../../data/eraRulerSpec';
import { stepStageActors, type MountedStageRuntime } from '../StageDirector';
import type { AerialAtmosphereLayer } from './atmosphere/aerialAtmosphereLayer';
import type { IsraelVillageStreamer } from './villages/israelVillageStreamer';
import { ANCHOR_FOOTPRINT_KM, isInClearZone, resolveStageClearZone } from './stageClearZone';
import { isMuseumFocusActive, map3dModelsOn } from './museumFocusState';
import type { CreationPrimevalMapRuntime } from '../creation/CreationPrimevalMapStage';
import type { EdenGardenMapRuntime } from '../creation/EdenGardenMapStage';
import type { EdenMapPhase } from '../../data/edenChapterSpec';
import {
  buildGenericLandmarkSettlement,
  createBlendedGroundTexture,
  createSoftShadowTexture,
  createStonePierTexture,
  GENESIS_SITE_SETS,
  isClassicSitesReady,
  readAnchorPalette,
  THREE_ANCHOR_SITES,
  warmClassicSites,
  warmExtendedSiteSets,
} from './dioramaSiteBuilders';
import {
  type ActiveAnchorRuntime,
  type AnchorBuildEnv,
  type InstancedCrowdSpec,
  type SeamlessBasemapStyle,
} from './typesAndTargets';
import { readSceneTokenColor as readTokenColor } from './sceneTokens';
import type { VoyageFrameMatrixInput } from './voyageVehicleRuntime';
import { initCityKtx2Support } from './cities/cityTextureCache';
import { renderTrueScaleRuntime } from './trueScaleRender';

export interface ThreeLayerHost {
  map: maplibregl.Map;
  isDisposed: () => boolean;
  getZoom: () => number;
  getBasemapStyle: () => SeamlessBasemapStyle;
  getCurrentEra: () => BibleEraId | 'all';
  getTimelineStop?: () => TimelineStopId | null;
  getChapterFocusIds: () => ReadonlySet<string> | null;
  getCreationPhase: () => string;
  getAnimStartMs: () => number;
  getAnchorBuildEnv: () => AnchorBuildEnv | null;
  getGenericCache: () => Map<string, ActiveAnchorRuntime>;
  getMountedStage: () => MountedStageRuntime | null;
  getCreationStage: () => CreationPrimevalMapRuntime | null;
  ensureCreationStage: () => CreationPrimevalMapRuntime | null;
  getEdenStage: () => EdenGardenMapRuntime | null;
  ensureEdenStage: () => EdenGardenMapRuntime | null;
  onSetRenderer: (renderer: THREE.WebGLRenderer, camera: THREE.Camera) => void;
  onSetAnchorRuntimes: (runtimes: ActiveAnchorRuntime[]) => void;
  getAnchorRuntimes: () => ActiveAnchorRuntime[];
  isViewportOccluded?: () => boolean;
  isActiveMotionWindow?: () => boolean;
  isShowcaseClean?: () => boolean;
  renderVoyageVehicle?: (ctx: VoyageFrameMatrixInput) => boolean;
}

export function createAnchorBuildEnvironment(): AnchorBuildEnv {
  const palette = readAnchorPalette();
  // D-348：暖日光 / 暖补光由现有令牌混出（入口 CSS 预算只剩几字节，不再新增令牌）
  const sunColor = new THREE.Color(readTokenColor('--world-sun')).lerp(
    new THREE.Color(readTokenColor('--world-rock-crest')), 0.45);
  const hemiSky = new THREE.Color(readTokenColor('--world-hemi-sky')).lerp(
    new THREE.Color(readTokenColor('--world-rock-sand')), 0.4);
  const hemiGround = new THREE.Color(readTokenColor('--world-hemi-ground'));
  const texLoader = new THREE.TextureLoader();
  const shadowTex = createSoftShadowTexture(palette);
  const groundPadTex = createBlendedGroundTexture(palette);
  const stonePierTex = createStonePierTexture(palette);
  return {
    palette,
    texLoader,
    shadowTex,
    groundPadTex,
    stonePierTex,
    sunColor,
    hemiSky,
    hemiGround,
  };
}

interface TerrainSyncedDrawable {
  lat: number;
  lon: number;
  scene: THREE.Scene;
  billboards: THREE.Object3D[];
  crowds: InstancedCrowdSpec[];
  lastTerrainSampleZoom: number;
  lastTerrainSampleTime: number;
}

function renderTerrainAlignedRuntime(
  map: maplibregl.Map,
  renderer: THREE.WebGLRenderer,
  camera: THREE.Camera,
  projMatrix: THREE.Matrix4,
  bearingRad: number,
  zoom: number,
  effectiveMeterScale: number,
  meterInMercatorOverride: number | null,
  skipAnimatedBoats: boolean,
  forceResample: boolean,
  drawable: TerrainSyncedDrawable,
): { lastZoom: number; lastTime: number } {
  for (const bb of drawable.billboards) {
    bb.rotation.y = bearingRad;
  }

  let centerElev = map.queryTerrainElevation([drawable.lon, drawable.lat]) ?? 0;
  // 活主城多向斜坡包络：取城域东西南北五点最高山脊，确保北坡山体绝不穿破石板或淹没北城墙
  if (drawable.scene.getObjectByName('jerusalem-living-city') && effectiveMeterScale > 1) {
    const cosLat = Math.max(0.2, Math.cos((drawable.lat * Math.PI) / 180));
    const spanLon = (34 * effectiveMeterScale) / (111320 * cosLat);
    const spanLat = (36 * effectiveMeterScale) / 111320;
    const pts: Array<[number, number]> = [
      [drawable.lon - spanLon, drawable.lat],
      [drawable.lon + spanLon, drawable.lat],
      [drawable.lon, drawable.lat + spanLat],
      [drawable.lon, drawable.lat - spanLat],
    ];
    for (const pt of pts) {
      const e = map.queryTerrainElevation(pt);
      if (e !== null && e > centerElev) centerElev = e;
    }
  }
  const m = maplibregl.MercatorCoordinate.fromLngLat([drawable.lon, drawable.lat], centerElev + 2.4);
  const scale = (meterInMercatorOverride ?? m.meterInMercatorCoordinateUnits()) * effectiveMeterScale;

  const nowMs = performance.now();
  let lastZoom = drawable.lastTerrainSampleZoom;
  let lastTime = drawable.lastTerrainSampleTime;
  const inTileWarmup = lastTime === 0 || nowMs - lastTime < 2200;
  const shouldResample =
    lastZoom < 0 ||
    Math.abs(zoom - lastZoom) >= 0.45 ||
    forceResample ||
    (inTileWarmup && nowMs - lastTime > 700);

  if (shouldResample && effectiveMeterScale > 1) {
    lastZoom = zoom;
    lastTime = nowMs;
    const cosLat = Math.max(0.2, Math.cos((drawable.lat * Math.PI) / 180));
    const metersPerDegLat = 111320;
    const metersPerDegLon = 111320 * cosLat;
    const anchorElev = centerElev + 2.4;
    const sampleLocalTerrainY = (lx: number, lz: number): number => {
      const dLon = (lx * effectiveMeterScale) / metersPerDegLon;
      const dLat = -(lz * effectiveMeterScale) / metersPerDegLat;
      const ptElev = map.queryTerrainElevation([drawable.lon + dLon, drawable.lat + dLat]);
      return ptElev !== null ? (ptElev - anchorElev) / effectiveMeterScale : 0;
    };
    for (const child of drawable.scene.children) {
      const hook = child.userData?.onSampleTerrain as
        | ((fn: (x: number, z: number) => number) => void)
        | undefined;
      if (hook) hook(sampleLocalTerrainY);
    }

    for (const bb of drawable.billboards) {
      if (skipAnimatedBoats && bb.parent?.name === 'animated-boats') continue;
      const dLon = (bb.position.x * effectiveMeterScale) / metersPerDegLon;
      const dLat = -(bb.position.z * effectiveMeterScale) / metersPerDegLat;
      const ptElev = map.queryTerrainElevation([drawable.lon + dLon, drawable.lat + dLat]);
      if (ptElev !== null) {
        const baseY = typeof bb.userData.baseY === 'number' ? bb.userData.baseY : 0;
        bb.position.y = baseY + (ptElev - centerElev) / effectiveMeterScale + 0.15;
      }
    }

    for (const crowd of drawable.crowds) {
      for (let i = 0; i < crowd.items.length; i++) {
        const it = crowd.items[i];
        const dLon = (it.x * effectiveMeterScale) / metersPerDegLon;
        const dLat = -(it.z * effectiveMeterScale) / metersPerDegLat;
        const ptElev = map.queryTerrainElevation([drawable.lon + dLon, drawable.lat + dLat]);
        if (ptElev !== null) {
          it.y = it.baseY + (ptElev - centerElev) / effectiveMeterScale + 0.18;
        }
      }
      crowd.dirtyTerrain = true;
    }
  }

  if (drawable.crowds.length > 0) {
    const dummy = new THREE.Object3D();
    for (const crowd of drawable.crowds) {
      if (crowd.dirtyTerrain || Math.abs(crowd.lastBearingRad - bearingRad) > 0.002) {
        crowd.lastBearingRad = bearingRad;
        crowd.dirtyTerrain = false;
        for (let i = 0; i < crowd.items.length; i++) {
          const it = crowd.items[i];
          dummy.position.set(it.x, it.y, it.z);
          dummy.rotation.set(0, bearingRad, 0);
          dummy.scale.set(it.sx, it.sy, 1);
          dummy.updateMatrix();
          crowd.mesh.setMatrixAt(i, dummy.matrix);
        }
        crowd.mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  const rotX = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  const localMatrix = new THREE.Matrix4()
    .makeTranslation(m.x, m.y, m.z)
    .scale(new THREE.Vector3(scale, -scale, scale))
    .multiply(rotX);

  camera.projectionMatrix = projMatrix.clone().multiply(localMatrix);
  renderer.resetState();
  renderer.render(drawable.scene, camera);

  return { lastZoom, lastTime };
}

function inPaddedBounds(b: maplibregl.LngLatBounds, lat: number, lon: number, pad: number): boolean {
  return lat >= b.getSouth() - pad && lat <= b.getNorth() + pad && lon >= b.getWest() - pad && lon <= b.getEast() + pad;
}

function collectNearbyGenericAnchors(
  host: ThreeLayerHost,
  _era: BibleEraId | 'all',
  siteInEra: (eras?: BibleEraId[]) => boolean,
  coveredLandmarkIds?: ReadonlySet<string> | null,
  bounds?: maplibregl.LngLatBounds,
  pad = 0.08,
): ActiveAnchorRuntime[] {
  const env = host.getAnchorBuildEnv();
  if (!env) return [];
  const b = bounds ?? host.map.getBounds();
  const center = host.map.getCenter();
  const cache = host.getGenericCache();
  const nearby = ALL_BIBLE_LANDMARKS.filter((sp) => siteInEra(sp.eraIds) && inPaddedBounds(b, sp.lat, sp.lon, pad))
    .map((sp) => ({
      sp,
      distSq: (sp.lat - center.lat) ** 2 + (sp.lon - center.lng) ** 2,
    }))
    .sort((a, b) => a.distSq - b.distSq);

  const out: ActiveAnchorRuntime[] = [];
  for (const { sp } of nearby) {
    if (out.length >= 3) break;
    if (coveredLandmarkIds?.has(sp.id)) continue;
    const nearCurated = THREE_ANCHOR_SITES.some(
      (s) =>
        Math.abs(s.lat - sp.lat) < 0.06 &&
        Math.abs(s.lon - sp.lon) < 0.06,
    );
    if (nearCurated) continue;

    let rt = cache.get(sp.id);
    if (!rt) {
      if (cache.size >= 8) {
        const oldestKey = cache.keys().next().value;
        if (oldestKey) cache.delete(oldestKey);
      }
      const scene = new THREE.Scene();
      addWorldSunRig(scene, env.sunColor, env.hemiSky, env.hemiGround);
      const billboards: THREE.Object3D[] = [];
      const crowds: InstancedCrowdSpec[] = [];
      const root = buildGenericLandmarkSettlement(sp, {
        palette: env.palette,
        texLoader: env.texLoader,
        shadowTex: env.shadowTex,
        groundPadTex: env.groundPadTex,
        stonePierTex: env.stonePierTex,
        billboards,
        crowds,
        onTextureReady: () => {
          if (!host.isDisposed()) host.map.triggerRepaint();
        },
      });
      scene.add(root);
      const mercator = maplibregl.MercatorCoordinate.fromLngLat([sp.lon, sp.lat], 0);
      rt = {
        site: {
          id: `gen_${sp.id}`,
          name: sp.name,
          lat: sp.lat,
          lon: sp.lon,
          minZoom: 8.5,
          fullZoom: 10.5,
          meterScale: GENESIS_SITE_SETS[sp.id] ? 34 : 15,
          buildGroup: () => root,
          eras: sp.eraIds,
        },
        scene,
        root,
        billboards,
        crowds,
        mercator,
        meterInMercator: mercator.meterInMercatorCoordinateUnits(),
        lastTerrainSampleZoom: -1,
        lastTerrainSampleTime: 0,
      };
      cache.set(sp.id, rt);
    }
    out.push(rt);
  }
  return out;
}

export function createBibleThreeCustomLayer(host: ThreeLayerHost): maplibregl.CustomLayerInterface {
  let threeRenderer: THREE.WebGLRenderer | null = null;
  let threeCamera: THREE.Camera | null = null;
  let extendedWarmed = false;
  let villageStreamer: IsraelVillageStreamer | null = null;
  let atmosphereLayer: AerialAtmosphereLayer | null = null;
  let coveredLandmarkIds: ReadonlySet<string> | null = null;
  let villageStreamerLoading = false;
  let repaintTimer: number | null = null;
  const curatedCache = new Map<string, ActiveAnchorRuntime>();

  const ensureVillageStreamer = (): IsraelVillageStreamer | null => {
    if (villageStreamer) return villageStreamer;
    if (!villageStreamerLoading) {
      villageStreamerLoading = true;
      void Promise.all([
        import('./villages/israelVillageStreamer'),
        import('../../data/israelSettlementCatalog'),
        import('./atmosphere/aerialAtmosphereLayer'),
      ])
        .then(([
          { IsraelVillageStreamer: StreamerCls },
          { ISRAEL_SETTLEMENT_LANDMARK_IDS },
          { AerialAtmosphereLayer: AtmosphereCls },
        ]) => {
          if (host.isDisposed()) return;
          coveredLandmarkIds = ISRAEL_SETTLEMENT_LANDMARK_IDS;
          const cache = host.getGenericCache();
          for (const id of ISRAEL_SETTLEMENT_LANDMARK_IDS) {
            cache.delete(id);
          }
          villageStreamer = new StreamerCls();
          atmosphereLayer = new AtmosphereCls();
          host.map.triggerRepaint();
        })
        .catch(() => {
          villageStreamerLoading = false;
        });
    }
    return null;
  };

  const getOrBuildCuratedSite = (site: (typeof THREE_ANCHOR_SITES)[number]): ActiveAnchorRuntime | null => {
    const hit = curatedCache.get(site.id);
    if (hit) {
      curatedCache.delete(site.id);
      curatedCache.set(site.id, hit);
      return hit;
    }
    const env = host.getAnchorBuildEnv();
    if (!env) return null;
    if (curatedCache.size >= 4) {
      const oldestKey = curatedCache.keys().next().value;
      if (oldestKey) curatedCache.delete(oldestKey);
    }
    const scene = new THREE.Scene();
    addWorldSunRig(scene, env.sunColor, env.hemiSky, env.hemiGround);
    const billboards: THREE.Object3D[] = [];
    const crowds: InstancedCrowdSpec[] = [];
    const root = site.buildGroup({
      palette: env.palette,
      texLoader: env.texLoader,
      shadowTex: env.shadowTex,
      groundPadTex: env.groundPadTex,
      stonePierTex: env.stonePierTex,
      billboards,
      crowds,
      onTextureReady: () => {
        if (!host.isDisposed()) host.map.triggerRepaint();
      },
    });
    scene.add(root);
    const mercator = maplibregl.MercatorCoordinate.fromLngLat([site.lon, site.lat], 0);
    const rt: ActiveAnchorRuntime = {
      site,
      scene,
      root,
      billboards,
      crowds,
      mercator,
      meterInMercator: mercator.meterInMercatorCoordinateUnits(),
      lastTerrainSampleZoom: -1,
      lastTerrainSampleTime: 0,
    };
    curatedCache.set(site.id, rt);
    host.onSetAnchorRuntimes([...curatedCache.values()]);
    return rt;
  };

  return {
    id: 'bible-3d-anchors',
    type: 'custom',
    renderingMode: '3d',
    onRemove: () => {
      if (repaintTimer !== null) {
        clearTimeout(repaintTimer);
        repaintTimer = null;
      }
      villageStreamer?.disposeAll();
      villageStreamer = null;
      atmosphereLayer?.dispose();
      atmosphereLayer = null;
    },
    onAdd: (_map: maplibregl.Map, gl: WebGLRenderingContext | WebGL2RenderingContext) => {
      const env = host.getAnchorBuildEnv();
      if (!env) return;
      threeCamera = new THREE.Camera();
      threeRenderer = new THREE.WebGLRenderer({
        canvas: host.map.getCanvas(),
        context: gl,
        antialias: typeof window !== 'undefined' && window.innerWidth > 900,
      });
      threeRenderer.autoClear = false;
      threeRenderer.outputColorSpace = THREE.SRGBColorSpace;
      initCityKtx2Support(threeRenderer);
      host.onSetRenderer(threeRenderer, threeCamera);

      if (
        typeof window !== 'undefined' &&
        (/^(localhost|127\.0\.0\.1)$/.test(window.location.hostname) ||
          window.location.search.includes('debug'))
      ) {
        (window as unknown as Record<string, unknown>).__livingCityAudit = {
          jumpTo: (lat: number, lon: number, zoom: number, pitch: number, bearing: number) => {
            host.map.stop();
            host.map.jumpTo({ center: [lon, lat], zoom, pitch, bearing });
            host.map.triggerRepaint();
          },
          isIdle: () => host.map.loaded() && host.map.areTilesLoaded(),
          getSnapshot: (siteId: string) => {
            const site = THREE_ANCHOR_SITES.find((s) => s.id === siteId);
            const rt = curatedCache.get(siteId) ?? (site ? getOrBuildCuratedSite(site) : null);
            (rt?.root.userData.flushDeferred as (() => void) | undefined)?.();
            const first = rt?.root.getObjectByName(`${siteId}-first-temple-layer`);
            const second = rt?.root.getObjectByName(`${siteId}-second-temple-layer`);
            const st = rt?.root.userData.jerusalemLivingStateV2 as
              | { crowds?: Array<{ name: string; count: number; eraPhases: string[] }>; flags?: unknown[] }
              | undefined;
            const visibleRouteLabels = host.map.getLayer('bible-routes-labels')
              ? host.map.queryRenderedFeatures(undefined, { layers: ['bible-routes-labels'] }).length
              : 0;
            return {
              siteId,
              loaded: Boolean(rt?.root.getObjectByName('jerusalem-living-city')),
              has3DFoliage: Boolean(rt?.root.getObjectByName('judean-3d-foliage')),
              hasSuburbs3D: Boolean(rt?.root.getObjectByName('jerusalem-suburbs-3d')),
              hasSuburbanRoads: Boolean(rt?.root.getObjectByName('jerusalem-suburban-roads')),
              era: host.getCurrentEra(),
              zoom: Number(host.getZoom().toFixed(2)),
              bearing: Number(host.map.getBearing().toFixed(1)),
              firstTempleVisible: first ? first.visible : null,
              secondTempleVisible: second ? second.visible : null,
              crowdCount: st?.crowds?.reduce((a, c) => a + c.count, 0) ?? 0,
              bannerCount: st?.flags?.length ?? 0,
              visibleRouteLabels,
            };
          },
          getMotionReport: (siteId: string) => {
            const site = THREE_ANCHOR_SITES.find((s) => s.id === siteId);
            const rt = curatedCache.get(siteId) ?? (site ? getOrBuildCuratedSite(site) : null);
            (rt?.root.userData.flushDeferred as (() => void) | undefined)?.();
            const foliageGroup = rt?.root.getObjectByName('judean-3d-foliage');
            const canopies = rt?.root.getObjectByName('judean-tree-canopies') as THREE.InstancedMesh | undefined;
            const trunks = rt?.root.getObjectByName('judean-tree-trunks') as THREE.InstancedMesh | undefined;
            const st = rt?.root.userData.jerusalemLivingStateV2 as
              | {
                  crowds?: Array<{
                    mesh: THREE.InstancedMesh;
                    dirCols: number;
                    animRows: number;
                    speed: number;
                    rowAttr: THREE.InstancedBufferAttribute | null;
                    dirAttr: THREE.InstancedBufferAttribute | null;
                  }>;
                }
              | undefined;
            return {
              has3DFoliage: Boolean(foliageGroup),
              canopyCount: canopies?.count ?? 0,
              trunkCount: trunks?.count ?? 0,
              crowds: (st?.crowds ?? []).map((c) => ({
                name: c.mesh.name,
                dirCols: c.dirCols,
                animRows: c.animRows,
                speed: c.speed,
                rows: c.rowAttr ? Array.from(c.rowAttr.array as Float32Array) : [],
                dirs: c.dirAttr ? Array.from(c.dirAttr.array as Float32Array) : [],
              })),
            };
          },
        };
      }
    },
    render: (
      _gl: WebGLRenderingContext | WebGL2RenderingContext,
      args: maplibregl.CustomRenderMethodInput,
    ) => {
      if (!threeRenderer || !threeCamera || host.isDisposed()) return;
      if (host.isViewportOccluded?.()) return;
      const zoom = host.getZoom();
      const elapsedSec = (performance.now() - host.getAnimStartMs()) * 0.001;
      const bearingRad = (-host.map.getBearing() * Math.PI) / 180;
      const rawFallback = args.defaultProjectionData.fallbackMatrix ?? args.modelViewProjectionMatrix;
      const rawMain = args.defaultProjectionData.mainMatrix ?? rawFallback;
      const fallbackMatrix = new THREE.Matrix4().fromArray(rawFallback as unknown as number[]);
      const mainMatrix = new THREE.Matrix4().fromArray(rawMain as unknown as number[]);
      const projectionTransition = args.defaultProjectionData.projectionTransition ?? 0;
      const projMatrix = fallbackMatrix;

      let needsRepaint =
        host.renderVoyageVehicle?.({
          renderer: threeRenderer,
          camera: threeCamera,
          mainMatrix,
          fallbackMatrix,
          projectionTransition,
          zoom,
          elapsedSec,
          bearingRad,
        }) ?? false;

      if (zoom < 8.3) {
        if (needsRepaint) host.map.triggerRepaint();
        return;
      }

      const creationPhase = host.getCreationPhase();
      const isCreationPrimeval = creationPhase !== 'off';
      const era = host.getCurrentEra();
      const timelineStop = host.getTimelineStop?.() ?? null;
      const { hideAncientSites, effectiveEra: effectiveEraForSite, siteInEra } = resolveTimelineSiteFilter(timelineStop, era);
      const activeList: ActiveAnchorRuntime[] = [];
      // 三维古迹 / 村落 / 云鸟平时不画，总开关在 museumFocusState（D-518）
      const modelsOn = map3dModelsOn();
      const bounds = modelsOn && !isCreationPrimeval && !hideAncientSites ? host.map.getBounds() : null;
      const clearZone = resolveStageClearZone(host.getMountedStage());
      const sitePad = zoom >= 12 ? 0.08 : 0.35;
      if (bounds) {
        let needClassic = false;
        for (const site of THREE_ANCHOR_SITES) {
          if (zoom < site.minZoom || zoom > (site.maxZoom ?? 99) || !siteInEra(site.eras)) continue;
          if (!inPaddedBounds(bounds, site.lat, site.lon, sitePad)) continue;
          if (isInClearZone(clearZone, site.lat, site.lon, ANCHOR_FOOTPRINT_KM)) continue;
          if (!site.trueScale && !isClassicSitesReady()) { needClassic = true; continue; }
          const rt = getOrBuildCuratedSite(site);
          if (rt) activeList.push(rt);
        }
        if (needClassic) void warmClassicSites().then((loaded) => { if (loaded && !host.isDisposed()) host.map.triggerRepaint(); });
      }
      if (bounds && zoom >= 8.5) {
        const generic = collectNearbyGenericAnchors(host, effectiveEraForSite, siteInEra, coveredLandmarkIds, bounds, sitePad);
        activeList.push(...generic.filter((rt) => !isInClearZone(clearZone, rt.site.lat, rt.site.lon, ANCHOR_FOOTPRINT_KM)));
        if (!extendedWarmed && generic.length > 0 && !host.isShowcaseClean?.()) {
          extendedWarmed = true;
          void warmExtendedSiteSets().then((added) => {
            if (added && !host.isDisposed()) { host.getGenericCache().clear(); host.map.triggerRepaint(); }
          });
        }
      }
      // 同屏 3D 古迹最多 4 处：按离画面中心远近取最近的，防止手机卡顿
      const MAX_SITES = 4;
      if (activeList.length > MAX_SITES) {
        const c = host.map.getCenter();
        const fIds = host.getChapterFocusIds();
        // 本章 / 当前时代的建筑优先占位，其次按离画面中心远近（D-333）
        const d = (rt: ActiveAnchorRuntime) =>
          (rt.site.lat - c.lat) ** 2 + (rt.site.lon - c.lng) ** 2 + (isSiteLit(rt, era, fIds) ? 0 : 100);
        activeList.sort((a, b) => d(a) - d(b));
        activeList.length = MAX_SITES;
      }

      const focusIds = host.getChapterFocusIds();
      for (const rt of activeList) {
        if (zoom < rt.site.minZoom) continue;
        applySiteDim(rt, !isSiteLit(rt, effectiveEraForSite, focusIds));
        const t = Math.min(1, Math.max(0, (zoom - rt.site.minZoom) / (rt.site.fullZoom - rt.site.minZoom)));
        const eased = t * t * (3 - 2 * t);
        if (eased <= 0.01) continue;

        if (rt.site.update) {
          const updated = rt.site.update(rt.root, elapsedSec, bearingRad, zoom, effectiveEraForSite, host.map.getPitch());
          if (updated !== false && (host.isActiveMotionWindow?.() ?? true)) needsRepaint = true; // 停手后渔船等不再逐帧重画（D-404）
        }
        if (rt.site.trueScale) {
          if (!renderTrueScaleRuntime(host.map, threeRenderer, threeCamera, projMatrix, zoom, rt)) needsRepaint = true;
          continue;
        }
        const synced = renderTerrainAlignedRuntime(
          host.map,
          threeRenderer,
          threeCamera,
          projMatrix,
          bearingRad,
          zoom,
          rt.site.meterScale * eased,
          rt.meterInMercator,
          true,
          false,
          {
            lat: rt.site.lat,
            lon: rt.site.lon,
            scene: rt.scene,
            billboards: rt.billboards,
            crowds: rt.crowds,
            lastTerrainSampleZoom: rt.lastTerrainSampleZoom,
            lastTerrainSampleTime: rt.lastTerrainSampleTime,
          },
        );
        rt.lastTerrainSampleZoom = synced.lastZoom;
        rt.lastTerrainSampleTime = synced.lastTime;
      }

      const activeMotion = host.isActiveMotionWindow?.() ?? true;
      const deferPeriphery = Boolean(host.isShowcaseClean?.());
      if (modelsOn && !isCreationPrimeval && !deferPeriphery && zoom >= 9.2) {
        ensureVillageStreamer();
        if (
          atmosphereLayer &&
          atmosphereLayer.render({
            map: host.map,
            renderer: threeRenderer,
            camera: threeCamera,
            projMatrix,
            elapsedSec,
            bearingRad,
            zoom,
            activeMotion,
          })
        ) {
          needsRepaint = true;
        }
      }

      if (!isCreationPrimeval && !hideAncientSites && !deferPeriphery && modelsOn && !isMuseumFocusActive() && zoom >= 10.4) {
        const streamer = ensureVillageStreamer();
        const env = host.getAnchorBuildEnv();
        if (
          streamer &&
          env &&
          streamer.render({
            map: host.map,
            renderer: threeRenderer,
            camera: threeCamera,
            projMatrix,
            elapsedSec,
            bearingRad,
            zoom,
            basemapStyle: host.getBasemapStyle(),
            clearZone,
            env,
            onTextureReady: () => {
              if (!host.isDisposed()) host.map.triggerRepaint();
            },
          })
        ) {
          needsRepaint = true;
        }
      }

      const st = host.getMountedStage();
      if (st && timelineStop === null && zoom >= 10.6) {
        const t = Math.min(1, Math.max(0, (zoom - 10.6) / (12.8 - 10.6)));
        const eased = t * t * (3 - 2 * t);
        if (eased > 0.01) {
          if (stepStageActors(st)) needsRepaint = true;
          if (st.step?.(performance.now())) needsRepaint = true;
          const synced = renderTerrainAlignedRuntime(
            host.map,
            threeRenderer,
            threeCamera,
            projMatrix,
            bearingRad,
            zoom,
            (st.manifest.meterScale ?? 10.5) * eased,
            null,
            false,
            needsRepaint,
            {
              lat: st.manifest.lat,
              lon: st.manifest.lon,
              scene: st.scene,
              billboards: st.billboards,
              crowds: st.crowds,
              lastTerrainSampleZoom: st.lastTerrainSampleZoom,
              lastTerrainSampleTime: st.lastTerrainSampleTime,
            },
          );
          st.lastTerrainSampleZoom = synced.lastZoom;
          st.lastTerrainSampleTime = synced.lastTime;
        }
      }

      if (creationPhase !== 'off' && !creationPhase.startsWith('eden_') && !host.getCreationStage()) {
        host.ensureCreationStage()?.setPhase(creationPhase as never);
      }
      const creationStage = host.getCreationStage();
      if (creationStage) {
        if (
          creationStage.updateAndRender({
            map: host.map,
            renderer: threeRenderer,
            camera: threeCamera,
            projMatrix,
            elapsedSec,
            bearingRad,
            zoom,
          })
        ) {
          needsRepaint = true;
        }
      }

      if (creationPhase.startsWith('eden_') && !host.getEdenStage()) {
        host.ensureEdenStage()?.setPhase(creationPhase as EdenMapPhase);
      }
      const edenStage = host.getEdenStage();
      if (edenStage) {
        if (
          edenStage.updateAndRender({
            map: host.map,
            renderer: threeRenderer,
            camera: threeCamera,
            projMatrix,
            elapsedSec,
            bearingRad,
            zoom,
          })
        ) {
          needsRepaint = true;
        }
      }

      if (needsRepaint && !host.isViewportOccluded?.()) {
        if (activeMotion) {
          if (repaintTimer !== null) {
            clearTimeout(repaintTimer);
            repaintTimer = null;
          }
          host.map.triggerRepaint();
        } else if (repaintTimer === null) {
          repaintTimer = window.setTimeout(() => {
            repaintTimer = null;
            if (!host.isDisposed() && !host.isViewportOccluded?.()) {
              host.map.triggerRepaint();
            }
          }, 42);
        }
      }
    },
  };
}
