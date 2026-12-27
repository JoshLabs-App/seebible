/**
 * 宏观尺度懒加载图层控制器：古帝国版图（zoom 1.2~7.0）+ 圣地全球光环 + 同期世界文明（地球视角）
 * 仅在镜头拉远至 zoom <= 7.2 时按需动态加载数据模块，确保主包零体积增量。
 */

import type * as maplibregl from 'maplibre-gl';
import type { BibleEraId } from '../../data/bibleWorldTypes';
import { getTimelineStopById, type TimelineStopId } from '../../data/eraRulerSpec';
import type { ImperialEpochSpec } from '../../data/historicalAtlasLayers';
import type { WorldCivilizationSpot } from '../../data/worldCivilizations';
import { readTokenColor } from './typesAndTargets';

export const MACRO_SCALE_LAYER_IDS = [
  'macro-empire-fill',
  'macro-empire-border',
  'macro-empire-label',
  'macro-holyland-ring',
  'macro-civ-dots',
  'macro-civ-labels',
] as const;

const EMPIRE_SRC = 'macro-empire-src';
const HOLYLAND_SRC = 'macro-holyland-src';
const CIV_SRC = 'macro-civ-src';

interface MacroDataBundle {
  epochs: readonly ImperialEpochSpec[];
  civs: readonly WorldCivilizationSpot[];
  nationsExtraCivs: readonly WorldCivilizationSpot[];
  spreadCivs: readonly WorldCivilizationSpot[];
}

function buildRingPolygon(points: readonly [number, number][]): GeoJSON.Position[][] {
  const ring = points.map(([lat, lon]) => [lon, lat]);
  if (ring.length > 0) {
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      ring.push([first[0], first[1]]);
    }
  }
  return [ring];
}

function buildHolyLandRingGeoJson(): GeoJSON.FeatureCollection {
  const centerLon = 35.2;
  const centerLat = 31.8;
  const rx = 2.6;
  const ry = 2.1;
  const coords: GeoJSON.Position[] = [];
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    coords.push([
      Number((centerLon + Math.cos(theta) * rx).toFixed(4)),
      Number((centerLat + Math.sin(theta) * ry).toFixed(4)),
    ]);
  }
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: '圣地' },
        geometry: { type: 'LineString', coordinates: coords },
      },
    ],
  };
}

function resolveEpochsForTimeline(
  epochs: readonly ImperialEpochSpec[],
  era: BibleEraId,
  stopId: TimelineStopId | null,
): ImperialEpochSpec[] {
  if (stopId === 'creation' || stopId === 'spread' || stopId === 'today' || stopId === 'future') {
    return [];
  }
  if (stopId === 'kingdom') {
    return epochs.filter((e) => e.id === 'monarchy_assyria');
  }
  if (stopId === 'nations') {
    return epochs.filter((e) => e.id === 'babylon_persia' || e.id === 'intertestamental_400');
  }
  if (stopId === 'apostles') {
    return epochs.filter((e) => e.id === 'roman_apostolic' || e.id === 'roman_flavian_revelation');
  }
  const effectiveEra = stopId ? getTimelineStopById(stopId).mappedBibleEra : era;
  const targetEra: BibleEraId = effectiveEra === 'before_creation' ? 'genesis' : effectiveEra;
  const matched = epochs.filter((e) => e.eraId === targetEra && !e.isIntertestamental);
  if (matched.length > 0) return matched;
  return epochs.filter((e) => e.eraId === 'genesis' && !e.isIntertestamental);
}

function resolveCivsForTimeline(
  bundle: MacroDataBundle,
  era: BibleEraId,
  stopId: TimelineStopId | null,
): WorldCivilizationSpot[] {
  if (stopId === 'creation' || stopId === 'today' || stopId === 'future') {
    return [];
  }
  if (stopId === 'spread') {
    return [...bundle.spreadCivs];
  }
  if (stopId === 'nations') {
    const base = bundle.civs.filter((c) => c.eraIds.includes('kingdom_exile'));
    return [...base, ...bundle.nationsExtraCivs];
  }
  if (stopId === 'apostles') {
    return bundle.civs.filter((c) => c.eraIds.includes('acts_paul') || c.eraIds.includes('revelation'));
  }
  const effectiveEra = stopId ? getTimelineStopById(stopId).mappedBibleEra : era;
  const targetEra: BibleEraId = effectiveEra === 'before_creation' ? 'genesis' : effectiveEra;
  const matched = bundle.civs.filter((c) => c.eraIds.includes(targetEra));
  if (matched.length > 0) return matched;
  return bundle.civs.filter((c) => c.eraIds.includes('genesis'));
}

function buildEmpireGeoJson(
  epochs: readonly ImperialEpochSpec[],
  era: BibleEraId,
  stopId: TimelineStopId | null,
): GeoJSON.FeatureCollection {
  const list = resolveEpochsForTimeline(epochs, era, stopId);
  const features: GeoJSON.Feature[] = [];
  for (const ep of list) {
    if (ep.territoryPoints.length < 3) continue;
    features.push({
      type: 'Feature',
      properties: {
        kind: 'poly',
        id: ep.id,
        label: `${ep.shortName}\n${ep.yearLabel}`,
      },
      geometry: {
        type: 'Polygon',
        coordinates: buildRingPolygon(ep.territoryPoints),
      },
    });
    const [capLat, capLon] = ep.capitalLatLon;
    features.push({
      type: 'Feature',
      properties: {
        kind: 'label',
        id: ep.id,
        label: `${ep.shortName} · ${ep.yearLabel}`,
      },
      geometry: {
        type: 'Point',
        coordinates: [capLon, capLat],
      },
    });
  }
  return { type: 'FeatureCollection', features };
}

function buildCivGeoJson(
  bundle: MacroDataBundle,
  era: BibleEraId,
  stopId: TimelineStopId | null,
): GeoJSON.FeatureCollection {
  const list = resolveCivsForTimeline(bundle, era, stopId);
  return {
    type: 'FeatureCollection',
    features: list.map((c) => {
      const shortCiv = c.civilization.replace(/（.*?）/g, '').split('·')[0].trim();
      return {
        type: 'Feature',
        properties: {
          id: c.id,
          label: shortCiv,
        },
        geometry: {
          type: 'Point',
          coordinates: [c.lon, c.lat],
        },
      };
    }),
  };
}

export class MacroScaleLayerController {
  private map: maplibregl.Map;
  private onSelectCiv?: (civ: WorldCivilizationSpot) => void;
  private data: MacroDataBundle | null = null;
  private civById = new Map<string, WorldCivilizationSpot>();
  private loading = false;
  private installed = false;
  private disposed = false;
  private activeEra: BibleEraId = 'genesis';
  private timelineStop: TimelineStopId | null = null;
  private visible = true;

  constructor(map: maplibregl.Map, onSelectCiv?: (civ: WorldCivilizationSpot) => void) {
    this.map = map;
    this.onSelectCiv = onSelectCiv;
  }

  public onZoomChanged(zoom: number): void {
    if (this.disposed || this.installed || this.loading) return;
    if (zoom <= 7.2) {
      void this.ensureLoaded();
    }
  }

  public setEra(era: BibleEraId): void {
    if (this.activeEra === era) return;
    this.activeEra = era;
    this.syncSources();
  }

  public setTimelineStop(stopId: TimelineStopId | null): void {
    if (this.timelineStop === stopId) return;
    this.timelineStop = stopId;
    if (stopId !== null && !this.installed && !this.loading) {
      void this.ensureLoaded();
    }
    this.syncSources();
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    if (!this.installed) return;
    const vis = visible ? 'visible' : 'none';
    for (const id of MACRO_SCALE_LAYER_IDS) {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, 'visibility', vis);
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.civById.clear();
  }

  private async ensureLoaded(): Promise<void> {
    if (this.loading || this.installed || this.disposed) return;
    this.loading = true;
    try {
      const [histMod, civMod, postMod] = await Promise.all([
        import('../../data/historicalAtlasLayers'),
        import('../../data/worldCivilizations'),
        import('../../data/postBiblicalCivs'),
      ]);
      if (this.disposed) return;
      this.data = {
        epochs: histMod.IMPERIAL_EPOCHS,
        civs: civMod.WORLD_CIVILIZATIONS,
        nationsExtraCivs: postMod.NATIONS_EXTRA_CIVS,
        spreadCivs: postMod.SPREAD_WORLD_CIVS,
      };
      this.civById = new Map([
        ...civMod.WORLD_CIVILIZATIONS.map((c) => [c.id, c] as const),
        ...postMod.NATIONS_EXTRA_CIVS.map((c) => [c.id, c] as const),
        ...postMod.SPREAD_WORLD_CIVS.map((c) => [c.id, c] as const),
      ]);
      if (this.map.isStyleLoaded() || Boolean(this.map.getLayer('ancient-parchment-relief'))) {
        this.installLayers();
      } else {
        this.map.once('style.load', () => {
          if (!this.disposed) this.installLayers();
        });
      }
    } catch (err) {
      console.error('[MacroScaleLayers] lazy load failed:', err);
    } finally {
      this.loading = false;
    }
  }

  private installLayers(): void {
    if (this.disposed || this.installed || !this.data) return;
    this.installed = true;

    const empireColor = readTokenColor('--accent-ochre');
    const goldColor = readTokenColor('--arch-gold');
    const riverColor = readTokenColor('--accent-river');
    const cyanStroke = readTokenColor('--cosmic-hud-cyan');
    const labelText = readTokenColor('--cosmic-hud-text');
    const labelHalo = readTokenColor('--cosmic-void');
    const vis = this.visible ? 'visible' : 'none';
    const beforeId = this.map.getLayer('bible-routes-shadow') ? 'bible-routes-shadow' : undefined;

    this.map.addSource(EMPIRE_SRC, {
      type: 'geojson',
      data: buildEmpireGeoJson(this.data.epochs, this.activeEra, this.timelineStop),
    });
    this.map.addLayer(
      {
        id: 'macro-empire-fill',
        type: 'fill',
        source: EMPIRE_SRC,
        filter: ['==', ['get', 'kind'], 'poly'],
        layout: { visibility: vis },
        paint: {
          'fill-color': empireColor,
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 1.2, 0.06, 3.2, 0.2, 5.4, 0.16, 7.0, 0],
        },
      },
      beforeId,
    );
    this.map.addLayer(
      {
        id: 'macro-empire-border',
        type: 'line',
        source: EMPIRE_SRC,
        filter: ['==', ['get', 'kind'], 'poly'],
        layout: { visibility: vis, 'line-join': 'round' },
        paint: {
          'line-color': empireColor,
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 1.1, 5.5, 1.8],
          'line-dasharray': ['literal', [3, 2]],
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 1.2, 0.2, 3.2, 0.72, 5.6, 0.65, 7.0, 0],
        },
      },
      beforeId,
    );
    this.map.addLayer({
      id: 'macro-empire-label',
      type: 'symbol',
      source: EMPIRE_SRC,
      filter: ['==', ['get', 'kind'], 'label'],
      minzoom: 2.4,
      maxzoom: 6.6,
      layout: {
        visibility: vis,
        'text-field': ['get', 'label'],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 2.5, 11, 5.5, 13.5],
        'text-padding': 4,
      },
      paint: {
        'text-color': readTokenColor('--text-primary'),
        'text-halo-color': readTokenColor('--bg-hud-pill'),
        'text-halo-width': 2.0,
        'text-opacity': ['interpolate', ['linear'], ['zoom'], 2.5, 0.45, 3.8, 0.92, 5.6, 0.88, 6.6, 0],
      },
    });

    this.map.addSource(HOLYLAND_SRC, {
      type: 'geojson',
      data: buildHolyLandRingGeoJson(),
    });
    this.map.addLayer({
      id: 'macro-holyland-ring',
      type: 'line',
      source: HOLYLAND_SRC,
      maxzoom: 4.6,
      layout: { visibility: vis, 'line-cap': 'round' },
      paint: {
        'line-color': goldColor,
        'line-width': ['interpolate', ['linear'], ['zoom'], -1.5, 1.6, 2.0, 2.2, 4.2, 1.2],
        'line-opacity': ['interpolate', ['linear'], ['zoom'], -1.5, 0.85, 2.5, 0.8, 4.2, 0],
      },
    });

    this.map.addSource(CIV_SRC, {
      type: 'geojson',
      data: buildCivGeoJson(this.data, this.activeEra, this.timelineStop),
    });
    this.map.addLayer({
      id: 'macro-civ-dots',
      type: 'circle',
      source: CIV_SRC,
      maxzoom: 5.8,
      layout: { visibility: vis },
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], -1.5, 5.5, 2.5, 7.2, 5.0, 8.2],
        'circle-color': riverColor,
        'circle-stroke-color': cyanStroke,
        'circle-stroke-width': 2.0,
        'circle-opacity': ['interpolate', ['linear'], ['zoom'], -1.5, 0.96, 2.8, 0.94, 4.4, 0.65, 5.4, 0],
        'circle-stroke-opacity': ['interpolate', ['linear'], ['zoom'], -1.5, 0.96, 2.8, 0.94, 4.4, 0.65, 5.4, 0],
      },
    });
    this.map.addLayer({
      id: 'macro-civ-labels',
      type: 'symbol',
      source: CIV_SRC,
      maxzoom: 5.8,
      layout: {
        visibility: vis,
        'text-field': ['get', 'label'],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], -1.5, 10.5, 2.5, 12],
        'text-anchor': 'top',
        'text-offset': [0, 0.8],
        'text-padding': 8,
        'text-allow-overlap': false,
      },
      paint: {
        'text-color': labelText,
        'text-halo-color': labelHalo,
        'text-halo-width': 1.8,
        'text-opacity': ['interpolate', ['linear'], ['zoom'], -1.5, 0.96, 2.8, 0.94, 4.4, 0.65, 5.4, 0],
      },
    });

    const handleCivClick = (e: maplibregl.MapLayerMouseEvent) => {
      const id = String(e.features?.[0]?.properties?.id ?? '');
      const civ = this.civById.get(id);
      if (civ) this.onSelectCiv?.(civ);
    };
    for (const layerId of ['macro-civ-dots', 'macro-civ-labels']) {
      this.map.on('click', layerId, handleCivClick);
      this.map.on('mouseenter', layerId, () => {
        this.map.getCanvas().style.cursor = 'pointer';
      });
      this.map.on('mouseleave', layerId, () => {
        this.map.getCanvas().style.cursor = '';
      });
    }
  }

  private syncSources(): void {
    if (!this.installed || !this.data || this.disposed) return;
    (this.map.getSource(EMPIRE_SRC) as maplibregl.GeoJSONSource | undefined)?.setData(
      buildEmpireGeoJson(this.data.epochs, this.activeEra, this.timelineStop),
    );
    (this.map.getSource(CIV_SRC) as maplibregl.GeoJSONSource | undefined)?.setData(
      buildCivGeoJson(this.data, this.activeEra, this.timelineStop),
    );
    const ringVis =
      !this.visible || this.timelineStop === 'creation' || this.timelineStop === 'future'
        ? 'none'
        : 'visible';
    if (this.map.getLayer('macro-holyland-ring')) {
      this.map.setLayoutProperty('macro-holyland-ring', 'visibility', ringVis);
    }
  }
}
