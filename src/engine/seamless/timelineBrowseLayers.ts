import type * as maplibregl from 'maplibre-gl';
import type { BibleEraId } from '../../data/bibleAllRoutes';
import type { TimelineStopId } from '../../data/eraRulerSpec';
import { setMapLayersVisibility, type MacroLayerState } from './cameraApproach';

const BIBLE_VECTOR_LAYER_IDS = [
  'bible-routes-shadow',
  'bible-routes-casing',
  'bible-routes-core',
  'bible-routes-maritime',
  'bible-routes-hit',
  'bible-routes-labels',
  'bible-focus-routes-glow',
  'bible-focus-routes-core',
  'bible-focus-routes-esau',
  'bible-landmarks-dots',
  'bible-landmarks-label-icons',
  'bible-landmarks-pictures',
  'book-chapter-route-casing',
  'book-chapter-route-solid',
  'book-chapter-route-dashed',
  'book-chapter-nodes-others',
  'book-chapter-nodes-badges',
  'settlement-town',
  'settlement-vhut',
  'settlement-village',
  'settlement-hut',
] as const;

const MODERN_REF_LAYERS = [
  'modern-admin1-line',
  'modern-country-line',
  'modern-place-city',
  'modern-place-state',
  'modern-place-country',
] as const;

export function applyTimelineBrowseToMap(
  map: maplibregl.Map,
  macroState: MacroLayerState,
  stopId: TimelineStopId | null,
  mappedBibleEra: BibleEraId | undefined,
  showBibleVectorsFlag: boolean | undefined,
  creationPhaseOff: boolean,
  onApplyBibleEra: (era: BibleEraId) => void,
  cam?: { lat: number; lon: number; zoom: number; pitch: number; durationMs: number },
): void {
  macroState.timelineStop = stopId;
  macroState.ctrl?.setTimelineStop(stopId);
  const hideModern = stopId === 'creation' || stopId === 'future';
  setMapLayersVisibility(map, MODERN_REF_LAYERS, !hideModern);
  if (map.getLayer('modern-country-line')) {
    map.setPaintProperty('modern-country-line', 'line-opacity', stopId === 'today' ? 0.96 : 0.85);
  }
  const showBibleVectors = stopId === null || Boolean(showBibleVectorsFlag);
  setMapLayersVisibility(map, BIBLE_VECTOR_LAYER_IDS, stopId !== null ? showBibleVectors : creationPhaseOff);
  macroState.ctrl?.setVisible(stopId !== null ? stopId !== 'creation' && stopId !== 'future' : creationPhaseOff);
  if (stopId !== null && showBibleVectors && mappedBibleEra) {
    onApplyBibleEra(mappedBibleEra);
  }
  if (cam) {
    map.easeTo({ center: [cam.lon, cam.lat], zoom: cam.zoom, pitch: cam.pitch, duration: cam.durationMs, essential: true });
  }
  map.triggerRepaint();
}
