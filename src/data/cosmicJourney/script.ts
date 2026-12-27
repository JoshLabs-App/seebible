/**
 * 宇宙之旅镜头脚本（事项 216）：从地球一路飞到无限，中途不停。
 *
 * 脚本是一串「路标」：每个路标写清楚飞到哪一级（level，与右边拉杆同一个值）、第几秒到（atSec）。
 * 带经文的路标叫「站」（JOURNEY_SHOTS），只管节奏的叫「掠过点」（JOURNEY_PASSES，如火星、木星）。
 * 层级随时间走一条只进不退的光滑曲线（单调三次样条），到站不停，经文落在路上：快到站时淡入，
 * 显示几秒后收走，站与站之间留出只看飞行的空白。界面和引擎都只读 sampleJourney(t) 的结果。
 * 怎么改节奏、怎么加路标见 docs/COSMIC-JOURNEY.md。
 */

import type { JourneyVerseId } from './verses';
import { PATH_ANTARES_LEVEL, PATH_ARM_LEVEL, PATH_M7_LEVEL, PATH_NEBULAE_LEVEL } from './pathDistanceTable';

export interface JourneyShot {
  id: string;
  /** 宇宙层级，即拉杆值（cosmicLevelToRulerU 换算成拉杆位置） */
  level: number;
  /** 从出发算起第几秒飞到这一级 */
  atSec: number;
  /** 镜头方位角，相对「地球指向太阳」的方向，弧度；0 = 站在太阳一侧看全亮的地球，π = 站在地球背后 */
  az: number;
  /** 竖屏（手机）用的方位：竖屏横向很窄，行星那条弧、仙女座要排到画面上方才看得见；不填与 az 相同 */
  azPortrait?: number;
  /** 镜头极角，弧度；π/2 = 贴着黄道面平视，越小越俯视 */
  phi: number;
  verseId: JourneyVerseId;
  /** 尺度小字（一行，克制；手动停在这一档时显示）；来源见 docs/COSMIC-JOURNEY.md */
  captionZh: string;
  captionEn: string;
}

/** 只管节奏的掠过点：没有经文；stop = 可以用「跳到下一站」跳过去 */
export interface JourneyPass {
  id: string;
  level: number;
  atSec: number;
  stop?: boolean;
  az?: number;
  phi?: number;
}

/** 太空段入口那一级（与 scaleRulerSpec 的 RAIL_SPACE_ENTRY_LEVEL 一致，单测把关） */
export const JOURNEY_START_LEVEL = 1.7;
export const JOURNEY_END_LEVEL = 7.2;

/**
 * 出太阳系以后（2.45 起）镜头沿 deepPath.ts 的路径飞，这里的方位只在两处起作用：银河全景（3.45，站在仙女座的对面，
 * 方位 = PANORAMA_THETA 减去太阳方位 1.5906）和 5.7 以后（方位与极角 = 飞出去的方向 EXIT_THETA / EXIT_PHI；第五轮起
 * 镜头一直朝前飞，这几站的方位只决定人拖画面转头时从哪里算起）。其余各站的方位只是让曲线平滑过渡，单测核对与路径一致。
 */
export const JOURNEY_SHOTS: readonly JourneyShot[] = [
  { id: 'earth', level: 1.7, atSec: 0, az: 0.6, phi: 1.01, verseId: 'ps24_1', captionZh: '地球 · 直径 12,742 公里', captionEn: 'Earth · 12,742 km across' },
  { id: 'moon', level: 1.8, atSec: 11, az: 1.62, phi: 1.16, verseId: 'ps8_3', captionZh: '月球 · 约 38 万公里 · 光行 1.3 秒', captionEn: 'The Moon · 384,400 km · 1.3 light-seconds' },
  { id: 'sun', level: 1.88, atSec: 22, az: 3.15, phi: 1.535, verseId: 'gen1_16', captionZh: '太阳 · 约 1.5 亿公里 · 光行 8 分 20 秒', captionEn: 'The Sun · 150 million km · 8.3 light-minutes' },
  { id: 'solar', level: 2.45, atSec: 92, az: 3.7, azPortrait: 4.75, phi: 0.98, verseId: 'ps19_1', captionZh: '八大行星 · 海王星约 45 亿公里 · 光行 4 小时', captionEn: 'Eight planets · Neptune 4.5 billion km · 4 light-hours' },
  { id: 'stars', level: 2.86, atSec: 116, az: 3.65, phi: 1.02, verseId: 'ps147_4', captionZh: '最近的恒星 · 约 4.2 光年', captionEn: 'The nearest star · 4.2 light-years' },
  { id: 'milkyway', level: 3.45, atSec: 157, az: 3.604, phi: 0.9, verseId: 'isa40_26', captionZh: '银河系 · 直径约 10 万光年', captionEn: 'The Milky Way · 100,000 light-years across' },
  { id: 'localgroup', level: 4.25, atSec: 186, az: 4.6, phi: 0.98, verseId: 'neh9_6', captionZh: '仙女座星系 · 约 250 万光年', captionEn: 'Andromeda · 2.5 million light-years' },
  { id: 'galaxies', level: 5.0, atSec: 204, az: 5.7, phi: 1.04, verseId: 'ps33_6', captionZh: '拉尼亚凯亚超星系团 · 约 5 亿光年', captionEn: 'Laniakea Supercluster · 500 million light-years' },
  { id: 'web', level: 5.7, atSec: 222, az: 6.744, phi: 1.092, verseId: 'ps145_3', captionZh: '可观测宇宙 · 直径约 930 亿光年', captionEn: 'The observable universe · 93 billion light-years' },
  { id: 'beyond', level: 6.4, atSec: 240, az: 6.744, phi: 1.092, verseId: 'col1_17', captionZh: '', captionEn: '' },
  { id: 'infinity', level: 7.2, atSec: 256, az: 6.744, phi: 1.092, verseId: 'ps90_2', captionZh: '', captionEn: '' },
] as const;

/**
 * 太阳系里的掠过点：层级与 src/engine/cosmic/flightPath.ts 的飞行路径节点一一对应（单测把关）。
 * sunrise：太阳从地球边缘出来的那一下（镜头往回挪一点）。
 */
export const JOURNEY_PASSES: readonly JourneyPass[] = [
  { id: 'sunrise', level: 1.905, atSec: 26.5, az: 3.02, phi: 1.5 },
  { id: 'mars', level: 1.98, atSec: 33, stop: true },
  { id: 'belt', level: 2.04, atSec: 40 },
  { id: 'jupiter', level: 2.12, atSec: 53, stop: true },
  { id: 'saturn', level: 2.22, atSec: 64, stop: true },
  { id: 'uranus', level: 2.31, atSec: 73, stop: true },
  { id: 'neptune', level: 2.38, atSec: 81, stop: true },
] as const;

/**
 * 出太阳系以后只管节奏的路标（第五轮，D-582）：心宿二、托勒密星团、礁湖与三叶之间、人马臂各在第几秒擦身而过。
 * 层级由深空路径预先算好（pathDistanceTable.ts），不能「跳到下一站」停在这里。
 */
export const JOURNEY_DEEP_KEYS: readonly JourneyPass[] = [
  { id: 'antares', level: PATH_ANTARES_LEVEL, atSec: 130 },
  { id: 'm7', level: PATH_M7_LEVEL, atSec: 135.5 },
  { id: 'nebulae', level: PATH_NEBULAE_LEVEL, atSec: 143 },
  { id: 'arm', level: PATH_ARM_LEVEL, atSec: 149.5 },
] as const;

/** 经文比「到站」提前多少秒开始淡入；淡出用多少秒；每行之间错开多少秒（逐行淡显） */
export const VERSE_LEAD_SEC = 1.2;
export const VERSE_FADE_SEC = 0.9;
export const VERSE_LINE_STAGGER_SEC = 0.42;
/** 到了「无限」以后再停这么久才算结束 */
export const JOURNEY_END_HOLD_SEC = 6;

/**
 * 一节经文显示多少秒：字多的多留一会儿（5 秒 + 每个字 0.085 秒，夹在 6.5 到 10 秒之间）。
 * 这里只收中文字数，不引入经文全文：引擎的飞行镜头也读本文件，经文文字不该跟着进引擎的包。
 * 字数由单测对着 verses.ts 核对，改了经文要同步改这里。
 */
export const VERSE_CHARS: Record<JourneyVerseId, number> = {
  ps24_1: 24,
  ps8_3: 48,
  gen1_16: 24,
  ps19_1: 18,
  ps147_4: 37,
  isa40_26: 50,
  neh9_6: 62,
  ps33_6: 22,
  ps145_3: 20,
  col1_17: 15,
  ps90_2: 28,
};

export function verseShowSec(verseId: JourneyVerseId): number {
  return Math.max(6.5, Math.min(10, 5 + VERSE_CHARS[verseId] * 0.085));
}

export interface JourneySegment {
  index: number;
  shot: JourneyShot;
  /** 到站时刻 */
  tArrive: number;
  /** 本站的方位（已按横竖屏取好） */
  az: number;
  verseIn: number;
  verseOut: number;
}

export interface Curve {
  xs: number[];
  ys: number[];
  ms: number[];
}

export interface JourneyTimeline {
  segments: JourneySegment[];
  /** 「跳到下一站」能停的时刻（各站加上标了 stop 的掠过点） */
  stops: { id: string; t: number; level: number }[];
  totalSec: number;
  level: Curve;
  az: Curve;
  phi: Curve;
}

/** 单调三次样条（PCHIP）：过每个点、不过冲；m0 / m1 可指定两端的斜率 */
export function buildCurve(xs: number[], ys: number[], m0?: number, m1?: number): Curve {
  const n = xs.length;
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  const ms = new Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) continue;
    const h0 = xs[i] - xs[i - 1];
    const h1 = xs[i + 1] - xs[i];
    const w0 = 2 * h1 + h0;
    const w1 = h1 + 2 * h0;
    ms[i] = (w0 + w1) / (w0 / d[i - 1] + w1 / d[i]);
  }
  ms[0] = m0 ?? d[0];
  ms[n - 1] = m1 ?? d[n - 2];
  return { xs, ys, ms };
}

export function evalCurve(c: Curve, x: number): number {
  const n = c.xs.length;
  if (x <= c.xs[0]) return c.ys[0];
  if (x >= c.xs[n - 1]) return c.ys[n - 1];
  let i = 0;
  while (i < n - 2 && x > c.xs[i + 1]) i++;
  const h = c.xs[i + 1] - c.xs[i];
  const t = (x - c.xs[i]) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * c.ys[i] +
    (t3 - 2 * t2 + t) * h * c.ms[i] +
    (-2 * t3 + 3 * t2) * c.ys[i + 1] +
    (t3 - t2) * h * c.ms[i + 1]
  );
}

export function buildJourneyTimeline(
  shots: readonly JourneyShot[] = JOURNEY_SHOTS,
  portrait = false,
  passes: readonly JourneyPass[] = JOURNEY_PASSES,
  deepKeys: readonly JourneyPass[] = JOURNEY_DEEP_KEYS,
): JourneyTimeline {
  const azOf = (sh: JourneyShot) => (portrait ? (sh.azPortrait ?? sh.az) : sh.az);
  const keys = [
    ...shots.map((sh) => ({ t: sh.atSec, level: sh.level, az: azOf(sh) as number | undefined, phi: sh.phi as number | undefined })),
    ...[...passes, ...deepKeys].map((p) => ({ t: p.atSec, level: p.level, az: p.az, phi: p.phi })),
  ].sort((a, b) => a.t - b.t);
  const lastT = keys[keys.length - 1].t;
  const firstSlope = (keys[1].level - keys[0].level) / (keys[1].t - keys[0].t);
  // 起步慢（斜率取第一段平均的三分之一），到「无限」时缓缓停住
  const level = buildCurve(keys.map((k) => k.t), keys.map((k) => k.level), firstSlope * 0.33, 0);
  const azKeys = keys.filter((k) => k.az !== undefined);
  const phiKeys = keys.filter((k) => k.phi !== undefined);
  const az = buildCurve(azKeys.map((k) => k.t), azKeys.map((k) => k.az as number), undefined, 0);
  const phi = buildCurve(phiKeys.map((k) => k.t), phiKeys.map((k) => k.phi as number), undefined, 0);
  const segments: JourneySegment[] = shots.map((shot, index) => {
    const verseIn = Math.max(1.2, shot.atSec - VERSE_LEAD_SEC);
    return {
      index,
      shot,
      tArrive: shot.atSec,
      az: azOf(shot),
      verseIn,
      // 终幕经文不收走
      verseOut: index === shots.length - 1 ? Number.POSITIVE_INFINITY : verseIn + verseShowSec(shot.verseId),
    };
  });
  const stops = [
    ...shots.map((sh) => ({ id: sh.id, t: sh.atSec, level: sh.level })),
    ...passes.filter((p) => p.stop).map((p) => ({ id: p.id, t: p.atSec, level: p.level })),
  ].sort((a, b) => a.t - b.t);
  return { segments, stops, totalSec: lastT + JOURNEY_END_HOLD_SEC, level, az, phi };
}

export const JOURNEY_TIMELINE: JourneyTimeline = buildJourneyTimeline();
/** 竖屏用的时间线：节奏、层级完全相同，只有镜头方位不同 */
export const JOURNEY_TIMELINE_PORTRAIT: JourneyTimeline = buildJourneyTimeline(JOURNEY_SHOTS, true);
export const JOURNEY_TOTAL_SEC = JOURNEY_TIMELINE.totalSec;

export interface JourneySample {
  level: number;
  az: number;
  phi: number;
  /** 最近到过（或经文已经开始淡入）的那一站 */
  shotIndex: number;
  shotId: string;
  /** 层级每秒走多少（正常速度下） */
  levelSpeed: number;
  done: boolean;
}

export function sampleJourney(tSec: number, tl: JourneyTimeline = JOURNEY_TIMELINE): JourneySample {
  const t = Math.max(0, Math.min(tl.totalSec, tSec));
  let seg = tl.segments[0];
  for (const s of tl.segments) if (t >= s.verseIn) seg = s;
  const level = evalCurve(tl.level, t);
  return {
    level,
    az: evalCurve(tl.az, t),
    phi: evalCurve(tl.phi, t),
    shotIndex: seg.index,
    shotId: seg.shot.id,
    levelSpeed: (evalCurve(tl.level, t + 0.05) - evalCurve(tl.level, t - 0.05)) / 0.1,
    done: tSec >= tl.totalSec,
  };
}

/** 某一刻该显示哪节经文（没有则 null）以及它已经显示了多少秒 */
export function verseAt(tSec: number, tl: JourneyTimeline = JOURNEY_TIMELINE): { index: number; sinceIn: number; untilOut: number } | null {
  for (const s of tl.segments) {
    if (tSec >= s.verseIn && tSec < s.verseOut) {
      return { index: s.index, sinceIn: tSec - s.verseIn, untilOut: s.verseOut - tSec };
    }
  }
  return null;
}

/**
 * 从某一级接着飞：返回时间线上到达这一级的时刻。
 * 用户松手处在哪一级，自动飞行就从那里接上，不跳回地球。
 */
export function timeForLevel(level: number, tl: JourneyTimeline = JOURNEY_TIMELINE): number {
  if (level <= tl.level.ys[0]) return 0;
  const lastT = tl.level.xs[tl.level.xs.length - 1];
  if (level >= tl.level.ys[tl.level.ys.length - 1]) return lastT;
  let lo = 0;
  let hi = lastT;
  for (let i = 0; i < 44; i++) {
    const mid = (lo + hi) * 0.5;
    if (evalCurve(tl.level, mid) < level) lo = mid;
    else hi = mid;
  }
  return hi;
}

/** 「跳到下一站」：下一个能停的时刻（已过最后一站则去结尾） */
export function nextArrivalTime(tSec: number, tl: JourneyTimeline = JOURNEY_TIMELINE): number {
  for (const s of tl.stops) {
    if (s.t > tSec + 0.25) return s.t;
  }
  return tl.totalSec;
}

/** 手动停在某个层级时配哪一站的经文与小字：取层级最近的那一站（手动模式与自动飞行同一套排版） */
export function nearestShotIndex(level: number): number {
  let best = 0;
  let bestGap = Infinity;
  JOURNEY_SHOTS.forEach((shot, i) => {
    const gap = Math.abs(shot.level - level);
    if (gap < bestGap) {
      bestGap = gap;
      best = i;
    }
  });
  return best;
}
