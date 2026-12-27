/**
 * 按章运镜的纯计算（D-539）：一章的路线怎么切、换章拉多高、停留时拉到多远。
 * 不碰地图引擎，单测直接跑（tests/chapter-shots.test.mjs）。
 */
import { zoomForGroundSpanKm } from '../scaleRulerSpec';
import { chapterShotCustom } from './custom';
import type { BookShots, ChapterShot, ChapterShotCustom, ShotJourney, ShotPoint, ShotStop } from './types';

export type LonLat = [number, number];

export interface ShotRoutePlan {
  journeyId: string;
  label: string;
  /** 已走过的路（淡色），到本章起点为止 */
  walked: LonLat[];
  /** 本章走的这一段（亮色） */
  current: LonLat[];
  /** 这条行程从头到尾的整条线（嵌入路线图画成淡色背景，事项 45） */
  whole: LonLat[];
  /** 画到本章为止经过的站（标小点）；label：地标库里没有这一站，要自己标地名 */
  stops: { name: string; lon: number; lat: number; current: boolean; label: boolean }[];
  from: ShotStop;
  to: ShotStop;
  /** 本章主要事件地：镜头和「现在在这里」的点停在这一站（多数章就是 to） */
  focus: ShotStop;
  /** focus 在本章这一段上的位置（0–1，按 pathUpTo 的量法）；1 表示就在章末那一站 */
  focusT: number;
  /** 落定时整段框进画面的线（停在章末那一站时是本章这一段）；null 表示对准 focus 一点，按 rest 的远近看 */
  frame: LonLat[] | null;
}

export interface ShotPlan {
  key: string;
  bookId: string;
  chapter: number;
  shot: ChapterShot;
  /** 单章定制（custom.ts 登记的），没有就是通用运镜 */
  custom: ChapterShotCustom | null;
  route: ShotRoutePlan | null;
  /** 镜头落定的位置 */
  rest: { lat: number; lon: number; zoom: number; pitch: number };
  /** 停留时慢慢拉到的范围 [[西, 南], [东, 北]] */
  region: [LonLat, LonLat];
}

/** 圣地全貌：但到别是巴、地中海到约旦河东 */
export const HOLY_LAND_BOUNDS: [LonLat, LonLat] = [[34.15, 30.9], [36.05, 33.45]];
const REGION_RADIUS_KM = 260;
const CLOSE_SPAN_KM = 5;
/** 镜头停在半路的主要事件地时，画面最窄、最宽各框多少公里（太近看不出线往哪走，太远看不清这座城） */
const FOCUS_SPAN_KM = [70, 220] as const;

const isStop = (p: ShotPoint): p is ShotStop => !('via' in p);

export function kmBetween(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export function pathKm(path: readonly LonLat[]): number {
  let km = 0;
  for (let i = 1; i < path.length; i++) {
    km += kmBetween({ lon: path[i - 1][0], lat: path[i - 1][1] }, { lon: path[i][0], lat: path[i][1] });
  }
  return km;
}

/** 第 n 站在 points 里的下标（只数经文地名，不数折点） */
export function stopPointIndex(journey: ShotJourney, stopIndex: number): number {
  let seen = -1;
  for (let i = 0; i < journey.points.length; i++) {
    if (isStop(journey.points[i]) && ++seen === stopIndex) return i;
  }
  return -1;
}

export function journeyStops(journey: ShotJourney): ShotStop[] {
  return journey.points.filter(isStop);
}

function boundsOf(points: readonly LonLat[]): [LonLat, LonLat] {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const [lon, lat] of points) {
    if (lon < w) w = lon;
    if (lon > e) e = lon;
    if (lat < s) s = lat;
    if (lat > n) n = lat;
  }
  return [[w, s], [e, n]];
}

const inHolyLand = ([lon, lat]: LonLat): boolean =>
  lon >= HOLY_LAND_BOUNDS[0][0] && lon <= HOLY_LAND_BOUNDS[1][0] && lat >= HOLY_LAND_BOUNDS[0][1] && lat <= HOLY_LAND_BOUNDS[1][1];

/**
 * 停留时拉到的范围：全在圣地里就看整个圣地；否则看清这段行程（或这个地点周围一带）的全貌，
 * 行程有一头在圣地时把圣地一并框进来。
 */
export function regionBoundsFor(points: readonly LonLat[]): [LonLat, LonLat] {
  if (points.every(inHolyLand)) return HOLY_LAND_BOUNDS;
  if (points.length === 1) {
    const [lon, lat] = points[0];
    const dLat = REGION_RADIUS_KM / 111.32;
    const dLon = dLat / Math.max(0.3, Math.cos((lat * Math.PI) / 180));
    return [[lon - dLon, lat - dLat], [lon + dLon, lat + dLat]];
  }
  const all = points.some(inHolyLand) ? [...points, ...HOLY_LAND_BOUNDS] : points;
  const [[w, s], [e, n]] = boundsOf(all);
  const padLon = Math.max(0.4, (e - w) * 0.08);
  const padLat = Math.max(0.4, (n - s) * 0.08);
  return [[w - padLon, s - padLat], [e + padLon, n + padLat]];
}

/**
 * 带节号进入一章（网址 ?v=13）：这一节发生在本章这一段的哪一站。
 * 按各站挂的经文出处找「不晚于这一节的最后一站」；出处不在本章的站（上一章走到的起点）算第 0 节。
 */
export function stopForVerse(journey: ShotJourney, seg: { from: number; to: number }, chapter: number, verse: number): number {
  const stops = journeyStops(journey);
  let hit = seg.from;
  for (let i = seg.from; i <= seg.to; i++) {
    const verses = [...stops[i].ref.matchAll(/(\d+):(\d+)/g)].filter((m) => Number(m[1]) === chapter).map((m) => Number(m[2]));
    const first = verses.length ? Math.min(...verses) : i === seg.from ? 0 : Infinity;
    if (first <= verse) hit = i;
  }
  return hit;
}

/** landVerse：带节号进入这一章时传那一节，镜头对准那一节所在的那一站（线照样画全）；不传或第 1 节按本章默认落点 */
export function buildShotPlan(shots: BookShots, chapter: number, landVerse?: number): ShotPlan | null {
  const shot = shots.chapters[chapter];
  if (!shot) return null;
  const key = `${shots.bookId}:${chapter}`;
  const custom = chapterShotCustom(shots.bookId, chapter);
  const clampZoom = (spanKm: number, lat: number) => Math.min(10.2, Math.max(4.4, zoomForGroundSpanKm(spanKm, lat)));
  const journey = shot.basis === 'event' && shot.journey ? shots.journeys[shot.journey.id] : null;
  if (!journey || !shot.journey) {
    const here: LonLat = [shot.at.lon, shot.at.lat];
    return {
      key, bookId: shots.bookId, chapter, shot, custom, route: null,
      rest: { lat: shot.at.lat, lon: shot.at.lon, zoom: custom?.restSpanKm ? clampZoom(custom.restSpanKm, shot.at.lat) : zoomForGroundSpanKm(CLOSE_SPAN_KM, shot.at.lat), pitch: 54 },
      region: custom?.region ?? regionBoundsFor([here]),
    };
  }
  const fromIdx = stopPointIndex(journey, shot.journey.from);
  const toIdx = stopPointIndex(journey, shot.journey.to);
  const pinned = landVerse && landVerse > 1 ? stopForVerse(journey, shot.journey, chapter, landVerse) : null;
  const focusIdx = stopPointIndex(journey, pinned ?? shot.journey.focus ?? shot.journey.to);
  if (fromIdx < 0 || toIdx < fromIdx || focusIdx < fromIdx || focusIdx > toIdx) return null;
  const toLonLat = (p: ShotPoint): LonLat => [p.lon, p.lat];
  const walked = journey.points.slice(0, fromIdx + 1).map(toLonLat);
  const current = journey.points.slice(fromIdx, toIdx + 1).map(toLonLat);
  const stops = journey.points
    .map((p, i) => ({ p, i }))
    .filter(({ p, i }) => isStop(p) && i <= toIdx)
    .map(({ p, i }) => ({ name: (p as ShotStop).name, lon: p.lon, lat: p.lat, current: i >= fromIdx, label: !(p as ShotStop).placeId }));
  const from = journey.points[fromIdx] as ShotStop;
  const to = journey.points[toIdx] as ShotStop;
  const focus = journey.points[focusIdx] as ShotStop;
  // 带节号进来的一律对准那一站，哪怕它就是章末那一站（约 2:13 要落在耶路撒冷，而不是把整段框进来）
  const atEnd = focusIdx === toIdx && pinned === null;
  const [[w, s], [e, n]] = boundsOf(current);
  // 停在章末那一站：把本章这一段整段框进来。停在半路的主要事件地：对准那一站，远近以看得见上一站（或下一站）为度
  const stopsNow = journey.points.slice(fromIdx, toIdx + 1).filter(isStop);
  const fi = stopsNow.indexOf(focus);
  const neighbour = stopsNow[fi > 0 ? fi - 1 : 1] ?? focus;
  const spanKm = custom?.restSpanKm
    ?? (atEnd
      ? Math.max(40, kmBetween({ lon: w, lat: s }, { lon: e, lat: n }) * 1.25)
      : Math.min(FOCUS_SPAN_KM[1], Math.max(FOCUS_SPAN_KM[0], kmBetween(neighbour, focus) * 2.6)));
  return {
    key, bookId: shots.bookId, chapter, shot, custom,
    route: {
      journeyId: journey.id, label: journey.label, walked: walked.length > 1 ? walked : [], current, whole: journey.points.map(toLonLat), stops, from, to, focus,
      focusT: focusIdx === toIdx ? 1 : pathFraction(current, focusIdx - fromIdx),
      frame: !custom?.restSpanKm && atEnd ? current : null,
    },
    rest: { lat: focus.lat, lon: focus.lon, zoom: clampZoom(spanKm, focus.lat), pitch: 38 },
    region: custom?.region ?? regionBoundsFor([...walked, ...current]),
  };
}

/** 折线第 index 个点在整条线上的位置（0–1），量法和 pathUpTo 一致 */
export function pathFraction(path: readonly LonLat[], index: number): number {
  let upTo = 0;
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const d = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    total += d;
    if (i <= index) upTo += d;
  }
  return total > 0 ? upTo / total : 1;
}

export type ShotMoveKind = 'same' | 'near' | 'cross' | 'globe';

export interface ShotMove {
  kind: ShotMoveKind;
  durationMs: number;
  /** 飞行中途最低拉到的缩放级；same 不拉 */
  peakZoom: number | null;
}

/**
 * 换章怎么飞：同一地点不重飞；邻近稍抬高平移；跨地区拉到能同时看见两地；换书卷或换时代回到地球全景。
 * 单次 3–6 秒；同一章再次进入缩短一半。
 */
export function planShotMove(input: {
  from: { lat: number; lon: number; zoom: number };
  to: { lat: number; lon: number; zoom: number };
  changedBookOrEra: boolean;
  reentry: boolean;
}): ShotMove {
  const { from, to, changedBookOrEra, reentry } = input;
  const km = kmBetween(from, to);
  const cut = (ms: number) => Math.round(reentry ? Math.max(1200, ms * 0.5) : ms);
  if (changedBookOrEra) return { kind: 'globe', durationMs: cut(6000), peakZoom: 2.2 };
  if (km < 3) return { kind: 'same', durationMs: cut(Math.abs(from.zoom - to.zoom) > 0.4 ? 3000 : 0), peakZoom: null };
  const fitBoth = zoomForGroundSpanKm(km * 2.2, (from.lat + to.lat) / 2);
  if (km < 150) {
    return { kind: 'near', durationMs: cut(3000 + km * 8), peakZoom: Math.min(from.zoom, to.zoom, fitBoth + 0.8) };
  }
  return { kind: 'cross', durationMs: cut(Math.min(6000, 4200 + km * 1.2)), peakZoom: Math.max(2.6, Math.min(from.zoom, to.zoom, fitBoth)) };
}

/** 沿折线走到第 t（0–1）处，返回已走过的折线（末点为当前位置） */
export function pathUpTo(path: readonly LonLat[], t: number): LonLat[] {
  if (path.length < 2 || t >= 1) return path.slice();
  if (t <= 0) return [path[0], path[0]];
  const seg: number[] = [];
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const d = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    seg.push(d);
    total += d;
  }
  let left = total * t;
  const out: LonLat[] = [path[0]];
  for (let i = 0; i < seg.length; i++) {
    if (left > seg[i]) {
      out.push(path[i + 1]);
      left -= seg[i];
      continue;
    }
    const f = seg[i] > 0 ? left / seg[i] : 0;
    out.push([path[i][0] + (path[i + 1][0] - path[i][0]) * f, path[i][1] + (path[i + 1][1] - path[i][1]) * f]);
    break;
  }
  return out;
}
