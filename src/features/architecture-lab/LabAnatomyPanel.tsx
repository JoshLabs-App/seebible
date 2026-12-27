import { BiblicalStructure3DViewer } from '../../components/BiblicalStructure3DViewer';
import { IosGroup, IosRow, IosSegmented } from '../../components/IosSheet';
import type { SceneId } from '../../cartridges/types';
import {
  ARCHITECTURE_CUTAWAYS,
  type ArchitectureCutawaySpec,
  type CutawayBuildingId,
  type CutawayHotspot,
} from '../../data/architectureLab';
import type { BiblicalStructureModelId, StructureViewMode } from '../../engine/BiblicalStructures3D';
import { LabCutawayDiagram } from './LabCutawayDiagram';
import { CERTAINTY_META } from './labShared';

export interface LabAnatomyPanelProps {
  activeCutaway: ArchitectureCutawaySpec;
  activeHotspot: CutawayHotspot;
  renderMode: '3d' | '2d';
  viewMode3d: StructureViewMode;
  templeEraVariant: 'solomon_temple' | 'herod_temple';
  arkVariant: 'noah_ark' | 'noah_ark_box';
  onSelectBuilding: (id: CutawayBuildingId) => void;
  onSelectHotspot: (id: string) => void;
  onChangeRenderMode: (mode: '3d' | '2d') => void;
  onChangeViewMode3d: (mode: StructureViewMode) => void;
  onChangeTempleEra: (variant: 'solomon_temple' | 'herod_temple') => void;
  onChangeArkVariant: (variant: 'noah_ark' | 'noah_ark_box') => void;
  onEnter3dScene?: (sceneId: SceneId) => void;
}

export function LabAnatomyPanel({
  activeCutaway,
  activeHotspot,
  renderMode,
  viewMode3d,
  templeEraVariant,
  arkVariant,
  onSelectBuilding,
  onSelectHotspot,
  onChangeRenderMode,
  onChangeViewMode3d,
  onChangeTempleEra,
  onChangeArkVariant,
  onEnter3dScene,
}: LabAnatomyPanelProps) {
  const modelId = (
    activeCutaway.id === 'solomon_vs_herod'
      ? templeEraVariant
      : activeCutaway.id === 'noah_ark'
        ? arkVariant
        : activeCutaway.id
  ) as BiblicalStructureModelId;

  return (
    <>
      <IosGroup header={<span>选择圣经核心建筑</span>}>
        <div className="arch-ios-controls">
          <div className="arch-cutaway-switcher" role="tablist" aria-label="选择圣经核心建筑">
            {ARCHITECTURE_CUTAWAYS.map((spec) => (
              <button
                key={spec.id}
                type="button"
                role="tab"
                aria-selected={activeCutaway.id === spec.id}
                className={`ios-filter-pill${activeCutaway.id === spec.id ? ' is-active' : ''}`}
                onClick={() => onSelectBuilding(spec.id)}
              >
                {spec.name}
              </button>
            ))}
          </div>
        </div>
        <IosRow
          title={activeCutaway.name}
          sub={activeCutaway.overview}
          titleExtra={
            <span className={`arch-cert-badge ${CERTAINTY_META[activeCutaway.certainty].cls}`}>
              {CERTAINTY_META[activeCutaway.certainty].label}
            </span>
          }
        />
        <IosRow
          title="年代与经文"
          sub={`${activeCutaway.era} · ${activeCutaway.scripture} · ${activeCutaway.dimensionsSummary}`}
        />
        {activeCutaway.sceneId && onEnter3dScene && (
          <IosRow
            icon="play"
            title="进入对应 3D 实景"
            onClick={() => {
              if (activeCutaway.sceneId) {
                onEnter3dScene(activeCutaway.sceneId);
              }
            }}
          />
        )}
      </IosGroup>

      <IosGroup header={<span>{activeCutaway.viewModeLabel}</span>}>
        <div className="arch-cutaway-canvas-wrap is-inside-group">
          <div className="arch-cutaway-caption">
            <span>视图模式</span>
            <IosSegmented<'3d' | '2d'>
              label="切换 3D 立体模型或 2D 考据图纸"
              value={renderMode}
              options={[
                { value: '3d', label: '3D 1:1 真立体' },
                { value: '2d', label: '2D 剖面图纸' },
              ]}
              onChange={onChangeRenderMode}
            />
          </div>
          {renderMode === '3d' ? (
            <BiblicalStructure3DViewer
              modelId={modelId}
              viewMode={viewMode3d}
              activeHotspotId={activeHotspot.id}
              onChangeViewMode={onChangeViewMode3d}
              templeEraVariant={activeCutaway.id === 'solomon_vs_herod' ? templeEraVariant : undefined}
              onChangeTempleEra={activeCutaway.id === 'solomon_vs_herod' ? onChangeTempleEra : undefined}
              arkVariant={activeCutaway.id === 'noah_ark' ? arkVariant : undefined}
              onChangeArkVariant={activeCutaway.id === 'noah_ark' ? onChangeArkVariant : undefined}
            />
          ) : (
            <LabCutawayDiagram
              spec={activeCutaway}
              activeHotspotId={activeHotspot.id}
              onSelectHotspot={onSelectHotspot}
            />
          )}
        </div>
      </IosGroup>

      <IosGroup
        header={
          <>
            <span>剖面结构热点 · {activeHotspot.label}</span>
            <span className={`arch-cert-badge ${CERTAINTY_META[activeHotspot.certainty].cls}`}>
              {CERTAINTY_META[activeHotspot.certainty].label}
            </span>
          </>
        }
      >
        <div className="arch-ios-controls">
          <div className="arch-hotspot-pills" aria-label="剖面结构热点">
            {activeCutaway.hotspots.map((spot, idx) => (
              <button
                key={spot.id}
                type="button"
                className={`ios-filter-pill${activeHotspot.id === spot.id ? ' is-active' : ''}`}
                onClick={() => onSelectHotspot(spot.id)}
              >
                <span>{idx + 1}. {spot.label}</span>
              </button>
            ))}
          </div>
        </div>
        <IosRow
          title="尺寸与出处"
          sub={`${activeHotspot.dimensions} · ${activeHotspot.scripture}`}
        />
        <div className="arch-hotspot-quote-wrap">
          <blockquote className="arch-verse-quote">{activeHotspot.verseText}</blockquote>
        </div>
        <IosRow title="神学与敬拜结构" sub={activeHotspot.theology} />
        <IosRow title="考古与历史工程实证" sub={activeHotspot.archaeology} />
      </IosGroup>
    </>
  );
}
