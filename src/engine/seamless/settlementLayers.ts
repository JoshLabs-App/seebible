/**
 * 远景人烟与文明微缩城邑徽标层（D-338 + AoE2 6 类等距微缩徽标 + 时代联动）：
 * - 城镇：消费 WORLD_ALL_SETTLEMENTS 唯一坐标真源，6.0–11.4 级渲染 6 类文明等距微缩标志（emblem-*），按 tier 分级缩放与避让；
 * - 村落：按 7 大历史生态文明带着色圆点，缩放进 3D 城邑区后平滑淡出接力；
 * - 切时代时自动更新城邑徽标（例如创世记列祖期迦南多呈黑帐棚，王国期呈切石垛口城门，新约期罗马与海港盛兴）。
 */
import type * as maplibregl from 'maplibre-gl';
import type { BibleEraId } from '../../data/bibleWorldTypes';
import type { IsraelBiomeId, IsraelSettlementSpec } from '../../data/israelSettlementCatalog';
import { pickEmblemId, registerSettlementEmblems, type SettlementEmblemId } from './settlementEmblems';
import { readTokenColor } from './typesAndTargets';

const SRC = 'settlement-dots';

function hash01(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

interface Pt {
  lon: number;
  lat: number;
  kind: 'town' | 'village' | 'hut' | 'vhut';
  biome: IsraelBiomeId;
  tier: number;
  emblem: SettlementEmblemId;
}

let cachedSettlements: ReadonlyArray<IsraelSettlementSpec> | null = null;
let lastSyncedEra: BibleEraId | 'all' = 'all';

function buildPoints(
  settlements: ReadonlyArray<IsraelSettlementSpec>,
  era: BibleEraId | 'all',
): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < settlements.length; i++) {
    const sp = settlements[i];
    const emblem = pickEmblemId(sp, era);
    if (!sp.isUnnamed) {
      pts.push({ lon: sp.lon, lat: sp.lat, kind: 'town', biome: sp.biome, tier: sp.tier, emblem });
      for (let k = 0; k < 4; k++) {
        const ang = hash01(i, k) * Math.PI * 2;
        const r = (0.55 + hash01(k, i) * 0.75) / 111.32;
        pts.push({
          lon: sp.lon + (r * Math.cos(ang)) / Math.max(0.2, Math.cos((sp.lat * Math.PI) / 180)),
          lat: sp.lat + r * Math.sin(ang),
          kind: 'hut',
          biome: sp.biome,
          tier: sp.tier,
          emblem,
        });
      }
    } else {
      pts.push({ lon: sp.lon, lat: sp.lat, kind: 'village', biome: sp.biome, tier: sp.tier, emblem });
      for (let h = 0; h < 5; h++) {
        const a = hash01(i + h, sp.seed) * Math.PI * 2;
        const r = 0.0014 + hash01(sp.seed, i + h) * 0.0036;
        pts.push({
          lon: sp.lon + r * Math.cos(a),
          lat: sp.lat + r * Math.sin(a),
          kind: 'vhut',
          biome: sp.biome,
          tier: sp.tier,
          emblem,
        });
      }
    }
  }
  return pts;
}

function toGeoJson(pts: Pt[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: pts.map((p) => ({
      type: 'Feature',
      properties: {
        kind: p.kind,
        biome: p.biome,
        tier: p.tier,
        emblem: p.emblem,
      },
      geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
    })),
  };
}

export function syncSettlementEmblemsForEra(map: maplibregl.Map, era: BibleEraId | 'all'): void {
  lastSyncedEra = era;
  if (!cachedSettlements) return;
  const src = map.getSource(SRC) as maplibregl.GeoJSONSource | undefined;
  if (!src) return;
  src.setData(toGeoJson(buildPoints(cachedSettlements, era)));
}

export function addSettlementLayers(map: maplibregl.Map, era: BibleEraId | 'all' = 'all'): void {
  lastSyncedEra = era;
  registerSettlementEmblems(map);
  if (map.getSource(SRC)) return;

  const roof = readTokenColor('--map-settlement-roof');
  const wall = readTokenColor('--map-settlement-wall');
  const mud = readTokenColor('--world-mudbrick');
  const sand = readTokenColor('--world-rock-sand');
  const basalt = readTokenColor('--world-rock-basalt');

  map.addSource(SRC, {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] },
  });

  void import('../../data/israelSettlementCatalog').then(({ WORLD_ALL_SETTLEMENTS }) => {
    cachedSettlements = WORLD_ALL_SETTLEMENTS;
    const src = map.getSource(SRC) as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    src.setData(toGeoJson(buildPoints(WORLD_ALL_SETTLEMENTS, lastSyncedEra)));
  });

  const fade: maplibregl.ExpressionSpecification = ['interpolate', ['linear'], ['zoom'], 5.5, 0, 6.5, 0.85, 10.2, 0.85, 11.4, 0];
  const biomeFillExpr: maplibregl.ExpressionSpecification = [
    'match',
    ['get', 'biome'],
    'egypt_nile',
    sand,
    'mesopotamia_mudbrick',
    mud,
    'galilee_basalt',
    basalt,
    'greco_roman',
    roof,
    wall,
  ];

  // 城镇底层极淡暖石屋簇（衬托微缩城邑徽标）
  map.addLayer({
    id: 'settlement-town',
    type: 'circle',
    source: SRC,
    filter: ['==', ['get', 'kind'], 'town'],
    minzoom: 5.5,
    maxzoom: 11.4,
    paint: {
      'circle-color': biomeFillExpr,
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 2.5, 10, 7.2],
      'circle-stroke-color': roof,
      'circle-stroke-width': 0.9,
      'circle-opacity': ['interpolate', ['linear'], ['zoom'], 5.5, 0, 6.5, 0.35, 10.4, 0.35, 11.4, 0],
      'circle-stroke-opacity': fade,
    },
  });

  // 6 类等距微缩城邑徽标主层（zoom 6.0–11.4，放近无缝接力给真 3D 城邑）
  map.addLayer({
    id: 'settlement-town-emblem',
    type: 'symbol',
    source: SRC,
    filter: ['==', ['get', 'kind'], 'town'],
    minzoom: 6.0,
    maxzoom: 11.4,
    layout: {
      'icon-image': ['get', 'emblem'],
      'icon-size': [
        'interpolate',
        ['linear'],
        ['zoom'],
        6.0,
        ['match', ['get', 'tier'], 1, 0.78, 2, 0.64, 0.52],
        10.5,
        ['match', ['get', 'tier'], 1, 1.18, 2, 0.96, 0.8],
      ],
      'symbol-sort-key': ['get', 'tier'],
      'icon-allow-overlap': false,
      'icon-padding': 1,
    },
    paint: {
      'icon-opacity': ['interpolate', ['linear'], ['zoom'], 6.0, 0, 6.8, 0.96, 10.6, 0.96, 11.4, 0],
    },
  });

  const keep: maplibregl.ExpressionSpecification = ['interpolate', ['linear'], ['zoom'], 6.5, 0, 7.5, 0.9];
  map.addLayer({
    id: 'settlement-vhut',
    type: 'circle',
    source: SRC,
    filter: ['==', ['get', 'kind'], 'vhut'],
    minzoom: 9,
    paint: {
      'circle-color': biomeFillExpr,
      'circle-radius': ['interpolate', ['exponential', 1.6], ['zoom'], 9, 1, 12, 3, 15, 12],
      'circle-stroke-color': roof,
      'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 11, 0, 13, 1.5],
      'circle-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0, 10, 0.9],
    },
  });
  map.addLayer({
    id: 'settlement-village',
    type: 'circle',
    source: SRC,
    filter: ['==', ['get', 'kind'], 'village'],
    minzoom: 7,
    paint: {
      'circle-color': biomeFillExpr,
      'circle-radius': ['interpolate', ['exponential', 1.6], ['zoom'], 7, 2.2, 10, 4.5, 15, 16],
      'circle-stroke-color': roof,
      'circle-stroke-width': 0.8,
      'circle-opacity': keep,
    },
  });
  map.addLayer({
    id: 'settlement-hut',
    type: 'circle',
    source: SRC,
    filter: ['==', ['get', 'kind'], 'hut'],
    minzoom: 8,
    maxzoom: 11.4,
    paint: {
      'circle-color': biomeFillExpr,
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 1, 10.5, 2.4],
      'circle-opacity': fade,
    },
  });
}
