/**
 * 浮动信息卡「点击屏幕其他地方自动关闭」通用 Hook：
 * - 用 pointerdown + pointerup 捕获阶段识别轻量点击（兼容移动端 MapLibre canvas 吞掉 click 的情况）
 * - 拖拽超过 10px 或双指手势（缩放/旋转地图）不误关
 * - 若地图同时点中了另一个地标/路线/人物，引擎回调会调用 markOutsideTapHandled()，避免闪关
 */

import type { RefObject } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

let lastHandledAt = 0;

/** 标记本次点击已切换至新地标/路线/人物，外部关闭延迟检查将跳过本次 */
export function markOutsideTapHandled(): void {
  lastHandledAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
}

/** 从浮卡里打开的整页浮层（博物馆照片瀑布流，D-385）挂在 #app 顶层，在里面点不算点卡外 */
const STACKED_PAGE_SELECTOR = '[data-stacked-page]';

function isTargetMatched(target: EventTarget | null, selector?: string): boolean {
  if (!target || !(target instanceof Element)) return false;
  if (target.closest(STACKED_PAGE_SELECTOR)) return true;
  if (!selector) return false;
  return Boolean(target.closest(selector));
}

export interface OutsideTapDismissOptions {
  /** 命中的节点（如其它触发按钮或地图锚点）不触发外部关闭 */
  ignoreSelector?: string;
}

export function useDismissOnOutsideTap(
  ref: RefObject<HTMLElement>,
  enabled: boolean,
  onDismiss: () => void,
  options?: OutsideTapDismissOptions,
): void {
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const ignoreSelector = options?.ignoreSelector;

  useEffect(() => {
    if (!enabled || typeof document === 'undefined') return;

    const activePointers = new Set<number>();
    let downId: number | null = null;
    let downX = 0;
    let downY = 0;
    let moved = false;
    let downInside = false;
    let downIgnored = false;
    let timer: number | null = null;

    const clearTimer = () => {
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
    };

    const resetGesture = () => {
      downId = null;
      moved = false;
      downInside = false;
      downIgnored = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      activePointers.add(e.pointerId);
      if (activePointers.size > 1) {
        moved = true;
        return;
      }
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      clearTimer();
      const el = ref.current;
      const target = e.target as Node | null;
      downId = e.pointerId;
      downX = e.clientX;
      downY = e.clientY;
      moved = false;
      downInside = Boolean(el && target && el.contains(target));
      downIgnored = isTargetMatched(e.target, ignoreSelector);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (downId !== e.pointerId || moved) return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 10) {
        moved = true;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (downId !== e.pointerId) return;
      const shouldSkip = moved || downInside || downIgnored;
      resetGesture();
      if (shouldSkip) return;

      const el = ref.current;
      const upTarget = e.target as Node | null;
      if (el && upTarget && el.contains(upTarget)) return;
      if (isTargetMatched(e.target, ignoreSelector)) return;

      const tapStamp = typeof performance !== 'undefined' ? performance.now() : Date.now();
      clearTimer();
      timer = window.setTimeout(() => {
        timer = null;
        if (lastHandledAt >= tapStamp - 20) return;
        onDismissRef.current();
      }, 50);
    };

    const onPointerCancel = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (downId === e.pointerId) resetGesture();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector(STACKED_PAGE_SELECTOR)) onDismissRef.current();
    };

    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('pointermove', onPointerMove, true);
    document.addEventListener('pointerup', onPointerUp, true);
    document.addEventListener('pointercancel', onPointerCancel, true);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      clearTimer();
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('pointermove', onPointerMove, true);
      document.removeEventListener('pointerup', onPointerUp, true);
      document.removeEventListener('pointercancel', onPointerCancel, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [enabled, ignoreSelector, ref]);
}
