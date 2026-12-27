/**
 * 跨端静态与分包资产统一寻址器（Core Pack + 远端按需微包 DLC）
 *
 * - Web 端：直接使用同源相对路径，由 Cloudflare Workers Static Assets + Service Worker 按需缓存；
 * - iOS (seebible://app) / Android (https://pack.seebible.local) 原生薄壳：
 *   内置 Core Pack（≤ 6 MB）直读本地 0ms；扩展数据表、全量人物分片、高精 DEM 与扩展立牌自动透明流式回源正式域 CDN。
 */

export const REMOTE_CDN_ORIGIN = 'https://kd.askbible.me';

export function getRemoteCdnOrigin(): string {
  if (typeof window !== 'undefined') {
    const raw =
      window.SeeBibleNative?.getRemoteOrigin?.()?.trim() ||
      window.SeeBibleNative?.remoteOrigin?.trim();
    if (raw && /^https:\/\/[^/\s]+/i.test(raw)) {
      return raw.replace(/\/+$/, '');
    }
  }
  return REMOTE_CDN_ORIGIN;
}

const CORE_EXACT_FILES = new Set<string>([
  '/data/kandao-chapter-index.json',
  '/data/beats/gen.json',
  '/data/beats/exo.json',
  '/data/sound-script/gen.json',
  '/data/sound-script/exo.json',
  '/sprites/patriarch.webp',
  '/sprites/matriarch.webp',
  '/sprites/matriarch_walk1.webp',
  '/sprites/matriarch_walk2.webp',
  '/sprites/jacob_bow.webp',
  '/sprites/esau.webp',
  '/sprites/clansman.webp',
  '/sprites/townswoman.webp',
  '/sprites/camel.webp',
  '/sprites/cattle.webp',
  '/sprites/donkey.webp',
  '/sprites/sheep.webp',
  '/sprites/shepherd_dog.webp',
  '/sprites/sacred_oak.webp',
]);

const CORE_DIR_PREFIXES = ['/sprites/archetypes/', '/sprites/props/'];

export function isNativePackProtocol(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.protocol === 'seebible:' ||
    window.location.hostname === 'pack.seebible.local'
  );
}

export function isCoreBundledAsset(assetPath: string): boolean {
  const clean = assetPath.split('?')[0] || assetPath;
  if (CORE_EXACT_FILES.has(clean)) return true;
  return CORE_DIR_PREFIXES.some((prefix) => clean.startsWith(prefix));
}

export function resolveAssetUrl(assetPath: string): string {
  if (!assetPath || /^https?:\/\//.test(assetPath)) return assetPath;
  const normalized = assetPath.startsWith('/') ? assetPath : `/${assetPath}`;
  if (isNativePackProtocol() && !isCoreBundledAsset(normalized)) {
    if (
      typeof window !== 'undefined' &&
      window.location.protocol === 'seebible:' &&
      window.SeeBibleNative?.supportsDlcScheme === true
    ) {
      return `seebible://dlc${normalized}`;
    }
    return `${getRemoteCdnOrigin()}${normalized}`;
  }
  return normalized;
}

const jsonCache = new Map<string, unknown>();
const inflightMap = new Map<string, Promise<unknown>>();

export async function fetchPackJson<T>(assetPath: string): Promise<T> {
  const cleanKey = assetPath.startsWith('/') ? assetPath : `/${assetPath}`;
  if (jsonCache.has(cleanKey)) {
    return jsonCache.get(cleanKey) as T;
  }
  const existing = inflightMap.get(cleanKey);
  if (existing) return existing as Promise<T>;

  const task = (async () => {
    let lastErr: unknown;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const url = resolveAssetUrl(cleanKey);
      try {
        const res = await fetch(url);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} loading ${cleanKey}`);
        }
        const parsed = (await res.json()) as T;
        jsonCache.set(cleanKey, parsed);
        return parsed;
      } catch (err) {
        lastErr = err;
        if (attempt === 0 && isNativePackProtocol()) {
          window.SeeBibleNative?.refreshEndpointsAsync?.();
          await new Promise((resolve) => setTimeout(resolve, 300));
        }
      }
    }
    throw lastErr;
  })().finally(() => {
    inflightMap.delete(cleanKey);
  });

  inflightMap.set(cleanKey, task);
  return task;
}

export function peekCachedPackJson<T>(assetPath: string): T | null {
  const cleanKey = assetPath.startsWith('/') ? assetPath : `/${assetPath}`;
  return (jsonCache.get(cleanKey) as T | undefined) ?? null;
}
