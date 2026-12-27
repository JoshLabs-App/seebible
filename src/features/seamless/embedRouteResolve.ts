/**
 * 嵌入页按路线取景（D-548）的解析：route 参数认两种已有的标识——
 * ① 命名路线 id（`ALL_BIBLE_ROUTES[].id`，如 route_paul_journey_2）：框住整条路线，book / ch 那一章的行程高亮；
 * ② 行程 id（`public/data/packs/journey-transitions.json` 的 `entries[].id`，如 gen_12_00）：
 *    高亮它所在那一章的全部行程；那一章有命名路线就连整条一起框住，没有就只框本章这几段。
 * 两种都认不出来返回 null，由调用方落回那一章平常的嵌入地图。
 */

import { ALL_BIBLE_ROUTES, BIBLE_LANDMARK_BY_ID, BIBLE_ROUTE_BY_ID, warmFullBibleRoutes } from '../../data/bibleAllRoutes';
import { BIBLE_BOOKS_66 } from '../../data/bibleBooks66';
import { loadChapterShots } from '../../data/chapterShots';
import { chapterBackdrop } from '../../data/chapterShots/backdrops';
import { buildShotPlan } from '../../data/chapterShots/shotPlanner';
import type { BibleRouteSpec } from '../../data/bibleWorldTypes';
import { journeyBookId, loadJourneyTransitions } from '../../data/journeys/loadJourneys';
import type { RouteTransitionSpec } from '../../data/journeys/types';
import { routeCoversChapter } from '../../data/routeChapterCoverage';
import type { EmbedRouteView } from './embedRouteView';


/** 真有人或队伍走过去的行程；镜头切换、送信不算 */
const isTravel = (e: RouteTransitionSpec): boolean =>
  e.mode !== 'aerial_cut' && e.mode !== 'epistle_courier' && Array.isArray(e.waypoints) && e.waypoints.length >= 2;

const placeName = (id: string | null): string => (id ? BIBLE_LANDMARK_BY_ID.get(id)?.name.split(/[·与（(]/)[0].trim() ?? '' : ''); // 小条窄：「尼波山与摩押平原」只写「尼波山」

/** 一章有几条命名路线时，取离本章行程最近的那条 */
function nearestRoute(routes: readonly BibleRouteSpec[], legs: readonly RouteTransitionSpec[]): BibleRouteSpec | null {
  if (routes.length <= 1 || legs.length === 0) return routes[0] ?? null;
  const ends = legs.flatMap((l) => [l.waypoints![0], l.waypoints![l.waypoints!.length - 1]]);
  const cost = (r: BibleRouteSpec): number =>
    ends.reduce((sum, [lon, lat]) => sum + Math.min(...r.wayPoints.map(([rLat, rLon]) => Math.hypot(rLat - lat, (rLon - lon) * Math.cos((lat * Math.PI) / 180)))), 0);
  return [...routes].sort((a, b) => cost(a) - cost(b))[0];
}

/** 只有本章这一两段时四边各放宽两成：起止地名不贴边，周围认得出是哪一带 */
function widen(lons: number[], lats: number[]): [[number, number], [number, number]] {
  const [w, e, s, n] = [Math.min(...lons), Math.max(...lons), Math.min(...lats), Math.max(...lats)];
  // 只在城里城外挪了一小段的章（上橄榄山、过加利利海）：画面至少宽约 70 公里，看得出是在哪一带
  const dx = Math.max((e - w) * 0.2, 0.1, (0.7 - (e - w)) / 2);
  const dy = Math.max((n - s) * 0.2, 0.1, (0.45 - (n - s)) / 2);
  return [[w - dx, s - dy], [e + dx, n + dy]];
}

export async function resolveEmbedRoute(param: string, queryBookId: string | null, queryChapter: number | null): Promise<EmbedRouteView | null> {
  const [journeys] = await Promise.all([loadJourneyTransitions(), warmFullBibleRoutes()]);
  const entries = [...journeys.values()];
  const named = BIBLE_ROUTE_BY_ID.get(param) ?? null;
  const entry = named ? null : entries.find((e) => e.id === param) ?? null;
  if (!named && !entry) return null;

  const book = entry
    ? BIBLE_BOOKS_66.find((b) => journeyBookId(b.id) === entry.bookId) ?? null
    : BIBLE_BOOKS_66.find((b) => b.id === queryBookId) ?? null;
  const chapter = entry ? entry.chapter : book ? queryChapter : null;
  // 行程 id 和网址里的 book / ch 对不上：按认不出来处理，落回网址那一章
  if (entry && (!book || (queryBookId && (queryBookId !== book.id || queryChapter !== entry.chapter)))) return null;
  const legs = book && chapter ? entries.filter((e) => e.bookId === journeyBookId(book.id) && e.chapter === chapter && isTravel(e)).sort((a, b) => a.beatIndex - b.beatIndex) : [];
  const route = named ?? (book && chapter ? nearestRoute(ALL_BIBLE_ROUTES.filter((r) => r.wayPoints.length >= 2 && routeCoversChapter(r.bookTag, book.id, chapter)), legs) : null);
  if (!route && legs.length === 0) return null;

  // 使徒行传、四福音有按章运镜数据（D-539）：本章走的是哪一段以它为准（行程包只记了有船有队伍的那几小段）
  const shots = book && chapter ? await loadChapterShots(book.id).catch(() => null) : null;
  const plan = shots && chapter ? buildShotPlan(shots, chapter)?.route ?? null : null;
  if (plan && plan.current.length >= 2) {
    // 没有命名路线时画整条背景：登记过的整条路，或本章所在行程的全程（事项 45）
    const backdrop = route ? null : chapterBackdrop(book!.id, chapter!) ?? (plan.whole.length > plan.current.length ? plan.whole : null);
    const all: [number, number][] = [...(route?.wayPoints ?? []).map(([lat, lon]) => [lon, lat] as [number, number]), ...(route ? [] : plan.walked), ...plan.current, ...(backdrop ?? [])];
    return {
      routeId: route?.id ?? null,
      bookId: book!.id,
      chapter,
      title: route?.shortLabel ?? plan.label,
      sub: `${book!.shortName} ${chapter} 章`,
      legs: [{ path: plan.current, sea: false }],
      ...(backdrop ? { background: [backdrop] } : {}),
      placeIds: [plan.from.placeId, plan.to.placeId].filter((id): id is string => Boolean(id)),
      bounds: route ? [[Math.min(...all.map((p) => p[0])), Math.min(...all.map((p) => p[1]))], [Math.max(...all.map((p) => p[0])), Math.max(...all.map((p) => p[1]))]] : widen(all.map((p) => p[0]), all.map((p) => p[1])),
    };
  }

  const backdrop = !route && book && chapter ? chapterBackdrop(book.id, chapter) : null;
  const points: [number, number][] = [...(route?.wayPoints ?? []).map(([lat, lon]) => [lon, lat] as [number, number]), ...legs.flatMap((l) => l.waypoints!), ...(backdrop ?? [])];
  const lons = points.map((p) => p[0]);
  const lats = points.map((p) => p[1]);
  // 没有命名路线时小条写「起点 至 终点」；去了又回来的（探子过河又回营）写到最远那一站
  const names = legs.flatMap((l) => [placeName(l.fromPlaceId), placeName(l.toPlaceId)]).filter((n, i, all) => n && n !== all[i - 1]);
  if (names.length > 2 && names[names.length - 1] === names[0]) names.pop();
  const from = names[0] ?? '';
  const to = names[names.length - 1] ?? '';
  return {
    routeId: route?.id ?? null,
    bookId: book && chapter ? book.id : null,
    chapter: book && chapter ? chapter : null,
    title: route?.shortLabel ?? (from && to && from !== to ? `${from} 至 ${to}` : from || to || '本章行程'),
    sub: book && chapter && legs.length > 0 ? `${book.shortName} ${chapter} 章` : '',
    legs: legs.map((l) => ({ path: l.waypoints!, sea: l.mode === 'roman_ship' || l.mode === 'galilee_boat' })),
    ...(backdrop ? { background: [backdrop] } : {}),
    placeIds: [...new Set(legs.flatMap((l) => [l.fromPlaceId, l.toPlaceId]).filter((id): id is string => Boolean(id)))],
    bounds: route ? [[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]] : widen(lons, lats),
  };
}
