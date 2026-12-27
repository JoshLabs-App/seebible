/**
 * 古水系、约旦河谷平滑几何与包围盒纯函数（零路线/地标重数据依赖，专供首屏底图样式加载）
 */

import { ANCIENT_LAKES_GEOJSON, ANCIENT_RIVERS_GEOJSON } from '../../data/ancientWaterways';
import { COASTAL_LAGOONS, LOWER_MESOPOTAMIA_LAND, scaleRing } from '../../data/coastalLagoons';

/**
 * 闭合多边形 Catmull-Rom 自然湖岸平滑：彻底消除死海与加利利海的生硬多边形折角
 */
export function smoothClosedRing(
  ring: Array<[number, number]>,
  stepsPerSeg = 6,
): Array<[number, number]> {
  if (ring.length < 4) return ring;
  const pts = ring.slice(0, -1);
  const n = pts.length;
  const out: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < stepsPerSeg; s++) {
      const t = s / stepsPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([x, y]);
    }
  }
  out.push(out[0]);
  return out;
}

export function buildQuadraticArc(
  p1: [number, number],
  p2: [number, number],
  steps = 12,
  bowSign = 1,
): Array<[number, number]> {
  const dx = p2[0] - p1[0];
  const dy = p2[1] - p1[1];
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return [p1, p2];
  const nx = -dy / len;
  const ny = dx / len;
  const offset = len * 0.22 * bowSign;
  const cx = (p1[0] + p2[0]) * 0.5 + nx * offset;
  const cy = (p1[1] + p2[1]) * 0.5 + ny * offset;
  const out: Array<[number, number]> = [];
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const inv = 1 - t;
    out.push([
      inv * inv * p1[0] + 2 * inv * t * cx + t * t * p2[0],
      inv * inv * p1[1] + 2 * inv * t * cy + t * t * p2[1],
    ]);
  }
  return out;
}

export function smoothCatmullRom(
  pts: Array<[number, number]>,
  stepsPerSeg = 10,
): Array<[number, number]> {
  if (pts.length < 2) return pts;
  if (pts.length === 2) return buildQuadraticArc(pts[0], pts[1], stepsPerSeg, 1);
  const out: Array<[number, number]> = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < stepsPerSeg; s++) {
      const t = s / stepsPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([x, y]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/**
 * Catmull-Rom 样条平滑插值：彻底消除生硬的折线尖角，让历史迁徙路线如丝带般自然流淌
 */
export function smoothRouteWayPoints(
  wayPoints: Array<[number, number]>,
  stepsPerSeg = 8,
): Array<[number, number]> {
  return smoothCatmullRom(
    wayPoints.map(([lat, lon]) => [lon, lat] as [number, number]),
    stepsPerSeg,
  );
}

export function buildJordanRiftLandGeoJson(): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { zone: 'jordan_valley' },
        geometry: {
          type: 'Polygon',
          coordinates: [
            smoothClosedRing(
              [
                [35.48, 33.15],
                [35.69, 33.15],
                [35.72, 32.92],
                [35.73, 32.68],
                [35.71, 32.35],
                [35.68, 31.82],
                [35.38, 31.82],
                [35.41, 32.35],
                [35.43, 32.68],
                [35.44, 32.92],
                [35.48, 33.15],
              ],
              3,
            ),
          ],
        },
      },
      {
        type: 'Feature',
        properties: { zone: 'dead_sea_basin' },
        geometry: {
          type: 'Polygon',
          coordinates: [
            smoothClosedRing(
              [
                [35.38, 31.82],
                [35.68, 31.82],
                [35.66, 31.52],
                [35.64, 31.22],
                [35.56, 30.78],
                [35.28, 30.78],
                [35.31, 31.22],
                [35.34, 31.52],
                [35.38, 31.82],
              ],
              3,
            ),
          ],
        },
      },
      // 沿海潟湖周围垫一圈干陆（事项 45）：盖住高程数据里零星的低洼格子，潟湖水面由 buildSmoothedLakesGeoJson 里的平滑轮廓画
      ...COASTAL_LAGOONS.map((l): GeoJSON.Feature => ({
        type: 'Feature',
        properties: { zone: `${l.id}_land` },
        geometry: { type: 'Polygon', coordinates: [smoothClosedRing(scaleRing(l.ring, 1.3), 3)] },
      })),
      {
        type: 'Feature',
        properties: { zone: 'lower_mesopotamia' },
        geometry: { type: 'Polygon', coordinates: [smoothClosedRing(LOWER_MESOPOTAMIA_LAND, 3)] },
      },
      {
        // 尼罗河三角洲内陆（D-548）：高程数据里这片农田有不少格子在海平面上下，被当成海画成一块块蓝色。
        // 只盖潟湖带以南的内陆；沿海的曼扎拉、布鲁卢斯等潟湖是真水面，不盖。
        type: 'Feature',
        properties: { zone: 'nile_delta_inland' },
        geometry: {
          type: 'Polygon',
          coordinates: [
            smoothClosedRing(
              [
                [30.15, 31.05],
                [30.75, 31.28],
                [31.3, 31.32],
                [31.72, 31.18],
                [31.85, 30.95],
                [32.2, 30.85],
                [32.2, 30.5],
                [31.3, 30.0],
                [30.6, 30.4],
                [30.15, 31.05],
              ],
              3,
            ),
          ],
        },
      },
    ],
  };
}

export function buildSmoothedLakesGeoJson(): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: [
      ...ANCIENT_LAKES_GEOJSON.features,
      ...COASTAL_LAGOONS.map((l): GeoJSON.Feature => ({
        type: 'Feature',
        properties: { id: l.id, name: l.name },
        geometry: { type: 'Polygon', coordinates: [l.ring] },
      })),
    ].map((f) => {
      if (f.geometry.type !== 'Polygon') return f;
      return {
        ...f,
        geometry: {
          type: 'Polygon',
          coordinates: f.geometry.coordinates.map((ring) =>
            smoothClosedRing(
              ring as Array<[number, number]>,
              ring.length > 60 ? 2 : 6,
            ),
          ),
        },
      };
    }),
  };
}

export function buildSmoothedRiversGeoJson(): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: ANCIENT_RIVERS_GEOJSON.features.map((f) => {
      if (f.geometry.type !== 'LineString') return f;
      const asLatLon = f.geometry.coordinates.map(([lon, lat]) => [lat, lon] as [number, number]);
      return {
        ...f,
        geometry: {
          type: 'LineString',
          coordinates: smoothRouteWayPoints(asLatLon, 8),
        },
      };
    }),
  };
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
