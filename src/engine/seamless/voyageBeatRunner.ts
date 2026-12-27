/**
 * 固定路线转场导演异步调度器（从 SeamlessAtlasView 首包按需剥离）
 */

import type { MutableRef } from 'preact/hooks';
import { BIBLE_LANDMARK_BY_ID, warmFullBibleRoutes, type BibleLandmarkSpec } from '../../data/bibleAllRoutes';
import type { BookChapterRoute } from '../../data/beats/bookRoute';
import type { SceneBeat } from '../../data/beats/types';
import type { BibleBookSpec } from '../../data/bibleBooks66';
import { loadJourneyTransitions, makeJourneyKey } from '../../data/journeys/loadJourneys';
import type { RouteTransitionSpec } from '../../data/journeys/types';
import { DEFAULT_STAGE_SPAN_KM, zoomForGroundSpanKm } from '../../data/scaleRulerSpec';
import type { SeamlessAtlasEngine } from '../SeamlessAtlasEngine';
import { LANDMARK_PICTURES } from '../../data/landmarkPictures';
import { mapDioramasOn } from './museumFocusState';

const NEAR_PLACE_KM = 25;

function kmBetween(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  return Math.hypot((a.lat - b.lat) * 111.32, (a.lon - b.lon) * 111.32 * Math.cos((b.lat * Math.PI) / 180));
}

const isGospelEra = (id: string): boolean => /^(gp|ap)_/.test(id);

/**
 * 分幕的 placeId 有时只是同时代里最近的地标（王上 12 的示剑记在撒玛利亚名下）。
 * 幕名写着哪座城、台口附近又有那座城的图，就对准那座城（D-522）。
 */
export function picturedPlaceForStage(
  stage: { lat: number; lon: number },
  label: string,
  place: BibleLandmarkSpec,
): BibleLandmarkSpec {
  if (kmBetween(stage, place) < 3 || (label && place.name.includes(label))) return place;
  let best = place;
  let bestKm = kmBetween(stage, place);
  for (const id of Object.keys(LANDMARK_PICTURES)) {
    const lm = BIBLE_LANDMARK_BY_ID.get(id);
    if (!lm || isGospelEra(id) !== isGospelEra(place.id)) continue;
    const km = kmBetween(stage, lm);
    if (km >= bestKm) continue;
    if (lm.name.split(/[\s·/／（）()、与]+/).some((n) => n.length >= 2 && label.includes(n))) {
      best = lm;
      bestKm = km;
    }
  }
  return best;
}

export interface BeatPlaybackHooks {
  playing: boolean;
  spanSeconds: (from: number, to: number) => number | null;
  spanProgress?: (from: number, to: number) => number | null;
}

let cachedMap: ReadonlyMap<string, RouteTransitionSpec> | null = null;

export async function warmJourneyData(): Promise<ReadonlyMap<string, RouteTransitionSpec>> {
  const [map] = await Promise.all([loadJourneyTransitions(), warmFullBibleRoutes()]);
  cachedMap = map;
  return map;
}

export function directCurrentBeat(params: {
  engine: SeamlessAtlasEngine;
  book: BibleBookSpec;
  chapter: number;
  beatIndex: number;
  beat: SceneBeat;
  bookChapterRoute: BookChapterRoute | null;
  castZoom: number | null;
  runId: number;
  directRunRef: MutableRef<number>;
  journeyTimerRef: MutableRef<number | null>;
  onArriveRef: MutableRef<(() => void) | null>;
  lastPlaceRef: MutableRef<string | null>;
  lastZoomRef: MutableRef<number | null>;
  arrivedPlaceRef: MutableRef<string | null>;
  playbackRef: MutableRef<BeatPlaybackHooks>;
  setSelectedLandmark: (lm: BibleLandmarkSpec | null) => void;
  setJourneyDestId: (id: string | null) => void;
}): void {
  const {
    engine, book, chapter, beatIndex, beat, bookChapterRoute, castZoom,
    runId, directRunRef, journeyTimerRef, onArriveRef,
    lastPlaceRef, lastZoomRef, arrivedPlaceRef, playbackRef,
    setSelectedLandmark, setJourneyDestId,
  } = params;

  const journey = cachedMap?.get(makeJourneyKey(book.id, chapter, beatIndex)) ?? null;
  const isEntityVoyage =
    journey &&
    journey.mode !== 'aerial_cut' &&
    journey.mode !== 'epistle_courier' &&
    Array.isArray(journey.waypoints) &&
    journey.waypoints.length >= 2;

  if (isEntityVoyage && journey) {
    const voyageKey = `@voyage:${journey.id}`;
    if (lastPlaceRef.current !== voyageKey) {
      lastPlaceRef.current = voyageKey;
      lastZoomRef.current = null;
      arrivedPlaceRef.current = null;
      const origin = journey.fromPlaceId ? BIBLE_LANDMARK_BY_ID.get(journey.fromPlaceId) : null;
      const dest = journey.toPlaceId ? BIBLE_LANDMARK_BY_ID.get(journey.toPlaceId) : null;
      setSelectedLandmark(origin ?? null);
      const spanSec = playbackRef.current.playing
        ? playbackRef.current.spanSeconds(beat.from, beat.to)
        : null;
      engine.startRouteVoyage(journey, {
        durationMs: spanSec ? Math.max(16000, spanSec * 1000) : undefined,
        getAudioProgress: () =>
          playbackRef.current.playing
            ? (playbackRef.current.spanProgress?.(beat.from, beat.to) ?? null)
            : null,
        onArrive: () => {
          if (runId !== directRunRef.current) return;
          if (dest) {
            arrivedPlaceRef.current = dest.id;
            setSelectedLandmark(dest);
            setJourneyDestId(dest.id);
          }
          if (playbackRef.current.playing && !journey.endsAtSea) engine.driftBearing();
        },
      });
    }
    return;
  }

  engine.stopRouteVoyage();
  const place = beat.placeId ? BIBLE_LANDMARK_BY_ID.get(beat.placeId) : null;
  if (!place) {
    const node = bookChapterRoute?.nodes.find((n) => n.chapter === chapter);
    const targetKey = node ? `@approx:${chapter}` : '@wide';
    if (lastPlaceRef.current !== targetKey) {
      lastPlaceRef.current = targetKey;
      setSelectedLandmark(null);
      engine.flyThenDrift(
        node ? node.lat : book.focusView[0],
        node ? node.lon : book.focusView[1],
        node ? 6.2 : 6.0,
        node ? 28 : 26,
        { speed: 0.65, drift: playbackRef.current.playing },
      );
    }
    return;
  }

  const isTierBCut = journey?.mode === 'aerial_cut' || journey?.mode === 'epistle_courier';
  const dest = !isTierBCut && beat.toPlaceId ? BIBLE_LANDMARK_BY_ID.get(beat.toPlaceId) : null;
  const startJourney = () => {
    if (!dest || runId !== directRunRef.current) return;
    const pb = playbackRef.current;
    const span = pb.playing ? pb.spanSeconds(beat.from, beat.to) : null;
    const dwellMs = span ? Math.min(30000, Math.max(2500, span * 250)) : 3000;
    const flyMs = span ? Math.min(20000, Math.max(6000, span * 400)) : 8000;
    journeyTimerRef.current = window.setTimeout(() => {
      journeyTimerRef.current = null;
      lastPlaceRef.current = dest.id;
      lastZoomRef.current = null;
      arrivedPlaceRef.current = null;
      onArriveRef.current = null;
      setSelectedLandmark(dest);
      setJourneyDestId(dest.id);
      const destZoom = castZoom ?? zoomForGroundSpanKm(DEFAULT_STAGE_SPAN_KM, dest.lat);
      engine.flyThenDrift(dest.lat, dest.lon, destZoom, 54, {
        durationMs: flyMs,
        drift: playbackRef.current.playing,
        onArrive: () => {
          arrivedPlaceRef.current = dest.id;
        },
      });
    }, dwellMs);
  };
  onArriveRef.current = startJourney;

  // 分幕写了露天台口（湖岸、旷野某处）就飞到台口，资料卡仍是就近地标
  // 图片立在地标上：台口离得近就对准地标，画面里才有图；离得远（旷野某处）仍去台口（D-520）
  const pictured = beat.stage ? picturedPlaceForStage(beat.stage, beat.placeLabel ?? '', place) : place;
  const spot = beat.stage && (mapDioramasOn() || kmBetween(beat.stage, pictured) >= NEAR_PLACE_KM) ? beat.stage : null;
  const at = spot ?? pictured;
  const placeKey = spot ? `${place.id}@stage` : pictured.id;
  const wantZoom =
    castZoom ??
    (beat.quiet ? zoomForGroundSpanKm(10, at.lat) : zoomForGroundSpanKm(DEFAULT_STAGE_SPAN_KM, at.lat));
  if (lastPlaceRef.current !== placeKey || lastZoomRef.current !== wantZoom) {
    const chapterEntry = lastPlaceRef.current === null;
    lastPlaceRef.current = placeKey;
    lastZoomRef.current = wantZoom;
    arrivedPlaceRef.current = null;
    setSelectedLandmark(place);
    engine.flyThenDrift(at.lat, at.lon, wantZoom, 54, {
      speed: 0.7,
      approach: chapterEntry,
      drift: playbackRef.current.playing,
      onArrive: () => {
        arrivedPlaceRef.current = placeKey;
        onArriveRef.current?.();
      },
    });
  } else if (arrivedPlaceRef.current === placeKey) {
    startJourney();
  }
}
