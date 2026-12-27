/**
 * 按章运镜（D-539）：进入一章先飞到本章地点，路线从起点一段段画出来、镜头跟着走，
 * 落定后很慢地摆动并拉远，一章读完时差不多能看见整个地区。
 * 用户一拖地图就停（引擎的 directedMoveToken 失效）；飞行或画线途中点一下直接到位。
 * 数据与换章规则在 src/data/chapterShots/，这里只管地图上的线、点和镜头。
 */
import type * as maplibregl from 'maplibre-gl';
import { currentDrawMs, walkedDrawMs } from '../../data/chapterShots/drawPace';
import { pathKm, pathUpTo, planShotMove, type LonLat, type ShotPlan } from '../../data/chapterShots/shotPlanner';
import { readTokenColor } from './typesAndTargets';

const SOURCE = 'chapter-shot';
const LAYERS = ['chapter-shot-walked', 'chapter-shot-current-casing', 'chapter-shot-current', 'chapter-shot-stops', 'chapter-shot-stop-labels', 'chapter-shot-here-halo', 'chapter-shot-here'] as const;

const CLASSIC_ROUTE_LAYERS = ['bible-routes-shadow', 'bible-routes-casing', 'bible-routes-core', 'bible-routes-maritime', 'bible-routes-labels', 'bible-routes-hit'];

import { setShotStageHandle } from './shotStageHandle';

export interface ShotRunOptions {
  /** 同一章再次进入：运镜缩短 */
  reentry: boolean;
  /** 换了书卷或时代：回到地球全景再落下 */
  changedBookOrEra: boolean;
  /** 系统开了「减少动态效果」：直接到位，不飞、不画、不摆 */
  reducedMotion: boolean;
  /** 一章大约读多久（毫秒）：停留时按这个时长慢慢拉远；落定时才问，那时经文和录音时长多半已到 */
  dwellMs: () => number;
  /** 正在朗读时返回本章朗读进度 0–1，否则返回 null（按时间走） */
  getProgress?: () => number | null;
  /** 镜头落定（路线也画完）：这时再显示地名和要点 */
  onSettle?: () => void;
  /** 停留时用户碰了地图：交还手动控制 */
  onUserTouch?: () => void;
}

export interface ShotCamera {
  map: maplibregl.Map;
  isLive: () => boolean;
}

type Phase = 'idle' | 'fly' | 'draw' | 'dwell';

/**
 * 落定的画面：没有行程的章对准本章地点；有行程的章把本章这一段整段框进经文和人物栏之间，
 * 一眼看得出从哪走到哪（「现在在这里」的点在线的尽头）。
 */
function restCamera(map: maplibregl.Map, plan: ShotPlan): { center: LonLat; zoom: number; pitch: number; bearing: number } {
  const rest = { center: [plan.rest.lon, plan.rest.lat] as LonLat, zoom: plan.rest.zoom, pitch: plan.rest.pitch, bearing: 0 };
  const seg = plan.route?.frame;
  if (!seg || seg.length < 2) return rest;
  const lons = seg.map((p) => p[0]);
  const lats = seg.map((p) => p[1]);
  const fit = map.cameraForBounds(
    [[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]],
    { padding: bandPadding(map, 40, 64), bearing: 0, pitch: 0, maxZoom: 11 },
  );
  if (!fit?.center || typeof fit.zoom !== 'number') return rest;
  const c = fit.center as { lng: number; lat: number };
  return { ...rest, center: [c.lng, c.lat], zoom: fit.zoom };
}

/**
 * 经文和人物栏之间那一条：路线和地区全貌都框在这里，免得线的南端（常常是耶路撒冷）被人物立牌挡住。
 * 人物栏的位置是量出来的（收起时没有高度，就只留底部一点余量）；地图自己的留白已经算在里面，这里只补差额。
 */
function bandPadding(map: maplibregl.Map, left: number, right: number): { top: number; bottom: number; left: number; right: number } {
  const box = map.getContainer().getBoundingClientRect();
  const cast = map.getContainer().parentElement?.querySelector('.stage-cast-panel')?.getBoundingClientRect();
  const own = map.getPadding();
  const top = Math.max(40, 130 - (own.top ?? 0));
  const wanted = cast && cast.height > 0 && cast.top > box.top ? box.bottom - cast.top + 20 : 120;
  // 画面太矮时至少留 140 像素给地图，不让上下留白把画面挤没
  const bottom = Math.max(40, Math.min(wanted, box.height - 130 - 140) - (own.bottom ?? 0));
  return { top, bottom, left, right };
}

const easeInOut = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

export class ChapterShotController {
  private phase: Phase = 'idle';
  private runId = 0;
  private rafId = 0;
  private plan: ShotPlan | null = null;
  private drawT = 1;
  private finishNow: (() => void) | null = null;
  private boundMap: maplibregl.Map | null = null;
  private onTouch: (() => void) | null = null;
  private dwellTimer = 0;
  private classicRoutesVis: 'none' | 'visible' = 'visible';
  private liveNow: (() => boolean) | null = null;
  private dwellDone = false;
  /** 读到的那一站（followVerse 的章）：金点移到这里并亮出站名 */
  private reading: { lon: number; lat: number; name: string } | null = null;

  constructor(
    private readonly claim: () => ShotCamera | null,
    /** 不接管镜头、只在样式就绪后改图层（用户手动看图时路线照样显示） */
    private readonly withMap: (fn: (map: maplibregl.Map) => void) => void,
  ) {}

  /** 只把本章路线画好，镜头不动（读者手动看图时） */
  /** 读到哪一站（启 2–3 七教会）：线画完后金点移到这一站并亮出站名；传 null 回到落点 */
  public setReadingStop(stop: { lon: number; lat: number; name: string } | null): void {
    if (this.reading?.name === stop?.name) return;
    this.reading = stop;
    if (this.plan?.route && this.drawT >= 1) this.withMap((map) => this.render(map));
  }

  public show(plan: ShotPlan): void {
    this.halt();
    this.reading = null;
    this.plan = plan;
    this.drawT = 1;
    this.withMap((map) => {
      this.bind(map);
      this.render(map);
    });
  }

  /** 本章「现场」的落点（轻点右边胶囊回 3D实景时飞到这里，O-71） */
  public getStagePlace(): { lat: number; lon: number } | null {
    const r = this.plan?.rest;
    return r ? { lat: r.lat, lon: r.lon } : null;
  }

  public getDebugState(): { phase: Phase; key: string | null; drawT: number } {
    return { phase: this.phase, key: this.plan?.key ?? null, drawT: this.drawT };
  }

  /** 路线留在图上，镜头不再动（用户接管、暂停跟随时用） */
  public halt(): void {
    this.runId++;
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.dwellTimer);
    if (this.phase === 'dwell' && this.liveNow?.()) this.boundMap?.stop();
    if (this.phase === 'fly' || this.phase === 'draw') {
      this.drawT = 1;
      if (this.boundMap) this.render(this.boundMap);
    }
    this.phase = 'idle';
    this.finishNow = null;
  }

  /** 离开读经或换到没有数据的书卷：线和点都收掉 */
  public clear(): void {
    this.halt();
    this.plan = null;
    if (this.boundMap) this.render(this.boundMap);
  }

  public run(plan: ShotPlan, opts: ShotRunOptions): void {
    if (this.plan?.key !== plan.key) this.reading = null;
    const cam = this.claim();
    if (!cam) return;
    const { map } = cam;
    this.bind(map);
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.dwellTimer);
    const runId = ++this.runId;
    const live = () => runId === this.runId && cam.isLive();
    this.liveNow = cam.isLive;
    this.plan = plan;
    this.onTouch = opts.onUserTouch ?? null;
    const route = plan.route;
    const start = route ? { lat: route.from.lat, lon: route.from.lon } : plan.rest;

    let settled = false;
    const settle = () => {
      if (runId !== this.runId || settled) return;
      settled = true;
      this.finishNow = null;
      this.drawT = 1;
      this.render(map);
      opts.onSettle?.();
      if (!cam.isLive() || opts.reducedMotion) {
        this.phase = 'idle';
        return;
      }
      this.dwell(map, plan, opts, live);
    };

    const jumpToRest = () => {
      map.stop();
      map.jumpTo(restCamera(map, plan));
      settle();
    };

    if (opts.reducedMotion) {
      this.phase = 'idle';
      jumpToRest();
      return;
    }

    this.finishNow = jumpToRest;
    this.drawT = route ? 0 : 1;
    this.render(map);
    const c = map.getCenter();
    const move = planShotMove({
      from: { lat: c.lat, lon: c.lng, zoom: map.getZoom() },
      to: { lat: start.lat, lon: start.lon, zoom: plan.rest.zoom },
      changedBookOrEra: opts.changedBookOrEra,
      reentry: opts.reentry,
    });
    // 飞行 / 画线阶段：点一下已经直接到位的，后面排着的步骤就不再跑
    const moving = () => live() && !settled;
    const afterFly = () => {
      if (!moving()) return;
      if (route) this.draw(map, plan, opts.reentry, moving, settle);
      else settle();
    };
    if (move.durationMs <= 0) {
      afterFly();
      return;
    }
    this.phase = 'fly';
    const target = { center: [start.lon, start.lat] as LonLat, zoom: plan.rest.zoom, pitch: plan.rest.pitch, bearing: 0, duration: move.durationMs, essential: true };
    if (move.kind === 'same') map.easeTo(target);
    else map.flyTo({ ...target, curve: 1.2, ...(move.peakZoom !== null ? { minZoom: move.peakZoom } : {}) });
    // 落地回调放到下一拍：避开 MapLibre 派发事件的同步队列
    map.once('moveend', () => window.setTimeout(afterFly, 0));
  }

  /** 路线从起点画出来：走过的淡色快画，本章这一段亮色慢画，镜头跟着线头走 */
  private draw(map: maplibregl.Map, plan: ShotPlan, reentry: boolean, live: () => boolean, done: () => void): void {
    const route = plan.route!;
    this.phase = 'draw';
    // 走得从容、看得清经过哪里（JOSHUA 2026-12-19「太快，要缓慢地走」）：本章这一段最短约 8 秒，
    // 越长越久，最长 24 秒；走过的路只是交代来路，1–3 秒带过。「单次运镜 3–6 秒」只管飞到地点那一段。
    const walkedMs = route.walked.length > 1 ? walkedDrawMs(pathKm(route.walked)) : 0;
    const currentMs = currentDrawMs(pathKm(route.current));
    const total = (walkedMs + currentMs) * (reentry ? 0.45 : 1);
    const split = walkedMs / (walkedMs + currentMs);
    const t0 = performance.now();
    const step = () => {
      if (!live()) return;
      const t = Math.min(1, (performance.now() - t0) / total);
      // -1–0：走过的路；0–1：本章这一段
      this.drawT = t < split ? t / split - 1 : (t - split) / (1 - split);
      this.render(map);
      if (this.drawT >= 0) {
        // 镜头跟着线头走到主要事件地为止；线继续往章末画，镜头不追出去
        const head = pathUpTo(route.current, Math.min(easeInOut(this.drawT), route.focusT)).at(-1)!;
        const cur = map.getCenter();
        map.jumpTo({ center: [cur.lng + (head[0] - cur.lng) * 0.14, cur.lat + (head[1] - cur.lat) * 0.14] });
      }
      if (t < 1) {
        this.rafId = requestAnimationFrame(step);
        return;
      }
      map.easeTo({ ...restCamera(map, plan), duration: 900, essential: true });
      map.once('moveend', () => window.setTimeout(() => { if (live()) done(); }, 0));
    };
    this.rafId = requestAnimationFrame(step);
  }

  /** 停留：很慢地左右摆、慢慢拉远，一章读完时差不多拉到 plan.region；读完后停住不再耗电 */
  private dwell(map: maplibregl.Map, plan: ShotPlan, opts: ShotRunOptions, live: () => boolean): void {
    this.phase = 'dwell';
    const wide = map.cameraForBounds(plan.region, { padding: bandPadding(map, 24, 24), bearing: 0, pitch: 0 });
    const z0 = map.getZoom();
    const z1 = Math.min(z0, (wide?.zoom ?? z0 - 3) - 0.15);
    const c0 = map.getCenter();
    const c1 = wide?.center ? (wide.center as { lng: number; lat: number }) : c0;
    const p0 = map.getPitch();
    const p1 = Math.min(p0, 22);
    const b0 = map.getBearing();
    const t0 = performance.now();
    const dwellMs = opts.dwellMs();
    let shown = 0;
    // 一小段一小段匀速接着走：每段 3 秒，地图自己补帧，事件也只在段尾发一次
    const SEG_MS = 3000;
    const next = () => {
      if (!live()) {
        if (this.phase === 'dwell') this.phase = 'idle';
        return;
      }
      if (map.isMoving() || document.hidden) {
        // 别人在缓动（如底部留白）或页面在后台：让开，等会儿再接
        this.dwellTimer = window.setTimeout(next, 400);
        return;
      }
      const ahead = performance.now() - t0 + SEG_MS;
      const audio = opts.getProgress?.() ?? null;
      const want = Math.min(1, audio !== null ? audio + SEG_MS / dwellMs : ahead / dwellMs);
      // 进度跳变（拖进度条）时慢慢追上，不猛拉；不往回推
      shown = Math.min(Math.max(shown, want), shown + 0.2);
      if (shown >= 1 && audio === null && this.dwellDone) {
        this.phase = 'idle';
        return;
      }
      this.dwellDone = shown >= 1;
      const k = easeInOut(shown);
      // 中心先慢后快：前半章还看得见本章地点，后半章才滑向地区中心
      const kc = k * k;
      map.easeTo({
        center: [c0.lng + (c1.lng - c0.lng) * kc, c0.lat + (c1.lat - c0.lat) * kc],
        zoom: z0 + (z1 - z0) * k,
        pitch: p0 + (p1 - p0) * k,
        bearing: b0 * (1 - k) + 14 * Math.sin(ahead / 9000) * (1 - 0.6 * k),
        duration: SEG_MS,
        easing: (t: number) => t,
        essential: true,
      });
      map.once('moveend', () => { this.dwellTimer = window.setTimeout(next, 0); });
    };
    this.dwellDone = false;
    next();
  }

  private bind(map: maplibregl.Map): void {
    if (this.boundMap === map) return;
    this.boundMap = map;
    map.on('click', () => {
      if (this.phase === 'fly' || this.phase === 'draw') this.finishNow?.();
    });
    const touch = (e: { originalEvent?: unknown }) => {
      if (!e.originalEvent || this.phase !== 'dwell') return;
      this.halt();
      this.onTouch?.();
    };
    map.on('mousedown', touch);
    map.on('touchstart', touch);
    map.on('wheel', touch);
    map.on('style.load', () => { this.classicRoutesVis = 'visible'; this.render(map); });
  }

  private ensureLayers(map: maplibregl.Map): boolean {
    if (map.getSource(SOURCE)) return true;
    if (!map.isStyleLoaded()) return false;
    map.addSource(SOURCE, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    const before = map.getLayer('bible-landmarks-label-icons') ? 'bible-landmarks-label-icons' : undefined;
    const line = readTokenColor('--chapter-route-line');
    const casing = readTokenColor('--chapter-route-casing');
    const here = readTokenColor('--chapter-badge-active-ring');
    const halo = readTokenColor('--map-label-halo', '--bg-hud-pill');
    const kind = (k: string): maplibregl.FilterSpecification => ['==', ['get', 'kind'], k];
    const round = { 'line-cap': 'round', 'line-join': 'round' } as const;
    map.addLayer({ id: LAYERS[0], type: 'line', source: SOURCE, filter: kind('walked'), layout: round,
      paint: { 'line-color': line, 'line-opacity': 0.34, 'line-width': ['interpolate', ['linear'], ['zoom'], 3, 1.6, 8, 2.6, 12, 3.4] } }, before);
    map.addLayer({ id: LAYERS[1], type: 'line', source: SOURCE, filter: kind('current'), layout: round,
      paint: { 'line-color': casing, 'line-opacity': 0.9, 'line-width': ['interpolate', ['linear'], ['zoom'], 3, 4.4, 8, 6.2, 12, 7.6] } }, before);
    map.addLayer({ id: LAYERS[2], type: 'line', source: SOURCE, filter: kind('current'), layout: round,
      paint: { 'line-color': line, 'line-width': ['interpolate', ['linear'], ['zoom'], 3, 2.4, 8, 3.8, 12, 4.8] } }, before);
    map.addLayer({ id: LAYERS[3], type: 'circle', source: SOURCE, filter: kind('stop'),
      paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 2.2, 8, 3.6], 'circle-color': casing, 'circle-stroke-color': line, 'circle-stroke-width': 1.4, 'circle-opacity': ['case', ['get', 'current'], 1, 0.6], 'circle-stroke-opacity': ['case', ['get', 'current'], 1, 0.45] } }, before);
    map.addLayer({ id: LAYERS[4], type: 'symbol', source: SOURCE, filter: ['all', ['==', ['get', 'kind'], 'stop'], ['==', ['get', 'current'], true], ['==', ['get', 'label'], true]] as maplibregl.FilterSpecification,
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 3, 11, 8, 13], 'text-offset': [0, 0.9], 'text-anchor': 'top', 'text-padding': 4, 'text-allow-overlap': false },
      paint: { 'text-color': line, 'text-halo-color': halo, 'text-halo-width': 1.6, 'text-halo-blur': 0.35 } });
    map.addLayer({ id: LAYERS[5], type: 'circle', source: SOURCE, filter: kind('here'),
      paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 11, 8, 15], 'circle-color': here, 'circle-opacity': 0.3 } });
    map.addLayer({ id: LAYERS[6], type: 'circle', source: SOURCE, filter: kind('here'),
      paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 5, 8, 6.5], 'circle-color': here, 'circle-stroke-color': line, 'circle-stroke-width': 2 } });
    return true;
  }

  /** 按 drawT 把线、站点和「现在在这里」的点写进图层（-1–0 画走过的路，0–1 画本章这一段） */
  private render(map: maplibregl.Map): void {
    if (!this.ensureLayers(map)) return;
    const src = map.getSource(SOURCE) as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    const route = this.plan?.route;
    // 画了本章行程就收起旧的整条路线，免得两套线叠在一起分不清走到哪
    const vis = route ? 'none' : 'visible';
    if (vis !== this.classicRoutesVis) {
      this.classicRoutesVis = vis;
      for (const id of CLASSIC_ROUTE_LAYERS) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
    }
    const features: GeoJSON.Feature[] = [];
    const lineF = (kind: string, coordinates: LonLat[]): GeoJSON.Feature => ({ type: 'Feature', properties: { kind }, geometry: { type: 'LineString', coordinates } });
    const pointF = (kind: string, coordinates: LonLat, props: Record<string, unknown> = {}): GeoJSON.Feature => ({ type: 'Feature', properties: { kind, ...props }, geometry: { type: 'Point', coordinates } });
    if (route) {
      const t = this.drawT;
      // 航行分幕的章（单章定制）：船自己画亮色航迹，这里整章的路只作淡色底线，也不标「现在在这里」
      const backdrop = this.plan?.custom?.voyage === true;
      const walked = t >= 0 ? route.walked : pathUpTo(route.walked, t + 1);
      if (walked.length > 1) features.push(lineF('walked', walked));
      const ease = easeInOut(Math.min(1, Math.max(0, t)));
      const current = t >= 0 ? pathUpTo(route.current, ease) : [];
      if (current.length > 1) features.push(lineF(backdrop ? 'walked' : 'current', current));
      // 金色的点走到主要事件地就停下，线继续往章末画
      const head = t >= 0 && route.focusT < 1 ? (t >= 1 ? [route.focus.lon, route.focus.lat] as LonLat : pathUpTo(route.current, Math.min(ease, route.focusT)).at(-1)!) : current.at(-1) ?? walked.at(-1) ?? route.current[0];
      for (const st of route.stops) {
        // 线头走到了才亮出这一站
        const reached = st.current ? t >= 1 || current.some(([lon, lat]) => lon === st.lon && lat === st.lat) : t >= 0 || walked.some(([lon, lat]) => lon === st.lon && lat === st.lat);
        const active = this.reading?.name === st.name;
        if (reached) features.push(pointF('stop', [st.lon, st.lat], { name: st.name, current: st.current, label: st.label || (active && t >= 1) }));
      }
      const reading = this.reading && t >= 1 ? ([this.reading.lon, this.reading.lat] as LonLat) : null;
      if (!backdrop) features.push(pointF('here', reading ?? head));
    }
    src.setData({ type: 'FeatureCollection', features });
  }

  public dispose(): void {
    this.halt();
  }
}

/** 调试 / 流程剧本读状态用 */
export function publishShotDebug(ctrl: ChapterShotController | null): void {
  setShotStageHandle(ctrl ? () => { const at = ctrl.getStagePlace(); ctrl.halt(); return at; } : null);
  (window as unknown as { __chapterShot?: () => unknown }).__chapterShot = ctrl ? () => ctrl.getDebugState() : undefined;
}
