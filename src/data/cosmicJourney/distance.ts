/**
 * 宇宙之旅的仪表读数（事项 216 第三轮）：层级换算成「距地球多远」，再由它得出光行时间、
 * 「前方」目标和剩余距离。距离取天文上通行的约数（来源见 docs/COSMIC-JOURNEY.md），
 * 各路标之间按对数内插，数字随飞行连续变化。速度读数 = 距离读数每秒涨多少，是示意，不是真实飞船的速度。
 */

import { PATH_ANTARES_LEVEL, PATH_ARM_LEVEL, PATH_M7_LEVEL, PATH_NEBULAE_LEVEL, PATH_RHO_OPH_LEVEL, tableSunDistanceLy } from './pathDistanceTable';
import { buildCurve, evalCurve } from './script';

export const KM_PER_LIGHT_YEAR = 9.4607e12;
export const LIGHT_SPEED_KM_S = 299792.458;

export interface DistanceMark {
  level: number;
  km: number;
  /** 作为「前方」目标时的名字；不填 = 只是内插用的路标 */
  nameZh?: string;
  nameEn?: string;
}

const LY = KM_PER_LIGHT_YEAR;

/** 层级对应的距地球距离（公里）。层级与 script.ts 的站、掠过点一一对应。 */
export const DISTANCE_MARKS: readonly DistanceMark[] = [
  { level: 1.7, km: 3.6e4 },
  { level: 1.8, km: 3.844e5, nameZh: '月球', nameEn: 'the Moon' },
  { level: 1.88, km: 1.5e6 },
  { level: 1.98, km: 7.8e7, nameZh: '火星', nameEn: 'Mars' },
  { level: 2.04, km: 2.5e8, nameZh: '小行星带', nameEn: 'the asteroid belt' },
  { level: 2.12, km: 6.3e8, nameZh: '木星', nameEn: 'Jupiter' },
  { level: 2.22, km: 1.28e9, nameZh: '土星', nameEn: 'Saturn' },
  { level: 2.31, km: 2.72e9, nameZh: '天王星', nameEn: 'Uranus' },
  { level: 2.38, km: 4.35e9, nameZh: '海王星', nameEn: 'Neptune' },
  { level: 2.45, km: 6.0e9, nameZh: '柯伊伯带', nameEn: 'the Kuiper belt' },
  // 2.45 到 4.25 这一段的距离直接取飞行路径上离太阳多远：读数和画面是同一个东西。
  // 这里查的是由 deepPath.ts 预先算好的表（pathDistanceTable.ts），界面不必为读数下载路径与星表
  { level: 2.86, km: tableSunDistanceLy(2.86) * LY, nameZh: '比邻星', nameEn: 'Proxima Centauri' },
  { level: PATH_RHO_OPH_LEVEL, km: tableSunDistanceLy(PATH_RHO_OPH_LEVEL) * LY, nameZh: '蛇夫座 ρ 云', nameEn: 'the Rho Ophiuchi cloud' },
  { level: PATH_ANTARES_LEVEL, km: tableSunDistanceLy(PATH_ANTARES_LEVEL) * LY, nameZh: '心宿二', nameEn: 'Antares' },
  { level: PATH_M7_LEVEL, km: tableSunDistanceLy(PATH_M7_LEVEL) * LY, nameZh: '托勒密星团', nameEn: 'the Ptolemy Cluster' },
  { level: PATH_NEBULAE_LEVEL, km: tableSunDistanceLy(PATH_NEBULAE_LEVEL) * LY, nameZh: '礁湖星云与三叶星云', nameEn: 'the Lagoon and Trifid nebulae' },
  { level: PATH_ARM_LEVEL, km: tableSunDistanceLy(PATH_ARM_LEVEL) * LY, nameZh: '人马臂', nameEn: 'the Sagittarius Arm' },
  { level: 3.45, km: tableSunDistanceLy(3.45) * LY, nameZh: '银河系全貌', nameEn: 'the whole Milky Way' },
  { level: 4.25, km: tableSunDistanceLy(4.25) * LY, nameZh: '仙女座星系', nameEn: 'Andromeda' },
  { level: 5.0, km: 5.0e8 * LY, nameZh: '拉尼亚凯亚超星系团', nameEn: 'Laniakea' },
  // 第五轮起结尾一直朝前飞，读数接着往上走：5.7 这一点只是两头之间按对数取的中间值，不是某个天体的距离
  { level: 5.7, km: 5.7e9 * LY },
  { level: 6.3, km: 4.65e10 * LY, nameZh: '可观测宇宙的边缘', nameEn: 'the edge of the observable universe' },
] as const;

/** 过了这一级不再显示数字（已到可观测宇宙的边缘，再往外数字没有意义） */
export const DISTANCE_END_LEVEL = 6.3;

// 距离的对数随层级走一条光滑的单调曲线：数字连续，速度读数也不会在路标处突然跳一下。
// 起点斜率压得很小：刚出发时速度读数从每秒十来公里（真实航天器的量级）往上升。
const NEAR_MARKS = DISTANCE_MARKS.filter((m) => m.level <= 2.45);
const FAR_MARKS = DISTANCE_MARKS.filter((m) => m.level >= 4.25);
const LN_KM = buildCurve(
  NEAR_MARKS.map((m) => m.level),
  NEAR_MARKS.map((m) => Math.log(m.km)),
  0.2,
);
// 仙女座以后宇宙网的星系间距是压近了画的，读数不取路径，按通行的天文距离走
const LN_KM_FAR = buildCurve(
  FAR_MARKS.map((m) => m.level),
  FAR_MARKS.map((m) => Math.log(m.km)),
);
export function distanceKmAt(level: number): number {
  if (level <= 2.45) return Math.exp(evalCurve(LN_KM, level));
  if (level <= 4.25) return tableSunDistanceLy(level) * LY;
  return Math.exp(evalCurve(LN_KM_FAR, level));
}

/** 「前方」：下一个有名字的目标和还剩多远；已过最后一个目标返回 null */
export function aheadAt(level: number): { nameZh: string; nameEn: string; remainKm: number } | null {
  const here = distanceKmAt(level);
  for (const mark of DISTANCE_MARKS) {
    if (mark.nameZh && mark.level > level + 1e-6) {
      return { nameZh: mark.nameZh, nameEn: mark.nameEn ?? mark.nameZh, remainKm: Math.max(0, mark.km - here) };
    }
  }
  return null;
}

/** 保留三位有效数字，去掉多余的 0 */
function sig(n: number, digits = 3): string {
  if (n >= 100) return Math.round(n).toLocaleString('en-US');
  const s = n.toPrecision(Math.min(digits, n >= 10 ? 3 : 2));
  return String(Number(s));
}

export function formatDistance(km: number, zh: boolean): string {
  const ly = km / LY;
  if (ly >= 0.01) {
    if (zh) {
      if (ly >= 1e8) return `${sig(ly / 1e8)} 亿光年`;
      if (ly >= 1e4) return `${sig(ly / 1e4)} 万光年`;
      return `${sig(ly)} 光年`;
    }
    if (ly >= 1e9) return `${sig(ly / 1e9)} billion light-years`;
    if (ly >= 1e6) return `${sig(ly / 1e6)} million light-years`;
    if (ly >= 1e3) return `${sig(ly / 1e3)} thousand light-years`;
    return `${sig(ly)} light-years`;
  }
  if (zh) {
    if (km >= 1e8) return `${sig(km / 1e8)} 亿公里`;
    if (km >= 1e4) return `${sig(km / 1e4)} 万公里`;
    return `${sig(km)} 公里`;
  }
  if (km >= 1e9) return `${sig(km / 1e9)} billion km`;
  if (km >= 1e6) return `${sig(km / 1e6)} million km`;
  return `${sig(km)} km`;
}

/** 光从地球走到这里要多久 */
export function formatLightTime(km: number, zh: boolean): string {
  const sec = km / LIGHT_SPEED_KM_S;
  const year = 365.25 * 86400;
  if (sec < 60) return zh ? `${sig(sec, 2)} 秒` : `${sig(sec, 2)} s`;
  if (sec < 3600) return zh ? `${sig(sec / 60, 2)} 分钟` : `${sig(sec / 60, 2)} min`;
  if (sec < 86400 * 2) return zh ? `${sig(sec / 3600, 2)} 小时` : `${sig(sec / 3600, 2)} h`;
  if (sec < year) return zh ? `${sig(sec / 86400, 2)} 天` : `${sig(sec / 86400, 2)} days`;
  const y = sec / year;
  // 超过宇宙年龄的「光行时间」没有意义（那里的光还没来得及走到），不显示
  if (y > 1.38e10) return '';
  if (zh) {
    if (y >= 1e8) return `${sig(y / 1e8)} 亿年`;
    if (y >= 1e4) return `${sig(y / 1e4)} 万年`;
    return `${sig(y)} 年`;
  }
  if (y >= 1e9) return `${sig(y / 1e9)} billion years`;
  if (y >= 1e6) return `${sig(y / 1e6)} million years`;
  if (y >= 1e3) return `${sig(y / 1e3)} thousand years`;
  return `${sig(y)} years`;
}

/** 速度：每秒多少公里，快了改用光速的百分之几、光速的多少倍 */
export function formatSpeed(kmPerSec: number, zh: boolean): string {
  const c = kmPerSec / LIGHT_SPEED_KM_S;
  if (kmPerSec < 1) return zh ? '停住' : 'holding';
  if (c < 0.01) return zh ? `每秒 ${sig(kmPerSec)} 公里` : `${sig(kmPerSec)} km/s`;
  if (c < 1) return zh ? `光速的 ${sig(c * 100, 2)}%` : `${sig(c * 100, 2)}% of light speed`;
  if (zh) {
    if (c >= 1e16) return `光速的 ${sig(c / 1e16)} 亿亿倍`;
    if (c >= 1e12) return `光速的 ${sig(c / 1e12)} 万亿倍`;
    if (c >= 1e8) return `光速的 ${sig(c / 1e8)} 亿倍`;
    if (c >= 1e4) return `光速的 ${sig(c / 1e4)} 万倍`;
    return `光速的 ${sig(c)} 倍`;
  }
  if (c >= 1e15) return `${sig(c / 1e15)} quadrillion × light speed`;
  if (c >= 1e12) return `${sig(c / 1e12)} trillion × light speed`;
  if (c >= 1e9) return `${sig(c / 1e9)} billion × light speed`;
  if (c >= 1e6) return `${sig(c / 1e6)} million × light speed`;
  return `${sig(c)} × light speed`;
}

/** 起步时的速度下限：第二宇宙速度，每秒 11.2 公里（飞行中显示的速度不低于它） */
export const LAUNCH_SPEED_KM_S = 11.2;
