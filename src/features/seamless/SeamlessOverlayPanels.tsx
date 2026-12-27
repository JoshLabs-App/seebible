/**
 * 按需动态 import() 懒加载的二级抽屉、人物卡片、探索页与目录弹窗聚合层
 */

import { useEffect } from 'preact/hooks';
import type { DrawerSnapMode } from '../../components/ScriptureAtlasDrawer';
import { APOSTLES_ALBUM_ID, setApostleMission } from '../../state/apostleMission';
import { clearLinkedPages, linkedPages } from '../../state/linkedPages';
import type { ThematicOverlayState } from '../../engine/seamless/thematicOverlayTypes';
import type { Museum3DFocusRequest } from '../../data/archaeology/museumSiteCameras';
import type { BookBeats } from '../../data/beats/types';
import type { BibleEraId, BibleLandmarkSpec, BibleRouteSpec } from '../../data/bibleAllRoutes';
import type { BibleBookSpec } from '../../data/bibleBooks66';
import type { AskBibleAccountSession, AskBibleTodayPlan } from '../../utils/askbibleAuth';
import type { AskBibleVerseRow } from '../../utils/askbibleBridge';
import type { AskBibleReadTarget } from './useAskBibleReadTab';
import { useLazyComponent, type BeatActorVisual } from './seamlessHelpers';
import { setMuseumFocusActive } from '../../engine/seamless/museumFocusState';
import type { SeamlessTabId } from './SeamlessJourneyDock';

import type { useRouteComparison } from './useRouteComparison';

interface SeamlessOverlayPanelsProps {
  activeTab: SeamlessTabId;
  embedMode: boolean;
  book: BibleBookSpec;
  chapter: number;
  verses: AskBibleVerseRow[] | null;
  versesLoading: boolean;
  versesFailed: boolean;
  currentVerse: number;
  playing: boolean;
  followMap: boolean;
  scriptureOpen: boolean;
  scriptureSnap: DrawerSnapMode;
  pickerOpen: boolean;
  loginOpen: boolean;
  settingsOpen: boolean;
  labelScaleIndex: number;
  thematicOverlays: ThematicOverlayState;
  personKey: string | null;
  bookBeats: BookBeats | null;
  beatActors: BeatActorVisual[];
  chapterActors: BeatActorVisual[];
  selectedRouteIds: readonly string[];
  accountSession: AskBibleAccountSession | null;
  completedCount: number;
  syncedTodayPlan: AskBibleTodayPlan | null;
  askBibleMounted: boolean;
  askBibleTarget: AskBibleReadTarget;
  todayPlanSummary: { dayIndex: number; doneCount: number; chaptersLength: number; nextUnread: number };
  onChangeSnap: (next: DrawerSnapMode) => void;
  onCloseScripture: () => void;
  onSelectChapter: (bookId: string, chapter: number) => void;
  onStepChapter: (delta: number) => void;
  onVerseScrolled: (verse: number) => void;
  onVersePicked: (verse: number) => void;
  onToggleFollowMap: () => void;
  onJumpToLandmark: (lm: BibleLandmarkSpec) => void;
  onOpenPicker: () => void;
  onClosePicker: () => void;
  onOpenLogin: () => void;
  onCloseLogin: () => void;
  onCloseSettings: () => void;
  onChangeLabelScaleIndex: (next: number) => void;
  onChangeThematicOverlays: (next: ThematicOverlayState) => void;
  onChangeSession: (s: AskBibleAccountSession | null) => void;
  onClosePerson: () => void;
  onJumpPersonVerse: (nextChapter: number, verse: number, nextBookId?: string) => void;
  onGoToRead: () => void;
  onEnterDeepSpace?: () => void;
  onBackToLegacy: () => void;
  onSelectTodayPlanChapter: (bookId: string, chapter: number) => void;
  onSelectJourneyToRead: (route: BibleRouteSpec, bookId: string, chapter: number) => void;
  compare: Pick<ReturnType<typeof useRouteComparison>, 'toggleCompareRoute' | 'applyComparePreset' | 'fitCompareOnMap' | 'clearCompareRoutes'>;
  onCloseCatalog: () => void;
  onJumpTodayPlanDefault: () => void;
  onFilterEraRoute?: (eraId: BibleEraId, routeId: string) => void;
  onOpenSpecialChapter?: (specialId: string) => void;
  museumFocus: Museum3DFocusRequest | null;
  museumCityId?: string;
  /** 指定的展馆已经打开，清掉，下次点博物馆页签回首页（D-524） */
  onMuseumTargetOpened: () => void;
  /** 从地图卡「去博物馆看完整资料」进来时要定位的展品（D-382） */
  museumCardId?: string;
  onOpenMuseum: () => void;
  /** 从人物卡 / 文物页去博物馆定位某件展品（D-523） */
  onOpenMuseumCard: (cityId: string, cardId: string) => void;
  /** 关掉地图上的浮卡（从叠着的人物卡跳去读经文时用） */
  onCloseMapCards: () => void;
  /** 切到路线页（十二支派「分地旅程」卡只在路线页显示） */
  onOpenJourney?: () => void;
  onCloseMuseum: () => void;
  onFocusMuseumSiteIn3D: (req: Museum3DFocusRequest) => void;
  onShowMuseumLandmark: (landmarkId: string) => void;
  onCloseMuseumFocus: () => void;
  onReopenMuseumCity: (cityId: string) => void;
}

export function SeamlessOverlayPanels(props: SeamlessOverlayPanelsProps) {
  const {
    activeTab,
    embedMode,
    book,
    chapter,
    verses,
    versesLoading,
    versesFailed,
    currentVerse,
    playing,
    followMap,
    scriptureOpen,
    scriptureSnap,
    pickerOpen,
    loginOpen,
    settingsOpen,
    labelScaleIndex,
    personKey,
    bookBeats,
    beatActors,
    chapterActors,
    selectedRouteIds,
    accountSession,
    completedCount,
    syncedTodayPlan,
    askBibleMounted,
    askBibleTarget,
  } = props;

  // 十二使徒专辑「在地图上看传道区域」：聚焦条显示哪位使徒，地图就画哪位的区域；离开地图或关掉聚焦条即清掉
  const apostleFocusId =
    props.museumFocus?.cityId === APOSTLES_ALBUM_ID && activeTab !== 'museum' ? props.museumFocus.cardId : null;
  useEffect(() => {
    setApostleMission(apostleFocusId);
  }, [apostleFocusId]);
  useEffect(() => () => setApostleMission(null), []);

  // 博物馆 3D 聚焦期间隐藏沿途无名村落，只留锚点实景与博物馆主模型（JOSHUA 2026-12-15）
  useEffect(() => {
    setMuseumFocusActive(props.museumFocus !== null);
    return () => setMuseumFocusActive(false);
  }, [props.museumFocus]);

  const shouldMountAskBible = askBibleMounted || activeTab === 'scripture';
  const AskBibleReadTabComp = useLazyComponent(shouldMountAskBible, () =>
    import('./AskBibleReadTabView').then((m) => m.AskBibleReadTabView),
  );

  const ExplorePageComp = useLazyComponent(activeTab === 'explore', () =>
    import('../../components/ExplorePageView').then((m) => m.ExplorePageView),
  );
  const JourneyCatalogComp = useLazyComponent(activeTab === 'bible', () =>
    import('../../components/JourneyCatalogDrawer').then((m) => m.JourneyCatalogDrawer),
  );
  const BookPickerComp = useLazyComponent(pickerOpen, () =>
    import('../../components/BookChapterPicker').then((m) => m.BookChapterPicker),
  );
  const LoginSheetComp = useLazyComponent(loginOpen, () =>
    import('../../components/AskBibleLoginSheet').then((m) => m.AskBibleLoginSheet),
  );
  const SettingsSheetComp = useLazyComponent(settingsOpen, () =>
    import('./SeamlessSettingsSheet').then((m) => m.SeamlessSettingsSheet),
  );
  const ScriptureDrawerComp = useLazyComponent(scriptureOpen, () =>
    import('../../components/ScriptureAtlasDrawer').then((m) => m.ScriptureAtlasDrawer),
  );
  const StagePersonCardComp = useLazyComponent(Boolean(personKey && bookBeats), () =>
    import('../../components/StagePersonCard').then((m) => m.StagePersonCard),
  );
  const BibleMuseumComp = useLazyComponent(activeTab === 'museum', () =>
    import('./MuseumHome').then((m) => m.MuseumHome),
  );
  const MuseumFocusBarComp = useLazyComponent(
    Boolean(props.museumFocus && activeTab === 'journey'),
    () => import('./MuseumSiteFocusBar').then((m) => m.MuseumSiteFocusBar),
  );
  // 人物与文物互相点开的页面栈（D-523）；换底栏页签就收掉
  const LinkedPagesComp = useLazyComponent(linkedPages.value.length > 0, () =>
    import('./LinkedPagesHost').then((m) => m.LinkedPagesHost),
  );
  useEffect(() => clearLinkedPages, [activeTab]);
  const showTribes = props.thematicOverlays.tribes && (activeTab === 'journey' || activeTab === 'read');
  const TribesControlsComp = useLazyComponent(showTribes, () =>
    import('./TribesAtlasControls').then((m) => m.TribesAtlasControls),
  );

  return (
    <>
      {ScriptureDrawerComp && (
        <ScriptureDrawerComp
          open={scriptureOpen}
          snap={scriptureSnap}
          onChangeSnap={props.onChangeSnap}
          onClose={props.onCloseScripture}
          book={book}
          chapter={chapter}
          onSelectChapter={props.onSelectChapter}
          onStepChapter={props.onStepChapter}
          verses={verses}
          loading={versesLoading}
          loadFailed={versesFailed}
          activeVerse={currentVerse}
          playing={playing}
          onVerseScrolled={props.onVerseScrolled}
          onVersePicked={props.onVersePicked}
          followMap={followMap}
          onToggleFollowMap={props.onToggleFollowMap}
          onJumpToLandmark={props.onJumpToLandmark}
          onOpenPicker={props.onOpenPicker}
        />
      )}

      {personKey && bookBeats && StagePersonCardComp && (
        <StagePersonCardComp
          personKey={personKey}
          bookId={book.id}
          bookBeats={bookBeats}
          bookName={book.name}
          refPrefix={book.shortName}
          spriteUrl={
            (beatActors.find((a) => a.key === personKey) ??
              chapterActors.find((a) => a.key === personKey))?.spriteUrl
          }
          genericLook={
            (beatActors.find((a) => a.key === personKey) ??
              chapterActors.find((a) => a.key === personKey))?.generic ?? false
          }
          onJump={props.onJumpPersonVerse}
          onClose={props.onClosePerson}
        />
      )}

      {linkedPages.value.length > 0 && LinkedPagesComp && (
        <LinkedPagesComp
          onJumpVerse={(nextBookId, nextChapter, verse) => {
            clearLinkedPages();
            props.onCloseMapCards();
            props.onGoToRead();
            props.onJumpPersonVerse(nextChapter, verse, nextBookId);
          }}
          inMuseum={activeTab === 'museum'}
          onOpenMuseumCard={(cityId, cardId) => {
            clearLinkedPages();
            props.onClosePerson();
            props.onOpenMuseumCard(cityId, cardId);
          }}
        />
      )}

      {activeTab === 'explore' && ExplorePageComp && (
        <ExplorePageComp
          accountSession={accountSession}
          onOpenLogin={props.onOpenLogin}
          bookId={book.id}
          bookName={book.name}
          chapter={chapter}
          completedCount={completedCount}
          totalChapters={book.chapters}
          syncedTodayPlan={syncedTodayPlan}
          onSelectPlanChapter={props.onSelectTodayPlanChapter}
          onOpenPicker={props.onOpenPicker}
          onGoToRead={props.onGoToRead}
          onEnterDeepSpace={props.onEnterDeepSpace}
          onBackToLegacy={props.onBackToLegacy}
          onOpenSpecialChapter={props.onOpenSpecialChapter}
          onOpenMuseum={props.onOpenMuseum}
        />
      )}

      {pickerOpen && BookPickerComp && (
        <BookPickerComp
          currentBookId={book.id}
          currentChapter={chapter}
          onPick={(nextBookId, nextChapter) => {
            props.onSelectChapter(nextBookId, nextChapter);
            props.onClosePicker();
          }}
          onClose={props.onClosePicker}
        />
      )}

      {settingsOpen && SettingsSheetComp && (
        <SettingsSheetComp
          embedMode={embedMode}
          labelScaleIndex={labelScaleIndex}
          onChangeLabelScaleIndex={props.onChangeLabelScaleIndex}
          thematicOverlays={props.thematicOverlays}
          onChangeThematicOverlays={props.onChangeThematicOverlays}
          onClose={props.onCloseSettings}
        />
      )}

      {loginOpen && LoginSheetComp && (
        <LoginSheetComp
          session={accountSession}
          onChangeSession={props.onChangeSession}
          onClose={props.onCloseLogin}
        />
      )}

      {JourneyCatalogComp && (
        <JourneyCatalogComp
          open={activeTab === 'bible'}
          selectedRouteIds={selectedRouteIds}
          onSelectJourneyToRead={props.onSelectJourneyToRead}
          onToggleCompareRoute={props.compare.toggleCompareRoute}
          onApplyComparePreset={props.compare.applyComparePreset}
          onFitCompareOnMap={props.compare.fitCompareOnMap}
          onClearCompareRoutes={props.compare.clearCompareRoutes}
          onOpenBookPicker={props.onOpenPicker}
          onClose={props.onCloseCatalog}
        />
      )}

      {shouldMountAskBible && AskBibleReadTabComp && (
        <AskBibleReadTabComp
          visible={activeTab === 'scripture'}
          bookId={askBibleTarget.bookId}
          chapter={askBibleTarget.chapter}
          mapPlaying={playing}
          onBackToStage={props.onGoToRead}
        />
      )}

      {activeTab === 'museum' && BibleMuseumComp && (
        <div className="museum-modal-overlay" role="region" aria-label="圣经博物馆">
          <BibleMuseumComp
            targetCityId={props.museumCityId}
            targetCardId={props.museumCardId}
            onTargetOpened={props.onMuseumTargetOpened}
            onEnterDeepSpace={props.onEnterDeepSpace}
            onShowLandmark={props.onShowMuseumLandmark}
            onFocusSiteIn3D={props.onFocusMuseumSiteIn3D}
            onReadSiteScripture={(nextBookId, nextChapter) => {
              props.onCloseMuseum();
              props.onSelectChapter(nextBookId, nextChapter);
              props.onGoToRead();
            }}
          />
        </div>
      )}

      {showTribes && TribesControlsComp && (
        <TribesControlsComp
          onJourneyTab={activeTab === 'journey'}
          onOpenJourneyTab={props.onOpenJourney}
          onReadScripture={(nextBookId, nextChapter) => {
            props.onSelectChapter(nextBookId, nextChapter);
            props.onGoToRead();
          }}
        />
      )}

      {activeTab === 'journey' && props.museumFocus && MuseumFocusBarComp && (
        <MuseumFocusBarComp
          focus={props.museumFocus}
          onSelectFocus={props.onFocusMuseumSiteIn3D}
          onBackToMuseum={props.onReopenMuseumCity}
          onReadScripture={(nextBookId, nextChapter) => {
            props.onCloseMuseumFocus();
            props.onSelectChapter(nextBookId, nextChapter);
            props.onGoToRead();
          }}
          onClose={props.onCloseMuseumFocus}
        />
      )}
    </>
  );
}
