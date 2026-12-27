/**
 * 按卷资产目录与章节场景索引加载器（纯数据层，避免全量下载 192KB+ 总目录及无场景章 404）。
 */
import { fetchPackJson } from '../../utils/assetUrl';
import type {
  AssetCatalog,
  AssetCatalogIndex,
  ChapterSceneSpec,
  ScenesIndex,
} from './types';

let scenesIndexPromise: Promise<ScenesIndex | null> | null = null;
let catalogIndexPromise: Promise<AssetCatalogIndex | null> | null = null;

export function loadScenesIndex(): Promise<ScenesIndex | null> {
  if (!scenesIndexPromise) {
    scenesIndexPromise = fetchPackJson<ScenesIndex>('/data/scenes/index.json').catch(() => null);
  }
  return scenesIndexPromise;
}

export async function hasChapterScene(bookId: string, chapter: number): Promise<boolean> {
  const idx = await loadScenesIndex();
  const list = idx?.books?.[bookId];
  return Array.isArray(list) && list.includes(chapter);
}

export async function loadChapterSceneSpec(
  bookId: string,
  chapter: number,
): Promise<ChapterSceneSpec | null> {
  try {
    return await fetchPackJson<ChapterSceneSpec>(`/data/scenes/${bookId}/${chapter}.json`);
  } catch {
    return null;
  }
}

export function loadCatalogIndex(): Promise<AssetCatalogIndex | null> {
  if (!catalogIndexPromise) {
    catalogIndexPromise = fetchPackJson<AssetCatalogIndex>('/assetlib/catalog-index.json').catch(
      () => null,
    );
  }
  return catalogIndexPromise;
}

export async function loadBookAssetCatalog(bookId: string): Promise<AssetCatalog> {
  const idx = await loadCatalogIndex();
  const entry = idx?.books?.[bookId];
  if (entry?.url) {
    try {
      return await fetchPackJson<AssetCatalog>(entry.url);
    } catch {
      // 分卷缺失或失败时回退总目录
    }
  }
  return fetchPackJson<AssetCatalog>(idx?.fallbackUrl || '/assetlib/catalog.json');
}
