/**
 * 单包 DEM 协议（dempack://）外壳 + 飞行冻结节流（对标 Apple / Google Maps）：
 * 1. 首屏视口 DEM（z2–z3）打成单个 boot-pack.bin，z0–z4 直连同源 /dem-tiles/（immutable 强缓存）；
 * 2. z >= 5 先走同源 /dem-t/ 边缘缓存，失败再直连 S3（D-503）；
 * 3. 长途飞镜期间冻结 z >= 5 远端拉取，落地后再按静止视口拉细节；飞镜一开始就预热目的地几张近景瓦片（D-503）。
 * 取瓦片的实现都在 demPackImpl.ts（懒加载小包），本文件只留协议注册与飞行冻结状态，不占地图主包体积。
 */

import * as maplibregl from 'maplibre-gl';

type DemImpl = typeof import('./demPackImpl');

const FLIGHT_FREEZE_MAX_MS = 6000;

let protocolRegistered = false;
let implPromise: Promise<DemImpl> | null = null;
let flightFrozen = false;
let flightFreezeTimer: number | null = null;
const flightWaiters = new Set<() => void>();

function loadDemImpl(): Promise<DemImpl> {
  return (implPromise ??= import('./demPackImpl'));
}

/** 开图预热：远景拿首屏单包，近景（读经打开多半在这里）趁 MapLibre 还在起 Worker 先拉落点瓦片 */
export function warmOpeningDem(cam?: { lon: number; lat: number; zoom: number } | null): void {
  void loadDemImpl().then((m) => m.warmOpening(cam ?? { lon: 35.2354, lat: 31.778, zoom: 13.23 }));
}

/** 从 flyTo 参数取目的地 [经度, 纬度, 缩放]；缺中心或缩放返回 undefined */
export function flightTargetOf(opts: maplibregl.FlyToOptions): [number, number, number] | undefined {
  if (opts.center === undefined || typeof opts.zoom !== 'number') return undefined;
  const c = maplibregl.LngLat.convert(opts.center);
  return [c.lng, c.lat, opts.zoom];
}

/** target：飞镜目的地 [经度, 纬度, 缩放]，给了就趁飞行预热落点瓦片 */
export function setDemFlightFreeze(active: boolean, target?: readonly [number, number, number]): void {
  if (active && target) void loadDemImpl().then((m) => m.warmDemAroundTarget(target[0], target[1], target[2]));
  if (flightFreezeTimer !== null) {
    window.clearTimeout(flightFreezeTimer);
    flightFreezeTimer = null;
  }
  flightFrozen = active;
  if (active) {
    flightFreezeTimer = window.setTimeout(() => {
      flightFreezeTimer = null;
      setDemFlightFreeze(false);
    }, FLIGHT_FREEZE_MAX_MS);
    return;
  }
  if (flightWaiters.size > 0) {
    const waiters = [...flightWaiters];
    flightWaiters.clear();
    for (const wake of waiters) wake();
  }
}

/** 飞镜冻结中则等到落地（或被取消）；未冻结立即放行 */
export function waitForDemFlightEnd(signal: AbortSignal): Promise<void> {
  if (!flightFrozen) return Promise.resolve();
  if (signal.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }
  return new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      flightWaiters.delete(wake);
      signal.removeEventListener('abort', onAbort);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const wake = () => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    };
    flightWaiters.add(wake);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export function registerDemPackProtocol(): void {
  if (protocolRegistered) return;
  protocolRegistered = true;
  maplibregl.addProtocol('dempack', async (params, abortController) => {
    const impl = await loadDemImpl();
    return { data: await impl.loadDemTile(params.url, abortController.signal) };
  });
}
