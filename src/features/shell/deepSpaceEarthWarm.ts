import { resolveAssetUrl } from '../../utils/assetUrl';

/**
 * 天文馆按下「飞到这里」/「从地球出发」的瞬间（pointerdown）就开始取地球日面图与大中东图（高优先级），
 * 揭幕前（deepSpaceHandoff）问一次是否到齐。冷缓存下这两张图（约 3.1MB）不到位，地球会先是黑球、黑块（T9 补做）。
 * 只在天文馆按钮上触发，不进首屏；单独一个文件，不放进入口同步的预热模块里。
 */
const EARTH_TEXTURES = ['/dem/earth_marble.webp?v=4k', '/dem/middle_east_full_hd.webp?v=4k'];
const held = new Map<string, HTMLImageElement>();

export function prefetchEarthNow(): void {
  if (typeof window === 'undefined') return;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return;
  for (const path of EARTH_TEXTURES) {
    if (held.has(path)) continue;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.setAttribute('fetchpriority', 'high');
    img.src = resolveAssetUrl(path);
    held.set(path, img);
  }
}

/** 两张图都下载完了吗（没在预取、省流量时当作到了，不死等） */
export function earthTexturesArrived(): boolean {
  return EARTH_TEXTURES.every((p) => {
    const img = held.get(p);
    return !img || (img.complete && img.naturalWidth > 0);
  });
}
