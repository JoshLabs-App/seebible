// 读经页早拿数据（D-503）：带 ?book= 打开（askbible 内嵌读经页就是这样）时，
// HTML 一到浏览器就并行下载本卷和合本经文与本卷分幕，不再等几层脚本跑起来才开始下。
// 地址必须与前端 fetch 完全一致（askbibleBridge.fetchAskBibleChapterVerses / loadBeats.loadBookBeats），
// 否则浏览器会下两遍；创 1 经文与分幕已内置在包里，不预载。

import { resolveBook, toBeatBookSlug } from './open-web-catalog.js';

export const ASKBIBLE_ORIGIN = 'https://askbible.me';

/** 返回 [{ href }]：本卷经文（askbible.me）与本卷分幕（同源）；没有合法 book 参数返回空数组 */
export function readPreloadsFor(url) {
  const rawBook = url.searchParams.get('book') ?? url.searchParams.get('b');
  if (!rawBook) return [];
  const book = resolveBook(rawBook);
  if (!book) return [];
  const ch = Number(url.searchParams.get('ch') ?? url.searchParams.get('chapter') ?? '1');
  if (book.id === 'gen' && (!Number.isFinite(ch) || Math.round(ch) <= 1)) return [];
  return [
    { href: `${ASKBIBLE_ORIGIN}/scripture/cuv-simp/${encodeURIComponent(book.usfm)}.json` },
    { href: `/data/beats/${encodeURIComponent(toBeatBookSlug(book.id))}.json` },
  ];
}

export function preloadLinkTags(preloads) {
  return preloads
    .map((p) => `<link rel="preload" as="fetch" crossorigin="anonymous" href="${p.href}" data-edge-preload="1" />`)
    .join('\n    ');
}

export function preloadLinkHeader(preloads) {
  return preloads.map((p) => `<${p.href}>; rel=preload; as=fetch; crossorigin=anonymous`).join(', ');
}
