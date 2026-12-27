/**
 * 全圣经 32 条路线（创世记至启示录含保罗四次旅行）与同时期世界主要文明对照地图浮层（BibleAtlasHud）
 *
 * 严格践行「化在地图上」极简透明图册美学：
 * 1. 顶部极简单行时代筛选条：全部时代 / 创世列祖 / 出埃及 / 王国被掳 / 耶稣生平 / 保罗旅行 + 同期世界文明开关；
 * 2. 左侧无框透明海面印刻图例（零厚重底框与白卡片）：列出当前时代路线 + 3–6 处同时期世界文明（中国/印度/希腊/罗马/埃及/波斯等），点击任意文明即沿 4K 地球飞抵对照；
 * 3. 左下透明无框铭文注脚：选中任意路线、圣经城邑或世界同期文明时，柔和印刻和合本经文、经停城邑链或圣经年代对照。
 */

import type { ArchaeologicalCertainty, SceneId } from '../cartridges/types';
import type { MonumentInspectData } from '../state/worldSignals';
import { LANDMARK_SCENE_MAP } from '../engine/cosmic/MiddleEastAtlasSystem';
import {
  ALL_BIBLE_ROUTES,
  BIBLE_ERAS,
  BIBLE_LANDMARK_BY_ID,
  BIBLE_ROUTE_BY_ID,
  getRoutesForEra,
  type BibleEraId,
  type BibleLandmarkSpec,
  type BibleRouteSpec,
} from '../data/bibleAllRoutes';
import {
  WORLD_CIVILIZATIONS,
  getCivilizationsForEra,
  type WorldCivilizationSpot,
} from '../data/worldCivilizations';
import {
  BIBLE_BOOK_BY_ID,
  BIBLE_BOOKS_66,
  type BibleBookSpec,
} from '../data/bibleBooks66';
import type { BibleBookSortMode } from '../state/worldSignals';
import type { ThematicLayerFlags } from '../engine/cosmic/ThematicMapOverlay';
import {
  getSpriteUrlForBibleLandmark,
  getSpriteUrlForCivilization,
} from '../data/worldMonumentAssets';
import { BibleBookNoteCard } from './BibleBooksDrawer';
import { i18n, pickLocaleText } from '../i18n';
import { useRef, useState } from 'preact/hooks';
import { useDismissOnOutsideTap } from '../hooks/useDismissOnOutsideTap';
import { IosGroup, IosRow, IosSegmented, IosSheet, IosSwitch } from './IosSheet';
import { SfIcon } from './SfIcons';

interface BibleAtlasHudProps {
  visible: boolean;
  activeEra: BibleEraId | 'all';
  activeRouteId: string | null;
  selectedLandmarkId: string | null;
  selectedCivId: string | null;
  selectedBookId: string | null;
  bookSortMode: BibleBookSortMode;
  booksPanelOpen: boolean;
  showAllRoutes: boolean;
  showCivilizations: boolean;
  thematicLayers: ThematicLayerFlags;
  legendOpen: boolean;
  onSelectEra: (era: BibleEraId | 'all') => void;
  onSelectRoute: (route: BibleRouteSpec | null) => void;
  onSelectLandmark: (spot: BibleLandmarkSpec | null) => void;
  onSelectCivilization: (civ: WorldCivilizationSpot | null) => void;
  onSelectBook: (book: BibleBookSpec | null) => void;
  onToggleBooksPanel: () => void;
  onToggleShowAllRoutes: () => void;
  onToggleCivilizations: () => void;
  onToggleThematicLayer: (key: keyof ThematicLayerFlags) => void;
  onToggleLegend: () => void;
  onReturnToGenesis: () => void;
  onEnter3dScene: (sceneId: SceneId) => void;
  onInspectMonument: (data: MonumentInspectData) => void;
}

const CERTAINTY_META: Record<ArchaeologicalCertainty, { label: string; cls: string }> = {
  certain: { label: '考古确凿', cls: 'cert-certain' },
  mainstream: { label: '主流拟定', cls: 'cert-mainstream' },
  debated: { label: '两说并陈', cls: 'cert-debated' },
};

const ERA_TONE_CLASS: Record<BibleEraId, string> = {
  before_creation: 'tone-joseph',
  genesis: 'tone-abraham',
  exodus_conquest: 'tone-esau',
  kingdom_exile: 'tone-primeval',
  gospels: 'tone-jacob',
  acts_paul: 'tone-joseph',
  revelation: 'tone-abraham',
};

const CIV_BY_ID = new Map<string, WorldCivilizationSpot>(
  WORLD_CIVILIZATIONS.map((c) => [c.id, c]),
);

function shortCityName(name: string): string {
  return name.split(' · ')[0].split('（')[0];
}

export function BibleAtlasHud({
  visible,
  activeEra,
  activeRouteId,
  selectedLandmarkId,
  selectedCivId,
  selectedBookId,
  bookSortMode,
  booksPanelOpen,
  showAllRoutes,
  showCivilizations,
  thematicLayers,
  legendOpen,
  onSelectEra,
  onSelectRoute,
  onSelectLandmark,
  onSelectCivilization,
  onSelectBook,
  onToggleBooksPanel,
  onToggleShowAllRoutes,
  onToggleCivilizations,
  onToggleThematicLayer,
  onToggleLegend,
  onReturnToGenesis,
  onEnter3dScene,
  onInspectMonument,
}: BibleAtlasHudProps) {
  const civNoteRef = useRef<HTMLElement | null>(null);
  const landmarkNoteRef = useRef<HTMLElement | null>(null);

  const activeRoute = activeRouteId ? BIBLE_ROUTE_BY_ID.get(activeRouteId) ?? null : null;
  const selectedLandmark = selectedLandmarkId
    ? BIBLE_LANDMARK_BY_ID.get(selectedLandmarkId) ?? null
    : null;
  const selectedCiv = selectedCivId ? CIV_BY_ID.get(selectedCivId) ?? null : null;
  const selectedBook = selectedBookId ? BIBLE_BOOK_BY_ID.get(selectedBookId) ?? null : null;

  const ignoreOutside =
    '.pins-layer button, .bible-era-strip, .bible-timeline-dock, .bible-books-drawer';
  useDismissOnOutsideTap(civNoteRef, visible && Boolean(selectedCiv), () => onSelectCivilization(null), {
    ignoreSelector: ignoreOutside,
  });
  useDismissOnOutsideTap(
    landmarkNoteRef,
    visible && !selectedCiv && Boolean(selectedLandmark),
    () => onSelectLandmark(null),
    { ignoreSelector: ignoreOutside },
  );

  if (!visible) return null;

  const eraRoutes = getRoutesForEra(activeEra);
  const shownRoutes =
    activeEra === 'all' && !showAllRoutes
      ? eraRoutes.filter((r) => r.isPrimaryTrunk)
      : eraRoutes;
  const eraCivs = getCivilizationsForEra(activeEra);
  const eraBooksCount =
    activeEra === 'all'
      ? BIBLE_BOOKS_66.length
      : BIBLE_BOOKS_66.filter((b) => b.eraId === activeEra).length;

  const activeEraMeta =
    activeEra === 'all' ? null : BIBLE_ERAS.find((e) => e.id === activeEra) ?? null;
  const msg = i18n.value;

  return (
    <>
      {/* 顶部单行圣经七大时代与同期文明开关（创世之前至新约完成） */}
      <nav className="bible-era-strip" aria-label={msg.hud.erasTitle}>
        <button
          type="button"
          className={`bible-era-chip${activeEra === 'all' ? ' is-active' : ''}`}
          onClick={() => onSelectEra('all')}
        >
          <span>{pickLocaleText('All', '全史')}</span>
          <span className="era-count">({ALL_BIBLE_ROUTES.length})</span>
        </button>
        {BIBLE_ERAS.map((era) => {
          const count = getRoutesForEra(era.id).length;
          return (
            <button
              key={era.id}
              type="button"
              className={`bible-era-chip${activeEra === era.id ? ' is-active' : ''}`}
              onClick={() => onSelectEra(era.id)}
            >
              <span className={`era-mini-dot ${ERA_TONE_CLASS[era.id]}`} aria-hidden="true" />
              <span>{era.shortLabel}</span>
              {count > 0 && <span className="era-count">({count})</span>}
            </button>
          );
        })}
        <button
          type="button"
          className={`bible-era-chip is-books-trigger${booksPanelOpen ? ' is-active' : ''}`}
          onClick={onToggleBooksPanel}
          title={msg.header.books66Title}
        >
          <SfIcon name="book-open" size={11} />
          <span>{pickLocaleText('Books', '书卷找图')}</span>
          <span className="era-count">({BIBLE_BOOKS_66.length})</span>
        </button>
        <button
          type="button"
          className={`bible-era-chip is-civ-toggle${showCivilizations ? ' is-on' : ''}`}
          onClick={onToggleCivilizations}
          title={msg.hud.worldCivToggle}
        >
          <SfIcon name="globe" size={11} />
          <span>{msg.hud.worldCivToggle}</span>
        </button>
        <button
          type="button"
          className={`bible-era-chip is-civ-toggle${thematicLayers.tribes ? ' is-on' : ''}`}
          onClick={() => onToggleThematicLayer('tribes')}
          title={msg.hud.thematicTribes}
        >
          <span>{msg.hud.thematicTribes}</span>
        </button>
        <button
          type="button"
          className={`bible-era-chip is-civ-toggle${thematicLayers.refuge ? ' is-on' : ''}`}
          onClick={() => onToggleThematicLayer('refuge')}
          title={msg.hud.thematicRefuge}
        >
          <span>{msg.hud.thematicRefuge}</span>
        </button>
        <button
          type="button"
          className={`bible-era-chip is-civ-toggle${thematicLayers.roads ? ' is-on' : ''}`}
          onClick={() => onToggleThematicLayer('roads')}
          title={msg.hud.thematicRoads}
        >
          <span>{msg.hud.thematicRoads}</span>
        </button>
        <button
          type="button"
          className={`bible-era-chip${legendOpen ? ' is-on' : ''}`}
          onClick={onToggleLegend}
        >
          <SfIcon name="lineage" size={11} />
          <span>{legendOpen ? pickLocaleText('Hide List', '收起列表') : msg.hud.routesTitle}</span>
        </button>
      </nav>

      {/* 圣经路线、同时期文明与专题图层原生抽屉 */}
      {legendOpen && (
        <IosSheet
          dockSide="left"
          darkSurface
          title={
            activeEra === 'all'
              ? '圣经路线与图层'
              : (BIBLE_ERAS.find((e) => e.id === activeEra)?.label ?? '路线列表')
          }
          subtitle={
            activeEra === 'all'
              ? `显示 ${shownRoutes.length}/${ALL_BIBLE_ROUTES.length} 条 · 同时期文明对照`
              : `${eraRoutes.length} 条路线`
          }
          ariaLabel="全圣经路线与同时期文明图例"
          doneLabel="完成"
          onClose={onToggleLegend}
          headerExtra={
            activeEra === 'all' ? (
              <IosSegmented<'trunk' | 'all'>
                label="路线显示范围"
                value={showAllRoutes ? 'all' : 'trunk'}
                options={[
                  { value: 'trunk', label: '精选主干' },
                  { value: 'all', label: `全部 ${ALL_BIBLE_ROUTES.length}` },
                ]}
                onChange={(next) => {
                  if ((next === 'all') !== showAllRoutes) onToggleShowAllRoutes();
                }}
              />
            ) : undefined
          }
        >
          <IosGroup header={<span>地图对照与专题图层</span>}>
            <IosRow
              icon="globe"
              title={msg.hud.worldCivToggle}
              trailing={
                <IosSwitch
                  label={msg.hud.worldCivToggle}
                  checked={showCivilizations}
                  onChange={onToggleCivilizations}
                />
              }
            />
            <IosRow
              title={msg.hud.thematicTribes}
              trailing={
                <IosSwitch
                  label={msg.hud.thematicTribes}
                  checked={thematicLayers.tribes}
                  onChange={() => onToggleThematicLayer('tribes')}
                />
              }
            />
            <IosRow
              title={msg.hud.thematicRefuge}
              trailing={
                <IosSwitch
                  label={msg.hud.thematicRefuge}
                  checked={thematicLayers.refuge}
                  onChange={() => onToggleThematicLayer('refuge')}
                />
              }
            />
            <IosRow
              title={msg.hud.thematicRoads}
              trailing={
                <IosSwitch
                  label={msg.hud.thematicRoads}
                  checked={thematicLayers.roads}
                  onChange={() => onToggleThematicLayer('roads')}
                />
              }
            />
          </IosGroup>

          <IosGroup
            header={
              <>
                <span>圣经历史路线</span>
                <span>{shownRoutes.length} 条</span>
              </>
            }
          >
            {shownRoutes.map((route) => {
              const isSel = activeRouteId === route.id;
              return (
                <IosRow
                  key={route.id}
                  selected={isSel}
                  leading={
                    <span
                      className={`legend-swatch ${ERA_TONE_CLASS[route.eraId]}${route.isMaritime ? ' is-maritime' : ''}`}
                      aria-hidden="true"
                    />
                  }
                  title={route.shortLabel}
                  sub={`第 ${String(route.order).padStart(2, '0')} 程`}
                  value={route.bookTag}
                  onClick={() => {
                    onSelectBook(null);
                    onSelectRoute(isSel ? null : route);
                    if (typeof window !== 'undefined' && window.innerWidth < 820) {
                      onToggleLegend();
                    }
                  }}
                />
              );
            })}
          </IosGroup>

          {showCivilizations && eraCivs.length > 0 && (
            <IosGroup
              header={
                <>
                  <span>同时期世界文明对照</span>
                  <span>{eraCivs.length} 处</span>
                </>
              }
            >
              {eraCivs.slice(0, activeEra === 'all' ? 6 : 8).map((civ) => {
                const isSel = selectedCivId === civ.id;
                return (
                  <IosRow
                    key={civ.id}
                    selected={isSel}
                    leading={<span className="civ-diamond" aria-hidden="true" />}
                    title={`${civ.civilization.split(' · ')[0]} · ${civ.landmarkName}`}
                    value={civ.yearSpan}
                    onClick={() => {
                      onSelectCivilization(isSel ? null : civ);
                      if (typeof window !== 'undefined' && window.innerWidth < 820) {
                        onToggleLegend();
                      }
                    }}
                  />
                );
              })}
            </IosGroup>
          )}
        </IosSheet>
      )}

      {/* 左下悬浮详情注脚：支持点击高清建筑大图鉴赏与一键潜入 3D 实景 */}
      {selectedCiv ? (() => {
        const spriteUrl = getSpriteUrlForCivilization(selectedCiv.id);
        const civSceneId = selectedCiv.id === 'civ_greece_parthenon' ? 'athens' : undefined;
        const openCivInspect = () => {
          if (!spriteUrl) return;
          onInspectMonument({
            title: `${selectedCiv.architectureName}（${selectedCiv.landmarkName}）`,
            subtitle: `${selectedCiv.civilization} · ${selectedCiv.yearSpan}`,
            spriteUrl,
            syncNote: `圣经年代对照：${selectedCiv.bibleSyncNote}`,
            detail: `${selectedCiv.architectureNote} ${selectedCiv.historySummary}`,
            sceneId: civSceneId,
          });
        };
        return (
          <aside
            ref={civNoteRef}
            className={`bible-atlas-note is-civ-note${booksPanelOpen ? ' is-beside-drawer' : ''}`}
            aria-label="同时期世界文明建筑与历史对照"
          >
            <div className="bible-note-layout">
              {spriteUrl && (
                <button
                  type="button"
                  className="bible-note-monument-btn"
                  onClick={openCivInspect}
                  title="点击放大近赏高清建筑细节"
                >
                  <img
                    className="bible-note-monument-thumb"
                    src={spriteUrl}
                    alt={selectedCiv.architectureName}
                  />
                  <span className="bible-note-zoom-tag">放大近看</span>
                </button>
              )}
              <div className="bible-note-col">
                <div className="bible-note-head">
                  <span className="civ-history-badge">同期世界史</span>
                  <strong className="civ-note-title">
                    {selectedCiv.civilization} · {selectedCiv.landmarkName}
                  </strong>
                  <span className="bible-note-tag">{selectedCiv.yearSpan}</span>
                  {civSceneId && (
                    <button
                      type="button"
                      className="bible-enter-3d-btn"
                      onClick={() => onEnter3dScene(civSceneId)}
                    >
                      <SfIcon name="sparkles" size={10} />
                      <span>进入雅典 3D</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="bible-note-close"
                    onClick={() => onSelectCivilization(null)}
                  >
                    收起
                  </button>
                </div>
                <p className="bible-note-sync">圣经年代对照：{selectedCiv.bibleSyncNote}</p>
                <p className="bible-note-body">
                  <strong>代表建筑（{selectedCiv.architectureName}）：</strong>
                  {selectedCiv.architectureNote}
                </p>
                <p className="bible-note-body">
                  <strong>同期史实：</strong>
                  {selectedCiv.historySummary}
                </p>
              </div>
            </div>
          </aside>
        );
      })() : selectedLandmark ? (() => {
        const spriteUrl = getSpriteUrlForBibleLandmark(selectedLandmark.id);
        const sceneId = LANDMARK_SCENE_MAP[selectedLandmark.id];
        const openLmInspect = () => {
          if (!spriteUrl) return;
          onInspectMonument({
            title: selectedLandmark.name,
            subtitle: `${selectedLandmark.ancientRegion} · ${selectedLandmark.bookTag}`,
            spriteUrl,
            syncNote: selectedLandmark.scriptureKey,
            detail: selectedLandmark.summary,
            sceneId,
          });
        };
        return (
          <aside
            ref={landmarkNoteRef}
            className={`bible-atlas-note${booksPanelOpen ? ' is-beside-drawer' : ''}`}
            aria-label="圣经地标经文与考古考据"
          >
            <div className="bible-note-layout">
              {spriteUrl && (
                <button
                  type="button"
                  className="bible-note-monument-btn"
                  onClick={openLmInspect}
                  title="点击放大近赏高清建筑细节"
                >
                  <img
                    className="bible-note-monument-thumb"
                    src={spriteUrl}
                    alt={selectedLandmark.name}
                  />
                  <span className="bible-note-zoom-tag">放大近看</span>
                </button>
              )}
              <div className="bible-note-col">
                <div className="bible-note-head">
                  <span className="bible-scripture-badge">
                    <SfIcon name="book-open" size={10} />
                    <span>圣经现场</span>
                  </span>
                  <strong>{selectedLandmark.name}</strong>
                  <span className="bible-note-tag">
                    {selectedLandmark.ancientRegion} · {selectedLandmark.bookTag}
                  </span>
                  <span
                    className={`certainty-badge ${CERTAINTY_META[selectedLandmark.certainty].cls}`}
                  >
                    {CERTAINTY_META[selectedLandmark.certainty].label}
                  </span>
                  {sceneId && (
                    <button
                      type="button"
                      className="bible-enter-3d-btn"
                      onClick={() => onEnter3dScene(sceneId)}
                    >
                      <SfIcon name="sparkles" size={10} />
                      <span>进入 3D 实景</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="bible-note-close"
                    onClick={() => onSelectLandmark(null)}
                  >
                    收起
                  </button>
                </div>
                <p className="bible-note-quote">{selectedLandmark.scriptureKey}</p>
                <p className="bible-note-body">{selectedLandmark.summary}</p>
              </div>
            </div>
          </aside>
        );
      })() : selectedBook ? (
        <BibleBookNoteCard
          book={selectedBook}
          sortMode={bookSortMode}
          activeRouteId={activeRouteId}
          drawerOpen={booksPanelOpen}
          onSelectBook={(b) => onSelectBook(b)}
          onSelectRoute={(r) => onSelectRoute(r)}
          onSelectLandmark={(sp) => onSelectLandmark(sp)}
          onEnter3dScene={onEnter3dScene}
          onReturnToGenesis={onReturnToGenesis}
          onOpenDrawer={onToggleBooksPanel}
          onClose={() => onSelectBook(null)}
        />
      ) : activeRoute ? (
        <RouteNoteCard
          key={activeRoute.id}
          route={activeRoute}
          besideDrawer={booksPanelOpen}
          onClose={() => onSelectRoute(null)}
          onSelectLandmark={onSelectLandmark}
        />
      ) : null}

      {/* 底部从「创世之前」到「新约完成」7 大历史线与专属场景直达面板 */}
      <nav className="bible-timeline-dock" aria-label="圣经与世界历史年代线与场景切换">
        {/* 当前所选历史线的专属地图说明与一键进入 3D 场景直达栏 */}
        <div className="timeline-scene-bar">
          {activeEraMeta ? (
            <>
              <div className="timeline-scene-copy">
                <span className="bible-scripture-badge">
                  <SfIcon name="book-open" size={10} />
                  <span>{activeEraMeta.bookSpan}</span>
                </span>
                <span className="timeline-scene-headline">{activeEraMeta.mapHeadline}</span>
              </div>
              <div className="timeline-scene-actions">
                <button
                  type="button"
                  className="timeline-secondary-btn is-mobile-legend-btn"
                  onClick={onToggleLegend}
                >
                  <SfIcon name="lineage" size={11} />
                  <span>路线与图层</span>
                </button>
                <button
                  type="button"
                  className="timeline-secondary-btn"
                  onClick={onToggleBooksPanel}
                  title="查看本历史时期关联的圣经书卷"
                >
                  <SfIcon name="book-open" size={11} />
                  <span>本时代 {eraBooksCount} 卷书</span>
                </button>
                <button
                  type="button"
                  className="timeline-enter-scene-btn"
                  onClick={() => onEnter3dScene(activeEraMeta.featuredSceneId)}
                >
                  <SfIcon name="sparkles" size={11} />
                  <span>进入 {activeEraMeta.featuredSceneLabel}</span>
                </button>
                {activeEraMeta.id === 'genesis' && (
                  <button
                    type="button"
                    className="timeline-secondary-btn"
                    onClick={onReturnToGenesis}
                  >
                    <SfIcon name="mountain" size={11} />
                    <span>创世全图沙盘</span>
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="timeline-all-scenes-strip">
              <button
                type="button"
                className="timeline-secondary-btn is-mobile-legend-btn"
                onClick={onToggleLegend}
              >
                <SfIcon name="lineage" size={11} />
                <span>路线与图层</span>
              </button>
              <span className="timeline-all-scenes-label">直达 3D 实景：</span>
              {BIBLE_ERAS.map((era) => (
                <button
                  key={`sc_${era.id}`}
                  type="button"
                  className="timeline-quick-scene-chip"
                  onClick={() => onEnter3dScene(era.featuredSceneId)}
                >
                  <SfIcon name="sparkles" size={10} />
                  <span>{era.featuredSceneLabel}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="timeline-main-row">
          <button
            type="button"
            className={`timeline-all-btn${activeEra === 'all' ? ' is-active' : ''}`}
            onClick={() => onSelectEra('all')}
          >
            <strong>全史</strong>
            <span>太初至公元95</span>
          </button>

          <div className="timeline-track-area">
            <div className="timeline-axis-line" aria-hidden="true" />
            <div className="timeline-nodes">
              {BIBLE_ERAS.map((era) => {
                const active = activeEra === era.id;
                return (
                  <button
                    key={era.id}
                    type="button"
                    className={`timeline-node${active ? ' is-active' : ''}`}
                    onClick={() => onSelectEra(era.id)}
                  >
                    <span className="timeline-year">{era.yearSpan}</span>
                    <span className={`timeline-dot ${ERA_TONE_CLASS[era.id]}`} aria-hidden="true" />
                    <strong className="timeline-era-name">{era.shortLabel}</strong>
                    <span className="timeline-world-sync">{era.worldAnchor}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </nav>
    </>
  );
}

/** 路线卡（D-310 极简）：默认只露标题 + 一行经文 + 经停城邑一行横滑；点标题展开简介，× 收起回全部路线 */
function RouteNoteCard({
  route,
  besideDrawer,
  onClose,
  onSelectLandmark,
}: {
  route: BibleRouteSpec;
  besideDrawer: boolean;
  onClose: () => void;
  onSelectLandmark: (sp: BibleLandmarkSpec) => void;
}) {
  const [open, setOpen] = useState(false);
  const routeCardRef = useRef<HTMLElement | null>(null);
  useDismissOnOutsideTap(routeCardRef, true, onClose, {
    ignoreSelector: '.pins-layer button, .bible-era-strip, .bible-timeline-dock, .bible-books-drawer',
  });
  return (
    <aside
      ref={routeCardRef}
      className={`bible-atlas-note is-route-note${open ? ' is-open' : ''}${besideDrawer ? ' is-beside-drawer' : ''}`}
      aria-label="当前聚焦圣经路线详情"
    >
      <div className="bible-note-head">
        <button type="button" className="route-note-toggle" onClick={() => setOpen((v: boolean) => !v)} aria-expanded={open}>
          <span className={`legend-swatch ${ERA_TONE_CLASS[route.eraId]}`} aria-hidden="true" />
          <strong>{route.label}</strong>
          <SfIcon name={open ? 'chevron-up' : 'chevron-down'} size={12} />
        </button>
        <button type="button" className="bible-note-close is-icon" onClick={onClose} aria-label="收起，回到全部路线">
          <SfIcon name="xmark" size={13} />
        </button>
      </div>
      <p className="bible-note-quote">{route.scriptureKey}</p>
      {open && (
        <>
          <p className="bible-note-meta">
            {route.bookTag} · {route.distanceKm}
            {route.isMaritime ? ' · 含海路航程' : ''}
            <span className={`certainty-badge ${CERTAINTY_META[route.certainty].cls}`}>
              {CERTAINTY_META[route.certainty].label}
            </span>
          </p>
          <p className="bible-note-body">{route.summary}</p>
        </>
      )}
      <div className="bible-note-stops" aria-label="路线经停城邑">
        {route.spotIds.map((sid, idx) => {
          const sp = BIBLE_LANDMARK_BY_ID.get(sid);
          if (!sp) return null;
          return (
            <button key={`${route.id}-${sid}-${idx}`} type="button" className="bible-stop-chip" onClick={() => onSelectLandmark(sp)}>
              <span className="bible-stop-idx">{idx + 1}</span>
              <span>{shortCityName(sp.name)}</span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
