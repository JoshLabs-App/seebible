/**
 * 无缝 3D 圣经世界引擎共享类型、预设定位目标与设计令牌读取工具
 */

import * as maplibregl from 'maplibre-gl';
import builtWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

/** 开发服务用原样转发的线程文件（vite.config.ts devRawMaplibreWorker），正式构建用打包产物 */
const maplibreWorkerUrl: string = import.meta.env.DEV ? '/__maplibre-worker.mjs' : builtWorkerUrl;
import { registerDemPackProtocol } from './demPackProtocol';
import type {
  BibleEraId,
  BibleLandmarkSpec,
  BibleRouteSpec,
} from '../../data/bibleAllRoutes';
import type { WorldCivilizationSpot } from '../../data/worldCivilizations';

let pmtilesProtocolRegistered = false;
let workerBlobUrl: string | null = null;
let workerWarmPromise: Promise<void> | null = null;

import type * as THREE from 'three';

export function transformDemTileRequest(_url: string): { url: string } | undefined {
  return undefined;
}

/**
 * 复用 HTML `<link rel="preload" as="fetch" crossorigin>` 缓存预热 Worker 为内存 Blob URL，
 * 让 MapLibre 在首屏阶段直接并行下载 Worker 且 0 次重复拉取。
 */
export function warmMaplibreWorkerBlobUrl(): Promise<void> {
  if (workerBlobUrl) return Promise.resolve();
  if (typeof window === 'undefined' || !/^https?:$/.test(window.location.protocol)) {
    return Promise.resolve();
  }
  if (!workerWarmPromise) {
    workerWarmPromise = fetch(maplibreWorkerUrl)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((buf) => {
        if (!buf) return;
        const blob = new Blob([buf], { type: 'text/javascript' });
        workerBlobUrl = URL.createObjectURL(blob);
        maplibregl.setWorkerUrl(workerBlobUrl);
      })
      .catch(() => undefined);
  }
  return workerWarmPromise;
}

export function ensurePmtilesProtocol(): void {
  if (pmtilesProtocolRegistered) return;
  maplibregl.setWorkerUrl(workerBlobUrl ?? maplibreWorkerUrl);
  registerDemPackProtocol();
  pmtilesProtocolRegistered = true;
}

export function computeLonLatBounds(
  coords: ReadonlyArray<readonly [number, number]>,
): [[number, number], [number, number]] | null {
  if (coords.length === 0) return null;
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const [lon, lat] of coords) {
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  return [
    [minLon, minLat],
    [maxLon, maxLat],
  ];
}

export function readTokenColor(varName: string, fallbackVar?: string): string {
  const styles = getComputedStyle(document.documentElement);
  const direct = styles.getPropertyValue(varName).trim();
  if (direct) return direct;
  if (fallbackVar) {
    const fb = styles.getPropertyValue(fallbackVar).trim();
    if (fb) return fb;
  }
  return 'currentColor';
}

export type SeamlessBasemapStyle = 'parchment' | 'satellite';

export interface SeamlessCameraTelemetry {
  zoom: number;
  pitch: number;
  bearing: number;
  lat: number;
  lon: number;
  scaleLabel: string;
  activeAnchorName: string | null;
}

export interface SeamlessQuickTarget {
  id: string;
  label: string;
  sublabel: string;
  lat: number;
  lon: number;
  zoom: number;
  pitch: number;
  bearing: number;
  landmarkId?: string;
}

export const THREE_ANCHOR_TELEMETRY: ReadonlyArray<{
  name: string;
  lat: number;
  lon: number;
}> = [
  { name: '迦百农 · 耶稣、门徒与加利利古渔舟', lat: 32.8803, lon: 35.5753 },
  { name: '创33 · 约旦河东大平原（千畜 · 400 家丁 · 雅各全家）', lat: 32.148, lon: 35.608 },
  { name: '耶路撒冷 · 摩利亚山所罗门圣殿', lat: 31.778, lon: 35.2354 },
  { name: '西奈山 · 摩西与旷野会幕', lat: 28.5392, lon: 33.975 },
  { name: '雅典 · 保罗与亚略巴古', lat: 37.9715, lon: 23.7267 },
  { name: '拔摩岛 · 约翰与七金灯台', lat: 37.3167, lon: 26.545 },
  { name: '耶路撒冷 · 各各他与空坟墓', lat: 31.7812, lon: 35.2297 },
  { name: '迦密山 · 以利亚十二石坛', lat: 32.7392, lon: 35.0442 },
  { name: '亚拉腊山 · 挪亚方舟 (Tebah)', lat: 39.7019, lon: 44.2983 },
];

export const SEAMLESS_QUICK_TARGETS: SeamlessQuickTarget[] = [
  {
    id: 'capernaum',
    label: '迦百农 · 加利利海',
    sublabel: '耶稣、门徒与古渔舟 3D',
    lat: 32.8803,
    lon: 35.5753,
    zoom: 13.21,
    pitch: 54,
    bearing: -24,
    landmarkId: 'gp_capernaum',
  },
  {
    id: 'jabbok_ch33',
    label: '创33 · 雅博渡口',
    sublabel: '两队相迎 · 千畜 · 400 家丁',
    lat: 32.148,
    lon: 35.608,
    zoom: 13.22,
    pitch: 54,
    bearing: -8,
    landmarkId: 'penuel_jabbok',
  },
  {
    id: 'jerusalem',
    label: '耶路撒冷 · 圣殿与各各他',
    sublabel: '真实比例古城（D-355）',
    lat: 31.7765,
    lon: 35.2338,
    zoom: 15.9,
    pitch: 58,
    bearing: 22,
    landmarkId: 'gp_jerusalem',
  },
  {
    id: 'carmel',
    label: '迦密山 · 以利亚',
    sublabel: '十二石坛求火 3D',
    lat: 32.7392,
    lon: 35.0442,
    zoom: 13.21,
    pitch: 54,
    bearing: -18,
    landmarkId: 'ke_carmel',
  },
  {
    id: 'sinai',
    label: '西奈山与会幕',
    sublabel: '摩西与十二支派营地 3D',
    lat: 28.5392,
    lon: 33.975,
    zoom: 13.27,
    pitch: 54,
    bearing: 18,
    landmarkId: 'ex_sinai',
  },
  {
    id: 'ararat',
    label: '亚拉腊 · 挪亚方舟',
    sublabel: '平顶方舟木箱 3D',
    lat: 39.7019,
    lon: 44.2983,
    zoom: 13.08,
    pitch: 54,
    bearing: 15,
    landmarkId: 'gen_ararat',
  },
  {
    id: 'athens',
    label: '雅典 · 亚略巴古',
    sublabel: '保罗辩道与帕特农神庙 3D',
    lat: 37.9722,
    lon: 23.7235,
    zoom: 13.11,
    pitch: 54,
    bearing: 110,
    landmarkId: 'ap_athens',
  },
  {
    id: 'patmos',
    label: '拔摩岛 · 启示录',
    sublabel: '老约翰与七金灯台 3D',
    lat: 37.3167,
    lon: 26.545,
    zoom: 13.13,
    pitch: 54,
    bearing: -25,
    landmarkId: 'ap_patmos',
  },
  {
    id: 'holy_land',
    label: '迦南圣地全境',
    sublabel: '加利利至死海纵览',
    lat: 32.1,
    lon: 35.35,
    zoom: 7.4,
    pitch: 38,
    bearing: 0,
  },
  {
    id: 'globe_overview',
    label: '圣经世界地球',
    sublabel: '罗马至波斯三维球面',
    lat: 33.2,
    lon: 34.8,
    zoom: 3.1,
    pitch: 12,
    bearing: 0,
  },
];

export const ANCHOR_LANDMARK_IDS = new Set<string>([
  'gp_capernaum',
  'penuel_jabbok',
  'gen_peniel',
  'gp_jerusalem',
  'ke_jerusalem',
  'ex_sinai',
  'ap_athens',
  'ap_patmos',
  'ke_carmel',
  'gen_ararat',
]);

export function formatScaleLabel(zoom: number): string {
  if (zoom < 3.6) return '全球 3D 球面视角';
  if (zoom < 6.4) return '圣经世界大区 · 罗马至波斯';
  if (zoom < 9.5) return '圣地山川与古道纵览';
  if (zoom < 11.5) return '30m 真实高程山谷俯瞰';
  return '低空 3D 实景漫游';
}

export interface SeamlessAtlasCallbacks {
  onSelectLandmark?: (landmark: BibleLandmarkSpec) => void;
  onSelectRoute?: (route: BibleRouteSpec | null) => void;
  onSelectCivilization?: (civ: WorldCivilizationSpot) => void;
  onTelemetry?: (telemetry: SeamlessCameraTelemetry) => void;
  onEnterDeepSpace?: () => void;
  /** 用户亲手拖动 / 缩放 / 旋转了地图（舞台剧模式据此让出镜头） */
  onUserGesture?: () => void;
  /** 点中了全卷路线上的某一章章号节点 */
  onSelectBookChapter?: (chapter: number) => void;
  /** 点地图上任意一处（没点中人物立牌）：给出点中的地面经纬度，界面层据此找博物馆展品（D-382） */
  onMapTap?: (lat: number, lon: number, zoom: number) => void;
}

export interface SeamlessInitialCamera {
  lat: number;
  lon: number;
  zoom: number;
  pitch: number;
  bearing: number;
}

export interface SeamlessEngineInitOptions {
  initialCamera?: SeamlessInitialCamera | null;
  initialEra?: BibleEraId | 'all';
  initialBasemapStyle?: SeamlessBasemapStyle;
  initialShowcaseClean?: boolean;
}

export interface AnchorPalette {
  limestone: THREE.Color;
  limestoneShade: THREE.Color;
  basalt: THREE.Color;
  gold: THREE.Color;
  cedar: THREE.Color;
  olive: THREE.Color;
  rockDeep: THREE.Color;
  spriteTint: THREE.Color;
  groundSand: string;
  groundOchre: string;
  basaltCss: string;
  stoneHighlightCss: string;
  shadowCore: string;
  shadowMid: string;
  shadowEdge: string;
}

export interface InstancedCrowdSpec {
  mesh: THREE.InstancedMesh;
  items: Array<{ x: number; y: number; baseY: number; z: number; sx: number; sy: number }>;
  lastBearingRad: number;
  dirtyTerrain: boolean;
}

export interface AnchorBuildContext {
  palette: AnchorPalette;
  texLoader: THREE.TextureLoader;
  shadowTex: THREE.Texture;
  groundPadTex: THREE.CanvasTexture;
  stonePierTex: THREE.CanvasTexture;
  billboards: THREE.Object3D[];
  crowds: InstancedCrowdSpec[];
  onTextureReady: () => void;
}

export interface AnchorBuildEnv {
  palette: AnchorPalette;
  texLoader: THREE.TextureLoader;
  shadowTex: THREE.CanvasTexture;
  groundPadTex: THREE.CanvasTexture;
  stonePierTex: THREE.CanvasTexture;
  sunColor: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
}

export interface ThreeAnchorSite {
  id: string;
  name: string;
  lat: number;
  lon: number;
  minZoom: number;
  fullZoom: number;
  meterScale: number;
  /** D-355：真实比例（1 单位 = 1 米）现场，自带 DEM 网格贴地，不随缩放放大 */
  trueScale?: boolean;
  /** 超过这个缩放就不画（让位给同址的真实比例现场） */
  maxZoom?: number;
  buildGroup: (ctx: AnchorBuildContext) => THREE.Group;
  update?: (
    group: THREE.Group,
    elapsedSec: number,
    bearingRad?: number,
    zoom?: number,
    era?: BibleEraId | 'all',
    pitchDeg?: number,
  ) => boolean | void;
  /** 这处实景属于哪些时代；读别的时代的经文时不显示（如读创世记时不出现圣殿） */
  eras?: BibleEraId[];
}

export interface ActiveAnchorRuntime {
  site: ThreeAnchorSite;
  scene: THREE.Scene;
  root: THREE.Group;
  billboards: THREE.Object3D[];
  crowds: InstancedCrowdSpec[];
  mercator: maplibregl.MercatorCoordinate;
  meterInMercator: number;
  lastTerrainSampleZoom: number;
  lastTerrainSampleTime: number;
}
