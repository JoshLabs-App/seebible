/**
 * 分地旅程的换站动作：写 tribeTour 的站号，并写 tribeFocus（带疆界 id），
 * 由图层 engine/seamless/tribeOverlayLayer 高亮该支派并把镜头飞过去。
 */

import { ALLOTMENT_STOPS } from '../data/tribeAllotmentJourney';
import { focusTribe } from './tribeFocus';
import { tribeTour } from './tribeTour';

export function goToTourStop(index: number): void {
  const i = Math.max(0, Math.min(ALLOTMENT_STOPS.length - 1, index));
  const stop = ALLOTMENT_STOPS[i];
  tribeTour.value = { active: true, index: i };
  if (stop.territoryIds.length) focusTribe(stop.tribeId, true, stop.territoryIds);
  else focusTribe('all', true);
}

/** 开始（或从上次的站接着走）；fromStart 为 true 时从第一站重走 */
export function startTribeTour(fromStart = false): void {
  goToTourStop(fromStart ? 0 : tribeTour.value.index);
}

/** 走完最后一站：收起卡片，下次从头开始，地图回到全部支派 */
export function finishTribeTour(): void {
  tribeTour.value = { active: false, index: 0 };
  focusTribe('all', true);
}
