/**
 * 嵌入页按路线取景（D-548）：把指定那一章走的几段画成醒目的线（颜色与按章运镜的本章路线同一组令牌），
 * 陆路实线、海路虚线，每段起止各一个点。整条命名路线由原有的路线图层画，这里只管本章这几段；
 * 本章没有命名路线时，background 是整条背景路线（淡色细线，画在本章几段之下，事项 45）。
 */

import type * as maplibregl from 'maplibre-gl';
import { readTokenColor } from './typesAndTargets';

const SOURCE = 'embed-route-legs';
const LAYERS = ['embed-route-legs-bg', 'embed-route-legs-casing', 'embed-route-legs-land', 'embed-route-legs-sea', 'embed-route-legs-stops'] as const;

export function showEmbedRouteLegs(map: maplibregl.Map, legs: readonly { path: [number, number][]; sea: boolean }[], background: readonly [number, number][][] = []): void {
  const features: GeoJSON.Feature[] = [...background.map((path): GeoJSON.Feature => ({ type: 'Feature', properties: { kind: 'bg' }, geometry: { type: 'LineString', coordinates: path } })), ...legs.flatMap((leg): GeoJSON.Feature[] => [
    { type: 'Feature', properties: { kind: leg.sea ? 'sea' : 'land' }, geometry: { type: 'LineString', coordinates: leg.path } },
    ...[leg.path[0], leg.path[leg.path.length - 1]].map((p): GeoJSON.Feature => ({ type: 'Feature', properties: { kind: 'stop' }, geometry: { type: 'Point', coordinates: p } })),
  ])];
  const data: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features };
  const existing = map.getSource(SOURCE) as maplibregl.GeoJSONSource | undefined;
  if (existing) { existing.setData(data); return; }
  map.addSource(SOURCE, { type: 'geojson', data });
  const line = readTokenColor('--chapter-route-line');
  const casing = readTokenColor('--chapter-route-casing');
  const kind = (k: string): maplibregl.FilterSpecification => ['==', ['get', 'kind'], k];
  const round = { 'line-cap': 'round', 'line-join': 'round' } as const;
  const width = (a: number, b: number, c: number): maplibregl.ExpressionSpecification => ['interpolate', ['linear'], ['zoom'], 3, a, 8, b, 12, c];
  map.addLayer({ id: LAYERS[0], type: 'line', source: SOURCE, filter: kind('bg'), layout: round, paint: { 'line-color': line, 'line-opacity': 0.8, 'line-width': width(3.2, 4.2, 5) } });
  map.addLayer({ id: LAYERS[1], type: 'line', source: SOURCE, filter: ['all', ['!=', ['get', 'kind'], 'stop'], ['!=', ['get', 'kind'], 'bg']], layout: round, paint: { 'line-color': casing, 'line-opacity': 0.92, 'line-width': width(7, 8.6, 10) } });
  map.addLayer({ id: LAYERS[2], type: 'line', source: SOURCE, filter: kind('land'), layout: round, paint: { 'line-color': line, 'line-width': width(4, 5.2, 6.2) } });
  map.addLayer({ id: LAYERS[3], type: 'line', source: SOURCE, filter: kind('sea'), paint: { 'line-color': line, 'line-width': width(4, 5.2, 6.2), 'line-dasharray': [1.6, 1.2] } });
  map.addLayer({ id: LAYERS[4], type: 'circle', source: SOURCE, filter: kind('stop'), paint: { 'circle-radius': width(4, 5, 6), 'circle-color': casing, 'circle-stroke-color': line, 'circle-stroke-width': 2 } });
  // 路线、地名这些图层是首帧之后才补上的：等它们到了，把本章这几段挪到整条路线之上、地名之下
  const place = (): boolean => {
    const anchor = map.getLayer('bible-landmarks-dots') ? 'bible-landmarks-dots' : undefined;
    if (anchor) for (const id of LAYERS) if (map.getLayer(id)) map.moveLayer(id, anchor);
    if (anchor) setPeriodPlacesOnly(map, true);
    return Boolean(anchor);
  };
  if (!place()) {
    const again = (): void => { if (!map.getSource(SOURCE) || place()) map.off('idle', again); };
    map.on('idle', again);
  }
}

const PLACE_LAYERS = ['bible-landmarks-dots', 'bible-landmarks-label-icons', 'bible-landmarks-pictures'] as const;
const savedPlaceFilters = new WeakMap<maplibregl.Map, Map<string, maplibregl.FilterSpecification | null>>();

/** 路线图上只留当时的地点：别的时代才有的地名（旧约章里的「该撒利亚腓立比」「埃及避难地」）不出现；本章自己的地点照留 */
function setPeriodPlacesOnly(map: maplibregl.Map, on: boolean): void {
  const saved = savedPlaceFilters.get(map);
  if (on === Boolean(saved)) return;
  if (!on) {
    for (const [id, filter] of saved!) if (map.getLayer(id)) map.setFilter(id, filter);
    savedPlaceFilters.delete(map);
    return;
  }
  const keep: maplibregl.FilterSpecification = ['any', ['==', ['get', 'focus'], 1], ['!=', ['get', 'otherEra'], 1]];
  const next = new Map<string, maplibregl.FilterSpecification | null>();
  for (const id of PLACE_LAYERS) {
    if (!map.getLayer(id)) continue;
    const prev = (map.getFilter(id) as maplibregl.FilterSpecification | null | undefined) ?? null;
    next.set(id, prev);
    map.setFilter(id, prev ? (['all', prev, keep] as maplibregl.FilterSpecification) : keep);
  }
  savedPlaceFilters.set(map, next);
}

export function clearEmbedRouteLegs(map: maplibregl.Map): void {
  setPeriodPlacesOnly(map, false);
  for (const id of LAYERS) if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource(SOURCE)) map.removeSource(SOURCE);
}

/**
 * 出静态路线图用（`shot=1`，scripts/route-shots）：只留地形、水系、整条路线、本章这几段和当时的地名；
 * 现代国名国界、古帝国范围线、章号牌、云、聚落、专题层都收起。返回值表示地名图层到齐没有（没到齐过一会儿再调）。
 */
export function applyRouteShotLook(map: maplibregl.Map): boolean {
  for (const layer of map.getStyle().layers ?? []) {
    if (/^(modern-|macro-|book-chapter-|atlas-clouds|thematic-|settlement-|apostle-|bible-3d-|bible-landmarks-pictures)/.test(layer.id)) map.setLayoutProperty(layer.id, 'visibility', 'none');
  }
  return Boolean(map.getLayer('bible-landmarks-dots')) && Boolean(savedPlaceFilters.get(map));
}
