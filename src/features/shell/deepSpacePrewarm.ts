import { resolveAssetUrl } from '../../utils/assetUrl';

/**
 * 从现场拉到宇宙的预热（D-505）。
 *
 * 无缝地图往外拉到地球全貌附近时（engine/seamless/deepSpacePull 派发 `kd:deep-space-approach`，
 * 这里不 import 引擎模块以免把它拉进入口块），趁用户还在往外拉，提前：
 * ① 下载 3D 宇宙引擎分包（BibleWorldScene + three，约 230 KB gzip）；
 * ② 低优先级下载宇宙层 6 张贴图（D-496 闸门放行时会立刻要，合计约 3.9 MB）。
 * 这样真正交接到太空时不用再等网络，地球直接是真实卫星图，不会先出程序化兜底再跳图。
 * 只在用户自己往外拉时触发；开了省流量就只预热引擎分包。
 */
export const DEEP_SPACE_APPROACH_EVENT = 'kd:deep-space-approach';

/** 与 earthMoonShell / SolarRenderer / MilkyWayRenderer / DeepCosmosRenderer 里的地址逐字一致，才能命中缓存 */
const COSMOS_TEXTURES = [
  '/dem/earth_marble.webp?v=4k',
  '/dem/middle_east_full_hd.webp?v=4k',
  '/cosmic/milky_way_disk.webp',
  '/cosmic/earth_night_lights.webp',
  '/cosmic/deep_field_galaxies.webp',
];

let engineWarm: Promise<unknown> | null = null;
let texturesWarm = false;
/** 留住预热图片对象，浏览器的「可用图片列表」按同地址同跨域模式复用，three 的 ImageLoader 再要时直接命中 */
const held: HTMLImageElement[] = [];

function saveData(): boolean {
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return Boolean(conn?.saveData);
}

export function prewarmDeepSpace(): void {
  if (typeof window === 'undefined') return;
  engineWarm ??= Promise.all([import('../../engine/BibleWorldScene'), import('./deepSpaceHandoff')]).catch(() => {
    engineWarm = null;
  });
  if (texturesWarm || saveData()) return;
  texturesWarm = true;
  for (const path of COSMOS_TEXTURES) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.setAttribute('fetchpriority', 'low');
    img.src = resolveAssetUrl(path);
    held.push(img);
  }
}

/** 挂一次全局监听；返回解绑函数 */
export function bindDeepSpacePrewarm(): () => void {
  const on = () => prewarmDeepSpace();
  window.addEventListener(DEEP_SPACE_APPROACH_EVENT, on);
  return () => window.removeEventListener(DEEP_SPACE_APPROACH_EVENT, on);
}
