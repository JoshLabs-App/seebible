/**
 * 高空流云动画、视角快照防抖落盘与交互导航回调聚合
 */

import { useEffect, useRef } from 'preact/hooks';
import type { RefObject } from 'preact';
import type { MutableRef } from 'preact/hooks';
import type { DrawerSnapMode } from '../../components/ScriptureAtlasDrawer';
import type { BookBeats } from '../../data/beats/types';
import type { BibleEraId, BibleLandmarkSpec, BibleRouteSpec } from '../../data/bibleAllRoutes';
import { BIBLE_BOOKS_66, type BibleBookSpec } from '../../data/bibleBooks66';
import { loadReadingPlan, saveSeamlessViewSnapshot, type SeamlessViewSnapshot } from '../../data/readingPlan';
import type { SeamlessQueryParams } from './seamlessHelpers';

export function resolveInitialSeamlessState(
  savedView: SeamlessViewSnapshot | null,
  queryParams: SeamlessQueryParams,
) {
  // 网址带 book / ch 就一律直进那一章（D-382）：不再看本机存档是否同章，否则同章重开会被今日一幕盖住
  const hasDeepLinkOverride = Boolean(queryParams.bookId || queryParams.chapter);
  const plan = loadReadingPlan();
  const initBook = savedView?.bookId || 'gen';
  const initCh = savedView?.chapter ?? 1;
  const targetBookId = queryParams.bookId || initBook;
  // ?era= 显式时代筛选优先（分享直达）；否则书卷深链随书卷时代，再否则看本机存档
  const initialEra: BibleEraId | 'all' =
    queryParams.era ||
    (hasDeepLinkOverride
      ? BIBLE_BOOKS_66.find((b) => b.id === targetBookId)?.eraId || 'all'
      : (savedView?.era as BibleEraId | 'all') || 'all');
  const initialBookId = queryParams.bookId || savedView?.bookId || plan.bookId || 'gen';
  const initialChapter =
    queryParams.chapter ?? savedView?.chapter ?? plan.currentChapterByBook[plan.bookId] ?? 1;
  const initialTakenOver =
    hasDeepLinkOverride || (initBook === 'gen' && initCh === 1)
      ? false
      : Boolean(savedView?.camera) && (savedView?.takenOver ?? true);
  return { hasDeepLinkOverride, initialEra, initialBookId, initialChapter, initialTakenOver };
}
import type {
  SeamlessAtlasEngine,
  SeamlessBasemapStyle,
  SeamlessCameraTelemetry,
} from '../../engine/SeamlessAtlasEngine';
import type { AskBibleTodayPlan } from '../../utils/askbibleAuth';
import type { AskBibleVerseRow } from '../../utils/askbibleBridge';
import { detectFirstLandmarkInText } from './seamlessHelpers';
import type { SeamlessTabId } from './SeamlessJourneyDock';

export function useCloudVeilCanvas(cloudCanvasRef: RefObject<HTMLCanvasElement>, active = true): void {
  useEffect(() => {
    if (!active) return;
    const canvas = cloudCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const styles = getComputedStyle(document.documentElement);
    const cloudHighlight = styles.getPropertyValue('--world-sky-horizon').trim() || 'currentColor';
    const cloudFade = styles.getPropertyValue('--world-tuft-mask-clear').trim() || 'transparent';
    const sprite = document.createElement('canvas');
    sprite.width = 128;
    sprite.height = 128;
    const sctx = sprite.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(64, 64, 4, 64, 64, 64);
      grad.addColorStop(0, cloudHighlight);
      grad.addColorStop(1, cloudFade);
      sctx.fillStyle = grad;
      sctx.beginPath();
      sctx.arc(64, 64, 64, 0, Math.PI * 2);
      sctx.fill();
    }
    const puffs = Array.from({ length: 10 }, (_, i) => ({
      x: ((i * 197 + 43) % 100) / 100,
      y: ((i * 131 + 17) % 100) / 100,
      rx: 0.14 + (i % 4) * 0.055,
      ry: 0.055 + (i % 3) * 0.028,
      speed: 0.0022 + (i % 5) * 0.0007,
      alpha: 0.18 + (i % 3) * 0.07,
    }));

    let rafId = 0;
    let lastDraw = 0;
    const draw = (now: number) => {
      rafId = requestAnimationFrame(draw);
      if (now - lastDraw < 66 || document.hidden) return;
      if (Number.parseFloat(canvas.style.opacity || '1') <= 0.01) return;
      lastDraw = now;
      const dprCap = 0.5;
      const w = Math.max(1, Math.round((canvas.clientWidth || window.innerWidth) * dprCap));
      const h = Math.max(1, Math.round((canvas.clientHeight || window.innerHeight) * dprCap));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      const t = now * 0.001;
      for (const p of puffs) {
        const cx = ((p.x + t * p.speed) % 1.32 - 0.16) * w;
        const cy = p.y * h;
        const rw = Math.max(w * p.rx, 60) * 2;
        const rh = rw * (p.ry / p.rx);
        ctx.globalAlpha = p.alpha;
        ctx.drawImage(sprite, cx - rw * 0.5, cy - rh * 0.5, rw, rh);
      }
    };
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [cloudCanvasRef, active]);
}

export function useViewportRuntimeSync(params: {
  engineRef: MutableRef<SeamlessAtlasEngine | null>;
  occluded: boolean;
  narrating: boolean;
}): void {
  const { engineRef, occluded, narrating } = params;
  useEffect(() => {
    engineRef.current?.setViewportOccluded(occluded);
  }, [engineRef, occluded]);
  useEffect(() => {
    engineRef.current?.setNarratingActive(narrating);
  }, [engineRef, narrating]);
}

export function useSeamlessSnapshotSync(params: {
  tab: SeamlessTabId;
  bookId: string;
  chapter: number;
  scrollVerse: number;
  scriptureSnap: DrawerSnapMode;
  era: BibleEraId | 'all';
  basemapStyle: SeamlessBasemapStyle;
  followMap: boolean;
  takenOver: boolean;
  telemetry: SeamlessCameraTelemetry;
}): void {
  const snapshot = {
    tab: params.tab,
    bookId: params.bookId,
    chapter: params.chapter,
    scrollVerse: params.scrollVerse,
    scriptureSnap: params.scriptureSnap,
    era: params.era,
    basemapStyle: params.basemapStyle,
    followMap: params.followMap,
    takenOver: params.takenOver,
    camera: {
      lat: params.telemetry.lat,
      lon: params.telemetry.lon,
      zoom: params.telemetry.zoom,
      pitch: params.telemetry.pitch,
      bearing: params.telemetry.bearing,
    },
  };
  const latestSnapshotRef = useRef(snapshot);
  latestSnapshotRef.current = snapshot;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveSeamlessViewSnapshot(latestSnapshotRef.current);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [
    params.tab,
    params.bookId,
    params.chapter,
    params.scrollVerse,
    params.scriptureSnap,
    params.era,
    params.basemapStyle,
    params.followMap,
    params.takenOver,
    params.telemetry.lat,
    params.telemetry.lon,
    params.telemetry.zoom,
    params.telemetry.pitch,
    params.telemetry.bearing,
  ]);

  useEffect(() => {
    const flush = () => saveSeamlessViewSnapshot(latestSnapshotRef.current);
    const onVis = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      flush();
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);
}

export function createSeamlessActions(params: {
  engineRef: MutableRef<SeamlessAtlasEngine | null>;
  playbackRef: MutableRef<{ playing: boolean; seekToVerse: (v: number) => void }>;
  book: BibleBookSpec;
  chapter: number;
  verses: AskBibleVerseRow[] | null;
  bookBeats: BookBeats | null;
  followMap: boolean;
  isGenesisCh1Read: boolean;
  isGenesisCh2Read: boolean;
  syncedTodayPlan: AskBibleTodayPlan | null;
  nextUnreadChapter: number;
  lastPlaceRef: MutableRef<string | null>;
  lastZoomRef: MutableRef<number | null>;
  arrivedPlaceRef: MutableRef<string | null>;
  pendingVerseRef: MutableRef<number | null>;
  setBookId: (id: string) => void;
  setChapter: (ch: number) => void;
  setScrollVerse: (v: number) => void;
  setTakenOver: (v: boolean) => void;
  setSelectedLandmark: (lm: BibleLandmarkSpec | null) => void;
  setSelectedRouteId: (id: string | null) => void;
  setActiveEra: (era: BibleEraId | 'all') => void;
  setActiveTab: (tab: SeamlessTabId) => void;
  setScriptureOpen: (v: boolean) => void;
  setPickerOpen: (v: boolean) => void;
  setPersonKey: (k: string | null) => void;
  setLoginOpen: (v: boolean) => void;
  setBasemapStyle: (s: SeamlessBasemapStyle) => void;
  markChapterCompleted: (bookId: string, ch: number) => void;
  onBeforeScriptureTab?: () => void;
  onCloseMuseum?: () => void;
}) {
  const {
    engineRef,
    playbackRef,
    book,
    chapter,
    verses,
    bookBeats,
    followMap,
    isGenesisCh1Read,
    isGenesisCh2Read,
    syncedTodayPlan,
    nextUnreadChapter,
    lastPlaceRef,
    lastZoomRef,
    arrivedPlaceRef,
    pendingVerseRef,
    setBookId,
    setChapter,
    setScrollVerse,
    setTakenOver,
    setSelectedLandmark,
    setSelectedRouteId,
    setActiveEra,
    setActiveTab,
    setScriptureOpen,
    setPickerOpen,
    setPersonKey,
    setLoginOpen,
    setBasemapStyle,
    markChapterCompleted,
    onBeforeScriptureTab,
    onCloseMuseum,
  } = params;

  const chapterBeats = bookBeats?.chapters[String(chapter)] ?? null;
  const selectChapter = (nextBookId: string, nextChapter: number) => {
    setBookId(nextBookId);
    setChapter(nextChapter);
  };

  const stepChapter = (delta: number) => {
    if (delta > 0) markChapterCompleted(book.id, chapter);
    const next = chapter + delta;
    if (next >= 1 && next <= book.chapters) {
      setChapter(next);
      return;
    }
    const idx = BIBLE_BOOKS_66.findIndex((b) => b.id === book.id);
    if (delta > 0 && idx >= 0 && idx < BIBLE_BOOKS_66.length - 1) {
      setBookId(BIBLE_BOOKS_66[idx + 1].id);
      setChapter(1);
    } else if (delta < 0 && idx > 0) {
      setBookId(BIBLE_BOOKS_66[idx - 1].id);
      setChapter(BIBLE_BOOKS_66[idx - 1].chapters);
    }
  };

  const versePicked = (verse: number) => {
    setScrollVerse(verse);
    if (playbackRef.current.playing) playbackRef.current.seekToVerse(verse);
  };

  return {
    selectChapter,
    stepChapter,
    versePicked,
    verseScrolled: (verse: number) => {
      setScrollVerse(verse);
      if (chapterBeats || !followMap || !verses || !engineRef.current) return;
      const row = verses.find((r) => r.verse === verse);
      const lm = row ? detectFirstLandmarkInText(row.text) : null;
      if (!lm || lastPlaceRef.current === lm.id) return;
      lastPlaceRef.current = lm.id;
      setSelectedLandmark(lm);
      engineRef.current.flyToLatLon(lm.lat, lm.lon, 12.4, 58, { speed: 0.68, curve: 1.25 });
    },
    stepGenesisVerse: (nextVerse: number) => {
      const clamped = Math.max(1, Math.min(verses?.length ?? 31, nextVerse));
      setTakenOver(false);
      setScrollVerse(clamped);
      if (playbackRef.current.playing) playbackRef.current.seekToVerse(clamped);
    },
    resumeDirector: () => {
      lastPlaceRef.current = null;
      lastZoomRef.current = null;
      arrivedPlaceRef.current = null;
      setTakenOver(false);
      if (isGenesisCh1Read || isGenesisCh2Read) {
        setScrollVerse(1);
        if (playbackRef.current.playing) playbackRef.current.seekToVerse(1);
      }
    },
    jumpToLandmark: (lm: BibleLandmarkSpec) => {
      setSelectedLandmark(lm);
      setTakenOver(true);
      engineRef.current?.flyToLatLon(lm.lat, lm.lon, 12.6, 56);
    },
    jumpPersonVerse: (nextChapter: number, verse: number, nextBookId?: string) => {
      setPersonKey(null);
      pendingVerseRef.current = verse;
      if (nextBookId && nextBookId !== book.id) {
        setTakenOver(false);
        setActiveTab('read');
        selectChapter(nextBookId, nextChapter);
        return;
      }
      if (nextChapter === chapter) {
        pendingVerseRef.current = null;
        versePicked(verse);
      } else {
        setChapter(nextChapter);
      }
    },
    changeBasemapStyle: (next: SeamlessBasemapStyle) => {
      setBasemapStyle(next);
      engineRef.current?.setBasemapStyle(next);
    },
    goToRead: () => {
      onCloseMuseum?.();
      setTakenOver(false);
      setActiveTab('read');
    },
    selectPlanChapter: (nextBookId: string, nextChapter: number) => {
      onCloseMuseum?.();
      selectChapter(nextBookId, nextChapter);
      setTakenOver(false);
      setActiveTab('read');
    },
    selectJourneyToRead: (route: BibleRouteSpec, nextBookId: string, nextChapter: number) => {
      onCloseMuseum?.();
      setSelectedRouteId(route.id);
      setActiveEra(route.eraId);
      engineRef.current?.setEraFilter(route.eraId);
      engineRef.current?.setSelectedRoute(route.id);
      selectChapter(nextBookId, nextChapter);
      setTakenOver(false);
      setScriptureOpen(false);
      setActiveTab('read');
    },
    jumpTodayPlanDefault: () => {
      onCloseMuseum?.();
      if (syncedTodayPlan && syncedTodayPlan.items.length > 0) {
        const nextItem = syncedTodayPlan.items.find((it) => !it.done) ?? syncedTodayPlan.items[0];
        selectChapter(nextItem.kandaoId, nextItem.startChapter);
      } else {
        setChapter(nextUnreadChapter);
      }
      setTakenOver(false);
      setActiveTab('read');
    },
    selectTab: (tab: SeamlessTabId) => {
      if (tab !== 'museum') onCloseMuseum?.();
      setPickerOpen(false);
      setPersonKey(null);
      setLoginOpen(false);
      if (tab !== 'read') setScriptureOpen(false);
      if (tab === 'read') setTakenOver(false);
      if (tab === 'scripture') onBeforeScriptureTab?.();
      setActiveTab(tab);
    },
  };
}
