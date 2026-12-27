/**
 * 真实 3D 圣地大地图 ⇄ 特别章 3D 奇观舞台状态机与飞行衔接 Hook
 */

import type { RefObject } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  findSpecialByBookChapter,
  findSpecialCatalogEntry,
  type SpecialChapterCatalogEntry,
} from '../../data/specials/catalog';
import type { SeamlessAtlasEngine } from '../../engine/SeamlessAtlasEngine';
import type { SeamlessTabId } from './SeamlessJourneyDock';

export interface SpecialStageBridgeArgs {
  bookId: string;
  chapter: number;
  engineRef: RefObject<SeamlessAtlasEngine | null>;
  isPlaying: () => boolean;
  togglePlay: () => void;
  setBookId: (id: string) => void;
  setChapter: (ch: number) => void;
  setActiveTab: (tab: SeamlessTabId) => void;
  setPickerOpen: (open: boolean) => void;
  setReadSettingsOpen: (open: boolean) => void;
  setLoginOpen: (open: boolean) => void;
  clearSelectedLandmark: () => void;
  setTakenOver: (v: boolean) => void;
}

export function useSpecialStageBridge(args: SpecialStageBridgeArgs) {
  const [specialPortal, setSpecialPortal] = useState<{
    entry: SpecialChapterCatalogEntry;
    phase: 'flying' | 'open';
  } | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const matchedSpecial = useMemo(
    () => findSpecialByBookChapter(args.bookId, args.chapter) ?? null,
    [args.bookId, args.chapter],
  );

  const launchSpecialChapter = (target: SpecialChapterCatalogEntry | string) => {
    const entry = typeof target === 'string' ? findSpecialCatalogEntry(target) : target;
    if (!entry) return;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (args.isPlaying()) args.togglePlay();
    args.setBookId(entry.bookId);
    args.setChapter(entry.chapter);
    args.setActiveTab('read');
    args.setPickerOpen(false);
    args.setReadSettingsOpen(false);
    args.setLoginOpen(false);
    args.clearSelectedLandmark();
    args.setTakenOver(true);
    setSpecialPortal({ entry, phase: 'flying' });
    window.requestAnimationFrame(() => {
      args.engineRef.current?.flyToLatLon(entry.lat, entry.lon, entry.flyZoom, entry.flyPitch, {
        speed: 1.55,
        curve: 1.38,
      });
    });
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setSpecialPortal((prev) => (prev ? { ...prev, phase: 'open' } : null));
    }, 950);
  };

  const skipSpecialFlight = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setSpecialPortal((prev) => (prev ? { ...prev, phase: 'open' } : null));
  };

  const closeSpecialPortal = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const entry = specialPortal?.entry;
    setSpecialPortal(null);
    if (entry) {
      args.engineRef.current?.flyToLatLon(
        entry.lat,
        entry.lon,
        Math.max(8.5, entry.flyZoom - 2.6),
        50,
        { speed: 1.4 },
      );
    }
  };

  return {
    matchedSpecial,
    specialPortal,
    launchSpecialChapter,
    skipSpecialFlight,
    closeSpecialPortal,
  };
}
