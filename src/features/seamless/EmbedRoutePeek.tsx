/**
 * 嵌入页按路线打开时的底部小条（D-548）：小窗口里先让读者看见整条路线和本章走的那一段，
 * 点小条才回到那一章平常的读经地图（经文条、人物、拉杆都回来）。样式与按地点打开的小条同一套。
 */

import { useEffect } from 'preact/hooks';
import { SfIcon } from '../../components/SfIcons';
import type { SeamlessAtlasEngine } from '../../engine/SeamlessAtlasEngine';
import { applyRouteShotLook, clearEmbedRouteLegs, showEmbedRouteLegs } from '../../engine/seamless/embedRouteLayers';
import { EMBED_ROUTE_PADDING, type EmbedRouteView } from './embedRouteView';
import '../../styles/seamless/landmark-peek.css';

interface EmbedRoutePeekProps {
  view: EmbedRouteView;
  /** 地图首帧好了才能画线、取景 */
  ready: boolean;
  engineRef: { current: SeamlessAtlasEngine | null };
  onOpen: () => void;
}

/** 出静态路线图（scripts/route-shots）：不出小条，四边留白一样，画面收干净后在 <html> 上标 data-route-shot="ready" */
const SHOT = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('shot') === '1';
const SHOT_PADDING = { top: 34, bottom: 34, left: 40, right: 40 } as const;

export function EmbedRoutePeek({ view, ready, engineRef, onOpen }: EmbedRoutePeekProps) {
  useEffect(() => {
    const engine = engineRef.current;
    if (!ready || !engine) return;
    let touched = false;
    const fit = () => {
      if (touched) return;
      engine.claimDirectedCamera()?.map.fitBounds(view.bounds, { padding: SHOT ? SHOT_PADDING : EMBED_ROUTE_PADDING, pitch: 0, bearing: 0, duration: 0 });
    };
    const onTouch = () => { touched = true; };
    engine.lockBottomInset(true);
    engine.setSelectedRoute(view.routeId);
    if (view.placeIds.length > 0) engine.setChapterFocusPlaces(view.placeIds);
    engine.withMap((map) => {
      showEmbedRouteLegs(map, view.legs, view.background);
      for (const ev of ['dragstart', 'wheel', 'touchstart'] as const) map.on(ev, onTouch);
    });
    fit();
    let shotTimer = 0;
    if (SHOT) {
      // 地名、路线图层是首帧后才补上的：每秒收一次，到齐并且地图静下来才算好
      shotTimer = window.setInterval(() => engine.withMap((map) => {
        if (!applyRouteShotLook(map) || !map.areTilesLoaded() || map.isMoving()) return;
        window.clearInterval(shotTimer);
        // 海面一直在动，地图等不到「静止」事件：瓦片齐了再等半秒重画完就算好
        window.setTimeout(() => { document.documentElement.dataset.routeShot = 'ready'; }, 600);
      }), 1000);
    }
    // 外壳的窗口常常是边展开边定大小：读者没动过地图就跟着重新框一次
    window.addEventListener('resize', fit);
    return () => {
      window.removeEventListener('resize', fit);
      window.clearInterval(shotTimer);
      engine.lockBottomInset(false);
      engine.withMap((map) => {
        for (const ev of ['dragstart', 'wheel', 'touchstart'] as const) map.off(ev, onTouch);
        clearEmbedRouteLegs(map);
      });
    };
  }, [ready, view]);
  if (SHOT) return null;
  return (
    <section className="landmark-peek-dock">
      <button type="button" className="landmark-peek route-peek" aria-label={`${view.title}，点按读本章`} onClick={onOpen}>
        <span className="landmark-peek-name">{view.title}</span>
        {view.sub && <span className="landmark-peek-sub">{view.sub}</span>}
        <span className="landmark-peek-more">读本章<SfIcon name="chevron-up" size={12} /></span>
      </button>
    </section>
  );
}
