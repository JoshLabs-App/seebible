/**
 * dempack:// 取瓦片实现（懒加载小包，D-503 从 demPackProtocol.ts 拆出）：
 * 1. 首屏 11 张远景 DEM 在单包 boot-pack.bin 里按偏移切片；z0–z4 等本地瓦片直连同源 /dem-tiles/；
 * 2. z >= 5 近景先走本站同源 /dem-t/ 边缘缓存（Cloudflare 机房缓存一年 + 浏览器 immutable），不再每次跨洋直连美东 S3；
 *    同源连续失败（本地开发没有 Worker、站点限流等）自动退回直连 S3，本次会话不再试；
 * 3. 飞镜冻结期间不拉途经瓦片；飞镜一开始就按目的地预热落点附近几张瓦片，飞到时地形已在手里。
 */

import { getRemoteCdnOrigin, isNativePackProtocol, resolveAssetUrl } from '../../utils/assetUrl';
import { padTileBytes } from './demPad';
import { waitForDemFlightEnd } from './demPackProtocol';

interface BootEntry {
  buf: ArrayBuffer;
  offset: number;
  length: number;
}

const BOOT_KEYS = new Set([
  '2/2/0',
  '2/2/1',
  '2/2/2',
  '3/4/1',
  '3/4/2',
  '3/4/3',
  '3/4/4',
  '3/5/1',
  '3/5/2',
  '3/5/3',
  '3/5/4',
]);

const DEMPACK_RE = /^dempack:\/\/(\d+)\/(\d+)\/(\d+)(?:\?.*)?$/;

let bootPackPromise: Promise<Map<string, BootEntry> | null> | null = null;

function parseBootPack(buf: ArrayBuffer): Map<string, BootEntry> | null {
  if (buf.byteLength < 8) return null;
  const view = new DataView(buf);
  const magic = String.fromCharCode(
    view.getUint8(0),
    view.getUint8(1),
    view.getUint8(2),
    view.getUint8(3),
  );
  if (magic !== 'SDEM') return null;
  const count = view.getUint16(6, true);
  if (buf.byteLength < 8 + count * 16) return null;

  const map = new Map<string, BootEntry>();
  for (let i = 0; i < count; i++) {
    const p = 8 + i * 16;
    const z = view.getUint16(p, true);
    const x = view.getUint16(p + 2, true);
    const y = view.getUint16(p + 4, true);
    const offset = view.getUint32(p + 8, true);
    const length = view.getUint32(p + 12, true);
    if (offset + length <= buf.byteLength) {
      map.set(`${z}/${x}/${y}`, { buf, offset, length });
    }
  }
  return map;
}

function warmBootDemPack(): Promise<Map<string, BootEntry> | null> {
  if (!bootPackPromise) {
    bootPackPromise = fetch(resolveAssetUrl('/dem-tiles/boot-pack.bin'))
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((buf) => (buf ? parseBootPack(buf) : null))
      .catch(() => null);
  }
  return bootPackPromise;
}

/** 本站自带的近景瓦片（无损 WebP，比外站 PNG 小）：首页耶路撒冷 + 迦百农（/capernaum）开图镜头要的那几张 */
const LOCAL_NEAR_KEYS = new Set([
  '5/19/13', '11/1224/832', '11/1224/833', '12/2448/1665', '12/2448/1666', '12/2448/1667', '12/2449/1665', '12/2449/1666',
  '5/19/12', '10/613/412', '11/1226/824', '11/1226/825', '11/1226/826',
  '12/2452/1650', '12/2452/1651', '12/2452/1652', '12/2453/1650', '12/2453/1651',
]);

function isLocalDemTile(z: number, x: number, y: number): boolean {
  return z <= 3 || (z === 4 && x >= 7 && x <= 12 && y >= 4 && y <= 8) || LOCAL_NEAR_KEYS.has(`${z}/${x}/${y}`);
}

const S3_BASE = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const PROXY_OFF_AFTER_FAILURES = 3;
const WARM_MAX_ENTRIES = 48;
const WARM_HOLD_MS = 20000;
const DEM_MAX_Z = 12;

let proxyFailures = 0;
/** 预热中的瓦片：MapLibre 真来要时直接接手，避免同一张瓦片下两遍 */
const warming = new Map<string, Promise<ArrayBuffer | null>>();

function proxyTileUrl(z: number, x: number, y: number): string {
  const path = `/dem-t/${z}/${x}/${y}.png`;
  return isNativePackProtocol() ? `${getRemoteCdnOrigin()}${path}` : path;
}

function isAbort(err: unknown): boolean {
  return (err as { name?: string } | null)?.name === 'AbortError';
}

async function fetchTileBytes(z: number, x: number, y: number, signal?: AbortSignal): Promise<ArrayBuffer> {
  if (isLocalDemTile(z, x, y)) {
    const res = await fetch(resolveAssetUrl(`/dem-tiles/${z}/${x}/${y}.webp`), { signal });
    if (!res.ok) throw new Error(`Local DEM ${res.status}`);
    return res.arrayBuffer();
  }
  if (proxyFailures < PROXY_OFF_AFTER_FAILURES) {
    try {
      const res = await fetch(proxyTileUrl(z, x, y), { signal });
      const type = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && type.startsWith('image/')) {
        proxyFailures = 0;
        return await res.arrayBuffer();
      }
      if (res.status !== 404) proxyFailures += 1;
    } catch (err) {
      if (isAbort(err) || signal?.aborted) throw err;
      proxyFailures += 1;
    }
  }
  const res = await fetch(`${S3_BASE}/${z}/${x}/${y}.png`, { signal });
  if (!res.ok) throw new Error(`Remote DEM ${res.status}`);
  return res.arrayBuffer();
}

/** 取一张瓦片：先接手预热结果，再依次试本站自带、同源代理、S3 */
async function fetchDemTile(z: number, x: number, y: number, signal: AbortSignal): Promise<ArrayBuffer> {
  const key = `${z}/${x}/${y}`;
  const pending = warming.get(key);
  if (pending) {
    warming.delete(key);
    const buf = await pending;
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
    if (buf) return buf;
  }
  return fetchTileBytes(z, x, y, signal);
}

function lonLatToTile(lon: number, lat: number, z: number): [number, number] {
  const n = 2 ** z;
  const x = Math.max(0, Math.min(n - 1, Math.floor(((lon + 180) / 360) * n)));
  const rad = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180;
  const y = Math.max(
    0,
    Math.min(n - 1, Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n)),
  );
  return [x, y];
}

function saveDataOn(): boolean {
  if (typeof navigator === 'undefined') return true;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return Boolean(conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g');
}

function warmTile(z: number, x: number, y: number): void {
  const n = 2 ** z;
  if (x < 0 || y < 0 || x >= n || y >= n) return;
  const key = `${z}/${x}/${y}`;
  if (warming.has(key)) return;
  if (warming.size >= WARM_MAX_ENTRIES) {
    const oldest = warming.keys().next().value;
    if (oldest !== undefined) warming.delete(oldest);
  }
  const job = fetchTileBytes(z, x, y).catch(() => null);
  warming.set(key, job);
  // 没被接手的预热 20 秒后放掉内存（字节已进浏览器强缓存，之后再要也是秒回）
  setTimeout(() => {
    if (warming.get(key) === job) warming.delete(key);
  }, WARM_HOLD_MS);
}

/**
 * 飞镜目的地预热：近处 2 级（地图镜头前方 = 北侧多拿一排）+ 再低一级 1 张。
 * 左右只拿离落点近的那一侧：另一侧实测落地镜头用不到，白下（D-517）。
 * 只在近景（落点缩放 ≥ 8）且未开省流时做；最多 7 张。
 */
export function warmDemAroundTarget(lon: number, lat: number, zoom: number): void {
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || !Number.isFinite(zoom) || zoom < 8) return;
  if (saveDataOn()) return;
  // 256 像素高程瓦片在地图缩放 Z 时取 Z+1 级（封顶 12）；地形网格再用低一级，两级都备好
  const near = Math.min(DEM_MAX_Z, Math.floor(zoom + 1));
  if (near < 5) return;
  const [nx, ny] = lonLatToTile(lon, lat, near);
  warmTile(near, nx, ny);
  warmTile(near, nx, ny - 1);
  const fx = ((lon + 180) / 360) * 2 ** near - nx;
  warmTile(near, fx < 0.5 ? nx - 1 : nx + 1, ny);
  warmTile(near, nx, ny + 1);
  const mid = near - 1;
  if (mid >= 5) {
    const [mx, my] = lonLatToTile(lon, lat, mid);
    warmTile(mid, mx, my);
    warmTile(mid, mx, my - 1);
  }
  const low = near - 2;
  if (low >= 5) {
    const [lx, ly] = lonLatToTile(lon, lat, low);
    warmTile(low, lx, ly);
  }
}

export function warmOpening(cam: { lon: number; lat: number; zoom: number }): void {
  if (cam.zoom <= 5.5) void warmBootDemPack();
  else warmDemAroundTarget(cam.lon, cam.lat, cam.zoom);
}

/** 按 dempack:// 地址取一张瓦片的字节 */
export async function loadDemTile(url: string, signal: AbortSignal): Promise<ArrayBuffer> {
  const m = DEMPACK_RE.exec(url);
  if (!m) throw new Error(`Invalid dempack URL: ${url}`);
  const z = Number(m[1]);
  const x = Number(m[2]);
  const y = Number(m[3]);
  const key = `${z}/${x}/${y}`;

  if (BOOT_KEYS.has(key)) {
    const pack = await warmBootDemPack();
    const entry = pack?.get(key);
    // 必须拷贝独立切片再交给 MapLibre Worker，防止 Transferable 把整包 buffer detach
    if (entry) return entry.buf.slice(entry.offset, entry.offset + entry.length);
  }

  if (!isLocalDemTile(z, x, y)) await waitForDemFlightEnd(signal);
  const bytes = await fetchDemTile(z, x, y, signal);
  // 地名图片脚下压平成台地（D-559）：只有碰到底座的瓦片才解码重编，其余原样放行
  return (await padTileBytes(bytes, z, x, y)) ?? bytes;
}
