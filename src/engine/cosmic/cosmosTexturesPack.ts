/**
 * 太空段真实贴图的共用加载模块（事项 243 · T3；按需下载的飞行包里，不进主场景包和界面包）。
 *
 * 只做四件事：读 textures.json（整个页面只取一次）、判断总开关（数据里的 realTextures、网址 ?cosmosreal=0）、
 * 按设备选能用的最高档（手机最多 2K，桌面且网络好才 4K，省流量模式只用 1K）、把图取成可以上传的图片。
 * 全天星图（realSkySphere.ts）用它，后面的月球、太阳、行星贴图（T2）也直接用它，不要在别处再各取一遍 textures.json。
 * 任何一步失败都返回 null / 抛错由调用方接住，调用方一律悄悄退回程序画法。
 */
import { fetchPackJson } from '../../utils/assetUrl';
import { whenDecoded } from './deferredTextureGate';

export type CosmosTier = '1k' | '2k' | '4k';
export const COSMOS_TIERS: readonly CosmosTier[] = ['1k', '2k', '4k'];

export interface CosmosTextureFile {
  url: string;
  width: number;
  height: number;
  bytes: number;
}

export interface CosmosTextureItem {
  id: string;
  status: string;
  label?: string;
  files: Partial<Record<CosmosTier, CosmosTextureFile>>;
}

export interface CosmosTexturesDoc {
  schemaVersion: number;
  /** 真实贴图总开关：出问题把它改成 false，整条线退回程序画法 */
  realTextures?: boolean;
  items: CosmosTextureItem[];
}

const PACK_PATH = '/data/packs/cosmos/textures.json';
/** 取失败后多久才允许再试（毫秒）：断网时不要每一帧都去敲 */
const RETRY_AFTER_MS = 60_000;

let docTask: Promise<CosmosTexturesDoc | null> | null = null;
let failedAt = 0;

interface NetworkInfo {
  saveData?: boolean;
  effectiveType?: string;
  downlink?: number;
}
const netInfo = (): NetworkInfo | null =>
  typeof navigator === 'undefined' ? null : ((navigator as Navigator & { connection?: NetworkInfo }).connection ?? null);

/** 网址带 ?cosmosreal=0：单独关掉真实贴图，便于对比 */
export function cosmosRealOffByUrl(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('cosmosreal') === '0';
  } catch {
    return false;
  }
}

/** 浏览器开了省流量模式 */
export function cosmosSaveData(): boolean {
  return netInfo()?.saveData === true;
}

/** 手机类设备（触屏为主或窄屏） */
export function cosmosIsPhoneClass(): boolean {
  if (typeof window === 'undefined') return true;
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  return coarse || window.innerWidth < 720;
}

/** 这台设备最多用到哪一档：省流量 1K；手机 2K；桌面且网络不差 4K（浏览器不报网络状况时按不差算）；显卡放不下的档不用 */
export function cosmosMaxTier(maxTextureSize: number): CosmosTier {
  let tier: CosmosTier;
  const net = netInfo();
  if (cosmosSaveData()) tier = '1k';
  else if (cosmosIsPhoneClass()) tier = '2k';
  else if (net && (net.effectiveType && net.effectiveType !== '4g')) tier = '2k';
  else tier = '4k';
  if (tier === '4k' && maxTextureSize < 4096) tier = '2k';
  if (tier === '2k' && maxTextureSize < 2048) tier = '1k';
  return tier;
}

/** 读 textures.json；总开关关了、网址关了、取不到都返回 null（只取一次，失败 1 分钟内不再敲） */
export function loadCosmosTextures(): Promise<CosmosTexturesDoc | null> {
  if (cosmosRealOffByUrl()) return Promise.resolve(null);
  if (docTask && (failedAt === 0 || Date.now() - failedAt < RETRY_AFTER_MS)) return docTask;
  failedAt = 0;
  docTask = fetchPackJson<CosmosTexturesDoc>(PACK_PATH).then(
    (doc) => (doc && doc.realTextures === true && Array.isArray(doc.items) ? doc : null),
    () => {
      failedAt = Date.now();
      return null;
    },
  );
  return docTask;
}

/** 某条贴图从小到大、直到这台设备能用的最高档的文件列表（只认 published） */
export function cosmosTierFiles(doc: CosmosTexturesDoc | null, id: string, maxTextureSize: number): CosmosTextureFile[] {
  const item = doc?.items.find((it) => it.id === id && it.status === 'published');
  if (!item) return [];
  const top = COSMOS_TIERS.indexOf(cosmosMaxTier(maxTextureSize));
  const out: CosmosTextureFile[] = [];
  for (let i = 0; i <= top; i++) {
    const f = item.files[COSMOS_TIERS[i]];
    if (f?.url) out.push(f);
  }
  return out;
}

/** 取一张图并在后台解码完（解码在浏览器线程里做，主线程只剩上传）；失败就 reject，由调用方接住 */
export function loadCosmosImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => whenDecoded(img, () => resolve(img));
    img.onerror = () => reject(new Error('cosmos image failed'));
    img.src = url;
  });
}
