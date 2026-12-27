/**
 * 连播下一章前的停留（D-539）：读完先停几秒，画面提示「下一章：某地」，再起飞。
 * 只有地图读经页挂了提示条时才停留；别处（独立创世页等）照旧直接接下一章。
 */
import { signal } from '@preact/signals';

export const NEXT_CHAPTER_HOLD_MS = 5000;

/** 正在等着去下一章（提示条据此显示） */
export const nextChapterPending = signal(false);

let prompters = 0;
let timer = 0;
let pendingGo: (() => void) | null = null;

/** 提示条挂载时登记，返回注销函数 */
export function registerNextChapterPrompter(): () => void {
  prompters++;
  return () => {
    prompters--;
    if (prompters <= 0) cancelNextChapterHold();
  };
}

export function holdThenNextChapter(go: () => void): void {
  cancelNextChapterHold();
  if (prompters <= 0) {
    go();
    return;
  }
  pendingGo = go;
  nextChapterPending.value = true;
  timer = window.setTimeout(goNextChapterNow, NEXT_CHAPTER_HOLD_MS);
}

/** 不等了，现在就去（读者在等待时又按了播放）；没有在等则返回 false */
export function goNextChapterNow(): boolean {
  const go = pendingGo;
  cancelNextChapterHold();
  go?.();
  return Boolean(go);
}

export function cancelNextChapterHold(): void {
  window.clearTimeout(timer);
  pendingGo = null;
  if (nextChapterPending.value) nextChapterPending.value = false;
}
