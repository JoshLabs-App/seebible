/**
 * 十二支派分地图层的选中状态：地图上点一块地、或在支派列表里点一行，都写这里；
 * 图层（engine/seamless/tribeOverlayLayer）据此高亮，fly 为 true 时镜头飞过去框住该支派。
 * id 为 null 表示没有选中；'all' 只用于「看全部」的一次飞行，不高亮任何支派。
 * territoryIds 有值时只高亮、框住这几块疆界（分地旅程里玛拿西分河东、河西两站），不带时按整个支派。
 */

import { signal } from '@preact/signals';

export interface TribeFocus {
  id: string | null;
  fly: boolean;
  /** 每次写入递增，同一支派重复点也能再飞一次 */
  seq: number;
  territoryIds?: readonly string[];
}

export const tribeFocus = signal<TribeFocus>({ id: null, fly: false, seq: 0 });

export function focusTribe(id: string | null, fly = false, territoryIds?: readonly string[]): void {
  tribeFocus.value = { id, fly, seq: tribeFocus.value.seq + 1, territoryIds };
}

export function showAllTribes(): void {
  tribeFocus.value = { id: 'all', fly: true, seq: tribeFocus.value.seq + 1 };
}
