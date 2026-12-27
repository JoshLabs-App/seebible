import { useEffect, useMemo, useState } from 'preact/hooks';
import { IosSheet } from '../../components/IosSheet';
import type { SceneId } from '../../cartridges/types';
import {
  ARCHITECTURE_CUTAWAYS,
  SCALE_COMPARISON_ITEMS,
  type CutawayBuildingId,
} from '../../data/architectureLab';
import type { StructureViewMode } from '../../engine/BiblicalStructures3D';
import { LabAnatomyPanel } from './LabAnatomyPanel';
import { LabSidebarSelector } from './LabSidebarSelector';
import { LabSpecsComparison } from './LabSpecsComparison';
import type { ArchitectureLabTab, ZoomMode } from './labShared';
import '../../styles/architecture.css';

export type { ArchitectureLabTab } from './labShared';

export interface ArchitectureLabModalProps {
  open: boolean;
  initialTab?: ArchitectureLabTab;
  initialBuilding?: CutawayBuildingId;
  initialViewMode?: StructureViewMode;
  onEnter3dScene?: (sceneId: SceneId) => void;
  onClose: () => void;
}

export function ArchitectureLabModal({
  open,
  initialTab = 'scale',
  initialBuilding = 'noah_ark',
  initialViewMode = 'cutaway',
  onEnter3dScene,
  onClose,
}: ArchitectureLabModalProps) {
  const [activeTab, setActiveTab] = useState<ArchitectureLabTab>(initialTab);
  const [zoomMode, setZoomMode] = useState<ZoomMode>('temple');
  const [checkedIds, setCheckedIds] = useState<string[]>(() =>
    SCALE_COMPARISON_ITEMS.map((i) => i.id),
  );
  const [selectedScaleId, setSelectedScaleId] = useState<string>('scale_noah_ark');

  const [activeCutawayId, setActiveCutawayId] = useState<CutawayBuildingId>(initialBuilding);
  const [activeHotspotId, setActiveHotspotId] = useState<string>(() => {
    const spec =
      ARCHITECTURE_CUTAWAYS.find((c) => c.id === initialBuilding) ?? ARCHITECTURE_CUTAWAYS[0];
    return spec.hotspots[0].id;
  });
  const [renderMode, setRenderMode] = useState<'3d' | '2d'>('3d');
  const [viewMode3d, setViewMode3d] = useState<StructureViewMode>(initialViewMode);
  const [templeEraVariant, setTempleEraVariant] = useState<'solomon_temple' | 'herod_temple'>(
    'solomon_temple',
  );
  const [arkVariant, setArkVariant] = useState<'noah_ark' | 'noah_ark_box'>('noah_ark');

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setActiveCutawayId(initialBuilding);
      setViewMode3d(initialViewMode);
      const spec =
        ARCHITECTURE_CUTAWAYS.find((c) => c.id === initialBuilding) ?? ARCHITECTURE_CUTAWAYS[0];
      if (spec.hotspots[0]) {
        setActiveHotspotId(spec.hotspots[0].id);
      }
    }
  }, [open, initialTab, initialBuilding, initialViewMode]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const visibleScaleItems = useMemo(
    () => SCALE_COMPARISON_ITEMS.filter((item) => checkedIds.includes(item.id)),
    [checkedIds],
  );

  const selectedScaleItem = useMemo(
    () =>
      SCALE_COMPARISON_ITEMS.find((i) => i.id === selectedScaleId) ??
      visibleScaleItems[0] ??
      SCALE_COMPARISON_ITEMS[0],
    [selectedScaleId, visibleScaleItems],
  );

  const activeCutaway = useMemo(
    () =>
      ARCHITECTURE_CUTAWAYS.find((c) => c.id === activeCutawayId) ??
      ARCHITECTURE_CUTAWAYS[0],
    [activeCutawayId],
  );

  const activeHotspot = useMemo(
    () =>
      activeCutaway.hotspots.find((h) => h.id === activeHotspotId) ??
      activeCutaway.hotspots[0],
    [activeCutaway, activeHotspotId],
  );

  if (!open) return null;

  const toggleScaleItem = (id: string) => {
    setCheckedIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 2) return prev;
        const next = prev.filter((item) => item !== id);
        if (selectedScaleId === id && next[0]) {
          setSelectedScaleId(next[0]);
        }
        return next;
      }
      return [...prev, id];
    });
  };

  const applyScalePreset = (preset: 'all' | 'biblical' | 'galilee_jerusalem') => {
    if (preset === 'all') {
      setCheckedIds(SCALE_COMPARISON_ITEMS.map((i) => i.id));
      return;
    }
    if (preset === 'biblical') {
      const next = SCALE_COMPARISON_ITEMS.filter(
        (i) => i.category === 'reference' || i.category === 'biblical',
      ).map((i) => i.id);
      setCheckedIds(next);
      setSelectedScaleId('scale_sinai_tabernacle');
      return;
    }
    setCheckedIds([
      'scale_human',
      'scale_galilee_boat',
      'scale_capernaum_house',
      'scale_sinai_tabernacle',
      'scale_solomon_temple',
    ]);
    setSelectedScaleId('scale_solomon_temple');
  };

  const selectCutawayBuilding = (id: CutawayBuildingId) => {
    setActiveCutawayId(id);
    const target = ARCHITECTURE_CUTAWAYS.find((c) => c.id === id);
    if (target && target.hotspots[0]) {
      setActiveHotspotId(target.hotspots[0].id);
    }
  };

  return (
    <IosSheet
      className="is-lab"
      title="圣经建筑实验室"
      subtitle="同地平线比例尺与核心圣经建筑剖面 · 1 肘 ≈ 0.457 米"
      ariaLabel="圣经建筑比例与剖面实验室"
      onClose={onClose}
      headerExtra={
        <LabSidebarSelector
          activeTab={activeTab}
          onSelectTab={setActiveTab}
        />
      }
    >
      {activeTab === 'scale' ? (
        <LabSpecsComparison
          zoomMode={zoomMode}
          onChangeZoomMode={setZoomMode}
          checkedIds={checkedIds}
          onToggleItem={toggleScaleItem}
          onApplyPreset={applyScalePreset}
          visibleItems={visibleScaleItems}
          selectedItem={selectedScaleItem}
          onSelectItem={setSelectedScaleId}
          onEnter3dScene={onEnter3dScene}
        />
      ) : (
        <LabAnatomyPanel
          activeCutaway={activeCutaway}
          activeHotspot={activeHotspot}
          renderMode={renderMode}
          viewMode3d={viewMode3d}
          templeEraVariant={templeEraVariant}
          arkVariant={arkVariant}
          onSelectBuilding={selectCutawayBuilding}
          onSelectHotspot={setActiveHotspotId}
          onChangeRenderMode={setRenderMode}
          onChangeViewMode3d={setViewMode3d}
          onChangeTempleEra={setTempleEraVariant}
          onChangeArkVariant={setArkVariant}
          onEnter3dScene={onEnter3dScene}
        />
      )}
    </IosSheet>
  );
}
