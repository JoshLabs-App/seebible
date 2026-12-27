/**
 * 按章运镜的路线走多快（D-550，JOSHUA 2026-12-19「太快，要缓慢地走」）。
 * 单独一个文件：shotPlanner.ts 的内容参与路线静态图的新旧比对（check:route-shots），只调速度不该让图过期。
 */

/** 本章这一段的线画多久（毫秒）：30 公里约 8 秒，300 公里约 11 秒，1600 公里以上 24 秒封顶 */
export const currentDrawMs = (km: number): number => Math.round(Math.min(24000, 8000 + km * 10));

/** 走过的路画多久（毫秒）：只交代来路，1–3 秒 */
export const walkedDrawMs = (km: number): number => Math.round(Math.min(3000, 1200 + km * 0.5));
