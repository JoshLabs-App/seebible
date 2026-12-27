/**
 * 古沙盘 ⇄ 卫星图平滑切换控制器：
 * - 切到卫星时先在古沙盘下方挂载并等待当前视口卫星瓦片就绪（附 650ms 兜底），
 *   随后 240ms 平滑淡出古沙盘，杜绝先闪出一屏低级极粗卫星照片；
 * - 切回古沙盘时立即关闭卫星层并恢复全部古沙盘矢量与水系图层。
 */

import type * as maplibregl from 'maplibre-gl';
import { setMapLayersVisibility } from './cameraApproach';
import { ensureSatelliteImageryLayer } from './basemapStyleBuilder';
import type { SeamlessBasemapStyle } from './typesAndTargets';

export const PARCHMENT_LAYER_IDS = [
  'ancient-sea-base',
  'ancient-parchment-relief',
  'ancient-macro-sea-relief',
  'ancient-ocean-vector',
  'ancient-ocean-waves',
  'ancient-ocean-shelf',
  'ancient-ocean-shore',
  'ancient-ocean-shore-near',
  'ancient-ocean-sand-blend',
  'ancient-ocean-foam',
  'ancient-ocean-surf-outer',
  'jordan-rift-valley-land',
  'ancient-lakes-fill',
  'ancient-lakes-shore',
  'ancient-lakes-inner-rim',
  'ancient-rivers-bank',
  'ancient-rivers-line',
] as const;

const SATELLITE_LAYER_IDS = ['ancient-satellite-veil', 'ancient-earth-raster'] as const;
const SATELLITE_READY_TIMEOUT_MS = 650;
const FADE_DURATION_MS = 240;

export class BasemapTransitionController {
  private token = 0;
  private cleanupPending: (() => void) | null = null;

  public apply(
    map: maplibregl.Map,
    style: SeamlessBasemapStyle,
    imageryUrl: string,
    isDisposed: () => boolean,
    afterApply?: () => void,
  ): void {
    const runToken = ++this.token;
    this.cancelPending();

    if (style === 'parchment') {
      setMapLayersVisibility(map, PARCHMENT_LAYER_IDS, true);
      this.resetReliefOpacity(map);
      setMapLayersVisibility(map, SATELLITE_LAYER_IDS, false);
      afterApply?.();
      map.triggerRepaint();
      return;
    }

    const startSatelliteSequence = () => {
      if (isDisposed() || runToken !== this.token) return;
      ensureSatelliteImageryLayer(map, imageryUrl);
      // 先在古沙盘之下静默拉取当前视口清晰卫星瓦片，不让低级粗照片裸露
      setMapLayersVisibility(map, SATELLITE_LAYER_IDS, true);
      afterApply?.();
      map.triggerRepaint();

      let startedFade = false;
      let timerId: number | null = null;
      let rafId = 0;

      const cleanup = () => {
        map.off('sourcedata', onSourceData);
        if (timerId !== null) {
          window.clearTimeout(timerId);
          timerId = null;
        }
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      };

      const beginCrossFade = () => {
        if (startedFade || isDisposed() || runToken !== this.token) return;
        startedFade = true;
        map.off('sourcedata', onSourceData);
        if (timerId !== null) {
          window.clearTimeout(timerId);
          timerId = null;
        }
        const t0 = performance.now();
        const step = (now: number) => {
          if (isDisposed() || runToken !== this.token) return;
          const p = Math.min(1, (now - t0) / FADE_DURATION_MS);
          const alpha = 1 - p * p * (3 - 2 * p);
          if (map.getLayer('ancient-parchment-relief')) {
            map.setPaintProperty('ancient-parchment-relief', 'color-relief-opacity', alpha);
          }
          if (map.getLayer('ancient-macro-sea-relief')) {
            map.setPaintProperty('ancient-macro-sea-relief', 'color-relief-opacity', alpha);
          }
          if (p < 1) {
            map.triggerRepaint();
            rafId = requestAnimationFrame(step);
            return;
          }
          setMapLayersVisibility(map, PARCHMENT_LAYER_IDS, false);
          this.resetReliefOpacity(map);
          this.cleanupPending = null;
          map.triggerRepaint();
        };
        rafId = requestAnimationFrame(step);
      };

      const onSourceData = (e: maplibregl.MapSourceDataEvent) => {
        if (e.sourceId === 'ancient-imagery' && e.isSourceLoaded) {
          beginCrossFade();
        }
      };

      const srcReady = map.getSource('ancient-imagery') && map.isSourceLoaded('ancient-imagery');
      if (srcReady) {
        beginCrossFade();
      } else {
        map.on('sourcedata', onSourceData);
        timerId = window.setTimeout(beginCrossFade, SATELLITE_READY_TIMEOUT_MS);
      }
      this.cleanupPending = cleanup;
    };

    if (map.getStyle()) startSatelliteSequence();
    else map.once('style.load', startSatelliteSequence);
  }

  private resetReliefOpacity(map: maplibregl.Map): void {
    if (map.getLayer('ancient-parchment-relief')) {
      map.setPaintProperty('ancient-parchment-relief', 'color-relief-opacity', 1);
    }
    if (map.getLayer('ancient-macro-sea-relief')) {
      map.setPaintProperty('ancient-macro-sea-relief', 'color-relief-opacity', 1);
    }
  }

  private cancelPending(): void {
    this.cleanupPending?.();
    this.cleanupPending = null;
  }

  public dispose(): void {
    this.token++;
    this.cancelPending();
  }
}
