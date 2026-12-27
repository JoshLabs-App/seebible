import type { RefObject } from 'preact';
import { useEffect } from 'preact/hooks';
import type { BibleWorldScene } from '../../engine/BibleWorldScene';
import { findBookSpec, parseDeepLinkParams, type DeepLinkIntent } from '../../utils/askbibleBridge';
import {
  commitPendingPackSwap,
  getNativeShellProtocolVersion,
  onNativeEvent,
  resolveSafeDeepLinkRoute,
} from '../../utils/nativeBridge';
import { installCosmicShellInset } from './cosmicShellInset';
import { extractSearchFromUrl } from './shellConstants';
import {
  applyDeepLinkToWorld,
  canShellGoBack,
  handleShellSystemBack,
  type NavigationCallbacks,
} from './shellNavigation';

export interface GlobalShellListenersOptions {
  worldRef: RefObject<BibleWorldScene | null>;
  audioRef: RefObject<HTMLAudioElement | null>;
  pendingSwapRef: { current: boolean };
  deferredInstallPromptRef: { current: { prompt: () => Promise<void> } | null };
  deepLink: DeepLinkIntent;
  navCallbacksRef: { current: NavigationCallbacks };
  controlAudioRef: { current: (mode: 'toggle' | 'play' | 'pause') => void };
}

export function useGlobalShellListeners({
  worldRef,
  audioRef,
  pendingSwapRef,
  deferredInstallPromptRef,
  deepLink,
  navCallbacksRef,
  controlAudioRef,
}: GlobalShellListenersOptions): void {
  // 太空段避开外壳底栏与播放坞（地图页卸载后没人收这两条消息）
  useEffect(
    () => installCosmicShellInset(deepLink.embed, deepLink.embedBottomOffset),
    [deepLink.embed, deepLink.embedBottomOffset],
  );
  useEffect(() => {
    window.__seebibleCanGoBack = () => canShellGoBack();
    const onParentMessage = (ev: MessageEvent) => {
      if (!ev.origin) return;
      try {
        const u = new URL(ev.origin);
        const allowed =
          u.hostname === 'askbible.me' ||
          u.hostname.endsWith('.askbible.me') ||
          u.hostname === 'localhost' ||
          u.hostname === '127.0.0.1';
        if (!allowed) return;
      } catch {
        return;
      }
      const data = ev.data as { type?: string; bookId?: string; chapter?: number } | null;
      if (!data || data.type !== 'askbible:navigate' || typeof data.bookId !== 'string') return;
      const spec = findBookSpec(data.bookId);
      const ch = typeof data.chapter === 'number' && data.chapter >= 1 ? Math.floor(data.chapter) : 1;
      if (worldRef.current) {
        applyDeepLinkToWorld(
          {
            ...deepLink,
            bookId: spec ? spec.id : data.bookId.trim().toUpperCase(),
            chapter: ch,
            sceneId: null,
            eraId: null,
            routeId: null,
            landmarkId: null,
          },
          worldRef.current,
          navCallbacksRef.current,
          true,
        );
      }
    };
    window.addEventListener('message', onParentMessage);

    const unsubscribeNative = onNativeEvent((event) => {
      if (event.type === 'systemBack') handleShellSystemBack(worldRef.current);
      else if (event.type === 'audioToggle') controlAudioRef.current('toggle');
      else if (event.type === 'audioPause') controlAudioRef.current('pause');
      else if (event.type === 'audioPlay') controlAudioRef.current('play');
      else if (event.type === 'deepLink') {
        const rawUrl = typeof event.payload?.url === 'string' ? event.payload.url : '';
        const safeRoute = rawUrl ? resolveSafeDeepLinkRoute(rawUrl) : null;
        if (safeRoute && !safeRoute.startsWith('/auth-return') && worldRef.current) {
          applyDeepLinkToWorld(
            parseDeepLinkParams(extractSearchFromUrl(safeRoute)),
            worldRef.current,
            navCallbacksRef.current,
            true,
          );
        }
      } else if (event.type === 'packReadyToSwap') {
        pendingSwapRef.current = true;
      }
    });

    const onVisibilityChange = () => {
      // 新版不死壳（shellProtocolVersion >= 1）由原生后台生命周期主导原子切包并重置看门狗
      if (document.hidden && pendingSwapRef.current && getNativeShellProtocolVersion() < 1) {
        pendingSwapRef.current = false;
        commitPendingPackSwap();
        window.location.reload();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const onBeforeInstall = (ev: Event) => {
      ev.preventDefault();
      deferredInstallPromptRef.current = ev as unknown as { prompt: () => Promise<void> };
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    return () => {
      window.removeEventListener('message', onParentMessage);
      unsubscribeNative();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      delete window.__seebibleCanGoBack;
      delete window.renderAt;
      delete window.setCosmicScale;
      delete window.showGenesisMap;
      delete window.openScene;
      audioRef.current?.pause();
      worldRef.current?.dispose();
      worldRef.current = null;
    };
  }, []);
}
