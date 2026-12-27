/**
 * 整章音频进度条（100% 对齐 AskBible ReadScripturePlaybackDock）：
 * - 左已播时长 · 中 3px 金色细进度轨（28px 触控区，无浏览器圆滑块） · 右总时长（未就绪显示 —:—，常驻不隐藏）
 */
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { peekChapterAudio } from '../utils/chapterAudioEngine';

function fmt(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const s = Math.floor(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

export function AudioSeekBar() {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState(0);
  const [dur, setDur] = useState(0);
  const [dragFraction, setDragFraction] = useState<number | null>(null);

  useEffect(() => {
    const sync = () => {
      const a = peekChapterAudio();
      const d = a && Number.isFinite(a.duration) && a.duration > 0.05 ? a.duration : 0;
      setDur(d);
      setPos(a && d > 0 ? a.currentTime : 0);
    };
    sync();
    const id = window.setInterval(sync, 220);
    return () => window.clearInterval(id);
  }, []);

  const durOk = dur > 0.05 && Number.isFinite(dur);
  const prog = durOk ? clamp01(pos / dur) : 0;
  const fraction = dragFraction ?? prog;
  const shownSec = dragFraction !== null && durOk ? dragFraction * dur : pos;

  const ratioFromClientX = useCallback((clientX: number): number | null => {
    const el = trackRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return null;
    return clamp01((clientX - rect.left) / rect.width);
  }, []);

  const seekRatio = (r: number) => {
    const a = peekChapterAudio();
    if (a && durOk) {
      a.currentTime = clamp01(r) * dur;
      setPos(a.currentTime);
    }
  };

  return (
    <div className="stage-play-seek">
      <span className="stage-play-seek-time">{fmt(shownSec)}</span>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={durOk ? 0 : -1}
        aria-label="播放进度"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(fraction * 100)}
        className={`stage-dock-slider${durOk ? ' is-ready' : ''}`}
        onPointerDown={(e) => {
          if (!durOk) return;
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            /* ignore */
          }
          const r = ratioFromClientX(e.clientX);
          if (r !== null) setDragFraction(r);
        }}
        onPointerMove={(e) => {
          if (dragFraction === null || !durOk) return;
          const r = ratioFromClientX(e.clientX);
          if (r !== null) setDragFraction(r);
        }}
        onPointerUp={(e) => {
          if (!durOk) return;
          const r = ratioFromClientX(e.clientX) ?? dragFraction;
          setDragFraction(null);
          if (r !== null) seekRatio(r);
        }}
        onPointerCancel={() => setDragFraction(null)}
        onKeyDown={(e) => {
          if (!durOk) return;
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            seekRatio(prog + 0.05);
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            seekRatio(prog - 0.05);
          }
        }}
      >
        <div className="stage-dock-track">
          <div className="stage-dock-fill" style={{ width: `${fraction * 100}%` }} />
        </div>
      </div>

      <span className="stage-play-seek-time is-end">{durOk ? fmt(dur) : '—:—'}</span>
    </div>
  );
}
