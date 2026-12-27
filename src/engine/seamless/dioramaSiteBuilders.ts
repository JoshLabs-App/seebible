/**
 * 3D 实景锚点汇总注册表（九大奇观 + 创世记及通用地标聚落导出）
 */

import { Group } from 'three';
import type { AnchorBuildContext, ThreeAnchorSite } from './typesAndTargets';

type ClassicSitesModule = typeof import('./classicSites');
let classicMod: ClassicSitesModule | null = null;
let classicPromise: Promise<boolean> | null = null;

export function isClassicSitesReady(): boolean {
  return classicMod !== null;
}

export function warmClassicSites(): Promise<boolean> {
  if (classicMod) return Promise.resolve(false);
  if (!classicPromise) {
    classicPromise = import('./classicSites').then((m) => {
      classicMod = m;
      return true;
    });
  }
  return classicPromise;
}

const emptyGroup = () => new Group();
const lazyBuild = (pick: (m: ClassicSitesModule) => (ctx: AnchorBuildContext) => Group) =>
  (ctx: AnchorBuildContext): Group => (classicMod ? pick(classicMod)(ctx) : emptyGroup());

export {
  isAnchorWithinViewport,
  readAnchorPalette,
  createSoftShadowTexture,
  createBlendedGroundTexture,
  createStonePierTexture,
} from './anchorPrimitives';
export { GENESIS_SITE_SETS, buildGenericLandmarkSettlement, warmExtendedSiteSets } from './genesisSites';

export const THREE_ANCHOR_SITES: ThreeAnchorSite[] = [
  {
    id: 'capernaum',
    eras: ['gospels'],
    name: '迦百农 · 耶稣、门徒与加利利古渔舟',
    lat: 32.881,
    lon: 35.5753,
    minZoom: 8.6,
    fullZoom: 10.6,
    meterScale: 22,
    buildGroup: lazyBuild((m) => m.buildCapernaumAnchor),
    update: (group, t) => {
      const boats = group.getObjectByName('animated-boats');
      if (boats) {
        boats.children.forEach((boat, idx) => {
          boat.position.y = 0.2 + Math.sin(t * 2.0 + idx * 1.9) * 0.4;
          boat.position.x = (idx === 0 ? -6 : 11) + Math.sin(t * 0.55 + idx) * 1.6;
        });
      }
    },
  },
  {
    id: 'jabbok_ch33',
    eras: ['genesis'],
    name: '创33 · 约旦河东大平原（千畜 · 400 家丁 · 雅各全家）',
    lat: 32.148,
    lon: 35.608,
    minZoom: 8.4,
    fullZoom: 10.4,
    meterScale: 16,
    buildGroup: lazyBuild((m) => m.buildJabbokCh33Anchor),
  },
  {
    id: 'jerusalem',
    eras: ['kingdom_exile', 'gospels', 'acts_paul'],
    name: '耶路撒冷 · 真实比例分时代古城（D-355）',
    lat: 31.7758,
    lon: 35.233,
    minZoom: 12.8,
    fullZoom: 12.9,
    meterScale: 1,
    trueScale: true,
    buildGroup: (ctx) => {
      const root = new Group();
      root.name = 'real-jerusalem-host';
      void import('./cities/realJerusalem/realJerusalemCity').then((m) => {
        m.hydrateRealJerusalem(root, ctx);
      });
      return root;
    },
    update: (root, elapsedSec, bearingRad, zoom, era, pitchDeg) => {
      const fn = root.userData.livingUpdate as
        | ((r: Group, t: number, b?: number, z?: number, e?: string, p?: number) => boolean)
        | undefined;
      return fn ? fn(root, elapsedSec, bearingRad, zoom, era, pitchDeg) : false;
    },
  },
  {
    id: 'sinai',
    eras: ['exodus_conquest'],
    name: '西奈山 · 摩西与旷野会幕',
    lat: 28.5392,
    lon: 33.975,
    minZoom: 8.4,
    fullZoom: 10.4,
    meterScale: 26,
    buildGroup: lazyBuild((m) => m.buildSinaiAnchor),
  },
  {
    id: 'ex_red_sea',
    eras: ['exodus_conquest'],
    name: '芦苇海渡口 · 百万会众过红海',
    lat: 30.265,
    lon: 32.435,
    minZoom: 8.2,
    fullZoom: 10.2,
    meterScale: 36,
    buildGroup: (ctx) => {
      const root = new Group();
      root.name = 'exodus-red-sea-host';
      void import('./exodus/exodusMillionCrowdStage').then((m) => {
        m.hydrateExodusRedSeaStage(root, ctx);
      });
      return root;
    },
    update: (root, elapsedSec, bearingRad, zoom) => {
      const fn = root.userData.livingUpdate as
        | ((r: Group, t: number, b?: number, z?: number) => boolean)
        | undefined;
      return fn ? fn(root, elapsedSec, bearingRad, zoom) : false;
    },
  },
  {
    id: 'athens',
    eras: ['acts_paul'],
    name: '雅典 · 保罗与亚略巴古',
    lat: 37.9715,
    lon: 23.7267,
    minZoom: 8.6,
    fullZoom: 10.6,
    meterScale: 22,
    buildGroup: lazyBuild((m) => m.buildAthensAnchor),
  },
  {
    id: 'patmos',
    eras: ['revelation'],
    name: '拔摩岛 · 约翰与七金灯台',
    lat: 37.3167,
    lon: 26.545,
    minZoom: 8.6,
    fullZoom: 10.6,
    meterScale: 22,
    buildGroup: lazyBuild((m) => m.buildPatmosAnchor),
  },
  {
    id: 'calvary',
    eras: ['gospels'],
    name: '耶路撒冷 · 各各他与空坟墓',
    lat: 31.7812,
    lon: 35.2297,
    minZoom: 9.8,
    fullZoom: 11.4,
    maxZoom: 13,
    meterScale: 16,
    buildGroup: lazyBuild((m) => m.buildCalvaryAnchor),
  },
  {
    id: 'carmel',
    eras: ['kingdom_exile'],
    name: '迦密山 · 以利亚十二石坛',
    lat: 32.7392,
    lon: 35.0442,
    minZoom: 8.6,
    fullZoom: 10.6,
    meterScale: 24,
    buildGroup: lazyBuild((m) => m.buildCarmelAnchor),
  },
  {
    id: 'ararat',
    eras: ['genesis'],
    name: '亚拉腊山 · 挪亚方舟 (Tebah)',
    lat: 39.7019,
    lon: 44.2983,
    minZoom: 8.4,
    fullZoom: 10.4,
    meterScale: 28,
    buildGroup: lazyBuild((m) => m.buildAraratArkAnchor),
  },
];
