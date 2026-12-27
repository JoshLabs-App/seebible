/**
 * 地图轻量动画循环控制器（低频云层推进 + 仅在有海岸线时激活的拍岸浪 + 静止自动休眠）
 */

import type * as maplibregl from 'maplibre-gl';
import type { SeamlessBasemapStyle } from './typesAndTargets';

export interface MotionLoopPostBootApi {
  buildCloudsGeoJson: (elapsedSec: number) => GeoJSON.FeatureCollection;
  hasActiveOceanCoastline: () => boolean;
  animateOceanSurfWaves: (
    map: maplibregl.Map,
    elapsedSec: number,
    zoom: number,
    basemapStyle: SeamlessBasemapStyle,
  ) => void;
}

export interface MotionLoopHost {
  map: maplibregl.Map;
  isDisposed: () => boolean;
  isOccluded: () => boolean;
  isNarrating: () => boolean;
  getLastInteractionMs: () => number;
  getBasemapStyle: () => SeamlessBasemapStyle;
  getAnimStartMs: () => number;
  getPostBootApi: () => MotionLoopPostBootApi | null;
}

export function startAtlasMotionLoop(host: MotionLoopHost): () => void {
  let rafId: number | null = null;
  let lastStepMs = 0;
  let lastCloudMs = 0;

  const tick = (nowMs: number) => {
    if (host.isDisposed()) return;
    rafId = requestAnimationFrame(tick);
    const style = host.getBasemapStyle();
    if (document.hidden || host.isOccluded() || style !== 'parchment') return;
    if (nowMs - lastStepMs < 110) return;
    lastStepMs = nowMs;

    const api = host.getPostBootApi();
    if (!api) return;

    const idleMs = nowMs - host.getLastInteractionMs();
    const narrating = host.isNarrating();
    const isActive = narrating || idleMs < 6000;
    const zoom = host.map.getZoom();
    const elapsedSec = (nowMs - host.getAnimStartMs()) * 0.001;

    if (zoom >= 4.2 && zoom <= 12.2 && isActive && nowMs - lastCloudMs >= 1800) {
      lastCloudMs = nowMs;
      const cloudSrc = host.map.getSource('atlas-clouds') as maplibregl.GeoJSONSource | undefined;
      if (cloudSrc) cloudSrc.setData(api.buildCloudsGeoJson(elapsedSec));
    }
    if (zoom >= 9.0 && api.hasActiveOceanCoastline() && (narrating || idleMs < 10000)) {
      api.animateOceanSurfWaves(host.map, elapsedSec, zoom, style);
    }
  };

  rafId = requestAnimationFrame(tick);
  return () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };
}
