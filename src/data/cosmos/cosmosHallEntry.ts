/**
 * 博物馆首页里「宇宙天文馆」的入口数据（事项 243 · T5a）：首页只多这一条，馆本身（照片记录、界面）都是点开才下载的按需包。
 * 做法同「使徒相册」：一个特殊的馆，不进考古馆的数据结构。入口图用图集里一张横图的缩略图（R2 公开桶，约 17KB，点进首页滑到才加载）。
 */
export const COSMOS_HALL_ID = 'cosmos-hall';
/** 「图片与数据来源」页（T7）：嵌入博物馆页用 hall=cosmos-sources 直接打开，天文馆页脚也进这一页 */
export const COSMOS_SOURCES_ID = 'cosmos-sources';

export const COSMOS_HALL_ENTRY = {
  id: COSMOS_HALL_ID,
  titleZh: '宇宙天文馆',
  titleEn: 'Cosmic Observatory',
  subZh: 'NASA、ESA、韦伯、哈勃的真实照片',
  subEn: 'Real photographs from NASA, ESA, Webb and Hubble',
  thumb: 'https://dl.askbible.me/seebible/cosmos/img/weic2205a/thumb.4c7dde54.webp',
  /** 首页搜索：搜到这些词时把入口也列出来 */
  keywords: ['宇宙', '天文', '星云', '星系', '太空', '韦伯', '哈勃', 'cosmic', 'astronomy', 'observatory', 'webb', 'hubble', 'nasa', 'esa', 'space'],
} as const;

export { docLocaleText as hallText } from '../../utils/docLocaleText';
