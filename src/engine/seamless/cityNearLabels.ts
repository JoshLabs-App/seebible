import type * as maplibregl from 'maplibre-gl';
import { parseRouteStartRef, type BibleRouteSpec } from '../../data/bibleAllRoutes';
import { getReadingChapter, onReadingChapterChange } from './readingChapter';

/**
 * 城市近景文字规则（D-386，所有城市同一套）
 *
 * 1. 文字压在 3D 之上：3D 自定义层（bible-3d-anchors）最后加入会把地名、路线名画在墙后面，
 *    这里把它之前的全部文字图层（symbol）按原顺序挪到它上面。只改绘制顺序，
 *    点击判定（queryRenderedFeatures / onMapTap）与顺序无关，点建筑弹卡不受影响。
 * 2. 远近都只写本章路线名（rel=1）、已选对比与悬停的路线名，其余全书路线名隐藏（D-399、D-502，细淡底纹路线不写名）。隐藏用 filter 而不是透明度，被藏的名字不再占位也点不到，不挡建筑点击。
 */

export const THREE_LAYER_ID = 'bible-3d-anchors';
export const ROUTE_LABEL_LAYER_ID = 'bible-routes-labels';
/** 与真实比例城市出现档一致（dioramaSiteBuilders 耶路撒冷 minZoom 12.8） */
export const CITY_NEAR_ZOOM = 12.8;

/**
 * 近景路线名只留：已选对比、手指悬停和本章路线（rel=1，路线经文标签含正在读的这一章，见 geoRouteMath）。
 * 以前还放行「经过本章地点、同卷且起始章不晚于本章」的路线（chap=1），约 21 会在湖边写出
 * 「受洗与加利利传道」这类别章路线的灰字；本章路线只认 rel，与远景同一条规则（D-502）。
 */
export function cityNearRouteLabelFilter(_reading: { bookId: string; chapter: number } | null): maplibregl.FilterSpecification {
  return FAR_ROUTE_LABEL_FILTER;
}

/**
 * 远景路线名（D-399）：只写已选对比、手指悬停和本章路线（rel=1）的名字；细淡底纹路线不写名。
 * 用 filter 而不是透明度，藏起来的名字不占位，不把本章路线名挤掉。
 */
export const FAR_ROUTE_LABEL_FILTER: maplibregl.FilterSpecification = [
  'any',
  ['==', ['get', 'isSelected'], 1],
  ['==', ['get', 'isHovered'], 1],
  ['all', ['==', ['get', 'rel'], 1], ['==', ['get', 'hasSelection'], 0]],
];

/** 路线起始书卷章号（写进路线要素属性） */
export function routeStartProps(route: BibleRouteSpec): { startBook: string; startCh: number } {
  const start = parseRouteStartRef(route.bookTag);
  return { startBook: start.bookId, startCh: start.chapter };
}

export function raiseLabelsAboveThree(map: maplibregl.Map): number {
  // getStyle().layers 不含自定义层，必须用 getLayersOrder
  const order = map.getLayersOrder();
  const threeIdx = order.indexOf(THREE_LAYER_ID);
  if (threeIdx < 0) return 0;
  const toRaise = order.slice(0, threeIdx).filter((id) => map.getLayer(id)?.type === 'symbol');
  for (const id of toRaise) map.moveLayer(id);
  return toRaise.length;
}

const bound = new WeakSet<maplibregl.Map>();
const lastKey = new WeakMap<maplibregl.Map, string>();

export function applyCityNearRouteLabels(map: maplibregl.Map): void {
  if (!map.getLayer(ROUTE_LABEL_LAYER_ID)) return;
  const reading = getReadingChapter();
  const near = map.getZoom() >= CITY_NEAR_ZOOM;
  const key = near ? `near:${reading?.bookId ?? ''}:${reading?.chapter ?? 0}` : 'far';
  // 图层重建（换底图）后过滤器会丢，以图层上实际有没有过滤器为准
  if (lastKey.get(map) === key && Boolean(map.getFilter(ROUTE_LABEL_LAYER_ID))) return;
  lastKey.set(map, key);
  map.setFilter(ROUTE_LABEL_LAYER_ID, near ? cityNearRouteLabelFilter(reading) : FAR_ROUTE_LABEL_FILTER);
}

/** 每个地图实例只挂一次：缩放、图层重建、换章都会重算 */
export function bindCityNearRouteLabels(map: maplibregl.Map): void {
  applyCityNearRouteLabels(map);
  if (bound.has(map)) return;
  bound.add(map);
  const sync = () => applyCityNearRouteLabels(map);
  map.on('zoom', sync);
  map.on('styledata', sync);
  const off = onReadingChapterChange(sync);
  map.once('remove', off);
}
