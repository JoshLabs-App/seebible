import type { SeamlessBasemapStyle } from '../../engine/SeamlessAtlasEngine';
/**
 * 无缝 3D 圣经世界顶栏控制栏（听看页左上角书卷与章号胶囊、旅程页路线书卷条、声景开关与罗盘按钮）。
 */

import {
  activeSoundscapeLabel,
  soundscapeEnabled,
  toggleSoundscapeEnabled,
} from '../../audio/soundscapeState';
import { SfIcon } from '../../components/SfIcons';
import type { BibleRouteSpec } from '../../data/bibleAllRoutes';
import type { BibleBookSpec } from '../../data/bibleBooks66';
import type { ReadingPlanState } from '../../data/readingPlan';
import { triggerHaptic } from '../../utils/nativeBridge';
import type { SeamlessTabId } from './SeamlessJourneyDock';
import type { PlacePick } from './MapPlaceSearchPanel';
import { MapPlaceSearch } from './MapPlaceSearch';
import { JourneyBookMenu } from './JourneyBookMenu';
import { ChapterStageToggle } from './ChapterStageToggle';
import { stagePanelOpen, toggleStagePanel } from './stagePanelState';

interface SeamlessTopHeaderProps {
  activeTab: SeamlessTabId;
  journeyViewMode?: 'showcase' | 'atlas';
  isDarkStageBackdrop: boolean;
  book: BibleBookSpec;
  chapter: number;
  selectedRoute: BibleRouteSpec | null;
  readingPlan: ReadingPlanState;
  bearing: number;
  onOpenPicker: () => void;
  onClearSelectedRoute: () => void;
  onSelectChapter: (bookId: string, chapter: number) => void;
  onResetNorth: () => void;
  onSwitchJourneyViewMode?: (mode: 'showcase' | 'atlas') => void;
  basemapStyle: SeamlessBasemapStyle;
  onChangeBasemapStyle: (next: SeamlessBasemapStyle) => void;
  onOpenSettings: () => void;
  /** 地名搜索选中后：圣经地点飞过去并开地点卡，现代地名只飞过去 */
  onPickPlace: (pick: PlacePick) => void;
  /** 本章有分镜时显示「本章演出」入口 */
  hasStageActs?: boolean;
}

export function SeamlessTopHeader({
  activeTab,
  journeyViewMode = 'atlas',
  isDarkStageBackdrop,
  book,
  chapter,
  selectedRoute,
  readingPlan,
  bearing,
  onOpenPicker,
  onClearSelectedRoute,
  onSelectChapter,
  onResetNorth,
  onSwitchJourneyViewMode,
  basemapStyle,
  onChangeBasemapStyle,
  onOpenSettings,
  onPickPlace,
  hasStageActs = false,
}: SeamlessTopHeaderProps) {
  const stagePanel = { open: stagePanelOpen.value, toggle: toggleStagePanel };
  return (
    <>
      {activeTab !== 'explore' && activeTab !== 'scripture' && activeTab !== 'museum' && (
        <header className={`seamless-topbar${isDarkStageBackdrop ? ' is-cosmic-stage' : ''}`}>
          <div className="seamless-topbar-row">
            <div className="seamless-topbar-actions">
              {activeTab === 'read' && (
                <button
                  type="button"
                  className="seamless-read-chapter-pill"
                  aria-label={`${book.name} 第 ${chapter} 章，点按选择书卷与章`}
                  title="选择书卷与章"
                  onClick={() => {
                    triggerHaptic('selection');
                    onOpenPicker();
                  }}
                >
                  <span className="seamless-read-chapter-book">{book.name}</span>
                  <span className="seamless-read-chapter-num">第 {chapter} 章</span>
                  <SfIcon name="chevron-down" size={12} />
                </button>
              )}
              {activeTab === 'journey' && journeyViewMode === 'atlas' && (
                <div className="seamless-route-strip" role="tablist" aria-label="切换有分幕路线的书卷">
                  {onSwitchJourneyViewMode && (
                    <button
                      type="button"
                      className="seamless-pill-btn is-active-pill"
                      onClick={() => {
                        triggerHaptic('selection');
                        onSwitchJourneyViewMode('showcase');
                      }}
                    >
                      <SfIcon name="sparkles" size={12} />
                      <span>精选现场</span>
                    </button>
                  )}
                  <JourneyBookMenu
                    currentBookId={book.id}
                    currentBookName={book.name}
                    routeSelected={!!selectedRoute}
                    onPickBook={(id) => {
                      onClearSelectedRoute();
                      onSelectChapter(id, readingPlan.currentChapterByBook[id] ?? 1);
                    }}
                  />
                </div>
              )}
            </div>

            <div className="seamless-topbar-actions">
              {hasStageActs && (
                <ChapterStageToggle open={stagePanel.open} onToggle={stagePanel.toggle} />
              )}
              <MapPlaceSearch onPickPlace={onPickPlace} />
              <button
                type="button"
                className={`seamless-nav-icon${soundscapeEnabled.value ? ' is-sound-on' : ' is-sound-muted'}`}
                title={
                  soundscapeEnabled.value
                    ? `${activeSoundscapeLabel.value}（点击静音）`
                    : '场景声景已静音（点击开启）'
                }
                aria-label={
                  soundscapeEnabled.value
                    ? `关闭场景声景：${activeSoundscapeLabel.value}`
                    : '开启场景环境声景'
                }
                aria-pressed={soundscapeEnabled.value}
                onClick={() => {
                  triggerHaptic('selection');
                  toggleSoundscapeEnabled();
                }}
              >
                <SfIcon name={soundscapeEnabled.value ? 'volume' : 'volume-off'} size={18} />
              </button>
              {(!isDarkStageBackdrop || basemapStyle === 'satellite') && (
                <button
                  type="button"
                  className={`seamless-nav-icon${basemapStyle === 'satellite' ? ' is-tool-active' : ''}`}
                  title={basemapStyle === 'satellite' ? '卫星图（点击切回古沙盘）' : '古沙盘（点击切到卫星图）'}
                  aria-label={basemapStyle === 'satellite' ? '切回古沙盘' : '切到卫星图'}
                  aria-pressed={basemapStyle === 'satellite'}
                  onClick={() => {
                    triggerHaptic('selection');
                    onChangeBasemapStyle(basemapStyle === 'satellite' ? 'parchment' : 'satellite');
                  }}
                >
                  <SfIcon name={basemapStyle === 'satellite' ? 'globe' : 'mountain'} size={18} />
                </button>
              )}
              <button
                type="button"
                className="seamless-nav-icon"
                title="设置（播放速度、重复、字号）"
                aria-label="打开设置"
                onClick={() => {
                  triggerHaptic('selection');
                  onOpenSettings();
                }}
              >
                <SfIcon name="settings" size={18} />
              </button>
            </div>
          </div>

        </header>
      )}

      {activeTab === 'journey' && journeyViewMode === 'atlas' &&
        Math.abs((((bearing % 360) + 540) % 360) - 180) > 2.5 && (
          <button
            type="button"
            className="seamless-icon-btn seamless-compass-btn"
            title="重置正北方向"
            aria-label="重置正北方向"
            onClick={() => {
              triggerHaptic('light');
              onResetNorth();
            }}
          >
            <SfIcon name="compass" size={17} />
          </button>
        )}
    </>
  );
}
