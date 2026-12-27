/**
 * 有机自然古沙盘海岸与海浪微模块（零 Three.js / 零外部贴图 / 零硬编码色值）
 * 1. 256x256 周期域扭曲 FBM 海面波纹（fill-pattern），彻底消除规则平铺/斜纹墙纸感；
 * 2. 剔除 MVT 瓦片边界假直边并将纯净海岸切分为短波弧，按空间噪声与西北风点积赋予迎风强弱/浅海宽窄/3组错峰相位；
 * 3. 双组质数比破碎白浪虚线（line-dasharray）+ 非整倍周期异步拍岸消融，呈现自然随机的大海呼吸感。
 */
import type * as maplibregl from 'maplibre-gl';
import { readTokenColor, type SeamlessBasemapStyle } from './typesAndTargets';

/** MVT v2.1 中海面外环顺时针、岛屿内洞逆时针的右侧指向海面 */
export const SEAWARD = 1;

const WAVE_PATTERN_ID = 'ocean-wave-pattern';
const CLEAN_COAST_SOURCE_ID = 'ancient-coastline-clean';

function parseTokenRgb(tokenName: string): [number, number, number] {
  const raw = readTokenColor(tokenName).trim();
  if (raw.startsWith('#')) {
    const hex = raw.slice(1);
    const full =
      hex.length === 3
        ? hex
            .split('')
            .map((ch) => ch + ch)
            .join('')
        : hex;
    const n = Number.parseInt(full.slice(0, 6), 16);
    if (Number.isFinite(n)) {
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
  }
  const m = raw.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  return [48, 108, 120];
}

function hash2d(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2d(x: number, y: number, period: number, seed: number): number {
  const px = period > 0 ? ((x % period) + period) % period : x;
  const py = period > 0 ? ((y % period) + period) % period : y;
  const x0 = Math.floor(px);
  const y0 = Math.floor(py);
  const fx = px - x0;
  const fy = py - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const wrap = (v: number) => (period > 0 ? ((v % period) + period) % period : v);
  const ix0 = wrap(x0);
  const iy0 = wrap(y0);
  const ix1 = wrap(x0 + 1);
  const iy1 = wrap(y0 + 1);
  const v00 = hash2d(ix0, iy0, seed);
  const v10 = hash2d(ix1, iy0, seed);
  const v01 = hash2d(ix0, iy1, seed);
  const v11 = hash2d(ix1, iy1, seed);
  const nx0 = v00 + (v10 - v00) * sx;
  const nx1 = v01 + (v11 - v01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

let wavePatternGenerated = false;
let activeCoastCount = 0;
let lastCoastKey = '';

export function hasActiveOceanCoastline(): boolean {
  return activeCoastCount > 0;
}

function ensureOceanWavePlaceholder(map: maplibregl.Map): void {
  if (map.hasImage(WAVE_PATTERN_ID)) return;
  const [deepR, deepG, deepB] = parseTokenRgb('--world-water-deep');
  const data = new Uint8Array([deepR, deepG, deepB, 255]);
  map.addImage(WAVE_PATTERN_ID, { width: 1, height: 1, data });
}

export function ensureOceanWavePattern(map: maplibregl.Map): void {
  if (wavePatternGenerated) return;
  wavePatternGenerated = true;
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  const [deepR, deepG, deepB] = parseTokenRgb('--world-water-deep');
  const [shalR, shalG, shalB] = parseTokenRgb('--world-water-shallow');
  const [foamR, foamG, foamB] = parseTokenRgb('--world-water-foam');

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // 周期域扭曲 + 横向轻微拉长的非对称风浪 FBM，四边 100% 无缝且无斜纹规律感
      const wx = u + 0.08 * (valueNoise2d(u * 4, v * 4, 4, 17) - 0.5);
      const wy = v + 0.08 * (valueNoise2d(u * 4, v * 4, 4, 29) - 0.5);
      const fbm =
        0.5 * valueNoise2d(wx * 4, wy * 8, 4, 41) +
        0.26 * valueNoise2d(wx * 8, wy * 16, 8, 67) +
        0.15 * valueNoise2d(wx * 16, wy * 32, 16, 97) +
        0.09 * valueNoise2d(wx * 32, wy * 64, 32, 131);
      const t = Math.min(1, Math.max(0, (fbm - 0.24) / 0.56));
      const glint = Math.max(0, (fbm - 0.68) / 0.24);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(deepR + (shalR - deepR) * t * 0.72 + (foamR - shalR) * glint * 0.32);
      data[idx + 1] = Math.round(deepG + (shalG - deepG) * t * 0.72 + (foamG - shalG) * glint * 0.32);
      data[idx + 2] = Math.round(deepB + (shalB - deepB) * t * 0.72 + (foamB - shalB) * glint * 0.32);
      data[idx + 3] = 255;
    }
  }
  const imgData = { width: size, height: size, data };
  if (map.hasImage(WAVE_PATTERN_ID)) {
    map.removeImage(WAVE_PATTERN_ID);
  }
  map.addImage(WAVE_PATTERN_ID, imgData);
}

function mercX(lon: number): number {
  return (lon + 180) / 360;
}

function mercY(lat: number): number {
  const sinLat = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return 0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI);
}

function isOnTileGrid(val: number, zooms: number[]): boolean {
  for (let i = 0; i < zooms.length; i++) {
    const scaled = val * (1 << zooms[i]);
    if (Math.abs(scaled - Math.round(scaled)) < 0.024) return true;
  }
  return false;
}

function makeOrganicArcFeatures(
  coords: number[][],
  outFeatures: Array<GeoJSON.Feature<GeoJSON.LineString>>,
): void {
  if (coords.length < 2) return;
  let i = 0;
  while (i < coords.length - 1) {
    const seedVal = valueNoise2d(coords[i][0] * 24, coords[i][1] * 24, 0, 19);
    const span = 3 + Math.floor(seedVal * 4); // 3~6 顶点随机短弧
    const end = Math.min(coords.length - 1, i + span - 1);
    const arc = coords.slice(i, end + 1);
    const first = arc[0];
    const last = arc[arc.length - 1];
    const mid = arc[Math.floor(arc.length * 0.5)];

    const nCove = valueNoise2d(mid[0] * 18, mid[1] * 18, 0, 53);
    const nFine = valueNoise2d(mid[0] * 42, mid[1] * 42, 0, 89);
    const dx = (last[0] - first[0]) * Math.cos((mid[1] * Math.PI) / 180);
    const dy = last[1] - first[1];
    const segLen = Math.hypot(dx, dy) || 1;
    // 顺时针海岸的右侧海面法向 (dy, -dx) 与爱琴海盛行西北风 (0.707, -0.707) 点积
    const windDot = ((dy * 0.707 + dx * 0.707) / segLen) * SEAWARD;
    const windExpose = 0.55 + 0.45 * ((windDot + 1) * 0.5);

    const shelfMul = Number((0.58 + nCove * 0.72 + nFine * 0.18).toFixed(2));
    const offMul = Number((0.72 + (1 - nFine) * 0.42 + nCove * 0.18).toFixed(2));
    const str = Number(Math.min(0.96, Math.max(0.22, windExpose * (0.55 + nFine * 0.55))).toFixed(2));
    const grp = Math.floor(valueNoise2d(mid[0] * 11, mid[1] * 11, 0, 71) * 3) % 3;

    outFeatures.push({
      type: 'Feature',
      properties: { grp, str, shelfMul, offMul },
      geometry: { type: 'LineString', coordinates: arc },
    });
    if (end >= coords.length - 1) break;
    i = end; // 保留 1 个重叠顶点防浅海层断开
  }
}

function appendCleanRingSegments(
  ring: number[][],
  zooms: number[],
  wBound: number,
  eBound: number,
  sBound: number,
  nBound: number,
  outFeatures: Array<GeoJSON.Feature<GeoJSON.LineString>>,
): void {
  if (ring.length < 2) return;
  let current: number[][] = [];
  const flush = () => {
    if (current.length >= 2) {
      makeOrganicArcFeatures(current, outFeatures);
    }
    current = [];
  };

  for (let i = 0; i < ring.length - 1; i++) {
    const p1 = ring[i];
    const p2 = ring[i + 1];
    const lon1 = p1[0];
    const lat1 = p1[1];
    const lon2 = p2[0];
    const lat2 = p2[1];
    const midLon = (lon1 + lon2) * 0.5;
    const midLat = (lat1 + lat2) * 0.5;
    const inBounds = midLon >= wBound && midLon <= eBound && midLat >= sBound && midLat <= nBound;
    const isVertClip = Math.abs(lon1 - lon2) < 4e-5 && isOnTileGrid(mercX(lon1), zooms);
    const isHorizClip = Math.abs(lat1 - lat2) < 4e-5 && isOnTileGrid(mercY(lat1), zooms);
    if (!inBounds || isVertClip || isHorizClip) {
      flush();
      continue;
    }
    if (current.length === 0) current.push([lon1, lat1]);
    current.push([lon2, lat2]);
  }
  flush();
}

export function refreshCleanCoastline(map: maplibregl.Map, sourceId: string, force = false): void {
  const src = map.getSource(CLEAN_COAST_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
  if (!src) return;
  const zoom = map.getZoom();
  if (zoom >= 6.8 && !wavePatternGenerated) {
    ensureOceanWavePattern(map);
  }
  if (zoom < 7.8) {
    if (activeCoastCount !== 0) {
      activeCoastCount = 0;
      lastCoastKey = '';
      src.setData({ type: 'FeatureCollection', features: [] });
    }
    return;
  }

  const b = map.getBounds();
  const q = (v: number) => Math.round(v / 0.04);
  const coastKey = `${Math.floor(zoom)}:${q(b.getWest())}:${q(b.getEast())}:${q(b.getSouth())}:${q(b.getNorth())}`;
  if (!force && coastKey === lastCoastKey) return;
  lastCoastKey = coastKey;

  const pad = 0.18;
  const wBound = b.getWest() - pad;
  const eBound = b.getEast() + pad;
  const sBound = b.getSouth() - pad;
  const nBound = b.getNorth() + pad;

  const minZ = Math.max(4, Math.floor(zoom) - 2);
  const maxZ = Math.min(14, Math.ceil(zoom));
  const zooms: number[] = [];
  for (let tz = minZ; tz <= maxZ; tz++) zooms.push(tz);

  const rawFeatures = map.querySourceFeatures(sourceId, {
    sourceLayer: 'water',
    filter: ['==', ['get', 'class'], 'ocean'],
  });
  const outFeatures: Array<GeoJSON.Feature<GeoJSON.LineString>> = [];

  for (let fIdx = 0; fIdx < rawFeatures.length; fIdx++) {
    const geom = rawFeatures[fIdx].geometry;
    if (!geom) continue;
    if (geom.type === 'Polygon') {
      for (let r = 0; r < geom.coordinates.length; r++) {
        appendCleanRingSegments(geom.coordinates[r], zooms, wBound, eBound, sBound, nBound, outFeatures);
      }
    } else if (geom.type === 'MultiPolygon') {
      for (let p = 0; p < geom.coordinates.length; p++) {
        const poly = geom.coordinates[p];
        for (let r = 0; r < poly.length; r++) {
          appendCleanRingSegments(poly[r], zooms, wBound, eBound, sBound, nBound, outFeatures);
        }
      }
    }
  }

  activeCoastCount = outFeatures.length;
  src.setData({ type: 'FeatureCollection', features: outFeatures });
}

export function addLivingOceanLayers(
  map: maplibregl.Map,
  sourceId: string,
  oceanBeforeId: string | undefined,
  oceanVis: 'visible' | 'none',
): void {
  wavePatternGenerated = false;
  activeCoastCount = 0;
  lastCoastKey = '';
  ensureOceanWavePlaceholder(map);
  if (map.getZoom() >= 6.8) {
    ensureOceanWavePattern(map);
  }
  const oceanFilter: maplibregl.FilterSpecification = ['==', ['get', 'class'], 'ocean'];
  const waterDeep = readTokenColor('--world-water-deep');
  const waterShallow = readTokenColor('--world-water-shallow');
  const waterCoast = readTokenColor('--world-water-coast');
  const waterFoam = readTokenColor('--world-water-foam');
  const shoreSand = readTokenColor('--world-rock-sand');

  if (!map.getSource(CLEAN_COAST_SOURCE_ID)) {
    map.addSource(CLEAN_COAST_SOURCE_ID, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
  }

  // 1. 纯矢量深海底面
  map.addLayer(
    {
      id: 'ancient-ocean-vector',
      type: 'fill',
      source: sourceId,
      'source-layer': 'water',
      minzoom: 5.2,
      filter: oceanFilter,
      layout: { visibility: oceanVis },
      paint: {
        'fill-color': waterDeep,
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5.8, 0, 7.0, 1],
      },
    },
    oceanBeforeId,
  );

  // 2. 柔和非周期海面水纹微光
  map.addLayer(
    {
      id: 'ancient-ocean-waves',
      type: 'fill',
      source: sourceId,
      'source-layer': 'water',
      minzoom: 7.2,
      filter: oceanFilter,
      layout: { visibility: oceanVis },
      paint: {
        'fill-pattern': WAVE_PATTERN_ID,
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], 7.5, 0, 10.5, 0.24, 14, 0.34],
      },
    },
    oceanBeforeId,
  );

  // 3. 低缩放宏观过渡海岸细边（无偏移，zoom >= 9 淡出）
  map.addLayer(
    {
      id: 'ancient-ocean-shore',
      type: 'line',
      source: sourceId,
      'source-layer': 'water',
      minzoom: 5.5,
      filter: oceanFilter,
      layout: { visibility: oceanVis, 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': waterCoast,
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 1.0, 8.5, 2.0],
        'line-blur': ['interpolate', ['linear'], ['zoom'], 6, 0.7, 8.5, 1.2],
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 6, 0.22, 8.0, 0.36, 9.0, 0],
      },
    },
    oceanBeforeId,
  );

  // 4. 中浅海有机宽窄渐变带（顶层 zoom 插值 + 按短弧 shelfMul 起伏，无规则等距圈）
  map.addLayer(
    {
      id: 'ancient-ocean-shelf',
      type: 'line',
      source: CLEAN_COAST_SOURCE_ID,
      minzoom: 7.8,
      layout: { visibility: oceanVis, 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': waterShallow,
        'line-offset': [
          'interpolate',
          ['linear'],
          ['zoom'],
          8,
          ['*', ['get', 'shelfMul'], 4 * SEAWARD],
          10,
          ['*', ['get', 'shelfMul'], 9 * SEAWARD],
          14,
          ['*', ['get', 'shelfMul'], 20 * SEAWARD],
        ],
        'line-width': [
          'interpolate',
          ['linear'],
          ['zoom'],
          8,
          ['*', ['get', 'shelfMul'], 10],
          10,
          ['*', ['get', 'shelfMul'], 22],
          14,
          ['*', ['get', 'shelfMul'], 44],
        ],
        'line-blur': ['interpolate', ['linear'], ['zoom'], 8, 8, 10, 18, 14, 34],
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 7.8, 0, 9.0, 0.58, 14, 0.74],
      },
    },
    oceanBeforeId,
  );

  // 5. 近岸青碧浅滩带
  map.addLayer(
    {
      id: 'ancient-ocean-shore-near',
      type: 'line',
      source: CLEAN_COAST_SOURCE_ID,
      minzoom: 7.8,
      layout: { visibility: oceanVis, 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': waterCoast,
        'line-offset': [
          'interpolate',
          ['linear'],
          ['zoom'],
          8,
          ['*', ['get', 'shelfMul'], 1.8 * SEAWARD],
          10,
          ['*', ['get', 'shelfMul'], 4.0 * SEAWARD],
          14,
          ['*', ['get', 'shelfMul'], 8.5 * SEAWARD],
        ],
        'line-width': [
          'interpolate',
          ['linear'],
          ['zoom'],
          8,
          ['*', ['get', 'shelfMul'], 4.2],
          10,
          ['*', ['get', 'shelfMul'], 9.5],
          14,
          ['*', ['get', 'shelfMul'], 20],
        ],
        'line-blur': ['interpolate', ['linear'], ['zoom'], 8, 3, 10, 6.5, 14, 13],
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 7.8, 0, 9.0, 0.62, 14, 0.78],
      },
    },
    oceanBeforeId,
  );

  // 6. 水岸湿沙柔边过渡带
  map.addLayer(
    {
      id: 'ancient-ocean-sand-blend',
      type: 'line',
      source: CLEAN_COAST_SOURCE_ID,
      minzoom: 7.8,
      layout: { visibility: oceanVis, 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': shoreSand,
        'line-offset': ['interpolate', ['linear'], ['zoom'], 8, -0.8 * SEAWARD, 12, -2.4 * SEAWARD, 15, -4.2 * SEAWARD],
        'line-width': ['interpolate', ['linear'], ['zoom'], 8, 2.4, 12, 7.2, 15, 11.5],
        'line-blur': ['interpolate', ['linear'], ['zoom'], 8, 2.0, 12, 4.8, 15, 7.6],
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 8.2, 0, 10.5, 0.48, 14.5, 0.68],
      },
    },
    oceanBeforeId,
  );

  // 7 & 8. 不规则质数比破碎白浪虚线（迎风强、背风弱，3 组错峰异步推进）
  map.addLayer(
    {
      id: 'ancient-ocean-foam',
      type: 'line',
      source: CLEAN_COAST_SOURCE_ID,
      minzoom: 7.8,
      layout: { visibility: oceanVis, 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': waterFoam,
        'line-dasharray': [2.2, 2.9, 0.9, 2.3, 3.4, 3.1],
        'line-offset': ['*', ['get', 'offMul'], 4.5 * SEAWARD],
        'line-width': ['interpolate', ['linear'], ['zoom'], 8.5, 0.9, 11.5, 1.5, 14.5, 2.2],
        'line-blur': ['interpolate', ['linear'], ['zoom'], 8.5, 0.8, 11.5, 1.2, 14.5, 1.6],
        'line-opacity': ['*', ['get', 'str'], 0.44],
      },
    },
    oceanBeforeId,
  );

  map.addLayer(
    {
      id: 'ancient-ocean-surf-outer',
      type: 'line',
      source: CLEAN_COAST_SOURCE_ID,
      minzoom: 8.5,
      layout: { visibility: oceanVis, 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': waterFoam,
        'line-dasharray': [1.3, 4.2, 2.4, 3.7, 0.8, 3.3],
        'line-offset': ['*', ['get', 'offMul'], 8.5 * SEAWARD],
        'line-width': ['interpolate', ['linear'], ['zoom'], 9.2, 0.8, 12, 1.3, 14.8, 1.9],
        'line-blur': ['interpolate', ['linear'], ['zoom'], 9.2, 0.8, 12, 1.2, 14.8, 1.6],
        'line-opacity': ['*', ['get', 'str'], 0.3],
      },
    },
    oceanBeforeId,
  );

  let timer: number | null = null;
  let pendingForce = false;
  const schedule = (delayMs: number, force = false) => {
    if (force) pendingForce = true;
    if (timer !== null) return;
    timer = window.setTimeout(() => {
      const f = pendingForce;
      pendingForce = false;
      timer = null;
      refreshCleanCoastline(map, sourceId, f);
    }, delayMs);
  };
  map.on('moveend', () => schedule(180, false));
  map.on('sourcedata', (e) => {
    if (e.sourceId === sourceId && e.isSourceLoaded) schedule(260, true);
  });
  schedule(120, true);
}

/** 非整倍周期 3 组错峰异步破碎拍岸浪（相邻海湾不再同步齐步走） */
export function animateOceanSurfWaves(
  map: maplibregl.Map,
  elapsedSec: number,
  zoom: number,
  basemapStyle: SeamlessBasemapStyle = 'parchment',
): void {
  if (basemapStyle !== 'parchment' || zoom < 9.0 || activeCoastCount === 0) return;
  if (!wavePatternGenerated) ensureOceanWavePattern(map);
  if (!map.getLayer('ancient-ocean-foam')) return;

  const zoomScale = Math.min(1.6, Math.max(0.5, (zoom - 8.5) * 0.32));
  const phase = (period: number, groupIdx: number) => ((elapsedSec / period) + groupIdx / 3) % 1;
  const off = (p: number, span: number) => SEAWARD * (1 - p) * span * zoomScale;
  const amp = (p: number, peak: number) => Math.pow(Math.sin(p * Math.PI), 1.25) * peak;

  const p0 = phase(6.4, 0);
  const p1 = phase(6.4, 1);
  const p2 = phase(6.4, 2);
  map.setPaintProperty('ancient-ocean-foam', 'line-offset', [
    '*',
    ['get', 'offMul'],
    ['match', ['get', 'grp'], 0, off(p0, 9.8), 1, off(p1, 9.8), off(p2, 9.8)],
  ]);
  map.setPaintProperty('ancient-ocean-foam', 'line-opacity', [
    '*',
    ['get', 'str'],
    ['match', ['get', 'grp'], 0, amp(p0, 0.56), 1, amp(p1, 0.56), amp(p2, 0.56)],
  ]);

  if (map.getLayer('ancient-ocean-surf-outer')) {
    const q0 = phase(7.9, 1);
    const q1 = phase(7.9, 2);
    const q2 = phase(7.9, 0);
    map.setPaintProperty('ancient-ocean-surf-outer', 'line-offset', [
      '*',
      ['get', 'offMul'],
      ['match', ['get', 'grp'], 0, off(q0, 12.2), 1, off(q1, 12.2), off(q2, 12.2)],
    ]);
    map.setPaintProperty('ancient-ocean-surf-outer', 'line-opacity', [
      '*',
      ['get', 'str'],
      ['match', ['get', 'grp'], 0, amp(q0, 0.38), 1, amp(q1, 0.38), amp(q2, 0.38)],
    ]);
  }
}
