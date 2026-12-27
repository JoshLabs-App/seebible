/**
 * 章节场景大画面（出埃及记 14 章过红海等）：哪些章有分层大画面，卡带放在哪里。
 * 卡带 JSON 由 scripts/tableau/ 下的脚本生成，图层素材在 public/sprites/tableau/。纯数据。
 */
const CHAPTER_TABLEAUX: Readonly<Record<string, string>> = {
  'exod:14': '/data/tableaux/exod-14.json',
};

export function chapterTableauUrl(bookId: string, chapter: number): string | null {
  return CHAPTER_TABLEAUX[`${bookId}:${chapter}`] ?? null;
}
