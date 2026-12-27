/**
 * 首页动态单场景展映浮层（懒加载独立分包）：
 * - 左上角极轻无框时代与幕序微标（点开可自选全部 9 幕活现场）
 * - 底部电影海报式落版（支持卡片左右轻滑切幕、主按钮「边听边看」、次按钮「下一幕」与「全图」）
 */

import '../../styles/seamless/home-showcase.css';
import { useRef } from 'preact/hooks';
import { SfIcon } from '../../components/SfIcons';
import { HOME_SHOWCASE_SCENES, type HomeShowcaseScene } from '../../data/homeShowcaseScenes';
import type { SeamlessAtlasEngine, SeamlessCameraTelemetry } from '../../engine/SeamlessAtlasEngine';
import { useDismissOnOutsideTap } from '../../hooks/useDismissOnOutsideTap';
import type { AskBibleTodayPlan } from '../../utils/askbibleAuth';
import { triggerHaptic } from '../../utils/nativeBridge';
import { CERTAINTY_META } from './seamlessHelpers';
import { useHomeShowcase } from './useHomeShowcase';

interface HomeShowcaseOverlayProps {
  activeIndex: number;
  onIndexChange: (nextIndex: number) => void;
  engine: SeamlessAtlasEngine | null;
  telemetry: SeamlessCameraTelemetry;
  takenOver: boolean;
  onProgramFlyStart: () => void;
  syncedTodayPlan: AskBibleTodayPlan | null;
  hasLocalReadingProgress: boolean;
  localTodayBookId: string;
  localTodayChapter: number;
  resumeBook: { id: string; shortName: string; chapter: number } | null;
  isDarkBackdrop: boolean;
  embedMode: boolean;
  embedBottomOffset?: number;
  onWatchAndListen: (scene: HomeShowcaseScene) => void;
  onOpenSpecial: (specialId: string) => void;
  onOpenAtlas: (scene: HomeShowcaseScene) => void;
  onOpenAtlasAuto: () => void;
  onResumeReading: () => void;
}

export function HomeShowcaseOverlay({
  activeIndex,
  onIndexChange,
  engine,
  telemetry,
  takenOver,
  onProgramFlyStart,
  syncedTodayPlan,
  hasLocalReadingProgress,
  localTodayBookId,
  localTodayChapter,
  resumeBook,
  isDarkBackdrop,
  embedMode,
  embedBottomOffset = 0,
  onWatchAndListen,
  onOpenSpecial,
  onOpenAtlas,
  onOpenAtlasAuto,
  onResumeReading,
}: HomeShowcaseOverlayProps) {
  const {
    scene,
    showcaseIndex,
    total,
    showcaseSource,
    catalogOpen,
    setCatalogOpen,
    selectShowcaseAt,
    stepShowcase,
  } = useHomeShowcase({
    activeIndex,
    onIndexChange,
    engine,
    telemetry,
    takenOver,
    onProgramFlyStart,
    syncedTodayPlan,
    hasLocalReadingProgress,
    localTodayBookId,
    localTodayChapter,
    onOpenAtlasAuto,
  });

  const catalogRef = useRef<HTMLDivElement | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  useDismissOnOutsideTap(catalogRef, catalogOpen, () => setCatalogOpen(false));

  const badgeLabel =
    showcaseSource === 'today'
      ? `今日一幕 · ${scene.eraLabel}`
      : `${scene.eraLabel} · ${showcaseIndex + 1}/${total}`;

  const cert = CERTAINTY_META[scene.certainty];
  const showResume =
    resumeBook !== null &&
    (resumeBook.id !== scene.bookId || resumeBook.chapter !== scene.chapter);

  return (
    <div className={`home-showcase-layer${isDarkBackdrop ? ' is-dark-backdrop' : ''}`}>
      <div className="home-showcase-top-anchor" ref={catalogRef}>
        <button
          type="button"
          className="home-showcase-era-btn"
          aria-expanded={catalogOpen}
          aria-label="切换精选动态场景"
          onClick={() => {
            triggerHaptic('selection');
            setCatalogOpen(!catalogOpen);
          }}
        >
          <span>{badgeLabel}</span>
          <SfIcon name={catalogOpen ? 'chevron-up' : 'chevron-down'} size={13} />
        </button>

        {catalogOpen && (
          <div className="home-showcase-catalog" role="listbox" aria-label="精选动态现场列表">
            {HOME_SHOWCASE_SCENES.map((item, idx) => {
              const active = idx === showcaseIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={`home-showcase-catalog-item${active ? ' is-active' : ''}`}
                  onClick={() => {
                    triggerHaptic('selection');
                    selectShowcaseAt(idx);
                  }}
                >
                  <div className="home-showcase-catalog-main">
                    <strong>{item.title}</strong>
                    <span>
                      {item.eraLabel} · {item.scriptureRef}
                    </span>
                  </div>
                  {active && <SfIcon name="check" size={14} />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <section
        className="home-showcase-dock"
        style={
          embedMode && embedBottomOffset > 0
            ? { bottom: `${embedBottomOffset + 12}px` }
            : undefined
        }
        aria-label="精选动态现场"
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) swipeStartRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          const start = swipeStartRef.current;
          swipeStartRef.current = null;
          const t = e.changedTouches[0];
          if (!start || !t) return;
          const dx = t.clientX - start.x;
          const dy = t.clientY - start.y;
          if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.3) {
            triggerHaptic('selection');
            stepShowcase(dx < 0 ? 1 : -1);
          }
        }}
      >
        <div className="home-showcase-scrim" aria-hidden="true" />
        <div className="home-showcase-poster">
          <div className="home-showcase-meta-row">
            <span className={`seamless-cert-badge ${cert.cls}`}>{cert.label}</span>
            <span className="home-showcase-ref">{scene.scriptureRef}</span>
            {showResume && (
              <button
                type="button"
                className="home-showcase-resume-btn"
                onClick={() => {
                  triggerHaptic('selection');
                  onResumeReading();
                }}
              >
                <SfIcon name="play" size={11} />
                <span>续看 {resumeBook.shortName} {resumeBook.chapter}</span>
              </button>
            )}
          </div>

          <h1 className="home-showcase-title">{scene.title}</h1>
          <p className="home-showcase-subtitle">{scene.subtitle}</p>

          <div className="home-showcase-actions">
            <button
              type="button"
              className="home-showcase-btn is-primary"
              onClick={() => {
                triggerHaptic('selection');
                onWatchAndListen(scene);
              }}
            >
              <SfIcon name="play" size={14} />
              <span>边听边看</span>
            </button>

            {scene.specialId && (
              <button
                type="button"
                className="home-showcase-btn is-secondary"
                onClick={() => {
                  triggerHaptic('selection');
                  onOpenSpecial(scene.specialId!);
                }}
              >
                <SfIcon name="sparkles" size={14} />
                <span>3D 奇观</span>
              </button>
            )}

            <button
              type="button"
              className="home-showcase-btn is-secondary"
              onClick={() => {
                triggerHaptic('selection');
                stepShowcase(1);
              }}
            >
              <span>下一幕</span>
              <SfIcon name="chevron-right" size={13} />
            </button>

            <button
              type="button"
              className="home-showcase-btn is-ghost"
              aria-label="切换到全圣地总览地图"
              onClick={() => {
                triggerHaptic('selection');
                onOpenAtlas(scene);
              }}
            >
              <SfIcon name="map" size={14} />
              <span>全图</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
