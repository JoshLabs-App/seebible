/**
 * 路线对比模式方向箭头 Canvas 贴图注册器（零硬编码色值，读取 tokens.css）
 */

import type * as maplibregl from 'maplibre-gl';
import { readTokenColor } from './typesAndTargets';

const COMPARE_SLOT_VARS = [
  '--route-compare-0',
  '--route-compare-1',
  '--route-compare-2',
  '--route-compare-3',
] as const;

function createArrowImageData(
  fillColor: string,
  outlineColor: string,
): { width: number; height: number; data: Uint8Array } {
  const dpr = 2;
  const size = 14;
  const canvas = document.createElement('canvas');
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { width: 2, height: 2, data: new Uint8Array(16) };

  ctx.scale(dpr, dpr);
  // 朝正东 (0°) 的紧凑尖角箭头，沿线旋转后贴合行进方向
  ctx.beginPath();
  ctx.moveTo(3.2, 2.6);
  ctx.lineTo(11.4, 7);
  ctx.lineTo(3.2, 11.4);
  ctx.lineTo(5.5, 7);
  ctx.closePath();

  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.1;
  ctx.strokeStyle = outlineColor;
  ctx.stroke();

  ctx.fillStyle = fillColor;
  ctx.fill();

  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return {
    width: canvas.width,
    height: canvas.height,
    data: new Uint8Array(imgData.data.buffer),
  };
}

export function registerRouteCompareSprites(map: maplibregl.Map): void {
  const outlineColor = readTokenColor('--bg-sheet');
  COMPARE_SLOT_VARS.forEach((cssVar, slot) => {
    const imageId = `route-arrow-slot-${slot}`;
    if (map.hasImage(imageId)) return;
    const fillColor = readTokenColor(cssVar);
    map.addImage(imageId, createArrowImageData(fillColor, outlineColor), { pixelRatio: 2 });
  });
}

export function addRouteCompareOverlayLayers(
  map: maplibregl.Map,
  routeWhiteCasing: string,
  compareSlotColorExpr: maplibregl.ExpressionSpecification,
): void {
  map.addLayer({
    id: 'bible-routes-arrows',
    type: 'symbol',
    source: 'bible-routes',
    maxzoom: 12.2,
    filter: ['==', ['get', 'isSelected'], 1],
    layout: {
      'symbol-placement': 'line',
      'symbol-spacing': 95,
      'icon-image': [
        'match',
        ['get', 'selectedSlot'],
        0,
        'route-arrow-slot-0',
        1,
        'route-arrow-slot-1',
        2,
        'route-arrow-slot-2',
        3,
        'route-arrow-slot-3',
        'route-arrow-slot-0',
      ],
      'icon-size': ['interpolate', ['linear'], ['zoom'], 3, 0.72, 7, 0.92, 11, 1.0],
      'icon-offset': [
        'match',
        ['get', 'parallelOffset'],
        -9,
        ['literal', [0, -9]],
        -6,
        ['literal', [0, -6]],
        -4,
        ['literal', [0, -4]],
        -3,
        ['literal', [0, -3]],
        3,
        ['literal', [0, 3]],
        4,
        ['literal', [0, 4]],
        6,
        ['literal', [0, 6]],
        9,
        ['literal', [0, 9]],
        ['literal', [0, 0]],
      ],
      'icon-rotation-alignment': 'map',
      'icon-keep-upright': false,
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
    },
    paint: {
      'icon-opacity': ['interpolate', ['linear'], ['zoom'], 3, 0.92, 11.4, 0.86, 12.2, 0],
    },
  });

  map.addLayer({
    id: 'bible-routes-endpoints',
    type: 'circle',
    source: 'bible-routes-endpoints',
    maxzoom: 12.2,
    paint: {
      'circle-radius': ['case', ['==', ['get', 'kind'], 'start'], 4.8, 5.4],
      'circle-color': [
        'case',
        ['==', ['get', 'kind'], 'start'],
        routeWhiteCasing,
        compareSlotColorExpr,
      ],
      'circle-stroke-color': [
        'case',
        ['==', ['get', 'kind'], 'start'],
        compareSlotColorExpr,
        routeWhiteCasing,
      ],
      'circle-stroke-width': ['case', ['==', ['get', 'kind'], 'start'], 2.4, 2.0],
      'circle-opacity': ['interpolate', ['linear'], ['zoom'], 3, 0.96, 11.4, 0.88, 12.2, 0],
      'circle-stroke-opacity': ['interpolate', ['linear'], ['zoom'], 3, 0.96, 11.4, 0.88, 12.2, 0],
    },
  });
}
