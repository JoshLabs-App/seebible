import type { ChapterCartridge, SceneId } from '../../cartridges/types';
import { SfIcon } from '../../components/SfIcons';
import type { BibleWorldScene } from '../../engine/BibleWorldScene';
import { appLocale, i18n, setAppLocale } from '../../i18n';
import {
  activeCartridge,
  architectureLabOpen,
  architectureLabTab,
  bibleBooksPanelOpen,
  charactersDrawerOpen,
  cosmicRailExpanded,
  cosmicScaleLevel,
  currentAct,
  dragControlMode,
  historyPanelOpen,
  isGenesisPanoramaMode,
  pendingSeamlessZoom,
  seamlessAtlasOpen,
  selectedBibleBookId,
  sheetSnap,
  themeMode,
} from '../../state/worldSignals';
import { RAIL_SPACE_ENTRY_LEVEL } from '../../data/scaleRulerSpec';
import { armJourney, cosmicDetailsOpen, flyCosmicTo, requestJourney } from '../../state/cosmicJourney';
import { buildAskBibleReadUrl, findBookSpec } from '../../utils/askbibleBridge';
import { triggerHaptic } from '../../utils/nativeBridge';
import { COSMIC_TIERS, SCENE_NAV_IDS } from './shellConstants';
import { StagePinsLayer } from './StagePinsLayer';
import '../../styles/shell/cosmic-hud.css';

export interface SandtableStageHudProps {
  cartridge: ChapterCartridge;
  hideTopHud: boolean;
  embed: boolean;
  fromAskBible: boolean;
  returnUrl: string | null;
  deepLinkBookId: string | null;
  deepLinkLang: 'zh-CN' | 'zh-TW' | 'en';
  activeDeepLinkChapter: number | null;
  isDeepSpaceMode: boolean;
  isInfinityMode: boolean;
  isBibleAtlasMode: boolean;
  isGenesisAtlasMode: boolean;
  getWorld: () => BibleWorldScene | null;
  onEnterScene: (sceneId: SceneId) => void;
  onJumpGenesisAll: () => void;
  onJumpToVerse: (verseNum: number) => void;
  onFlyToLandmark: (landmarkId: string) => void;
  onSyncBibleAtlas: () => void;
  onToggleBooksPanel: () => void;
  onToggleCharactersDrawer: () => void;
  onToggleHistoryPanel: () => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
}

export function SandtableStageHud({
  cartridge,
  hideTopHud,
  embed,
  fromAskBible,
  returnUrl,
  deepLinkBookId,
  deepLinkLang,
  activeDeepLinkChapter,
  isDeepSpaceMode,
  isInfinityMode,
  isBibleAtlasMode,
  isGenesisAtlasMode,
  getWorld,
  onEnterScene,
  onJumpGenesisAll,
  onJumpToVerse,
  onFlyToLandmark,
  onSyncBibleAtlas,
  onToggleBooksPanel,
  onToggleCharactersDrawer,
  onToggleHistoryPanel,
  onToggleTheme,
  onOpenSettings,
}: SandtableStageHudProps) {
  const act = currentAct.value;
  const msg = i18n.value;
  // 太空段手动模式默认只留画面与一节经文：顶栏工具收进「资料」，点一下才出（事项 216 第二轮）
  const detailsOpen = cosmicDetailsOpen.value;
  const showTools = !isDeepSpaceMode || detailsOpen;

  return (
    <>
      <StagePinsLayer
        cartridge={cartridge}
        isGenesisAtlasMode={isGenesisAtlasMode}
        getWorld={getWorld}
        onFlyToLandmark={onFlyToLandmark}
        onSyncBibleAtlas={onSyncBibleAtlas}
      />

      {!hideTopHud && (
        <header className={`top-hud${isDeepSpaceMode || isBibleAtlasMode ? ' is-space-mode' : ''}`}>
          <div className="hud-left-cluster">
            {fromAskBible && !embed && (
              <button
                type="button"
                className="hud-back-askbible"
                title={msg.header.backToAskBibleTitle}
                onClick={() => {
                  if (returnUrl) {
                    window.location.href = returnUrl;
                    return;
                  }
                  const targetBook = selectedBibleBookId.value ?? deepLinkBookId ?? cartridge.bookId;
                  const targetCh = activeDeepLinkChapter ?? cartridge.chapter;
                  const targetLang = appLocale.value === 'en' ? 'en' : deepLinkLang;
                  window.location.href = buildAskBibleReadUrl(targetBook, targetCh, targetLang);
                }}
              >
                <SfIcon name="chevron-left" size={14} />
                <span>{msg.header.backToAskBible}</span>
              </button>
            )}
            {isDeepSpaceMode ? (
              <button
                type="button"
                className="hud-brand-pill is-action"
                title={msg.cosmic.playTourTitle}
                aria-label={`${msg.header.deepSpaceTour}：${msg.cosmic.playTourTitle}`}
                onClick={() => {
                  triggerHaptic('light');
                  requestJourney(true);
                }}
              >
                <span className="hud-book-tag">{msg.brand.short}</span>
                <SfIcon name="play" size={10} />
                <span className="hud-chapter-title">
                  {isInfinityMode ? msg.header.deepSpaceInfinity : msg.header.deepSpaceTour}
                </span>
              </button>
            ) : (
            <div className="hud-brand-pill">
              <span className="hud-book-tag">{msg.brand.short}</span>
              <span className="hud-chapter-title">
                {isBibleAtlasMode
                    ? (() => {
                        const activeBook = findBookSpec(selectedBibleBookId.value);
                        if (activeBook) {
                          const chSuffix = activeDeepLinkChapter
                            ? ` ${msg.common.chapterUnit(activeDeepLinkChapter)}`
                            : '';
                          return `${activeBook.name}${chSuffix} · ${activeBook.placeName}`;
                        }
                        return msg.header.bibleAtlasTitle;
                      })()
                    : isGenesisAtlasMode
                      ? msg.header.genesisAtlasTitle
                      : `${cartridge.bookName} ${msg.common.chapterUnit(cartridge.chapter)}`}
              </span>
            </div>
            )}
          </div>

          <div className="hud-actions">
            {showTools && (
            <>
            <button
              type="button"
              className={`hud-books-trigger hud-desktop-only${charactersDrawerOpen.value ? ' is-active' : ''}`}
              title={msg.header.charactersTitle}
              onClick={onToggleCharactersDrawer}
            >
              <SfIcon name="compass" size={14} />
              <span className="hud-trigger-label">{msg.header.characters}</span>
            </button>
            <button
              type="button"
              className={`hud-books-trigger hud-desktop-only${bibleBooksPanelOpen.value ? ' is-active' : ''}`}
              title={msg.header.books66Title}
              onClick={onToggleBooksPanel}
            >
              <SfIcon name="book-open" size={14} />
              <span className="hud-trigger-label">{msg.header.books66}</span>
            </button>
            <button
              type="button"
              className={`hud-books-trigger hud-desktop-only${seamlessAtlasOpen.value ? ' is-active' : ''}`}
              title={msg.header.seamlessGlobeTitle}
              onClick={() => {
                triggerHaptic('selection');
                seamlessAtlasOpen.value = true;
              }}
            >
              <SfIcon name="globe" size={14} />
              <span className="hud-trigger-label">{msg.header.seamlessGlobe}</span>
            </button>
            <button
              type="button"
              className={`hud-books-trigger hud-desktop-only${architectureLabOpen.value ? ' is-active' : ''}`}
              title={msg.header.architectureLabTitle}
              onClick={() => {
                architectureLabTab.value = 'scale';
                architectureLabOpen.value = true;
              }}
            >
              <SfIcon name="mountain" size={14} />
              <span className="hud-trigger-label">{msg.header.architectureLab}</span>
            </button>
            <button
              type="button"
              className={`hud-books-trigger hud-desktop-only${historyPanelOpen.value ? ' is-active' : ''}`}
              title={msg.header.historyElevationTitle}
              onClick={onToggleHistoryPanel}
            >
              <SfIcon name="lineage" size={14} />
              <span className="hud-trigger-label">{msg.header.historyElevation}</span>
            </button>
            {!isDeepSpaceMode && !isBibleAtlasMode && (
              <div
                className="drag-mode-toggle hud-desktop-only"
                role="group"
                aria-label={msg.header.dragModeAria}
                title={msg.header.dragModeTitle}
              >
                <button
                  type="button"
                  className={`drag-mode-btn${dragControlMode.value === 'pan' ? ' is-active' : ''}`}
                  onClick={() => {
                    dragControlMode.value = 'pan';
                    getWorld()?.setPreferredDragMode('pan');
                  }}
                >
                  {msg.header.pan}
                </button>
                <button
                  type="button"
                  className={`drag-mode-btn${dragControlMode.value === 'orbit' ? ' is-active' : ''}`}
                  onClick={() => {
                    dragControlMode.value = 'orbit';
                    getWorld()?.setPreferredDragMode('orbit');
                  }}
                >
                  <SfIcon name="compass" size={12} />
                  <span>{msg.header.orbit}</span>
                </button>
              </div>
            )}
            <button
              type="button"
              className="icon-btn hud-desktop-only"
              title={msg.header.rotateOrbitTitle}
              aria-label={msg.header.rotateOrbitTitle}
              onClick={() => getWorld()?.rotateOrbitBy(0.52)}
            >
              <SfIcon name="compass" size={18} />
            </button>
            <button
              type="button"
              className="icon-btn hud-desktop-only"
              title={msg.header.toggleThemeTitle}
              aria-label={msg.header.toggleThemeTitle}
              onClick={onToggleTheme}
            >
              <SfIcon name={themeMode.value === 'light' ? 'moon' : 'sun'} size={18} />
            </button>
            <button
              type="button"
              className="icon-btn hud-lang-btn hud-desktop-only"
              title={appLocale.value === 'en' ? '切换至简体中文' : 'Switch to English'}
              aria-label={appLocale.value === 'en' ? '切换至简体中文' : 'Switch to English'}
              onClick={() => {
                triggerHaptic('selection');
                setAppLocale(appLocale.value === 'en' ? 'zh-CN' : 'en');
              }}
            >
              {appLocale.value === 'en' ? '中' : 'EN'}
            </button>
            <button
              type="button"
              className="icon-btn hud-desktop-only"
              title={msg.header.openSettingsTitle}
              aria-label={msg.header.openSettingsTitle}
              onClick={onOpenSettings}
            >
              <SfIcon name="settings" size={16} />
            </button>
            </>
            )}
            {isDeepSpaceMode && (
              <button
                type="button"
                className={`hud-books-trigger hud-details-toggle${detailsOpen ? ' is-active' : ''}`}
                title={detailsOpen ? msg.cosmic.detailsCloseTitle : msg.cosmic.detailsOpenTitle}
                aria-label={detailsOpen ? msg.cosmic.detailsCloseTitle : msg.cosmic.detailsOpenTitle}
                aria-pressed={detailsOpen}
                onClick={() => {
                  triggerHaptic('selection');
                  cosmicDetailsOpen.value = !detailsOpen;
                }}
              >
                <SfIcon name={detailsOpen ? 'xmark' : 'text-lines'} size={13} />
                <span className="hud-trigger-label">{detailsOpen ? msg.cosmic.collapse : msg.cosmic.details}</span>
              </button>
            )}
          </div>
        </header>
      )}

      {!hideTopHud && !isDeepSpaceMode && !isGenesisAtlasMode && !isBibleAtlasMode && (
        <nav className="acts-strip" aria-label={msg.header.scenesNavAria}>
          <button
            type="button"
            className="act-chip is-return-globe"
            onClick={() => {
              triggerHaptic('light');
              const [lat, lon] = cartridge.returnLatLon;
              sheetSnap.value = 'peek';
              getWorld()?.setBottomSheetRatio(0.13);
              getWorld()?.flyToGlobeLatLon(lat, lon, 0.28);
            }}
            title={msg.header.fullAtlasTitle}
          >
            <SfIcon name="globe" size={11} />
            <span>{msg.header.fullAtlasBtn}</span>
          </button>
          {SCENE_NAV_IDS.map((scId) => (
            <button
              key={scId}
              type="button"
              className={`act-chip is-scene-tab${cartridge.sceneId === scId ? ' is-current-scene' : ''}`}
              onClick={() => onEnterScene(scId)}
            >
              {msg.scenes[scId]}
            </button>
          ))}
          {cartridge.acts.map((item) => {
            const active = item.id === act.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`act-chip${active ? ' is-active' : ''}`}
                onClick={() => {
                  triggerHaptic('selection');
                  onJumpToVerse(item.startVerse);
                  if (sheetSnap.value === 'full') {
                    sheetSnap.value = 'half';
                    getWorld()?.setBottomSheetRatio(0.42);
                  }
                }}
              >
                {item.index + 1}. {item.shortLabel}
              </button>
            );
          })}
        </nav>
      )}

      <button
        type="button"
        className={`cosmic-rail-toggle${isDeepSpaceMode ? ' is-space-mode' : ''}${cosmicRailExpanded.value ? ' is-open' : ''}`}
        aria-label={msg.cosmic.toggleRailAria}
        onClick={() => {
          triggerHaptic('selection');
          cosmicRailExpanded.value = !cosmicRailExpanded.value;
        }}
      >
        <SfIcon name="globe" size={13} />
        <span>
          {cosmicRailExpanded.value
            ? msg.cosmic.collapse
            : (() => {
                const lv = cosmicScaleLevel.value;
                if (lv < 0.055 && !isGenesisPanoramaMode.value) {
                  const sid = cartridge.sceneId;
                  return sid in msg.scenes
                    ? msg.scenes[sid as keyof typeof msg.scenes]
                    : msg.cosmic.tiers.local;
                }
                if (lv < 0.055) return msg.cosmic.tiers.genesis_all;
                if (lv < 0.74) return msg.cosmic.tiers.middle_east;
                if (lv < 1.24) return msg.cosmic.tiers.world_map;
                if (lv < 1.95) return msg.cosmic.tiers.earth;
                if (lv < 2.95) return msg.cosmic.tiers.solar;
                if (lv < 3.95) return msg.cosmic.tiers.galaxy;
                if (lv < 6.4) return msg.cosmic.tiers.multigalaxy;
                return msg.cosmic.tiers.abyss;
              })()}
        </span>
      </button>

      <aside
        className={`cosmic-scale-rail${isDeepSpaceMode ? ' is-space-mode' : ''}${cosmicRailExpanded.value ? ' is-mobile-open' : ''}`}
        aria-label={msg.cosmic.railAria}
      >
        <button
          type="button"
          className="voyage-play-btn"
          title={msg.cosmic.playTourTitle}
          onClick={() => {
            // 巡礼 = 新的一镜到底长镜头：先飞到地球进太空，界面层挂上后自动起飞
            triggerHaptic('light');
            if (sheetSnap.value === 'full') {
              sheetSnap.value = 'peek';
              getWorld()?.setBottomSheetRatio(0.13);
            }
            if (isDeepSpaceMode) {
              requestJourney(true);
              return;
            }
            armJourney(true);
            getWorld()?.setCosmicLevel(RAIL_SPACE_ENTRY_LEVEL, false);
          }}
        >
          <SfIcon name="play" size={11} />
          <span>{msg.cosmic.playTour}</span>
        </button>

        <button
          type="button"
          className="scale-step-btn"
          title={msg.cosmic.zoomInTitle}
          aria-label={msg.cosmic.zoomInTitle}
          onClick={() => {
            triggerHaptic('selection');
            getWorld()?.stepZoom('in');
          }}
        >
          <SfIcon name="plus" size={13} />
        </button>

        <div className="scale-tier-list">
          {COSMIC_TIERS.map((tier, idx) => {
            const lv = cosmicScaleLevel.value;
            const isMacro = isGenesisPanoramaMode.value;
            const isCurrent =
              (idx === 0 && lv < 0.055 && !isMacro) ||
              (idx === 1 && lv < 0.055 && isMacro) ||
              (idx === 2 && lv >= 0.055 && lv < 0.74) ||
              (idx === 3 && lv >= 0.74 && lv < 1.24) ||
              (idx === 4 && lv >= 1.24 && lv < 1.95) ||
              (idx === 5 && lv >= 1.95 && lv < 2.95) ||
              (idx === 6 && lv >= 2.95 && lv < 3.95) ||
              (idx === 7 && lv >= 3.95 && lv < 6.4) ||
              (idx === 8 && lv >= 6.4);
            return (
              <button
                key={tier.id}
                type="button"
                className={`scale-tier-btn${isCurrent ? ' is-active' : ''}`}
                onClick={() => {
                  triggerHaptic('selection');
                  cosmicRailExpanded.value = false;
                  if (tier.id === 'local') {
                    if (isDeepSpaceMode) {
                      pendingSeamlessZoom.value = { zoom: 14.2, pitch: 62, resumeFocus: true };
                      seamlessAtlasOpen.value = true;
                    } else {
                      onEnterScene(activeCartridge.value.sceneId);
                    }
                  } else if (tier.id === 'genesis_all') {
                    if (isDeepSpaceMode) {
                      pendingSeamlessZoom.value = { zoom: 4.6, pitch: 18 };
                      seamlessAtlasOpen.value = true;
                    } else {
                      onJumpGenesisAll();
                    }
                  } else if (isDeepSpaceMode && tier.level < 1.24) {
                    pendingSeamlessZoom.value = {
                      zoom: tier.level < 0.74 ? 5.2 : 1.6,
                      pitch: tier.level < 0.74 ? 22 : 4,
                    };
                    seamlessAtlasOpen.value = true;
                  } else {
                    if (sheetSnap.value === 'full' || tier.level >= 6.4) {
                      sheetSnap.value = 'peek';
                      getWorld()?.setBottomSheetRatio(0.13);
                    }
                    flyCosmicTo(getWorld(), tier.level);
                  }
                }}
              >
                {tier.id === 'local'
                  ? cartridge.sceneId in msg.scenes
                    ? msg.scenes[cartridge.sceneId as keyof typeof msg.scenes]
                    : msg.cosmic.tiers.local
                  : msg.cosmic.tiers[tier.id]}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="scale-step-btn"
          title={msg.cosmic.zoomOutTitle}
          aria-label={msg.cosmic.zoomOutTitle}
          onClick={() => {
            triggerHaptic('selection');
            getWorld()?.stepZoom('out');
          }}
        >
          <SfIcon name="minus" size={13} />
        </button>
      </aside>
    </>
  );
}
