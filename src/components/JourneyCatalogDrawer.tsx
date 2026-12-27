import { useMemo, useState } from 'preact/hooks';
import {
  ALL_BIBLE_ROUTES,
  BIBLE_ERAS,
  parseRouteStartRef,
  type BibleEraId,
  type BibleRouteSpec,
} from '../data/bibleAllRoutes';
import {
  MAX_COMPARE_ROUTES,
  ROUTE_COMPARE_PRESETS,
  type RouteComparePreset,
} from '../data/routeComparePresets';
import { BOOKS_WITH_BEATS } from '../data/beats/loadBeats';
import { triggerHaptic } from '../utils/nativeBridge';
import { SfIcon } from './SfIcons';
import '../styles/seamless/route-compare.css';

interface JourneyCatalogDrawerProps {
  open: boolean;
  selectedRouteIds: readonly string[];
  onSelectJourneyToRead: (route: BibleRouteSpec, bookId: string, chapter: number) => void;
  onToggleCompareRoute: (route: BibleRouteSpec) => void;
  onApplyComparePreset: (preset: RouteComparePreset) => void;
  onFitCompareOnMap: () => void;
  onClearCompareRoutes: () => void;
  onOpenBookPicker: () => void;
  onClose: () => void;
}

const STAGE_BOOK_SET = new Set<string>(BOOKS_WITH_BEATS);
const JOURNEY_ERAS = BIBLE_ERAS.filter((e) => e.id !== 'before_creation');

export function JourneyCatalogDrawer({
  open,
  selectedRouteIds,
  onSelectJourneyToRead,
  onToggleCompareRoute,
  onApplyComparePreset,
  onFitCompareOnMap,
  onClearCompareRoutes,
  onOpenBookPicker,
  onClose,
}: JourneyCatalogDrawerProps) {
  const [eraFilter, setEraFilter] = useState<BibleEraId | 'all'>('all');

  const groupedEras = useMemo(() => {
    const targets =
      eraFilter === 'all' ? JOURNEY_ERAS : JOURNEY_ERAS.filter((e) => e.id === eraFilter);
    return targets
      .map((era) => ({
        era,
        routes: ALL_BIBLE_ROUTES.filter((r) => r.eraId === era.id),
      }))
      .filter((g) => g.routes.length > 0);
  }, [eraFilter]);

  if (!open) return null;

  return (
    <section className="journey-catalog-drawer" aria-label="圣经历史旅程目录">
      <div className="journey-catalog-head">
        <button
          type="button"
          className="scripture-handle-btn"
          aria-label="收起旅程目录"
          onClick={() => {
            triggerHaptic('light');
            onClose();
          }}
        >
          <span className="scripture-handle-bar" />
        </button>

        <div className="journey-catalog-titlebar">
          <div className="journey-catalog-heading">
            <SfIcon name="lineage" size={16} />
            <h2>圣经旅程</h2>
            <span className="journey-catalog-count">共 {ALL_BIBLE_ROUTES.length} 程</span>
          </div>
          <div className="journey-catalog-head-actions">
            <button
              type="button"
              className="seamless-pill-btn"
              onClick={() => {
                triggerHaptic('selection');
                onOpenBookPicker();
              }}
            >
              <SfIcon name="book-open" size={13} />
              <span>66 卷目录</span>
            </button>
            <button
              type="button"
              className="journey-catalog-close"
              aria-label="关闭旅程目录"
              onClick={() => {
                triggerHaptic('light');
                onClose();
              }}
            >
              <SfIcon name="xmark" size={15} />
            </button>
          </div>
        </div>

        <div className="journey-era-strip" role="tablist" aria-label="按圣经时代筛选旅程">
          <button
            type="button"
            role="tab"
            aria-selected={eraFilter === 'all'}
            className={`journey-era-chip${eraFilter === 'all' ? ' is-active' : ''}`}
            onClick={() => {
              triggerHaptic('selection');
              setEraFilter('all');
            }}
          >
            全部 32 程
          </button>
          {JOURNEY_ERAS.map((era) => (
            <button
              key={era.id}
              type="button"
              role="tab"
              aria-selected={eraFilter === era.id}
              className={`journey-era-chip${eraFilter === era.id ? ' is-active' : ''}`}
              onClick={() => {
                triggerHaptic('selection');
                setEraFilter(era.id);
              }}
            >
              {era.shortLabel}
            </button>
          ))}
        </div>

        <div className="journey-presets-bar" aria-label="经典对比组合">
          {ROUTE_COMPARE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="journey-preset-chip"
              onClick={() => {
                triggerHaptic('selection');
                onApplyComparePreset(preset);
              }}
            >
              <span className="journey-preset-top">
                <span className="journey-preset-dots" aria-hidden="true">
                  {preset.routeIds.map((rid, idx) => (
                    <span key={rid} className="route-slot-dot" data-slot={idx} />
                  ))}
                </span>
                <span>{preset.label}</span>
              </span>
              <span className="journey-preset-sub">{preset.subtitle}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="journey-catalog-body">
        {groupedEras.map(({ era, routes }) => (
          <section key={era.id} className="journey-era-group" aria-label={era.label}>
            <header className="journey-era-header">
              <div className="journey-era-title-row">
                <h3>{era.label}</h3>
                <span className="journey-era-span">{era.bookSpan}</span>
              </div>
              <span className="journey-era-years">
                {era.yearSpan} · {era.worldAnchor}
              </span>
            </header>

            <div className="journey-card-list">
              {routes.map((route) => {
                const startRef = parseRouteStartRef(route.bookTag);
                const hasStage = STAGE_BOOK_SET.has(startRef.bookId);
                const slotIdx = selectedRouteIds.indexOf(route.id);
                const isActive = slotIdx >= 0;
                const orderLabel = String(route.order).padStart(2, '0');
                return (
                  <article
                    key={route.id}
                    className={`journey-item-card${isActive ? ' is-active' : ''}`}
                  >
                    <button
                      type="button"
                      className="journey-item-main"
                      onClick={() => {
                        triggerHaptic('selection');
                        onSelectJourneyToRead(route, startRef.bookId, startRef.chapter);
                      }}
                    >
                      <div className="journey-item-top">
                        <span className="journey-item-num">{orderLabel}</span>
                        <strong className="journey-item-title">{route.label}</strong>
                      </div>

                      <div className="journey-item-badges">
                        <span className="journey-item-ref">{route.bookTag}</span>
                        {hasStage && <span className="journey-item-stage">3D 舞台</span>}
                        <span className="journey-item-meta">
                          {route.protagonist} · {route.distanceKm}
                        </span>
                      </div>

                      <p className="journey-item-summary">{route.summary}</p>
                    </button>

                    <div className="journey-item-side">
                      <button
                        type="button"
                        className="journey-item-read-btn"
                        aria-label={`开始读经：${route.label}`}
                        onClick={() => {
                          triggerHaptic('selection');
                          onSelectJourneyToRead(route, startRef.bookId, startRef.chapter);
                        }}
                      >
                        <SfIcon name="play" size={13} filled />
                        <span>读经</span>
                      </button>
                      <button
                        type="button"
                        className={`journey-item-map-btn${isActive ? ' is-selected' : ''}`}
                        aria-label={isActive ? `移出对比：${route.label}` : `加入对比：${route.label}`}
                        onClick={() => {
                          triggerHaptic('selection');
                          onToggleCompareRoute(route);
                        }}
                      >
                        {isActive ? (
                          <>
                            <span className="route-slot-dot" data-slot={slotIdx} />
                            <span>已选</span>
                          </>
                        ) : (
                          <>
                            <SfIcon name="plus" size={12} />
                            <span>对比</span>
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {selectedRouteIds.length > 0 && (
        <div className="journey-compare-footer">
          <div className="journey-compare-footer-info">
            <span className="journey-compare-footer-dots">
              {selectedRouteIds.map((rid, idx) => (
                <span key={rid} className="route-slot-dot" data-slot={idx} />
              ))}
            </span>
            <span>
              已选 {selectedRouteIds.length}/{MAX_COMPARE_ROUTES} 程
            </span>
          </div>
          <div className="journey-compare-footer-actions">
            <button
              type="button"
              className="seamless-compare-btn"
              onClick={() => {
                triggerHaptic('light');
                onClearCompareRoutes();
              }}
            >
              <span>清空</span>
            </button>
            <button
              type="button"
              className="seamless-compare-btn is-primary"
              onClick={() => {
                triggerHaptic('selection');
                onFitCompareOnMap();
              }}
            >
              <SfIcon name="map" size={13} />
              <span>去地图对比</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
