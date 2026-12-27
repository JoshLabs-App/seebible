import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import {
  ALL_BIBLE_LANDMARKS,
  onBibleRoutesReady,
  warmFullBibleRoutes,
  type BibleLandmarkSpec,
} from '../data/bibleAllRoutes';
import type { BibleBookSpec } from '../data/bibleBooks66';
import type { AskBibleVerseRow } from '../utils/askbibleBridge';
import { triggerHaptic } from '../utils/nativeBridge';
import { IosGroup, IosRow, IosSheet, IosSwitch } from './IosSheet';
import { SfIcon } from './SfIcons';

export type DrawerSnapMode = 'half' | 'full';

/**
 * 全文读经抽屉（舞台剧模式的「切到文字」一面）。
 * 书卷 / 章号 / 经文 / 听读状态都由外层统一持有，这里只负责显示与交互；
 * 播放控制只在主播放条 StagePlayBar（全应用唯一一套，D-313），抽屉不再放听读按钮，
 * 保证舞台字幕和全文永远指向同一章、同一节、同一路音频。
 */
interface ScriptureAtlasDrawerProps {
  open: boolean;
  snap: DrawerSnapMode;
  onChangeSnap: (next: DrawerSnapMode) => void;
  /** 收起全文，回到 3D 舞台 */
  onClose: () => void;
  book: BibleBookSpec;
  chapter: number;
  onSelectChapter: (bookId: string, chapter: number) => void;
  onStepChapter: (delta: number) => void;
  verses: AskBibleVerseRow[] | null;
  loading: boolean;
  loadFailed: boolean;
  /** 当前节（听读时来自音频进度，否则来自滑动位置） */
  activeVerse: number;
  /** 只读：主播放条是否在放（用于自动跟随滚动），抽屉本身不控制播放 */
  playing: boolean;
  /** 手动滑动经文停在了某一节 */
  onVerseScrolled: (verse: number) => void;
  /** 点了某一节（听读中即跳到该节） */
  onVersePicked: (verse: number) => void;
  followMap: boolean;
  onToggleFollowMap: () => void;
  onJumpToLandmark: (landmark: BibleLandmarkSpec) => void;
  /** 打开圣经目录选择弹出页（与舞台底栏共用同一个） */
  onOpenPicker: () => void;
}

interface PlaceMatcher {
  regex: RegExp;
  lookup: Map<string, BibleLandmarkSpec>;
}

let cachedMatcher: PlaceMatcher | null = null;

/**
 * 构建 111 处圣经地标的文内匹配索引（长名优先，避免短词误抢；地标库未预热前返回 null 防空正则死循环）
 */
function getPlaceMatcher(): PlaceMatcher | null {
  if (cachedMatcher) return cachedMatcher;
  if (ALL_BIBLE_LANDMARKS.length === 0) return null;
  const seen = new Map<string, BibleLandmarkSpec>();
  const addTerm = (raw: string, lm: BibleLandmarkSpec) => {
    const t = raw.trim();
    if (t.length < 2 || seen.has(t)) return;
    seen.set(t, lm);
  };
  for (const lm of ALL_BIBLE_LANDMARKS) {
    const clean = lm.name.split('·')[0].trim();
    addTerm(clean, lm);
    for (const part of clean.split(/[与和、·/\s]+/)) {
      if (part.length >= 2) addTerm(part, lm);
    }
  }
  const entries = Array.from(seen.entries())
    .sort((a, b) => b[0].length - a[0].length)
    .map(([term, landmark]) => ({ term, landmark }));
  if (entries.length === 0) return null;
  cachedMatcher = {
    regex: new RegExp(
      `(${entries.map((e) => e.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
      'g',
    ),
    lookup: new Map(entries.map((e) => [e.term, e.landmark])),
  };
  return cachedMatcher;
}

export function detectFirstLandmarkInText(text: string): BibleLandmarkSpec | null {
  const matcher = getPlaceMatcher();
  if (!matcher) return null;
  matcher.regex.lastIndex = 0;
  const match = matcher.regex.exec(text);
  if (match?.[1]) {
    const lm = matcher.lookup.get(match[1]);
    if (lm) return lm;
  }
  return null;
}

export function detectFirstLandmarkInVerses(verses: AskBibleVerseRow[]): BibleLandmarkSpec | null {
  for (const row of verses) {
    const lm = detectFirstLandmarkInText(row.text);
    if (lm) return lm;
  }
  return null;
}

export function renderVerseWithPlaces(
  text: string,
  onJump: (lm: BibleLandmarkSpec) => void,
): ComponentChildren {
  const matcher = getPlaceMatcher();
  if (!matcher) return text;
  const parts: ComponentChildren[] = [];
  let lastIdx = 0;
  matcher.regex.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = matcher.regex.exec(text)) !== null) {
    const term = m[1];
    const lm = matcher.lookup.get(term);
    if (!lm) continue;
    if (m.index > lastIdx) {
      parts.push(text.slice(lastIdx, m.index));
    }
    parts.push(
      <button
        key={`${m.index}-${term}`}
        type="button"
        className="scripture-place-link"
        title={`在 3D 地图中飞往「${lm.name}」`}
        onClick={() => {
          triggerHaptic('selection');
          onJump(lm);
        }}
      >
        {term}
      </button>,
    );
    lastIdx = m.index + term.length;
  }
  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }
  return parts.length > 0 ? parts : text;
}

export function ScriptureAtlasDrawer({
  open,
  snap,
  onChangeSnap,
  onClose,
  book,
  chapter,
  onSelectChapter,
  onStepChapter,
  verses,
  loading,
  loadFailed,
  activeVerse,
  playing,
  onVerseScrolled,
  onVersePicked,
  followMap,
  onToggleFollowMap,
  onJumpToLandmark,
  onOpenPicker,
}: ScriptureAtlasDrawerProps) {
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const autoScrollUntilRef = useRef<number>(0);
  const [, setRoutesTick] = useState(0);

  useEffect(() => {
    if (!open) return;
    void warmFullBibleRoutes();
    return onBibleRoutesReady(() => setRoutesTick((n) => n + 1));
  }, [open]);

  // 换章回到顶部
  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [book.id, chapter]);

  // 听读时全文跟着读到的那一节走（温和居中，不抢手）
  useEffect(() => {
    if (!open || !playing) return;
    const node = bodyRef.current?.querySelector<HTMLElement>(`[data-verse="${activeVerse}"]`);
    if (!node) return;
    autoScrollUntilRef.current = performance.now() + 900;
    node.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [open, playing, activeVerse]);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current !== null) window.clearTimeout(scrollTimerRef.current);
    };
  }, []);

  const handleBodyScroll = () => {
    if (playing || performance.now() < autoScrollUntilRef.current) return;
    if (!verses || verses.length === 0 || !bodyRef.current) return;
    if (scrollTimerRef.current !== null) window.clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = window.setTimeout(() => {
      const container = bodyRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const focusY = rect.top + rect.height * 0.32;
      const nodes = container.querySelectorAll<HTMLElement>('[data-verse]');
      let bestVerse = 1;
      let bestDist = Infinity;
      nodes.forEach((node) => {
        const nr = node.getBoundingClientRect();
        const dist = Math.abs(nr.top + nr.height * 0.4 - focusY);
        if (dist < bestDist) {
          bestDist = dist;
          const parsed = Number.parseInt(node.dataset.verse ?? '1', 10);
          if (Number.isInteger(parsed)) bestVerse = parsed;
        }
      });
      if (bestVerse !== activeVerse) onVerseScrolled(bestVerse);
    }, 120);
  };

  if (!open) return null;

  const handleStepChapter = (delta: number) => {
    triggerHaptic('selection');
    onStepChapter(delta);
  };

  return (
    <IosSheet
      inline
      className={`scripture-drawer is-${snap}`}
      title={`${book.name} · 第 ${chapter} 章`}
      subtitle={`${book.yearDisplay} · ${book.placeName}`}
      ariaLabel="逐卷逐章伴读与 3D 地图联动"
      doneLabel="完成"
      onClose={() => {
        triggerHaptic('light');
        onClose();
      }}
      onGrabberClick={() => {
        triggerHaptic('light');
        onChangeSnap(snap === 'half' ? 'full' : 'half');
      }}
      grabberAriaLabel={snap === 'half' ? '拉高至全屏读经' : '恢复半屏对读'}
      leadingAction={
        <button
          type="button"
          className="ios-navbar-back"
          onClick={() => {
            triggerHaptic('selection');
            onOpenPicker();
          }}
        >
          <SfIcon name="book-open" size={15} />
          <span>目录</span>
        </button>
      }
      bodyRef={bodyRef}
      onBodyScroll={handleBodyScroll}
      headerExtra={
        <div className="scripture-chapter-strip">
          <button
            type="button"
            className="scripture-step-btn"
            onClick={() => handleStepChapter(-1)}
            aria-label="上一章"
          >
            <SfIcon name="chevron-left" size={14} />
          </button>
          <div className="scripture-chapter-pills">
            {Array.from({ length: book.chapters }, (_, i) => i + 1).map((ch) => (
              <button
                key={ch}
                type="button"
                className={`scripture-ch-chip${ch === chapter ? ' is-active' : ''}`}
                onClick={() => {
                  triggerHaptic('selection');
                  onSelectChapter(book.id, ch);
                }}
              >
                {ch}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="scripture-step-btn"
            onClick={() => handleStepChapter(1)}
            aria-label="下一章"
          >
            <SfIcon name="chevron-right" size={14} />
          </button>
        </div>
      }
    >
      <IosGroup>
        <IosRow
          icon="compass"
          title="地图跟随章节"
          sub="点击经文高亮地名飞往对应圣地"
          trailing={
            <IosSwitch
              label="地图跟随章节"
              checked={followMap}
              onChange={() => {
                triggerHaptic('light');
                onToggleFollowMap();
              }}
            />
          }
        />
        <IosRow
          icon="mountain"
          title={snap === 'half' ? '展开全屏读经' : '恢复半屏看地图'}
          onClick={() => {
            triggerHaptic('light');
            onChangeSnap(snap === 'half' ? 'full' : 'half');
          }}
        />
      </IosGroup>

      <IosGroup footer="听读时全文会自动跟随朗读节位；点击任一经节可切换聚焦。">
        {loading && (
          <div className="scripture-state-tip">
            正在加载 {book.name} 第 {chapter} 章经文…
          </div>
        )}
        {!loading && loadFailed && (
          <div className="scripture-state-tip">
            未能在线读取本卷经文，请检查网络或稍后重试。
          </div>
        )}
        {!loading && verses && (
          <div className="scripture-verses-list">
            {verses.map((row) => (
              <p
                key={row.verse}
                data-verse={row.verse}
                className={`scripture-verse-row${row.verse === activeVerse ? ' is-active' : ''}`}
                onClick={() => {
                  if (row.verse !== activeVerse) onVersePicked(row.verse);
                }}
              >
                <span className="scripture-verse-num">{row.verse}</span>
                <span className="scripture-verse-text">
                  {renderVerseWithPlaces(row.text, onJumpToLandmark)}
                </span>
              </p>
            ))}
          </div>
        )}
      </IosGroup>

      <IosGroup>
        <IosRow icon="chevron-left" title="上一章" onClick={() => handleStepChapter(-1)} />
        <IosRow icon="chevron-right" title="下一章" onClick={() => handleStepChapter(1)} />
      </IosGroup>
    </IosSheet>
  );
}
