/**
 * 全圣经 66 卷交互书卷目录与历史年代排布抽屉（BibleBooksDrawer + BibleBookNoteCard）
 *
 * 核心能力：
 * 1. 「按历史排布」vs「正典顺序」一键切换：直观揭示约伯记、先知书与保罗书信在真实历史时间线上的落位，并与同期世界文明对照；
 * 2. 「以书卷找地图」：点选任意一卷圣经，自动飞抵该书卷实测地理区域、点亮关联路线与方向标，支持一键直达已建 3D 实景；
 * 3. 支持按旧约/新约/有 3D 实景/当前时代筛选与关键词即时搜索，支持按当前排序（历史序或正典序）逐卷前后巡礼。
 */

import { useMemo, useRef, useState } from 'preact/hooks';
import type { ArchaeologicalCertainty, SceneId } from '../cartridges/types';
import { useDismissOnOutsideTap } from '../hooks/useDismissOnOutsideTap';
import {
  BIBLE_BOOKS_CANONICAL,
  BIBLE_BOOKS_CHRONOLOGICAL,
  BIBLE_CATEGORIES,
  HISTORY_STAGES,
  TOTAL_BIBLE_CHAPTERS,
  type BibleBookSpec,
} from '../data/bibleBooks66';
import {
  BIBLE_LANDMARK_BY_ID,
  BIBLE_ROUTE_BY_ID,
  type BibleEraId,
  type BibleLandmarkSpec,
  type BibleRouteSpec,
} from '../data/bibleAllRoutes';
import type { BibleBookSortMode } from '../state/worldSignals';
import { IosGroup, IosRow, IosSegmented, IosSheet } from './IosSheet';
import { SfIcon } from './SfIcons';

type BookFilterScope = 'all' | 'ot' | 'nt' | '3d' | 'era';

interface BibleBooksDrawerProps {
  open: boolean;
  isDarkTheme: boolean;
  sortMode: BibleBookSortMode;
  activeEra: BibleEraId | 'all';
  selectedBookId: string | null;
  onChangeSortMode: (mode: BibleBookSortMode) => void;
  onSelectBook: (book: BibleBookSpec) => void;
  onSelectStageEra: (eraId: BibleEraId) => void;
  onClose: () => void;
}

const SCENE_SHORT_LABELS: Record<SceneId, string> = {
  creation: '太初六日创造 3D',
  ch27: '创 27 别是巴帐棚 3D',
  ch33: '创 33 雅博渡口 3D',
  exodus: '西奈山与会幕 3D',
  kingdom: '所罗门圣殿 3D',
  galilee: '加利利海 3D',
  athens: '雅典亚略巴古 3D',
  patmos: '拔摩海岛与七教会 3D',
  moriah: '摩利亚山献以撒 3D',
  carmel: '迦密山求火 3D',
  calvary: '各各他与空坟墓 3D',
};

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

function shortCityName(name: string): string {
  return name.split(' · ')[0].split('（')[0];
}

export function BibleBooksDrawer({
  open,
  isDarkTheme,
  sortMode,
  activeEra,
  selectedBookId,
  onChangeSortMode,
  onSelectBook,
  onSelectStageEra,
  onClose,
}: BibleBooksDrawerProps) {
  const [scope, setScope] = useState<BookFilterScope>('all');
  const [query, setQuery] = useState('');

  const effectiveScope: BookFilterScope =
    scope === 'era' && activeEra === 'all' ? 'all' : scope;

  const filteredBooks = useMemo(() => {
    const source =
      sortMode === 'chronological' ? BIBLE_BOOKS_CHRONOLOGICAL : BIBLE_BOOKS_CANONICAL;
    const q = query.trim().toLowerCase();
    return source.filter((book) => {
      if (effectiveScope === 'ot' && book.testament !== 'ot') return false;
      if (effectiveScope === 'nt' && book.testament !== 'nt') return false;
      if (effectiveScope === '3d' && !book.sceneId) return false;
      if (effectiveScope === 'era' && activeEra !== 'all' && book.eraId !== activeEra) {
        return false;
      }
      if (!q) return true;
      return (
        book.name.toLowerCase().includes(q) ||
        book.shortName.toLowerCase().includes(q) ||
        book.placeName.toLowerCase().includes(q) ||
        book.worldSync.toLowerCase().includes(q) ||
        book.summary.toLowerCase().includes(q)
      );
    });
  }, [sortMode, effectiveScope, activeEra, query]);

  if (!open) return null;

  return (
    <IosSheet
      title="圣经 66 卷"
      subtitle={`旧约 39 · 新约 27 · 共 ${TOTAL_BIBLE_CHAPTERS} 章`}
      ariaLabel="全圣经 66 卷书卷找地图与历史排布目录"
      darkSurface={isDarkTheme}
      dockSide="left"
      onClose={onClose}
      headerExtra={
        <>
          <IosSegmented<BibleBookSortMode>
            label="书卷排列方式"
            value={sortMode}
            options={[
              { value: 'chronological', label: '按历史年代排布' },
              { value: 'canonical', label: '传统正典顺序' },
            ]}
            onChange={onChangeSortMode}
          />
          <div className="ios-search-field">
            <SfIcon name="search" size={15} />
            <input
              type="text"
              className="ios-search-input"
              value={query}
              placeholder="搜书卷、地点或朝代（如：约拿、巴比伦、罗马）"
              aria-label="搜索圣经书卷、地点或同期历史"
              onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
            />
            {query && (
              <button
                type="button"
                className="ios-search-clear"
                aria-label="清除搜索"
                onClick={() => setQuery('')}
              >
                <SfIcon name="xmark" size={11} />
              </button>
            )}
          </div>
          <div className="ios-chip-strip" role="group" aria-label="书卷范围筛选">
            <button
              type="button"
              className={`ios-filter-pill${effectiveScope === 'all' ? ' is-active' : ''}`}
              onClick={() => setScope('all')}
            >
              全部 66
            </button>
            <button
              type="button"
              className={`ios-filter-pill${effectiveScope === 'ot' ? ' is-active' : ''}`}
              onClick={() => setScope('ot')}
            >
              旧约 39
            </button>
            <button
              type="button"
              className={`ios-filter-pill${effectiveScope === 'nt' ? ' is-active' : ''}`}
              onClick={() => setScope('nt')}
            >
              新约 27
            </button>
            <button
              type="button"
              className={`ios-filter-pill${effectiveScope === '3d' ? ' is-active' : ''}`}
              onClick={() => setScope('3d')}
            >
              <SfIcon name="sparkles" size={11} />
              <span>含 3D 实景</span>
            </button>
            {activeEra !== 'all' && (
              <button
                type="button"
                className={`ios-filter-pill${effectiveScope === 'era' ? ' is-active' : ''}`}
                onClick={() => setScope('era')}
              >
                当前时代
              </button>
            )}
          </div>
        </>
      }
    >
      {filteredBooks.length === 0 ? (
        <IosGroup>
          <IosRow
            title="未找到匹配的圣经书卷"
            sub={`没有包含「${query}」的书卷或地点，请尝试其他关键词。`}
          />
        </IosGroup>
      ) : sortMode === 'chronological' ? (
        HISTORY_STAGES.map((stage) => {
          const stageBooks = filteredBooks.filter((b) => b.historyStage === stage.id);
          if (stageBooks.length === 0) return null;
          return (
            <IosGroup
              key={stage.id}
              header={
                <button
                  type="button"
                  className="books-stage-jump"
                  onClick={() => onSelectStageEra(stage.eraId)}
                  title="点击将地图定位至该历史时代"
                >
                  <span className={`era-mini-dot ${ERA_TONE_CLASS[stage.eraId]}`} aria-hidden="true" />
                  <span>
                    {String(stage.order).padStart(2, '0')} · {stage.label}
                  </span>
                  <span className="books-stage-jump-year">{stage.yearSpan}</span>
                </button>
              }
              footer={`同期世界：${stage.worldSync}`}
            >
              {stageBooks.map((book) => {
                const isSel = selectedBookId === book.id;
                const shifted = Math.abs(book.canonOrder - book.chronoOrder) >= 3;
                return (
                  <IosRow
                    key={book.id}
                    selected={isSel}
                    leading={
                      <span className="ios-order-badge">
                        {String(book.chronoOrder).padStart(2, '0')}
                      </span>
                    }
                    title={book.name}
                    titleExtra={
                      <>
                        {shifted && (
                          <span
                            className="ios-inline-pill is-river"
                            title={`正典排第 ${book.canonOrder} 卷，按历史年代移至第 ${book.chronoOrder} 序`}
                          >
                            典#{book.canonOrder}
                          </span>
                        )}
                        {book.sceneId && <span className="ios-inline-pill">3D</span>}
                      </>
                    }
                    sub={`${book.yearDisplay} · ${book.placeName}`}
                    onClick={() => onSelectBook(book)}
                  />
                );
              })}
            </IosGroup>
          );
        })
      ) : (
        BIBLE_CATEGORIES.map((cat) => {
          const catBooks = filteredBooks.filter((b) => b.category === cat.id);
          if (catBooks.length === 0) return null;
          return (
            <IosGroup
              key={cat.id}
              header={
                <>
                  <span>
                    {cat.testament === 'ot' ? '旧约' : '新约'} · {cat.label}
                  </span>
                  <span>{catBooks.length} 卷</span>
                </>
              }
            >
              {catBooks.map((book) => (
                <IosRow
                  key={book.id}
                  selected={selectedBookId === book.id}
                  leading={
                    <span className="ios-order-badge">
                      {String(book.canonOrder).padStart(2, '0')}
                    </span>
                  }
                  title={book.name}
                  titleExtra={book.sceneId ? <span className="ios-inline-pill">3D</span> : undefined}
                  sub={`${book.chapters} 章 · 历史第 ${book.chronoOrder} 序 · ${book.placeName}`}
                  onClick={() => onSelectBook(book)}
                />
              ))}
            </IosGroup>
          );
        })
      )}
    </IosSheet>
  );
}

interface BibleBookNoteCardProps {
  book: BibleBookSpec;
  sortMode: BibleBookSortMode;
  activeRouteId: string | null;
  drawerOpen: boolean;
  onSelectBook: (book: BibleBookSpec) => void;
  onSelectRoute: (route: BibleRouteSpec) => void;
  onSelectLandmark: (spot: BibleLandmarkSpec) => void;
  onEnter3dScene: (sceneId: SceneId) => void;
  onReturnToGenesis: () => void;
  onOpenDrawer: () => void;
  onClose: () => void;
}

export function BibleBookNoteCard({
  book,
  sortMode,
  activeRouteId,
  drawerOpen,
  onSelectBook,
  onSelectRoute,
  onSelectLandmark,
  onEnter3dScene,
  onReturnToGenesis,
  onOpenDrawer,
  onClose,
}: BibleBookNoteCardProps) {
  const ordered =
    sortMode === 'chronological' ? BIBLE_BOOKS_CHRONOLOGICAL : BIBLE_BOOKS_CANONICAL;
  const idx = ordered.findIndex((b) => b.id === book.id);
  const prevBook = idx > 0 ? ordered[idx - 1] : null;
  const nextBook = idx >= 0 && idx < ordered.length - 1 ? ordered[idx + 1] : null;

  const linkedRoutes = book.routeIds
    .map((rid) => BIBLE_ROUTE_BY_ID.get(rid))
    .filter((r): r is BibleRouteSpec => Boolean(r));
  const linkedLandmarks = book.landmarkIds
    .map((lid) => BIBLE_LANDMARK_BY_ID.get(lid))
    .filter((l): l is BibleLandmarkSpec => Boolean(l));
  // D-310 极简：默认只露书名、钥节一行与快捷入口；点书名展开考据与简介
  const [open, setOpen] = useState(false);
  const noteCardRef = useRef<HTMLElement | null>(null);
  useDismissOnOutsideTap(noteCardRef, true, onClose, {
    ignoreSelector: '.pins-layer button, .bible-era-strip, .bible-timeline-dock, .bible-books-drawer',
  });

  return (
    <aside
      ref={noteCardRef}
      key={book.id}
      className={`bible-atlas-note is-book-note${open ? ' is-open' : ''}${drawerOpen ? ' is-beside-drawer' : ''}`}
      aria-label={`当前圣经书卷地理考据：${book.name}`}
    >
      <div className="bible-note-head">
        <button type="button" className="route-note-toggle" onClick={() => setOpen((v: boolean) => !v)} aria-expanded={open}>
          <strong>{book.name}</strong>
          <SfIcon name={open ? 'chevron-up' : 'chevron-down'} size={12} />
        </button>
        <div className="book-note-nav">
          {!drawerOpen && (
            <button type="button" className="bible-note-close" onClick={onOpenDrawer}>
              66卷书
            </button>
          )}
          <button
            type="button"
            className="book-step-btn"
            disabled={!prevBook}
            title={
              prevBook
                ? `${sortMode === 'chronological' ? '历史上一卷' : '正典上一卷'}：${prevBook.name}`
                : '已是第一卷'
            }
            onClick={() => prevBook && onSelectBook(prevBook)}
          >
            <SfIcon name="chevron-left" size={11} />
            <span>{prevBook ? prevBook.shortName : '首卷'}</span>
          </button>
          <button
            type="button"
            className="book-step-btn"
            disabled={!nextBook}
            title={
              nextBook
                ? `${sortMode === 'chronological' ? '历史下一卷' : '正典下一卷'}：${nextBook.name}`
                : '已是末卷'
            }
            onClick={() => nextBook && onSelectBook(nextBook)}
          >
            <span>{nextBook ? nextBook.shortName : '末卷'}</span>
            <SfIcon name="chevron-right" size={11} />
          </button>
          <button type="button" className="bible-note-close is-icon" onClick={onClose} aria-label="收起">
            <SfIcon name="xmark" size={13} />
          </button>
        </div>
      </div>

      <p className="bible-note-quote">{book.keyVerse}</p>
      {open && (
        <>
          <p className="bible-note-meta">
            正典#{book.canonOrder} · 历史#{book.chronoOrder} · {book.chapters} 章 · {book.yearDisplay}
            <span className={`certainty-badge ${CERTAINTY_META[book.certainty].cls}`}>
              {CERTAINTY_META[book.certainty].label}
            </span>
          </p>
          <p className="book-note-geo-sync">
            <strong>地理舞台：</strong>
            {book.placeName}
            <span className="book-geo-sep">·</span>
            <strong>同期世界：</strong>
            {book.worldSync}
          </p>

          {book.chronoShiftNote && (
            <p className="book-note-shift">
              <strong>历史排位：</strong>
              {book.chronoShiftNote}
            </p>
          )}
          <p className="bible-note-body">{book.summary}</p>
        </>
      )}

      {/* 关联历史路线与核心地理城邑快捷跳转 */}
      <div className="book-note-links">
        {book.sceneId && (
          <button
            type="button"
            className="bible-enter-3d-btn"
            onClick={() => onEnter3dScene(book.sceneId!)}
          >
            <SfIcon name="sparkles" size={10} />
            <span>进入 {SCENE_SHORT_LABELS[book.sceneId]}</span>
          </button>
        )}
        {book.hasGenesisPanorama && (
          <button
            type="button"
            className="timeline-secondary-btn"
            onClick={onReturnToGenesis}
          >
            <SfIcon name="mountain" size={10} />
            <span>创世全图沙盘</span>
          </button>
        )}
        {linkedRoutes.map((route) => {
          const isAct = activeRouteId === route.id;
          return (
            <button
              key={route.id}
              type="button"
              className={`book-route-chip${isAct ? ' is-active' : ''}`}
              onClick={() => onSelectRoute(route)}
            >
              <SfIcon name="lineage" size={10} />
              <span>{route.shortLabel}</span>
            </button>
          );
        })}
        {linkedLandmarks.slice(0, 5).map((lm) => (
          <button
            key={lm.id}
            type="button"
            className="bible-stop-chip"
            onClick={() => onSelectLandmark(lm)}
          >
            <SfIcon name="map-pin" size={10} />
            <span>{shortCityName(lm.name)}</span>
          </button>
        ))}
      </div>
    </aside>
  );
}
