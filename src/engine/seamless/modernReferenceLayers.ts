/**
 * 卫星与羊皮纸都显示（和古地名对照）：现代国界 / 一级行政区分隔 / 现代地名（中英随 appLocale 切换）
 * 性能优化：zoom < 5.5 使用本地轻量国界与内置国家标签（~16 KB），zoom >= 5.0 才按需挂载 OpenFreeMap 矢量瓦片。
 */
import type * as maplibregl from 'maplibre-gl';
import { effect } from '@preact/signals';
import { appLocale } from '../../i18n';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { MODERN_COUNTRY_LOW_GEOJSON } from './modernCountryLowData';
import { addLivingOceanLayers } from './oceanWaveStyle';
import { readMapLabelPalette } from './mapLabelTheme';
import type { SeamlessBasemapStyle } from './typesAndTargets';

const SOURCE_ID = 'modern-ref';
const LOW_BORDER_SOURCE_ID = 'modern-borders-low';
const LOW_LABEL_SOURCE_ID = 'modern-country-low';
type Expr = maplibregl.ExpressionSpecification;

const PLACE_LAYER_IDS = ['modern-place-city', 'modern-place-state', 'modern-place-country'] as const;
type PlaceLayerId = (typeof PLACE_LAYER_IDS)[number];
const PLACE_BASE_FILTERS: Record<PlaceLayerId, Expr> = {
  'modern-place-city': ['in', ['get', 'class'], ['literal', ['city', 'town']]],
  'modern-place-state': ['==', ['get', 'class'], 'state'],
  'modern-place-country': ['==', ['get', 'class'], 'country'],
};
const LOW_LABEL_LAYER_ID = 'modern-country-low-label';
const HIGH_ZOOM_THRESHOLD = 5.0;

// 中文模式严禁回退 name_en / name，避免缺译小镇混出英文或当地文字；并裁剪「A / B」或「A;B」多语双名
const rawZhExpr: Expr = ['coalesce', ['get', 'name:zh-Hans'], ['get', 'name:zh'], ['get', 'name:zh-Hant'], ''];
const baseZhExpr: Expr = [
  'let',
  'raw',
  rawZhExpr,
  [
    'case',
    ['>=', ['index-of', ' / ', ['var', 'raw']], 0],
    ['slice', ['var', 'raw'], 0, ['index-of', ' / ', ['var', 'raw']]],
    ['>=', ['index-of', '/', ['var', 'raw']], 0],
    ['slice', ['var', 'raw'], 0, ['index-of', '/', ['var', 'raw']]],
    ['>=', ['index-of', ';', ['var', 'raw']], 0],
    ['slice', ['var', 'raw'], 0, ['index-of', ';', ['var', 'raw']]],
    ['var', 'raw'],
  ],
];
// 英文模式仅取英文/拉丁字段（name:latin 优先于可能被原生文污染的 name_en），不回退非拉丁原生名
const baseEnExpr: Expr = ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name_en'], ['get', 'name_int'], ''];
const lowZhExpr: Expr = ['get', 'zh'];
const lowEnExpr: Expr = ['get', 'en'];

let flatPairsCache: string[] | null = null;
let pairsPromise: Promise<string[] | null> | null = null;

function ensureFlatPairs(): Promise<string[] | null> {
  if (flatPairsCache) return Promise.resolve(flatPairsCache);
  if (!pairsPromise) {
    pairsPromise = import('../../data/modernPlaceZhHansMap')
      .then(({ MODERN_PLACE_ZH_HANS_PAIRS }) => {
        const flat: string[] = [];
        for (const [trad, simp] of MODERN_PLACE_ZH_HANS_PAIRS) {
          flat.push(trad, simp);
        }
        flatPairsCache = flat;
        return flat;
      })
      .catch(() => {
        pairsPromise = null;
        return null;
      });
  }
  return pairsPromise;
}

function nameExpr(): Expr {
  if (appLocale.value !== 'zh-CN') return baseEnExpr;
  if (!flatPairsCache || flatPairsCache.length === 0) return baseZhExpr;
  return ['match', baseZhExpr, ...flatPairsCache, baseZhExpr] as unknown as Expr;
}

function lowLabelExpr(): Expr {
  return appLocale.value === 'zh-CN' ? lowZhExpr : lowEnExpr;
}

function placeFilter(id: PlaceLayerId): maplibregl.FilterSpecification {
  const hasName: Expr = appLocale.value === 'zh-CN' ? ['!=', rawZhExpr, ''] : ['!=', baseEnExpr, ''];
  return ['all', PLACE_BASE_FILTERS[id], hasName];
}

function applyTextField(map: maplibregl.Map, expr: Expr): void {
  for (const id of PLACE_LAYER_IDS) {
    if (map.getLayer(id)) {
      map.setLayoutProperty(id, 'text-field', expr);
      map.setFilter(id, placeFilter(id));
    }
  }
  if (map.getLayer(LOW_LABEL_LAYER_ID)) {
    map.setLayoutProperty(LOW_LABEL_LAYER_ID, 'text-field', lowLabelExpr());
  }
}

function getModernBeforeId(map: maplibregl.Map): string | undefined {
  if (map.getLayer('bible-routes-shadow')) return 'bible-routes-shadow';
  if (map.getLayer('bible-landmarks-dots')) return 'bible-landmarks-dots';
  return undefined;
}

function getOceanBeforeId(map: maplibregl.Map): string | undefined {
  if (map.getLayer('ancient-lakes-shore')) return 'ancient-lakes-shore';
  if (map.getLayer('ancient-lakes-fill')) return 'ancient-lakes-fill';
  return getModernBeforeId(map);
}

function mountVectorLayers(
  map: maplibregl.Map,
  getBasemapStyle: () => SeamlessBasemapStyle,
): void {
  if (map.getSource(SOURCE_ID)) return;
  const p = readMapLabelPalette(getBasemapStyle());
  const vis = 'visible';
  const font = ['Noto Sans Regular'];
  const beforeId = getModernBeforeId(map);
  const oceanBeforeId = getOceanBeforeId(map);
  const oceanVis = getBasemapStyle() === 'parchment' ? 'visible' : 'none';
  map.addSource(SOURCE_ID, { type: 'vector', url: 'https://tiles.openfreemap.org/planet' });

  addLivingOceanLayers(map, SOURCE_ID, oceanBeforeId, oceanVis);

  map.addLayer(
    {
      id: 'modern-admin1-line',
      type: 'line',
      source: SOURCE_ID,
      'source-layer': 'boundary',
      minzoom: 5,
      filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]],
      layout: { visibility: vis, 'line-join': 'round' },
      paint: { 'line-color': p.refBorder, 'line-opacity': 0.5, 'line-width': 0.8, 'line-dasharray': [3, 2] },
    },
    beforeId,
  );
  map.addLayer(
    {
      id: 'modern-country-line',
      type: 'line',
      source: SOURCE_ID,
      'source-layer': 'boundary',
      minzoom: 5.2,
      filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
      layout: { visibility: vis, 'line-join': 'round' },
      paint: {
        'line-color': p.refBorder,
        'line-opacity': 0.85,
        'line-width': ['interpolate', ['linear'], ['zoom'], 5.2, 1.1, 8, 2],
        'line-dasharray': ['case', ['==', ['get', 'disputed'], 1], ['literal', [2, 2]], ['literal', [1, 0]]],
      },
    },
    beforeId,
  );
  const textPaint = {
    'text-color': p.refLabel,
    'text-halo-color': p.refHalo,
    'text-halo-width': p.refHaloWidth,
    'text-halo-blur': p.refHaloBlur,
    'text-opacity': 1,
  };
  map.addLayer(
    {
      id: 'modern-place-city',
      type: 'symbol',
      source: SOURCE_ID,
      'source-layer': 'place',
      minzoom: 5.2,
      filter: placeFilter('modern-place-city'),
      layout: {
        visibility: vis,
        'text-field': nameExpr(),
        'text-font': font,
        'text-size': ['interpolate', ['linear'], ['zoom'], 5.2, 10, 10, 11.5],
        'text-padding': 5,
        'symbol-sort-key': ['+', 100, ['coalesce', ['get', 'rank'], 20]],
      },
      paint: textPaint,
    },
    beforeId,
  );
  map.addLayer(
    {
      id: 'modern-place-state',
      type: 'symbol',
      source: SOURCE_ID,
      'source-layer': 'place',
      minzoom: 5.2,
      filter: placeFilter('modern-place-state'),
      layout: {
        visibility: vis,
        'text-field': nameExpr(),
        'text-font': font,
        'text-size': 10.5,
        'text-letter-spacing': 0.12,
        'text-padding': 5,
        'symbol-sort-key': 90,
      },
      paint: textPaint,
    },
    beforeId,
  );
  map.addLayer(
    {
      id: 'modern-place-country',
      type: 'symbol',
      source: SOURCE_ID,
      'source-layer': 'place',
      minzoom: 5.2,
      maxzoom: 9,
      filter: placeFilter('modern-place-country'),
      layout: {
        visibility: vis,
        'text-field': nameExpr(),
        'text-font': font,
        'text-size': ['interpolate', ['linear'], ['zoom'], 5.2, 11, 6, 12.5],
        'text-letter-spacing': 0.18,
        'text-padding': 6,
        'symbol-sort-key': 80,
      },
      paint: textPaint,
    },
    beforeId,
  );
}

/** 加图层并订阅语言（地图 remove 时自动退订）；低缩放先挂轻量图层，zoom>=5 再懒加载矢量瓦片。 */
export function addModernReferenceLayers(
  map: maplibregl.Map,
  getBasemapStyle: () => SeamlessBasemapStyle = () => 'parchment',
): void {
  const p = readMapLabelPalette(getBasemapStyle());
  const vis = 'visible';

  if (!map.getSource(LOW_BORDER_SOURCE_ID)) {
    map.addSource(LOW_BORDER_SOURCE_ID, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
  }
  map.addLayer({
    id: 'modern-country-low-line',
    type: 'line',
    source: LOW_BORDER_SOURCE_ID,
    maxzoom: 5.5,
    layout: { visibility: vis, 'line-join': 'round' },
    paint: {
      'line-color': p.refBorder,
      'line-opacity': 0.82,
      'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.8, 5.5, 1.3],
    },
  });

  if (!map.getSource(LOW_LABEL_SOURCE_ID)) {
    map.addSource(LOW_LABEL_SOURCE_ID, {
      type: 'geojson',
      data: MODERN_COUNTRY_LOW_GEOJSON,
    });
  }
  map.addLayer({
    id: LOW_LABEL_LAYER_ID,
    type: 'symbol',
    source: LOW_LABEL_SOURCE_ID,
    maxzoom: 5.5,
    layout: {
      visibility: vis,
      'text-field': lowLabelExpr(),
      'text-font': ['Noto Sans Regular'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 2, 10.5, 5.5, 12.5],
      'text-letter-spacing': 0.18,
      'symbol-sort-key': 80,
    },
    paint: {
      'text-color': p.refLabel,
      'text-halo-color': p.refHalo,
      'text-halo-width': p.refHaloWidth,
      'text-halo-blur': p.refHaloBlur,
      'text-opacity': 1,
    },
  });

  let removed = false;
  let vectorLoaded = false;

  void fetch(resolveAssetUrl('/data/packs/modern-borders-low.json'))
    .then((r) => (r.ok ? r.json() : null))
    .then((geo) => {
      if (removed || !geo) return;
      const src = map.getSource(LOW_BORDER_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
      src?.setData(geo as GeoJSON.FeatureCollection);
    })
    .catch(() => undefined);

  const ensureHighDetail = () => {
    if (removed || vectorLoaded) return;
    if (map.getZoom() < HIGH_ZOOM_THRESHOLD) return;
    vectorLoaded = true;
    map.off('zoomend', ensureHighDetail);
    mountVectorLayers(map, getBasemapStyle);
    if (!flatPairsCache) {
      void ensureFlatPairs().then((pairs) => {
        if (removed || !pairs) return;
        if (map.isStyleLoaded()) refreshTextField();
        else map.once('styledata', refreshTextField);
      });
    }
  };

  if (map.getZoom() >= HIGH_ZOOM_THRESHOLD) {
    ensureHighDetail();
  } else {
    map.on('zoomend', ensureHighDetail);
  }

  const refreshTextField = () => {
    if (!removed) applyTextField(map, nameExpr());
  };
  const stop = effect(() => {
    applyTextField(map, nameExpr());
  });
  map.once('remove', () => {
    removed = true;
    map.off('zoomend', ensureHighDetail);
    map.off('styledata', refreshTextField);
    stop();
  });
}
