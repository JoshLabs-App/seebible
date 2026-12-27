/**
 * 地址栏实时同步与深链落地的实现体（异步 chunk，由 useSeamlessShareUrl 薄壳懒加载）
 * - 地图状态（书卷 / 章 / 地名卡 / 路线卡 / 人物卡 / 时代筛选）稳定 350ms 后写进网址，
 *   只走 history.replaceState 静默改写：不产生历史记录、不影响系统返回手势
 * - 任何时刻复制地址栏都能把当前位置分享出去；打开带 ?landmark= / ?route= / ?person= 的网址
 *   自动飞到该处并弹对应资料卡；?era= 在 resolveInitialSeamlessState 随初始状态生效（零闪动）
 * - 落地短链（如 /shechem）写参数时把路径归位到基座，避免旧短路径与新 ?landmark= 打架
 */

import {
  BIBLE_LANDMARK_BY_ID,
  BIBLE_ROUTE_BY_ID,
  type BibleEraId,
  type BibleLandmarkSpec,
  warmFullBibleRoutes,
} from '../../data/bibleAllRoutes';
import type { ReadPick } from './useSeamlessEffects';
import type { SeamlessTabId } from './SeamlessJourneyDock';

export interface SeamlessShareUrlState {
  bookId: string;
  chapter: number;
  activeTab: SeamlessTabId;
  /** 当前打开的地名卡（旅程页选中或读经页点选）对应的地标 id */
  landmarkId: string | null;
  /** 当前打开的路线卡（读经页点选路线，或旅程页选中路线）对应的路线 id */
  routeId: string | null;
  /** 当前打开的人物卡 key（章节演出角色） */
  personId: string | null;
  /** 当前时代筛选与当前书卷原生时代（era 仅在与书卷原生时代不同时写入网址，避免噪音） */
  era: BibleEraId | 'all';
  bookEraId: BibleEraId;
  /** 网址带来的落地参数（仅开页消费一次） */
  deepLinkLandmarkId: string | null;
  deepLinkRouteId: string | null;
  deepLinkPersonId: string | null;
  /** 人物卡落地校验：该 key 是否在当前章节演出角色 / 本章演员里 */
  hasActor: (key: string) => boolean;
  /** 地图首帧就绪后才启用（引擎与地表数据已可用） */
  enabled: boolean;
  /** 嵌壳（AskBible iframe）里不改写地址栏，落地不受影响 */
  embedMode: boolean;
  engineRef: { current: import('../../engine/SeamlessAtlasEngine').SeamlessAtlasEngine | null };
  setSelectedLandmark: (lm: BibleLandmarkSpec | null) => void;
  setReadPick: (pick: ReadPick | null) => void;
  setTakenOver: (v: boolean) => void;
  setSelectedRouteId: (id: string | null) => void;
  setPersonKey: (key: string | null) => void;
}

const consumed = { landmark: false, route: false, person: false };

function consumeLandmark(s: SeamlessShareUrlState, landmarkId: string): void {
  void warmFullBibleRoutes().then(() => {
    const spec = BIBLE_LANDMARK_BY_ID.get(landmarkId);
    if (!spec) return;
    s.setTakenOver(true);
    if (s.activeTab === 'read') s.setReadPick({ kind: 'landmark', landmark: spec });
    else s.setSelectedLandmark(spec);
    s.engineRef.current?.flyToLatLon(spec.lat, spec.lon, 12.6, 56);
  });
}

function consumeRoute(s: SeamlessShareUrlState, routeId: string): void {
  void warmFullBibleRoutes().then(() => {
    const route = BIBLE_ROUTE_BY_ID.get(routeId);
    if (!route) return;
    s.setTakenOver(true);
    if (s.activeTab === 'read') s.setReadPick({ kind: 'route', route });
    else s.setSelectedRouteId(route.id);
    s.engineRef.current?.flyToRoutesOverview([route]);
  });
}

function writeShareUrl(s: SeamlessShareUrlState): void {
  if (s.embedMode || typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  const prev = url.searchParams;
  const isDefaultReading =
    s.bookId === 'gen' && s.chapter === 1 && !s.landmarkId && !s.routeId && !s.personId;
  const keepTab =
    s.activeTab === 'museum' || s.activeTab === 'scripture' || s.activeTab === 'explore'
      ? s.activeTab
      : null;
  // era 仅在用户显式改了时代筛选（与当前书卷原生时代不同）时才进网址；落地等待中的深链参数不擦除
  const eraParam = s.era !== 'all' && s.era !== s.bookEraId ? s.era : null;
  const wants: [string, string | null][] = [
    ['book', isDefaultReading ? null : s.bookId],
    ['ch', isDefaultReading ? null : String(s.chapter)],
    ['landmark', s.landmarkId],
    ['route', s.routeId ?? (s.deepLinkRouteId && !consumed.route ? s.deepLinkRouteId : null)],
    ['person', s.personId ?? (s.deepLinkPersonId && !consumed.person ? s.deepLinkPersonId : null)],
    ['era', eraParam],
    ['tab', keepTab],
  ];
  let changed = false;
  for (const [key, val] of wants) {
    if (!val) {
      if (prev.has(key)) {
        prev.delete(key);
        changed = true;
      }
    } else if (prev.get(key) !== val) {
      prev.set(key, val);
      changed = true;
    }
  }
  // 落地短链（/shechem）后路径归位到基座（保留 /web 前缀），否则旧短路径会盖掉新参数
  if (changed) {
    const segs = url.pathname.split('/').filter(Boolean);
    const last = segs[segs.length - 1];
    if (segs.length > 0 && last && !/^web$/i.test(last) && !/\.[a-z0-9]+$/i.test(last)) {
      segs.pop();
      url.pathname = `/${segs.join('/')}`;
    }
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }
}

let started = false;

/** 薄壳挂载后启动 200ms 轮询：深链即到即消费，网址参数在状态稳定 350ms 后落定 */
export function startShareUrlSync(get: () => SeamlessShareUrlState | null): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  let lastSig = '';
  let changedAt = 0;
  window.setInterval(() => {
    const s = get();
    if (!s) return;
    if (s.enabled && !s.embedMode) {
      if (s.deepLinkLandmarkId && !consumed.landmark) {
        consumed.landmark = true;
        consumeLandmark(s, s.deepLinkLandmarkId);
      }
      if (s.deepLinkRouteId && !consumed.route) {
        consumed.route = true;
        consumeRoute(s, s.deepLinkRouteId);
      }
      if (s.deepLinkPersonId && !consumed.person && s.hasActor(s.deepLinkPersonId)) {
        consumed.person = true;
        s.setPersonKey(s.deepLinkPersonId);
      }
    }
    if (!s.enabled) return;
    const eraParam = s.era !== 'all' && s.era !== s.bookEraId ? s.era : null;
    const sig = [s.bookId, s.chapter, s.landmarkId, s.routeId, s.personId, eraParam, s.embedMode].join('|');
    if (sig !== lastSig) {
      lastSig = sig;
      changedAt = Date.now();
      return;
    }
    if (changedAt && Date.now() - changedAt >= 350) {
      changedAt = 0;
      writeShareUrl(s);
    }
  }, 200);
}
