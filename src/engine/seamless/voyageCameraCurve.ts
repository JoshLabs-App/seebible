/**
 * 圣经航路/古道等弧长样条与距离自适应抛物线变焦曲线（纯数学模块）
 *
 * 1. 先将考据航点加密为光滑样条并按真实 Haversine 弧长重参数化；
 * 2. 按总路程 distKm 自适应三档抛物线拉高变焦：
 *    - 短距 (< 30 km)：低空平跟；
 *    - 中距 (30-250 km)：地区走廊高空俯瞰；
 *    - 长距/跨海 (> 250 km，如徒 27)：近景起航 -> 高空纵览全航路 -> 近景靠岸。
 */

export interface ArcSample {
  lon: number;
  lat: number;
  headingDeg: number;
  segmentIndex: number;
}

export interface ArcLengthRoute {
  points: [number, number][];
  cumKm: number[];
  totalKm: number;
  sampleAt: (s: number) => ArcSample;
  sliceUpTo: (s: number) => [number, number][];
}

export interface VoyageCameraEval {
  centerLon: number;
  centerLat: number;
  vehicleLon: number;
  vehicleLat: number;
  headingDeg: number;
  zoom: number;
  pitch: number;
  bearing: number;
  progress: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / Math.max(1e-6, e1 - e0));
  return t * t * (3 - 2 * t);
}

export function haversineKm(a: readonly [number, number], b: readonly [number, number]): number {
  const r = Math.PI / 180;
  const lat1 = a[1] * r;
  const lat2 = b[1] * r;
  const dLat = (b[1] - a[1]) * r;
  const dLon = (b[0] - a[0]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(clamp01(h)));
}

/** 计算从 p1 指向 p2 的地理方位角（0=正北, 90=正东, 180=正南, 270=正西） */
export function bearingDegBetween(
  p1: readonly [number, number],
  p2: readonly [number, number],
): number {
  const cosLat = Math.max(0.2, Math.cos(((p1[1] + p2[1]) * 0.5 * Math.PI) / 180));
  const dx = (p2[0] - p1[0]) * cosLat;
  const dy = p2[1] - p1[1];
  if (Math.abs(dx) < 1e-8 && Math.abs(dy) < 1e-8) return 0;
  const deg = (Math.atan2(dx, dy) * 180) / Math.PI;
  return (deg + 360) % 360;
}

function densifyCentripetal(waypoints: readonly [number, number][], stepsPerSeg = 12): [number, number][] {
  if (waypoints.length <= 1) return waypoints.map((p) => [p[0], p[1]]);
  if (waypoints.length === 2) {
    const out: [number, number][] = [];
    const [a, b] = waypoints;
    for (let i = 0; i <= stepsPerSeg; i++) {
      const t = i / stepsPerSeg;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    return out;
  }

  const out: [number, number][] = [];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const p0 = waypoints[Math.max(0, i - 1)];
    const p1 = waypoints[i];
    const p2 = waypoints[i + 1];
    const p3 = waypoints[Math.min(waypoints.length - 1, i + 2)];
    for (let s = 0; s < stepsPerSeg; s++) {
      const t = s / stepsPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const lon =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const lat =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      // 防止紧贴海岸拐弯过冲触陆：钳制在局部邻接点包络外扩 8% 内
      const minLon = Math.min(p1[0], p2[0]);
      const maxLon = Math.max(p1[0], p2[0]);
      const minLat = Math.min(p1[1], p2[1]);
      const maxLat = Math.max(p1[1], p2[1]);
      const padLon = Math.max(0.008, (maxLon - minLon) * 0.08);
      const padLat = Math.max(0.008, (maxLat - minLat) * 0.08);
      out.push([
        clamp(lon, minLon - padLon, maxLon + padLon),
        clamp(lat, minLat - padLat, maxLat + padLat),
      ]);
    }
  }
  const last = waypoints[waypoints.length - 1];
  out.push([last[0], last[1]]);
  return out;
}

export function buildArcLengthRoute(waypoints: readonly [number, number][]): ArcLengthRoute {
  const points = densifyCentripetal(waypoints, 12);
  const cumKm: number[] = [0];
  for (let i = 1; i < points.length; i++) {
    cumKm.push(cumKm[i - 1] + haversineKm(points[i - 1], points[i]));
  }
  const totalKm = Math.max(0.05, cumKm[cumKm.length - 1] ?? 0.05);

  const findAt = (s: number): ArcSample => {
    const clamped = clamp01(s);
    if (points.length === 0) return { lon: 35.23, lat: 31.78, headingDeg: 0, segmentIndex: 0 };
    if (points.length === 1) return { lon: points[0][0], lat: points[0][1], headingDeg: 0, segmentIndex: 0 };

    const targetKm = clamped * totalKm;
    let lo = 0;
    let hi = cumKm.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cumKm[mid] <= targetKm) lo = mid;
      else hi = mid;
    }
    const segLen = Math.max(1e-6, cumKm[hi] - cumKm[lo]);
    const localT = clamp01((targetKm - cumKm[lo]) / segLen);
    const a = points[lo];
    const b = points[hi];
    const lon = a[0] + (b[0] - a[0]) * localT;
    const lat = a[1] + (b[1] - a[1]) * localT;

    // 采样前瞻切线计算稳定航向，避免端点抖动
    const lookPrev = points[Math.max(0, lo - 1)];
    const lookNext = points[Math.min(points.length - 1, hi + 1)];
    const headingDeg = bearingDegBetween(lookPrev, lookNext);
    return { lon, lat, headingDeg, segmentIndex: lo };
  };

  const sliceUpTo = (s: number): [number, number][] => {
    const clamped = clamp01(s);
    if (points.length <= 1) return points.map((p) => [p[0], p[1]]);
    if (clamped <= 0) return [points[0], points[0]];
    if (clamped >= 1) return points.map((p) => [p[0], p[1]]);
    const sample = findAt(clamped);
    const out = points.slice(0, sample.segmentIndex + 1).map((p): [number, number] => [p[0], p[1]]);
    out.push([sample.lon, sample.lat]);
    return out;
  };

  return { points, cumKm, totalKm, sampleAt: findAt, sliceUpTo };
}

export function evaluateVoyageCamera(
  route: ArcLengthRoute,
  rawT: number,
  opts?: {
    baseZoom?: number;
    startsAtSea?: boolean;
    endsAtSea?: boolean;
  },
): VoyageCameraEval {
  const t = clamp01(rawT);
  const baseZoom = opts?.baseZoom ?? 12.1;
  const startsAtSea = Boolean(opts?.startsAtSea);
  const endsAtSea = Boolean(opts?.endsAtSea);
  const km = route.totalKm;

  let peakZoom: number;
  let peakPitch: number;
  if (km < 30) {
    peakZoom = Math.max(10.6, baseZoom - 0.8);
    peakPitch = 48;
  } else if (km <= 250) {
    peakZoom = clamp(11.6 - 1.5 * Math.log2(km / 30), 7.8, 11.2);
    peakPitch = 36;
  } else {
    peakZoom = clamp(7.8 - 1.15 * Math.log2(km / 250), 5.2, 7.6);
    peakPitch = 26;
  }

  const startZoom = startsAtSea ? Math.min(8.5, peakZoom + 1.3) : baseZoom;
  const endZoom = endsAtSea ? Math.min(8.4, peakZoom + 1.2) : baseZoom;
  const coastPitch = baseZoom <= 10.8 ? 44 : 54;
  const startPitch = startsAtSea ? 32 : coastPitch;
  const endPitch = endsAtSea ? 32 : coastPitch;

  // 平滑拱形变焦包络：起航近景 -> 中段高空全景 -> 抵港近景
  const rise = smoothstep(0, 0.24, t);
  const fall = 1 - smoothstep(0.76, 1, t);
  const wHat = clamp01(rise * fall);

  const baselineZoom = startZoom + (endZoom - startZoom) * smoothstep(0, 1, t);
  const baselinePitch = startPitch + (endPitch - startPitch) * smoothstep(0, 1, t);

  const zoom = baselineZoom + (peakZoom - baselineZoom) * wHat;
  const pitch = baselinePitch + (peakPitch - baselinePitch) * wHat;

  const vehicle = route.sampleAt(t);
  const leadS = clamp01(t + 0.03 * wHat);
  const camTarget = route.sampleAt(leadS);

  // 轻柔随航向偏转，起终点归零保持正北参考
  const signedTurn = ((vehicle.headingDeg + 180) % 360) - 180;
  const bearing = clamp(signedTurn * 0.22, -26, 26) * wHat;

  return {
    centerLon: camTarget.lon,
    centerLat: camTarget.lat,
    vehicleLon: vehicle.lon,
    vehicleLat: vehicle.lat,
    headingDeg: vehicle.headingDeg,
    zoom,
    pitch,
    bearing,
    progress: t,
  };
}
