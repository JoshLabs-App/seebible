/**
 * 首页「动态单场景展映（showcase）」运镜、今日计划匹配与自动巡游 Hook
 * 仅被懒加载组件 HomeShowcaseOverlay 使用，零侵入 SeamlessAtlasView 主包预算。
 */

import { useEffect, useRef, useState } from 'preact/hooks';
import {
  HOME_SHOWCASE_SCENES,
  matchShowcaseForBookChapter,
  type HomeShowcaseScene,
} from '../../data/homeShowcaseScenes';
import type { SeamlessAtlasEngine, SeamlessCameraTelemetry } from '../../engine/SeamlessAtlasEngine';
import { showScenePictures } from '../../engine/seamless/landmarkPictureLayer';
import type { AskBibleTodayPlan } from '../../utils/askbibleAuth';

interface UseHomeShowcaseArgs {
  activeIndex: number;
  onIndexChange: (nextIndex: number) => void;
  engine: SeamlessAtlasEngine | null;
  telemetry: SeamlessCameraTelemetry;
  takenOver: boolean;
  onProgramFlyStart: () => void;
  syncedTodayPlan: AskBibleTodayPlan | null;
  hasLocalReadingProgress: boolean;
  localTodayBookId: string;
  localTodayChapter: number;
  onOpenAtlasAuto: () => void;
}

export function useHomeShowcase({
  activeIndex,
  onIndexChange,
  engine,
  telemetry,
  takenOver,
  onProgramFlyStart,
  syncedTodayPlan,
  hasLocalReadingProgress,
  localTodayBookId,
  localTodayChapter,
  onOpenAtlasAuto,
}: UseHomeShowcaseArgs) {
  const showcaseIndex = activeIndex;
  const setShowcaseIndex = onIndexChange;
  const [showcaseSource, setShowcaseSource] = useState<'today' | 'curated'>('curated');
  const [catalogOpen, setCatalogOpen] = useState(false);
  const userSwitchedRef = useRef(false);
  const syncedAppliedRef = useRef(false);
  const localAppliedRef = useRef(false);
  const prevZoomRef = useRef(telemetry.zoom);
  const programFlyingRef = useRef(false);
  const flyGuardTimerRef = useRef<number | null>(null);
  const latestTelemetryRef = useRef(telemetry);
  latestTelemetryRef.current = telemetry;

  const scene: HomeShowcaseScene =
    HOME_SHOWCASE_SCENES[showcaseIndex] ?? HOME_SHOWCASE_SCENES[0];

  useEffect(() => {
    return () => {
      if (flyGuardTimerRef.current !== null) window.clearTimeout(flyGuardTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (userSwitchedRef.current) return;
    if (syncedTodayPlan && syncedTodayPlan.items.length > 0) {
      if (syncedAppliedRef.current) return;
      syncedAppliedRef.current = true;
      const nextItem = syncedTodayPlan.items.find((it) => !it.done) ?? syncedTodayPlan.items[0];
      try {
        localStorage.setItem(
          'seebible:cached-today-plan',
          JSON.stringify({ bookId: nextItem.kandaoId, chapter: nextItem.startChapter, day: new Date().toDateString() }),
        );
      } catch { /* ignore */ }
      // 首屏已着陆后不半途抢镜飞走，已写入缓存留待下次打开直落今日一幕
      const matched = matchShowcaseForBookChapter(nextItem.kandaoId, nextItem.startChapter);
      if (matched === showcaseIndex) {
        setShowcaseSource('today');
      }
      return;
    }
    if (hasLocalReadingProgress && !localAppliedRef.current) {
      localAppliedRef.current = true;
      const matched = matchShowcaseForBookChapter(localTodayBookId, localTodayChapter);
      if (matched !== null) {
        setShowcaseIndex(matched);
        setShowcaseSource('today');
      }
    } else if (!localAppliedRef.current) {
      localAppliedRef.current = true;
      try {
        const raw = localStorage.getItem('seebible:cached-today-plan');
        if (raw) {
          const parsed = JSON.parse(raw) as { bookId?: string; chapter?: number; day?: string };
          if (parsed.day === new Date().toDateString() && parsed.bookId && typeof parsed.chapter === 'number') {
            const matched = matchShowcaseForBookChapter(parsed.bookId, parsed.chapter);
            if (matched !== null) {
              setShowcaseIndex(matched);
              setShowcaseSource('today');
            }
          }
        }
      } catch { /* ignore */ }
    }
  }, [syncedTodayPlan, hasLocalReadingProgress, localTodayBookId, localTodayChapter]);

  useEffect(() => {
    if (!engine) return;
    engine.setShowcaseCleanMode(true);
    return () => {
      engine.withMap((map) => showScenePictures(map, null));
      engine.setShowcaseCleanMode(false);
    };
  }, [engine]);

  useEffect(() => {
    if (!engine) return;
    engine.withMap((map) => showScenePictures(map, scene));
    engine.setSelectedRoute(null);
    engine.setEraFilter(scene.eraId);
    engine.setMacroEra(scene.eraId);

    const cur = latestTelemetryRef.current;
    const dist = Math.abs(cur.lat - scene.lat) + Math.abs(cur.lon - scene.lon);
    if (dist < 0.08 && cur.zoom >= 10) {
      programFlyingRef.current = false;
      return;
    }

    programFlyingRef.current = true;
    onProgramFlyStart();
    if (flyGuardTimerRef.current !== null) window.clearTimeout(flyGuardTimerRef.current);
    flyGuardTimerRef.current = window.setTimeout(() => {
      flyGuardTimerRef.current = null;
      programFlyingRef.current = false;
    }, 10000);

    engine.flyThenDrift(scene.lat, scene.lon, scene.zoom, scene.pitch, {
      bearing: scene.bearing,
      drift: true,
      speed: 0.96,
      curve: 1.28,
      onArrive: () => {
        if (flyGuardTimerRef.current !== null) {
          window.clearTimeout(flyGuardTimerRef.current);
          flyGuardTimerRef.current = null;
        }
        programFlyingRef.current = false;
      },
    });
  }, [showcaseIndex, engine]);

  useEffect(() => {
    const prevZ = prevZoomRef.current;
    prevZoomRef.current = telemetry.zoom;
    if (!takenOver || programFlyingRef.current) return;
    if (prevZ >= 7.8 && telemetry.zoom < 7.8) {
      onOpenAtlasAuto();
    }
  }, [telemetry.zoom, takenOver, onOpenAtlasAuto]);

  useEffect(() => {
    if (catalogOpen) return;
    const timer = window.setTimeout(() => {
      if (document.hidden || programFlyingRef.current) return;
      engine?.driftBearing();
    }, 6200);
    return () => window.clearTimeout(timer);
  }, [
    catalogOpen,
    telemetry.bearing,
    telemetry.lat,
    telemetry.lon,
    telemetry.zoom,
    engine,
  ]);

  const selectShowcaseAt = (nextIndex: number) => {
    const total = HOME_SHOWCASE_SCENES.length;
    const normalized = ((nextIndex % total) + total) % total;
    userSwitchedRef.current = true;
    setShowcaseSource('curated');
    setShowcaseIndex(normalized);
    setCatalogOpen(false);
  };

  return {
    scene,
    showcaseIndex,
    total: HOME_SHOWCASE_SCENES.length,
    showcaseSource,
    catalogOpen,
    setCatalogOpen,
    selectShowcaseAt,
    stepShowcase: (delta: number) => selectShowcaseAt(showcaseIndex + delta),
  };
}
