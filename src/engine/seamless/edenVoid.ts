/**
 * 伊甸 / 洪水前纯展示页（D-339）：创 2–7 隐去全部底图图层，只留纯色地面与 3D 舞台。
 * 伊甸位置经文未能确指，不在任何真实地图上落点。
 * 园内（创 2–3）用草绿，园外（创 4–7，3:17–18 地长荆棘蒺藜）用荒土色。
 */

import type * as maplibregl from 'maplibre-gl';
import type { EdenMapPhase } from '../../data/edenChapterSpec';

const VOID_LAYER_ID = 'eden-void-ground';
/** 唯一保留的图层：画园子、人物的 Three.js 自定义层 */
const KEEP_IDS = new Set([VOID_LAYER_ID, 'bible-3d-anchors']);

const hiddenByMap = new WeakMap<maplibregl.Map, string[]>();
/** 展示页里关掉真实地形起伏，园子放在平地上；离开时还原 */
const terrainByMap = new WeakMap<maplibregl.Map, maplibregl.TerrainSpecification>();

function tokenColor(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function apply(map: maplibregl.Map, phase: EdenMapPhase | null): void {
  const prevHidden = hiddenByMap.get(map);
  if (!phase) {
    if (!prevHidden) return;
    for (const id of prevHidden) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'visible');
    }
    if (map.getLayer(VOID_LAYER_ID)) map.removeLayer(VOID_LAYER_ID);
    const terrain = terrainByMap.get(map);
    if (terrain) map.setTerrain(terrain);
    terrainByMap.delete(map);
    hiddenByMap.delete(map);
    return;
  }
  const color =
    phase === 'eden_outside'
      ? tokenColor('--world-hemi-ground')
      : tokenColor('--world-riparian-reed');
  const layers = map.getStyle()?.layers ?? [];
  if (!map.getLayer(VOID_LAYER_ID)) {
    map.addLayer(
      { id: VOID_LAYER_ID, type: 'background', paint: { 'background-color': color } },
      layers[0]?.id,
    );
  } else {
    map.setPaintProperty(VOID_LAYER_ID, 'background-color', color);
  }
  const terrain = map.getTerrain();
  if (terrain) {
    terrainByMap.set(map, terrain);
    map.setTerrain(null);
  }
  const hidden = prevHidden ?? [];
  for (const layer of map.getStyle()?.layers ?? []) {
    if (KEEP_IDS.has(layer.id)) continue;
    if (map.getLayoutProperty(layer.id, 'visibility') === 'none') continue;
    map.setLayoutProperty(layer.id, 'visibility', 'none');
    if (!hidden.includes(layer.id)) hidden.push(layer.id);
  }
  hiddenByMap.set(map, hidden);
}

const activeByMap = new WeakMap<maplibregl.Map, EdenMapPhase | null>();
const listening = new WeakSet<maplibregl.Map>();

function tryApply(map: maplibregl.Map): void {
  // isStyleLoaded() 在瓦片加载中也会返回 false，只看样式对象本身是否就绪
  let ready = false;
  try {
    ready = Boolean(map.getStyle()?.layers);
  } catch {
    ready = false;
  }
  if (ready) apply(map, activeByMap.get(map) ?? null);
}

/** 进入 / 离开展示页；样式后加的图层（聚落、国界、底图切换）也会被即时藏掉 */
export function applyEdenVoid(map: maplibregl.Map, phase: EdenMapPhase | null): void {
  activeByMap.set(map, phase);
  if (!listening.has(map)) {
    listening.add(map);
    map.on('styledata', () => {
      if (activeByMap.get(map)) tryApply(map);
    });
  }
  tryApply(map);
}
