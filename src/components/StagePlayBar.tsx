import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { useDismissOnOutsideTap } from '../hooks/useDismissOnOutsideTap';
/**
 * 全局统一读经播放坞（100% 对齐 AskBible ReadScripturePlaybackDock + ScriptureDockNowPlaying + D-320/D-322）：
 *
 * - 独立悬浮胶囊（宽 min(100%, 400px)，圆角 26px，羊皮纸暖米色 / 深色木褐底）：
 *   1. 顶行：「书卷 章 · 第 N 节」+ 设置变更金点；
 *   2. 进度行：左已播时长 · 中 3px 金色细进度轨（无圆滑块） · 右总时长；
 *   3. 传输行：左 目录键(book-open) | 中 上一章 · 48px 圆形播放/暂停 · 下一章 | 右 调节键(sliders) 弹出倍速/重复/字幕小浮卡。
 * - 经文字幕独立于播放坞（ScriptureMapCaption），切页面播放坞永不变形。
 */

import type { BibleLandmarkSpec } from '../data/bibleAllRoutes';
import type { BibleBookSpec } from '../data/bibleBooks66';
import {
  dockCaptionEnabled,
  PLAYBACK_SPEED_OPTIONS,
  type PlaybackRepeatMode,
  DEFAULT_REPEAT_MODE,
  playbackRepeatMode,
  playbackSpeed,
  scriptureFontScaleIndex,
  setDockCaptionEnabled,
  setPlaybackRepeatMode,
  setPlaybackSpeed,
} from '../state/playbackSettings';
import type { AskBibleVerseRow } from '../utils/askbibleBridge';
import { triggerHaptic } from '../utils/nativeBridge';
import { AudioSeekBar } from './AudioSeekBar';
import { renderVerseWithPlaces } from './ScriptureAtlasDrawer';
import { SfIcon } from './SfIcons';

const REPEAT_CYCLE: readonly PlaybackRepeatMode[] = ['stop-chapter', 'loop-chapter', 'next'];
const REPEAT_LABELS: Record<PlaybackRepeatMode, string> = {
  'stop-chapter': '不重复',
  'loop-chapter': '本章',
  next: '顺序连播',
};

interface StagePlayBarProps {
  book: BibleBookSpec;
  chapter: number;
  verseNo: number | null;
  verseText: string | null;
  loading: boolean;
  loadFailed: boolean;
  playing: boolean;
  onTogglePlay: () => void;
  onStepChapter?: (delta: number) => void;
  onOpenPicker: () => void;
  onOpenText?: () => void;
  textExpanded?: boolean;
  onToggleTextExpanded?: () => void;
  verses?: readonly AskBibleVerseRow[] | null;
  activeVerseNo?: number;
  onPickVerse?: (verse: number) => void;
  onScrollVerse?: (verse: number) => void;
  onJumpToLandmark?: (lm: BibleLandmarkSpec) => void;
  takenOver: boolean;
  onResumeDirector: () => void;
  cosmicDark?: boolean;
  verseStepper?: {
    current: number;
    total: number;
    onStepVerse: (nextVerse: number) => void;
  } | null;
  overText?: boolean;
  inline?: boolean;
  hideDock?: boolean;
  topSlot?: ComponentChildren;
}

export function StagePlayBar({
  book,
  chapter,
  verseNo,
  verseText,
  loading,
  loadFailed,
  playing,
  onTogglePlay,
  onStepChapter,
  onOpenPicker,
  onOpenText,
  textExpanded = false,
  onToggleTextExpanded,
  verses = null,
  activeVerseNo = 1,
  onPickVerse,
  onScrollVerse,
  onJumpToLandmark,
  takenOver,
  onResumeDirector,
  cosmicDark = false,
  overText = false,
  inline = false,
  hideDock = false,
  topSlot,
}: StagePlayBarProps) {
  const versesRef = useRef<HTMLDivElement | null>(null);
  const captionCardRef = useRef<HTMLDivElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  const dockRef = useRef<HTMLElement | null>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const autoScrollUntilRef = useRef<number>(0);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const fontScale = scriptureFontScaleIndex.value;
  const speed = playbackSpeed.value;
  const repeat = playbackRepeatMode.value;
  const captionOn = dockCaptionEnabled.value;
  const settingsDirty = speed !== 1 || repeat !== DEFAULT_REPEAT_MODE || !captionOn;

  useEffect(() => {
    if (!settingsOpen) return;
    const onDown = (e: PointerEvent) => {
      const el = popRef.current;
      if (!el || el.contains(e.target as Node)) return;
      if ((e.target as Element | null)?.closest?.('[data-dock-settings-toggle]')) return;
      setSettingsOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [settingsOpen]);

  useEffect(() => {
    if (!textExpanded) return;
    const target = versesRef.current?.querySelector<HTMLElement>(`[data-verse="${activeVerseNo}"]`);
    if (!target) return;
    autoScrollUntilRef.current = performance.now() + 700;
    target.scrollIntoView({ block: 'center', behavior: playing ? 'smooth' : 'auto' });
  }, [textExpanded, activeVerseNo, playing, book.id, chapter]);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current !== null) window.clearTimeout(scrollTimerRef.current);
    };
  }, []);

  // 底角「人物」「现场」胶囊贴着播放坞上沿，与播放坞到底栏同一个间距：把播放坞实测高度写成 --stage-play-h
  const measureDock = !hideDock && !inline && !overText;
  useEffect(() => {
    const el = dockRef.current;
    const root = document.documentElement;
    if (!measureDock || !el || typeof ResizeObserver === 'undefined') return;
    const apply = () => root.style.setProperty('--stage-play-h', `${Math.round(el.offsetHeight)}px`);
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty('--stage-play-h');
    };
  }, [measureDock]);

  const handleVersesScroll = () => {
    if (!onScrollVerse || playing || performance.now() < autoScrollUntilRef.current) return;
    if (!verses || verses.length === 0 || !versesRef.current) return;
    if (scrollTimerRef.current !== null) window.clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = window.setTimeout(() => {
      const box = versesRef.current;
      if (!box) return;
      const rect = box.getBoundingClientRect();
      const focusY = rect.top + rect.height * 0.38;
      let bestVerse = activeVerseNo;
      let bestDist = Infinity;
      box.querySelectorAll<HTMLElement>('[data-verse]').forEach((node) => {
        const nr = node.getBoundingClientRect();
        const dist = Math.abs(nr.top + nr.height * 0.5 - focusY);
        if (dist < bestDist) {
          bestDist = dist;
          const parsed = Number.parseInt(node.dataset.verse ?? '1', 10);
          if (Number.isInteger(parsed)) bestVerse = parsed;
        }
      });
      onScrollVerse(bestVerse);
    }, 90);
  };

  const handleToggleExpand = () => {
    triggerHaptic('light');
    if (onToggleTextExpanded) onToggleTextExpanded();
    else onOpenText?.();
  };

  useDismissOnOutsideTap(captionCardRef, !overText && !inline && textExpanded, handleToggleExpand, {
    ignoreSelector: '.stage-map-caption, [data-dock-settings-toggle], .stage-dock-pop',
  });

  const cycleSpeed = () => {
    triggerHaptic('selection');
    const idx = PLAYBACK_SPEED_OPTIONS.indexOf(speed);
    const next = PLAYBACK_SPEED_OPTIONS[(idx + 1) % PLAYBACK_SPEED_OPTIONS.length];
    setPlaybackSpeed(next);
  };

  const cycleRepeat = () => {
    triggerHaptic('selection');
    const idx = REPEAT_CYCLE.indexOf(repeat);
    const next = REPEAT_CYCLE[(idx + 1) % REPEAT_CYCLE.length];
    setPlaybackRepeatMode(next);
  };

  const showCaptionArea = !overText && !inline && (textExpanded || (captionOn && Boolean(verseText || loading)));

  return (
    <>
      {/* 独立于底部播放坞的顶部无框天际柔雾经文字幕（方案 1：去方框与投影，天际柔雾自然化开，底部播放坞永不变形） */}
      {showCaptionArea && !textExpanded && (
        <div
          className={`stage-caption-top-mist${cosmicDark ? ' is-cosmic' : ''}`}
          aria-hidden="true"
        />
      )}
      {showCaptionArea && (
        <div
          className={`stage-caption-top-wrap${cosmicDark ? ' is-cosmic' : ''}`}
          aria-live="polite"
        >
          <div ref={captionCardRef} className="stage-caption-card" data-font-scale={fontScale}>
            {textExpanded ? (
              <>
                <div className="stage-caption-sheet-head">
                  <span>
                    {book.name} 第 {chapter} 章
                  </span>
                  <button
                    type="button"
                    className="stage-caption-close"
                    aria-label="收起整章经文"
                    onClick={handleToggleExpand}
                  >
                    <SfIcon name="chevron-up" size={20} />
                  </button>
                </div>
                <div
                  ref={versesRef}
                  className="stage-play-verses"
                  onScroll={handleVersesScroll}
                  aria-label={`${book.name} 第 ${chapter} 章经文`}
                >
                  {loading ? (
                    <p className="stage-play-subtitle-hint">正在取经文</p>
                  ) : loadFailed || !verses || verses.length === 0 ? (
                    <p className="stage-play-subtitle-hint">暂时取不到经文，可先听读</p>
                  ) : (
                    verses.map((row) => {
                      const isActive = row.verse === activeVerseNo;
                      return (
                        <p
                          key={row.verse}
                          data-verse={row.verse}
                          className={`stage-play-verse-row${isActive ? ' is-active' : ''}`}
                          onClick={() => {
                            triggerHaptic('selection');
                            onPickVerse?.(row.verse);
                          }}
                        >
                          <span className="stage-play-subtitle-num">{row.verse}</span>
                          {onJumpToLandmark
                            ? renderVerseWithPlaces(row.text, (lm) => onJumpToLandmark(lm))
                            : row.text}
                        </p>
                      );
                    })
                  )}
                </div>
              </>
            ) : (
              <button
                type="button"
                className="stage-map-caption"
                onClick={onToggleTextExpanded ? handleToggleExpand : undefined}
                aria-label="点按展开整章经文"
              >
                <span className="stage-map-caption-text">
                  {loading ? (
                    <span className="stage-play-subtitle-hint">正在取经文…</span>
                  ) : verseText ? (
                    <>
                      <span className="stage-play-subtitle-num">{verseNo}</span>
                      <span>{verseText}</span>
                    </>
                  ) : null}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {(!hideDock || Boolean(topSlot)) && (
      <section
        ref={dockRef}
        className={`stage-play${overText ? ' is-over-text' : ''}${inline ? ' is-inline' : ''}`}
        aria-label="圣经听读播放坞"
      >
        {topSlot}

        {/* AskBible 同款全局唯一读经播放坞（ReadScripturePlaybackDock） */}
        {!hideDock && <div className="stage-play-card">
          <AudioSeekBar />

          <div className="stage-play-controls">
            <button
              type="button"
              className="stage-dock-icon"
              aria-label={`${book.name} 第 ${chapter} 章，点按选择书卷与章`}
              title="选择书卷与章"
              onClick={() => {
                triggerHaptic('selection');
                onOpenPicker();
              }}
            >
              <SfIcon name="book-open" size={22} />
            </button>

            <button
              type="button"
              className="stage-dock-icon"
              disabled={!onStepChapter}
              aria-label="上一章"
              onClick={() => {
                triggerHaptic('selection');
                onStepChapter?.(-1);
              }}
            >
              <SfIcon name="backward-end" size={26} />
            </button>

            <button
              type="button"
              className={`stage-dock-play ${playing ? 'is-playing' : 'is-paused'}`}
              aria-label={playing ? '暂停' : '播放'}
              aria-pressed={playing}
              onClick={() => {
                triggerHaptic('light');
                onTogglePlay();
              }}
            >
              <SfIcon name={playing ? 'pause' : 'play'} size={24} />
            </button>

            <button
              type="button"
              className="stage-dock-icon"
              disabled={!onStepChapter}
              aria-label="下一章"
              onClick={() => {
                triggerHaptic('selection');
                onStepChapter?.(1);
              }}
            >
              <SfIcon name="forward-end" size={26} />
            </button>

            <button
              type="button"
              data-dock-settings-toggle
              className={`stage-dock-icon${settingsOpen || settingsDirty ? ' is-on' : ''}`}
              aria-label="播放设置"
              aria-expanded={settingsOpen}
              onClick={() => {
                triggerHaptic('selection');
                setSettingsOpen((v) => !v);
              }}
            >
              <SfIcon name="sliders" size={22} />
            </button>
          </div>

          {settingsOpen && (
            <div ref={popRef} className="stage-dock-pop" role="dialog" aria-label="播放设置">
              <button type="button" className="stage-dock-pop-row" onClick={cycleSpeed}>
                <span>倍速</span>
                <b className={speed !== 1 ? 'is-active' : undefined}>{speed}x</b>
              </button>

              <button type="button" className="stage-dock-pop-row" onClick={cycleRepeat}>
                <span>重复</span>
                <b className={repeat !== DEFAULT_REPEAT_MODE ? 'is-active' : undefined}>{REPEAT_LABELS[repeat]}</b>
              </button>

              <button
                type="button"
                className="stage-dock-pop-row"
                role="switch"
                aria-checked={captionOn}
                onClick={() => {
                  triggerHaptic('selection');
                  setDockCaptionEnabled(!captionOn);
                }}
              >
                <span>地图字幕</span>
                <b className={!captionOn ? 'is-active' : undefined}>{captionOn ? '开' : '关'}</b>
              </button>

              {(onToggleTextExpanded || onOpenText) && !overText && (
                <button
                  type="button"
                  className="stage-dock-pop-row"
                  onClick={() => {
                    setSettingsOpen(false);
                    handleToggleExpand();
                  }}
                >
                  <span>整章经文</span>
                  <b className={textExpanded ? 'is-active' : undefined}>{textExpanded ? '收起' : '展开'}</b>
                </button>
              )}

              {takenOver && (
                <button
                  type="button"
                  className="stage-dock-pop-row"
                  onClick={() => {
                    triggerHaptic('light');
                    setSettingsOpen(false);
                    onResumeDirector();
                  }}
                >
                  <span>视角</span>
                  <b className="is-active">还原视角</b>
                </button>
              )}
            </div>
          )}
        </div>}
      </section>
      )}
    </>
  );
}
