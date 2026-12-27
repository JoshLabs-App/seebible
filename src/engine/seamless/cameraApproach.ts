/**
 * 换章进场镜头（D-319，JOSHUA 2026-12-05 镜头方案 B）：
 * 离得远或从宏观进来：先拉到整个地区看一眼，停一下，再飞到本章地点；
 * 同一地区内换章：只平移过去，不再拉远重来。
 */
import type * as maplibregl from 'maplibre-gl';
import type { BibleEraId } from '../../data/bibleAllRoutes';
import type { TimelineStopId } from '../../data/eraRulerSpec';
import type { WorldCivilizationSpot } from '../../data/worldCivilizations';
import type { MacroScaleLayerController } from './macroScaleLayers';

export interface MacroLayerState {
  ctrl: MacroScaleLayerController | null;
  loading: boolean;
  era: BibleEraId;
  timelineStop?: TimelineStopId | null;
  visible: boolean;
}

export function syncMacroLayersState(
  state: MacroLayerState,
  map: maplibregl.Map,
  zoom: number,
  isDisposed: () => boolean,
  onSelectCiv: (civ: WorldCivilizationSpot) => void,
): void {
  if (state.ctrl) {
    state.ctrl.onZoomChanged(zoom);
    return;
  }
  if (zoom > 7.2 || state.loading) return;
  state.loading = true;
  void import('./macroScaleLayers').then(({ MacroScaleLayerController }) => {
    state.loading = false;
    if (isDisposed() || state.ctrl) return;
    const ctrl = new MacroScaleLayerController(map, onSelectCiv);
    ctrl.setEra(state.era);
    if (state.timelineStop !== undefined) ctrl.setTimelineStop(state.timelineStop);
    ctrl.setVisible(state.visible);
    ctrl.onZoomChanged(map.getZoom());
    state.ctrl = ctrl;
  });
}

export function applyScaleZoomOnMap(
  map: maplibregl.Map,
  zoom: number,
  pitch?: number,
  instant = false,
): void {
  const opts = { zoom: Math.min(16.2, Math.max(-2, zoom)), ...(pitch !== undefined ? { pitch } : {}) };
  if (instant) map.jumpTo(opts);
  else map.easeTo({ ...opts, duration: 680, essential: true });
}

export interface ApproachHooks {
  nextToken: () => number;
  isLive: (token: number) => boolean;
  arrive: () => void;
  flyIn: () => void;
}

export function runApproachShot(
  map: maplibregl.Map,
  lat: number,
  lon: number,
  zoom: number,
  pitch: number,
  hooks: ApproachHooks,
): void {
  const c = map.getCenter();
  const km = haversineKm(c.lat, c.lng, lat, lon);
  const token = hooks.nextToken();
  if (km < 120 && map.getZoom() > 7) {
    map.easeTo({ center: [lon, lat], zoom, pitch, duration: Math.min(4200, 1600 + km * 25), essential: true });
    map.once('moveend', () => {
      if (!hooks.isLive(token)) return;
      window.setTimeout(() => {
        if (hooks.isLive(token)) hooks.arrive();
      }, 0);
    });
    return;
  }
  map.flyTo({ center: [lon, lat], zoom: Math.min(7.2, zoom - 2.5), pitch: 24, speed: 0.9, curve: 1.4, essential: true });
  map.once('moveend', () => {
    if (!hooks.isLive(token)) return;
    window.setTimeout(() => {
      if (hooks.isLive(token)) hooks.flyIn();
    }, 900);
  });
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * r) / 2) ** 2 +
    Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

/** 读经时绕本章地点慢慢转，同时轻轻推近、拉远，像航拍巡游 */
export function runDriftOrbit(map: maplibregl.Map, isLive: () => boolean): void {
  const baseZoom = map.getZoom();
  let inward = true;
  let timerId: number | null = null;
  let lastStepAt = 0;

  const scheduleNext = (delayMs: number) => {
    if (!isLive()) return;
    if (timerId !== null) window.clearTimeout(timerId);
    timerId = window.setTimeout(() => {
      timerId = null;
      step();
    }, delayMs);
  };

  const onMoveEnd = () => {
    if (!isLive()) return;
    // 脱离 MapLibre v6 _deliverPendingEvents() 同步 while 队列，避免 interrupt() 触发 100% CPU 死循环
    const elapsed = performance.now() - lastStepAt;
    scheduleNext(elapsed < 500 ? 600 : 120);
  };

  const step = () => {
    if (!isLive()) return;
    lastStepAt = performance.now();
    map.easeTo({
      bearing: map.getBearing() + 24,
      zoom: baseZoom + (inward ? 0.45 : 0),
      duration: 26000,
      easing: (t: number) => t * t * (3 - 2 * t),
      essential: true,
    });
    inward = !inward;
    if (isLive()) {
      map.once('moveend', onMoveEnd);
    }
  };

  scheduleNext(0);
}

export function sameIdSet(a: ReadonlySet<string> | null, b: ReadonlySet<string> | null): boolean {
  if (a === null || b === null) return a === b;
  return a.size === b.size && [...a].every((id) => b.has(id));
}

/** 创世舞台阶段要藏起来的路线、地名与章号图层 */
export const POST_CREATION_LAYER_IDS = [
  'bible-routes-shadow',
  'bible-routes-casing',
  'bible-routes-core',
  'bible-routes-maritime',
  'bible-routes-hit',
  'bible-routes-labels',
  'bible-focus-routes-glow',
  'bible-focus-routes-core',
  'bible-focus-routes-esau',
  'bible-landmarks-dots',
  'bible-landmarks-label-icons',
  'bible-landmarks-pictures',
  'book-chapter-route-casing',
  'book-chapter-route-solid',
  'book-chapter-route-dashed',
  'book-chapter-nodes-others',
  'book-chapter-nodes-badges',
  'macro-empire-fill',
  'macro-empire-border',
  'macro-empire-label',
  'macro-holyland-ring',
  'macro-civ-dots',
  'macro-civ-labels',
  'settlement-town',
  'settlement-town-emblem',
  'settlement-vhut',
  'settlement-village',
  'settlement-hut',
];

export function setMapLayersVisibility(
  map: maplibregl.Map,
  layerIds: readonly string[],
  visible: boolean,
): void {
  const vis = visible ? 'visible' : 'none';
  for (const id of layerIds) {
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
  }
}
