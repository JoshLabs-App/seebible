/**
 * 十二支派分地图层（《约书亚记》13–19 章）：每个支派一色的地业面 + 边线 + 名称。
 * - 颜色来自按需子令牌 tribe-tokens.css，随本模块懒加载，不占入口 CSS 预算
 * - 选中状态在 state/tribeFocus：选中的支派加深、其余淡出；fly 时镜头框住该支派（或全部支派）
 * - 在地图空白处点一块地（低于城市缩放级、没点到地名或路线）就选中它，镜头不动
 */

import type * as maplibregl from 'maplibre-gl';
import { effect } from '@preact/signals';
import '../../styles/tribe-tokens.css';
import { TWELVE_TRIBES, TWELVE_TRIBES_TERRITORIES } from '../../data/twelveTribes';
import { focusTribe, tribeFocus, type TribeFocus } from '../../state/tribeFocus';
import { endTribeTour } from '../../state/tribeTour';
import { readTokenColor } from './typesAndTargets';

export const TRIBE_LAYERS = ['thematic-tribes-fill', 'thematic-tribes-line', 'thematic-tribes-label'] as const;
const SOURCE = 'thematic-tribes';

export interface TribeLayerHooks {
  /** 镜头飞向支派前调用：停掉导演镜头、标记用户接管 */
  beforeFly?: () => void;
}

/** 点击时优先让给这些图层（地名、路线、章节节点、逃城、神迹点） */
const PRIORITY_LAYERS = [
  'bible-landmarks-dots',
  'bible-landmarks-label-icons',
  'bible-landmarks-pictures',
  'bible-routes-hit',
  'bible-routes-labels',
  'book-chapter-nodes-badges',
  'book-chapter-nodes-others',
  'macro-civ-dots',
  'macro-civ-labels',
  'thematic-refuge-circle',
  'thematic-miracles-dot',
];

const DEFAULT_FILL_OPACITY: maplibregl.ExpressionSpecification = ['interpolate', ['linear'], ['zoom'], 4, 0.2, 9, 0.24, 13, 0.1];

const wired = new WeakMap<maplibregl.Map, { hooks: TribeLayerHooks; dispose: () => void }>();

function lonLatRing(pts: readonly [number, number][]): [number, number][] {
  const ring = pts.map(([lat, lon]) => [lon, lat] as [number, number]);
  const a = ring[0];
  const b = ring[ring.length - 1];
  if (a && b && (a[0] !== b[0] || a[1] !== b[1])) ring.push([a[0], a[1]]);
  return ring;
}

function buildFeatures(): GeoJSON.Feature[] {
  const colorOf = new Map(TWELVE_TRIBES.map((t) => [t.id, readTokenColor(t.colorToken, '--accent-olive')]));
  return TWELVE_TRIBES_TERRITORIES.flatMap((t) => {
    const color = colorOf.get(t.tribeId) ?? readTokenColor('--accent-olive');
    return [
      {
        type: 'Feature' as const,
        properties: { kind: 'poly', id: t.id, tribe: t.tribeId, color },
        geometry: { type: 'Polygon' as const, coordinates: [lonLatRing(t.points), ...(t.holes ?? []).map(lonLatRing)] },
      },
      {
        type: 'Feature' as const,
        properties: { kind: 'label', id: t.id, tribe: t.tribeId, name: t.name.replace('支派', ''), color },
        geometry: { type: 'Point' as const, coordinates: [t.center[1], t.center[0]] },
      },
    ];
  });
}

/** 某支派（或 'all' 全部；给了 territoryIds 时只算这几块疆界）的经纬度外包框 [[west, south], [east, north]] */
export function tribeBounds(id: string, territoryIds?: readonly string[]): [[number, number], [number, number]] | null {
  const parts = TWELVE_TRIBES_TERRITORIES.filter((t) =>
    territoryIds?.length ? territoryIds.includes(t.id) : id === 'all' || t.tribeId === id,
  );
  if (!parts.length) return null;
  let w = 180;
  let s = 90;
  let e = -180;
  let n = -90;
  for (const t of parts) {
    for (const [lat, lon] of t.points) {
      w = Math.min(w, lon);
      e = Math.max(e, lon);
      s = Math.min(s, lat);
      n = Math.max(n, lat);
    }
  }
  return [[w, s], [e, n]];
}

function applyFocusPaint(map: maplibregl.Map, focus: TribeFocus): void {
  if (!map.getLayer('thematic-tribes-fill')) return;
  const { id, territoryIds } = focus;
  const picked = id && id !== 'all' ? id : null;
  if (!picked && !territoryIds?.length) {
    map.setPaintProperty('thematic-tribes-fill', 'fill-opacity', DEFAULT_FILL_OPACITY);
    map.setPaintProperty('thematic-tribes-line', 'line-width', ['interpolate', ['linear'], ['zoom'], 5, 1.1, 9, 1.8]);
    map.setPaintProperty('thematic-tribes-line', 'line-opacity', 0.85);
    map.setPaintProperty('thematic-tribes-label', 'text-opacity', ['interpolate', ['linear'], ['zoom'], 5.5, 0.95, 12.5, 0.55]);
    return;
  }
  const isPicked: maplibregl.ExpressionSpecification = territoryIds?.length
    ? ['in', ['get', 'id'], ['literal', [...territoryIds]]]
    : ['==', ['get', 'tribe'], picked ?? ''];
  map.setPaintProperty('thematic-tribes-fill', 'fill-opacity', ['case', isPicked, 0.38, 0.06]);
  map.setPaintProperty('thematic-tribes-line', 'line-width', ['case', isPicked, 3, 0.8]);
  map.setPaintProperty('thematic-tribes-line', 'line-opacity', ['case', isPicked, 1, 0.4]);
  map.setPaintProperty('thematic-tribes-label', 'text-opacity', ['case', isPicked, 1, 0.35]);
}

function wire(map: maplibregl.Map, hooks: TribeLayerHooks): void {
  const existing = wired.get(map);
  if (existing) {
    existing.hooks = hooks;
    return;
  }
  const entry = { hooks, dispose: () => {} };
  let lastSeq = -1;
  const stopEffect = effect(() => {
    const focus = tribeFocus.value;
    applyFocusPaint(map, focus);
    if (focus.seq === lastSeq) return;
    lastSeq = focus.seq;
    if (!focus.fly || !focus.id) return;
    const box = tribeBounds(focus.id, focus.territoryIds);
    if (!box) return;
    entry.hooks.beforeFly?.();
    // 分地旅程（带 territoryIds）底部有一张经文卡，多留些边
    const bottom = focus.territoryIds?.length ? 300 : 220;
    map.fitBounds(box, {
      padding: { top: 140, bottom, left: 56, right: 56 },
      maxZoom: focus.id === 'all' ? 7.6 : 9.2,
      pitch: 0,
      bearing: 0,
      duration: 1400,
      essential: true,
    });
  });

  const onClick = (e: maplibregl.MapMouseEvent & { features?: maplibregl.MapGeoJSONFeature[] }) => {
    if (map.getZoom() >= 11) return;
    const priority = PRIORITY_LAYERS.filter((l) => Boolean(map.getLayer(l)));
    if (priority.length && map.queryRenderedFeatures(e.point, { layers: priority }).length > 0) return;
    const tribe = e.features?.[0]?.properties?.tribe as string | undefined;
    if (!tribe) return;
    focusTribe(tribeFocus.value.id === tribe ? null : tribe);
  };
  map.on('click', 'thematic-tribes-fill', onClick);
  entry.dispose = () => {
    stopEffect();
    map.off('click', 'thematic-tribes-fill', onClick);
  };
  map.once('remove', () => entry.dispose());
  wired.set(map, entry);
}

export function ensureTribesLayer(map: maplibregl.Map, hooks: TribeLayerHooks, beforeRoutes?: string): void {
  if (!map.getSource(SOURCE)) {
    map.addSource(SOURCE, { type: 'geojson', data: { type: 'FeatureCollection', features: buildFeatures() } });
    map.addLayer({
      id: 'thematic-tribes-fill',
      type: 'fill',
      source: SOURCE,
      filter: ['==', ['get', 'kind'], 'poly'],
      paint: { 'fill-color': ['get', 'color'], 'fill-opacity': DEFAULT_FILL_OPACITY },
    }, beforeRoutes);
    map.addLayer({
      id: 'thematic-tribes-line',
      type: 'line',
      source: SOURCE,
      filter: ['==', ['get', 'kind'], 'poly'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': ['get', 'color'], 'line-width': 1.4, 'line-opacity': 0.85 },
    }, beforeRoutes);
    const beforeLabels = map.getLayer('bible-landmarks-label-icons') ? 'bible-landmarks-label-icons' : undefined;
    map.addLayer({
      id: 'thematic-tribes-label',
      type: 'symbol',
      source: SOURCE,
      minzoom: 5.5,
      filter: ['==', ['get', 'kind'], 'label'],
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 5.5, 12, 9, 15, 12, 17],
        'text-padding': 4,
        'text-allow-overlap': false,
      },
      paint: {
        'text-color': ['get', 'color'],
        'text-halo-color': readTokenColor('--map-label-halo', '--bg-hud-pill'),
        'text-halo-width': 1.6,
        'text-halo-blur': 0.35,
      },
    }, beforeLabels);
  }
  wire(map, hooks);
}

export function setTribesVisible(map: maplibregl.Map, visible: boolean): void {
  const vis = visible ? 'visible' : 'none';
  for (const id of TRIBE_LAYERS) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
  if (visible) return;
  endTribeTour();
  if (tribeFocus.value.id) focusTribe(null);
}
