/**
 * 全以色列 3D 村庄视野流式调度器（同屏封顶 6 座 + LRU 12 座显存池 + 分帧构建 + DEM 缓存）
 * - 远景 (zoom < 10.4)：0 渲染消耗，交由 settlementLayers 极轻平面点层；
 * - 中景 (10.4 <= zoom < 12.2)：屏幕 12.5km 内最近 6 座以 mid 级渲染（0 动画 0fps）；
 * - 近景 (zoom >= 12.2)：中心最近 2 座自动升格为 near 级（炊烟 + 8 向步行百姓与羊群）；
 * - 滑出 18.5km 且超出 LRU 上限时调用 dispose() 安全释放显存。
 */

import * as maplibregl from 'maplibre-gl';
import * as THREE from 'three';
import {
  WORLD_ALL_SETTLEMENTS,
  type IsraelSettlementSpec,
} from '../../../data/israelSettlementCatalog';
import type { AnchorBuildEnv, SeamlessBasemapStyle } from '../typesAndTargets';
import { isInClearZone, type StageClearZone } from '../stageClearZone';
import { getDeviceQualityProfile, type DeviceQualityProfile } from '../../scene/deviceQuality';
import {
  buildIsraelVillageInstance,
  type IsraelVillageInstance,
} from './israelVillageBuilder';

const MIN_ZOOM = 10.4;
const FULL_ZOOM = 11.4;
const NEAR_ZOOM = 12.2;
/** 同屏村庄总上限；实际数量再按设备画质档位收（手机中档 4 座） */
const MAX_ACTIVE_VILLAGES = 8;
const ACTIVE_RADIUS_KM = 15.0;
const EVICT_RADIUS_KM = 21.0;
const MAX_CACHED_VILLAGES = 16;
const MAX_BUILDS_PER_FRAME = 1;
const MAX_RESNAPS_PER_FRAME = 1;
const VILLAGE_METER_SCALE = 16.5;
const KM_PER_DEG = 111.32;

function isRiftValleyBand(lat: number, lon: number): boolean {
  return lat >= 30.8 && lat <= 33.1 && lon >= 35.3 && lon <= 35.8;
}

export interface IsraelVillageRenderArgs {
  map: maplibregl.Map;
  renderer: THREE.WebGLRenderer;
  camera: THREE.Camera;
  projMatrix: THREE.Matrix4;
  elapsedSec: number;
  bearingRad: number;
  zoom: number;
  basemapStyle: SeamlessBasemapStyle;
  clearZone?: StageClearZone | null;
  env: AnchorBuildEnv;
  onTextureReady: () => void;
}

export interface IsraelVillagesAuditSnapshot {
  catalogCount: number;
  namedCount: number;
  unnamedCount: number;
  cachedCount: number;
  activeCount: number;
  zoom: number;
  basemapStyle: SeamlessBasemapStyle;
  lastBuildMs: number;
  lastResnapMs: number;
  active: Array<{
    id: string;
    name: string;
    biome: string;
    kind: string;
    lod: 'mid' | 'near';
    crowdMode?: string;
    distKm: number;
    hasValidTerrain: boolean;
  }>;
}

function approxKm(latA: number, lonA: number, latB: number, lonB: number): number {
  const cosLat = Math.max(0.2, Math.cos((latA * Math.PI) / 180));
  return Math.hypot((latB - latA) * KM_PER_DEG, (lonB - lonA) * KM_PER_DEG * cosLat);
}

export class IsraelVillageStreamer {
  private readonly cache = new Map<string, IsraelVillageInstance>();
  private lastBuildMs = 0;
  private lastBuildAtMs = 0;
  private lastResnapMs = 0;
  private quality: DeviceQualityProfile | null = null;

  public render(args: IsraelVillageRenderArgs): boolean {
    const { map, renderer, camera, projMatrix, elapsedSec, bearingRad, zoom, basemapStyle, clearZone, env, onTextureReady } = args;
    if (zoom < MIN_ZOOM) return false;

    const nowMs = performance.now();
    const quality = (this.quality ??= getDeviceQualityProfile(renderer));
    const center = map.getCenter();
    const view = map.getBounds();
    const tZoom = Math.min(1, Math.max(0, (zoom - MIN_ZOOM) / (FULL_ZOOM - MIN_ZOOM)));
    const easedScale = tZoom * tZoom * (3 - 2 * tZoom);
    if (easedScale <= 0.01) return false;

    // 1. 检索视野中心 15km 内最近的 maxActiveVillages 座聚落（按设备画质档位，手机 4 座）（圣经有名城邑优先于无名古村）
    const nearby: Array<{ spec: IsraelSettlementSpec; distKm: number; sortDist: number }> = [];
    for (const sp of WORLD_ALL_SETTLEMENTS) {
      if (Math.abs(sp.lat - center.lat) > 0.26 || Math.abs(sp.lon - center.lng) > 0.30) continue;
      const d = approxKm(center.lat, center.lng, sp.lat, sp.lon);
      // 台口留白：连城外耕地与走动的村民一起算占地（约 1.45 倍村半径），边缘伸进留白圈也不画（D-403）
      if (isInClearZone(clearZone ?? null, sp.lat, sp.lon, (sp.radiusUnits * VILLAGE_METER_SCALE * 1.45) / 1000)) continue;
      if (d <= ACTIVE_RADIUS_KM) {
        nearby.push({ spec: sp, distKm: d, sortDist: sp.isUnnamed ? d + 2.2 : d });
      }
    }
    nearby.sort((a, b) => a.sortDist - b.sortDist);
    const { maxActiveVillages, nearVillages } = quality;
    const activeCap = Math.min(MAX_ACTIVE_VILLAGES, maxActiveVillages);
    if (nearby.length > activeCap) nearby.length = activeCap;

    let needsRepaint = false;
    let builtThisFrame = 0;
    let resnappedThisFrame = 0;
    const activeSnapshots: IsraelVillagesAuditSnapshot['active'] = [];

    // 2. 分帧构建新入视野的村庄（每帧最多 1 座，滑地图不掉帧）
    for (let idx = 0; idx < nearby.length; idx++) {
      const { spec, distKm } = nearby[idx];
      let inst = this.cache.get(spec.id);
      if (!inst) {
        const buildGapMs = quality.tier === 'high' ? 0 : 320;
        if (builtThisFrame >= MAX_BUILDS_PER_FRAME || (buildGapMs > 0 && nowMs - this.lastBuildAtMs < buildGapMs)) {
          needsRepaint = true;
          continue;
        }
        const t0 = performance.now();
        inst = buildIsraelVillageInstance(
          spec,
          {
            palette: env.palette,
            texLoader: env.texLoader,
            shadowTex: env.shadowTex,
            groundPadTex: env.groundPadTex,
            stonePierTex: env.stonePierTex,
            billboards: [],
            crowds: [],
            onTextureReady,
          },
          env.sunColor,
          env.hemiSky,
          env.hemiGround,
        );
        this.lastBuildAtMs = performance.now();
        this.lastBuildMs = Number((this.lastBuildAtMs - t0).toFixed(2));
        this.cache.set(spec.id, inst);
        builtThisFrame++;
      }

      inst.lastUsedMs = nowMs;
      if (inst.suppressed) continue;
      // 画面外的村子不更新、不画，免得看不见的村民和炊烟也占用每帧（D-404）
      const padDeg = (spec.radiusUnits * VILLAGE_METER_SCALE * 1.45) / 111320;
      if (spec.lat < view.getSouth() - padDeg || spec.lat > view.getNorth() + padDeg) continue;
      if (spec.lon < view.getWest() - padDeg * 1.25 || spec.lon > view.getEast() + padDeg * 1.25) continue;
      inst.setBasemapStyle(basemapStyle);
      const detail = zoom >= NEAR_ZOOM && idx < nearVillages ? 'near' : 'mid';
      inst.setDetailLevel(detail);

      const effectiveMeterScale = VILLAGE_METER_SCALE * easedScale;
      const centerElevRaw = map.queryTerrainElevation([spec.lon, spec.lat]);
      const centerElev = centerElevRaw ?? 0;

      // 3. 缓存 DEM 贴地采样 + 无名村陡崖/平海安全熔断（保护约旦河谷负海拔岸带）
      const needInitialTerrain = !inst.hasValidTerrain && inst.terrainRetries < 4 && nowMs - inst.lastTerrainAttemptMs > 450;
      const needZoomResnap =
        inst.hasValidTerrain &&
        Math.abs(zoom - inst.lastTerrainZoom) >= 0.85 &&
        nowMs - inst.lastTerrainAttemptMs > 1200;

      if ((needInitialTerrain || needZoomResnap) && resnappedThisFrame < MAX_RESNAPS_PER_FRAME) {
        inst.lastTerrainAttemptMs = nowMs;
        inst.terrainRetries++;
        if (centerElevRaw !== null) {
          const rs0 = performance.now();
          const cosLat = Math.max(0.2, Math.cos((spec.lat * Math.PI) / 180));
          const metersPerDegLat = 111320;
          const metersPerDegLon = 111320 * cosLat;
          const anchorElev = centerElev + 1.8;

          if (spec.isUnnamed) {
            const probeR = Math.max(80, spec.radiusUnits * 0.65 * effectiveMeterScale);
            const dLatProbe = probeR / metersPerDegLat;
            const dLonProbe = probeR / metersPerDegLon;
            const ringElevs = [
              map.queryTerrainElevation([spec.lon + dLonProbe, spec.lat]),
              map.queryTerrainElevation([spec.lon - dLonProbe, spec.lat]),
              map.queryTerrainElevation([spec.lon, spec.lat + dLatProbe]),
              map.queryTerrainElevation([spec.lon, spec.lat - dLatProbe]),
            ];
            let maxDiff = 0;
            for (const re of ringElevs) {
              if (re !== null) maxDiff = Math.max(maxDiff, Math.abs(re - centerElevRaw));
            }
            const slope = maxDiff / probeR;
            const isFlatSea =
              Math.abs(centerElevRaw) < 1.2 && maxDiff < 0.35 && !isRiftValleyBand(spec.lat, spec.lon);
            const isFlatRiftLake =
              isRiftValleyBand(spec.lat, spec.lon) &&
              maxDiff < 0.35 &&
              (centerElevRaw < -195 && centerElevRaw > -225 || centerElevRaw < -390);
            if (slope > 0.45 || isFlatSea || isFlatRiftLake) {
              inst.suppressed = true;
              inst.hasValidTerrain = true;
              continue;
            }
          }

          inst.resnapTerrain((lx: number, lz: number) => {
            const dLon = (lx * effectiveMeterScale) / metersPerDegLon;
            const dLat = -(lz * effectiveMeterScale) / metersPerDegLat;
            const pt = map.queryTerrainElevation([spec.lon + dLon, spec.lat + dLat]);
            return pt !== null ? (pt - anchorElev) / effectiveMeterScale : 0;
          });
          inst.hasValidTerrain = true;
          inst.lastTerrainZoom = zoom;
          this.lastResnapMs = Number((performance.now() - rs0).toFixed(2));
          resnappedThisFrame++;
        } else {
          needsRepaint = true;
        }
      } else if (!inst.hasValidTerrain && inst.terrainRetries < 4) {
        needsRepaint = true;
      }

      if (inst.stepAnimation(elapsedSec, bearingRad, zoom, map.getPitch(), effectiveMeterScale)) {
        needsRepaint = true;
      }

      // 4. 投影矩阵对齐并渲染该村
      const merc = maplibregl.MercatorCoordinate.fromLngLat([spec.lon, spec.lat], centerElev + 1.8);
      const scale = merc.meterInMercatorCoordinateUnits() * effectiveMeterScale;
      const rotX = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), Math.PI / 2);
      const localMatrix = new THREE.Matrix4()
        .makeTranslation(merc.x, merc.y, merc.z)
        .scale(new THREE.Vector3(scale, -scale, scale))
        .multiply(rotX);

      camera.projectionMatrix = projMatrix.clone().multiply(localMatrix);
      renderer.resetState();
      renderer.render(inst.scene, camera);

      activeSnapshots.push({
        id: spec.id,
        name: spec.name,
        biome: spec.biome,
        kind: spec.kind,
        lod: detail,
        crowdMode: inst.getCrowdMode?.(),
        distKm: Number(distKm.toFixed(2)),
        hasValidTerrain: inst.hasValidTerrain,
      });
    }

    // 5. LRU 池回收（超出 MAX_CACHED_VILLAGES 且远离中心 EVICT_RADIUS_KM 时释放显存）
    if (this.cache.size > MAX_CACHED_VILLAGES) {
      const candidates = Array.from(this.cache.values())
        .filter((v) => approxKm(center.lat, center.lng, v.spec.lat, v.spec.lon) > EVICT_RADIUS_KM)
        .sort((a, b) => a.lastUsedMs - b.lastUsedMs);
      for (const victim of candidates) {
        if (this.cache.size <= MAX_CACHED_VILLAGES) break;
        victim.dispose();
        this.cache.delete(victim.spec.id);
      }
    }

    if (typeof window !== 'undefined') {
      const namedCount = nearby.filter((n) => !n.spec.isUnnamed).length;
      const unnamedCount = nearby.length - namedCount;
      const snapshot: IsraelVillagesAuditSnapshot = {
        catalogCount: WORLD_ALL_SETTLEMENTS.length,
        namedCount,
        unnamedCount,
        cachedCount: this.cache.size,
        activeCount: activeSnapshots.length,
        zoom: Number(zoom.toFixed(2)),
        basemapStyle,
        lastBuildMs: this.lastBuildMs,
        lastResnapMs: this.lastResnapMs,
        active: activeSnapshots,
      };
      (window as unknown as Record<string, unknown>).__israelVillagesAudit = snapshot;
    }

    return needsRepaint;
  }

  public disposeAll(): void {
    for (const inst of this.cache.values()) {
      inst.dispose();
    }
    this.cache.clear();
  }
}
