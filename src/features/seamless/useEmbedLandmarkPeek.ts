/**
 * 嵌入页按地点（D-542）或按路线（D-548）打开时「先只出底部小条」的判定与小条组件的按需加载。
 * 单独成文件：SeamlessAtlasView 已贴近行数上限。
 */

import type { BibleLandmarkSpec } from '../../data/bibleAllRoutes';
import { getEmbedRouteView } from './embedRouteView';
import { useLazyComponent } from './seamlessHelpers';
import type { ShortPathLanding } from './useSeamlessEffects';

/** embedPeek：嵌入页网址带了 landmark 或 route */
export function useEmbedLandmarkPeek(embedPeek: boolean, mapIsFree: boolean, landing: ShortPathLanding, bookId: string, chapter: number) {
  const view = embedPeek && landing === null ? getEmbedRouteView() : null;
  // 外壳把地图带去别的章（askbible:navigate）后，这条路线就不再是眼前这一章的，收起小条
  const route = view && mapIsFree && (view.chapter === null || (view.bookId === bookId && view.chapter === chapter)) ? view : null;
  const Comp = useLazyComponent(embedPeek && Boolean(landing) && !view, () => import('./EmbedLandmarkPeek').then((m) => m.EmbedLandmarkPeek));
  const RouteComp = useLazyComponent(Boolean(view), () => import('./EmbedRoutePeek').then((m) => m.EmbedRoutePeek));
  /** 还在解析时就先收起顶栏和拉杆，免得闪一下 */
  const on = embedPeek && mapIsFree && Boolean(landing || route);
  const landmark: BibleLandmarkSpec | null = on && landing && landing !== 'pending' ? landing : null;
  return { on, landmark, Comp, route, RouteComp };
}
