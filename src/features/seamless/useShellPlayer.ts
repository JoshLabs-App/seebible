import type { MutableRef } from 'preact/hooks';
import { decideShellSync } from './shellSyncDecision';
import { useEffect, useRef, useState } from 'preact/hooks';
import { findBookSpec } from '../../utils/askbibleBridge';
import type { SeamlessTabId } from './SeamlessJourneyDock';

/**
 * 外壳（AskBible）的统一播放坞发 askbible:shell-player：
 * active 表示底栏播放坞已由外壳接管；playing 表示是否真正在播经（仅在播时驱动字幕与导演）。
 */
export type ShellPlayerState = {
  active: boolean;
  playing: boolean;
  bookId: string | null;
  chapter: number | null;
  verse: number | null;
};

const IDLE: ShellPlayerState = {
  active: false,
  playing: false,
  bookId: null,
  chapter: null,
  verse: null,
};

export function parseShellPlayerMessage(data: unknown): ShellPlayerState | null {
  const d = data as {
    type?: string;
    active?: unknown;
    playing?: unknown;
    bookId?: unknown;
    chapter?: unknown;
    verse?: unknown;
  } | null;
  if (!d || d.type !== 'askbible:shell-player') return null;
  if (!d.active) return IDLE;
  const spec = typeof d.bookId === 'string' ? findBookSpec(d.bookId) : null;
  const ch = typeof d.chapter === 'number' && d.chapter >= 1 ? Math.floor(d.chapter) : null;
  const v = typeof d.verse === 'number' && d.verse >= 1 ? Math.floor(d.verse) : null;
  const playing = typeof d.playing === 'boolean' ? d.playing : true;
  return { active: true, playing, bookId: spec ? spec.id : null, chapter: ch, verse: v };
}

export function useShellPlayer(): ShellPlayerState {
  const [state, setState] = useState<ShellPlayerState>(IDLE);
  useEffect(() => {
    // 网页里是 iframe（父页发消息）；AskBible App 里地图是顶层 WebView，由原生注入同一条消息，所以不再要求有父页
    if (typeof window === 'undefined') return;
    const onMsg = (ev: MessageEvent) => {
      const next = parseShellPlayerMessage(ev.data);
      if (!next) return;
      setState((prev) =>
        prev.active === next.active &&
        prev.playing === next.playing &&
        prev.bookId === next.bookId &&
        prev.chapter === next.chapter &&
        prev.verse === next.verse
          ? prev
          : next,
      );
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);
  return state;
}

/**
 * 同步外壳播放坞与本地朗读/镜头导演状态：嵌壳或接管时停本地朗读、同步书卷与章、点播时交回导演取景。
 */
export function useShellPlayerSync(params: {
  embedMode: boolean;
  bookId: string;
  chapter: number;
  playbackPlaying: boolean;
  togglePlayback: () => void;
  setBookId: (id: string) => void;
  setChapter: (ch: number) => void;
  setActiveTab: (tab: SeamlessTabId) => void;
  lastPlaceRef: MutableRef<string | null>;
  setTakenOver: (v: boolean) => void;
}) {
  const {
    embedMode,
    bookId,
    chapter,
    playbackPlaying,
    togglePlayback,
    setBookId,
    setChapter,
    setActiveTab,
    lastPlaceRef,
    setTakenOver,
  } = params;
  const shellPlayer = useShellPlayer();
  const hideStageDock = embedMode || shellPlayer.active;
  const shellDriving =
    shellPlayer.active && shellPlayer.bookId === bookId && shellPlayer.chapter === chapter;
  const shellPlaying = shellDriving && shellPlayer.playing;
  const toggleRef = useRef(togglePlayback);
  toggleRef.current = togglePlayback;
  const playbackPlayingRef = useRef(playbackPlaying);
  playbackPlayingRef.current = playbackPlaying;

  // 只在「外壳报的书章」变化时才把地图拉过去；地图自己切书/切章/搜索选定（本地 bookId/chapter 变）不能被旧的外壳书章拉回去
  const lastShellKeyRef = useRef('');
  useEffect(() => {
    if ((embedMode || shellPlayer.active) && playbackPlayingRef.current) {
      toggleRef.current();
    }
    const d = decideShellSync(lastShellKeyRef.current, shellPlayer);
    lastShellKeyRef.current = d.nextKey;
    if (d.apply && shellPlayer.bookId && shellPlayer.chapter) {
      if (shellPlayer.bookId !== bookId) setBookId(shellPlayer.bookId);
      if (shellPlayer.chapter !== chapter) setChapter(shellPlayer.chapter);
      setActiveTab('read');
    }
  }, [embedMode, shellPlayer.active, shellPlayer.bookId, shellPlayer.chapter, bookId, chapter, setBookId, setChapter, setActiveTab]);

  const wasShellPlayingRef = useRef(false);
  useEffect(() => {
    const started = shellPlaying && !wasShellPlayingRef.current;
    wasShellPlayingRef.current = shellPlaying;
    if (!started) return;
    lastPlaceRef.current = null;
    setTakenOver(false);
  }, [shellPlaying, lastPlaceRef, setTakenOver]);

  return { shellPlayer, hideStageDock, shellDriving, shellPlaying };
}
