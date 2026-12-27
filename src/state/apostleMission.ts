/**
 * 博物馆「十二使徒」专辑在地图上显示哪一位使徒的传道区域。
 * 写入方：features/seamless 在「去地图看」的现场聚焦条属于使徒专辑时写入，聚焦条关掉就清空；
 * 读取方：engine/seamless/apostleMissionWatch 据此按需加载图层、画出该使徒的区域与地点。
 */

import { signal } from '@preact/signals';

/** 博物馆里专辑的 id，与城市展馆 id 并列（聚焦条「回博物馆」时据此回到专辑） */
export const APOSTLES_ALBUM_ID = 'apostles';

export const apostleMission = signal<string | null>(null);

export function setApostleMission(id: string | null): void {
  if (apostleMission.value !== id) apostleMission.value = id;
}
