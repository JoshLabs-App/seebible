/**
 * 嵌入标点接线（接口见 embedMarkers.ts 头注）：网址 markers 开图即画、selected 高亮并定位；
 * 宿主 postMessage 换标点 / 飞到某个标点；地图就绪回报 kandao:ready，点标点回报 kandao:marker-click。
 * 入站只认白名单源；出站 targetOrigin 优先 document.referrer 的源，其次已验证的宿主源，最后 '*'
 * （只发 id，不带敏感数据）。没有标点时不画、不飞，地图行为与原来完全一致。
 */

import { useEffect, useRef } from 'preact/hooks';
import type { SeamlessAtlasEngine } from '../../engine/SeamlessAtlasEngine';
import { clearEmbedMarkers, showEmbedMarkers } from '../../engine/seamless/embedMarkerLayers';
import {
  embedMarkerFocusZoom,
  embedMarkersBounds,
  hostTargetOrigin,
  isAllowedHostOrigin,
  parseEmbedMarkersParam,
  sanitizeEmbedMarkers,
  type EmbedMarker,
} from './embedMarkers';

interface UseEmbedMarkersOptions {
  /** 地图首帧好了才能画标点、飞镜头、回报 ready */
  ready: boolean;
  engineRef: { current: SeamlessAtlasEngine | null };
  /** 有标点要显示时把界面切到地图页并交出镜头（宿主专题主图不能被读经页盖住） */
  onActivate: () => void;
}

/** 网址里带了标点（开图落点判定用：和 landmark / route 一样落在地图页） */
export function hasEmbedMarkersParam(): boolean {
  return typeof window !== 'undefined' && parseEmbedMarkersParam(window.location.search).markers.length > 0;
}

export function useEmbedMarkers({ ready, engineRef, onActivate }: UseEmbedMarkersOptions): void {
  const initialRef = useRef<{ markers: EmbedMarker[]; selectedId: string | null } | null>(null);
  if (initialRef.current === null) {
    initialRef.current = typeof window === 'undefined'
      ? { markers: [], selectedId: null }
      : parseEmbedMarkersParam(window.location.search);
  }
  const markersRef = useRef<EmbedMarker[]>(initialRef.current.markers);
  const selectedRef = useRef<string | null>(initialRef.current.selectedId);
  const readyRef = useRef(false);
  const readySentRef = useRef(false);
  const hostOriginRef = useRef<string | null>(null);
  const activateRef = useRef(onActivate);
  activateRef.current = onActivate;

  useEffect(() => {
    const postToHost = (msg: Record<string, unknown>): void => {
      if (window.parent === window) return;
      const fromReferrer = hostTargetOrigin(document.referrer);
      const target = fromReferrer !== '*' ? fromReferrer : (hostOriginRef.current ?? '*');
      try {
        window.parent.postMessage(msg, target);
      } catch {
        /* 宿主已关掉等情况忽略 */
      }
    };

    const apply = (): void => {
      const engine = engineRef.current;
      if (!engine || !readyRef.current) return;
      const markers = markersRef.current;
      engine.withMap((map) => {
        if (markers.length === 0) clearEmbedMarkers(map);
        else showEmbedMarkers(map, markers, selectedRef.current, (id) => {
          selectedRef.current = id;
          apply();
          postToHost({ type: 'kandao:marker-click', id });
        });
      });
    };

    const focusMarker = (marker: EmbedMarker): void => {
      const engine = engineRef.current;
      if (!engine || !readyRef.current) return;
      activateRef.current();
      engine.stopDirectedMotion();
      const zoom = embedMarkerFocusZoom(markersRef.current, window.innerWidth, window.innerHeight);
      engine.flyToLatLon(marker.lat, marker.lng, zoom, 38);
    };

    const fitAll = (): void => {
      const engine = engineRef.current;
      const bounds = embedMarkersBounds(markersRef.current);
      if (!engine || !readyRef.current || !bounds) return;
      activateRef.current();
      engine.stopDirectedMotion();
      if (markersRef.current.length === 1) {
        focusMarker(markersRef.current[0]);
        return;
      }
      engine.claimDirectedCamera()?.map.fitBounds(bounds, {
        padding: { top: 64, bottom: 64, left: 48, right: 48 },
        pitch: 0, bearing: 0, duration: 900, essential: true,
      });
    };

    const setMarkers = (markers: EmbedMarker[], selectedId: string | null, moveCamera: boolean): void => {
      markersRef.current = markers;
      selectedRef.current = selectedId;
      if (markers.length > 0) activateRef.current();
      apply();
      if (!moveCamera || markers.length === 0) return;
      const selected = selectedId ? markers.find((m) => m.id === selectedId) : undefined;
      if (selected) focusMarker(selected);
      else fitAll();
    };

    // 地图就绪这一刻：先把网址标点画上、定位，再回报 ready（宿主收到 ready 后发的 set-markers 直接生效）
    if (ready && !readyRef.current) {
      readyRef.current = true;
      if (markersRef.current.length > 0) {
        setMarkers(markersRef.current, selectedRef.current, true);
      }
      if (!readySentRef.current) {
        readySentRef.current = true;
        postToHost({ type: 'kandao:ready' });
      }
    }

    const onMessage = (ev: MessageEvent): void => {
      if (!isAllowedHostOrigin(ev.origin || '')) return;
      const d = ev.data as { type?: unknown; markers?: unknown; selectedId?: unknown; id?: unknown } | null;
      if (!d || typeof d.type !== 'string') return;
      if (d.type === 'kandao:set-markers') {
        hostOriginRef.current = ev.origin;
        const selectedId = typeof d.selectedId === 'string' && d.selectedId ? d.selectedId : null;
        setMarkers(sanitizeEmbedMarkers(d.markers), selectedId, true);
      } else if (d.type === 'kandao:focus-marker' && typeof d.id === 'string') {
        hostOriginRef.current = ev.origin;
        const marker = markersRef.current.find((m) => m.id === d.id);
        if (!marker) return;
        selectedRef.current = marker.id;
        apply();
        focusMarker(marker);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [ready, engineRef]);

  // 卸载时撤标点图层（切经典沙盘 / 深空时不留残影）
  useEffect(() => () => {
    try {
      engineRef.current?.withMap((map) => clearEmbedMarkers(map));
    } catch {
      /* 引擎已销毁 */
    }
  }, [engineRef]);
}
