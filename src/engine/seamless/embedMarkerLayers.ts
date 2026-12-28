/**
 * 嵌入标点图层：宿主经网址 / postMessage 交来的标点画在无缝地图上（MapLibre GeoJSON 源，
 * 与地名点同一套投影）。圆点 + 标题标签，按 level 着色（bible 绿 / tradition 琥珀 / legend 灰，
 * 无 level 用路线蓝）；kind:'paul' 是紫色菱形。选中放大并加一圈描边环。点标点经回调回报宿主。
 * 颜色全部取 tokens.css 令牌（readTokenColor），业务代码不写死色值。
 */

import type * as maplibregl from 'maplibre-gl';
import { readTokenColor } from './typesAndTargets';

/** 与 features/seamless/embedMarkers.ts 的 EmbedMarker 同形（引擎不依赖界面层，结构兼容即可） */
export interface EmbedMarkerLike {
  id: string;
  lat: number;
  lng: number;
  title: string;
  level?: string;
  kind?: string;
}
type EmbedMarker = EmbedMarkerLike;

const SOURCE = 'embed-markers';
const PAUL_ICON = 'embed-marker-paul-diamond';
const LAYERS = ['embed-markers-ring', 'embed-markers-dots', 'embed-markers-paul', 'embed-markers-labels'] as const;

interface MarkerLayerState {
  markers: EmbedMarker[];
  selectedId: string | null;
  onClick: (id: string) => void;
  cleanup: () => void;
}

const states = new WeakMap<maplibregl.Map, MarkerLayerState>();

function toGeoJson(markers: readonly EmbedMarker[], selectedId: string | null): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: markers.map((m): GeoJSON.Feature => ({
      type: 'Feature',
      properties: {
        id: m.id,
        title: m.title,
        level: m.level ?? '',
        kind: m.kind ?? '',
        selected: m.id === selectedId ? 1 : 0,
      },
      geometry: { type: 'Point', coordinates: [m.lng, m.lat] },
    })),
  };
}

/** 保罗菱形：画布生成的紫菱形白边图（同 routeCompareSprites 的 addImage 做法），选中时靠 icon-size 放大 */
function ensurePaulIcon(map: maplibregl.Map): void {
  if (map.hasImage(PAUL_ICON)) return;
  const size = 56;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const c = size / 2;
  const r = size / 2 - 5;
  ctx.beginPath();
  ctx.moveTo(c, c - r);
  ctx.lineTo(c + r, c);
  ctx.lineTo(c, c + r);
  ctx.lineTo(c - r, c);
  ctx.closePath();
  ctx.fillStyle = readTokenColor('--arch-purple', '--cert-debated-fg');
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = readTokenColor('--chapter-route-casing', '--bg-sheet');
  ctx.stroke();
  const img = ctx.getImageData(0, 0, size, size);
  map.addImage(PAUL_ICON, { width: size, height: size, data: new Uint8Array(img.data) }, { pixelRatio: 2 });
}

/** 画 / 更新嵌入标点；重复调用只换数据与选中态，图层与点击只绑一次 */
export function showEmbedMarkers(
  map: maplibregl.Map,
  markers: readonly EmbedMarker[],
  selectedId: string | null,
  onClick: (id: string) => void,
): void {
  const existing = states.get(map);
  if (existing) {
    existing.markers = [...markers];
    existing.selectedId = selectedId;
    existing.onClick = onClick;
    (map.getSource(SOURCE) as maplibregl.GeoJSONSource | undefined)?.setData(toGeoJson(markers, selectedId));
    return;
  }
  ensurePaulIcon(map);
  map.addSource(SOURCE, { type: 'geojson', data: toGeoJson(markers, selectedId) });
  const casing = readTokenColor('--chapter-route-casing', '--bg-sheet');
  const ink = readTokenColor('--text-on-world', '--text-primary');
  const levelColor: maplibregl.ExpressionSpecification = [
    'match', ['get', 'level'],
    'bible', readTokenColor('--cert-certain-fg', '--accent-olive'),
    'tradition', readTokenColor('--accent-ochre', '--cert-mainstream-fg'),
    'legend', readTokenColor('--text-muted'),
    readTokenColor('--chapter-route-line', '--accent-river'),
  ];
  const selected = ['==', ['get', 'selected'], 1] as maplibregl.ExpressionSpecification;
  // 选中环：选中标点外一圈空心环，圆点与菱形共用
  map.addLayer({
    id: LAYERS[0], type: 'circle', source: SOURCE, filter: selected,
    paint: {
      'circle-radius': 15, 'circle-color': 'transparent',
      'circle-stroke-color': levelColor, 'circle-stroke-width': 2.5, 'circle-stroke-opacity': 0.9,
    },
  });
  map.addLayer({
    id: LAYERS[1], type: 'circle', source: SOURCE, filter: ['!=', ['get', 'kind'], 'paul'],
    paint: {
      'circle-radius': ['case', selected, 9, 6.5],
      'circle-color': levelColor,
      'circle-stroke-color': casing,
      'circle-stroke-width': ['case', selected, 3, 2],
    },
  });
  map.addLayer({
    id: LAYERS[2], type: 'symbol', source: SOURCE, filter: ['==', ['get', 'kind'], 'paul'],
    layout: {
      'icon-image': PAUL_ICON,
      'icon-size': ['case', selected, 1.15, 0.85],
      'icon-allow-overlap': true, 'icon-ignore-placement': true,
    },
  });
  map.addLayer({
    id: LAYERS[3], type: 'symbol', source: SOURCE,
    layout: {
      'text-field': ['get', 'title'],
      'text-font': ['literal', ['Noto Sans SemiBold']],
      'text-size': ['case', selected, 15, 13],
      'text-variable-anchor': ['literal', ['top', 'bottom', 'right', 'left', 'top-right', 'top-left', 'bottom-right', 'bottom-left']],
      'text-radial-offset': 0.9,
      'text-allow-overlap': true, 'text-ignore-placement': true,
      'symbol-sort-key': ['case', selected, 0, 1],
    },
    paint: {
      'text-color': ink,
      'text-halo-color': casing,
      'text-halo-width': 1.6,
      'text-halo-blur': 0.4,
    },
  });

  const state: MarkerLayerState = { markers: [...markers], selectedId, onClick, cleanup: () => {} };
  states.set(map, state);
  const clickLayers = [LAYERS[1], LAYERS[2], LAYERS[3]] as const;
  const onLayerClick = (e: maplibregl.MapLayerMouseEvent): void => {
    const id = e.features?.[0]?.properties?.id;
    if (typeof id === 'string' && id) states.get(map)?.onClick(id);
  };
  const onEnter = (): void => { map.getCanvas().style.cursor = 'pointer'; };
  const onLeave = (): void => { map.getCanvas().style.cursor = ''; };
  for (const id of clickLayers) {
    map.on('click', id, onLayerClick);
    map.on('mouseenter', id, onEnter);
    map.on('mouseleave', id, onLeave);
  }
  // 地名 / 路线图层是首帧后才补上的：每次地图静下来把标点挪回最上层，专题主图不能被地名盖住
  const keepOnTop = (): void => {
    const order = map.getStyle().layers?.map((l) => l.id) ?? [];
    if (order[order.length - 1] === LAYERS[3]) return;
    for (const id of LAYERS) if (map.getLayer(id)) map.moveLayer(id);
  };
  map.on('idle', keepOnTop);
  keepOnTop();
  state.cleanup = () => {
    for (const id of clickLayers) {
      map.off('click', id, onLayerClick);
      map.off('mouseenter', id, onEnter);
      map.off('mouseleave', id, onLeave);
    }
    map.off('idle', keepOnTop);
  };
}

/** 收起嵌入标点（宿主传空数组时）；图层、源与监听一起撤干净 */
export function clearEmbedMarkers(map: maplibregl.Map): void {
  const state = states.get(map);
  if (!state) return;
  state.cleanup();
  states.delete(map);
  for (const id of LAYERS) if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource(SOURCE)) map.removeSource(SOURCE);
}
