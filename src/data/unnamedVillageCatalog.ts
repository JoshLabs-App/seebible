/**
 * Step 2 沿途无名 3D 古村落生成器（纯数据模块，严禁依赖 src/engine/）
 *
 * 规则：
 * 1. 只在同一地理大陆块内部邻近地标走廊（14–68km）插值生成，杜绝跨地中海/爱琴海/红海连线落海；
 * 2. 避开耶路撒冷 11.8km 精装双环圈与全部有名城邑 4.6km 核心圈；
 * 3. 精确排除加利利海、死海、红海两湾与地中海黎凡特海岸线以西水域；
 * 4. 严格按地域分配生态风貌带（judean_highland / greco_roman 严禁出现热带绿洲类），供运行时 DEM 陡崖熔断最终把关。
 */

import type { IsraelBiomeId, IsraelSettlementKind, IsraelSettlementSpec } from './israelSettlementCatalog';

const KM_PER_DEG = 111.32;
const JERUSALEM_CENTER: readonly [number, number] = [31.778, 35.2354];

type GeoCorridor = 'levant' | 'egypt' | 'mesopotamia' | 'anatolia' | 'greece' | 'italy' | 'other';

function hash01(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 1000003;
}

function haversineKm(latA: number, lonA: number, latB: number, lonB: number): number {
  const dLat = (latB - latA) * KM_PER_DEG;
  const dLon = (lonB - lonA) * KM_PER_DEG * Math.cos((((latA + latB) * 0.5) * Math.PI) / 180);
  return Math.hypot(dLat, dLon);
}

function classifyCorridor(sp: IsraelSettlementSpec): GeoCorridor {
  if (sp.ringOnly) return 'other';
  if (sp.lat >= 29.3 && sp.lat <= 31.4 && sp.lon >= 30.0 && sp.lon <= 32.7) return 'egypt';
  if (sp.lat >= 29.7 && sp.lat <= 35.2 && sp.lon >= 34.1 && sp.lon <= 36.85) return 'levant';
  if (sp.lon >= 36.85) return 'mesopotamia';
  if (sp.lat >= 36.3 && sp.lat <= 40.6 && sp.lon >= 26.8 && sp.lon <= 36.5) return 'anatolia';
  if (sp.lat >= 37.6 && sp.lat <= 41.5 && sp.lon >= 21.5 && sp.lon <= 25.5) return 'greece';
  if (sp.lat >= 38.0 && sp.lat <= 42.4 && sp.lon >= 12.0 && sp.lon <= 16.5) return 'italy';
  return 'other';
}

/** 黎凡特地中海东岸近似海岸线经度（该经度以西为地中海公海） */
function levantCoastLon(lat: number): number {
  const pts: ReadonlyArray<readonly [number, number]> = [
    [31.10, 34.22],
    [31.55, 34.48],
    [32.08, 34.76],
    [32.50, 34.89],
    [32.83, 34.99],
    [33.27, 35.20],
    [33.89, 35.48],
    [34.45, 35.82],
    [35.80, 35.98],
  ];
  if (lat <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (lat <= pts[i][0]) {
      const [aLat, aLon] = pts[i - 1];
      const [bLat, bLon] = pts[i];
      const t = (lat - aLat) / (bLat - aLat);
      return aLon + (bLon - aLon) * t;
    }
  }
  return pts[pts.length - 1][1];
}

function isExcludedWater(lat: number, lon: number, corridor: GeoCorridor): boolean {
  // 1. 加利利海（含 2.5km 环湖安全缓冲，岸边留给既有带 landAngleRange 的有名渔村）
  if (lat >= 32.67 && lat <= 32.94 && lon >= 35.485 && lon <= 35.68) return true;
  // 2. 死海（含 2km 环湖安全缓冲）
  if (lat >= 31.0 && lat <= 31.8 && lon >= 35.32 && lon <= 35.61) return true;
  // 3. 红海 / 苏伊士湾 / 亚喀巴湾
  if (lat <= 29.95 && lon >= 32.45 && lon <= 35.25) return true;
  // 4. 黎凡特地中海海岸以西
  if (corridor === 'levant' && lat >= 31.1 && lat <= 35.8 && lon < levantCoastLon(lat) + 0.028) {
    return true;
  }
  // 5. 埃及三角洲北海岸以北
  if (corridor === 'egypt' && lat > 31.28) return true;
  // 6. 安纳托利亚西/南海岸外边缘
  if (corridor === 'anatolia' && (lon < 27.35 || lat < 36.65)) return true;
  // 7. 希腊近海湾
  if (corridor === 'greece' && lat < 38.05 && lon > 23.2) return true;
  return false;
}

function resolveUnnamedBiomeAndKind(
  lat: number,
  lon: number,
  corridor: GeoCorridor,
  a: IsraelSettlementSpec,
  b: IsraelSettlementSpec,
  randVal: number,
): { biome: IsraelBiomeId; kind: IsraelSettlementKind } {
  if (corridor === 'egypt') {
    return { biome: 'egypt_nile', kind: 'egyptian_city' };
  }
  if (corridor === 'mesopotamia') {
    return { biome: 'mesopotamia_mudbrick', kind: 'mesopotamian_city' };
  }
  if (corridor === 'anatolia' || corridor === 'greece' || corridor === 'italy') {
    return { biome: 'greco_roman', kind: 'greco_roman_city' };
  }
  // 黎凡特细分区：约旦河谷绿洲 / 加利利玄武岩 / 南地沿海 / 犹大与撒玛利亚山地
  if (lon >= 35.36 && lat >= 31.1 && lat <= 32.68) {
    return {
      biome: 'jordan_oasis',
      kind: randVal < 0.4 ? 'nomad_camp' : 'oasis_town',
    };
  }
  if (lat >= 32.55 && lon >= 35.15 && lon <= 35.85) {
    const nearLake = Math.hypot(lat - 32.81, lon - 35.58) < 0.14;
    return {
      biome: 'galilee_basalt',
      kind: nearLake ? 'lakeside_village' : 'hill_village',
    };
  }
  if (lat < 31.42 || lon < levantCoastLon(lat) + 0.22) {
    return {
      biome: 'coastal_negev',
      kind: lat < 31.42 && randVal < 0.45 ? 'nomad_camp' : 'hill_village',
    };
  }
  const preferHighland = a.biome === 'judean_highland' || b.biome === 'judean_highland';
  return {
    biome: preferHighland ? 'judean_highland' : 'judean_highland',
    kind: 'hill_village',
  };
}

export function buildUnnamedVillages(named: ReadonlyArray<IsraelSettlementSpec>): IsraelSettlementSpec[] {
  const result: IsraelSettlementSpec[] = [];
  const takenCells = new Set<string>();
  const cellKey = (lat: number, lon: number) => `${Math.round(lat / 0.068)},${Math.round(lon / 0.074)}`;

  for (const s of named) {
    takenCells.add(cellKey(s.lat, s.lon));
  }

  // 按稳定顺序遍历同走廊内 14..68km 地标对，生成沿途无名古村落
  for (let i = 0; i < named.length; i++) {
    const a = named[i];
    const corA = classifyCorridor(a);
    if (corA === 'other') continue;

    for (let j = i + 1; j < named.length; j++) {
      const b = named[j];
      const corB = classifyCorridor(b);
      if (corA !== corB) continue;

      const km = haversineKm(a.lat, a.lon, b.lat, b.lon);
      const maxKm = corA === 'levant' ? 68 : 150;
      if (km < 14 || km > maxKm) continue;

      const count = km > 90 ? 3 : km > 42 ? 2 : 1;
      for (let k = 1; k <= count; k++) {
        const f = k / (count + 1) + (hash01(i + k, j) - 0.5) * 0.12;
        const side = (hash01(j, i + k) - 0.5) * 0.055;
        const lat = a.lat + (b.lat - a.lat) * f + side * (b.lon - a.lon);
        const lon = a.lon + (b.lon - a.lon) * f - side * (b.lat - a.lat);

        if (isExcludedWater(lat, lon, corA)) continue;
        if (haversineKm(lat, lon, JERUSALEM_CENTER[0], JERUSALEM_CENTER[1]) < 11.8) continue;

        const ck = cellKey(lat, lon);
        if (takenCells.has(ck)) continue;

        // 避让全部有名城邑 4.6km 内核圈
        let tooCloseNamed = false;
        for (const n of named) {
          if (Math.abs(n.lat - lat) > 0.06 || Math.abs(n.lon - lon) > 0.07) continue;
          if (haversineKm(lat, lon, n.lat, n.lon) < 4.6) {
            tooCloseNamed = true;
            break;
          }
        }
        if (tooCloseNamed) continue;

        takenCells.add(ck);
        const rStyle = hash01(i * 17 + k, j * 31);
        const { biome, kind } = resolveUnnamedBiomeAndKind(lat, lon, corA, a, b, rStyle);
        const id = `uv_${corA}_${i}_${j}_${k}`;
        result.push({
          id,
          landmarkIds: [],
          name: '古道村落',
          lat: Number(lat.toFixed(5)),
          lon: Number(lon.toFixed(5)),
          biome,
          kind,
          tier: 3,
          radiusUnits: kind === 'nomad_camp' ? 30 : 32,
          seed: hashStr(id),
          ringOnly: false,
          isUnnamed: true,
          sourceRef: '圣地古道沿途考古聚落示意',
          certainty: 'mainstream',
        });
      }
    }
  }

  return result;
}
