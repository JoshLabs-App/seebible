/**
 * 场景声景轻量开关状态（零音频引擎与剧本依赖，供顶栏首帧渲染使用，D-343）
 */

import { signal } from '@preact/signals';

const STORAGE_KEY = 'seebible:soundscape:v1';

function readInitialEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export const soundscapeEnabled = signal<boolean>(readInitialEnabled());
export const activeSoundscapeLabel = signal<string>('圣地环境声景');

const listeners = new Set<(enabled: boolean) => void>();

export function registerSoundscapeEnabledListener(fn: (enabled: boolean) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function setSoundscapeEnabled(next: boolean): void {
  soundscapeEnabled.value = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
  } catch {
    // ignore storage quota errors
  }
  for (const fn of listeners) fn(next);
}

export function toggleSoundscapeEnabled(): boolean {
  const next = !soundscapeEnabled.value;
  setSoundscapeEnabled(next);
  return next;
}
