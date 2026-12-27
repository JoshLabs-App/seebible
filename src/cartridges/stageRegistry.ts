/**
 * 舞台剧第一档精品卡带注册表（按需动态懒加载版）
 * - 不再静态打包 10 份 ChapterCartridge（节省 ~3,100 行首包代码）；
 * - 同步提供 hasStageCartridge / getStageCartridge（命中缓存），异步提供 loadStageCartridge。
 */

import { getCachedCartridge, loadCartridge } from './loadCartridge';
import type { ChapterCartridge, SceneId } from './types';

const STAGE_SCENE_MAP: Record<string, SceneId> = {
  'gen:22': 'moriah',
  'gen:27': 'ch27',
  'gen:33': 'ch33',
  'exod:19': 'exodus',
  '1kgs:18': 'carmel',
  '1kgs:8': 'kingdom',
  'mark:4': 'galilee',
  'luke:24': 'calvary',
  'acts:17': 'athens',
  'rev:1': 'patmos',
};

export function getStageSceneId(bookId: string, chapter: number): SceneId | null {
  return STAGE_SCENE_MAP[`${bookId}:${chapter}`] ?? null;
}

export function hasStageCartridge(bookId: string, chapter: number): boolean {
  return Boolean(getStageSceneId(bookId, chapter));
}

export function getStageCartridge(bookId: string, chapter: number): ChapterCartridge | null {
  const sceneId = getStageSceneId(bookId, chapter);
  return sceneId ? getCachedCartridge(sceneId) : null;
}

export async function loadStageCartridge(
  bookId: string,
  chapter: number,
): Promise<ChapterCartridge | null> {
  const sceneId = getStageSceneId(bookId, chapter);
  if (!sceneId) return null;
  return loadCartridge(sceneId);
}
