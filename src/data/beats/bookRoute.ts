/**
 * 全卷章节路线生成器（数据唯一来自经文分幕索引 BookBeats + 地标库 BIBLE_LANDMARK_BY_ID）
 *
 * 将一卷书的第 1..N 章串联成一条完整的地理路线图：
 * - 有确切地标的章节落在该地标坐标；同地多章围绕地标排成一圈，避免重叠；
 * - 经文未记确址的章节（如创 1–7「太初/洪水前」、创 10「列国」）用虚线序幕/过渡桥接，
 *   并在节点上标记 isApprox，守住考古诚实边界。
 */

import { BIBLE_LANDMARK_BY_ID } from '../bibleAllRoutes';
import type { BibleBookSpec } from '../bibleBooks66';
import type { BookBeats } from './types';

export interface BookChapterNode {
  chapter: number;
  title: string;
  placeId: string | null;
  placeLabel: string;
  isApprox: boolean;
  lat: number;
  lon: number;
}

export interface BookChapterRoute {
  bookId: string;
  bookShortName: string;
  bookName: string;
  nodes: BookChapterNode[];
  /** 实线主地理路线（[lon, lat][] 分段） */
  solidSegments: [number, number][][];
  /** 虚线示意路线（未定确址章节的序幕与过渡段，[lon, lat][] 分段） */
  dashedSegments: [number, number][][];
  /** 一组「地点不可考」章节聚在示意处时的小注（如创 1–7） */
  note?: { lat: number; lon: number; text: string };
}

/**
 * 创 1–7 章号聚在一处的位置：创 1–7 展示页舞台锚点（edenChapterSpec.ts，D-339 起不显示底图）正西。
 * 不直接压在舞台坐标上，是因为那一带挤满迦南地的真实地标和章号，混在一起会像是发生在迦南。
 */
const GEN_PROLOGUE_STAGE = { lat: 33.55, lon: 32.7 } as const;

export function buildBookChapterRoute(
  bookId: string,
  bookBeats: BookBeats,
  totalChapters: number,
  bookShortName = '',
  bookName = '',
): BookChapterRoute | null {
  if (!bookBeats || totalChapters <= 0) return null;

  const raw: {
    chapter: number;
    title: string;
    placeId: string | null;
    placeLabel: string;
    baseLat: number | null;
    baseLon: number | null;
  }[] = [];

  for (let c = 1; c <= totalChapters; c++) {
    const beats = bookBeats.chapters[String(c)] ?? [];
    const firstBeat = beats[0];
    const primaryPlaceId = beats.map((b) => b.placeId).find((id): id is string => Boolean(id)) ?? null;
    const lm = primaryPlaceId ? BIBLE_LANDMARK_BY_ID.get(primaryPlaceId) ?? null : null;
    raw.push({
      chapter: c,
      title: firstBeat?.title ?? `第 ${c} 章`,
      placeId: lm ? lm.id : null,
      placeLabel: lm ? lm.name : firstBeat?.placeLabel ?? '未定确址',
      baseLat: lm ? lm.lat : null,
      baseLon: lm ? lm.lon : null,
    });
  }

  // 至少要有一个带真实地标的章节，才画得出地理路线
  const firstAnchoredIdx = raw.findIndex((r) => r.baseLat !== null && r.baseLon !== null);
  if (firstAnchoredIdx < 0) return null;

  // 1. 同地多章围绕地标螺旋/双圈展开（保持章节先后顺序，留出清晰连线空隙）
  const groups = new Map<string, number[]>();
  raw.forEach((r, idx) => {
    if (!r.placeId) return;
    const arr = groups.get(r.placeId) ?? [];
    arr.push(idx);
    groups.set(r.placeId, arr);
  });

  const coords: ({ lat: number; lon: number } | null)[] = raw.map((r) =>
    r.baseLat !== null && r.baseLon !== null ? { lat: r.baseLat, lon: r.baseLon } : null,
  );

  for (const [, indices] of groups) {
    if (indices.length <= 1) continue;
    const base = coords[indices[0]]!;
    const count = indices.length;
    const cosLat = Math.max(0.45, Math.cos((base.lat * Math.PI) / 180));
    const innerCap = 8;
    indices.forEach((idx, k) => {
      const ring = count > innerCap ? Math.floor(k / innerCap) : 0;
      const ringCount = ring === 0 ? Math.min(count, innerCap) : count - innerCap;
      const posInRing = ring === 0 ? k : k - innerCap;
      const radiusDeg =
        (ring === 0 ? 0.24 : 0.56) + Math.min(ringCount, innerCap) * 0.022;
      // 从正上方（-PI/2）顺时针排布，外圈错开半步避免遮挡内圈
      const angleOffset = ring === 0 ? 0 : Math.PI / Math.max(ringCount, 1);
      const angle = -Math.PI / 2 + (posInRing / ringCount) * Math.PI * 2 + angleOffset;
      coords[idx] = {
        lat: base.lat + Math.sin(angle) * radiusDeg * -1,
        lon: base.lon + (Math.cos(angle) * radiusDeg) / cosLat,
      };
    });
  }

  let note: BookChapterRoute['note'];

  // 2. 为未定确址章节（placeId === null）安排虚线序幕弧线或过渡桥接点
  // 2a. 开头连续无坐标章节（如创 1–7）按章数自适应跨度：创 1–7 沿亚美尼亚高原缓弧汇入亚拉腊山，避免甩入里海或黑海
  if (firstAnchoredIdx > 0) {
    const anchor = coords[firstAnchoredIdx]!;
    const n = firstAnchoredIdx;
    const isGenPrologue = bookId === 'gen' && n >= 5;
    if (isGenPrologue) {
      // 创 1–7 地点都不可考（D-309）：不再沿线排成各有落点的样子，
      // 统一围在示意舞台一处排成一圈，并加一条「示意」小注。
      const cosLat = Math.cos((GEN_PROLOGUE_STAGE.lat * Math.PI) / 180);
      const radiusDeg = 0.24 + n * 0.022;
      for (let i = 0; i < n; i++) {
        const angle = -Math.PI / 2 + (i / n) * Math.PI * 2;
        coords[i] = {
          lat: GEN_PROLOGUE_STAGE.lat - Math.sin(angle) * radiusDeg,
          lon: GEN_PROLOGUE_STAGE.lon + (Math.cos(angle) * radiusDeg) / cosLat,
        };
      }
      note = {
        lat: GEN_PROLOGUE_STAGE.lat - radiusDeg - 0.16,
        lon: GEN_PROLOGUE_STAGE.lon,
        text: `创 1–${n} · 地点不可考 · 示意`,
      };
    }
    const dLatMax = isGenPrologue ? 1.68 : Math.min(1.6, 0.36 * n);
    const dLonMax = isGenPrologue ? -2.35 : Math.min(1.9, 0.42 * n);
    for (let i = 0; i < n && !isGenPrologue; i++) {
      const t = (n - i) / n; // i=0 时 t=1（最远），i=n-1 时 t=1/n（最接近）
      const arcBend = Math.sin(t * Math.PI) * (isGenPrologue ? 0.38 : 0.25);
      coords[i] = {
        lat: anchor.lat + t * dLatMax + arcBend * 0.28,
        lon: anchor.lon + t * dLonMax + (isGenPrologue ? arcBend * 0.35 : -arcBend * 0.32),
      };
    }
  }

  // 2b. 中间或末尾无坐标章节（如创 10）做平滑桥接
  for (let i = firstAnchoredIdx + 1; i < raw.length; i++) {
    if (coords[i] !== null) continue;
    let prevIdx = i - 1;
    while (prevIdx >= 0 && coords[prevIdx] === null) prevIdx--;
    let nextIdx = i + 1;
    while (nextIdx < raw.length && coords[nextIdx] === null) nextIdx++;
    const prev = coords[prevIdx]!;
    if (nextIdx < raw.length && coords[nextIdx] !== null) {
      const next = coords[nextIdx]!;
      const span = nextIdx - prevIdx;
      const frac = (i - prevIdx) / span;
      const bow = Math.sin(frac * Math.PI) * 0.45;
      coords[i] = {
        lat: prev.lat + (next.lat - prev.lat) * frac,
        lon: prev.lon + (next.lon - prev.lon) * frac + bow,
      };
    } else {
      coords[i] = {
        lat: prev.lat - 0.35 * (i - prevIdx),
        lon: prev.lon - 0.35 * (i - prevIdx),
      };
    }
  }

  const nodes: BookChapterNode[] = raw.map((r, i) => ({
    chapter: r.chapter,
    title: r.title,
    placeId: r.placeId,
    placeLabel: r.placeLabel,
    isApprox: r.placeId === null,
    lat: coords[i]!.lat,
    lon: coords[i]!.lon,
  }));

  // 3. 切分为实线段与虚线段：凡任一端点为 isApprox 的相邻边归入虚线，其余归入实线
  const solidSegments: [number, number][][] = [];
  const dashedSegments: [number, number][][] = [];

  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    const isDashed = a.isApprox || b.isApprox;
    const target = isDashed ? dashedSegments : solidSegments;
    const ptA: [number, number] = [a.lon, a.lat];
    const ptB: [number, number] = [b.lon, b.lat];
    const lastSeg = target[target.length - 1];
    if (
      lastSeg &&
      lastSeg[lastSeg.length - 1][0] === ptA[0] &&
      lastSeg[lastSeg.length - 1][1] === ptA[1]
    ) {
      lastSeg.push(ptB);
    } else {
      target.push([ptA, ptB]);
    }
  }

  return {
    bookId,
    bookShortName,
    bookName,
    nodes,
    solidSegments,
    dashedSegments,
    note,
  };
}

/**
 * 为尚无分幕索引的书卷生成全卷圣经章串线（按地标顺序与聚焦点串联第 1..N 章，全部标为 approx）
 */
export function buildFallbackBookChapterRoute(book: BibleBookSpec): BookChapterRoute | null {
  const total = book.chapters;
  if (total <= 0) return null;

  const anchors = book.landmarkIds
    .map((id) => BIBLE_LANDMARK_BY_ID.get(id))
    .filter((lm): lm is NonNullable<typeof lm> => Boolean(lm));
  const [focusLat, focusLon] = book.focusView;
  const fallbackAnchor = {
    id: null as string | null,
    name: book.placeName,
    lat: focusLat,
    lon: focusLon,
  };

  const nodes: BookChapterNode[] = [];
  const cap = Math.min(total, 60);
  const stepPerChapter = total > cap ? total / cap : 1;

  for (let i = 0; i < (total > cap ? cap : total); i++) {
    const ch = total > cap ? Math.min(total, Math.round(i * stepPerChapter) + 1) : i + 1;
    const anchorIdx =
      anchors.length > 0
        ? Math.min(anchors.length - 1, Math.floor((i / Math.max(1, (total > cap ? cap : total) - 1)) * anchors.length))
        : 0;
    const base = anchors[anchorIdx] ?? fallbackAnchor;
    const sameCount =
      anchors.length > 0
        ? Math.max(1, Math.ceil((total > cap ? cap : total) / anchors.length))
        : total;
    const posInGroup = i % sameCount;
    const angle = -Math.PI / 2 + (posInGroup / Math.max(1, sameCount)) * Math.PI * 2;
    const radiusDeg = sameCount <= 1 ? 0 : 0.22 + Math.min(sameCount, 12) * 0.018;
    const cosLat = Math.max(0.45, Math.cos((base.lat * Math.PI) / 180));

    nodes.push({
      chapter: ch,
      title: `${book.name} 第 ${ch} 章`,
      placeId: 'id' in base ? base.id : null,
      placeLabel: base.name,
      isApprox: true,
      lat: base.lat + (sameCount <= 1 ? 0 : Math.sin(angle) * radiusDeg * -1),
      lon: base.lon + (sameCount <= 1 ? 0 : (Math.cos(angle) * radiusDeg) / cosLat),
    });
  }

  const pts: [number, number][] = nodes.map((n) => [n.lon, n.lat]);
  return {
    bookId: book.id,
    bookShortName: book.shortName,
    bookName: book.name,
    nodes,
    solidSegments: [],
    dashedSegments: pts.length >= 2 ? [pts] : [],
  };
}
