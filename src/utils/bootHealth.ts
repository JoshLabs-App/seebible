const RELOAD_LOG_KEY = 'seebible:chunk-reload-ts';
const RESTORE_URL_KEY = 'seebible:restore-url';
const STABLE_SETTLE_MS = 1500;
const CHUNK_ERROR_RE =
  /ChunkLoadError|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i;

let bootHealthySent = false;
let bootFatalDetected = false;
let guardInstalled = false;

function hasNativeHost(): boolean {
  return typeof window !== 'undefined' && Boolean(window.SeeBibleNative);
}

export function isDynamicChunkError(err: unknown): boolean {
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err ?? '');
  return CHUNK_ERROR_RE.test(msg);
}

export function tryAutoChunkReload(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const now = Date.now();
    const raw = sessionStorage.getItem(RELOAD_LOG_KEY);
    const prev: number[] = raw ? (JSON.parse(raw) as number[]).filter((t) => now - t < 60_000) : [];
    if (prev.length >= 2) return false;
    prev.push(now);
    sessionStorage.setItem(RELOAD_LOG_KEY, JSON.stringify(prev));
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

export function markBootFatal(reason: string): void {
  if (bootHealthySent || bootFatalDetected) return;
  bootFatalDetected = true;
  try {
    window.SeeBibleNative?.reportBootFailed?.(String(reason || 'boot_failed').slice(0, 160));
  } catch {
    // ignore
  }
}

function saveRestoreRoute(): void {
  if (typeof window === 'undefined') return;
  try {
    const route = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (route.startsWith('/') && !route.startsWith('//')) {
      sessionStorage.setItem(RESTORE_URL_KEY, route);
    }
  } catch {
    // ignore storage errors
  }
}

/** 本次 URL 带显式深链（book/ch/verse/site/landmark/route/sandbox，或 /museum、/shechem 这类路径）时，用户意图明确，崩溃恢复路由不得覆盖（D-382、D-524） */
function hasExplicitDeepLink(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const sp = new URLSearchParams(window.location.search);
    return Boolean(
      !/^\/(?:web\/?|index\.html)?$/i.test(window.location.pathname) ||
      sp.get('book') ||
        sp.get('b') ||
        sp.get('ch') ||
        sp.get('chapter') ||
        sp.get('verse') ||
        sp.get('v') ||
        sp.get('site') ||
        sp.get('landmark') ||
        sp.get('route') ||
        sp.get('sandbox'),
    );
  } catch {
    return false;
  }
}

function restoreSavedRoute(): void {
  if (typeof window === 'undefined') return;
  try {
    const saved = sessionStorage.getItem(RESTORE_URL_KEY);
    if (!saved) return;
    sessionStorage.removeItem(RESTORE_URL_KEY);
    if (hasExplicitDeepLink()) return;
    if (
      saved.startsWith('/') &&
      !saved.startsWith('//') &&
      saved !== `${window.location.pathname}${window.location.search}${window.location.hash}`
    ) {
      window.history.replaceState(null, '', saved);
    }
  } catch {
    // ignore
  }
}

export function installBootHealthGuard(): void {
  if (typeof window === 'undefined' || guardInstalled) return;
  guardInstalled = true;

  restoreSavedRoute();
  window.addEventListener('pagehide', saveRestoreRoute);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveRestoreRoute();
  });

  window.addEventListener('vite:preloadError', (e) => {
    e.preventDefault();
    tryAutoChunkReload();
  });

  window.addEventListener('error', (ev) => {
    const err = ev.error ?? ev.message;
    if (isDynamicChunkError(err)) {
      tryAutoChunkReload();
    }
  });

  window.addEventListener('unhandledrejection', (ev) => {
    if (isDynamicChunkError(ev.reason)) {
      tryAutoChunkReload();
    }
  });

  if (!hasNativeHost()) return;

  let attempts = 0;
  let firstContentAt: number | null = null;
  const verifyDomAndReport = () => {
    if (bootHealthySent || bootFatalDetected) return;
    if (document.querySelector('[data-seebible-error-boundary="1"]')) {
      markBootFatal('error_boundary_rendered');
      return;
    }
    const rootEl = document.getElementById('app');
    const hasText = (rootEl?.innerText?.trim().length ?? 0) > 0;
    const hasContent = Boolean(rootEl?.querySelector('main, section, article, canvas, svg, button'));
    if (hasText || hasContent) {
      const now = Date.now();
      if (firstContentAt === null) {
        firstContentAt = now;
      }
      if (now - firstContentAt >= STABLE_SETTLE_MS) {
        bootHealthySent = true;
        try {
          window.SeeBibleNative?.reportBootHealthy?.(
            JSON.stringify({ mounted: true, route: `${window.location.pathname}${window.location.search}` }),
          );
        } catch {
          // ignore
        }
        return;
      }
    }
    attempts += 1;
    if (attempts < 55) {
      window.setTimeout(verifyDomAndReport, 150);
    }
  };

  window.requestAnimationFrame(() => {
    window.setTimeout(verifyDomAndReport, 80);
  });
}
