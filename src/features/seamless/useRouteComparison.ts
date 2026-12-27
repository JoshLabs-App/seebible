/**
 * 无缝地图多路线并轨对比状态（最多 4 条同屏对比 + 经典预设 + 整体取景）。
 * 单选沿用 selectedRouteId（= 第一条），原有调用不用改；多选时引擎按槽位着对比色。
 */

import { useEffect, useState } from 'preact/hooks';
import type { MutableRef } from 'preact/hooks';
import { BIBLE_ROUTE_BY_ID, MAX_COMPARE_ROUTES, type BibleRouteSpec } from '../../data/bibleAllRoutes';
import type { RouteComparePreset } from '../../data/routeComparePresets';
import type { SeamlessAtlasEngine } from '../../engine/SeamlessAtlasEngine';

export function useRouteComparison(
  engineRef: MutableRef<SeamlessAtlasEngine | null>,
  /** 去地图看：切到旅程页地图视图 */
  showOnMap: () => void,
) {
  const [selectedRouteIds, setSelectedRouteIds] = useState<string[]>([]);

  useEffect(() => {
    engineRef.current?.setSelectedRoutes(selectedRouteIds);
  }, [selectedRouteIds]);

  const fitOnMap = (ids: readonly string[]) => {
    const routes = ids.map((id) => BIBLE_ROUTE_BY_ID.get(id)).filter(Boolean) as BibleRouteSpec[];
    if (routes.length === 0) return;
    showOnMap();
    engineRef.current?.flyToRoutesOverview(routes);
  };

  return {
    selectedRouteId: selectedRouteIds[0] ?? null,
    selectedRouteIds,
    setSelectedRouteId: (id: string | null) => setSelectedRouteIds(id ? [id] : []),
    toggleCompareRoute: (route: BibleRouteSpec) =>
      setSelectedRouteIds((prev) =>
        prev.includes(route.id) ? prev.filter((id) => id !== route.id) : [...prev, route.id].slice(-MAX_COMPARE_ROUTES),
      ),
    applyComparePreset: (preset: RouteComparePreset) => {
      const ids = preset.routeIds.slice(0, MAX_COMPARE_ROUTES);
      setSelectedRouteIds(ids);
      fitOnMap(ids);
    },
    fitCompareOnMap: () => fitOnMap(selectedRouteIds),
    clearCompareRoutes: () => setSelectedRouteIds([]),
  };
}
