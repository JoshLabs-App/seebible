/**
 * 经典路线多选对比预设组 & 地标反查途经路线（纯数据，零引擎/UI 依赖）
 */

import {
  ALL_BIBLE_ROUTES,
  type BibleLandmarkSpec,
  type BibleRouteSpec,
} from './bibleAllRoutes';

export { MAX_COMPARE_ROUTES } from './bibleAllRoutes';

export interface RouteComparePreset {
  id: string;
  label: string;
  subtitle: string;
  routeIds: readonly string[];
}

export const ROUTE_COMPARE_PRESETS: readonly RouteComparePreset[] = [
  {
    id: 'three_egypt',
    label: '三次下埃及',
    subtitle: '亚伯拉罕 · 约瑟 · 圣家',
    routeIds: ['route_abraham_egypt', 'route_joseph_egypt', 'route_jesus_nativity_egypt'],
  },
  {
    id: 'patriarchs_ridge',
    label: '列祖山脊往返',
    subtitle: '亚伯拉罕入迦南 · 雅各哈兰往返',
    routeIds: ['route_abraham_call', 'route_jacob_odyssey'],
  },
  {
    id: 'exodus_conquest',
    label: '出埃及与进迦南',
    subtitle: '出埃及 · 旷野四十年 · 约书亚进迦南',
    routeIds: ['route_exodus_sinai', 'route_wilderness_40y', 'route_joshua_conquest'],
  },
  {
    id: 'paul_missions',
    label: '保罗三次宣教',
    subtitle: '一宣 · 二宣 · 三宣对比',
    routeIds: ['route_paul_journey_1', 'route_paul_journey_2', 'route_paul_journey_3'],
  },
  {
    id: 'gospel_ministry',
    label: '耶稣生平行程',
    subtitle: '加利利 · 北境变像 · 耶路撒冷受难',
    routeIds: [
      'route_jesus_galilee_ministry',
      'route_jesus_north_transfiguration',
      'route_jesus_passion_ascension',
    ],
  },
];

const LANDMARK_HIT_RADIUS_SQ = 0.16 * 0.16;

/**
 * 查找经过指定地标的路线：优先精确 spotIds 命中，同时兼容跨时代同地不同 ID，按 order 升序去重。
 */
export function findRoutesForLandmark(landmark: BibleLandmarkSpec): BibleRouteSpec[] {
  const exact: BibleRouteSpec[] = [];
  const near: BibleRouteSpec[] = [];

  for (const route of ALL_BIBLE_ROUTES) {
    if (route.spotIds.includes(landmark.id)) {
      exact.push(route);
      continue;
    }
    const isNear = route.wayPoints.some(([lat, lon]) => {
      const dLat = lat - landmark.lat;
      const dLon = lon - landmark.lon;
      return dLat * dLat + dLon * dLon <= LANDMARK_HIT_RADIUS_SQ;
    });
    if (isNear) near.push(route);
  }

  exact.sort((a, b) => a.order - b.order);
  near.sort((a, b) => a.order - b.order);
  return [...exact, ...near];
}
