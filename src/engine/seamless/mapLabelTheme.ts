/**
 * Apple Maps 1:1 地图文字与圆点三境外观适配器（羊皮纸浅色 / 羊皮纸暗黑 / 卫星实景）
 * 全部颜色 100% 读取 src/styles/tokens.css 令牌，确保极细贴边光晕不触发 TinySDF 方块裁剪。
 */

import { effect } from '@preact/signals';
import type * as maplibregl from 'maplibre-gl';
import { themeMode } from '../../state/worldSignals';
import { readTokenColor, type SeamlessBasemapStyle } from './typesAndTargets';

export interface MapLabelPalette {
  focus: string;
  major: string;
  minor: string;
  route: string;
  routeSub: string;
  halo: string;
  haloSoft: string;
  dotFocus: string;
  dotMajor: string;
  dotMinor: string;
  dotRing: string;
  refLabel: string;
  refHalo: string;
  refBorder: string;
  focusHaloWidth: number;
  majorHaloWidth: number;
  minorHaloWidth: number;
  haloBlur: number;
  routeHaloWidth: number;
  routeHaloBlur: number;
  refHaloWidth: number;
  refHaloBlur: number;
}

export function isDarkMapSurface(basemapStyle: SeamlessBasemapStyle): boolean {
  if (basemapStyle === 'satellite') return true;
  if (typeof document === 'undefined') return false;
  return document.documentElement.getAttribute('data-theme') === 'dark';
}

export function readMapLabelPalette(basemapStyle: SeamlessBasemapStyle): MapLabelPalette {
  const darkSurface = isDarkMapSurface(basemapStyle);
  const sat = basemapStyle === 'satellite';
  return {
    focus: readTokenColor(sat ? '--map-label-focus-sat' : '--map-label-focus'),
    major: readTokenColor(sat ? '--map-label-major-sat' : '--map-label-major'),
    minor: readTokenColor(sat ? '--map-label-minor-sat' : '--map-label-minor'),
    route: readTokenColor(sat ? '--map-label-route-sat' : '--map-label-route'),
    routeSub: readTokenColor(sat ? '--map-label-route-sub-sat' : '--map-label-route-sub'),
    halo: readTokenColor(sat ? '--map-label-halo-sat' : '--map-label-halo'),
    haloSoft: readTokenColor(sat ? '--map-label-halo-sat-soft' : '--map-label-halo-soft'),
    dotFocus: readTokenColor(sat ? '--map-dot-focus-sat' : '--map-dot-focus'),
    dotMajor: readTokenColor(sat ? '--map-dot-major-sat' : '--map-dot-major'),
    dotMinor: readTokenColor(sat ? '--map-dot-minor-sat' : '--map-dot-minor'),
    dotRing: readTokenColor(sat ? '--map-dot-ring-sat' : '--map-dot-ring'),
    refLabel: readTokenColor(sat ? '--map-ref-label' : '--map-ref-label-light'),
    refHalo: readTokenColor(sat ? '--map-ref-halo' : '--map-ref-halo-light'),
    refBorder: readTokenColor(sat ? '--map-ref-border' : '--map-ref-border-light'),
    focusHaloWidth: darkSurface ? 1.15 : 1.1,
    majorHaloWidth: darkSurface ? 1.05 : 1.0,
    minorHaloWidth: darkSurface ? 0.95 : 0.9,
    haloBlur: darkSurface ? 0.42 : 0.35,
    routeHaloWidth: darkSurface ? 1.0 : 0.95,
    routeHaloBlur: darkSurface ? 0.38 : 0.3,
    refHaloWidth: darkSurface ? 0.95 : 0.9,
    refHaloBlur: darkSurface ? 0.35 : 0.3,
  };
}

type PaintProp =
  | 'text-color'
  | 'text-halo-color'
  | 'text-halo-width'
  | 'text-halo-blur'
  | 'circle-color'
  | 'circle-stroke-color'
  | 'line-color';

function setPaintIfExists(
  map: maplibregl.Map,
  layerId: string,
  prop: PaintProp,
  value: string | number | maplibregl.ExpressionSpecification,
): void {
  if (map.getLayer(layerId)) {
    map.setPaintProperty(layerId, prop, value);
  }
}

export function applyMapLabelAppearance(
  map: maplibregl.Map,
  basemapStyle: SeamlessBasemapStyle,
): void {
  const p = readMapLabelPalette(basemapStyle);

  setPaintIfExists(map, 'bible-landmarks-label-icons', 'text-color', [
    'match',
    ['get', 'labelTier'],
    1,
    p.focus,
    2,
    p.major,
    p.minor,
  ]);
  setPaintIfExists(map, 'bible-landmarks-label-icons', 'text-halo-color', [
    'match',
    ['get', 'labelTier'],
    3,
    p.haloSoft,
    p.halo,
  ]);
  setPaintIfExists(map, 'bible-landmarks-label-icons', 'text-halo-width', [
    'match',
    ['get', 'labelTier'],
    1,
    p.focusHaloWidth,
    2,
    p.majorHaloWidth,
    p.minorHaloWidth,
  ]);
  setPaintIfExists(map, 'bible-landmarks-label-icons', 'text-halo-blur', p.haloBlur);

  setPaintIfExists(map, 'bible-landmarks-dots', 'circle-color', [
    'match',
    ['get', 'labelTier'],
    1,
    p.dotFocus,
    2,
    p.dotMajor,
    p.dotMinor,
  ]);
  setPaintIfExists(map, 'bible-landmarks-dots', 'circle-stroke-color', p.dotRing);

  setPaintIfExists(map, 'bible-routes-labels', 'text-color', [
    'case',
    ['==', ['get', 'rel'], 1],
    p.route,
    p.routeSub,
  ]);
  setPaintIfExists(map, 'bible-routes-labels', 'text-halo-color', p.haloSoft);
  setPaintIfExists(map, 'bible-routes-labels', 'text-halo-width', p.routeHaloWidth);
  setPaintIfExists(map, 'bible-routes-labels', 'text-halo-blur', p.routeHaloBlur);

  for (const id of [
    'modern-place-country',
    'modern-place-state',
    'modern-place-city',
    'modern-country-low-label',
  ]) {
    setPaintIfExists(map, id, 'text-color', p.refLabel);
    setPaintIfExists(map, id, 'text-halo-color', p.refHalo);
    setPaintIfExists(map, id, 'text-halo-width', p.refHaloWidth);
    setPaintIfExists(map, id, 'text-halo-blur', p.refHaloBlur);
  }
  for (const id of ['modern-country-line', 'modern-admin1-line', 'modern-country-low-line']) {
    setPaintIfExists(map, id, 'line-color', p.refBorder);
  }
  for (const id of [
    'thematic-trade-roads-label',
    'thematic-tribes-label',
    'thematic-refuge-label',
    'thematic-miracles-label',
    'thematic-empire-label',
  ]) {
    setPaintIfExists(map, id, 'text-halo-color', p.halo);
    setPaintIfExists(map, id, 'text-halo-width', 1.0);
    setPaintIfExists(map, id, 'text-halo-blur', p.haloBlur);
  }
}

export function bindMapLabelTheme(
  map: maplibregl.Map,
  isDisposed: () => boolean,
  getBasemapStyle: () => SeamlessBasemapStyle,
): () => void {
  return effect(() => {
    void themeMode.value;
    if (!isDisposed() && map.getStyle()) {
      applyMapLabelAppearance(map, getBasemapStyle());
    }
  });
}
