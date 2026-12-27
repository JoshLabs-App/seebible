import type { ChapterCartridge } from '../../cartridges/types';
import { SfIcon } from '../../components/SfIcons';
import {
  BIBLE_LANDMARK_BY_ID,
  BIBLE_ROUTE_BY_ID,
  computeRouteFocusView,
} from '../../data/bibleAllRoutes';
import { WORLD_CIVILIZATIONS } from '../../data/worldCivilizations';
import type { BibleWorldScene } from '../../engine/BibleWorldScene';
import {
  activeBibleRouteId,
  activeGenesisRealmId,
  activeGenesisRouteId,
  cosmicAnchorPins,
  cosmicScaleLevel,
  cosmicScripturePanelOpen,
  projectedPins,
  projectedRealms,
  projectedRouteLabels,
  selectedBibleLandmarkId,
  selectedCosmicBodyId,
  selectedGenesisSpotId,
  selectedLandmarkId,
  selectedWorldCivId,
  showAllGenesisRoutes,
} from '../../state/worldSignals';
import { i18n } from '../../i18n';
import { cosmicDetailsOpen, cosmicLabelFloorY, flyCosmicTo } from '../../state/cosmicJourney';
import { triggerHaptic } from '../../utils/nativeBridge';

export interface StagePinsLayerProps {
  cartridge: ChapterCartridge;
  isGenesisAtlasMode: boolean;
  getWorld: () => BibleWorldScene | null;
  onFlyToLandmark: (landmarkId: string) => void;
  onSyncBibleAtlas: () => void;
}

/** 名牌中心点（外扩半个名牌）是否落在「资料」的经文块里 */
function coversVerse(x: number, y: number): boolean {
  for (const el of document.querySelectorAll('.starfield-verse')) {
    const r = el.getBoundingClientRect();
    if (x > r.left - 44 && x < r.right + 44 && y > r.top - 14 && y < r.bottom + 14) return true;
  }
  return false;
}

export function StagePinsLayer({
  cartridge,
  isGenesisAtlasMode,
  getWorld,
  onFlyToLandmark,
  onSyncBibleAtlas,
}: StagePinsLayerProps) {
  return (
    <div className="pins-layer">
      {isGenesisAtlasMode &&
        projectedRealms.value.map((rl) => {
          if (!rl.visible) return null;
          return (
            <button
              key={rl.id}
              type="button"
              className={`realm-territory-watermark${activeGenesisRealmId.value === rl.id ? ' is-focused' : ''}`}
              style={{ left: `${rl.x}px`, top: `${rl.y}px` }}
              onClick={() => {
                triggerHaptic('selection');
                activeGenesisRealmId.value = rl.id;
                selectedGenesisSpotId.value = null;
                getWorld()?.flyToGenesisRealm(rl.id);
              }}
            >
              <span className="realm-wm-name">{rl.name}</span>
              <span className="realm-wm-sub">{rl.ancientTitle}</span>
            </button>
          );
        })}

      {isGenesisAtlasMode &&
        projectedRouteLabels.value.map((rLabel) => {
          if (!rLabel.visible) return null;
          return (
            <button
              key={rLabel.id}
              type="button"
              className={`map-route-callout${rLabel.isActive ? ' is-active' : ''}`}
              style={{ left: `${rLabel.x}px`, top: `${rLabel.y}px` }}
              onClick={() => {
                triggerHaptic('selection');
                const nextId = activeGenesisRouteId.value === rLabel.id ? null : rLabel.id;
                activeGenesisRouteId.value = nextId;
                selectedGenesisSpotId.value = null;
                activeGenesisRealmId.value = null;
                getWorld()?.setGenesisRouteOverlay(
                  nextId,
                  showAllGenesisRoutes.value,
                  Boolean(nextId),
                );
              }}
            >
              <span className={`legend-swatch tone-${rLabel.tone}`} aria-hidden="true" />
              <span className="map-route-callout-name">{rLabel.shortLabel}</span>
              <span className="map-route-callout-era">{rLabel.eraTag}</span>
            </button>
          );
        })}

      {projectedPins.value.map((pin) => {
        if (!pin.visible) return null;
        if (pin.isMacro) {
          return (
            <button
              key={pin.id}
              type="button"
              className={`world-pin is-genesis-pin${pin.isSelected ? ' is-active' : ''}`}
              style={{ left: `${pin.x}px`, top: `${pin.y}px` }}
              onClick={() => {
                triggerHaptic('selection');
                selectedGenesisSpotId.value = pin.id;
                getWorld()?.flyToMacroSpot(pin.id);
              }}
            >
              <span className="world-pin-head">
                <SfIcon name="map-pin" size={11} />
                <span>{pin.label}</span>
              </span>
              {pin.subTag && <span className="world-pin-elev">{pin.subTag}</span>}
            </button>
          );
        }
        const lm = cartridge.landmarks.find((l) => l.id === pin.id);
        if (!lm) return null;
        const isSel = selectedLandmarkId.value === lm.id;
        const elevText =
          pin.subTag ?? (lm.elevationMeters >= 0 ? `+${lm.elevationMeters}m` : `${lm.elevationMeters}m`);
        return (
          <button
            key={lm.id}
            type="button"
            className={`world-pin${isSel ? ' is-active' : ''}`}
            style={{ left: `${pin.x}px`, top: `${pin.y}px` }}
            onClick={() => onFlyToLandmark(lm.id)}
          >
            <SfIcon name="map-pin" size={12} />
            <span>{pin.label ?? lm.name.split(' · ')[0]}</span>
            <span className="world-pin-elev">{elevText}</span>
          </button>
        );
      })}

      {cosmicAnchorPins.value.map((cp) => {
        if (!cp.visible) return null;
        if (cp.kind === 'sea') {
          return (
            <span
              key={cp.id}
              className="bible-sea-watermark"
              style={{ left: `${cp.x}px`, top: `${cp.y}px` }}
            >
              {cp.label}
            </span>
          );
        }
        if (cp.kind === 'route' && cp.routeId) {
          const eraToneCls =
            cp.eraId === 'acts_paul'
              ? 'tone-joseph'
              : cp.eraId === 'gospels'
                ? 'tone-jacob'
                : cp.eraId === 'exodus_conquest'
                  ? 'tone-esau'
                  : cp.eraId === 'kingdom_exile'
                    ? 'tone-primeval'
                    : 'tone-abraham';
          return (
            <button
              key={cp.id}
              type="button"
              className={`bible-globe-route-tag${cp.isSelected ? ' is-active' : ''}`}
              style={{ left: `${cp.x}px`, top: `${cp.y}px` }}
              onClick={() => {
                triggerHaptic('selection');
                const route = BIBLE_ROUTE_BY_ID.get(cp.routeId!);
                if (!route) return;
                const nextId = activeBibleRouteId.value === route.id ? null : route.id;
                activeBibleRouteId.value = nextId;
                selectedBibleLandmarkId.value = null;
                selectedWorldCivId.value = null;
                onSyncBibleAtlas();
                if (nextId) {
                  const view = computeRouteFocusView(route);
                  getWorld()?.flyToGlobeLatLon(view.lat, view.lon, view.level);
                }
              }}
            >
              <span className={`legend-swatch ${eraToneCls}`} aria-hidden="true" />
              <span>{cp.label}</span>
            </button>
          );
        }
        if (cp.kind === 'civilization' && cp.civilizationId) {
          return (
            <button
              key={cp.id}
              type="button"
              className={`bible-civ-pin${cp.isSelected ? ' is-selected' : ''}`}
              style={{ left: `${cp.x}px`, top: `${cp.y}px` }}
              onClick={() => {
                triggerHaptic('light');
                const civ = WORLD_CIVILIZATIONS.find((c) => c.id === cp.civilizationId);
                if (!civ) return;
                selectedWorldCivId.value = selectedWorldCivId.value === civ.id ? null : civ.id;
                selectedBibleLandmarkId.value = null;
                onSyncBibleAtlas();
                if (selectedWorldCivId.value) {
                  getWorld()?.flyToGlobeLatLon(civ.lat, civ.lon, 0.18);
                }
              }}
            >
              <span className="bible-civ-pin-head">
                <span className="civ-tag-mark">史</span>
                <span className="bible-civ-pin-name">{cp.label}</span>
              </span>
              <span className="bible-civ-pin-sub">{cp.subLabel}</span>
            </button>
          );
        }
        if (cp.kind === 'landmark' && cp.landmarkId) {
          return (
            <button
              key={cp.id}
              type="button"
              className={`bible-landmark-pin${cp.isPrimary ? ' is-primary' : ''}${cp.isSelected ? ' is-selected' : ''}${cp.sceneId ? ' has-3d-scene' : ''}`}
              style={{ left: `${cp.x}px`, top: `${cp.y}px` }}
              onClick={() => {
                triggerHaptic('selection');
                const sp = BIBLE_LANDMARK_BY_ID.get(cp.landmarkId!);
                if (!sp) return;
                selectedBibleLandmarkId.value =
                  selectedBibleLandmarkId.value === sp.id ? null : sp.id;
                selectedWorldCivId.value = null;
                onSyncBibleAtlas();
                if (selectedBibleLandmarkId.value) {
                  getWorld()?.flyToGlobeLatLon(
                    sp.lat,
                    sp.lon,
                    Math.min(0.22, cosmicScaleLevel.value),
                  );
                }
              }}
            >
              <span className="bible-landmark-pin-head">
                <SfIcon name="book-open" size={10} />
                <strong>{cp.label}</strong>
                {cp.sceneId && <span className="bible-pin-3d-dot">3D</span>}
              </span>
              <span className="bible-landmark-pin-sub">{cp.subLabel}</span>
            </button>
          );
        }
        // 太空段天体名称：自动飞行和手动都显示；名字按语言取；不压经文（落在经文块里的不出）
        const spaceName = cp.nameKey ? (i18n.value.cosmic.names[cp.nameKey] ?? cp.label) : cp.label;
        if (cosmicScaleLevel.value >= 1.24 && cp.y > cosmicLabelFloorY.value - 16) return null;
        // 「资料」展开时，名牌别压在经文块上（被选中的那颗照常显示，保证看得见名字）
        if (cosmicDetailsOpen.value && !cp.isSelected && coversVerse(cp.x, cp.y)) return null;
        const plain = !cosmicDetailsOpen.value && cosmicScaleLevel.value >= 1.24;
        return (
          <button
            key={cp.id}
            type="button"
            data-pin={cp.id}
            title={plain ? undefined : cp.subLabel}
            className={`cosmic-anchor-pin${cp.isPrimary ? ' is-primary' : ''}${cp.isCompact ? ' is-compact' : ''}${cp.isBelow ? ' is-below' : ''}${cp.isSelected ? ' is-selected' : ''}${plain ? ' is-plain' : ''}`}
            style={{ left: `${cp.x}px`, top: `${cp.y}px`, opacity: cp.alpha ?? 1 }}
            onClick={() => {
              triggerHaptic('selection');
              if (cp.bodyId) {
                selectedCosmicBodyId.value = cp.bodyId;
                cosmicScripturePanelOpen.value = true;
                getWorld()?.setSelectedCosmicBody(cp.bodyId);
                if (cp.bodyId === 'earth' && cosmicScaleLevel.value >= 1.8) {
                  flyCosmicTo(getWorld(), 1.5);
                }
                return;
              }
              flyCosmicTo(getWorld(), cp.targetLevel);
            }}
          >
            {cp.isCompact ? (
              <>
                <span className="cosmic-planet-dot" />
                <span className="cosmic-planet-short">{spaceName}</span>
              </>
            ) : (
              <>
                <SfIcon name={cp.isPrimary ? 'map-pin' : 'globe'} size={12} />
                <div className="cosmic-anchor-copy">
                  <strong>{cp.label}</strong>
                  <span>{cp.subLabel}</span>
                </div>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
