/**
 * 半屏全文场记条、旅程页底部进度卡片与四栏悬浮主导航
 */

import { SfIcon } from '../../components/SfIcons';
import type { BibleRouteSpec } from '../../data/bibleAllRoutes';
import type { BibleBookSpec } from '../../data/bibleBooks66';
import { triggerHaptic } from '../../utils/nativeBridge';

export type SeamlessTabId = 'journey' | 'read' | 'scripture' | 'bible' | 'museum' | 'explore';

interface SeamlessJourneyDockProps {
  activeTab: SeamlessTabId;
  showJourneyCard?: boolean;
  embedMode: boolean;
  embedBottomOffset?: number;
  isDarkStageBackdrop: boolean;
  showHalfCaption: boolean;
  cinemaCaption: { ref: string; place: string; note: string };
  selectedRoute: BibleRouteSpec | null;
  book: BibleBookSpec;
  completedCount: number;
  nextUnreadChapter: number;
  /** 地标资料卡或分镜卡正开着：让位，不叠在它上面 */
  cardOpen: boolean;
  onClearSelectedRoute: () => void;
  onGoToRead: () => void;
  onStartNextUnread: () => void;
  onSelectTab: (tab: SeamlessTabId) => void;
}

const TAB_ITEMS = [
  { id: 'journey', label: '路线', icon: 'map' },
  { id: 'read', label: '听看', icon: 'play-circle' },
  { id: 'scripture', label: '读经', icon: 'book-open' },
  { id: 'bible', label: '旅程', icon: 'lineage' },
  { id: 'museum', label: '博物馆', icon: 'museum' },
  { id: 'explore', label: '探索', icon: 'compass' },
] as const;

export function SeamlessJourneyDock({
  activeTab,
  showJourneyCard = true,
  embedMode,
  embedBottomOffset = 0,
  isDarkStageBackdrop,
  showHalfCaption,
  cinemaCaption,
  selectedRoute,
  book,
  completedCount,
  nextUnreadChapter,
  cardOpen,
  onClearSelectedRoute,
  onGoToRead,
  onStartNextUnread,
  onSelectTab,
}: SeamlessJourneyDockProps) {
  return (
    <>
      {showHalfCaption && (
        <div className="cinema-stage-caption" aria-live="polite">
          <span className="cinema-stage-ref">{cinemaCaption.ref}</span>
          <span className="cinema-stage-place">{cinemaCaption.place}</span>
          <span className="cinema-stage-note">{cinemaCaption.note}</span>
        </div>
      )}

      {activeTab === 'journey' && showJourneyCard && !cardOpen && (
        <section
          className="seamless-journey-dock"
          style={
            embedMode && embedBottomOffset > 0
              ? { bottom: `${embedBottomOffset + 10}px` }
              : undefined
          }
          aria-label="当前路线与读经进度"
        >
          <div className="seamless-journey-card">
            {selectedRoute ? (
              <>
                <div className="seamless-journey-meta">
                  <strong>{selectedRoute.label}</strong>
                  <span>
                    {selectedRoute.bookTag} · {selectedRoute.protagonist} · {selectedRoute.distanceKm}
                  </span>
                </div>
                <div className="seamless-journey-actions">
                  <button
                    type="button"
                    className="seamless-action-btn"
                    onClick={() => {
                      triggerHaptic('light');
                      onClearSelectedRoute();
                    }}
                  >
                    <span>全卷</span>
                  </button>
                  <button
                    type="button"
                    className="seamless-action-btn is-primary"
                    onClick={() => {
                      triggerHaptic('selection');
                      onGoToRead();
                    }}
                  >
                    <SfIcon name="play" size={14} />
                    <span>读经</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="seamless-journey-meta">
                  <strong>
                    {book.name}全卷路线 · 1–{book.chapters} 章
                  </strong>
                  <span>
                    起点第 1 章 · 已读 {completedCount}/{book.chapters} 章 · 点地图章号可直达
                  </span>
                </div>
                <button
                  type="button"
                  className="seamless-action-btn is-primary"
                  onClick={() => {
                    triggerHaptic('selection');
                    onStartNextUnread();
                  }}
                >
                  <SfIcon name="play" size={14} />
                  <span>开始第 {nextUnreadChapter} 章</span>
                </button>
              </>
            )}
          </div>
        </section>
      )}

      {!embedMode && (
        <nav
          className={`seamless-tabbar${isDarkStageBackdrop ? ' is-cosmic-stage' : ''}`}
          aria-label="主导航"
        >
          {TAB_ITEMS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`seamless-tabbar-item${activeTab === tab.id ? ' is-active' : ''}`}
              aria-current={activeTab === tab.id ? 'page' : undefined}
              aria-label={tab.label}
              title={tab.label}
              onClick={() => {
                triggerHaptic('selection');
                onSelectTab(tab.id);
              }}
            >
              <SfIcon name={tab.icon} size={27} filled />
            </button>
          ))}
        </nav>
      )}
    </>
  );
}
