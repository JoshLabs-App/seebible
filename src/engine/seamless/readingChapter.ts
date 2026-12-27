/** 当前读到的书卷章节（地图层按章节选真实耶路撒冷时代用，D-355）；界面层经 SeamlessAtlasEngine.setReadingChapter 写入 */
let current: { bookId: string; chapter: number } | null = null;

const listeners = new Set<() => void>();

export function setReadingChapter(bookId: string | null, chapter: number): void {
  const next = bookId ? { bookId, chapter } : null;
  if (next?.bookId === current?.bookId && next?.chapter === current?.chapter) return;
  current = next;
  listeners.forEach((fn) => fn());
}

/** 章节变化时回调（城市近景路线名过滤用，D-386）；返回取消函数 */
export function onReadingChapterChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getReadingChapter(): { bookId: string; chapter: number } | null {
  return current;
}
