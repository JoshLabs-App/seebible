/**
 * 网址 ?site=<展品或展馆 id> 落地（D-382）：首帧后懒加载博物馆请求构造，
 * 交给与博物馆「去地图看」同一个 focus 函数；未知 id 忽略。
 */

import { useEffect, useRef, useState } from 'preact/hooks';
import type { Museum3DFocusRequest } from '../../data/archaeology/museumSiteCameras';

function useSiteDeepLink(
  siteId: string | null,
  mapFirstFrameReady: boolean,
  focus: (req: Museum3DFocusRequest) => void,
): void {
  useEffect(() => {
    if (!siteId || !mapFirstFrameReady) return;
    let alive = true;
    void import('./museumFocusRequests')
      .then((m) => m.resolveSiteFocusRequest(siteId))
      .then((req) => { if (alive && req) focus(req); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [siteId, mapFirstFrameReady]);
}

interface HostFocusAsk {
  id: number;
  focus?: Museum3DFocusRequest;
  landmarkId?: string;
}

/** 寻到 App 的博物馆点「去地图看」（D-526）：外壳切到地图页后把要看的现场原样转来，收到即回执，首帧好了再飞过去 */
function useHostMapFocus(
  ready: boolean,
  focusSite: (req: Museum3DFocusRequest) => void,
  showLandmark: (landmarkId: string) => void,
): void {
  const [ask, setAsk] = useState<HostFocusAsk | null>(null);
  const lastId = useRef(0);
  useEffect(() => {
    const onMsg = (ev: MessageEvent) => {
      const d = ev.data as (HostFocusAsk & { type?: string }) | null;
      if (ev.source !== window.parent || d?.type !== 'askbible:focus-museum' || typeof d.id !== 'number') return;
      window.parent.postMessage({ type: 'kandao:museum-focused', id: d.id }, '*');
      if (d.id === lastId.current) return;
      lastId.current = d.id;
      setAsk({ id: d.id, focus: d.focus, landmarkId: d.landmarkId });
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);
  useEffect(() => {
    if (!ask || !ready) return;
    if (ask.landmarkId) showLandmark(ask.landmarkId);
    else if (Number.isFinite(ask.focus?.lat) && Number.isFinite(ask.focus?.lon)) focusSite(ask.focus as Museum3DFocusRequest);
  }, [ask, ready]);
}

/** 从外面落到博物馆现场的两条路：网址 ?site= 与寻到 App 转来的现场 */
export function useMuseumLandings(
  siteId: string | null,
  ready: boolean,
  focusSite: (req: Museum3DFocusRequest) => void,
  showLandmark: (landmarkId: string) => void,
): void {
  useSiteDeepLink(siteId, ready, focusSite);
  useHostMapFocus(ready, focusSite, showLandmark);
}
