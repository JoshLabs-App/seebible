/**
 * 近邻恒星与全天亮星（事项 216 第四轮）。
 *
 * 数据来源与授权（事项 243 · T7 补）：本文件的星表由 HYG 星表 v4.1 改制而来。
 *   HYG Database，作者 David Nash（astronexus），https://codeberg.org/astronexus/hyg ；
 *   数据源自依巴谷星表（Hipparcos）、耶鲁亮星表（Yale Bright Star Catalog）、格利泽近星表（Gliese）。
 *   授权：知识共享 署名-相同方式共享 4.0（CC BY-SA 4.0，https://creativecommons.org/licenses/by-sa/4.0/ ；项目页原句：
 *   “This work is licensed under a Creative Commons Attribution-ShareAlike 4.0 International License.”）。
 * 我们改过：只取 271 颗、换成银道坐标、压成每颗 8 字节。按「相同方式共享」，本文件里的星表数据同样按 CC BY-SA 4.0 提供；
 * 可下载的 CSV 版在 public/data/packs/cosmos/near-stars-hyg41.csv（线上 /data/packs/cosmos/near-stars-hyg41.csv，
 * 由 scripts/gen-near-stars-csv.mjs 生成）。应用里的署名写在「图片与数据来源」页（docs/COSMOS-EXHIBITS.md 末节）。
 *
 * 选的是 20 光年以内的恒星和视星等 3.0 以内的亮星，同一位置的伴星只留最亮的一颗，共 271 颗，按距离从近到远排列。
 * 每颗 8 字节：银经、银纬、log10(距离光年)/4 各 16 位，绝对星等（加 10 乘 10）、色指数 B-V（加 0.5 乘 100）各 8 位。
 * 生成办法见 docs/COSMIC-JOURNEY.md。本文件只被按需下载的飞行包引用，不进主包。
 */
export const NEAR_STAR_COUNT = 271;
export const NEAR_STARS_B64 =
  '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';

/** 会标名的恒星在表里的序号（名称文字在 i18n 的 cosmic.names 里） */
export const NAMED_STAR_INDEX = {
  proxima: 0,
  alphaCen: 1,
  sirius: 6,
  barnard: 2,
  procyon: 17,
  vega: 98,
  arcturus: 103,
  altair: 59,
  antares: 243,
  betelgeuse: 235,
  rigel: 259,
  canopus: 204,
} as const;
export type NamedStarKey = keyof typeof NAMED_STAR_INDEX;

export interface NearStar {
  l: number;
  b: number;
  ly: number;
  absMag: number;
  colorIndex: number;
}

export function decodeNearStars(): NearStar[] {
  const bin = atob(NEAR_STARS_B64);
  const u8 = (i: number) => bin.charCodeAt(i);
  const u16 = (i: number) => u8(i) | (u8(i + 1) << 8);
  const out: NearStar[] = [];
  for (let i = 0; i < NEAR_STAR_COUNT; i++) {
    const o = i * 8;
    out.push({
      l: (u16(o) / 65535) * 360,
      b: (u16(o + 2) / 65535) * 180 - 90,
      ly: Math.pow(10, (u16(o + 4) / 65535) * 4),
      absMag: u8(o + 6) / 10 - 10,
      colorIndex: u8(o + 7) / 100 - 0.5,
    });
  }
  return out;
}
