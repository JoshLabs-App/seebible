/**
 * 无缝 3D 圣经世界超轻直达入口壳（绕开 101 KB gzip 传统沙盘 App.tsx）
 * 仅在用户主动切入经典沙盘或太空模式时才按需动态加载 App.tsx。
 */

import '../../styles/app.css';
import type { ComponentType } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { ShellErrorBoundary } from '../../components/ShellErrorBoundary';
import { SeamlessAtlasView } from './SeamlessAtlasView';
import { setEmbedRouteView } from './embedRouteView';
import { parseSeamlessQueryParams } from './seamlessHelpers';
import type { SeamlessTabId } from './SeamlessJourneyDock';
import type { ShortPathLanding } from './useSeamlessEffects';
import { seamlessAtlasOpen, themeMode } from '../../state/worldSignals';
import { parseDeepLinkParams } from '../../utils/askbibleBridge';
import { handleAuthReturnRoute } from '../../utils/authReturn';
import {
  commitPendingPackSwap,
  getNativeShellProtocolVersion,
  onNativeEvent,
  resolveSafeDeepLinkRoute,
  syncStatusBarStyle,
} from '../../utils/nativeBridge';
import { BIBLE_LANDMARK_BY_ID, warmFullBibleRoutes } from '../../data/bibleAllRoutes';
import { revealBootUi } from '../../utils/bootCurtain';

type ClassicExitKind = 'world' | 'deepspace';

/** 生产站挂在 /web 基座下：/web/shechem 要先剥基座再解析短路径，否则 slug 会变成 'web' */
function currentRawPath(): string {
  return typeof window === 'undefined' ? '/' : window.location.pathname.replace(/^\/web(?=\/|$)/i, '') || '/';
}

export function SeamlessRoot() {
  const [classicExit, setClassicExit] = useState<ClassicExitKind | null>(null);
  const [ClassicApp, setClassicApp] = useState<ComponentType<{
    skipBootSeamless?: ClassicExitKind;
  }> | null>(null);

  const [deepLink] = useState(() =>
    typeof window !== 'undefined' ? parseDeepLinkParams(window.location.search) : parseDeepLinkParams(''),
  );
  const [initialTargetId, setInitialTargetId] = useState<string | undefined>(undefined);
  // 短路径（/capernaum、/shechem 等）：解析完之前地图先不启动，解析出的地标直接当开图镜头，
  // 不再先去首页镜头下载一遍地形、再飞到目的地又下载一遍（D-517）
  // 嵌入页带 ?landmark=<地点 id>（D-542，AskBible 地点卡片「在地图上看」）：和地名短链走同一条路，先解析再在那里开图
  const [embedLandmarkId] = useState(() => (deepLink.embed ? parseSeamlessQueryParams().landmarkId : null));
  // 嵌入页带 ?route=<路线 id 或行程 id>（D-548，AskBible 读经页路线图点进来）：先解析出整条路线和本章那一段，地图直接正俯视开在上面
  const [embedRouteId] = useState(() => (deepLink.embed && !embedLandmarkId ? parseSeamlessQueryParams().routeId : null));
  const [shortPathLanding, setShortPathLanding] = useState<ShortPathLanding>(() =>
    !embedLandmarkId && !embedRouteId && /^\/(?:(?:museum|atlas|map|earth)(?:\/|$)|$)/i.test(currentRawPath()) ? null : 'pending',
  );
  useEffect(() => {
    if (shortPathLanding !== 'pending') return;
    let alive = true;
    const q = parseSeamlessQueryParams();
    const routeView = embedRouteId ? import('./embedRouteResolve').then((m) => m.resolveEmbedRoute(embedRouteId, q.bookId, q.chapter)).catch(() => null) : null;
    void Promise.all([warmFullBibleRoutes(), import('../../utils/shortLinks'), routeView]).then(([, mod, view]) => {
      if (!alive) return;
      setEmbedRouteView(view);
      const target = mod.resolveShortPath(currentRawPath(), window.location.search);
      if (target?.seamlessTargetId && !embedLandmarkId) setInitialTargetId(target.seamlessTargetId);
      const landmarkId = embedLandmarkId ?? (!target?.seamlessTargetId && target && 'landmarkId' in target ? target.landmarkId : undefined);
      // 资料卡里的展馆图是这一页的主内容：和卡片同时去取，不等卡片画完（D-518）
      void Promise.all([import('../../data/archaeology/museumHallByLandmark'), import('../../data/archaeology/museumPackLoader')]).then(([halls, packs]) => {
        const hall = halls.museumHallForLandmark(landmarkId);
        if (hall) void packs.loadMuseumCityPack(hall).catch(() => undefined);
      }, () => undefined);
      setShortPathLanding((landmarkId && BIBLE_LANDMARK_BY_ID.get(landmarkId)) || null);
    }).catch(() => {
      // 解析包下载失败：照常从首页镜头开图，不能让地图一直等着
      if (alive) setShortPathLanding(null);
    });
    return () => {
      alive = false;
    };
  }, []);
  const [initialTab] = useState<SeamlessTabId | undefined>(() => {
    if (typeof window === 'undefined') return undefined;
    const p = currentRawPath();
    if (p === '/museum' || p.startsWith('/museum/')) return 'museum';
    const raw = new URLSearchParams(window.location.search).get('tab')?.trim().toLowerCase();
    return raw === 'journey' || raw === 'read' || raw === 'scripture' || raw === 'bible' || raw === 'museum' || raw === 'explore' ? raw : undefined;
  });

  useEffect(() => {
    seamlessAtlasOpen.value = classicExit === null;
  }, [classicExit]);

  // 界面挂上就撤顶层封面：经文、播放条先出，地图在模糊底图下载好再淡入（D-500）
  useEffect(() => {
    revealBootUi();
  }, []);

  useEffect(() => {
    syncStatusBarStyle(themeMode.value === 'dark' ? 'light' : 'dark');
  }, [themeMode.value]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let legacyPendingSwap = false;
    const unsubscribe = onNativeEvent((event) => {
      if (event.type === 'packReadyToSwap') {
        legacyPendingSwap = true;
        return;
      }
      if (event.type === 'deepLink') {
        const rawUrl = typeof event.payload?.url === 'string' ? event.payload.url : '';
        const safeRoute = rawUrl ? resolveSafeDeepLinkRoute(rawUrl) : null;
        if (!safeRoute || handleAuthReturnRoute(safeRoute)) return;
        const currentRoute = `${window.location.pathname}${window.location.search}${window.location.hash}`;
        if (safeRoute !== currentRoute) {
          window.history.replaceState(null, '', safeRoute);
          window.location.reload();
        }
      }
    });
    const onVisibilityChange = () => {
      if (document.hidden && legacyPendingSwap && getNativeShellProtocolVersion() < 1) {
        legacyPendingSwap = false;
        commitPendingPackSwap();
        window.location.reload();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (!classicExit || ClassicApp) return;
    let alive = true;
    void import('../../App').then((mod) => {
      if (alive) setClassicApp(() => mod.App);
    });
    return () => {
      alive = false;
    };
  }, [classicExit, ClassicApp]);

  if (classicExit && ClassicApp) {
    return (
      <ShellErrorBoundary>
        <ClassicApp skipBootSeamless={classicExit} />
      </ShellErrorBoundary>
    );
  }

  return (
    <ShellErrorBoundary>
      <SeamlessAtlasView
        initialTab={initialTab}
        embedMode={deepLink.embed}
        embedBottomOffset={deepLink.embedBottomOffset}
        embedTopOffset={deepLink.embedTopOffset}
        initialTargetId={initialTargetId}
        shortPathLanding={shortPathLanding}
        onEnterDeepSpace={() => {
          // 与壳层同一道「沉入深空」幕布（D-506）：幕盖上再换画面，宇宙层画出第一帧再揭幕；幕布加载失败照常切
          const go = () => {
            seamlessAtlasOpen.value = false;
            setClassicExit('deepspace');
          };
          void import('../shell/deepSpaceHandoff').then((m) => m.handoffToDeepSpace(go), go);
        }}
        onClose={() => {
          seamlessAtlasOpen.value = false;
          setClassicExit('world');
        }}
      />
    </ShellErrorBoundary>
  );
}
