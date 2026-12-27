/**
 * 资产流式加载器（D-326 第 3、6 条 + D-328 第 16 条）。
 * - placeholder()：目录里的 4x4 模糊色块，0 网络请求，开章立即有画面；
 * - load()：按优先级排队下载（镜头正对的先、周围的后），WebP 或 KTX2（显卡压缩格式）；
 * - 统计下载字节与显卡内存，供性能预算（D-326 第 8 条）核对。
 */
import * as THREE from 'three';
import type { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import type { AssetCatalog, AssetTier, CatalogAsset } from '../../data/assetLibrary/types';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { disposeTextureSafe, loadImageTextureOffThread } from './asyncImageDecoder';
import { clampAssetTier, getDeviceQualityProfile, type DeviceQualityProfile } from './deviceQuality';

export type TextureFormat = 'webp' | 'ktx2';

export interface StreamStats {
  downloadedBytes: number;
  gpuBytes: number;
  requests: number;
}

interface QueueItem {
  priority: number;
  run: () => Promise<void>;
}

/** 4x4 RGBA -> 每像素 4 字节，带 mip 约 x4/3 */
function rgbaBytes(w: number, h: number): number {
  return Math.round(w * h * 4 * (4 / 3));
}

export class AssetStreamer {
  readonly stats: StreamStats = { downloadedBytes: 0, gpuBytes: 0, requests: 0 };
  readonly quality: DeviceQualityProfile;
  private readonly concurrency: number;
  private readonly texLoader = new THREE.TextureLoader();
  private ktx2: Promise<KTX2Loader> | null = null;
  private readonly cache = new Map<string, Promise<THREE.Texture>>();
  private readonly queue: QueueItem[] = [];
  private active = 0;

  constructor(
    readonly catalog: AssetCatalog,
    readonly format: TextureFormat,
    renderer?: THREE.WebGLRenderer,
    concurrency?: number,
  ) {
    this.quality = getDeviceQualityProfile(renderer);
    this.concurrency = concurrency ?? this.quality.streamConcurrency;
    if (format === 'ktx2' && renderer) {
      this.ktx2 = import('three/examples/jsm/loaders/KTX2Loader.js').then(({ KTX2Loader: L }) =>
        new L().setTranscoderPath(resolveAssetUrl('/basis/')).detectSupport(renderer),
      );
    }
  }

  /** 场景编号 -> 资产库编号（含别名）；没有则 null */
  resolve(id: string): string | null {
    if (this.catalog.assets[id]) return id;
    return this.catalog.aliases?.[id] ?? null;
  }

  asset(id: string): CatalogAsset {
    const a = this.catalog.assets[this.resolve(id) ?? id];
    if (!a) throw new Error(`资产库没有 ${id}`);
    return a;
  }

  placeholder(id: string): THREE.Texture {
    const bin = atob(this.asset(id).ph);
    const data = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) data[i] = bin.charCodeAt(i);
    const tex = new THREE.DataTexture(data, 4, 4, THREE.RGBAFormat);
    tex.flipY = true;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  /** 远景图集（全部远档拼成一张）里取某一格；同一张图只下载一次 */
  atlasFrame(id: string, priority: number): Promise<THREE.Texture> {
    const atlas = this.catalog.atlas.far;
    const frame = atlas.frames[this.resolve(id) ?? id];
    return this.fetchTexture(atlas.url, atlas.bytes, priority, 'webp', atlas.w, atlas.h).then((base) => {
      const tex = base.clone();
      const [x, y, w, h] = frame;
      tex.repeat.set(w / atlas.w, h / atlas.h);
      tex.offset.set(x / atlas.w, 1 - (y + h) / atlas.h);
      tex.needsUpdate = true;
      return tex;
    });
  }

  load(id: string, tier: AssetTier, priority: number): Promise<THREE.Texture> {
    const actualTier = clampAssetTier(tier, this.quality.maxTier);
    const a = this.asset(id);
    const k = this.format === 'ktx2' ? a.ktx2[actualTier] : undefined;
    if (k) return this.fetchTexture(k.url, k.bytes, priority, 'ktx2', k.w, k.h);
    const f = a.tiers[actualTier];
    return this.fetchTexture(f.url, f.bytes, priority, 'webp', f.w, f.h);
  }

  private fetchTexture(
    url: string,
    bytes: number,
    priority: number,
    kind: TextureFormat,
    w: number,
    h: number,
  ): Promise<THREE.Texture> {
    const hit = this.cache.get(url);
    if (hit) return hit;
    const p = new Promise<THREE.Texture>((resolve, reject) => {
      this.enqueue(priority, async () => {
        const full = resolveAssetUrl(url);
        const tex =
          kind === 'ktx2' && this.ktx2
            ? await (await this.ktx2).loadAsync(full)
            : await loadImageTextureOffThread(full, this.texLoader);
        tex.colorSpace = THREE.SRGBColorSpace;
        this.stats.requests += 1;
        this.stats.downloadedBytes += bytes;
        this.stats.gpuBytes += kind === 'ktx2' ? compressedBytes(tex) : rgbaBytes(w, h);
        resolve(tex);
      }).catch(reject);
    });
    this.cache.set(url, p);
    return p;
  }

  private enqueue(priority: number, run: () => Promise<void>): Promise<void> {
    return new Promise((resolve, reject) => {
      this.queue.push({
        priority,
        run: () => run().then(resolve, reject),
      });
      this.queue.sort((a, b) => a.priority - b.priority);
      this.pump();
    });
  }

  private pump(): void {
    while (this.active < this.concurrency && this.queue.length) {
      const item = this.queue.shift()!;
      this.active += 1;
      void item.run().finally(() => {
        this.active -= 1;
        this.pump();
      });
    }
  }

  dispose(): void {
    void this.ktx2?.then((l) => l.dispose());
    this.cache.forEach((p) => void p.then((t) => disposeTextureSafe(t)).catch(() => undefined));
    this.cache.clear();
  }
}

function compressedBytes(tex: THREE.Texture): number {
  const mips = (tex as THREE.CompressedTexture).mipmaps as Array<{ data: ArrayBufferView }> | undefined;
  if (!mips?.length) return 0;
  return mips.reduce((sum, m) => sum + m.data.byteLength, 0);
}
