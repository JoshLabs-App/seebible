/**
 * 十二支派「分地」旅程的进度：是否正在走、走到第几站。
 * 这里只放状态（很小，主页面也读它来让出底部卡位）；换站、开始、走完见 ./tribeTourActions（随支派列表懒加载）。
 * 关掉旅程只收起卡片、保留站号，下次可以从这一站接着走。
 */

import { signal } from '@preact/signals';
import { focusTribe } from './tribeFocus';

export interface TribeTourState {
  active: boolean;
  index: number;
}

export const tribeTour = signal<TribeTourState>({ active: false, index: 0 });

export function endTribeTour(): void {
  if (!tribeTour.value.active) return;
  tribeTour.value = { ...tribeTour.value, active: false };
  focusTribe(null);
}
