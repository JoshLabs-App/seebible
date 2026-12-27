/**
 * MapLibre 主地图专题图层按需创建与同步：
 * 三大古商道 · 十二支派分地疆界 · 六座逃城 · 八大古帝国疆域多边形
 * 全部颜色通过 readTokenColor() 读取 tokens.css 令牌，零硬编码色值。
 * 十二支派分地的图层、选中与飞行在 tribeOverlayLayer.ts（颜色走按需子令牌 tribe-tokens.css）。
 */

import type * as maplibregl from 'maplibre-gl';
import { IMPERIAL_EPOCHS } from '../../data/historicalAtlasLayers';
import {
  ANCIENT_TRADE_ROADS,
  BIBLE_MIRACLE_SITES,
  CITIES_OF_REFUGE,
} from '../../data/thematicAtlasLayers';
import type { ThematicOverlayState } from './thematicOverlayTypes';
import { ensureTribesLayer, setTribesVisible, type TribeLayerHooks } from './tribeOverlayLayer';
import { readTokenColor } from './typesAndTargets';

const TRADE_ROAD_LAYERS = ['thematic-trade-roads-line', 'thematic-trade-roads-label'] as const;
const REFUGE_LAYERS = ['thematic-refuge-circle', 'thematic-refuge-label'] as const;
const MIRACLE_LAYERS = ['thematic-miracles-glow', 'thematic-miracles-dot', 'thematic-miracles-label'] as const;
const EMPIRE_LAYERS = ['thematic-empire-fill', 'thematic-empire-line', 'thematic-empire-label'] as const;

function toClosedLonLatRing(pts: readonly [number, number][]): [number, number][] {
  const ring = pts.map(([lat, lon]) => [lon, lat] as [number, number]);
  if (ring.length > 0 && (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1])) {
    ring.push([ring[0][0], ring[0][1]]);
  }
  return ring;
}

function toCjkOnly(text: string): string {
  return text.replace(/400/g, '四百').replace(/[\x00-\x7f]/g, '').trim();
}

function setLayerListVisibility(map: maplibregl.Map, ids: readonly string[], visible: boolean): void {
  const vis = visible ? 'visible' : 'none';
  for (const id of ids) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
}

function getAnchors(map: maplibregl.Map) {
  return {
    beforeRoutes: map.getLayer('bible-routes-shadow') ? 'bible-routes-shadow' : undefined,
    beforeLandmarks: map.getLayer('bible-landmarks-dots') ? 'bible-landmarks-dots' : undefined,
  };
}

function addThematicLabelLayer(
  map: maplibregl.Map,
  id: string,
  source: string,
  opts: {
    minzoom?: number;
    filter?: maplibregl.FilterSpecification;
    placement?: 'line-center' | 'point';
    anchor?: 'top' | 'center';
    offset?: [number, number];
    allowOverlap?: boolean;
    textSize: maplibregl.ExpressionSpecification;
    textColor: maplibregl.DataDrivenPropertyValueSpecification<string>;
    haloWidth?: number;
    textOpacity?: maplibregl.ExpressionSpecification;
  },
): void {
  const beforeLabels = map.getLayer('bible-landmarks-label-icons') ? 'bible-landmarks-label-icons' : undefined;
  const haloColor = readTokenColor('--map-label-halo', '--bg-hud-pill');
  map.addLayer({
    id,
    type: 'symbol',
    source,
    ...(opts.minzoom !== undefined ? { minzoom: opts.minzoom } : {}),
    ...(opts.filter ? { filter: opts.filter } : {}),
    layout: {
      ...(opts.placement ? { 'symbol-placement': opts.placement } : {}),
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Regular'],
      'text-size': opts.textSize,
      ...(opts.anchor ? { 'text-anchor': opts.anchor } : {}),
      ...(opts.offset ? { 'text-offset': opts.offset } : {}),
      'text-padding': 4,
      'text-allow-overlap': opts.allowOverlap ?? false,
    },
    paint: {
      'text-color': opts.textColor,
      'text-halo-color': haloColor,
      'text-halo-width': opts.haloWidth ?? 1.0,
      'text-halo-blur': 0.35,
      ...(opts.textOpacity ? { 'text-opacity': opts.textOpacity } : {}),
    },
  }, beforeLabels);
}

function ensureTradeRoadsLayer(map: maplibregl.Map): void {
  if (map.getSource('thematic-trade-roads')) return;
  const lineColor = readTokenColor('--world-trail-active', '--accent-ochre');
  const labelColor = readTokenColor('--accent-ochre');
  const { beforeRoutes } = getAnchors(map);
  const features: GeoJSON.Feature[] = ANCIENT_TRADE_ROADS.map((road) => ({
    type: 'Feature',
    properties: { id: road.id, name: toCjkOnly(road.name) },
    geometry: { type: 'LineString', coordinates: road.wayPoints.map(([lat, lon]) => [lon, lat]) },
  }));
  map.addSource('thematic-trade-roads', { type: 'geojson', data: { type: 'FeatureCollection', features } });
  map.addLayer({
    id: 'thematic-trade-roads-line',
    type: 'line',
    source: 'thematic-trade-roads',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': lineColor,
      'line-width': ['interpolate', ['linear'], ['zoom'], 4, 2.4, 8, 3.6, 12, 4.4],
      'line-dasharray': [4, 2.2],
      'line-opacity': 0.88,
    },
  }, beforeRoutes);
  addThematicLabelLayer(map, 'thematic-trade-roads-label', 'thematic-trade-roads', {
    minzoom: 5.5,
    placement: 'line-center',
    textSize: ['interpolate', ['linear'], ['zoom'], 5.5, 11.5, 10, 14.5],
    textColor: labelColor,
  });
}

function ensureRefugeCitiesLayer(map: maplibregl.Map): void {
  if (map.getSource('thematic-refuge')) return;
  const fillColor = readTokenColor('--accent-river');
  const strokeColor = readTokenColor('--bg-sheet');
  const { beforeLandmarks } = getAnchors(map);
  const features: GeoJSON.Feature[] = CITIES_OF_REFUGE.map((city) => ({
    type: 'Feature',
    properties: { id: city.id, name: `${toCjkOnly(city.name)}（逃城）` },
    geometry: { type: 'Point', coordinates: [city.lon, city.lat] },
  }));
  map.addSource('thematic-refuge', { type: 'geojson', data: { type: 'FeatureCollection', features } });
  map.addLayer({
    id: 'thematic-refuge-circle',
    type: 'circle',
    source: 'thematic-refuge',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 4.5, 9, 6.8, 13, 8.2],
      'circle-color': fillColor,
      'circle-stroke-color': strokeColor,
      'circle-stroke-width': 2.2,
      'circle-opacity': 0.95,
    },
  }, beforeLandmarks);
  addThematicLabelLayer(map, 'thematic-refuge-label', 'thematic-refuge', {
    minzoom: 5.8,
    anchor: 'top',
    offset: [0, 0.85],
    textSize: ['interpolate', ['linear'], ['zoom'], 5.8, 11.5, 9, 14, 13, 16],
    textColor: fillColor,
    haloWidth: 2.3,
  });
}

function ensureMiraclesLayer(map: maplibregl.Map): void {
  if (map.getSource('thematic-miracles')) return;
  const otColor = readTokenColor('--accent-ochre');
  const ntColor = readTokenColor('--accent-river');
  const strokeColor = readTokenColor('--bg-sheet');
  const { beforeLandmarks } = getAnchors(map);
  const features: GeoJSON.Feature[] = BIBLE_MIRACLE_SITES.map((m) => ({
    type: 'Feature',
    properties: { id: m.id, testament: m.testament, name: `${m.name} · ${m.bookRef}` },
    geometry: { type: 'Point', coordinates: [m.lon, m.lat] },
  }));
  map.addSource('thematic-miracles', { type: 'geojson', data: { type: 'FeatureCollection', features } });
  map.addLayer({
    id: 'thematic-miracles-glow',
    type: 'circle',
    source: 'thematic-miracles',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 8, 8, 12.5, 12, 16],
      'circle-color': otColor,
      'circle-opacity': 0.24,
      'circle-blur': 0.65,
    },
  }, beforeLandmarks);
  map.addLayer({
    id: 'thematic-miracles-dot',
    type: 'circle',
    source: 'thematic-miracles',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 4.2, 8, 6.2, 12, 7.8],
      'circle-color': ['match', ['get', 'testament'], 'nt', ntColor, otColor],
      'circle-stroke-color': strokeColor,
      'circle-stroke-width': 2,
      'circle-opacity': 0.96,
    },
  }, beforeLandmarks);
  addThematicLabelLayer(map, 'thematic-miracles-label', 'thematic-miracles', {
    minzoom: 7.2,
    anchor: 'top',
    offset: [0, 0.9],
    textSize: ['interpolate', ['linear'], ['zoom'], 7.2, 11.2, 10, 13.8, 13, 15.5],
    textColor: ['match', ['get', 'testament'], 'nt', ntColor, otColor],
    haloWidth: 2.3,
  });
}

function buildEmpireGeoJson(epochId: string | null): GeoJSON.FeatureCollection {
  const epoch = epochId ? IMPERIAL_EPOCHS.find((e) => e.id === epochId) : undefined;
  if (!epoch || epoch.territoryPoints.length === 0) return { type: 'FeatureCollection', features: [] };
  const sum = epoch.territoryPoints.reduce((a, [lat, lon]) => [a[0] + lon, a[1] + lat] as [number, number], [0, 0]);
  const n = epoch.territoryPoints.length;
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { kind: 'poly', id: epoch.id },
        geometry: { type: 'Polygon', coordinates: [toClosedLonLatRing(epoch.territoryPoints)] },
      },
      {
        type: 'Feature',
        properties: { kind: 'label', id: epoch.id, name: toCjkOnly(epoch.shortName) },
        geometry: { type: 'Point', coordinates: [sum[0] / n, sum[1] / n] },
      },
    ],
  };
}

function ensureEmpireLayer(map: maplibregl.Map, epochId: string | null): boolean {
  if (map.getSource('thematic-empire')) return false;
  const empireColor = readTokenColor('--cert-debated-fg', '--accent-covenant');
  const { beforeRoutes } = getAnchors(map);
  map.addSource('thematic-empire', { type: 'geojson', data: buildEmpireGeoJson(epochId) });
  map.addLayer({
    id: 'thematic-empire-fill',
    type: 'fill',
    source: 'thematic-empire',
    filter: ['==', ['get', 'kind'], 'poly'],
    paint: { 'fill-color': empireColor, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 2, 0.18, 7, 0.13, 11, 0.06] },
  }, beforeRoutes);
  map.addLayer({
    id: 'thematic-empire-line',
    type: 'line',
    source: 'thematic-empire',
    filter: ['==', ['get', 'kind'], 'poly'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': empireColor, 'line-width': ['interpolate', ['linear'], ['zoom'], 2, 1.8, 6, 2.5, 10, 2.0], 'line-opacity': 0.82 },
  }, beforeRoutes);
  addThematicLabelLayer(map, 'thematic-empire-label', 'thematic-empire', {
    filter: ['==', ['get', 'kind'], 'label'],
    allowOverlap: true,
    textSize: ['interpolate', ['linear'], ['zoom'], 2.5, 13, 5.5, 17, 9, 15],
    textColor: empireColor,
    haloWidth: 2.6,
    textOpacity: ['interpolate', ['linear'], ['zoom'], 2.5, 0.92, 9.5, 0.45],
  });
  return true;
}

export function applyThematicOverlaysToMap(map: maplibregl.Map, state: ThematicOverlayState, tribeHooks: TribeLayerHooks = {}): void {
  if (state.tradeRoads) ensureTradeRoadsLayer(map);
  setLayerListVisibility(map, TRADE_ROAD_LAYERS, state.tradeRoads);

  if (state.tribes) ensureTribesLayer(map, tribeHooks, getAnchors(map).beforeRoutes);
  setTribesVisible(map, state.tribes);

  if (state.refugeCities) ensureRefugeCitiesLayer(map);
  setLayerListVisibility(map, REFUGE_LAYERS, state.refugeCities);

  if (state.miracles) ensureMiraclesLayer(map);
  setLayerListVisibility(map, MIRACLE_LAYERS, state.miracles);

  const hasEmpire = Boolean(state.empireEpochId);
  if (!(hasEmpire && ensureEmpireLayer(map, state.empireEpochId))) {
    const empireSrc = map.getSource('thematic-empire') as maplibregl.GeoJSONSource | undefined;
    empireSrc?.setData(buildEmpireGeoJson(state.empireEpochId));
  }
  setLayerListVisibility(map, EMPIRE_LAYERS, hasEmpire);
}
