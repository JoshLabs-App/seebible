/**
 * 活主城与村庄纹理全局去重缓存 + KTX2 GPU 压缩纹理透明升级（显存减 ~75% + 0 重复请求）
 */

import * as THREE from 'three';
import type { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { resolveAssetUrl } from '../../../utils/assetUrl';
import type { AnchorBuildContext } from '../typesAndTargets';

export interface CityTextureOptions {
  wrap?: boolean;
  repeat?: readonly [number, number];
  noMipmap?: boolean;
  transparentPlaceholder?: boolean;
  maxDim?: number;
}

const KTX2_AVAILABLE_URLS = new Set([
  '/sprites/crowd/camel_8dir.webp',
  '/sprites/crowd/egypt_guard_8dir.webp',
  '/sprites/crowd/israel_warrior_8dir.webp',
  '/sprites/crowd/ot_man_1_8dir.webp',
]);

let activeRenderer: THREE.WebGLRenderer | null = null;
let ktx2LoaderPromise: Promise<KTX2Loader | null> | null = null;
let sharedPlaceholderTex: THREE.DataTexture | null = null;
let sharedTransparentPlaceholderTex: THREE.DataTexture | null = null;

interface CacheRecord {
  readyTex: THREE.Texture | null;
  waiters: Array<{ opts: CityTextureOptions; onReady: (tex: THREE.Texture) => void }>;
}

const baseCache = new Map<string, CacheRecord>();

export function initCityKtx2Support(renderer: THREE.WebGLRenderer): void {
  activeRenderer = renderer;
}

function getPlaceholderTexture(transparent = false): THREE.DataTexture {
  if (transparent) {
    if (sharedTransparentPlaceholderTex) return sharedTransparentPlaceholderTex;
    const data = new Uint8Array([0, 0, 0, 0]);
    const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData.shared = true;
    tex.needsUpdate = true;
    sharedTransparentPlaceholderTex = tex;
    return tex;
  }
  if (sharedPlaceholderTex) return sharedPlaceholderTex;
  // 1x1 暖灰占位，保证实心建筑材质首次绘制不报错且 USE_MAP 编译一致
  const data = new Uint8Array([212, 204, 192, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  tex.needsUpdate = true;
  sharedPlaceholderTex = tex;
  return tex;
}

function configureTexture(tex: THREE.Texture, opts: CityTextureOptions, isCompressed: boolean): THREE.Texture {
  tex.colorSpace = THREE.SRGBColorSpace;
  if (opts.wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  if (opts.noMipmap && !isCompressed) {
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
  } else if (isCompressed) {
    tex.minFilter = opts.noMipmap ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
  }
  if (opts.repeat && (opts.repeat[0] !== 1 || opts.repeat[1] !== 1)) {
    const cloned = tex.clone();
    cloned.wrapS = opts.wrap ? THREE.RepeatWrapping : tex.wrapS;
    cloned.wrapT = opts.wrap ? THREE.RepeatWrapping : tex.wrapT;
    cloned.repeat.set(opts.repeat[0], opts.repeat[1]);
    cloned.needsUpdate = true;
    return cloned;
  }
  tex.needsUpdate = true;
  return tex;
}

function getKtx2Loader(): Promise<KTX2Loader | null> {
  if (!activeRenderer || typeof window === 'undefined') return Promise.resolve(null);
  if (ktx2LoaderPromise) return ktx2LoaderPromise;
  const renderer = activeRenderer;
  ktx2LoaderPromise = import('three/examples/jsm/loaders/KTX2Loader.js')
    .then(({ KTX2Loader: L }) => new L().setTranscoderPath(resolveAssetUrl('/basis/')).detectSupport(renderer))
    .catch(() => null);
  return ktx2LoaderPromise;
}

function resolveRecord(key: string, tex: THREE.Texture, isCompressed: boolean): void {
  const rec = baseCache.get(key);
  if (!rec) return;
  rec.readyTex = tex;
  const waiters = rec.waiters.splice(0, rec.waiters.length);
  for (const w of waiters) {
    w.onReady(configureTexture(tex, w.opts, isCompressed));
  }
}

function maybeDownscaleTexture(tex: THREE.Texture, maxDim?: number): THREE.Texture {
  if (!maxDim || typeof document === 'undefined') return tex;
  const img = tex.image as { width?: number; height?: number } | undefined;
  const w = img?.width ?? 0;
  const h = img?.height ?? 0;
  if (!w || !h || (w <= maxDim && h <= maxDim)) return tex;
  const scale = Math.min(maxDim / w, maxDim / h);
  const nw = Math.max(64, Math.round(w * scale));
  const nh = Math.max(64, Math.round(h * scale));
  const canvas = document.createElement('canvas');
  canvas.width = nw;
  canvas.height = nh;
  const ctx2d = canvas.getContext('2d');
  if (!ctx2d) return tex;
  ctx2d.drawImage(img as CanvasImageSource, 0, 0, nw, nh);
  tex.image = canvas;
  return tex;
}

function fallbackLoadWebp(ctx: AnchorBuildContext, url: string, key: string, maxDim?: number): void {
  const resolved = resolveAssetUrl(url);
  ctx.texLoader.load(
    resolved,
    (loaded) => {
      resolveRecord(key, maybeDownscaleTexture(loaded, maxDim), false);
      ctx.onTextureReady();
    },
    undefined,
    () => {
      // 加载失败时保留占位不崩溃
    },
  );
}

/**
 * 加载并缓存城市/人群纹理；命中白名单且 WebGLRenderer 就绪时优先走 KTX2，失败自动回退 WebP。
 */
export function loadCityTexture(
  ctx: AnchorBuildContext,
  url: string,
  opts: CityTextureOptions = {},
  onApply?: (tex: THREE.Texture) => void,
): THREE.Texture {
  const key = `${url}|${opts.noMipmap ? 1 : 0}|${opts.maxDim ?? 0}`;
  const existing = baseCache.get(key);
  if (existing) {
    if (existing.readyTex) {
      const isComp = Boolean((existing.readyTex as THREE.CompressedTexture).isCompressedTexture);
      return configureTexture(existing.readyTex, opts, isComp);
    }
    if (onApply) {
      existing.waiters.push({
        opts,
        onReady: (t) => {
          onApply(t);
          ctx.onTextureReady();
        },
      });
    }
    return getPlaceholderTexture(Boolean(opts.transparentPlaceholder));
  }

  const rec: CacheRecord = { readyTex: null, waiters: [] };
  if (onApply) {
    rec.waiters.push({
      opts,
      onReady: (t) => {
        onApply(t);
        ctx.onTextureReady();
      },
    });
  }
  baseCache.set(key, rec);

  const canTryKtx2 = Boolean(activeRenderer && typeof window !== 'undefined' && KTX2_AVAILABLE_URLS.has(url));
  if (canTryKtx2) {
    const ktx2Url = resolveAssetUrl(url.replace(/\.webp$/i, '.ktx2'));
    void getKtx2Loader()
      .then((loader) => {
        if (!loader) throw new Error('no-ktx2-loader');
        return loader.loadAsync(ktx2Url);
      })
      .then((ktxTex) => {
        ktxTex.colorSpace = THREE.SRGBColorSpace;
        ktxTex.wrapS = opts.wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
        ktxTex.wrapT = opts.wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
        ktxTex.minFilter = opts.noMipmap ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
        ktxTex.magFilter = THREE.LinearFilter;
        ktxTex.needsUpdate = true;
        resolveRecord(key, ktxTex, true);
        ctx.onTextureReady();
      })
      .catch(() => {
        fallbackLoadWebp(ctx, url, key, opts.maxDim);
      });
  } else {
    fallbackLoadWebp(ctx, url, key, opts.maxDim);
  }

  return getPlaceholderTexture(Boolean(opts.transparentPlaceholder));
}
