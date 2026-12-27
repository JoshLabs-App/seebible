/**
 * 博物馆「十二使徒」专辑的地图图层：一次只画一位使徒的传道区域与相关地点。
 * - 新约记载：实线 + 稍深的面；早期传统、后期传说：虚线 + 更淡的面，三级各用一种令牌色
 * - 区域是按古地名画的大概范围（见 data/apostles），标签写古地名
 * - 显示哪一位由 state/apostleMission 决定（apostleMissionWatch 调用本模块）
 */

import type * as maplibregl from 'maplibre-gl';
import { findApostle, type ApostleClaimKind, type ApostleProfile } from '../../data/apostles';
import { readTokenColor } from './typesAndTargets';

const SOURCE = 'apostle-mission';
export const APOSTLE_LAYERS = [
  'apostle-mission-fill',
  'apostle-mission-line-nt',
  'apostle-mission-line-trad',
  'apostle-mission-region-label',
  'apostle-mission-site-dot',
  'apostle-mission-site-label',
] as const;

const KIND_TOKEN: Record<ApostleClaimKind, string> = {
  nt: '--accent-olive',
  early: '--accent-ochre',
  late: '--accent-river',
};

const KIND_SHORT: Record<ApostleClaimKind, string> = {
  nt: '新约',
  early: '传统',
  late: '传说',
};

function lonLatRing(pts: readonly [number, number][]): [number, number][] {
  const ring = pts.map(([lat, lon]) => [lon, lat] as [number, number]);
  const a = ring[0];
  const b = ring[ring.length - 1];
  if (a && b && (a[0] !== b[0] || a[1] !== b[1])) ring.push([a[0], a[1]]);
  return ring;
}

function centroid(pts: readonly [number, number][]): [number, number] {
  let lat = 0;
  let lon = 0;
  for (const [a, b] of pts) {
    lat += a;
    lon += b;
  }
  return [lon / pts.length, lat / pts.length];
}

function buildFeatures(apostle: ApostleProfile | undefined): GeoJSON.FeatureCollection {
  if (!apostle) return { type: 'FeatureCollection', features: [] };
  const color = (k: ApostleClaimKind) => readTokenColor(KIND_TOKEN[k], '--accent-ochre');
  const features: GeoJSON.Feature[] = [];
  for (const r of apostle.regions) {
    features.push({
      type: 'Feature',
      properties: { kind: 'region', claim: r.kind, color: color(r.kind) },
      geometry: { type: 'Polygon', coordinates: [lonLatRing(r.ring)] },
    });
    features.push({
      type: 'Feature',
      properties: { kind: 'region-label', claim: r.kind, color: color(r.kind), name: r.nameZh, sub: `${KIND_SHORT[r.kind]} · ${apostle.nameZh}` },
      geometry: { type: 'Point', coordinates: centroid(r.ring) },
    });
  }
  for (const p of apostle.sites) {
    features.push({
      type: 'Feature',
      properties: { kind: 'site', claim: p.kind, color: color(p.kind), name: p.nameZh, sub: p.note },
      geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
    });
  }
  return { type: 'FeatureCollection', features };
}

function ensureLayers(map: maplibregl.Map): void {
  if (map.getSource(SOURCE)) return;
  map.addSource(SOURCE, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  const beforeRoutes = map.getLayer('bible-routes-shadow') ? 'bible-routes-shadow' : undefined;
  const beforeLabels = map.getLayer('bible-landmarks-label-icons') ? 'bible-landmarks-label-icons' : undefined;
  const halo = readTokenColor('--map-label-halo', '--bg-hud-pill');
  const isRegion: maplibregl.FilterSpecification = ['==', ['get', 'kind'], 'region'];
  map.addLayer({
    id: 'apostle-mission-fill',
    type: 'fill',
    source: SOURCE,
    filter: isRegion,
    paint: { 'fill-color': ['get', 'color'], 'fill-opacity': ['case', ['==', ['get', 'claim'], 'nt'], 0.3, 0.18] },
  }, beforeRoutes);
  map.addLayer({
    id: 'apostle-mission-line-nt',
    type: 'line',
    source: SOURCE,
    filter: ['all', isRegion, ['==', ['get', 'claim'], 'nt']],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': ['get', 'color'], 'line-width': 2.4, 'line-opacity': 0.95 },
  }, beforeRoutes);
  map.addLayer({
    id: 'apostle-mission-line-trad',
    type: 'line',
    source: SOURCE,
    filter: ['all', isRegion, ['!=', ['get', 'claim'], 'nt']],
    layout: { 'line-join': 'round' },
    paint: { 'line-color': ['get', 'color'], 'line-width': 2, 'line-opacity': 0.9, 'line-dasharray': [3, 2] },
  }, beforeRoutes);
  map.addLayer({
    id: 'apostle-mission-region-label',
    type: 'symbol',
    source: SOURCE,
    filter: ['==', ['get', 'kind'], 'region-label'],
    layout: {
      'text-field': ['format', ['get', 'name'], {}, '\n', {}, ['get', 'sub'], { 'font-scale': 0.78 }],
      'text-font': ['Noto Sans Regular'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 2, 12, 6, 14, 10, 16],
      'text-padding': 6,
      'text-allow-overlap': false,
    },
    paint: { 'text-color': ['get', 'color'], 'text-halo-color': halo, 'text-halo-width': 1.6, 'text-halo-blur': 0.35 },
  }, beforeLabels);
  map.addLayer({
    id: 'apostle-mission-site-dot',
    type: 'circle',
    source: SOURCE,
    filter: ['==', ['get', 'kind'], 'site'],
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 4, 8, 6],
      'circle-color': ['get', 'color'],
      'circle-stroke-color': halo,
      'circle-stroke-width': 2,
    },
  }, beforeLabels);
  map.addLayer({
    id: 'apostle-mission-site-label',
    type: 'symbol',
    source: SOURCE,
    filter: ['==', ['get', 'kind'], 'site'],
    layout: {
      'text-field': ['format', ['get', 'name'], {}, '\n', {}, ['get', 'sub'], { 'font-scale': 0.76 }],
      'text-font': ['Noto Sans Regular'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 2, 11.5, 8, 13.5],
      'text-anchor': 'top',
      'text-offset': [0, 0.8],
      'text-padding': 4,
      'text-allow-overlap': false,
    },
    paint: { 'text-color': ['get', 'color'], 'text-halo-color': halo, 'text-halo-width': 1.6, 'text-halo-blur': 0.35 },
  }, beforeLabels);
}

/** 画出某位使徒的区域；id 为 null 时隐藏整组图层 */
export function showApostleOnMap(map: maplibregl.Map, id: string | null): void {
  if (!map.isStyleLoaded()) {
    map.once('idle', () => showApostleOnMap(map, id));
    return;
  }
  if (!id && !map.getSource(SOURCE)) return;
  ensureLayers(map);
  const src = map.getSource(SOURCE) as maplibregl.GeoJSONSource | undefined;
  src?.setData(buildFeatures(findApostle(id)));
  const vis = id ? 'visible' : 'none';
  for (const layer of APOSTLE_LAYERS) if (map.getLayer(layer)) map.setLayoutProperty(layer, 'visibility', vis);
  map.triggerRepaint();
}
