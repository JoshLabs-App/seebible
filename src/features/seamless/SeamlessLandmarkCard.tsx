/**
 * 旅程总览页底部多幕分镜卡片、地标考据资料卡与圣经时代筛选条
 */

import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { ChapterCartridge } from "../../cartridges/types";
import { SfIcon } from "../../components/SfIcons";
import {
  BIBLE_ERAS,
  type BibleEraId,
  type BibleLandmarkSpec,
} from "../../data/bibleAllRoutes";
import type { BibleRouteSpec } from "../../data/bibleWorldTypes";
import { findRoutesForLandmark } from "../../data/routeComparePresets";
import { findSpecialByLandmarkId } from "../../data/specials/catalog";
import { useDismissOnOutsideTap } from "../../hooks/useDismissOnOutsideTap";
import { tryParseScriptureRef } from "../../utils/askbibleBridge";
import { triggerHaptic } from "../../utils/nativeBridge";
import { CERTAINTY_META } from "./seamlessHelpers";
import type { MuseumMapPick } from "../../data/archaeology/museumMapPick";
import { museumHallForLandmark } from "../../data/archaeology/museumHallByLandmark";
import { MuseumHallPages, MuseumHallPreview, MuseumPickSection, type MuseumHallStack } from "./MuseumPickSection";
import "../../styles/seamless/route-compare.css";

interface SeamlessLandmarkCardProps {
  activeEra: BibleEraId | "all";
  selectedLandmark: BibleLandmarkSpec | null;
  activeStageCartridge: ChapterCartridge | null;
  activeActIndex: number;
  onSelectEra: (era: BibleEraId | "all") => void;
  onSelectStageAct: (idx: number) => void;
  onCloseStage: () => void;
  onCloseLandmark: () => void;
  onFlyToLandmark: (landmark: BibleLandmarkSpec) => void;
  onFlyToJacobOverview: () => void;
  /** 读经页点地图上的路线：就地显示这条路线是什么 */
  selectedRoute?: BibleRouteSpec | null;
  onCloseRoute?: () => void;
  /** 当前参与并轨对比的路线（最多 4 条），用于卡片内一键加入 / 移出 */
  selectedRouteIds?: readonly string[];
  onToggleCompareRoute?: (route: BibleRouteSpec) => void;
  /** 匹配到特别章时从大地图飞入 3D 奇观舞台 */
  onOpenSpecialChapter?: (specialId: string) => void;
  /** 切到站内 AskBible 读经页并定位至关联经文章节 */
  onOpenAskBibleRead?: (bookId?: string, chapter?: number) => void;
  /** 读经页用：浮在顶部、不带时代筛选条 */
  compact?: boolean;
  /** 3D 地图上点中的博物馆展品（D-382），优先于其他内容显示 */
  museumPick?: MuseumMapPick | null;
  onCloseMuseumPick?: () => void;
  onOpenMuseumCard?: (cityId: string, cardId: string) => void;
}

export function SeamlessLandmarkCard({
  activeEra,
  selectedLandmark,
  activeStageCartridge,
  activeActIndex,
  onSelectEra,
  onSelectStageAct,
  onCloseStage,
  onCloseLandmark,
  onFlyToLandmark,
  onFlyToJacobOverview,
  selectedRoute = null,
  onCloseRoute,
  selectedRouteIds = [],
  onToggleCompareRoute,
  onOpenSpecialChapter,
  onOpenAskBibleRead,
  compact = false,
  museumPick = null,
  onCloseMuseumPick,
  onOpenMuseumCard,
}: SeamlessLandmarkCardProps) {
  const cardRef = useRef<HTMLElement | null>(null);
  const hasStageActs = Boolean(activeStageCartridge && activeStageCartridge.acts.length > 0);
  const hasCard = Boolean(museumPick || selectedRoute || hasStageActs || selectedLandmark);
  useDismissOnOutsideTap(cardRef, hasCard, () => {
    if (museumPick) onCloseMuseumPick?.();
    else if (selectedRoute) onCloseRoute?.();
    else if (hasStageActs) onCloseStage();
    else if (selectedLandmark) onCloseLandmark();
  });

  const landmarkRoutes = useMemo(
    () => (selectedLandmark && onToggleCompareRoute ? findRoutesForLandmark(selectedLandmark) : []),
    [selectedLandmark, onToggleCompareRoute],
  );
  // 有展馆的城（D-389）：卡里放展馆预览，上拉或按钮进整页，关掉回到卡上
  const hallCityId = museumHallForLandmark(selectedLandmark?.id);
  const [hallStack, setHallStack] = useState<MuseumHallStack>([]);
  useEffect(() => setHallStack([]), [hallCityId]);
  const openHall = () => {
    triggerHaptic("light");
    setHallStack(["hall"]);
  };
  const swipeY = useRef<number | null>(null);
  const selectedSlotIdx = selectedRoute ? selectedRouteIds.indexOf(selectedRoute.id) : -1;

  const matchedSpecial = selectedLandmark
    ? findSpecialByLandmarkId(selectedLandmark.id)
    : undefined;
  return (
    <footer className={`seamless-bottom-dock${compact ? " is-read-pick" : ""}`}>
      {museumPick && (
        <MuseumPickSection
          key={museumPick.cardId}
          pick={museumPick}
          sectionRef={cardRef}
          onClose={() => onCloseMuseumPick?.()}
          onOpenMuseumCard={onOpenMuseumCard}
        />
      )}

      {!museumPick && selectedRoute && (
        <section ref={cardRef} className="seamless-landmark-card" aria-label="路线说明">
          <div className="seamless-card-head">
            <div className="seamless-card-title-group">
              <h2 className="seamless-card-title">{selectedRoute.label}</h2>
              <span
                className={`seamless-cert-badge ${CERTAINTY_META[selectedRoute.certainty].cls}`}
              >
                {CERTAINTY_META[selectedRoute.certainty].label}
              </span>
              <span className="seamless-card-region">
                {selectedRoute.bookTag} · {selectedRoute.protagonist} ·{" "}
                {selectedRoute.distanceKm}
              </span>
            </div>
            <button
              type="button"
              className="seamless-card-close"
              aria-label="关闭路线说明"
              onClick={onCloseRoute}
            >
              <SfIcon name="xmark" size={15} />
            </button>
          </div>
          <p className="seamless-card-summary">{selectedRoute.summary}</p>
          <blockquote className="seamless-card-scripture">
            {selectedRoute.scriptureKey}
          </blockquote>
          {onToggleCompareRoute && (
            <div className="seamless-card-actions">
              <button
                type="button"
                className={`seamless-action-btn${selectedSlotIdx >= 0 ? " is-primary" : ""}`}
                onClick={() => {
                  triggerHaptic("selection");
                  onToggleCompareRoute(selectedRoute);
                }}
              >
                {selectedSlotIdx >= 0 ? (
                  <>
                    <span className="route-slot-dot" data-slot={selectedSlotIdx} />
                    <span>已在对比中（点击移出）</span>
                  </>
                ) : (
                  <>
                    <SfIcon name="plus" size={13} />
                    <span>加入路线对比</span>
                  </>
                )}
              </button>
            </div>
          )}
        </section>
      )}

      {!museumPick && !selectedRoute && activeStageCartridge && activeStageCartridge.acts.length > 0 && (
        <section ref={cardRef} className="seamless-landmark-card" aria-label="章节多幕分镜">
          <div className="seamless-card-head">
            <div className="seamless-card-title-group">
              <h2 className="seamless-card-title">
                {activeStageCartridge.bookName} {activeStageCartridge.chapter}{" "}
                章 · {activeStageCartridge.acts[activeActIndex]?.title}
              </h2>
              <span className="seamless-card-region">
                {activeStageCartridge.acts[activeActIndex]?.versesLabel}
              </span>
            </div>
            <button
              type="button"
              className="seamless-card-close"
              aria-label="关闭分镜面板"
              onClick={onCloseStage}
            >
              <SfIcon name="xmark" size={15} />
            </button>
          </div>
          <p className="seamless-card-summary">
            {activeStageCartridge.acts[activeActIndex]?.tagline}
          </p>
          <div className="seamless-card-actions">
            {activeStageCartridge.acts.map((act, idx) => (
              <button
                key={act.id}
                type="button"
                className={`seamless-action-btn${idx === activeActIndex ? " is-primary" : ""}`}
                onClick={() => onSelectStageAct(idx)}
              >
                <span>{act.shortLabel}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {!museumPick && !activeStageCartridge && !selectedRoute && selectedLandmark && (
        <section
          ref={cardRef}
          className={`seamless-landmark-card${hallCityId ? " has-museum-hall" : ""}`}
          aria-label="地标考据资料"
          data-museum-hall={hallCityId ?? undefined}
          onTouchStart={(e) => {
            swipeY.current = hallCityId ? e.touches[0]?.clientY ?? null : null;
          }}
          onTouchEnd={(e) => {
            const start = swipeY.current;
            swipeY.current = null;
            const end = e.changedTouches[0]?.clientY;
            // 上拉成整页：卡已滚到底（或不用滚）时往上拉超过 56px
            const el = e.currentTarget;
            const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
            if (start !== null && end !== undefined && start - end > 56 && atBottom) openHall();
          }}
        >
          <div className="seamless-card-head">
            <div className="seamless-card-title-group">
              <h2 className="seamless-card-title">{selectedLandmark.name}</h2>
              <span
                className={`seamless-cert-badge ${CERTAINTY_META[selectedLandmark.certainty].cls}`}
              >
                {CERTAINTY_META[selectedLandmark.certainty].label}
              </span>
              <span className="seamless-card-region">
                {selectedLandmark.ancientRegion} · {selectedLandmark.bookTag}
              </span>
            </div>
            <button
              type="button"
              className="seamless-card-close"
              aria-label="关闭地标资料"
              onClick={onCloseLandmark}
            >
              <SfIcon name="xmark" size={15} />
            </button>
          </div>

          <p className="seamless-card-summary">{selectedLandmark.summary}</p>
          <blockquote className="seamless-card-scripture">
            {selectedLandmark.scriptureKey}
          </blockquote>

          {hallCityId && <MuseumHallPreview cityId={hallCityId} onOpen={openHall} />}
          {hallCityId && (
            <MuseumHallPages
              cityId={hallCityId}
              stack={hallStack}
              onStackChange={setHallStack}
              onOpenMuseumCard={onOpenMuseumCard}
            />
          )}

          {landmarkRoutes.length > 0 && onToggleCompareRoute && (
            <div className="landmark-routes-section" aria-label="经过此地的路线">
              <span className="landmark-routes-label">
                <SfIcon name="lineage" size={12} />
                <span>经过此地的路线（{landmarkRoutes.length} · 点选对比）</span>
              </span>
              <div className="landmark-routes-strip">
                {landmarkRoutes.map((rt) => {
                  const slotIdx = selectedRouteIds.indexOf(rt.id);
                  return (
                    <button
                      key={rt.id}
                      type="button"
                      className={`landmark-route-pill${slotIdx >= 0 ? " is-selected" : ""}`}
                      onClick={() => {
                        triggerHaptic("selection");
                        onToggleCompareRoute(rt);
                      }}
                    >
                      {slotIdx >= 0 ? (
                        <span className="route-slot-dot" data-slot={slotIdx} />
                      ) : (
                        <SfIcon name="plus" size={11} />
                      )}
                      <span>{rt.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="seamless-card-actions">
            <button
              type="button"
              className="seamless-action-btn is-primary"
              onClick={() => {
                triggerHaptic("light");
                onFlyToLandmark(selectedLandmark);
              }}
            >
              <SfIcon name="mountain" size={14} />
              <span>低空贴地近赏</span>
            </button>
            {matchedSpecial && onOpenSpecialChapter && (
              <button
                type="button"
                className="seamless-action-btn"
                onClick={() => {
                  triggerHaptic("selection");
                  onOpenSpecialChapter(matchedSpecial.id);
                }}
              >
                <SfIcon name="sparkles" size={14} />
                <span>进入 3D 奇观舞台</span>
              </button>
            )}
            {(selectedLandmark.id === "penuel_jabbok" ||
              selectedLandmark.id === "gen_peniel") && (
              <button
                type="button"
                className="seamless-action-btn"
                onClick={() => {
                  triggerHaptic("light");
                  onFlyToJacobOverview();
                }}
              >
                <SfIcon name="lineage" size={14} />
                <span>纵览雅各与以扫全程路线</span>
              </button>
            )}
            <button
              type="button"
              className="seamless-action-btn"
              onClick={() => {
                triggerHaptic("light");
                const ref =
                  tryParseScriptureRef(selectedLandmark.bookTag) ??
                  tryParseScriptureRef(selectedLandmark.scriptureKey);
                onOpenAskBibleRead?.(ref?.bookId, ref?.chapter);
              }}
            >
              <SfIcon name="book-open" size={14} />
              <span>AskBible 读经</span>
            </button>
          </div>
        </section>
      )}

      {!compact && (
        <div
          className="seamless-era-bar"
          role="tablist"
          aria-label="按圣经时代筛选路线与地标"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeEra === "all"}
            className={`seamless-era-chip${activeEra === "all" ? " is-active" : ""}`}
            onClick={() => onSelectEra("all")}
          >
            全圣经 111 地标
          </button>
          {BIBLE_ERAS.filter((e) => e.id !== "before_creation").map((era) => (
            <button
              key={era.id}
              type="button"
              role="tab"
              aria-selected={activeEra === era.id}
              className={`seamless-era-chip${activeEra === era.id ? " is-active" : ""}`}
              onClick={() => onSelectEra(era.id)}
            >
              {era.shortLabel}
            </button>
          ))}
        </div>
      )}
    </footer>
  );
}
