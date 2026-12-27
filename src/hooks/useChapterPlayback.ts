/**
 * 整章听读播放（舞台剧模式的时钟）：一个 <audio>，按逐节时间轴报出「现在读到第几节」。
 * 播完按「重复模式」停下或接下一章（默认停下，D-539）；播放时保持屏幕常亮；锁屏控制条可播放 / 暂停 / 上下章。
 */

import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { BibleBookSpec } from '../data/bibleBooks66';
import { buildCuvChapterAudioUrl, type AskBibleVerseRow } from '../utils/askbibleBridge';
import {
  estimateVerseTimings,
  fetchVerseTimings,
  verseAtTime,
  type VerseTiming,
} from '../utils/verseTimings';
import { claimChapterAudio, type ChapterAudioLease } from '../utils/chapterAudioEngine';
import { setNativeKeepScreenOn } from '../utils/nativeBridge';
import { playbackRepeatMode, playbackSpeed } from '../state/playbackSettings';
import { cancelNextChapterHold, goNextChapterNow, holdThenNextChapter } from '../state/chapterAdvance';

export interface ChapterPlayback {
  playing: boolean;
  /** 音频当前读到的节；未开播或还在报卷名时为 null */
  activeVerse: number | null;
  toggle: () => void;
  seekToVerse: (verse: number) => void;
  /** 某一段经文（起止节）在录音里的时长（秒），未知返回 null */
  spanSeconds: (fromVerse: number, toVerse: number) => number | null;
  /** 当前播放进度在某段经文区间内的归一化比例 [0, 1]，未播放或未知返回 null */
  spanProgress: (fromVerse: number, toVerse: number) => number | null;
}

type WakeLockSentinelLike = { release: () => Promise<void> };

export function useChapterPlayback(
  book: BibleBookSpec,
  chapter: number,
  verses: readonly AskBibleVerseRow[] | null,
  onStepChapter: (delta: number) => void,
): ChapterPlayback {
  const [playing, setPlaying] = useState<boolean>(false);
  const [activeVerse, setActiveVerse] = useState<number | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const leaseRef = useRef<ChapterAudioLease | null>(null);
  const wantPlayRef = useRef<boolean>(false);
  const pendingUrlRef = useRef<string | null>(null);
  const alignedRef = useRef<VerseTiming[] | null>(null);
  const timingsRef = useRef<VerseTiming[] | null>(null);
  const versesRef = useRef(verses);
  versesRef.current = verses;
  const stepRef = useRef(onStepChapter);
  stepRef.current = onStepChapter;
  const lastVerseRef = useRef<number | null>(null);
  const currentSpeed = playbackSpeed.value;
  const currentRepeat = playbackRepeatMode.value;
  const speedRef = useRef(currentSpeed);
  speedRef.current = currentSpeed;
  const repeatRef = useRef(currentRepeat);
  repeatRef.current = currentRepeat;

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = currentSpeed;
    }
  }, [currentSpeed]);

  const resolveTimings = (): VerseTiming[] | null => {
    if (alignedRef.current) return alignedRef.current;
    if (timingsRef.current) return timingsRef.current;
    const audio = audioRef.current;
    const rows = versesRef.current;
    if (!audio || !rows) return null;
    timingsRef.current = estimateVerseTimings(rows, audio.duration);
    return timingsRef.current;
  };

  const ensureAudio = (): HTMLAudioElement => {
    if (audioRef.current) return audioRef.current;
    const lease = claimChapterAudio();
    leaseRef.current = lease;
    const audio = lease.audio;
    audio.preload = 'none';
    const on = { signal: lease.signal };
    // 被经典舞台借走：这里视为停播，下次播放重新借用
    lease.signal.addEventListener('abort', () => {
      if (leaseRef.current === lease) leaseRef.current = null;
      if (audioRef.current === audio) audioRef.current = null;
      wantPlayRef.current = false;
      setPlaying(false);
    });
    audio.addEventListener('timeupdate', () => {
      const timings = resolveTimings();
      const verse = timings ? verseAtTime(timings, audio.currentTime) : null;
      if (verse !== lastVerseRef.current) {
        lastVerseRef.current = verse;
        setActiveVerse(verse);
      }
    }, on);
    audio.addEventListener('loadedmetadata', () => {
      audio.playbackRate = speedRef.current;
    }, on);
    audio.addEventListener('play', () => {
      audio.playbackRate = speedRef.current;
      setPlaying(true);
    }, on);
    audio.addEventListener('pause', () => setPlaying(false), on);
    audio.addEventListener('error', () => {
      wantPlayRef.current = false;
      setPlaying(false);
    }, on);
    audio.addEventListener('ended', () => {
      if (repeatRef.current === 'loop-chapter') {
        audio.currentTime = 0;
        audio.playbackRate = speedRef.current;
        wantPlayRef.current = true;
        void audio.play().catch(() => setPlaying(false));
        return;
      }
      if (repeatRef.current === 'stop-chapter') {
        wantPlayRef.current = false;
        setPlaying(false);
        return;
      }
      // 连播下章：读完先停留、提示下一章去哪，再接下一章（wantPlayRef 保持为 true，换章后继续播）
      holdThenNextChapter(() => stepRef.current(1));
    }, on);
    audio.playbackRate = speedRef.current;
    audioRef.current = audio;
    return audio;
  };

  // 换章：记录音源并取时间轴；未点播放时不预拉 MP3，正在播才切源续播
  useEffect(() => {
    let cancelled = false;
    cancelNextChapterHold();
    alignedRef.current = null;
    timingsRef.current = null;
    lastVerseRef.current = null;
    setActiveVerse(null);

    const url = buildCuvChapterAudioUrl(book.id, chapter);
    pendingUrlRef.current = url;
    if (wantPlayRef.current && url) {
      const audio = ensureAudio();
      audio.pause();
      audio.preload = 'auto';
      if (audio.src !== url) audio.src = url;
      audio.playbackRate = speedRef.current;
      audio.play().catch(() => setPlaying(false));
    } else if (audioRef.current) {
      audioRef.current.pause();
    }
    fetchVerseTimings(book.id, chapter).then((rows) => {
      if (!cancelled) alignedRef.current = rows;
    });
    return () => {
      cancelled = true;
    };
  }, [book.id, chapter]);

  useEffect(() => {
    return () => {
      leaseRef.current?.release();
      leaseRef.current = null;
      audioRef.current = null;
    };
  }, []);

  const toggle = useCallback(() => {
    const audio = ensureAudio();
    const url = pendingUrlRef.current ?? buildCuvChapterAudioUrl(book.id, chapter);
    if (!url) return;
    if (goNextChapterNow()) return;
    if (!audio.paused) {
      wantPlayRef.current = false;
      audio.pause();
      return;
    }
    audio.preload = 'auto';
    if (audio.src !== url) audio.src = url;
    audio.playbackRate = speedRef.current;
    wantPlayRef.current = true;
    audio.play().catch(() => {
      wantPlayRef.current = false;
      setPlaying(false);
    });
  }, [book.id, chapter]);

  const seekToVerse = useCallback((verse: number) => {
    const audio = audioRef.current;
    const timings = resolveTimings();
    const row = timings?.find((t) => t.verse === verse);
    if (!audio || audio.readyState < 1 || !row) return;
    audio.currentTime = row.start + 0.02;
  }, []);

  const spanSeconds = useCallback((fromVerse: number, toVerse: number): number | null => {
    const timings = resolveTimings();
    if (!timings) return null;
    const a = timings.find((t) => t.verse === fromVerse);
    const b = timings.find((t) => t.verse === toVerse);
    return a && b ? Math.max(0, b.end - a.start) : null;
  }, []);

  const spanProgress = useCallback((fromVerse: number, toVerse: number): number | null => {
    const audio = audioRef.current;
    const timings = resolveTimings();
    if (!audio || !timings || audio.paused) return null;
    const a = timings.find((t) => t.verse === fromVerse);
    const b = timings.find((t) => t.verse === toVerse);
    if (!a || !b || b.end <= a.start) return null;
    const p = (audio.currentTime - a.start) / (b.end - a.start);
    return p < 0 ? 0 : p > 1 ? 1 : p;
  }, []);

  // 播放时保持屏幕常亮（原生壳优先调用原生常亮 + 浏览器兜底 WakeLock）
  useEffect(() => {
    setNativeKeepScreenOn(playing);
    if (!playing) return;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    };
    if (!nav.wakeLock) {
      return () => {
        setNativeKeepScreenOn(false);
      };
    }
    let sentinel: WakeLockSentinelLike | null = null;
    let released = false;
    const acquire = () => {
      nav.wakeLock
        ?.request('screen')
        .then((s) => {
          if (released) void s.release();
          else sentinel = s;
        })
        .catch(() => undefined);
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') acquire();
    };
    acquire();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      released = true;
      document.removeEventListener('visibilitychange', onVisible);
      void sentinel?.release().catch(() => undefined);
      setNativeKeepScreenOn(false);
    };
  }, [playing]);

  // 锁屏 / 耳机线控
  useEffect(() => {
    if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: `${book.name} 第 ${chapter} 章`,
      artist: '和合本 · 真人朗读',
    });
    const set = (action: MediaSessionAction, handler: (() => void) | null) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        /* 个别浏览器不支持某些动作 */
      }
    };
    set('play', () => {
      const audio = ensureAudio();
      const url = pendingUrlRef.current ?? buildCuvChapterAudioUrl(book.id, chapter);
      if (!url) return;
      audio.preload = 'auto';
      if (audio.src !== url) audio.src = url;
      audio.playbackRate = speedRef.current;
      wantPlayRef.current = true;
      void audio.play().catch(() => setPlaying(false));
    });
    set('pause', () => {
      wantPlayRef.current = false;
      audioRef.current?.pause();
    });
    set('nexttrack', () => stepRef.current(1));
    set('previoustrack', () => stepRef.current(-1));
    return () => {
      set('play', null);
      set('pause', null);
      set('nexttrack', null);
      set('previoustrack', null);
    };
  }, [book.name, chapter]);

  return { playing, activeVerse, toggle, seekToVerse, spanSeconds, spanProgress };
}
