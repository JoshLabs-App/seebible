/**
 * 地图全卷章节标牌的弱化、点击短暂预览与播放第 1 节短显控制器
 */

import type * as maplibregl from 'maplibre-gl';
import type { BookChapterRoute } from '../../data/beats/bookRoute';
import { addBookChapterRouteLayers, syncBookChapterRouteData } from './vectorLayersBuilder';

const PEEK_DURATION_MS = 3800;
const FLASH_DURATION_MS = 3000;
const FADE_OUT_HIDE_MS = 440;

const ACTIVE_IDLE_OPACITY = 0.68;
const ACTIVE_FOCUS_OPACITY = 0.94;
const OTHERS_BADGE_OPACITY = 0.88;
const ROUTE_SOLID_OPACITY = 0.42;
const ROUTE_DASHED_OPACITY = 0.34;

const LAYER_ACTIVE = 'book-chapter-nodes-badges';
const LAYER_OTHERS = 'book-chapter-nodes-others';
const LAYER_LINE_CASING = 'book-chapter-route-casing';
const LAYER_LINE_SOLID = 'book-chapter-route-solid';
const LAYER_LINE_DASHED = 'book-chapter-route-dashed';

export class BookChapterOverlayController {
  private map: maplibregl.Map;
  private onSelectChapter?: (chapter: number) => void;
  private route: BookChapterRoute | null = null;
  private activeChapter = 1;
  private completedChapters = new Set<number>();

  private suppressed = false;
  private playing = false;
  private lastVerse = 0;
  private lastChapterKey = '';

  private peekingOthers = false;
  private activeFlashing = false;
  private peekTimerId: number | null = null;
  private flashTimerId: number | null = null;
  private hideTimerByLayer = new Map<string, number>();
  private desiredOpacity = new Map<string, number>();
  private fadeInRafIds = new Set<number>();
  private handlersBound = false;
  private disposed = false;

  constructor(map: maplibregl.Map, onSelectChapter?: (chapter: number) => void) {
    this.map = map;
    this.onSelectChapter = onSelectChapter;
  }

  public setup(): void {
    if (this.disposed) return;
    addBookChapterRouteLayers(this.map);
    if (!this.handlersBound) {
      this.bindInteractions();
      this.handlersBound = true;
    }
    syncBookChapterRouteData(this.map, this.route, this.activeChapter, this.completedChapters);
    this.syncVisibility(true);
  }

  public getRoute(): BookChapterRoute | null {
    return this.route;
  }

  public setBookChapterRoute(
    route: BookChapterRoute | null,
    activeChapter: number,
    completedChapters?: readonly number[],
  ): void {
    this.route = route;
    this.activeChapter = activeChapter;
    if (completedChapters) this.completedChapters = new Set(completedChapters);
    syncBookChapterRouteData(this.map, this.route, this.activeChapter, this.completedChapters);
    this.syncVisibility();
  }

  public setActiveBookChapter(
    activeChapter: number,
    completedChapters?: readonly number[],
  ): void {
    const nextDone = completedChapters ? new Set(completedChapters) : null;
    if (this.activeChapter === activeChapter && !nextDone) return;
    this.activeChapter = activeChapter;
    if (nextDone) this.completedChapters = nextDone;
    syncBookChapterRouteData(this.map, this.route, this.activeChapter, this.completedChapters);
  }

  /** 创世/伊甸暗舞台阶段统一抑制全卷章号图层；退出时按真实状态精确恢复 */
  public setSuppressed(suppressed: boolean): void {
    if (this.suppressed === suppressed) return;
    this.suppressed = suppressed;
    if (suppressed) {
      this.clearPeekTimer();
      this.clearFlashTimer();
      this.peekingOthers = false;
      this.activeFlashing = false;
    }
    this.syncVisibility(true);
  }

  /**
   * 同步朗读播放与节号状态：
   * - 播放中默认隐藏全部章号；仅进入第 1 节时短暂亮显 3 秒后自动淡出
   * - 暂停时恢复当前激活章弱化静息态（0.68）
   */
  public setPlaybackState(playing: boolean, verse: number, chapterKey: string): void {
    const startedPlaying = playing && !this.playing;
    const stoppedPlaying = !playing && this.playing;
    const chapterChanged = chapterKey !== this.lastChapterKey;
    const enteredVerse1 = verse === 1 && (this.lastVerse !== 1 || chapterChanged || startedPlaying);

    this.playing = playing;
    this.lastVerse = verse;
    this.lastChapterKey = chapterKey;

    if (this.suppressed) return;

    if (playing) {
      if (enteredVerse1) {
        this.clearPeekTimer();
        this.peekingOthers = false;
        this.startFlash();
        return;
      }
      if (startedPlaying) {
        this.clearPeekTimer();
        this.clearFlashTimer();
        this.peekingOthers = false;
        this.activeFlashing = false;
        this.syncVisibility();
        return;
      }
      if (chapterChanged && verse !== 1) {
        this.clearPeekTimer();
        this.clearFlashTimer();
        this.peekingOthers = false;
        this.activeFlashing = false;
        this.syncVisibility();
        return;
      }
      if (verse >= 3 && this.activeFlashing) {
        this.clearFlashTimer();
        this.activeFlashing = false;
        this.syncVisibility();
      }
      return;
    }

    if (stoppedPlaying || chapterChanged) {
      if (stoppedPlaying) {
        this.clearFlashTimer();
        this.activeFlashing = false;
      }
      if (chapterChanged && this.peekingOthers) {
        this.clearPeekTimer();
        this.peekingOthers = false;
      }
      this.syncVisibility();
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.clearPeekTimer();
    this.clearFlashTimer();
    for (const timerId of this.hideTimerByLayer.values()) window.clearTimeout(timerId);
    this.hideTimerByLayer.clear();
    for (const rafId of this.fadeInRafIds) cancelAnimationFrame(rafId);
    this.fadeInRafIds.clear();
  }

  private isActiveVisible(): boolean {
    return !this.suppressed && Boolean(this.route) && (!this.playing || this.activeFlashing || this.peekingOthers);
  }

  private bindInteractions(): void {
    this.map.on('click', LAYER_ACTIVE, () => {
      if (this.disposed || this.suppressed || !this.isActiveVisible()) return;
      if (this.peekingOthers) this.stopPeek();
      else this.startPeek();
    });

    this.map.on('click', LAYER_OTHERS, (e) => {
      if (this.disposed || this.suppressed || !this.peekingOthers) return;
      const ch = Number(e.features?.[0]?.properties?.chapter);
      if (!Number.isFinite(ch) || ch <= 0) return;
      this.stopPeek();
      this.onSelectChapter?.(ch);
    });

    this.map.on('mouseenter', LAYER_ACTIVE, () => {
      if (!this.suppressed && this.isActiveVisible()) {
        this.map.getCanvas().style.cursor = 'pointer';
      }
    });
    this.map.on('mouseleave', LAYER_ACTIVE, () => {
      this.map.getCanvas().style.cursor = '';
    });

    this.map.on('mousemove', LAYER_OTHERS, (e) => {
      if (this.suppressed || !this.peekingOthers) {
        this.map.getCanvas().style.cursor = '';
        return;
      }
      const ch = Number(e.features?.[0]?.properties?.chapter);
      this.map.getCanvas().style.cursor = Number.isFinite(ch) && ch > 0 ? 'pointer' : '';
    });
    this.map.on('mouseleave', LAYER_OTHERS, () => {
      this.map.getCanvas().style.cursor = '';
    });

    this.map.on('click', (e) => {
      if (this.disposed || !this.peekingOthers) return;
      const checkLayers = [LAYER_ACTIVE, LAYER_OTHERS].filter((id) => Boolean(this.map.getLayer(id)));
      if (checkLayers.length === 0) return;
      const hit = this.map.queryRenderedFeatures(e.point, { layers: checkLayers });
      if (hit.length === 0) this.stopPeek();
    });
  }

  private startPeek(): void {
    this.clearPeekTimer();
    this.peekingOthers = true;
    this.syncVisibility();
    this.peekTimerId = window.setTimeout(() => {
      this.peekTimerId = null;
      if (this.disposed) return;
      this.peekingOthers = false;
      this.syncVisibility();
    }, PEEK_DURATION_MS);
  }

  private stopPeek(): void {
    if (!this.peekingOthers && this.peekTimerId === null) return;
    this.clearPeekTimer();
    this.peekingOthers = false;
    this.syncVisibility();
  }

  private startFlash(): void {
    this.clearFlashTimer();
    this.activeFlashing = true;
    this.syncVisibility();
    this.flashTimerId = window.setTimeout(() => {
      this.flashTimerId = null;
      if (this.disposed) return;
      this.activeFlashing = false;
      this.syncVisibility();
    }, FLASH_DURATION_MS);
  }

  private clearPeekTimer(): void {
    if (this.peekTimerId !== null) {
      window.clearTimeout(this.peekTimerId);
      this.peekTimerId = null;
    }
  }

  private clearFlashTimer(): void {
    if (this.flashTimerId !== null) {
      window.clearTimeout(this.flashTimerId);
      this.flashTimerId = null;
    }
  }

  private syncVisibility(instant = false): void {
    if (this.disposed) return;
    const showActive = this.isActiveVisible();
    const activeOpacity = !showActive
      ? 0
      : this.peekingOthers || this.activeFlashing
        ? ACTIVE_FOCUS_OPACITY
        : ACTIVE_IDLE_OPACITY;

    const showOthers = !this.suppressed && Boolean(this.route) && this.peekingOthers;

    this.applyLayerState(LAYER_ACTIVE, 'icon-opacity', activeOpacity, instant);
    this.applyLayerState(LAYER_OTHERS, 'icon-opacity', showOthers ? OTHERS_BADGE_OPACITY : 0, instant);
    this.applyLayerState(LAYER_LINE_SOLID, 'line-opacity', showOthers ? ROUTE_SOLID_OPACITY : 0, instant);
    this.applyLayerState(LAYER_LINE_DASHED, 'line-opacity', showOthers ? ROUTE_DASHED_OPACITY : 0, instant);
    this.applyLayerState(LAYER_LINE_CASING, 'line-opacity', 0, true);
  }

  private applyLayerState(
    layerId: string,
    opacityProp: 'icon-opacity' | 'line-opacity',
    targetOpacity: number,
    instant: boolean,
  ): void {
    if (!this.map.getLayer(layerId)) return;
    const pendingHide = this.hideTimerByLayer.get(layerId);
    if (pendingHide !== undefined) {
      window.clearTimeout(pendingHide);
      this.hideTimerByLayer.delete(layerId);
    }

    this.desiredOpacity.set(layerId, targetOpacity);
    if (targetOpacity > 0) {
      if (instant) {
        this.map.setLayoutProperty(layerId, 'visibility', 'visible');
        this.map.setPaintProperty(layerId, opacityProp, targetOpacity);
        return;
      }
      const curVis = this.map.getLayoutProperty(layerId, 'visibility');
      if (curVis === 'none') {
        this.map.setPaintProperty(layerId, opacityProp, 0);
        this.map.setLayoutProperty(layerId, 'visibility', 'visible');
        let rafId = 0;
        rafId = requestAnimationFrame(() => {
          this.fadeInRafIds.delete(rafId);
          if (this.disposed || !this.map.getLayer(layerId)) return;
          const next = this.desiredOpacity.get(layerId) ?? 0;
          if (next > 0) this.map.setPaintProperty(layerId, opacityProp, next);
        });
        this.fadeInRafIds.add(rafId);
      } else {
        this.map.setPaintProperty(layerId, opacityProp, targetOpacity);
      }
      return;
    }

    this.map.setPaintProperty(layerId, opacityProp, 0);
    if (instant) {
      this.map.setLayoutProperty(layerId, 'visibility', 'none');
      return;
    }
    if (this.map.getLayoutProperty(layerId, 'visibility') !== 'none') {
      const timerId = window.setTimeout(() => {
        this.hideTimerByLayer.delete(layerId);
        if (this.disposed || !this.map.getLayer(layerId)) return;
        if ((this.desiredOpacity.get(layerId) ?? 0) <= 0) {
          this.map.setLayoutProperty(layerId, 'visibility', 'none');
        }
      }, FADE_OUT_HIDE_MS);
      this.hideTimerByLayer.set(layerId, timerId);
    }
  }
}
