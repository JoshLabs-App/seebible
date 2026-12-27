/**
 * 外壳播放坞到地图的书章同步判定（纯函数，便于单测）。
 * 规则：只有「外壳报的书章」与上次已应用的不同，才把地图拉过去；
 * 地图自己切书/切章/搜索选定（本地书章变化）时外壳报的还是旧的，不能被拉回去。
 */
export function decideShellSync(
  lastKey: string,
  shell: { active: boolean; bookId: string | null | undefined; chapter: number | null | undefined },
): { nextKey: string; apply: boolean } {
  if (!shell.active) return { nextKey: '', apply: false };
  if (!shell.bookId || !shell.chapter) return { nextKey: lastKey, apply: false };
  const key = `${shell.bookId}|${shell.chapter}`;
  return key === lastKey ? { nextKey: lastKey, apply: false } : { nextKey: key, apply: true };
}
