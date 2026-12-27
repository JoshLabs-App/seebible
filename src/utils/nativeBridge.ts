/**
 * 看到 · 圣经世界（SeeBible · 3D Bible Atlas）跨端统一原生桥接契约（Web ↔ Android ↔ iOS）
 * - 原生壳挂载 window.SeeBibleNative（Android @JavascriptInterface / iOS WKScriptMessageHandler 桥）
 * - 纯浏览器 / PWA 环境自动平滑降级，零报错、零外部依赖
 * - 静态契约门禁 scripts/check-contracts.mjs 校验 Web 与 Kotlin 方法名 100% 一致
 */

export type HapticKind = 'selection' | 'light' | 'medium' | 'success';
export type StatusBarStyle = 'light' | 'dark';

export interface SharePayload {
  title: string;
  text: string;
  url: string;
  imageDataUrl?: string;
}

export interface AudioPlaybackSyncPayload {
  playing: boolean;
  title: string;
  subtitle: string;
  url: string;
  positionSec: number;
  durationSec: number;
}

export interface PackStatusInfo {
  platform: 'android' | 'ios' | 'web';
  appVersion: string;
  bundleId: string;
  isHotPack: boolean;
  readyToSwap: boolean;
  verified?: boolean;
  channel?: 'stable' | 'preview';
  shellProtocolVersion?: number;
  quarantinedCount?: number;
  previousBundleId?: string | null;
  lastError?: string | null;
}

export interface PackCheckResult {
  checked: boolean;
  reachable: boolean;
  updated: boolean;
  readyToSwap: boolean;
  bundleId: string;
}

export interface SeeBibleNativeHost {
  readonly platform?: string;
  readonly appVersion?: string;
  readonly supportsDlcScheme?: boolean;
  readonly remoteOrigin?: string;
  readonly shellProtocolVersion?: number;
  getPlatform?: () => string;
  getAppVersion?: () => string;
  haptic(kind: string): void;
  setStatusBarStyle(style: string, bgHex: string): void;
  share(jsonPayload: string): boolean;
  openExternalUrl(url: string): void;
  syncAudioPlayback(jsonPayload: string): void;
  getPackStatusJson(): string;
  getDlcStatusJson?: () => string;
  clearDlcCache?: () => void;
  resetPackToBuiltin?: () => void;
  checkPackUpdateAsync(): void;
  commitPendingSwap(): void;
  reportBootHealthy?: (detailJson: string) => void;
  reportBootFailed?: (reason: string) => void;
  setPackChannel?: (channel: string) => string;
  setKeepScreenOn?: (enabled: boolean) => void;
  getRemoteOrigin?: () => string;
  refreshEndpointsAsync?: () => void;
}

export interface NativeBridgeEvent {
  type:
    | 'systemBack'
    | 'audioToggle'
    | 'audioPause'
    | 'audioPlay'
    | 'deepLink'
    | 'packReadyToSwap'
    | 'packCheckResult'
    | 'remoteOriginChanged';
  payload?: Record<string, unknown>;
}

declare global {
  interface Window {
    SeeBibleNative?: SeeBibleNativeHost;
    __seebibleDispatchNativeEvent?: (event: NativeBridgeEvent) => void;
  }
}

type EventListener = (event: NativeBridgeEvent) => void;
const listeners = new Set<EventListener>();
let pendingCheckResolve: ((res: PackCheckResult) => void) | null = null;

function ensureEventDispatcher(): void {
  if (typeof window === 'undefined') return;
  if (!window.__seebibleDispatchNativeEvent) {
    window.__seebibleDispatchNativeEvent = (event: NativeBridgeEvent) => {
      if (event.type === 'packCheckResult' && pendingCheckResolve) {
        const p = (event.payload ?? {}) as Partial<PackCheckResult>;
        const resolve = pendingCheckResolve;
        pendingCheckResolve = null;
        resolve({
          checked: Boolean(p.checked ?? true),
          reachable: Boolean(p.reachable ?? false),
          updated: Boolean(p.updated ?? false),
          readyToSwap: Boolean(p.readyToSwap ?? false),
          bundleId: typeof p.bundleId === 'string' ? p.bundleId : '',
        });
      }
      for (const fn of listeners) {
        try {
          fn(event);
        } catch {
          // 单个监听器异常不阻断其他原生事件
        }
      }
    };
  }
}

ensureEventDispatcher();

export function isNativeApp(): boolean {
  return typeof window !== 'undefined' && Boolean(window.SeeBibleNative);
}

export function getRuntimePlatform(): 'android' | 'ios' | 'web' {
  if (typeof window === 'undefined' || !window.SeeBibleNative) return 'web';
  const raw = (
    window.SeeBibleNative.getPlatform?.() ||
    window.SeeBibleNative.platform ||
    ''
  ).toLowerCase();
  if (raw === 'ios') return 'ios';
  return 'android';
}

export function onNativeEvent(fn: EventListener): () => void {
  ensureEventDispatcher();
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

let lastHapticAt = 0;

/** 触发原生线性马达震动（节流 35ms，避免高频手势抖动） */
export function triggerHaptic(kind: HapticKind = 'selection'): void {
  const now = performance.now();
  if (now - lastHapticAt < 35) return;
  lastHapticAt = now;

  if (typeof window !== 'undefined' && window.SeeBibleNative) {
    try {
      window.SeeBibleNative.haptic(kind);
      return;
    } catch {
      // ignore
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      const ms = kind === 'selection' ? 8 : kind === 'light' ? 12 : kind === 'medium' ? 20 : 28;
      navigator.vibrate(ms);
    } catch {
      // ignore
    }
  }
}

/** 同步原生状态栏图标明暗色与顶栏融合（light=浅色图标用于深空背景，dark=深色图标用于羊皮卷浅底） */
export function syncStatusBarStyle(style: StatusBarStyle, bgCssVarValue = ''): void {
  if (typeof window === 'undefined' || !window.SeeBibleNative) return;
  try {
    window.SeeBibleNative.setStatusBarStyle(style, bgCssVarValue);
  } catch {
    // ignore
  }
}

/** 调用原生系统分享，Web 端降级为 Web Share API 或剪贴板复制 */
export async function shareContent(payload: SharePayload): Promise<boolean> {
  if (typeof window !== 'undefined' && window.SeeBibleNative) {
    try {
      return Boolean(window.SeeBibleNative.share(JSON.stringify(payload)));
    } catch {
      return false;
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share(payload);
      return true;
    } catch {
      return false;
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(`${payload.title}\n${payload.url}`);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

/** 打开外部链接或兄弟应用（如 AskBible.me） */
export function openExternalUrl(url: string): void {
  if (typeof window !== 'undefined' && window.SeeBibleNative) {
    try {
      window.SeeBibleNative.openExternalUrl(url);
      return;
    } catch {
      // fallback
    }
  }
  if (typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

/** 同步朗读播放状态到原生 MediaSession 锁屏控制条与浏览器 MediaSession */
export function syncAudioPlayback(payload: AudioPlaybackSyncPayload): void {
  if (typeof window !== 'undefined' && window.SeeBibleNative) {
    try {
      window.SeeBibleNative.syncAudioPlayback(JSON.stringify(payload));
    } catch {
      // ignore
    }
  }
  if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
    try {
      const ms = navigator.mediaSession;
      if (typeof MediaMetadata !== 'undefined') {
        ms.metadata = new MediaMetadata({
          title: payload.title,
          artist: payload.subtitle || '看到 · 圣经世界',
          album: 'SeeBible · 3D Bible Atlas',
        });
      }
      ms.playbackState = payload.playing ? 'playing' : 'paused';
    } catch {
      // ignore
    }
  }
}

/** 读取当前安装包/离线热更包状态（供设置弹窗展示版本号与热更哈希） */
export function getPackStatus(): PackStatusInfo {
  if (typeof window !== 'undefined' && window.SeeBibleNative) {
    try {
      const raw = window.SeeBibleNative.getPackStatusJson();
      const parsed = JSON.parse(raw) as Partial<PackStatusInfo>;
      return {
        platform: getRuntimePlatform(),
        appVersion: parsed.appVersion || window.SeeBibleNative.appVersion || '1.0.0',
        bundleId: parsed.bundleId || 'builtin',
        isHotPack: Boolean(parsed.isHotPack),
        readyToSwap: Boolean(parsed.readyToSwap),
        verified: typeof parsed.verified === 'boolean' ? parsed.verified : true,
        channel: parsed.channel === 'preview' ? 'preview' : 'stable',
        shellProtocolVersion:
          typeof parsed.shellProtocolVersion === 'number'
            ? parsed.shellProtocolVersion
            : window.SeeBibleNative.shellProtocolVersion ?? 0,
        quarantinedCount: typeof parsed.quarantinedCount === 'number' ? parsed.quarantinedCount : 0,
        previousBundleId: typeof parsed.previousBundleId === 'string' ? parsed.previousBundleId : null,
        lastError: typeof parsed.lastError === 'string' ? parsed.lastError : null,
      };
    } catch {
      // ignore
    }
  }
  return {
    platform: 'web',
    appVersion: '1.2.0',
    bundleId: 'web-live',
    isHotPack: false,
    readyToSwap: false,
    verified: true,
    channel: 'stable',
    shellProtocolVersion: 0,
    quarantinedCount: 0,
    previousBundleId: null,
    lastError: null,
  };
}

/** 在设置页手动触发一次后台静默增量包检查 */
export function checkPackUpdate(): Promise<PackCheckResult> {
  if (typeof window !== 'undefined' && window.SeeBibleNative) {
    ensureEventDispatcher();
    return new Promise<PackCheckResult>((resolve) => {
      const timer = window.setTimeout(() => {
        if (pendingCheckResolve === resolve) {
          pendingCheckResolve = null;
          resolve({
            checked: true,
            reachable: false,
            updated: false,
            readyToSwap: false,
            bundleId: getPackStatus().bundleId,
          });
        }
      }, 10000);

      pendingCheckResolve = (res) => {
        window.clearTimeout(timer);
        resolve(res);
      };

      try {
        window.SeeBibleNative?.checkPackUpdateAsync();
      } catch {
        window.clearTimeout(timer);
        pendingCheckResolve = null;
        resolve({
          checked: false,
          reachable: false,
          updated: false,
          readyToSwap: false,
          bundleId: getPackStatus().bundleId,
        });
      }
    });
  }

  // Web / PWA 模式：触发 Service Worker 更新巡检
  return (async () => {
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) await reg.update();
      }
      const res = await fetch('/pack-manifest.json', { cache: 'no-store' });
      if (!res.ok) {
        return { checked: true, reachable: false, updated: false, readyToSwap: false, bundleId: 'web-live' };
      }
      const data = (await res.json()) as { bundleId?: string };
      return {
        checked: true,
        reachable: true,
        updated: false,
        readyToSwap: false,
        bundleId: data.bundleId || 'web-live',
      };
    } catch {
      return { checked: true, reachable: false, updated: false, readyToSwap: false, bundleId: 'web-live' };
    }
  })();
}

/** 空闲 / 后台切换已就绪的离线热更包（严禁在用户操作时强刷） */
export function commitPendingPackSwap(): void {
  if (typeof window !== 'undefined' && window.SeeBibleNative) {
    try {
      window.SeeBibleNative.commitPendingSwap();
    } catch {
      // ignore
    }
  }
}

export function getNativeShellProtocolVersion(): number {
  if (typeof window === 'undefined' || !window.SeeBibleNative) return 0;
  if (typeof window.SeeBibleNative.shellProtocolVersion === 'number') {
    return window.SeeBibleNative.shellProtocolVersion;
  }
  return getPackStatus().shellProtocolVersion ?? 0;
}

export function getNativeRemoteOrigin(): string | null {
  if (typeof window === 'undefined') return null;
  const raw =
    window.SeeBibleNative?.getRemoteOrigin?.()?.trim() ||
    window.SeeBibleNative?.remoteOrigin?.trim();
  if (!raw || !/^https:\/\/[^/\s]+/i.test(raw)) return null;
  return raw.replace(/\/+$/, '');
}

export function requestNativeEndpointsRefresh(): void {
  if (typeof window === 'undefined' || !window.SeeBibleNative?.refreshEndpointsAsync) return;
  try {
    window.SeeBibleNative.refreshEndpointsAsync();
  } catch {
    // ignore
  }
}

export function reportPackBootHealthy(route?: string): void {
  if (typeof window === 'undefined' || !window.SeeBibleNative?.reportBootHealthy) return;
  try {
    const resolvedRoute = route || `${window.location.pathname}${window.location.search}`;
    window.SeeBibleNative.reportBootHealthy(JSON.stringify({ mounted: true, route: resolvedRoute }));
  } catch {
    // ignore
  }
}

export function reportPackBootFailed(reason: string): void {
  if (typeof window === 'undefined' || !window.SeeBibleNative?.reportBootFailed) return;
  try {
    window.SeeBibleNative.reportBootFailed(String(reason || 'boot_failed').slice(0, 160));
  } catch {
    // ignore
  }
}

export function setPackChannel(channel: 'stable' | 'preview'): 'stable' | 'preview' {
  if (typeof window === 'undefined' || !window.SeeBibleNative?.setPackChannel) return 'stable';
  try {
    const res = window.SeeBibleNative.setPackChannel(channel);
    return res === 'preview' ? 'preview' : 'stable';
  } catch {
    return 'stable';
  }
}

export function setNativeKeepScreenOn(enabled: boolean): void {
  if (typeof window === 'undefined' || !window.SeeBibleNative?.setKeepScreenOn) return;
  try {
    window.SeeBibleNative.setKeepScreenOn(Boolean(enabled));
  } catch {
    // ignore
  }
}

export interface DlcStatusInfo {
  cachedCount: number;
  totalCount: number;
  syncing: boolean;
  lowStoragePaused: boolean;
  unmetered: boolean;
}

export function getNativeDlcStatus(): DlcStatusInfo | null {
  if (typeof window === 'undefined' || !window.SeeBibleNative?.getDlcStatusJson) return null;
  try {
    const raw = window.SeeBibleNative.getDlcStatusJson();
    const parsed = JSON.parse(raw) as Partial<DlcStatusInfo>;
    return {
      cachedCount: typeof parsed.cachedCount === 'number' ? parsed.cachedCount : 0,
      totalCount: typeof parsed.totalCount === 'number' ? parsed.totalCount : 0,
      syncing: Boolean(parsed.syncing),
      lowStoragePaused: Boolean(parsed.lowStoragePaused),
      unmetered: Boolean(parsed.unmetered),
    };
  } catch {
    return null;
  }
}

export function clearNativeDlcCache(): void {
  if (typeof window === 'undefined' || !window.SeeBibleNative?.clearDlcCache) return;
  try {
    window.SeeBibleNative.clearDlcCache();
  } catch {
    // ignore
  }
}

export function resetNativePackToBuiltin(): void {
  if (typeof window === 'undefined' || !window.SeeBibleNative?.resetPackToBuiltin) return;
  try {
    window.SeeBibleNative.resetPackToBuiltin();
  } catch {
    // ignore
  }
}

function sanitizeInternalRoute(rawPath: string): string | null {
  const cleaned = rawPath.trim();
  if (!cleaned || !cleaned.startsWith('/') || cleaned.startsWith('//')) return null;
  if (/[\r\n\\]/.test(cleaned) || /^\s*javascript:/i.test(cleaned)) return null;
  return cleaned;
}

/** 校验并归一化通用站内深链（防开放重定向，兼容 seebible://open?route=... 与 https://kd.askbible.me/...） */
export function resolveSafeDeepLinkRoute(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return sanitizeInternalRoute(trimmed);
  try {
    const u = new URL(trimmed);
    const scheme = u.protocol.toLowerCase();
    if (scheme === 'seebible:') {
      if (u.hostname.toLowerCase() === 'open') {
        const routeParam = u.searchParams.get('route');
        if (routeParam) return sanitizeInternalRoute(routeParam);
      }
      const pathAndQuery = `${u.pathname && u.pathname !== '/' ? u.pathname : '/'}${u.search}${u.hash}`;
      return sanitizeInternalRoute(pathAndQuery);
    }
    if (scheme === 'https:' || scheme === 'http:') {
      return sanitizeInternalRoute(`${u.pathname || '/'}${u.search}${u.hash}`);
    }
    return null;
  } catch {
    return null;
  }
}
