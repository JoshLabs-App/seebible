/**
 * 无缝 3D 地图两侧拉杆（左：时代；右：远近，最底一档即「现场」）+ 同期世界文明对照资料卡
 */

import '../../styles/seamless/scale-ruler.css';
import '../../styles/seamless/era-ruler.css';
import { useEffect, useRef, useState } from 'preact/hooks';
import { AltitudeScaleRuler, rulerStopLabel } from '../../components/AltitudeScaleRuler';
import { pickLocaleText } from '../../i18n';
import { EraTimelineRuler } from '../../components/EraTimelineRuler';
import { SfIcon } from '../../components/SfIcons';
import type { BibleEraId } from '../../data/bibleWorldTypes';
import { bibleEraToTimelineStopId, type TimelineStopId } from '../../data/eraRulerSpec';
import {
  RAIL_SPACE_ENTRY_LEVEL,
  RAIL_SPACE_PREWARM_U,
  RAIL_TO_SPACE_U,
  SCALE_RULER_STOPS,
  formatGroundSpan,
  getScaleStopByZoom,
  rulerUToCamera,
  rulerUToCosmicLevel,
  zoomToRulerU,
  type ScaleStopId,
} from '../../data/scaleRulerSpec';
import type { WorldCivilizationSpot } from '../../data/worldCivilizations';
import type { SeamlessBasemapStyle, SeamlessCameraTelemetry } from '../../engine/SeamlessAtlasEngine';
import type * as maplibregl from 'maplibre-gl';
import type { MacroLayerState } from '../../engine/seamless/cameraApproach';
import {
  cancelRailHandoffToSpace,
  requestRailHandoff,
  setRailSpaceEntry,
  settleRailHandoff,
} from '../../state/scaleRailHandoff';
import { triggerHaptic } from '../../utils/nativeBridge';
import { armJourney, disarmJourney } from '../../state/cosmicJourney';
import { applyTimelineBrowseToMap } from '../../engine/seamless/timelineBrowseLayers';
import { useEraTimelineController } from './useEraTimelineController';
import { useCastKeepOutU } from './useCastKeepOutU';
import { useJourneyCardClearance } from './useJourneyCardClearance';

export interface SeamlessScaleOverlayProps {
  visible: boolean;
  telemetry: SeamlessCameraTelemetry;
  isDarkBackdrop: boolean;
  selectedCiv: WorldCivilizationSpot | null;
  canResumeDirector: boolean;
  takenOver?: boolean;
  stagePlaceLabel?: string | null;
  hasStageTarget?: boolean;
  activeEra: BibleEraId | 'all';
  bookEraId: BibleEraId;
  basemapStyle: SeamlessBasemapStyle;
  onChangeBasemapStyle: (style: SeamlessBasemapStyle) => void;
  onSyncEraFilter: (era: BibleEraId) => void;
  onRunTimelineAction: (stopId: TimelineStopId | null, bumpMove: boolean, fn: (map: maplibregl.Map, macro: MacroLayerState, phaseOff: boolean, setEra: (e: BibleEraId) => void) => void) => void;
  onCloseCiv: () => void;
  onFlyToCiv: (civ: WorldCivilizationSpot) => void;
  onFlyToHolyLand: () => void;
  onResumeFocus: () => void;
  onScrubCamera: (zoom: number, pitch: number) => void;
  onEaseCamera: (zoom: number, pitch: number) => void;
  onEnterDeepSpace?: () => void;
  onUserTakeover: () => void;
}

export function SeamlessScaleOverlay({
  visible,
  telemetry,
  isDarkBackdrop,
  selectedCiv,
  canResumeDirector,
  takenOver = false,
  stagePlaceLabel = null,
  hasStageTarget = false,
  activeEra,
  bookEraId,
  basemapStyle,
  onChangeBasemapStyle,
  onSyncEraFilter,
  onRunTimelineAction,
  onCloseCiv,
  onFlyToCiv,
  onFlyToHolyLand,
  onResumeFocus,
  onScrubCamera,
  onEaseCamera,
  onEnterDeepSpace,
  onUserTakeover,
}: SeamlessScaleOverlayProps) {
  const [scrubU, setScrubU] = useState<number | null>(null);
  const [rulerEngaged, setRulerEngaged] = useState(false);
  const prewarmedRef = useRef(false);
  // 地面段拉杆挂好：太空交回来的那次交接到此完成，放闸（D-538）
  useEffect(() => settleRailHandoff('ground'), []);

  /** 交给宇宙层。fly：点的是太空段档位，宇宙层就位后飞过去；否则直接落在手拉到的那一级 */
  const handToSpace = (level: number, fly: boolean) => {
    if (!onEnterDeepSpace) return;
    requestRailHandoff('space', () => {
      setRailSpaceEntry(level, fly);
      // 手拖过「地球」进太空：这次松手后镜头自动接手，从地球飞向无限（事项 216）；点档位是明确目的地，
      // 交由飞行界面层按时间加速飞过去、到了接着飞（T9），不用 armJourney
      if (fly) disarmJourney();
      else armJourney();
      triggerHaptic('light');
      onEnterDeepSpace();
    });
  };
  /** 快拉到地球时先把宇宙层的分包和贴图要回来，真交接时不用等（拉远才下载，D-496 / D-505） */
  const prewarmSpace = () => {
    if (prewarmedRef.current) return;
    prewarmedRef.current = true;
    void import('../shell/deepSpacePrewarm').then((m) => m.prewarmDeepSpace(), () => undefined);
  };
  // 路线页底部进度卡片开着时，两侧拉杆整组抬到卡片上方（D-527）
  useJourneyCardClearance();

  const timelineCtrl = useEraTimelineController({
    activeEra,
    bookEraId,
    basemapStyle,
    onChangeBasemapStyle,
    onSyncEraFilter,
    onApplyTimelineStop: (s, e, v, c) =>
      onRunTimelineAction(s, Boolean(c), (map, macro, phaseOff, setEra) =>
        applyTimelineBrowseToMap(map, macro, s, e, v, phaseOff, setEra, c),
      ),
    onUserTakeover,
  });

  // 左侧时代拉杆按住 / 展开档位，或正在浏览别的时代时，人物栏让位隐藏：不和年代档位、停在别处的胶囊、巡览浮条叠在一起（O-34 续）
  useEffect(() => {
    const root = document.documentElement;
    if (rulerEngaged || timelineCtrl.isBrowsing) root.dataset.eraOpen = '1';
    else delete root.dataset.eraOpen;
    return () => {
      delete root.dataset.eraOpen;
    };
  }, [rulerEngaged, timelineCtrl.isBrowsing]);

  useEffect(() => {
    if (timelineCtrl.phase !== 'overview' && timelineCtrl.phase !== 'landing') return;
    const canvasEl = document.querySelector('.seamless-atlas-canvas');
    if (!canvasEl) return;
    const cancel = () => timelineCtrl.cancelPendingLanding();
    canvasEl.addEventListener('pointerdown', cancel, { passive: true });
    canvasEl.addEventListener('wheel', cancel, { passive: true });
    return () => {
      canvasEl.removeEventListener('pointerdown', cancel);
      canvasEl.removeEventListener('wheel', cancel);
    };
  }, [timelineCtrl.phase, timelineCtrl.cancelPendingLanding]);

  // 手还拖着、地图却没跟上（刚从太空交回来，地图引擎晚一步就位）：地图一报镜头就对齐到手的位置
  useEffect(() => {
    if (scrubU === null) return;
    const cam = rulerUToCamera(scrubU);
    if (Math.abs(cam.zoom - telemetry.zoom) > 0.35) onScrubCamera(cam.zoom, cam.pitch);
  }, [telemetry.zoom]);

  const castKeepOutU = useCastKeepOutU(visible);
  const liveU = scrubU ?? zoomToRulerU(telemetry.zoom);
  const previewCam = scrubU !== null ? rulerUToCamera(scrubU) : null;
  const effectiveZoom = previewCam ? previewCam.zoom : telemetry.zoom;
  const activeStop = getScaleStopByZoom(effectiveZoom);
  const spanText = formatGroundSpan(effectiveZoom, telemetry.lat);
  const towardSpace = liveU >= RAIL_TO_SPACE_U - 0.004;
  const stopName = rulerStopLabel(activeStop);
  const homeName = rulerStopLabel(SCALE_RULER_STOPS[0]);
  const readoutTitle = towardSpace ? '太空 · 继续上拉' : `${stopName} · ${spanText}`;
  const readoutHint = towardSpace ? '继续上拉进太阳系、银河系，直到无限' : activeStop.hint;

  const isAwayFromFocus =
    timelineCtrl.isBrowsing ||
    Boolean(selectedCiv) ||
    Boolean(takenOver) ||
    (hasStageTarget ? effectiveZoom < 11.8 : effectiveZoom < 5.2);

  const atFocusStop = !towardSpace && activeStop.id === 'focus';

  const handleSelectStop = (stopId: string) => {
    setScrubU(null);
    timelineCtrl.cancelPendingLanding();
    const stop = SCALE_RULER_STOPS.find((s) => s.id === (stopId as ScaleStopId));
    if (!stop) return;
    if (stop.level !== undefined || stop.zoom === undefined || stop.pitch === undefined) {
      prewarmSpace();
      handToSpace(stop.level ?? RAIL_SPACE_ENTRY_LEVEL, true);
      return;
    }
    if (stopId === 'focus') {
      if (timelineCtrl.isBrowsing) timelineCtrl.exitToLiveStage();
      if (selectedCiv) onCloseCiv();
      if (canResumeDirector) {
        onResumeFocus();
        return;
      }
    }
    onUserTakeover();
    onEaseCamera(stop.zoom, stop.pitch);
  };

  const darkTone = isDarkBackdrop || telemetry.zoom < 3.0;
  const activeBrowseStop = timelineCtrl.currentStop;
  const browseSubText = activeBrowseStop.scripturePromise
    ? activeBrowseStop.scripturePromise
    : timelineCtrl.phase === 'landed'
      ? `核心区域：${activeBrowseStop.landingView.areaLabel} · 同期：${activeBrowseStop.worldCivHint}`
      : `圣经世界总览中 · 同期文明：${activeBrowseStop.worldCivHint}`;

  return (
    <>
      {visible && (
        <EraTimelineRuler
          activeStopId={timelineCtrl.currentStopId}
          homeStopId={bibleEraToTimelineStopId(bookEraId)}
          isBrowsing={timelineCtrl.isBrowsing}
          dark={darkTone}
          onEngagedChange={setRulerEngaged}
          onPreviewStop={(stop) => {
            if (selectedCiv) onCloseCiv();
            timelineCtrl.previewStop(stop);
          }}
          onCommitStop={(stop, fromTap) => {
            if (selectedCiv) onCloseCiv();
            timelineCtrl.commitStop(stop, fromTap);
          }}
          onReturnLive={() => handleSelectStop('focus')}
        />
      )}

      {visible && timelineCtrl.isBrowsing && !rulerEngaged && (
        <div
          className={`era-browse-banner${darkTone ? ' is-dark' : ''}`}
          role="status"
          aria-live="polite"
        >
          <div className="era-browse-banner-copy">
            <div className="era-browse-banner-title">
              <span>{activeBrowseStop.label}</span>
              <span>· {activeBrowseStop.yearSpan}</span>
            </div>
            <div className="era-browse-banner-sub">{browseSubText}</div>
          </div>
        </div>
      )}

      {visible && (
        <AltitudeScaleRuler
          mode="seamless"
          stops={SCALE_RULER_STOPS}
          valueU={liveU}
          dark={darkTone}
          readoutTitle={readoutTitle}
          readoutHint={readoutHint}
          thumb={
            atFocusStop
              ? {
                  icon: 'map-pin',
                  title: isAwayFromFocus ? pickLocaleText(`Back to ${homeName}`, `回${homeName}`) : homeName,
                  sub: stagePlaceLabel || (isAwayFromFocus ? '一键返回' : '经文舞台'),
                  emphasized: isAwayFromFocus,
                  ariaLabel: isAwayFromFocus
                    ? `回到当前经文现场${stagePlaceLabel ? `：${stagePlaceLabel}` : ''}`
                    : `当前位于经文现场${stagePlaceLabel ? `：${stagePlaceLabel}` : ''}，往上拉看${SCALE_RULER_STOPS.slice(1, 5).map(rulerStopLabel).join('、')}`,
                }
              : {
                  icon: towardSpace ? 'galaxy' : activeStop.id === 'earth' ? 'globe' : 'mountain',
                  title: towardSpace ? '太空' : stopName,
                  sub: towardSpace ? '继续上拉' : spanText,
                  ariaLabel: `远近：${towardSpace ? '太空' : `${stopName}，${spanText}`}；轻点或拉回最底回到经文现场`,
                }
          }
          homeStopId="focus"
          homeAway={isAwayFromFocus}
          persistDrag
          thumbKeepOutU={castKeepOutU}
          onScrubStart={() => {
            timelineCtrl.cancelPendingLanding();
            onUserTakeover();
          }}
          onScrubU={(u) => {
            setScrubU(u);
            if (u >= RAIL_SPACE_PREWARM_U) prewarmSpace();
            // 过了交接线：交给宇宙层接着拉；地图同时继续跟手往外退，幕布盖上前不停
            if (u >= RAIL_TO_SPACE_U) handToSpace(rulerUToCosmicLevel(u), false);
            else if (u < RAIL_TO_SPACE_U - 0.03) cancelRailHandoffToSpace();
            const cam = rulerUToCamera(u);
            onScrubCamera(cam.zoom, cam.pitch);
          }}
          onScrubEnd={() => {
            setScrubU(null);
          }}
          onSelectStop={handleSelectStop}
        />
      )}

      {selectedCiv && (
        <footer className="seamless-bottom-dock is-read-pick">
          <section className="seamless-landmark-card" aria-label="同期世界文明对照">
            <div className="seamless-card-head">
              <div className="seamless-card-title-group">
                <h2 className="seamless-card-title">{selectedCiv.civilization}</h2>
                <span className="seamless-cert-badge is-world-civ">同期世界文明</span>
                <span className="seamless-card-region">
                  {selectedCiv.yearSpan} · {selectedCiv.landmarkName}
                </span>
              </div>
              <button
                type="button"
                className="seamless-card-close"
                aria-label="关闭世界文明说明"
                onClick={onCloseCiv}
              >
                <SfIcon name="xmark" size={15} />
              </button>
            </div>
            <p className="seamless-card-summary">
              {selectedCiv.historySummary} {selectedCiv.architectureName}：{selectedCiv.architectureNote}
            </p>
            <blockquote className="seamless-card-sync-note">
              {selectedCiv.bibleSyncNote}
            </blockquote>
            <div className="seamless-card-actions">
              <button
                type="button"
                className="seamless-action-btn is-primary"
                onClick={() => onFlyToCiv(selectedCiv)}
              >
                <SfIcon name="compass" size={14} />
                <span>飞往查看</span>
              </button>
              <button
                type="button"
                className="seamless-action-btn"
                onClick={onFlyToHolyLand}
              >
                <SfIcon name="map-pin" size={14} />
                <span>回到圣地</span>
              </button>
            </div>
          </section>
        </footer>
      )}
    </>
  );
}
