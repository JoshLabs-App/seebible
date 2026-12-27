/**
 * 航线曲线平滑、球面插值与 GeoJSON 几何构造纯函数
 */

import { LANDMARK_PICTURES } from '../../data/landmarkPictures';
import { FLAT_LANDMARK_PICTURES } from '../../data/landmarkPads';
import { landmarkLabelText, landmarkPrimaryName } from './labelScale';
import {
  ALL_BIBLE_LANDMARKS,
  ALL_BIBLE_ROUTES,
  type BibleEraId,
} from '../../data/bibleAllRoutes';
import { ANCHOR_LANDMARK_IDS } from './typesAndTargets';
import { routeStartProps } from './cityNearLabels';
import { getReadingChapter } from './readingChapter';
import { routeCoversChapter } from '../../data/routeChapterCoverage';
import { allRoutesVivid } from '../../state/routeEmphasis';
import {
  buildJordanRiftLandGeoJson,
  buildQuadraticArc,
  buildSmoothedLakesGeoJson,
  buildSmoothedRiversGeoJson,
  computeLonLatBounds,
  smoothCatmullRom,
  smoothClosedRing,
  smoothRouteWayPoints,
} from './waterwaysGeoJson';

export {
  buildJordanRiftLandGeoJson,
  buildQuadraticArc,
  buildSmoothedLakesGeoJson,
  buildSmoothedRiversGeoJson,
  computeLonLatBounds,
  smoothCatmullRom,
  smoothClosedRing,
  smoothRouteWayPoints,
};

/**
 * 为全卷章节节点序列生成 C1 连续的平滑曲线分段（按 isApprox 切分实线与虚线，
 * 保证虚实交界处切线连续，且两点或共线段也自动弯曲，绝不出现生硬直线）
 */
export function buildCurvedBookRouteSegments(
  nodes: ReadonlyArray<{ lon: number; lat: number; isApprox: boolean }>,
  stepsPerSeg = 12,
): Array<{ dashed: boolean; coords: Array<[number, number]> }> {
  const n = nodes.length;
  if (n < 2) return [];
  const pts: Array<[number, number]> = nodes.map((node) => [node.lon, node.lat]);
  const segments: Array<{ dashed: boolean; coords: Array<[number, number]> }> = [];

  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];
    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;

    const cross0 = Math.abs((p1[0] - p0[0]) * dy - (p1[1] - p0[1]) * dx) / len;
    const cross3 = Math.abs((p3[0] - p2[0]) * dy - (p3[1] - p2[1]) * dx) / len;
    const isNearColinear = n === 2 || (cross0 < len * 0.06 && cross3 < len * 0.06);

    let segCoords: Array<[number, number]>;
    if (isNearColinear) {
      segCoords = buildQuadraticArc(p1, p2, stepsPerSeg, i % 2 === 0 ? 1 : -1);
    } else {
      segCoords = [];
      for (let s = 0; s <= stepsPerSeg; s++) {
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
        segCoords.push([x, y]);
      }
    }

    const dashed = nodes[i].isApprox || nodes[i + 1].isApprox;
    const last = segments[segments.length - 1];
    if (last && last.dashed === dashed) {
      for (let k = 1; k < segCoords.length; k++) {
        last.coords.push(segCoords[k]);
      }
    } else {
      segments.push({ dashed, coords: segCoords });
    }
  }

  return segments;
}

/**
 * Catmull-Rom 样条平滑插值：彻底消除生硬的折线尖角，让历史迁徙路线如丝带般自然流淌
 */
// 仅保留雅各/以扫与古水系复用；smoothRouteWayPoints 来自 ./waterwaysGeoJson

/**
 * 创世记 28–35 章雅各与以扫当年精确双线历史路径（精确交汇于约旦河东大平原相遇点 32.148N, 35.608E）
 */
export function buildJacobEsauFocusGeoJson(): GeoJSON.FeatureCollection {
  const jacobPoints: Array<[number, number]> = [
    [31.24, 34.84],
    [31.54, 35.08],
    [31.93, 35.22],
    [32.34, 35.32],
    [32.78, 35.54],
    [33.16, 35.88],
    [33.51, 36.29],
    [34.12, 36.58],
    [34.84, 36.78],
    [35.56, 36.88],
    [36.22, 37.38],
    [36.68, 38.18],
    [36.86, 39.03],
    [36.26, 38.88],
    [35.54, 38.48],
    [34.78, 37.88],
    [34.04, 37.14],
    [33.32, 36.52],
    [32.76, 36.06],
    [32.36, 35.78],
    [32.192, 35.635],
    [32.164, 35.6],
    [32.148, 35.608],
    [32.155, 35.56],
    [32.08, 35.42],
    [32.21, 35.28],
    [31.93, 35.22],
    [31.72, 35.19],
    [31.53, 35.1],
  ];

  const esauPoints: Array<[number, number]> = [
    [30.35, 35.45],
    [30.82, 35.66],
    [31.34, 35.74],
    [31.82, 35.74],
    [32.02, 35.68],
    [32.125, 35.632],
    [32.148, 35.608],
  ];

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { role: 'jacob', label: '雅各当年路线（哈兰归迦南 · 渡雅博）' },
        geometry: {
          type: 'LineString',
          coordinates: smoothRouteWayPoints(jacobPoints, 8),
        },
      },
      {
        type: 'Feature',
        properties: { role: 'esau', label: '以扫当年路线（西珥山率 400 人北上）' },
        geometry: {
          type: 'LineString',
          coordinates: smoothRouteWayPoints(esauPoints, 8),
        },
      },
    ],
  };
}

export function buildRoutesGeoJson(
  era: BibleEraId | 'all',
  selectedRouteIds: readonly string[],
  hoveredRouteId: string | null,
  chapterFocusIds?: ReadonlySet<string> | null,
): GeoJSON.FeatureCollection {
  const selectedSlotMap = new Map<string, number>();
  selectedRouteIds.forEach((id) => {
    if (!selectedSlotMap.has(id) && selectedSlotMap.size < 4) selectedSlotMap.set(id, selectedSlotMap.size);
  });
  const selectedCount = selectedSlotMap.size;
  const PARALLEL_OFFSETS: Record<number, readonly number[]> = {
    2: [-4, 4],
    3: [-6, 0, 6],
    4: [-9, -3, 3, 9],
  };
  const offsets = PARALLEL_OFFSETS[selectedCount];
  const reading = getReadingChapter();
  const vivid = allRoutesVivid.value;
  const isChapterRoute = (r: (typeof ALL_BIBLE_ROUTES)[number]) =>
    Boolean(reading && routeCoversChapter(r.bookTag, reading.bookId, reading.chapter));
  // 方案 A：全圣经主要路线平时作细暗纹底图 + 当前时代支线 + 已选对比路线（跨时代也能同屏对比）
  const routes = ALL_BIBLE_ROUTES.filter(
    (r) => r.isPrimaryTrunk || selectedSlotMap.has(r.id) || (era !== 'all' && r.eraId === era) || isChapterRoute(r),
  );
  const hasFocus = Boolean(chapterFocusIds && chapterFocusIds.size > 0);
  // rel=1：本章路线（经文标签含正在读的这一章），画醒目；其余全书路线 rel=0，退成细淡底纹不挡地名地形（D-399）。
  // 本章没有路线时全部细淡；设置开「全部路线同样醒目」时全部 rel=1；没有读经章节时按当前时代。
  const isRel = (r: (typeof ALL_BIBLE_ROUTES)[number]) =>
    vivid || (reading ? isChapterRoute(r) : era === 'all' || r.eraId === era);
  return {
    type: 'FeatureCollection',
    features: routes.map((r) => {
      const slot = selectedSlotMap.get(r.id) ?? -1;
      const parallelOffset = slot >= 0 && offsets ? (offsets[slot] ?? 0) : 0;
      return {
        type: 'Feature',
        properties: {
          rel: isRel(r) ? 1 : 0,
          // chap=1：经过本章地点；城市近景再按起始书卷章号筛（D-386）
          chap: hasFocus && r.spotIds.some((id) => chapterFocusIds!.has(id)) ? 1 : 0,
          ...routeStartProps(r),
          labelText: landmarkLabelText(r.shortLabel),
          id: r.id,
          eraId: r.eraId,
          label: r.shortLabel,
          labelIcon: `rt-${r.id}`,
          isPrimary: r.isPrimaryTrunk ? 1 : 0,
          isMaritime: r.isMaritime ? 1 : 0,
          selectedSlot: slot,
          isSelected: slot >= 0 ? 1 : 0,
          hasSelection: selectedCount > 0 ? 1 : 0,
          parallelOffset,
          isHovered: hoveredRouteId === r.id ? 1 : 0,
        },
        geometry: {
          type: 'LineString',
          coordinates: smoothRouteWayPoints(r.wayPoints, 8),
        },
      };
    }),
  };
}

/**
 * 仅为当前选中的 1–4 条对比路线生成起终点标注点（起点空心环 / 终点或闭环实心点）
 */
export function buildRouteEndpointsGeoJson(
  selectedRouteIds: readonly string[],
): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature<GeoJSON.Point>[] = [];
  const seen = new Set<string>();
  let slot = 0;
  for (const id of selectedRouteIds) {
    if (seen.has(id) || slot >= 4) continue;
    seen.add(id);
    const route = ALL_BIBLE_ROUTES.find((r) => r.id === id);
    if (!route || route.wayPoints.length < 2) {
      slot++;
      continue;
    }
    const first = route.wayPoints[0];
    const last = route.wayPoints[route.wayPoints.length - 1];
    const isLoop = Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.05;
    if (isLoop) {
      features.push({
        type: 'Feature',
        properties: { routeId: id, selectedSlot: slot, kind: 'loop' },
        geometry: { type: 'Point', coordinates: [first[1], first[0]] },
      });
    } else {
      features.push(
        {
          type: 'Feature',
          properties: { routeId: id, selectedSlot: slot, kind: 'start' },
          geometry: { type: 'Point', coordinates: [first[1], first[0]] },
        },
        {
          type: 'Feature',
          properties: { routeId: id, selectedSlot: slot, kind: 'end' },
          geometry: { type: 'Point', coordinates: [last[1], last[0]] },
        },
      );
    }
    slot++;
  }
  return { type: 'FeatureCollection', features };
}

/**
 * 地名三级主次（全部展示，Apple Maps 式碰撞排序 + 同名近距去重）：
 * labelTier 1 = 本章焦点 / 当前时代聚焦地；
 * labelTier 2 = 3D 古迹锚点或一级圣经重镇；
 * labelTier 3 = 其余全部城镇地标。
 */
export function buildLandmarksGeoJson(
  era: BibleEraId | 'all',
  chapterFocusIds?: ReadonlySet<string> | null,
): GeoJSON.FeatureCollection {
  const hasChapterFocus = Boolean(chapterFocusIds && chapterFocusIds.size > 0);
  const isPrimary = (sp: (typeof ALL_BIBLE_LANDMARKS)[number]) =>
    hasChapterFocus
      ? chapterFocusIds!.has(sp.id)
      : era === 'all' || sp.eraIds.includes(era);

  const candidates = ALL_BIBLE_LANDMARKS.map((sp) => {
    const isAnchor = ANCHOR_LANDMARK_IDS.has(sp.id);
    const focus = isPrimary(sp) ? 1 : 0;
    const otherEra = era !== 'all' && sp.eraIds.length > 0 && !sp.eraIds.includes(era);
    const labelText = landmarkPrimaryName(sp.name);
    const labelTier = focus ? 1 : isAnchor || sp.tier === 1 ? 2 : 3;
    const sortKey =
      labelTier === 1 ? (isAnchor ? 10 : 12) : labelTier === 2 ? (isAnchor ? 20 : 22) : 30;
    const rankScore =
      (focus ? 1000 : 0) +
      (!otherEra ? 100 : 0) +
      (isAnchor ? 20 : 0) +
      (sp.tier === 1 ? 10 : 0);
    return { sp, isAnchor, focus, otherEra, labelText, labelTier, sortKey, rankScore };
  });

  // 优先级从高到低排，同城（同主名近距 < 0.25° 或同址重合 < 0.013°）只留唯一主名
  candidates.sort((a, b) => b.rankScore - a.rankScore);
  const kept: typeof candidates = [];
  for (const item of candidates) {
    if (!item.labelText) continue;
    const dup = kept.some((k) => {
      const dist = Math.hypot(k.sp.lon - item.sp.lon, k.sp.lat - item.sp.lat);
      return dist < 0.013 || (k.labelText === item.labelText && dist < 0.25);
    });
    if (!dup) kept.push(item);
  }

  return {
    type: 'FeatureCollection',
    features: kept.map(({ sp, isAnchor, focus, otherEra, labelText, labelTier, sortKey }) => ({
      type: 'Feature',
      properties: {
        id: sp.id,
        name: sp.name,
        tier: sp.tier,
        bookTag: sp.bookTag,
        has3dAnchor: isAnchor ? 1 : 0,
        labelIcon: `lbl-${sp.id}`,
        focus,
        labelTier,
        labelText,
        otherEra: otherEra ? 1 : 0,
        sortKey,
        ...(LANDMARK_PICTURES[sp.id] ? { pic: LANDMARK_PICTURES[sp.id] } : {}),
        ...(LANDMARK_PICTURES[sp.id] && FLAT_LANDMARK_PICTURES.has(LANDMARK_PICTURES[sp.id]) ? { flat: 1 } : {}),
      },
      geometry: {
        type: 'Point',
        coordinates: [sp.lon, sp.lat],
      },
    })),
  };
}

export function buildCloudsGeoJson(elapsedSec: number): GeoJSON.FeatureCollection {
  const seeds: Array<[number, number, number, number]> = [
    [34.3, 33.4, 1.35, -14],
    [36.2, 32.6, 1.15, 8],
    [35.0, 31.3, 1.45, -6],
    [33.8, 30.2, 1.25, 12],
    [36.6, 30.9, 1.3, -18],
    [34.7, 34.4, 1.2, 5],
    [37.2, 33.8, 1.4, -10],
  ];
  const driftLon = (elapsedSec * 0.008) % 3.2;
  const driftLat = Math.sin(elapsedSec * 0.06) * 0.08;
  return {
    type: 'FeatureCollection',
    features: seeds.map(([lon, lat, scale, rot], idx) => ({
      type: 'Feature',
      properties: { scale, rot },
      geometry: {
        type: 'Point',
        coordinates: [lon + ((driftLon + idx * 0.45) % 3.2) - 1.6, lat + driftLat],
      },
    })),
  };
}
