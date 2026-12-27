/**
 * 按章运镜的单章定制登记处（O-69，JOSHUA 2026-12-19：大部分章用统一运镜，每一章可以按内容单独优化）。
 * 没登记的章走通用运镜；登记了的章按这里写的来。这张表随地图一起加载，只放开关和数字，不放路线数据。
 * 可定制的项见 types.ts 的 ChapterShotCustom；每加一章在 docs/CHAPTER-SHOTS.md「单章定制」登记原因。
 */
import type { ChapterShotCustom } from './types';

const VOYAGE: ChapterShotCustom = { voyage: true };

/**
 * 航行分幕的章。全程在船上的（徒 27、28）和只有一幕在船上的（JOSHUA 方 2026-12-20 定：也出船）都登记在这里；
 * 前提是这一章在 public/data/packs/journey-transitions.json 里有现成的分幕航线。
 */
const CUSTOM: Record<string, Record<number, ChapterShotCustom>> = {
  // 全会众跟着云柱起行的章：保留原有的队伍行进（D-551 流程剧本把关），镜头归分幕
  exod: { 12: VOYAGE, 16: VOYAGE },
  num: { 10: VOYAGE, 20: VOYAGE },
  acts: {
    // 保罗三次旅行里坐船的章：13 往居比路、14 回安提阿、16 往马其顿、18 往以弗所、20 往米利都、21 往该撒利亚
    13: VOYAGE, 14: VOYAGE, 16: VOYAGE, 18: VOYAGE, 20: VOYAGE, 21: VOYAGE,
    // 保罗往罗马：全程在船上（徒 27:1–28:14）
    27: VOYAGE, 28: VOYAGE,
  },
  // 加利利海上的船：可 4 平静风浪、可 5 渡回、可 6 海面行走、可 8 渡到伯赛大
  mark: { 4: VOYAGE, 5: VOYAGE, 6: VOYAGE, 8: VOYAGE },
  // 路 8 平静风浪
  luke: { 8: VOYAGE },
  // 太 8 平静风浪、太 14 海面行走（O-69 收尾批补上：分幕航线本来就在 journey-transitions.json 里，只是漏了登记）
  matt: { 8: VOYAGE, 14: VOYAGE },
  // 约 6 渡海、海面行走
  john: { 6: VOYAGE },
  // 启 2–3 七封信：七个教会逐城标出连线，一屏框得下（约 300 公里），读到哪一封金点就移到哪座城
  rev: { 2: { restSpanKm: 300, followVerse: true }, 3: { restSpanKm: 300, followVerse: true } },
};

export const chapterShotCustom = (bookId: string, chapter: number): ChapterShotCustom | null =>
  CUSTOM[bookId]?.[chapter] ?? null;
