/**
 * 场景小人按经文换节走位（D-404）：平时站定不动，只在换节时沿直线走 2–3 秒到经文写的位置，
 * 走完就停，不留逐帧动画循环。走位写在场景元素的 `enterFrom`（上台时从同一个人在上一幕的位置走来）
 * 和 `walk`（从第几节起站到哪里）。
 */
import type { SceneElement } from '../../data/assetLibrary/types';

export const WALK_MS = 2600;

export interface SceneWalkMove {
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  t0: number;
}

/** 这一节该站的位置（排布单位）；没写走位时返回 null，留在原排布点 */
export function walkSpotFor(el: Pick<SceneElement, 'walk'>, verse: number): [number, number] | null {
  let spot: [number, number] | null = null;
  for (const w of el.walk ?? []) {
    if (verse >= w.from) spot = w.at;
  }
  return spot;
}

/** 起步、收步都放慢的走路进度 */
export function walkProgress(move: SceneWalkMove, nowMs: number): number {
  const k = Math.min(1, Math.max(0, (nowMs - move.t0) / WALK_MS));
  return k * k * (3 - 2 * k);
}
