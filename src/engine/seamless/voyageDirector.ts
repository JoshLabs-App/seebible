/**
 * 圣经全书「从 A 到 B」航路导演（VoyageDirector）
 *
 * 1. 驱动 MapLibre 渐进航迹图层（active-voyage-guide 预告虚线 + active-voyage-trail 已航行光丝）；
 * 2. 结合听读进度或自适应时长平滑推进 progress t in [0, 1]，每帧调用 evaluateVoyageCamera 驱动镜头；
 * 3. 委托 VoyageVehicleRuntime 在 ThreeCustomLayer 中同步绘制 3D 载具与水波尾迹；
 * 4. 严格尊重 directedMoveToken（用户手势接管后绝不抢镜头）。
 */

import type * as maplibregl from 'maplibre-gl';
import type { RouteTransitionSpec, TravelMode } from '../../data/journeys/types';
import { readTokenColor } from './typesAndTargets';
import {
  buildArcLengthRoute,
  evaluateVoyageCamera,
  type ArcLengthRoute,
  type VoyageCameraEval,
} from './voyageCameraCurve';
import { VoyageVehicleRuntime, type VoyageFrameMatrixInput } from './voyageVehicleRuntime';

export interface VoyageRunOptions {
  token: number;
  getAudioProgress?: () => number | null;
  onArrive?: () => void;
  durationMs?: number;
}

export interface VoyageDirectorHost {
  map: maplibregl.Map;
  isDisposed: () => boolean;
  getDirectedToken: () => number;
}

export interface VoyageDebugState {
  active: boolean;
  id: string | null;
  mode: TravelMode | null;
  progress: number;
  durationMs: number;
  totalKm: number;
  lon: number;
  lat: number;
  zoom: number;
  pitch: number;
  headingDeg: number;
  vehicleReady: boolean;
  screenDriftPx: number;
}

const SOURCE_ID = 'active-voyage-source';
const GUIDE_LAYER_ID = 'active-voyage-guide';
const TRAIL_LAYER_ID = 'active-voyage-trail';

export class VoyageDirector {
  private host: VoyageDirectorHost;
  private vehicle = new VoyageVehicleRuntime();
  private activeSpec: RouteTransitionSpec | null = null;
  private arcRoute: ArcLengthRoute | null = null;
  private latestEval: VoyageCameraEval | null = null;
  private activeToken = -1;
  private progress = 0;
  private durationMs = 9500;
  private startedMs = 0;
  private lastTickMs = 0;
  private rafId: number | null = null;
  private arrivedFired = false;
  private paused = false;
  private styleLoadHooked = false;
  private opts: VoyageRunOptions | null = null;

  constructor(host: VoyageDirectorHost) {
    this.host = host;
  }

  private isStyleReady(): boolean {
    const map = this.host.map;
    return Boolean(map.getStyle()) && (map.isStyleLoaded() || Boolean(map.getLayer('ancient-parchment-relief')));
  }

  private ensureLayers(): void {
    const map = this.host.map;
    if (!this.isStyleReady()) {
      if (!this.styleLoadHooked) {
        this.styleLoadHooked = true;
        map.once('style.load', () => {
          this.styleLoadHooked = false;
          if (!this.host.isDisposed() && this.activeSpec) {
            this.ensureLayers();
            this.syncGeoJson(this.progress);
            map.triggerRepaint();
          }
        });
      }
      return;
    }
    if (!map.getSource(SOURCE_ID)) {
      map.addSource(SOURCE_ID, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }
    const beforeId = map.getLayer('bible-routes-labels')
      ? 'bible-routes-labels'
      : map.getLayer('bible-landmarks-dots')
        ? 'bible-landmarks-dots'
        : undefined;
    if (!map.getLayer(GUIDE_LAYER_ID)) {
      map.addLayer(
        {
          id: GUIDE_LAYER_ID,
          type: 'line',
          source: SOURCE_ID,
          filter: ['==', ['get', 'kind'], 'guide'],
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': readTokenColor('--chapter-route-casing'),
            'line-width': ['interpolate', ['linear'], ['zoom'], 4, 2.4, 12, 4.2],
            'line-dasharray': ['literal', [2.2, 2.2]],
            'line-opacity': 0.72,
          },
        },
        beforeId,
      );
    }
    if (!map.getLayer(TRAIL_LAYER_ID)) {
      map.addLayer(
        {
          id: TRAIL_LAYER_ID,
          type: 'line',
          source: SOURCE_ID,
          filter: ['==', ['get', 'kind'], 'trail'],
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': readTokenColor('--world-trail-active'),
            'line-width': ['interpolate', ['linear'], ['zoom'], 4, 4.2, 12, 6.4],
            'line-opacity': 0.96,
          },
        },
        beforeId,
      );
    }
  }

  private syncGeoJson(t: number): void {
    const map = this.host.map;
    if (!map.getSource(SOURCE_ID) && this.isStyleReady()) {
      this.ensureLayers();
    } else if (map.getLayer('bible-routes-labels') && map.getLayer(TRAIL_LAYER_ID)) {
      map.moveLayer(GUIDE_LAYER_ID, 'bible-routes-labels');
      map.moveLayer(TRAIL_LAYER_ID, 'bible-routes-labels');
    }
    const src = map.getSource(SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    if (!this.arcRoute || !this.activeSpec) {
      src.setData({ type: 'FeatureCollection', features: [] });
      return;
    }
    const trailCoords = this.arcRoute.sliceUpTo(t);
    src.setData({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { kind: 'guide' },
          geometry: { type: 'LineString', coordinates: this.arcRoute.points },
        },
        {
          type: 'Feature',
          properties: { kind: 'trail' },
          geometry: { type: 'LineString', coordinates: trailCoords },
        },
      ],
    });
  }

  private cancelLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private applyFrame(t: number, moveCamera: boolean): void {
    if (!this.arcRoute || !this.activeSpec) return;
    const mode = this.activeSpec.mode;
    const baseZoom =
      mode === 'roman_ship' || mode === 'ark' ? 10.4 : mode === 'galilee_boat' ? 12.2 : 12.1;
    const ev = evaluateVoyageCamera(this.arcRoute, t, {
      baseZoom,
      startsAtSea: this.activeSpec.startsAtSea,
      endsAtSea: this.activeSpec.endsAtSea,
    });
    this.latestEval = ev;
    this.syncGeoJson(ev.progress);

    if (moveCamera) {
      this.host.map.jumpTo({
        center: [ev.centerLon, ev.centerLat],
        zoom: ev.zoom,
        pitch: ev.pitch,
        bearing: ev.bearing,
      });
    }
    this.host.map.triggerRepaint();
  }

  public start(spec: RouteTransitionSpec, opts: VoyageRunOptions): void {
    this.cancelLoop();
    const waypoints = spec.waypoints;
    if (!waypoints || waypoints.length < 2) {
      this.stop();
      return;
    }

    this.activeSpec = spec;
    this.arcRoute = buildArcLengthRoute(waypoints);
    this.activeToken = opts.token;
    this.opts = opts;
    this.progress = 0;
    this.arrivedFired = false;
    this.paused = false;

    const km = this.arcRoute.totalKm;
    const paceMul =
      spec.pace === 'urgent' ? 0.85 : spec.pace === 'slow' ? 1.25 : spec.pace === 'drift' ? 1.38 : 1;
    this.durationMs =
      opts.durationMs ??
      Math.min(72000, Math.max(28000, (24000 + km * 52) * paceMul));
    const now = performance.now();
    this.startedMs = now;
    this.lastTickMs = now;

    this.ensureLayers();
    const initialAudio = opts.getAudioProgress?.();
    const initT = typeof initialAudio === 'number' ? Math.max(0, Math.min(1, initialAudio)) : 0;
    this.progress = initT;
    this.applyFrame(initT, true);

    const step = (ts: number) => {
      this.rafId = null;
      if (this.host.isDisposed() || !this.activeSpec || !this.arcRoute) return;

      const dt = Math.min(0.08, Math.max(0.001, (ts - this.lastTickMs) * 0.001));
      this.lastTickMs = ts;

      const cameraControlled = this.activeToken === this.host.getDirectedToken() && !this.paused;
      const audioT = this.opts?.getAudioProgress?.() ?? null;
      if (typeof audioT === 'number') {
        const clamped = Math.max(0, Math.min(1, audioT));
        this.progress += (clamped - this.progress) * Math.min(1, dt * 1.65);
      } else {
        const elapsed = Math.max(0, ts - this.startedMs - 800);
        const linear = Math.min(1, elapsed / this.durationMs);
        // 正弦缓入缓出：起航轻缓加速、中途从容巡航、靠岸稳降
        this.progress = 0.5 - 0.5 * Math.cos(Math.PI * linear);
      }

      this.applyFrame(this.progress, cameraControlled);

      const done = typeof audioT === 'number' ? audioT >= 0.995 && this.progress >= 0.99 : this.progress >= 0.999;
      if (done) {
        this.progress = 1;
        this.applyFrame(1, cameraControlled);
        if (!this.arrivedFired) {
          this.arrivedFired = true;
          this.opts?.onArrive?.();
        }
        return;
      }
      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  public setProgress(t: number, moveCamera = true): void {
    if (!this.activeSpec || !this.arcRoute) return;
    this.cancelLoop();
    this.progress = Math.max(0, Math.min(1, t));
    this.applyFrame(this.progress, moveCamera);
  }

  public stop(): void {
    this.cancelLoop();
    this.activeSpec = null;
    this.arcRoute = null;
    this.latestEval = null;
    this.progress = 0;
    this.activeToken = -1;
    this.syncGeoJson(0);
    this.host.map.triggerRepaint();
  }

  public pauseCameraFollow(): void {
    this.paused = true;
  }

  /** 朗读重新开始：船还在走就把镜头接回来跟船（token 是引擎新发的镜头令牌） */
  public resumeCameraFollow(token: number): void {
    this.activeToken = token;
    this.paused = false;
  }

  public renderThreeVehicle(ctx: VoyageFrameMatrixInput): boolean {
    if (!this.activeSpec || !this.latestEval) return false;
    this.vehicle.render({
      map: this.host.map,
      renderer: ctx.renderer,
      camera: ctx.camera,
      mainMatrix: ctx.mainMatrix,
      fallbackMatrix: ctx.fallbackMatrix,
      projectionTransition: ctx.projectionTransition,
      zoom: ctx.zoom,
      elapsedSec: ctx.elapsedSec,
      bearingRad: ctx.bearingRad,
      lon: this.latestEval.vehicleLon,
      lat: this.latestEval.vehicleLat,
      headingDeg: this.latestEval.headingDeg,
      mode: this.activeSpec.mode,
      weather: this.activeSpec.weather,
      onAssetReady: () => {
        if (!this.host.isDisposed()) this.host.map.triggerRepaint();
      },
    });
    return this.rafId !== null || this.vehicle.needsSettleFrame() || this.activeSpec.mode === 'roman_ship' || this.activeSpec.mode === 'galilee_boat';
  }

  public getDebugState(): VoyageDebugState {
    return {
      active: Boolean(this.activeSpec && this.latestEval),
      id: this.activeSpec?.id ?? null,
      mode: this.activeSpec?.mode ?? null,
      progress: Number(this.progress.toFixed(4)),
      durationMs: Math.round(this.durationMs),
      totalKm: Number((this.arcRoute?.totalKm ?? 0).toFixed(2)),
      lon: Number((this.latestEval?.vehicleLon ?? 0).toFixed(4)),
      lat: Number((this.latestEval?.vehicleLat ?? 0).toFixed(4)),
      zoom: Number((this.latestEval?.zoom ?? this.host.map.getZoom()).toFixed(2)),
      pitch: Number((this.latestEval?.pitch ?? this.host.map.getPitch()).toFixed(1)),
      headingDeg: Number((this.latestEval?.headingDeg ?? 0).toFixed(1)),
      vehicleReady: this.vehicle.isVehicleReady(),
      screenDriftPx: Number(this.vehicle.getScreenDriftPx().toFixed(2)),
    };
  }

  public dispose(): void {
    this.stop();
    this.vehicle.dispose();
  }
}
