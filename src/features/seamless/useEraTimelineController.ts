/**
 * 左侧年代标尺两段式时空运镜控制器：
 * 1. 滑动/点击切换时代时，先拉高到宽广圣经大地图整体视野，观察帝国版图、古道与世界文明；
 * 2. 停稳约 700–950ms 后若未手动拖图，镜头缓缓降落到该时代最主要的区域近赏；
 * 3. 点「回现场」立即清除漫游状态、恢复原底图与当前书卷时代，回到经文现场。
 */

import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import {
  bibleEraToTimelineStopId,
  getTimelineStopById,
  isBiblicalAtlasTimelineStop,
  type EraTimelineStop,
  type TimelineStopId,
} from '../../data/eraRulerSpec';
import type { BibleEraId } from '../../data/bibleWorldTypes';
import type { SeamlessBasemapStyle } from '../../engine/SeamlessAtlasEngine';

export type EraBrowsePhase = 'idle' | 'overview' | 'landing' | 'landed';

interface UseEraTimelineControllerArgs {
  activeEra: BibleEraId | 'all';
  bookEraId: BibleEraId;
  inDeepSpace?: boolean;
  basemapStyle: SeamlessBasemapStyle;
  onChangeBasemapStyle: (style: SeamlessBasemapStyle) => void;
  onSyncEraFilter: (era: BibleEraId) => void;
  onApplyTimelineStop: (
    stopId: TimelineStopId | null,
    mappedBibleEra?: BibleEraId,
    showBibleVectors?: boolean,
    cam?: { lat: number; lon: number; zoom: number; pitch: number; durationMs: number },
  ) => void;
  onExitDeepSpace?: () => void;
  onUserTakeover: () => void;
}

export function useEraTimelineController({
  activeEra,
  bookEraId,
  inDeepSpace = false,
  basemapStyle,
  onChangeBasemapStyle,
  onSyncEraFilter,
  onApplyTimelineStop,
  onExitDeepSpace,
  onUserTakeover,
}: UseEraTimelineControllerArgs) {
  const [browsingStopId, setBrowsingStopId] = useState<TimelineStopId | null>(null);
  const [phase, setPhase] = useState<EraBrowsePhase>('idle');
  const landingTimerRef = useRef<number | null>(null);
  const settledTimerRef = useRef<number | null>(null);
  const savedBasemapRef = useRef<SeamlessBasemapStyle | null>(null);

  const clearTimers = useCallback(() => {
    if (landingTimerRef.current !== null) {
      window.clearTimeout(landingTimerRef.current);
      landingTimerRef.current = null;
    }
    if (settledTimerRef.current !== null) {
      window.clearTimeout(settledTimerRef.current);
      settledTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const applyStopEnvironment = useCallback(
    (stop: EraTimelineStop) => {
      if (inDeepSpace) onExitDeepSpace?.();
      onUserTakeover();
      setBrowsingStopId(stop.id);
      onSyncEraFilter(stop.mappedBibleEra);

      if (stop.id === 'today') {
        if (savedBasemapRef.current === null && basemapStyle !== 'satellite') {
          savedBasemapRef.current = basemapStyle;
          onChangeBasemapStyle('satellite');
        }
      } else if (savedBasemapRef.current !== null) {
        const prev = savedBasemapRef.current;
        savedBasemapRef.current = null;
        onChangeBasemapStyle(prev);
      }
    },
    [
      basemapStyle,
      inDeepSpace,
      onChangeBasemapStyle,
      onExitDeepSpace,
      onSyncEraFilter,
      onUserTakeover,
    ],
  );

  const previewStop = useCallback(
    (stop: EraTimelineStop) => {
      clearTimers();
      applyStopEnvironment(stop);
      setPhase('overview');
      onApplyTimelineStop(stop.id, stop.mappedBibleEra, isBiblicalAtlasTimelineStop(stop.id), { ...stop.overviewView, durationMs: 480 });
    },
    [applyStopEnvironment, clearTimers, onApplyTimelineStop],
  );

  const commitStop = useCallback(
    (stop: EraTimelineStop, fromTap: boolean) => {
      clearTimers();
      applyStopEnvironment(stop);
      setPhase('overview');
      const showVec = isBiblicalAtlasTimelineStop(stop.id);
      onApplyTimelineStop(stop.id, stop.mappedBibleEra, showVec, { ...stop.overviewView, durationMs: fromTap ? 620 : 420 });

      const waitMs = fromTap ? 1350 : 850;
      landingTimerRef.current = window.setTimeout(() => {
        landingTimerRef.current = null;
        setPhase('landing');
        onApplyTimelineStop(stop.id, stop.mappedBibleEra, showVec, { ...stop.landingView, durationMs: 1650 });
        settledTimerRef.current = window.setTimeout(() => {
          settledTimerRef.current = null;
          setPhase('landed');
        }, 1650);
      }, waitMs);
    },
    [applyStopEnvironment, clearTimers, onApplyTimelineStop],
  );

  const cancelPendingLanding = useCallback(() => {
    clearTimers();
    setPhase((prev) => (prev === 'landing' ? 'landed' : prev));
  }, [clearTimers]);

  const exitToLiveStage = useCallback(() => {
    clearTimers();
    if (savedBasemapRef.current !== null) {
      const prev = savedBasemapRef.current;
      savedBasemapRef.current = null;
      onChangeBasemapStyle(prev);
    }
    setBrowsingStopId(null);
    setPhase('idle');
    onApplyTimelineStop(null);
    onSyncEraFilter(bookEraId);
  }, [bookEraId, clearTimers, onApplyTimelineStop, onChangeBasemapStyle, onSyncEraFilter]);

  const currentStopId: TimelineStopId =
    browsingStopId ?? bibleEraToTimelineStopId(activeEra === 'all' ? bookEraId : activeEra);
  const currentStop = getTimelineStopById(currentStopId);

  return {
    isBrowsing: browsingStopId !== null,
    browsingStopId,
    currentStopId,
    currentStop,
    phase,
    previewStop,
    commitStop,
    cancelPendingLanding,
    exitToLiveStage,
  };
}
