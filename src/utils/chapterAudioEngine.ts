/**
 * 全应用唯一的整章音频（D-314）：只有一个 <audio> 元素。
 * 经典舞台（useChapterAudio）与无缝地图（useChapterPlayback）都向这里「借用」它；
 * 后借的一方会让前一方的监听器全部失效并暂停，保证任何时刻只有一个声音来源。
 */

export interface ChapterAudioLease {
  audio: HTMLAudioElement;
  /** 被别处借走或主动归还时触发 abort；监听器都挂在这个 signal 上 */
  signal: AbortSignal;
  release: () => void;
}

let element: HTMLAudioElement | null = null;
let current: AbortController | null = null;

export function claimChapterAudio(): ChapterAudioLease {
  if (!element) element = new Audio();
  const audio = element;
  if (current) {
    current.abort();
    audio.pause();
  }
  const ctl = new AbortController();
  current = ctl;
  return {
    audio,
    signal: ctl.signal,
    release: () => {
      if (current !== ctl) return;
      current = null;
      ctl.abort();
      audio.pause();
    },
  };
}

/** 只读取当前整章音频元素（进度条用），不借用、不打断播放 */
export function peekChapterAudio(): HTMLAudioElement | null {
  return element;
}
