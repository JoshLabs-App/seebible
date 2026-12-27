/**
 * 路线经文标签覆盖判定：某条路线的 bookTag（如「路 9–24 · 约 11–21」「撒上 19–撒下 2」「徒 15:36–18:22」）
 * 是否包含正在读的书卷章节。地图据此只把「本章路线」画醒目，其余全书路线退成细淡底纹（D-399）。
 *
 * 写法约定（与路线数据一致）：
 * - 「·」分段；段首带书卷简称的换卷，不带的沿用上一段的书卷（「太 4:13 · 9:1」）
 * - 「A–B」为第 A 到 B 章；「A:x–B:y」为第 A 到 B 章；「A:x–y」只算第 A 章
 * - 逗号后不带冒号的数字跟在「章:节」后面时是节号（「25:6, 20–21」），不算章
 * - 跨卷区间「撒上 19–撒下 2」：起卷第 19 章到卷末 + 中间各卷全卷 + 止卷第 1–2 章
 */

import { BIBLE_BOOKS_66 } from './bibleBooks66';

const BOOKS_BY_SHORT_DESC = [...BIBLE_BOOKS_66].sort((a, b) => b.shortName.length - a.shortName.length);

function matchBookPrefix(text: string): { id: string; chapters: number; rest: string } | null {
  for (const book of BOOKS_BY_SHORT_DESC) {
    if (text.startsWith(book.shortName)) {
      return { id: book.id, chapters: book.chapters, rest: text.slice(book.shortName.length).trim() };
    }
  }
  return null;
}

interface ChapterSpan {
  bookId: string;
  from: number;
  to: number;
}

/** 把 bookTag 拆成「书卷 + 起止章」区间表 */
export function parseRouteChapterSpans(bookTag: string): ChapterSpan[] {
  const spans: ChapterSpan[] = [];
  let book: { id: string; chapters: number } | null = null;
  for (const rawPart of bookTag.split('·')) {
    let part = rawPart.trim();
    const head = matchBookPrefix(part);
    if (head) {
      book = head;
      part = head.rest;
    }
    if (!book || !part) continue;
    let prevHadVerse = false;
    for (const rawPiece of part.split(/[,，、]/)) {
      const piece = rawPiece.trim();
      // 跨卷：「19–撒下 2」
      const cross = piece.match(/^(\d+)(?::\d+)?\s*[–—-]\s*(\D+?)\s*(\d+)/);
      const crossBook = cross ? matchBookPrefix(cross[2].trim()) : null;
      if (cross && crossBook) {
        spans.push({ bookId: book.id, from: Number(cross[1]), to: book.chapters });
        const i0 = BIBLE_BOOKS_66.findIndex((bk) => bk.id === book!.id);
        const i1 = BIBLE_BOOKS_66.findIndex((bk) => bk.id === crossBook.id);
        for (let i = i0 + 1; i > 0 && i < i1; i++) spans.push({ bookId: BIBLE_BOOKS_66[i].id, from: 1, to: BIBLE_BOOKS_66[i].chapters });
        spans.push({ bookId: crossBook.id, from: 1, to: Number(cross[3]) });
        book = crossBook;
        prevHadVerse = false;
        continue;
      }
      const m = piece.match(/^(\d+)(:\d+)?(?:\s*[–—-]\s*(\d+)(:\d+)?)?/);
      if (!m) continue;
      const startHasVerse = Boolean(m[2]);
      if (prevHadVerse && !startHasVerse) continue; // 逗号后的节号
      const a = Number(m[1]);
      let b = a;
      if (m[3]) {
        // 「A:x–y」只算第 A 章；「A–B」「A:x–B:y」「A–B:y」算 A 到 B 章
        b = startHasVerse && !m[4] ? a : Number(m[3]);
      }
      spans.push({ bookId: book.id, from: Math.min(a, b), to: Math.max(a, b) });
      prevHadVerse = startHasVerse || Boolean(m[4]);
    }
  }
  return spans;
}

const spanCache = new Map<string, ChapterSpan[]>();

/** 路线经文标签是否包含这一卷这一章 */
export function routeCoversChapter(bookTag: string, bookId: string, chapter: number): boolean {
  let spans = spanCache.get(bookTag);
  if (!spans) {
    spans = parseRouteChapterSpans(bookTag);
    spanCache.set(bookTag, spans);
  }
  return spans.some((s) => s.bookId === bookId && chapter >= s.from && chapter <= s.to);
}
