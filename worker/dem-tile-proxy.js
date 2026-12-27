// 近景地形瓦片同源边缘缓存（D-503）：/dem-t/{z}/{x}/{y}.png → AWS 公开 Terrarium 高程瓦片
// - 浏览器只连本站（省掉单独连 s3.amazonaws.com 的 DNS / TLS 握手，复用同一条 HTTP/2 连接）；
// - Cloudflare 边缘按地址缓存一年，离用户最近的机房直接回，不再每次跨洋去美东 S3；
// - 回给浏览器 immutable 一年强缓存，第二次打开（含 askbible 内嵌、没有 Service Worker 时）不再重下。
// 数据源与署名不变：Mapzen / AWS Open Data Terrain Tiles（basemapStyleBuilder 已标注）。

export const DEM_TILE_PREFIX = '/dem-t/';
const DEM_TILE_RE = /^\/dem-t\/(\d{1,2})\/(\d{1,5})\/(\d{1,5})\.png$/;
const DEM_UPSTREAM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const DEM_MIN_Z = 5;
const DEM_MAX_Z = 15;
const YEAR_S = 31536000;

const TILE_HEADERS = {
  'Content-Type': 'image/png',
  'Cache-Control': `public, max-age=${YEAR_S}, immutable`,
  'Access-Control-Allow-Origin': '*',
  'X-Content-Type-Options': 'nosniff',
};

function plain(status, text) {
  return new Response(text, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' },
  });
}

/** 解析并校验瓦片坐标；不合法返回 null */
export function parseDemTilePath(pathname) {
  const m = DEM_TILE_RE.exec(pathname);
  if (!m) return null;
  const z = Number(m[1]);
  const x = Number(m[2]);
  const y = Number(m[3]);
  if (z < DEM_MIN_Z || z > DEM_MAX_Z) return null;
  const n = 2 ** z;
  if (x >= n || y >= n) return null;
  return { z, x, y };
}

export async function handleDemTile(request, pathname) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return plain(405, 'Method Not Allowed');
  const tile = parseDemTilePath(pathname);
  if (!tile) return plain(400, 'Bad DEM tile');
  let upstream;
  try {
    upstream = await fetch(`${DEM_UPSTREAM}/${tile.z}/${tile.x}/${tile.y}.png`, {
      cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': YEAR_S, '404': 86400, '500-599': 0 } },
    });
  } catch {
    return plain(502, 'DEM upstream unreachable');
  }
  if (!upstream.ok) return plain(upstream.status === 404 ? 404 : 502, `DEM upstream ${upstream.status}`);
  return new Response(request.method === 'HEAD' ? null : upstream.body, { status: 200, headers: TILE_HEADERS });
}
