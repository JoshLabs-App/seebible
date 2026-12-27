/**
 * 古圣地水系与约旦河裂谷图层（延迟至首帧空闲后随 postBootLayers 挂载，减少冷启 Shader 编译，D-344）
 */

import type * as maplibregl from 'maplibre-gl';
import {
  buildJordanRiftLandGeoJson,
  buildSmoothedLakesGeoJson,
  buildSmoothedRiversGeoJson,
} from './waterwaysGeoJson';
import { readTokenColor } from './typesAndTargets';

export function addAncientWaterwaysLayers(
  map: maplibregl.Map,
  visible = true,
): void {
  if (map.getSource('ancient-lakes')) return;
  const vis = visible ? 'visible' : 'none';
  const waterDeep = readTokenColor('--world-water-deep');
  const waterShallow = readTokenColor('--world-water-shallow');
  const valleySand = readTokenColor('--world-rock-sand');

  map.addSource('jordan-rift-valley', {
    type: 'geojson',
    data: buildJordanRiftLandGeoJson(),
  });
  const riftBeforeId = map.getLayer('ancient-parchment-relief')
    ? 'ancient-parchment-relief'
    : map.getLayer('ancient-hillshade')
      ? 'ancient-hillshade'
      : undefined;
  map.addLayer(
    {
      id: 'jordan-rift-valley-land',
      type: 'fill',
      source: 'jordan-rift-valley',
      layout: { visibility: vis },
      paint: {
        'fill-color': valleySand,
        'fill-opacity': 1,
      },
    },
    riftBeforeId,
  );

  map.addSource('ancient-lakes', {
    type: 'geojson',
    data: buildSmoothedLakesGeoJson(),
  });
  map.addSource('ancient-rivers', {
    type: 'geojson',
    data: buildSmoothedRiversGeoJson(),
  });

  map.addLayer({
    id: 'ancient-lakes-shore',
    type: 'line',
    source: 'ancient-lakes',
    filter: ['!=', ['get', 'id'], 'caspian_sea'],
    layout: { visibility: vis, 'line-join': 'round', 'line-cap': 'round' },
    paint: {
      'line-color': waterShallow,
      'line-width': ['interpolate', ['linear'], ['zoom'], 6, 3.5, 11, 7, 14, 9.5],
      'line-blur': 3.5,
      'line-opacity': 0.56,
    },
  });

  map.addLayer({
    id: 'ancient-lakes-fill',
    type: 'fill',
    source: 'ancient-lakes',
    layout: { visibility: vis },
    paint: {
      'fill-color': waterDeep,
      'fill-opacity': 1,
    },
  });

  map.addLayer({
    id: 'ancient-lakes-inner-rim',
    type: 'line',
    source: 'ancient-lakes',
    filter: ['==', ['get', 'id'], 'caspian_sea'],
    layout: { visibility: vis, 'line-join': 'round', 'line-cap': 'round' },
    paint: {
      'line-color': waterDeep,
      'line-width': ['interpolate', ['linear'], ['zoom'], 4, 5, 8, 14, 12, 26],
      'line-blur': ['interpolate', ['linear'], ['zoom'], 4, 4, 8, 10, 12, 18],
      'line-opacity': 0.92,
    },
  });

  map.addLayer({
    id: 'ancient-rivers-bank',
    type: 'line',
    source: 'ancient-rivers',
    layout: { visibility: vis, 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': waterShallow,
      'line-width': ['interpolate', ['linear'], ['zoom'], 4, 2.2, 8, 5.2, 13, 10.5],
      'line-opacity': 0.36,
      'line-blur': 2.6,
    },
  });

  map.addLayer({
    id: 'ancient-rivers-line',
    type: 'line',
    source: 'ancient-rivers',
    layout: { visibility: vis, 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': waterDeep,
      'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.0, 8, 2.5, 13, 5.2],
      'line-opacity': 0.84,
      'line-blur': 0.9,
    },
  });
}
