/**
 * 嵌入页按路线取景（D-548）：`/?embed=1&route=<路线 id 或行程 id>&book=<书卷>&ch=<章>` 解析出来的取景结果。
 * 地图启动前由 SeamlessRoot 解析好放在这里；解析不出来就是 null，照常落到那一章的读经地图。
 * 这个文件要随首屏加载，只放类型、存取和开图镜头的算术；解析在 embedRouteResolve.ts（用到才下载）。
 */

export interface EmbedRouteLeg {
  /** [经度, 纬度] 折线 */
  path: [number, number][];
  /** 海路画虚线 */
  sea: boolean;
}

export interface EmbedRouteView {
  /** 整条命名路线的 id（地图上选中它）；这一章没有命名路线时为 null，只画本章这几段 */
  routeId: string | null;
  /** 高亮的是哪一章（应用内书卷 id）；只给了命名路线没给章时为 null */
  bookId: string | null;
  chapter: number | null;
  /** 小条上的名字：命名路线短名，或「起点 至 终点」 */
  title: string;
  /** 小条上的章标（如「徒 16 章」） */
  sub: string;
  legs: EmbedRouteLeg[];
  /** 本章没有命名路线时的整条背景路线（淡色，事项 45）：本章所在行程的全程，或经文里这件事的整条路 */
  background?: [number, number][][];
  /** 本章这几段的起止地点（地图上作主地名） */
  placeIds: string[];
  /** [[西, 南], [东, 北]] */
  bounds: [[number, number], [number, number]];
}

/** 取景留白：底部给小条让位 */
export const EMBED_ROUTE_PADDING = { top: 44, bottom: 84, left: 36, right: 36 } as const;

let current: EmbedRouteView | null = null;

export const getEmbedRouteView = (): EmbedRouteView | null => current;
export const setEmbedRouteView = (view: EmbedRouteView | null): void => { current = view; };

const mercY = (lat: number): number => (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2;

/** 开图镜头：正俯视、整条路线在留白以内。地图一出来就在这里，不先去别处下一遍地形 */
export function embedRouteCamera(): { lat: number; lon: number; zoom: number; pitch: number; bearing: number } | null {
  if (!current || typeof window === 'undefined') return null;
  const [[w, s], [e, n]] = current.bounds;
  const pad = EMBED_ROUTE_PADDING;
  const availW = Math.max(120, window.innerWidth - pad.left - pad.right);
  const availH = Math.max(120, window.innerHeight - pad.top - pad.bottom);
  const spanX = Math.max((e - w) / 360, 1e-6);
  const spanY = Math.max(mercY(s) - mercY(n), 1e-6);
  const zoom = Math.min(11, Math.log2(Math.min(availW / (512 * spanX), availH / (512 * spanY))));
  // 上下留白不一样：路线的中点要落在留白以内那块的正中，地图中心相应往南挪
  const centerY = (mercY(n) + mercY(s)) / 2 + (pad.bottom - pad.top) / 2 / (512 * 2 ** zoom);
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * centerY))) * 180) / Math.PI;
  return { lat, lon: (w + e) / 2, zoom, pitch: 0, bearing: 0 };
}
