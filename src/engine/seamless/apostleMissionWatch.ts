/**
 * 盯住 state/apostleMission：第一次有使徒要显示时才加载图层模块（十二使徒数据跟着它一起分包），
 * 之后每次切换都交给 apostleMissionLayer 重画；底图样式重载时（style.load 再次触发）按当前值补画；
 * 地图移除时自动停止。
 */

import type * as maplibregl from 'maplibre-gl';
import { effect } from '@preact/signals';
import { apostleMission } from '../../state/apostleMission';

const wired = new WeakMap<maplibregl.Map, () => void>();

export function watchApostleMission(map: maplibregl.Map, isDisposed: () => boolean): void {
  const existing = wired.get(map);
  if (existing) {
    existing();
    return;
  }
  let layerModule: Promise<typeof import('./apostleMissionLayer')> | null = null;
  let seq = 0;
  const apply = (id: string | null) => {
    if (!id && !layerModule) return;
    layerModule ??= import('./apostleMissionLayer');
    const mine = ++seq;
    void layerModule.then((m) => {
      if (isDisposed() || mine !== seq) return;
      m.showApostleOnMap(map, id);
    });
  };
  const stop = effect(() => apply(apostleMission.value));
  wired.set(map, () => apply(apostleMission.peek()));
  map.once('remove', () => {
    stop();
    wired.delete(map);
  });
}
