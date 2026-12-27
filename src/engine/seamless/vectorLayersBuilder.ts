/**
 * MapLibre 古道航线、地标名牌、高空云雾与全卷章序路线图层配置
 */

import { addLandmarkPictureLayer, LANDMARK_PICTURE_LAYER_ID } from './landmarkPictureLayer';
import type * as maplibregl from 'maplibre-gl';
import { museumHallForLandmark } from '../../data/archaeology/museumHallByLandmark';
import type { BookChapterNode, BookChapterRoute } from '../../data/beats/bookRoute';
import {
  ALL_BIBLE_LANDMARKS,
  ALL_BIBLE_ROUTES,
  type BibleEraId,
  type BibleLandmarkSpec,
  type BibleRouteSpec,
} from '../../data/bibleAllRoutes';
import {
  createChapterBadgeImageData,
  createSoftCloudImageData,
  type ChapterBadgeState,
} from './canvasPinSprites';
import { LABEL_SCALES, landmarkTextSize, loadLabelScaleIndex, routeTextSize } from './labelScale';
import {
  buildCloudsGeoJson,
  buildCurvedBookRouteSegments,
  buildJacobEsauFocusGeoJson,
  buildLandmarksGeoJson,
  buildRouteEndpointsGeoJson,
  buildRoutesGeoJson,
} from './geoRouteMath';
import { addRouteCompareOverlayLayers, registerRouteCompareSprites } from './routeCompareSprites';
import { createRouteNoteImageData } from './routeNoteSprite';
import { readMapLabelPalette } from './mapLabelTheme';
import { bindCityNearRouteLabels } from './cityNearLabels';
import {
  ANCHOR_LANDMARK_IDS,
  readTokenColor,
  type SeamlessBasemapStyle,
} from './typesAndTargets';

/** overrides 的值可为定值，或与 stops 等长的逐档数组（背景路线随缩放再淡一些） */
function zoomFadeWithOverrides(
  overrides: [maplibregl.ExpressionSpecification, number | readonly number[]][],
  stops: [number, number][],
): maplibregl.ExpressionSpecification {
  const expr: unknown[] = ['interpolate', ['linear'], ['zoom']];
  for (const [i, [z, value]] of stops.entries()) {
    const branch: unknown[] = ['case'];
    for (const [cond, fixed] of overrides) branch.push(cond, typeof fixed === 'number' ? fixed : fixed[i]);
    branch.push(value);
    expr.push(z, branch);
  }
  return expr as maplibregl.ExpressionSpecification;
}

export function addRoutesAndLandmarksLayers(
  map: maplibregl.Map,
  initialEra: BibleEraId | 'all',
  selectedRouteIds: readonly string[],
  hoveredRouteId: string | null,
  basemapStyle: SeamlessBasemapStyle = 'parchment',
): void {
  const palette = readMapLabelPalette(basemapStyle);
  const routeTrunk = readTokenColor('--world-route-trunk');
  const routeBranch = readTokenColor('--world-route-branch');
  const routeFrontier = readTokenColor('--world-route-frontier');
  const routeShadow = readTokenColor('--world-rock-deep');
  const routeWhiteCasing = readTokenColor('--bg-sheet');
  const compareColors = [0, 1, 2, 3].map((i) => readTokenColor(`--route-compare-${i}`));

  if (!map.hasImage('atlas-soft-cloud')) {
    map.addImage('atlas-soft-cloud', createSoftCloudImageData(), { pixelRatio: 2 });
  }

  map.addSource('bible-routes', {
    type: 'geojson',
    data: buildRoutesGeoJson(initialEra, selectedRouteIds, hoveredRouteId),
    // 路线名用 line-center，每块瓦片各放一个；高缩放下一条线被切进好几块瓦片，同一屏会重复写名（约 21 湖面写了两遍）。
    // 只切到 9 级（每块约 78 公里），近景放大沿用 9 级瓦片，一屏只剩一个路线名（D-402）
    maxzoom: 9,
  });
  map.addSource('bible-routes-endpoints', {
    type: 'geojson',
    data: buildRouteEndpointsGeoJson(selectedRouteIds),
  });
  registerRouteCompareSprites(map);

  // 本章路线（rel=1）照常粗而清楚；其余全书路线（rel=0）只是 1–1.6px 细淡底纹，不挡地名地形（D-399）
  const isBgCond: maplibregl.ExpressionSpecification = ['==', ['get', 'rel'], 0];
  const routeCoreWidthExpr: maplibregl.ExpressionSpecification = [
    'interpolate',
    ['linear'],
    ['zoom'],
    3,
    ['case', ['==', ['get', 'isSelected'], 1], 4.6, ['==', ['get', 'isHovered'], 1], 4.0, isBgCond, 1.0, ['==', ['get', 'isPrimary'], 1], 3.2, 2.3],
    7,
    ['case', ['==', ['get', 'isSelected'], 1], 6.2, ['==', ['get', 'isHovered'], 1], 5.4, isBgCond, 1.3, ['==', ['get', 'isPrimary'], 1], 4.5, 3.2],
    10,
    ['case', ['==', ['get', 'isSelected'], 1], 7.0, ['==', ['get', 'isHovered'], 1], 6.0, isBgCond, 1.6, ['==', ['get', 'isPrimary'], 1], 5.0, 3.6],
    13.5,
    ['case', ['==', ['get', 'isSelected'], 1], 6.0, ['==', ['get', 'isHovered'], 1], 5.2, isBgCond, 1.4, ['==', ['get', 'isPrimary'], 1], 4.2, 3.0],
  ];

  const eraRouteColorExpr: maplibregl.ExpressionSpecification = [
    'match',
    ['get', 'eraId'],
    'genesis',
    routeTrunk,
    'kingdom_exile',
    routeTrunk,
    'gospels',
    routeBranch,
    'acts_paul',
    routeBranch,
    routeFrontier,
  ];

  const isSelectedCond: maplibregl.ExpressionSpecification = ['==', ['get', 'isSelected'], 1];
  // 多路线对比：被选中的 1–4 条按槽位着对比色，其余仍按时代色
  const compareSlotColorExpr: maplibregl.ExpressionSpecification = [
    'match', ['get', 'selectedSlot'],
    0, compareColors[0], 1, compareColors[1], 2, compareColors[2], 3, compareColors[3],
    compareColors[0],
  ];
  const routeColorExpr: maplibregl.ExpressionSpecification = ['case', isSelectedCond, compareSlotColorExpr, eraRouteColorExpr];
  // 同屏多条对比路线并排错开几像素，重叠路段也能分清
  const parallelOffsetExpr: maplibregl.ExpressionSpecification = ['get', 'parallelOffset'];
  const isHoveredCond: maplibregl.ExpressionSpecification = ['==', ['get', 'isHovered'], 1];
  const hasSelectionCond: maplibregl.ExpressionSpecification = ['==', ['get', 'hasSelection'], 1];

  const routeOpacityExpr = zoomFadeWithOverrides(
    [
      [isSelectedCond, 0.98],
      [isHoveredCond, 0.96],
      [hasSelectionCond, 0.07],
      [isBgCond, [0.42, 0.36, 0.26, 0.1]],
    ],
    [
      [3, 0.94],
      [7, 0.92],
      [11.2, 0.86],
      [13.5, 0.25],
    ],
  );
  // 绘制先后：选中 > 悬停 > 本章路线 > 底纹
  const routeSortKeyExpr: maplibregl.ExpressionSpecification = ['case', isSelectedCond, 3, isHoveredCond, 2, isBgCond, 0, 1];

  const isFrontierFilter: maplibregl.FilterSpecification = [
    'any',
    ['==', ['get', 'isMaritime'], 1],
    ['==', ['get', 'eraId'], 'exodus_conquest'],
  ];
  const isStandardFilter: maplibregl.FilterSpecification = ['!', isFrontierFilter];

  map.addLayer({
    id: 'bible-routes-shadow',
    type: 'line',
    source: 'bible-routes',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-offset': parallelOffsetExpr,
      'line-color': routeShadow,
      'line-width': [
        'interpolate',
        ['linear'],
        ['zoom'],
        3,
        ['case', ['==', ['get', 'isPrimary'], 1], 8.2, 6.2],
        7,
        ['case', ['==', ['get', 'isPrimary'], 1], 11.2, 8.4],
        10,
        ['case', ['==', ['get', 'isPrimary'], 1], 12.6, 9.4],
        13.5,
        ['case', ['==', ['get', 'isPrimary'], 1], 10.4, 7.8],
      ],
      'line-opacity': zoomFadeWithOverrides(
        [
          [isSelectedCond, 0.38],
          [hasSelectionCond, 0],
          [isBgCond, 0],
        ],
        [
          [2.5, 0.24],
          [7, 0.3],
          [11.5, 0.18],
          [13.5, 0.05],
        ],
      ),
      'line-blur': 2.6,
    },
  });

  map.addLayer({
    id: 'bible-routes-casing',
    type: 'line',
    source: 'bible-routes',
    layout: { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': routeSortKeyExpr },
    paint: {
      'line-offset': parallelOffsetExpr,
      'line-color': routeWhiteCasing,
      'line-width': [
        'interpolate',
        ['linear'],
        ['zoom'],
        3,
        ['case', ['==', ['get', 'isSelected'], 1], 7.6, ['==', ['get', 'isHovered'], 1], 6.8, ['==', ['get', 'isPrimary'], 1], 5.8, 4.5],
        7,
        ['case', ['==', ['get', 'isSelected'], 1], 9.8, ['==', ['get', 'isHovered'], 1], 8.8, ['==', ['get', 'isPrimary'], 1], 7.6, 5.8],
        10,
        ['case', ['==', ['get', 'isSelected'], 1], 11.0, ['==', ['get', 'isHovered'], 1], 9.8, ['==', ['get', 'isPrimary'], 1], 8.4, 6.4],
        13.5,
        ['case', ['==', ['get', 'isSelected'], 1], 9.4, ['==', ['get', 'isHovered'], 1], 8.4, ['==', ['get', 'isPrimary'], 1], 7.2, 5.4],
      ],
      'line-opacity': zoomFadeWithOverrides(
        [
          [isSelectedCond, 0.98],
          [isHoveredCond, 0.95],
          [hasSelectionCond, 0.06],
          [isBgCond, 0],
        ],
        [
          [2.5, 0.88],
          [7, 0.94],
          [11.5, 0.78],
          [13.5, 0.2],
        ],
      ),
      'line-blur': 0.15,
    },
  });

  map.addLayer({
    id: 'bible-routes-core',
    type: 'line',
    source: 'bible-routes',
    filter: isStandardFilter,
    layout: { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': routeSortKeyExpr },
    paint: {
      'line-offset': parallelOffsetExpr,
      'line-color': routeColorExpr,
      'line-width': routeCoreWidthExpr,
      'line-opacity': routeOpacityExpr,
    },
  });

  map.addLayer({
    id: 'bible-routes-maritime',
    type: 'line',
    source: 'bible-routes',
    filter: isFrontierFilter,
    layout: { 'line-cap': 'butt', 'line-join': 'round', 'line-sort-key': routeSortKeyExpr },
    paint: {
      'line-offset': parallelOffsetExpr,
      'line-color': ['case', isSelectedCond, compareSlotColorExpr, routeFrontier],
      'line-width': routeCoreWidthExpr,
      'line-dasharray': ['literal', [2.2, 1.7]],
      'line-opacity': routeOpacityExpr,
    },
  });

  // 看不见的宽触控层：路线很细，手指点不中，点这条宽 22px 的隐形线即可选中路线
  addRouteCompareOverlayLayers(map, routeWhiteCasing, compareSlotColorExpr);

  map.addLayer({
    id: 'bible-routes-hit',
    type: 'line',
    source: 'bible-routes',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-width': 22, 'line-opacity': 0.01, 'line-color': routeFrontier },
  });

  // Apple Maps 路线名：7 级起融入线路，全实色无半透明，重点路线用 Medium 字重
  map.addLayer({
    id: 'bible-routes-labels',
    type: 'symbol',
    source: 'bible-routes',
    minzoom: 7.0,
    layout: {
      'symbol-placement': 'line-center',
      'symbol-spacing': 420,
      'text-field': ['get', 'labelText'],
      'text-font': [
        'case',
        ['==', ['get', 'rel'], 1],
        ['literal', ['Noto Sans Medium']],
        ['literal', ['Noto Sans Regular']],
      ],
      'text-size': routeTextSize(LABEL_SCALES[loadLabelScaleIndex()]),
      'text-rotation-alignment': 'viewport',
      'text-max-angle': 30,
      'text-padding': 8,
      'text-allow-overlap': false,
      'symbol-sort-key': ['case', isSelectedCond, 30, isHoveredCond, 35, ['==', ['get', 'rel'], 1], 40, 50],
    },
    paint: {
      'text-color': ['case', ['==', ['get', 'rel'], 1], palette.route, palette.routeSub],
      'text-halo-color': palette.haloSoft,
      'text-halo-width': palette.routeHaloWidth,
      'text-halo-blur': palette.routeHaloBlur,
      // 选中某条路线时只留它的名字（JOSHUA 2026-12-08 主次分明）；平时只留本章路线名，底纹路线名由 cityNearLabels 过滤（D-399）
      'text-opacity': ['case', isSelectedCond, 1, hasSelectionCond, 0, 1],
    },
  });
  // 城市近景只留本章路线名，拉远恢复（D-386）
  bindCityNearRouteLabels(map);

  map.addSource('bible-focus-routes', {
    type: 'geojson',
    data: buildJacobEsauFocusGeoJson(),
  });

  map.addLayer({
    id: 'bible-focus-routes-glow',
    type: 'line',
    source: 'bible-focus-routes',
    layout: {
      visibility: 'none', 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': routeWhiteCasing,
      'line-width': ['interpolate', ['linear'], ['zoom'], 4, 7.2, 10, 9.6, 14, 10.2],
      'line-opacity': 0.94,
      'line-blur': 0.15,
    },
  });

  map.addLayer({
    id: 'bible-focus-routes-core',
    type: 'line',
    source: 'bible-focus-routes',
    filter: ['!=', ['get', 'role'], 'esau'],
    layout: {
      visibility: 'none', 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': routeTrunk,
      'line-width': ['interpolate', ['linear'], ['zoom'], 4, 3.8, 10, 5.2, 14, 5.6],
      'line-opacity': 0.96,
    },
  });

  map.addLayer({
    id: 'bible-focus-routes-esau',
    type: 'line',
    source: 'bible-focus-routes',
    filter: ['==', ['get', 'role'], 'esau'],
    layout: {
      visibility: 'none', 'line-cap': 'butt', 'line-join': 'round' },
    paint: {
      'line-color': routeFrontier,
      'line-width': ['interpolate', ['linear'], ['zoom'], 4, 3.8, 10, 5.2, 14, 5.6],
      'line-dasharray': ['literal', [2.2, 1.7]],
      'line-opacity': 0.96,
    },
  });

  map.addSource('atlas-clouds', {
    type: 'geojson',
    data: buildCloudsGeoJson(0),
  });
  map.addLayer({
    id: 'atlas-clouds-layer',
    type: 'symbol',
    source: 'atlas-clouds',
    minzoom: 4.2,
    maxzoom: 11.5,
    layout: {
      'icon-image': 'atlas-soft-cloud',
      'icon-size': ['get', 'scale'],
      'icon-rotate': ['get', 'rot'],
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
    },
    paint: {
      'icon-opacity': [
        'interpolate',
        ['linear'],
        ['zoom'],
        4.2,
        0,
        5.6,
        0.34,
        9.5,
        0.26,
        11.4,
        0,
      ],
    },
  });

  map.addSource('bible-landmarks', {
    type: 'geojson',
    data: buildLandmarksGeoJson(initialEra),
  });

  map.addLayer({
    id: 'bible-landmarks-dots',
    type: 'circle',
    source: 'bible-landmarks',
    paint: {
      'circle-radius': [
        'interpolate',
        ['linear'],
        ['zoom'],
        3,
        ['match', ['get', 'labelTier'], 1, 3.2, 2, 2.4, 1.8],
        8,
        ['match', ['get', 'labelTier'], 1, 4.2, 2, 3.0, 2.3],
        13,
        ['match', ['get', 'labelTier'], 1, 5.0, 2, 3.6, 2.8],
      ],
      'circle-color': ['match', ['get', 'labelTier'], 1, palette.dotFocus, 2, palette.dotMajor, palette.dotMinor],
      'circle-stroke-color': palette.dotRing,
      'circle-stroke-width': ['match', ['get', 'labelTier'], 1, 1.6, 2, 1.25, 1.0],
      'circle-opacity': [
        'interpolate',
        ['linear'],
        ['zoom'],
        5.8,
        ['case', ['<=', ['get', 'labelTier'], 2], 1, 0],
        6.2,
        1,
      ],
      'circle-stroke-opacity': [
        'interpolate',
        ['linear'],
        ['zoom'],
        5.8,
        ['case', ['<=', ['get', 'labelTier'], 2], 1, 0],
        6.2,
        1,
      ],
    },
  });

  // Apple Maps 1:1 矢量地名：三档字重 + 8 向智能避让 + 极细贴边光晕 + 零透明发虚
  map.addLayer({
    id: 'bible-landmarks-label-icons',
    type: 'symbol',
    source: 'bible-landmarks',
    layout: {
      'text-field': ['get', 'labelText'],
      'text-font': [
        'case',
        ['==', ['get', 'labelTier'], 1],
        ['literal', ['Noto Sans SemiBold']],
        ['==', ['get', 'labelTier'], 2],
        ['literal', ['Noto Sans Medium']],
        ['literal', ['Noto Sans Regular']],
      ],
      'text-size': landmarkTextSize(LABEL_SCALES[loadLabelScaleIndex()]),
      // 图片出现后文字先往下放，不压在图片上（D-518）
      'text-variable-anchor': [
        'step',
        ['zoom'],
        ['literal', ['bottom', 'top', 'right', 'left', 'bottom-right', 'bottom-left', 'top-right', 'top-left']],
        9,
        ['literal', ['top', 'top-right', 'top-left', 'right', 'left', 'bottom']],
      ],
      // 躺平图以地名点为中心铺在地上，文字要退到图的前沿下面：偏移（字高的倍数）随缩放跟着图一起放大（D-560）
      'text-radial-offset': [
        'interpolate',
        ['linear'],
        ['zoom'],
        9,
        ['match', ['get', 'labelTier'], 1, 0.62, 2, 0.52, 0.45],
        11,
        ['case', ['has', 'flat'], 1.6, ['match', ['get', 'labelTier'], 1, 0.62, 2, 0.52, 0.45]],
        13,
        ['case', ['has', 'flat'], 4.6, ['match', ['get', 'labelTier'], 1, 0.62, 2, 0.52, 0.45]],
        14,
        ['case', ['has', 'flat'], 8, ['match', ['get', 'labelTier'], 1, 0.62, 2, 0.52, 0.45]],
        15.5,
        ['case', ['has', 'flat'], 11, ['match', ['get', 'labelTier'], 1, 0.62, 2, 0.52, 0.45]],
      ],
      'text-justify': 'auto',
      'text-padding': 4,
      'text-allow-overlap': false,
      'symbol-sort-key': ['get', 'sortKey'],
    },
    paint: {
      'text-color': ['match', ['get', 'labelTier'], 1, palette.focus, 2, palette.major, palette.minor],
      'text-halo-color': ['match', ['get', 'labelTier'], 3, palette.haloSoft, palette.halo],
      'text-halo-width': [
        'match',
        ['get', 'labelTier'],
        1,
        palette.focusHaloWidth,
        2,
        palette.majorHaloWidth,
        palette.minorHaloWidth,
      ],
      'text-halo-blur': palette.haloBlur,
      'text-opacity': 1,
    },
  });
  addLandmarkPictureLayer(map, 'bible-landmarks-label-icons');
}

export function addBookChapterRouteLayers(map: maplibregl.Map): void {
  const casingColor = readTokenColor('--chapter-route-casing');
  const solidColor = readTokenColor('--chapter-route-line');
  const dashedColor = readTokenColor('--chapter-route-line-approx');

  map.addSource('book-chapter-route-lines', {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] },
  });
  map.addSource('book-chapter-nodes', {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] },
  });

  map.addLayer({
    id: 'book-chapter-route-casing',
    type: 'line',
    source: 'book-chapter-route-lines',
    layout: { visibility: 'none', 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': casingColor,
      // 章连线只是读的先后顺序，不是行走路线：去掉粗描边（JOSHUA 2026-12-05「连虚线」）
      'line-width': 0,
      'line-opacity': 0,
    },
  });

  map.addLayer({
    id: 'book-chapter-route-solid',
    type: 'line',
    source: 'book-chapter-route-lines',
    filter: ['==', ['get', 'dashed'], 0],
    layout: { visibility: 'none', 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': solidColor,
      'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.8, 8, 1.2, 12, 1.5],
      'line-dasharray': [3, 3],
      'line-opacity': 0,
      'line-opacity-transition': { duration: 380, delay: 0 },
    },
  });

  map.addLayer({
    id: 'book-chapter-route-dashed',
    type: 'line',
    source: 'book-chapter-route-lines',
    filter: ['==', ['get', 'dashed'], 1],
    layout: { visibility: 'none', 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': dashedColor,
      'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.8, 8, 1.2, 12, 1.5],
      'line-dasharray': [3, 3],
      'line-opacity': 0,
      'line-opacity-transition': { duration: 380, delay: 0 },
    },
  });

  map.addLayer({
    id: 'book-chapter-nodes-others',
    type: 'symbol',
    source: 'book-chapter-nodes',
    filter: ['!=', ['get', 'isActive'], 1],
    layout: {
      visibility: 'none',
      'icon-image': ['get', 'iconId'],
      'icon-size': ['interpolate', ['linear'], ['zoom'], 3, 0.82, 6, 0.94],
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'symbol-sort-key': ['get', 'sortKey'],
    },
    paint: {
      'icon-opacity': 0,
      'icon-opacity-transition': { duration: 380, delay: 0 },
    },
  });

  map.addLayer({
    id: 'book-chapter-nodes-badges',
    type: 'symbol',
    source: 'book-chapter-nodes',
    filter: ['==', ['get', 'isActive'], 1],
    layout: {
      visibility: 'visible',
      'icon-image': ['get', 'iconId'],
      'icon-size': ['interpolate', ['linear'], ['zoom'], 3, 0.82, 6, 0.92],
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'symbol-sort-key': ['get', 'sortKey'],
    },
    paint: {
      'icon-opacity': 0.68,
      'icon-opacity-transition': { duration: 420, delay: 0 },
    },
  });
}

export interface RouteLandmarkInteractionCallbacks {
  getSelectedRouteIds: () => readonly string[];
  getHoveredRouteId: () => string | null;
  setHoveredRouteId: (id: string | null) => void;
  setSelectedRoute: (id: string | null) => void;
  refreshRoutesSource: () => void;
  flyToLandmark: (spec: BibleLandmarkSpec, isAnchor: boolean) => void;
  onSelectLandmark?: (spec: BibleLandmarkSpec) => void;
  onSelectRoute?: (spec: BibleRouteSpec | null) => void;
}

export function bindRoutesAndLandmarksInteractions(
  map: maplibregl.Map,
  cb: RouteLandmarkInteractionCallbacks,
): void {
  const handleLandmarkClick = (
    e: maplibregl.MapMouseEvent & { features?: maplibregl.MapGeoJSONFeature[] },
  ) => {
    const civHits = map.getLayer('macro-civ-dots')
      ? map.queryRenderedFeatures(e.point, { layers: ['macro-civ-dots', 'macro-civ-labels'] })
      : [];
    if (civHits.length > 0) return;
    const id = e.features?.[0]?.properties?.id as string | undefined;
    if (!id) return;
    const spec = ALL_BIBLE_LANDMARKS.find((item) => item.id === id);
    if (!spec) return;
    // 有博物馆展馆的城（D-389）：就地弹展馆详情，镜头不动，关掉后还在原位置
    if (!museumHallForLandmark(id)) cb.flyToLandmark(spec, ANCHOR_LANDMARK_IDS.has(id));
    cb.onSelectLandmark?.(spec);
  };

  for (const lyr of ['bible-landmarks-dots', 'bible-landmarks-label-icons', LANDMARK_PICTURE_LAYER_ID] as const) {
    map.on('click', lyr, handleLandmarkClick);
    map.on('mouseenter', lyr, () => {
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', lyr, () => {
      map.getCanvas().style.cursor = '';
    });
  }

  const routeInteractiveLayers = ['bible-routes-hit', 'bible-routes-labels'];
  const handleRouteClick = (
    e: maplibregl.MapMouseEvent & { features?: maplibregl.MapGeoJSONFeature[] },
  ) => {
    const id = e.features?.[0]?.properties?.id as string | undefined;
    if (!id) return;
    // 地名 / 城标压在路线名上时地名优先（D-389：点「耶路撒冷」原先弹的是路过的路线卡）
    const placeLayers = ['bible-landmarks-dots', 'bible-landmarks-label-icons', LANDMARK_PICTURE_LAYER_ID].filter((l) => Boolean(map.getLayer(l)));
    if (placeLayers.length && map.queryRenderedFeatures(e.point, { layers: placeLayers }).length > 0) return;
    const cur = cb.getSelectedRouteIds();
    const nextId = cur.length === 1 && cur[0] === id ? null : id;
    cb.setSelectedRoute(nextId);
    const spec = nextId ? ALL_BIBLE_ROUTES.find((r) => r.id === nextId) ?? null : null;
    cb.onSelectRoute?.(spec);
  };
  const handleRouteEnter = (
    e: maplibregl.MapMouseEvent & { features?: maplibregl.MapGeoJSONFeature[] },
  ) => {
    map.getCanvas().style.cursor = 'pointer';
    const id = e.features?.[0]?.properties?.id as string | undefined;
    if (id && id !== cb.getHoveredRouteId()) {
      cb.setHoveredRouteId(id);
      cb.refreshRoutesSource();
    }
  };
  const handleRouteLeave = () => {
    map.getCanvas().style.cursor = '';
    if (cb.getHoveredRouteId() !== null) {
      cb.setHoveredRouteId(null);
      cb.refreshRoutesSource();
    }
  };

  for (const layerId of routeInteractiveLayers) {
    map.on('click', layerId, handleRouteClick);
    map.on('mouseenter', layerId, handleRouteEnter);
    map.on('mouseleave', layerId, handleRouteLeave);
  }

  map.on('click', (e) => {
    if (cb.getSelectedRouteIds().length === 0) return;
    const candidateLayers = [
      ...routeInteractiveLayers,
      'bible-landmarks-dots',
      'bible-landmarks-label-icons',
      LANDMARK_PICTURE_LAYER_ID,
      'book-chapter-nodes-badges',
      'book-chapter-nodes-others',
    ].filter((id) => Boolean(map.getLayer(id)));
    const hit = map.queryRenderedFeatures(e.point, { layers: candidateLayers });
    if (hit.length === 0) {
      cb.setSelectedRoute(null);
      cb.onSelectRoute?.(null);
    }
  });
}

export function syncBookChapterRouteData(
  map: maplibregl.Map,
  route: BookChapterRoute | null,
  activeChapter: number,
  completedBookChapters: ReadonlySet<number>,
): void {
  const linesSrc = map.getSource('book-chapter-route-lines') as
    | maplibregl.GeoJSONSource
    | undefined;
  const nodesSrc = map.getSource('book-chapter-nodes') as
    | maplibregl.GeoJSONSource
    | undefined;
  if (!linesSrc || !nodesSrc) return;

  if (!route) {
    linesSrc.setData({ type: 'FeatureCollection', features: [] });
    nodesSrc.setData({ type: 'FeatureCollection', features: [] });
    return;
  }

  // 连续几章在同一地点：合成一个章号（如「3–7」），不逐章排开（JOSHUA 2026-12-05）
  const runs: { node: BookChapterNode; end: number }[] = [];
  for (const node of route.nodes) {
    const last = runs[runs.length - 1];
    if (last && node.placeId && last.node.placeId === node.placeId && last.end === node.chapter - 1) {
      last.end = node.chapter;
    } else {
      runs.push({ node, end: node.chapter });
    }
  }
  const curvedSegs = buildCurvedBookRouteSegments(
    runs.map((r) => r.node),
    12,
  );
  const lineFeatures: GeoJSON.Feature[] = curvedSegs
    .filter((seg) => seg.coords.length >= 2)
    .map((seg) => ({
      type: 'Feature',
      properties: { dashed: seg.dashed ? 1 : 0 },
      geometry: { type: 'LineString', coordinates: seg.coords },
    }));
  linesSrc.setData({ type: 'FeatureCollection', features: lineFeatures });

  const nodeFeatures: GeoJSON.Feature[] = runs.map(({ node, end }) => {
    const inRun = activeChapter >= node.chapter && activeChapter <= end;
    const label = end > node.chapter ? `${node.chapter}–${end}` : `${node.chapter}`;
    const state: ChapterBadgeState = inRun
      ? 'active'
      : completedBookChapters.has(end) || end < activeChapter
        ? 'read'
        : 'unread';
    const iconId = `ch-v4-${route.bookShortName}-${label}-${state}-${node.isApprox ? 'a' : 's'}`;
    if (!map.hasImage(iconId)) {
      map.addImage(
        iconId,
        createChapterBadgeImageData(route.bookShortName, label, state, node.isApprox),
        { pixelRatio: 2 },
      );
    }
    return {
      type: 'Feature',
      properties: {
        chapter: inRun ? activeChapter : node.chapter,
        title: node.title,
        placeLabel: node.placeLabel,
        isApprox: node.isApprox ? 1 : 0,
        isActive: state === 'active' ? 1 : 0,
        iconId,
        sortKey: state === 'active' ? 1000 : node.chapter,
      },
      geometry: { type: 'Point', coordinates: [node.lon, node.lat] },
    };
  });
  if (route.note) {
    const noteIconId = `ch-note-${route.note.text}`;
    if (!map.hasImage(noteIconId)) {
      map.addImage(noteIconId, createRouteNoteImageData(route.note.text), { pixelRatio: 2 });
    }
    nodeFeatures.push({
      type: 'Feature',
      properties: { isActive: 0, iconId: noteIconId, sortKey: 0 },
      geometry: { type: 'Point', coordinates: [route.note.lon, route.note.lat] },
    });
  }
  nodesSrc.setData({ type: 'FeatureCollection', features: nodeFeatures });
}
