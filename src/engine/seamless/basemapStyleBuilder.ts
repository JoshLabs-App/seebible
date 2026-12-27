/**
 * MapLibre 古近东羊皮纸 / 地形 / 卫星底图样式 JSON 与古水系图层配置
 */

import type * as maplibregl from 'maplibre-gl';
import { readTokenColor } from './typesAndTargets';
import { resolveAssetUrl } from '../../utils/assetUrl';

function resolveLocalGlyphsUrl(): string {
  const path = '/fonts/{fontstack}/{range}.pbf';
  if (typeof window !== 'undefined' && /^https?:$/.test(window.location.protocol)) {
    return `${window.location.origin}${path}`;
  }
  return resolveAssetUrl(path);
}

const SEA_SEE_THROUGH = 'transparent';

export function buildSeamlessBasemapStyle(
  _imageryUrl?: string,
  demUrl = 'dempack://{z}/{x}/{y}',
  /** 地形最高级别：电脑 14；手机 12（屏小看不出差别，首屏地形下载约降到 1/16，D-359 上线门禁） */
  demMaxZoom = 14,
): maplibregl.StyleSpecification {
  const waterDeep = readTokenColor('--world-water-deep');
  const waterShallow = readTokenColor('--world-water-shallow');
  const waterCoast = readTokenColor('--world-water-coast');
  const skyColor = readTokenColor('--world-sky-top');
  const horizonColor = readTokenColor('--world-sky-horizon');
  const fogColor = readTokenColor('--world-fog');
  const cosmicVoid = readTokenColor('--cosmic-void');
  const cosmicAtmo = readTokenColor('--cosmic-atmo');
  const hillShadow = readTokenColor('--world-rock-deep');
  const hillHighlight = readTokenColor('--world-rock-crest');
  const lushGreen = readTokenColor('--world-riparian-lush');
  const reedGreen = readTokenColor('--world-riparian-reed');
  const rockSand = readTokenColor('--world-rock-sand');
  const rockOchre = readTokenColor('--world-rock-ochre');
  const rockBasalt = readTokenColor('--world-rock-basalt');
  const rockCrest = readTokenColor('--world-rock-crest');
  const snowPeak = readTokenColor('--cosmic-earth-snow');
  const reliefColorExpr: maplibregl.ExpressionSpecification = [
    'interpolate', ['linear'], ['elevation'],
    -500, SEA_SEE_THROUGH, -0.5, SEA_SEE_THROUGH, 0.5, rockSand, 18, rockSand, 75, reedGreen, 175, lushGreen,
    300, reedGreen, 480, rockSand, 780, rockOchre, 1150, rockBasalt, 1550, rockOchre, 2050, rockCrest, 2600, snowPeak,
  ];

  return {
    version: 8,
    glyphs: resolveLocalGlyphsUrl(),
    projection: { type: 'globe' },
    sky: {
      'sky-color': [
        'interpolate',
        ['linear'],
        ['zoom'],
        2.2,
        cosmicVoid,
        5.6,
        skyColor,
      ],
      'horizon-color': [
        'interpolate',
        ['linear'],
        ['zoom'],
        2.2,
        cosmicAtmo,
        5.6,
        horizonColor,
      ],
      'fog-color': fogColor,
      'sky-horizon-blend': 0.5,
      'horizon-fog-blend': 0.62,
      'fog-ground-blend': 0.58,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0.4, 1, 4.8, 0.82, 7.0, 0],
    },
    sources: {
      'bible-dem': {
        type: 'raster-dem',
        tiles: [demUrl],
        tileSize: 256,
        encoding: 'terrarium',
        maxzoom: demMaxZoom,
      },
    },
    terrain: {
      source: 'bible-dem',
      exaggeration: 1.85,
    },
    layers: [
      {
        id: 'ancient-sea-base',
        type: 'background',
        paint: {
          'background-color': waterDeep,
        },
      },
      {
        id: 'ancient-macro-sea-relief',
        type: 'color-relief',
        source: 'bible-dem',
        paint: {
          // 底层保留 DEM 深浅蓝海（>= +0.5m 透明，且约旦裂谷区由 jordan-rift-valley-land 在本层之上覆回干陆）
          'color-relief-opacity': 1,
          'color-relief-color': [
            'interpolate',
            ['linear'],
            ['elevation'],
            -3500,
            waterDeep,
            -1400,
            waterDeep,
            -420,
            waterShallow,
            -60,
            waterCoast,
            -0.5,
            waterCoast,
            0.5,
            SEA_SEE_THROUGH,
          ],
        },
      },
      {
        id: 'ancient-parchment-relief',
        type: 'color-relief',
        source: 'bible-dem',
        paint: { 'color-relief-opacity': 1, 'color-relief-color': reliefColorExpr },
      },
      {
        id: 'ancient-hillshade',
        type: 'hillshade',
        source: 'bible-dem',
        paint: {
          'hillshade-exaggeration': 0.62,
          'hillshade-shadow-color': hillShadow,
          'hillshade-highlight-color': hillHighlight,
          'hillshade-illumination-direction': 315,
        },
      },
    ],
  };
}

/** 切「卫星」模式时才按需注册 ArcGIS 影像源与去现代柔化遮罩图层，消除冷启阶段多余 Shader 编译 */
export function ensureSatelliteImageryLayer(map: maplibregl.Map, imageryUrl: string): void {
  const rockSand = readTokenColor('--world-rock-sand');
  if (!map.getSource('ancient-imagery')) {
    map.addSource('ancient-imagery', {
      type: 'raster',
      tiles: [imageryUrl],
      tileSize: 256,
      maxzoom: 17,
      attribution: '30m Terrarium DEM · Esri World Imagery',
    });
  }
  if (!map.getSource('satellite-veil-bounds')) {
    map.addSource('satellite-veil-bounds', {
      type: 'geojson',
      data: {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [10.0, 14.0],
              [56.0, 14.0],
              [56.0, 44.0],
              [10.0, 44.0],
              [10.0, 14.0],
            ],
          ],
        },
      },
    });
  }
  const beforeId = map.getLayer('ancient-parchment-relief') ? 'ancient-parchment-relief' : undefined;
  if (!map.getLayer('ancient-earth-raster')) {
    map.addLayer(
      {
        id: 'ancient-earth-raster',
        type: 'raster',
        source: 'ancient-imagery',
        layout: { visibility: 'none' },
        paint: {
          'raster-saturation': ['interpolate', ['linear'], ['zoom'], 6, -0.24, 11.2, -0.26, 14.5, -0.44],
          'raster-contrast': 0.08,
          'raster-brightness-min': 0.06,
          'raster-brightness-max': 0.96,
          'raster-fade-duration': 220,
        },
      },
      beforeId,
    );
  }
  if (!map.getLayer('ancient-satellite-veil')) {
    map.addLayer(
      {
        id: 'ancient-satellite-veil',
        type: 'fill',
        source: 'satellite-veil-bounds',
        layout: { visibility: 'none' },
        paint: {
          'fill-color': rockSand,
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11.0, 0, 12.6, 0.16, 15.0, 0.28],
        },
      },
      beforeId,
    );
  }
}
