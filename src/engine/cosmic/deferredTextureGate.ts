/**
 * 宇宙层大贴图延后加载闸门（D-496，AM 准则：按需分级加载）。
 *
 * 地球卫星图、大中东底图、太阳、银河、星云这几张贴图合计约 3.9MB，只有把镜头拉远到地球以外才看得见。
 * 以前 CosmicUniverseSystem 一建好就全部开拉，手机打开迦百农等近景章节时 15 秒内被白白多拉约 3.9MB，
 * 触发上线门禁 bg15sKB 超标。现在各渲染器把「开始下载」交给这个闸门排队，
 * 镜头第一次离开近景（cosmicLevel 大于 0）时由 CosmicUniverseSystem.ensureTextures() 统一放行；
 * 放行之后再登记的下载立即开始。贴图对象本身先建好，着色器在图到之前用各自的程序化兜底。
 */
import * as THREE from 'three';

export class DeferredTextureGate {
  private pending: Array<() => void> | null = [];

  /** 闸门未开时排队，已开则立即执行 */
  run(start: () => void): void {
    if (this.pending) this.pending.push(start);
    else start();
  }

  /** 放行全部排队的下载（只生效一次） */
  open(): void {
    const q = this.pending;
    if (!q) return;
    this.pending = null;
    for (const start of q) start();
  }

  get isOpen(): boolean {
    return this.pending === null;
  }
}

/**
 * 图片到了先在后台解码完再交给 GPU（D-505）。不先解码时，4K 地球 / 大中东图会在拉远动画的某一帧里
 * 同步解码 + 上传，手机上一卡就是上百毫秒；decode() 在浏览器解码线程里做，主线程只剩上传。
 * 不支持 decode() 或解码失败时照旧直接用。
 */
export function whenDecoded(image: HTMLImageElement, done: () => void): void {
  const p = typeof image.decode === 'function' ? image.decode() : null;
  if (!p) {
    done();
    return;
  }
  p.then(done, done);
}

/**
 * 先返回空贴图，闸门放行后再把图片下载进来（与 THREE.TextureLoader 行为一致：跨域 anonymous、到图后 needsUpdate）。
 * 没给闸门时立即下载，保持旧行为。
 */
export function loadTextureDeferred(
  gate: DeferredTextureGate | undefined,
  url: string,
  onLoad?: (tex: THREE.Texture) => void,
  onError?: () => void,
): THREE.Texture {
  const tex = new THREE.Texture();
  const start = () => {
    new THREE.ImageLoader().setCrossOrigin('anonymous').load(
      url,
      (image) =>
        whenDecoded(image, () => {
          tex.image = image;
          tex.needsUpdate = true;
          onLoad?.(tex);
        }),
      undefined,
      () => onError?.(),
    );
  };
  if (gate) gate.run(start);
  else start();
  return tex;
}
