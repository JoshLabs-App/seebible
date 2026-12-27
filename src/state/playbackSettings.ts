/**
 * 听读播放与经文显示偏好（全局唯一信号源 + 本机持久化）
 *
 * 收纳在右上角「设置」中：
 * - 播放速度（0.75x / 1.0x / 1.25x / 1.5x / 2.0x）
 * - 重复模式（连播下一章 / 单章循环 / 本章播完停）
 * - 经文字号档位（标准 / 大 / 特大）
 */

import { signal } from '@preact/signals';

export type PlaybackSpeed = 0.75 | 1 | 1.25 | 1.5 | 2;
export type PlaybackRepeatMode = 'next' | 'loop-chapter' | 'stop-chapter';
export type ScriptureFontScaleIndex = 0 | 1 | 2;

export const PLAYBACK_SPEED_OPTIONS: readonly PlaybackSpeed[] = [0.75, 1, 1.25, 1.5, 2];

/** 自动接下一章默认关闭，由读者自己打开（JOSHUA 2026-12-19，D-539） */
export const DEFAULT_REPEAT_MODE: PlaybackRepeatMode = 'stop-chapter';

const SPEED_KEY = 'seebible:playback-speed';
const REPEAT_KEY = 'seebible:playback-repeat';
const FONT_SCALE_KEY = 'seebible:scripture-font-scale';
const CAPTION_KEY = 'seebible:dock-caption';

function loadSpeed(): PlaybackSpeed {
  try {
    const n = Number(localStorage.getItem(SPEED_KEY));
    if (PLAYBACK_SPEED_OPTIONS.includes(n as PlaybackSpeed)) return n as PlaybackSpeed;
  } catch {
    /* ignore */
  }
  return 1;
}

function loadRepeat(): PlaybackRepeatMode {
  try {
    const v = localStorage.getItem(REPEAT_KEY);
    if (v === 'next' || v === 'loop-chapter' || v === 'stop-chapter') return v;
  } catch {
    /* ignore */
  }
  return DEFAULT_REPEAT_MODE;
}

function loadFontScale(): ScriptureFontScaleIndex {
  try {
    const n = Number(localStorage.getItem(FONT_SCALE_KEY));
    if (n === 0 || n === 1 || n === 2) return n;
  } catch {
    /* ignore */
  }
  return 0;
}

export const playbackSpeed = signal<PlaybackSpeed>(loadSpeed());
export const playbackRepeatMode = signal<PlaybackRepeatMode>(loadRepeat());
export const scriptureFontScaleIndex = signal<ScriptureFontScaleIndex>(loadFontScale());
export const dockCaptionEnabled = signal<boolean>((() => {
  try {
    return localStorage.getItem(CAPTION_KEY) !== '0';
  } catch {
    return true;
  }
})());

export function setDockCaptionEnabled(next: boolean): void {
  dockCaptionEnabled.value = next;
  try {
    localStorage.setItem(CAPTION_KEY, next ? '1' : '0');
  } catch {
    /* ignore */
  }
}

export function setPlaybackSpeed(next: PlaybackSpeed): void {
  playbackSpeed.value = next;
  try {
    localStorage.setItem(SPEED_KEY, String(next));
  } catch {
    /* ignore */
  }
}

export function setPlaybackRepeatMode(next: PlaybackRepeatMode): void {
  playbackRepeatMode.value = next;
  try {
    localStorage.setItem(REPEAT_KEY, next);
  } catch {
    /* ignore */
  }
}

export function setScriptureFontScaleIndex(next: ScriptureFontScaleIndex): void {
  scriptureFontScaleIndex.value = next;
  try {
    localStorage.setItem(FONT_SCALE_KEY, String(next));
  } catch {
    /* ignore */
  }
}
