/**
 * 嵌入标点（宿主专题主图用）：宿主经网址参数或 postMessage 把一组标点交给地图画，
 * 点标点回报宿主。接口格式与 AskBible 侧约定死，不要改字段名与消息 type：
 *   网址 `?embed=1&markers=<URL 编码 JSON 数组>&selected=<id>`
 *   入 `{type:'kandao:set-markers', markers, selectedId?}`、`{type:'kandao:focus-marker', id}`
 *   出 `{type:'kandao:ready'}`、`{type:'kandao:marker-click', id}`
 * 本文件只放类型、清洗、白名单与取景算术（可单测）；画图在 engine/seamless/embedMarkerLayers.ts，
 * 接线在 useEmbedMarkers.ts。没有 markers 时整条路不启动，行为与原来完全一致。
 */

export type EmbedMarkerLevel = 'bible' | 'tradition' | 'legend';

export interface EmbedMarker {
  id: string;
  lat: number;
  lng: number;
  title: string;
  level?: EmbedMarkerLevel;
  /** 可选种类；'paul' 用紫色菱形与其余圆点分开，其余值照 level 着色 */
  kind?: string;
}

/** 一次最多收多少个标点：专题主图量级，防宿主误传大数组拖慢地图 */
export const EMBED_MARKERS_MAX = 200;

const LEVELS: ReadonlySet<string> = new Set(['bible', 'tradition', 'legend']);

/** 把宿主传来的任意值清洗成标点数组：字段不全、坐标越界、id 重复的丢掉，其余照收 */
export function sanitizeEmbedMarkers(raw: unknown): EmbedMarker[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: EmbedMarker[] = [];
  for (const item of raw) {
    if (out.length >= EMBED_MARKERS_MAX) break;
    if (!item || typeof item !== 'object') continue;
    const m = item as Record<string, unknown>;
    const id = typeof m.id === 'string' ? m.id.trim() : '';
    const title = typeof m.title === 'string' ? m.title.trim() : '';
    const lat = typeof m.lat === 'number' ? m.lat : Number.NaN;
    const lng = typeof m.lng === 'number' ? m.lng : Number.NaN;
    if (!id || !title || seen.has(id)) continue;
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) continue;
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) continue;
    seen.add(id);
    out.push({
      id,
      lat,
      lng,
      title: title.slice(0, 80),
      ...(typeof m.level === 'string' && LEVELS.has(m.level) ? { level: m.level as EmbedMarkerLevel } : {}),
      ...(typeof m.kind === 'string' && m.kind.trim() ? { kind: m.kind.trim().slice(0, 32) } : {}),
    });
  }
  return out;
}

/** 读网址里的 markers / selected；没带或解不开就是空，地图照常开 */
export function parseEmbedMarkersParam(search: string): { markers: EmbedMarker[]; selectedId: string | null } {
  const sp = new URLSearchParams(search);
  const raw = sp.get('markers');
  const selected = sp.get('selected')?.trim() || null;
  if (!raw) return { markers: [], selectedId: selected };
  try {
    return { markers: sanitizeEmbedMarkers(JSON.parse(raw)), selectedId: selected };
  } catch {
    return { markers: [], selectedId: selected };
  }
}

const HOST_ORIGINS: ReadonlySet<string> = new Set([
  'https://askbible.me',
  'https://xd.askbible.me',
  'https://www.askbible.me',
]);

/** 入站消息只认宿主白名单：AskBible 三个源 + 本机开发任意端口，其余忽略 */
export function isAllowedHostOrigin(origin: string): boolean {
  if (HOST_ORIGINS.has(origin)) return true;
  try {
    const u = new URL(origin);
    return (u.protocol === 'http:' || u.protocol === 'https:') && (u.hostname === 'localhost' || u.hostname === '127.0.0.1');
  } catch {
    return false;
  }
}

/** 出站 targetOrigin：优先 document.referrer 的源（宿主页），拿不到才用 '*'（只发 id，不带敏感数据） */
export function hostTargetOrigin(referrer: string): string {
  try {
    const origin = new URL(referrer).origin;
    return origin && origin !== 'null' ? origin : '*';
  } catch {
    return '*';
  }
}

/** [[西, 南], [东, 北]]，没有标点为 null */
export function embedMarkersBounds(markers: readonly EmbedMarker[]): [[number, number], [number, number]] | null {
  if (markers.length === 0) return null;
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const m of markers) {
    w = Math.min(w, m.lng); e = Math.max(e, m.lng);
    s = Math.min(s, m.lat); n = Math.max(n, m.lat);
  }
  return [[w, s], [e, n]];
}

const mercY = (lat: number): number => (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2;

/**
 * 定位某个标点时的缩放：以「整组标点刚好框进窗口」为基准再推近一档半，
 * 专题图（地中海一带）约 5.8 级、单点或近距离一组封顶 9 级，不贴到街区。
 */
export function embedMarkerFocusZoom(markers: readonly EmbedMarker[], width: number, height: number): number {
  const bounds = embedMarkersBounds(markers);
  if (!bounds || markers.length < 2) return 7.5;
  const [[w, s], [e, n]] = bounds;
  const availW = Math.max(160, width - 96);
  const availH = Math.max(160, height - 96);
  const spanX = Math.max((e - w) / 360, 1e-6);
  const spanY = Math.max(mercY(s) - mercY(n), 1e-6);
  const fit = Math.log2(Math.min(availW / (512 * spanX), availH / (512 * spanY)));
  return Math.min(9, Math.max(5, fit + 1.5));
}
