import type * as maplibregl from 'maplibre-gl';
import { effect } from '@preact/signals';
import { allRoutesVivid } from '../../state/routeEmphasis';
import { onReadingChapterChange } from './readingChapter';

/**
 * 本章路线醒目、其余细淡（D-399）：先刷新一次路线数据，此后换章或改「全部路线同样醒目」开关时再刷新。
 * 每个地图实例只挂一次，地图销毁时自动取消。
 */
const bound = new WeakSet<maplibregl.Map>();

export function watchRouteEmphasis(map: maplibregl.Map, refresh: () => void): void {
  refresh();
  if (bound.has(map)) return;
  bound.add(map);
  const offReading = onReadingChapterChange(refresh);
  let first = true;
  const offVivid = effect(() => {
    void allRoutesVivid.value;
    if (first) {
      first = false;
      return;
    }
    refresh();
  });
  map.once('remove', () => {
    offReading();
    offVivid();
  });
}
