/**
 * 应用版本号与构建时间（统一供设置页展示，严禁外露在主界面）
 *
 * U-10 / D-376：给人看的版本号用「V + 第几次发布」（如 V1001），不显示哈希。
 * 编号由 `npm run deploy` 构建时读线上 pack-manifest.json 上一次 releaseNo + 1 注入；
 * 本机开发服务没有编号，显示「本机开发」。热更包里的 JS 自带自己的编号，所以热更后显示的就是热更包的编号。
 */

declare const __BUILD_TIME__: string | undefined;
declare const __RELEASE_NO__: string | undefined;

/** 原生壳兼容字段（诊断 JSON 用），不显示给人看 */
export const APP_VERSION = '1.2.0';
export const APP_BUILD_TIME = typeof __BUILD_TIME__ !== 'undefined' ? __BUILD_TIME__ : '';

const RAW_RELEASE_NO = typeof __RELEASE_NO__ === 'string' ? __RELEASE_NO__.trim() : '';
export const APP_RELEASE_NO = /^\d+$/.test(RAW_RELEASE_NO) ? Number(RAW_RELEASE_NO) : 0;

/** 设置里显示的版本：线上「V1001」，本机开发「本机开发」/「Local dev」 */
export function getReleaseLabel(isEn = false): string {
  if (APP_RELEASE_NO > 0) return `V${APP_RELEASE_NO}`;
  return isEn ? 'Local dev' : '本机开发';
}
