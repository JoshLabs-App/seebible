/**
 * 「读经」Tab 与地标卡「AskBible 读经」跳转状态管理
 */

import { useState } from 'preact/hooks';
import { toUsfmCode } from '../../utils/askbibleBridge';
import type { SeamlessTabId } from './SeamlessJourneyDock';

export interface AskBibleReadTarget {
  bookId: string;
  chapter: number;
}

export function useAskBibleReadTab(params: {
  embedMode: boolean;
  currentBookId: string;
  currentChapter: number;
  isPlaying: () => boolean;
  pausePlayback: () => void;
  setActiveTab: (tab: SeamlessTabId) => void;
  clearOverlays: () => void;
}) {
  const {
    embedMode,
    currentBookId,
    currentChapter,
    isPlaying,
    pausePlayback,
    setActiveTab,
    clearOverlays,
  } = params;

  const [mounted, setMounted] = useState(false);
  const [target, setTarget] = useState<AskBibleReadTarget | null>(null);

  const openAskBibleRead = (nextBookId?: string, nextChapter?: number) => {
    const resolvedBook = nextBookId || currentBookId;
    const resolvedCh =
      typeof nextChapter === 'number' && Number.isFinite(nextChapter) && nextChapter >= 1
        ? Math.floor(nextChapter)
        : currentChapter;

    clearOverlays();
    if (isPlaying()) pausePlayback();

    if (embedMode && typeof window !== 'undefined' && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'kandao:open-scripture',
          bookId: toUsfmCode(resolvedBook),
          chapter: resolvedCh,
        },
        '*',
      );
      return;
    }

    setTarget({ bookId: resolvedBook, chapter: resolvedCh });
    setMounted(true);
    setActiveTab('scripture');
  };

  const activateScriptureTab = () => {
    if (isPlaying()) pausePlayback();
    setTarget((prev) => prev ?? { bookId: currentBookId, chapter: currentChapter });
    setMounted(true);
  };

  return {
    askBibleMounted: mounted,
    askBibleTarget: target ?? { bookId: currentBookId, chapter: currentChapter },
    openAskBibleRead,
    activateScriptureTab,
  };
}
