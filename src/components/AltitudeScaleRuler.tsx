/**
 * 地图两侧共用的垂直拉杆（右：远近尺度；左：时代；太空页：宇宙尺度）。
 * 滑块就是一枚胶囊：拖它上下走，胶囊上的字随档位变；最底一档是「家」（现场 / 本章），
 * 轻点胶囊或拉回最底即回家。按住或悬停时列出全部档位，点任一档直达。
 */

import { useEffect, useRef, useState } from 'preact/hooks';
import {
  SCALE_RULER_STOPS,
  type RulerStopSpec,
} from '../data/scaleRulerSpec';
import type { SfIconName } from '../data/sfIconNames';
import { pickLocaleText } from '../i18n';
import { triggerHaptic } from '../utils/nativeBridge';
import { beginRailDrag, getRailDrag, setRailDragSink, type RailDragSink } from './railDragSession';
import { SfIcon } from './SfIcons';

export interface ScaleRulerThumb {
  icon: SfIconName;
  title: string;
  sub?: string;
  /** 按住 / 拖动时胶囊旁的一句短注（如该时代的圣经大事），可不填 */
  note?: string;
  /** 人在最底一档却已离开「家」（拖走了地图等）：胶囊变实色，提示轻点即回 */
  emphasized?: boolean;
  ariaLabel: string;
}

export interface AltitudeScaleRulerProps {
  mode: 'seamless' | 'cosmos' | 'era';
  /** 贴屏幕哪一边，默认右 */
  side?: 'left' | 'right';
  className?: string;
  ariaLabel?: string;
  railAriaLabel?: string;
  stops?: readonly RulerStopSpec[];
  /** 档位是离散的（时代）：松手后胶囊吸到最近一档，方向键一次走一档 */
  snap?: boolean;
  /** 拖动跨画面不断手：手指抓在 body 上，画面交接后由新挂上的拉杆接着拖（见 railDragSession） */
  persistDrag?: boolean;
  /**
   * 胶囊的让位段（0..1）：位置在 (0, 这个值) 之间时，大胶囊停在这个值上不再往下跟，
   * 真实位置由轨道上一枚小圆钮表示，这一段的档位名也不显示——给人物栏让路，不挡人物。0 = 不让位
   */
  thumbKeepOutU?: number;
  /** 胶囊滑块上显示的内容 */
  thumb: ScaleRulerThumb;
  /** 最底「家」一档的 id：轻点胶囊即回这一档；不给则轻点胶囊只展开档位 */
  homeStopId?: string;
  /** 已离开「家」：最底一档的名字常显，随手可点回去 */
  homeAway?: boolean;
  onEngagedChange?: (engaged: boolean) => void;
  /** 0 = 轨道底端，1 = 轨道顶端 */
  valueU: number;
  dark?: boolean;
  readoutTitle: string;
  readoutHint: string;
  onScrubStart?: () => void;
  onScrubU: (u: number) => void;
  onScrubEnd?: (u: number) => void;
  onSelectStop: (stopId: string) => void;
}

/** 档位名按界面语言取：英文界面用 labelEn，没有就用中文名 */
export function rulerStopLabel(stop: { label: string; labelEn?: string }): string {
  return pickLocaleText(stop.labelEn ?? stop.label, stop.label);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function nearestStopIndex(stops: readonly RulerStopSpec[], u: number): number {
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < stops.length; i++) {
    const d = Math.abs(stops[i].u - u);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function AltitudeScaleRuler({
  mode,
  side = 'right',
  className,
  ariaLabel = '时空尺度标尺',
  railAriaLabel = '上下滑动调节视角尺度',
  stops = SCALE_RULER_STOPS,
  snap = false,
  persistDrag = false,
  thumbKeepOutU = 0,
  thumb,
  homeStopId,
  homeAway = false,
  onEngagedChange,
  valueU,
  dark = false,
  readoutTitle,
  readoutHint,
  onScrubStart,
  onScrubU,
  onScrubEnd,
  onSelectStop,
}: AltitudeScaleRulerProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const asideRef = useRef<HTMLElement>(null);
  /** 地面段把自己上下端点的位置记到 :root，太空段照着摆：交接前后胶囊停在手指下同一处 */
  const publishRailSpan = () => {
    if (!persistDrag || mode !== 'seamless' || !asideRef.current) return;
    const cs = getComputedStyle(asideRef.current);
    if (!cs.top.endsWith('px') || !cs.bottom.endsWith('px')) return;
    const root = document.documentElement;
    root.style.setProperty('--scale-rail-top', cs.top);
    root.style.setProperty('--scale-rail-bottom', cs.bottom);
  };
  const hideTimerRef = useRef<number | null>(null);
  const [engaged, setEngaged] = useState(false);
  const [dragging, setDragging] = useState(false);

  const dragStateRef = useRef<{
    pointerId: number | null;
    startY: number;
    moved: boolean;
    lastStopIdx: number;
    lastU: number;
    /** 按下时的位置：抓着胶囊拖时按位移算，手指抓哪儿胶囊就跟哪儿，不跳 */
    startU: number;
    fromThumb: boolean;
    stopId?: string;
  }>({
    pointerId: null,
    startY: 0,
    moved: false,
    lastStopIdx: nearestStopIndex(stops, valueU),
    lastU: valueU,
    startU: valueU,
    fromThumb: false,
  });

  const active = engaged || dragging;
  useEffect(() => {
    onEngagedChange?.(active);
  }, [active, onEngagedChange]);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, []);

  const scheduleIdleCollapse = (delayMs = 1200) => {
    if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => {
      setEngaged(false);
    }, delayMs);
  };

  const keepEngaged = () => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    setEngaged(true);
  };

  const uFromClientY = (clientY: number): number => {
    const el = trackRef.current;
    if (!el) return valueU;
    const rect = el.getBoundingClientRect();
    return clamp01((rect.bottom - clientY) / Math.max(1, rect.height));
  };

  const uFromPointer = (clientY: number): number => {
    const st = dragStateRef.current;
    if (!st.fromThumb) return uFromClientY(clientY);
    const h = Math.max(1, trackRef.current?.getBoundingClientRect().height ?? 1);
    return clamp01(st.startU + (st.startY - clientY) / h);
  };

  const handlePointerDown = (e: PointerEvent) => {
    e.stopPropagation();
    keepEngaged();
    const stopTarget = (e.target as HTMLElement | null)?.closest?.('[data-stop-id]') as
      | HTMLElement
      | null;
    const stopId = stopTarget?.dataset?.stopId;
    const fromThumb = Boolean((e.target as HTMLElement | null)?.closest?.('.scale-ruler-thumb, .scale-ruler-knob'));
    const u = fromThumb ? clamp01(valueU) : uFromClientY(e.clientY);
    if (persistDrag) {
      publishRailSpan();
      beginRailDrag(e, u, fromThumb);
    } else {
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // ignore if synthetic event
      }
    }
    dragStateRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      moved: false,
      lastStopIdx: nearestStopIndex(stops, u),
      lastU: u,
      startU: u,
      fromThumb,
      stopId,
    };
  };

  const handlePointerMove = (e: PointerEvent) => {
    const st = dragStateRef.current;
    if (st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dy = Math.abs(e.clientY - st.startY);
    if (!st.moved && dy >= 5) {
      st.moved = true;
      const live = getRailDrag();
      if (live && live.pointerId === st.pointerId) live.moved = true;
      setDragging(true);
      onScrubStart?.();
    }
    if (!st.moved) return;
    const u = uFromPointer(e.clientY);
    st.lastU = u;
    const idx = nearestStopIndex(stops, u);
    if (idx !== st.lastStopIdx) {
      st.lastStopIdx = idx;
      triggerHaptic('selection');
    }
    onScrubU(u);
  };

  const finishPointer = (e: PointerEvent, cancelled: boolean) => {
    const st = dragStateRef.current;
    if (st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    st.pointerId = null;
    const target = e.currentTarget as HTMLElement | null;
    if (!persistDrag && target?.hasPointerCapture?.(e.pointerId)) {
      try {
        target.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    if (st.moved) {
      setDragging(false);
      if (!cancelled) onScrubEnd?.(st.lastU);
      scheduleIdleCollapse(1100);
      return;
    }
    setDragging(false);
    if (!cancelled) {
      const explicitStop = st.fromThumb ? homeStopId : st.stopId;
      if (st.fromThumb && !explicitStop) {
        // 没有「家」的标尺（太空页）：轻点胶囊只展开档位
      } else if (explicitStop) {
        triggerHaptic('selection');
        onSelectStop(explicitStop);
      } else {
        const u = uFromClientY(e.clientY);
        const idx = nearestStopIndex(stops, u);
        triggerHaptic('selection');
        if (stops[idx] && Math.abs(stops[idx].u - u) <= 0.1) {
          onSelectStop(stops[idx].id);
        } else {
          onScrubStart?.();
          onScrubU(u);
          onScrubEnd?.(u);
        }
      }
    }
    scheduleIdleCollapse(1400);
  };

  // 跨画面拖动：把自己登记成当前收拖动的拉杆；挂上时若手指还按着（上一套画面刚交接过来），接着拖
  const sinkRef = useRef<RailDragSink>({ move: handlePointerMove, finish: finishPointer });
  sinkRef.current = { move: handlePointerMove, finish: finishPointer };
  useEffect(() => {
    if (!persistDrag) return;
    const sink: RailDragSink = {
      move: (e) => sinkRef.current.move(e),
      finish: (e, cancelled) => sinkRef.current.finish(e, cancelled),
    };
    setRailDragSink(sink);
    publishRailSpan();
    const live = getRailDrag();
    if (live && live.moved) {
      dragStateRef.current = {
        pointerId: live.pointerId,
        startY: live.startY,
        moved: true,
        lastStopIdx: nearestStopIndex(stops, live.startU),
        lastU: live.startU,
        startU: live.startU,
        fromThumb: live.fromThumb,
      };
      keepEngaged();
      setDragging(true);
      onScrubStart?.();
      const st = dragStateRef.current;
      const h = Math.max(1, trackRef.current?.getBoundingClientRect().height ?? 1);
      const u = st.fromThumb ? clamp01(st.startU + (st.startY - live.lastY) / h) : uFromClientY(live.lastY);
      st.lastU = u;
      st.lastStopIdx = nearestStopIndex(stops, u);
      onScrubU(u);
    }
    return () => setRailDragSink(null, sink);
    // 只在挂载 / 卸载时登记一次；回调经 sinkRef 始终取最新
  }, [persistDrag]);

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown' && e.key !== 'Home') return;
    e.preventDefault();
    e.stopPropagation();
    keepEngaged();
    scheduleIdleCollapse(1400);
    if (e.key === 'Home') {
      if (homeStopId) onSelectStop(homeStopId);
      return;
    }
    if (snap) {
      const cur = nearestStopIndex(stops, clamp01(valueU));
      const nextStop = stops[Math.max(0, Math.min(stops.length - 1, cur + (e.key === 'ArrowUp' ? 1 : -1)))];
      if (nextStop && nextStop !== stops[cur]) onSelectStop(nextStop.id);
      return;
    }
    const step = e.key === 'ArrowUp' ? 0.06 : -0.06;
    const next = clamp01(valueU + step);
    onScrubStart?.();
    onScrubU(next);
    onScrubEnd?.(next);
  };

  const clampedU = clamp01(valueU);
  const thumbPct = (clampedU * 100).toFixed(2);
  // 让位段里：大胶囊停在让位段上沿，小圆钮留在真实位置
  const parked = thumbKeepOutU > 0 && clampedU > 0.004 && clampedU < thumbKeepOutU;
  const pillPct = parked ? (thumbKeepOutU * 100).toFixed(2) : thumbPct;
  const activeStopIdx = nearestStopIndex(stops, clampedU);

  return (
    <aside
      ref={asideRef}
      className={`scale-ruler${className ? ` ${className}` : ''}${dark ? ' is-dark' : ''}${engaged ? ' is-engaged' : ''}${dragging ? ' is-dragging' : ''}${snap ? ' is-snap' : ''}`}
      data-mode={mode}
      data-side={side}
      data-readout={readoutTitle}
      aria-label={ariaLabel}
      onMouseEnter={keepEngaged}
      onMouseLeave={() => {
        if (dragStateRef.current.pointerId === null) scheduleIdleCollapse(450);
      }}
    >
      <div
        className="scale-ruler-rail"
        role="slider"
        tabIndex={0}
        aria-label={railAriaLabel}
        aria-orientation="vertical"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clampedU * 100)}
        aria-valuetext={`${readoutTitle} · ${readoutHint}`}
        onPointerDown={handlePointerDown}
        onPointerMove={persistDrag ? undefined : handlePointerMove}
        onPointerUp={persistDrag ? undefined : (e) => finishPointer(e, false)}
        onPointerCancel={persistDrag ? undefined : (e) => finishPointer(e, true)}
        onKeyDown={handleKeyDown}
      >
        {/* 轨道上下各缩进半个胶囊：胶囊中心走完全程时，整枚胶囊始终留在标尺范围内，最底一档正好落在原来底角按钮的位置 */}
        <div ref={trackRef} className="scale-ruler-track">
          <div className="scale-ruler-line" aria-hidden="true">
            <div className="scale-ruler-fill" style={{ height: `${thumbPct}%` }} />
          </div>

          {stops.map((stop, idx) => {
            const isNearest = idx === activeStopIdx;
            const isHome = stop.id === homeStopId;
            const inKeepOut = thumbKeepOutU > 0 && stop.u > 0.004 && stop.u < thumbKeepOutU;
            const accentCls =
              stop.accent === 'cosmos' ? ' is-cosmos' : stop.accent === 'earth' ? ' is-earth' : '';
            return (
              <button
                key={stop.id}
                type="button"
                data-stop-id={stop.id}
                tabIndex={-1}
                className={`scale-ruler-stop${isNearest ? ' is-near' : ''}${isHome ? ' is-home' : ''}${isHome && homeAway && !isNearest ? ' is-pinned' : ''}${inKeepOut ? ' is-keepout' : ''}${accentCls}`}
                style={{ bottom: `${(stop.u * 100).toFixed(2)}%` }}
                aria-label={`切换到${rulerStopLabel(stop)}：${stop.hint}`}
              >
                <span className="scale-ruler-stop-label">
                  {rulerStopLabel(stop)}
                  {stop.detail && <span className="scale-ruler-stop-detail">{stop.detail}</span>}
                </span>
                <span className="scale-ruler-stop-tick" aria-hidden="true" />
              </button>
            );
          })}

          {parked && <span className="scale-ruler-knob" style={{ bottom: `${thumbPct}%` }} aria-hidden="true" />}

          <button
            type="button"
            tabIndex={-1}
            className={`scale-ruler-thumb${thumb.emphasized ? ' is-emphasized' : ''}${parked ? ' is-parked' : ''}`}
            style={{ bottom: `${pillPct}%` }}
            aria-label={thumb.ariaLabel}
            title={thumb.ariaLabel}
          >
            <span className="scale-ruler-thumb-icon" aria-hidden="true">
              <SfIcon name={thumb.icon} size={17} filled />
            </span>
            <span className="scale-ruler-thumb-copy">
              <span className="scale-ruler-thumb-title">{thumb.title}</span>
              {thumb.sub && <span className="scale-ruler-thumb-sub">{thumb.sub}</span>}
            </span>
            {thumb.note && <span className="scale-ruler-thumb-note">{thumb.note}</span>}
          </button>
        </div>
      </div>
    </aside>
  );
}
