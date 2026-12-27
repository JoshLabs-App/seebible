/**
 * AskBible 统一通行证自动免登、今日读经计划与阅读进度云同步 Hook
 */

import { useEffect, useMemo, useState } from 'preact/hooks';
import type { BibleBookSpec } from '../../data/bibleBooks66';
import {
  computeTodayPlan,
  loadReadingPlan,
  saveReadingPlan,
  type ReadingPlanState,
} from '../../data/readingPlan';
import type {
  AskBibleAccountSession,
  AskBibleTodayPlan,
} from '../../utils/askbibleAuth';
import { toUsfmCode } from '../../utils/askbibleBridge';
import { AUTH_RETURN_EVENT } from '../../utils/authReturn';

const SESSION_KEY = 'askbible.web.member-session.v2';
const PENDING_KEY = 'askbible.web.pending-email-login.v1';
const PENDING_EVENT = 'seebible:pending-login';
type AuthMod = typeof import('../../utils/askbibleAuth');
let authModPromise: Promise<AuthMod> | null = null;
const loadAuthMod = (): Promise<AuthMod> => (authModPromise ??= import('../../utils/askbibleAuth'));

function readCachedAskBibleSession(): AskBibleAccountSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AskBibleAccountSession>;
    if (!parsed?.sessionToken || !parsed.user?.id || !parsed.user?.email) return null;
    const exp = Date.parse(parsed.expiresAt || '');
    if (Number.isFinite(exp) && exp <= Date.now()) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return {
      sessionToken: parsed.sessionToken,
      expiresAt: parsed.expiresAt || new Date(Date.now() + 365 * 86400_000).toISOString(),
      user: {
        id: parsed.user.id,
        email: parsed.user.email,
        name: parsed.user.name || parsed.user.email.split('@')[0] || parsed.user.email,
      },
    };
  } catch {
    return null;
  }
}

function scheduleAfterMapReady(fn: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  let fired = false;
  let probeTimer = 0;
  let fallbackTimer = 0;
  const run = () => {
    if (fired) return;
    fired = true;
    window.clearTimeout(probeTimer);
    window.clearTimeout(fallbackTimer);
    fn();
  };
  let extended = false;
  const attach = () => {
    if (fired) return;
    const map = (
      window as { __seebibleMap?: { loaded?: () => boolean; once?: (ev: string, cb: () => void) => void } }
    ).__seebibleMap;
    if (!map) {
      probeTimer = window.setTimeout(attach, 120);
      return;
    }
    if (!extended) {
      extended = true;
      window.clearTimeout(fallbackTimer);
      fallbackTimer = window.setTimeout(run, 8000);
    }
    if (map.loaded?.()) {
      run();
      return;
    }
    map.once?.('idle', run);
  };
  fallbackTimer = window.setTimeout(run, 2200);
  attach();
  return () => {
    fired = true;
    window.clearTimeout(probeTimer);
    window.clearTimeout(fallbackTimer);
  };
}

export function useAskBibleSync(book: BibleBookSpec, chapter: number) {
  const [accountSession, setAccountSession] = useState<AskBibleAccountSession | null>(() =>
    readCachedAskBibleSession(),
  );
  const [syncedTodayPlan, setSyncedTodayPlan] = useState<AskBibleTodayPlan | null>(null);
  const [readingPlan, setReadingPlan] = useState<ReadingPlanState>(() => loadReadingPlan());

  const completedChapters = useMemo(
    () => readingPlan.completedByBook[book.id] ?? [],
    [readingPlan.completedByBook, book.id],
  );
  const todayPlan = useMemo(
    () => computeTodayPlan(completedChapters, book.chapters, readingPlan.dailyCount),
    [completedChapters, book.chapters, readingPlan.dailyCount],
  );

  useEffect(() => {
    setReadingPlan((prev) => {
      const next: ReadingPlanState = {
        ...prev,
        bookId: book.id,
        currentChapterByBook: { ...prev.currentChapterByBook, [book.id]: chapter },
      };
      saveReadingPlan(next);
      return next;
    });
  }, [book.id, chapter]);

  useEffect(() => {
    let disposed = false;
    const runSso = () => {
      void loadAuthMod()
        .then((mod) => mod.syncAskBibleSsoSession().then(() => mod.readAskBibleSession()))
        .then((session) => {
          if (disposed) return;
          // 以本机存的会话为准对齐界面，避免「已经登录、界面却没切过来」
          setAccountSession((prev) =>
            prev?.sessionToken === session?.sessionToken && prev?.user.id === session?.user.id ? prev : session,
          );
        });
    };
    const cancelSso = scheduleAfterMapReady(runSso);
    // 票据只有 60 秒，带着票据打开时不等地图
    if (window.location.hash.includes('sso=')) runSso();

    let stopWatch = () => {};
    const watchPending = () => {
      try {
        if (!localStorage.getItem(PENDING_KEY)) return;
      } catch {
        return;
      }
      void import('../../utils/pendingEmailLogin').then((mod) => {
        if (disposed) return;
        stopWatch();
        stopWatch = mod.watchPendingEmailLogin((session) => setAccountSession(session));
      });
    };
    watchPending();

    const onFocus = () => runSso();
    const onVis = () => {
      if (document.visibilityState === 'visible') runSso();
    };
    const onMessage = (ev: MessageEvent) => {
      const origin = ev.origin || '';
      const trustedParent =
        origin === 'https://askbible.me' ||
        origin.endsWith('.askbible.me') ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('askbible') ||
        // iOS 壳从共享钥匙串把寻到的登录发给本页，来源是自己
        origin === 'seebible://app' ||
        origin.includes('androidplatform.net');
      if (!trustedParent) return;
      const data = ev.data as { type?: string; session?: AskBibleAccountSession | null } | null;
      if (data?.type === 'askbible:auth-sync') {
        const next = data.session?.sessionToken && data.session.user?.id ? data.session : null;
        void loadAuthMod().then((mod) => mod.saveAskBibleSession(next));
        setAccountSession(next);
      }
    };
    window.addEventListener('focus', onFocus);
    window.addEventListener(AUTH_RETURN_EVENT, runSso);
    window.addEventListener(PENDING_EVENT, watchPending);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('message', onMessage);
    return () => {
      disposed = true;
      cancelSso();
      stopWatch();
      window.removeEventListener('focus', onFocus);
      window.removeEventListener(AUTH_RETURN_EVENT, runSso);
      window.removeEventListener(PENDING_EVENT, watchPending);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('message', onMessage);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const token = accountSession?.sessionToken ?? null;
    const pullSync = () => {
      void loadAuthMod().then((mod) => mod.fetchAskBibleReadingSync(token).then((synced) => {
        if (cancelled || !synced) return;
        if (synced.todayPlan) {
          setSyncedTodayPlan(synced.todayPlan);
        }
        if (!token) return;
        setReadingPlan((prev) => {
          const merged: Record<string, number[]> = { ...prev.completedByBook };
          const localUnsynced: Array<{ bookId: string; chapter: number }> = [];
          for (const [bId, localList] of Object.entries(prev.completedByBook)) {
            const remoteSet = new Set(synced.completedByBook[bId] ?? []);
            for (const chNum of localList) {
              if (!remoteSet.has(chNum)) {
                localUnsynced.push({ bookId: bId, chapter: chNum });
              }
            }
          }
          for (const [bId, list] of Object.entries(synced.completedByBook)) {
            const set = new Set([...(merged[bId] ?? []), ...list]);
            merged[bId] = Array.from(set).sort((a, b) => a - b);
          }
          const next: ReadingPlanState = { ...prev, completedByBook: merged };
          saveReadingPlan(next);
          if (localUnsynced.length > 0 && localUnsynced.length <= 25) {
            void (async () => {
              let latestSummary = null;
              for (const item of localUnsynced) {
                latestSummary = await mod.completeAskBibleReadingChapter(
                  token,
                  item.bookId,
                  item.chapter,
                  false,
                );
              }
              if (!cancelled && latestSummary?.todayPlan) {
                setSyncedTodayPlan(latestSummary.todayPlan);
              }
            })();
          }
          return next;
        });
      }));
    };
    const cancelPull = scheduleAfterMapReady(pullSync);
    const onVis = () => {
      if (document.visibilityState === 'visible') pullSync();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      cancelPull();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [accountSession?.sessionToken]);

  const markChapterCompleted = (targetBookId: string, targetChapter: number) => {
    const usfm = toUsfmCode(targetBookId);
    setReadingPlan((prev) => {
      const existing = prev.completedByBook[targetBookId] ?? [];
      if (existing.includes(targetChapter)) return prev;
      const next: ReadingPlanState = {
        ...prev,
        completedByBook: {
          ...prev.completedByBook,
          [targetBookId]: [...existing, targetChapter].sort((a, b) => a - b),
        },
      };
      saveReadingPlan(next);
      return next;
    });
    setSyncedTodayPlan((prev) => {
      if (!prev) return prev;
      let changed = false;
      const nextItems = prev.items.map((it) => {
        if (
          !it.done &&
          it.bookId === usfm &&
          it.startChapter === targetChapter &&
          it.endChapter === targetChapter
        ) {
          changed = true;
          return { ...it, done: true };
        }
        return it;
      });
      if (!changed) return prev;
      return {
        ...prev,
        doneCount: nextItems.filter((i) => i.done).length,
        items: nextItems,
      };
    });
    if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
      try {
        window.parent.postMessage(
          { type: 'kandao:chapter-completed', bookId: usfm, chapter: targetChapter },
          '*',
        );
      } catch {
        // ignore cross-origin frame errors
      }
    }
    if (accountSession?.sessionToken) {
      const tk = accountSession.sessionToken;
      void loadAuthMod()
        .then((mod) => mod.completeAskBibleReadingChapter(tk, targetBookId, targetChapter))
        .then((updated) => {
          if (updated?.todayPlan) setSyncedTodayPlan(updated.todayPlan);
        });
    }
  };

  return {
    accountSession,
    setAccountSession,
    syncedTodayPlan,
    readingPlan,
    completedChapters,
    todayPlan,
    markChapterCompleted,
  };
}
