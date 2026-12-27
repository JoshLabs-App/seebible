import { useRef, useState } from 'preact/hooks';
import { IosGroup, IosRow, IosSegmented } from '../../components/IosSheet';
import type { SceneId } from '../../cartridges/types';
import {
  SCALE_COMPARISON_ITEMS,
  type ScaleComparisonItem,
} from '../../data/architectureLab';
import { CERTAINTY_META, ZOOM_CONFIG, type ZoomMode } from './labShared';
import { renderScaleSilhouette } from './LabScaleSilhouettes';

export interface LabSpecsComparisonProps {
  zoomMode: ZoomMode;
  onChangeZoomMode: (mode: ZoomMode) => void;
  checkedIds: string[];
  onToggleItem: (id: string) => void;
  onApplyPreset: (preset: 'all' | 'biblical' | 'galilee_jerusalem') => void;
  visibleItems: ScaleComparisonItem[];
  selectedItem: ScaleComparisonItem;
  onSelectItem: (id: string) => void;
  onEnter3dScene?: (sceneId: SceneId) => void;
}

export function LabSpecsComparison({
  zoomMode,
  onChangeZoomMode,
  checkedIds,
  onToggleItem,
  onApplyPreset,
  visibleItems,
  selectedItem,
  onSelectItem,
  onEnter3dScene,
}: LabSpecsComparisonProps) {
  const scaleStageRef = useRef<HTMLDivElement | null>(null);
  const scaleDragRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startScrollLeft: 0,
  });
  const [isDraggingScale, setIsDraggingScale] = useState(false);

  const zoom = ZOOM_CONFIG[zoomMode];

  const handleScalePointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const stage = scaleStageRef.current;
    if (!stage) return;
    scaleDragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startScrollLeft: stage.scrollLeft,
    };
  };

  const handleScalePointerMove = (e: PointerEvent) => {
    const drag = scaleDragRef.current;
    const stage = drag.active ? scaleStageRef.current : null;
    if (!drag.active || !stage) return;
    const dx = e.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) > 5) {
      drag.moved = true;
      setIsDraggingScale(true);
    }
    if (drag.moved) {
      stage.scrollLeft = drag.startScrollLeft - dx;
    }
  };

  const handleScalePointerEnd = () => {
    if (!scaleDragRef.current.active) return;
    scaleDragRef.current.active = false;
    setIsDraggingScale(false);
    setTimeout(() => {
      scaleDragRef.current.moved = false;
    }, 0);
  };

  const handleScaleWheel = (e: WheelEvent) => {
    const stage = scaleStageRef.current;
    if (!stage) return;
    if (e.shiftKey && stage.scrollWidth > stage.clientWidth) {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        stage.scrollLeft += e.deltaY;
        e.preventDefault();
      }
      return;
    }
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      const modalBody = stage.closest('.ios-sheet-body');
      if (modalBody && modalBody.scrollHeight > modalBody.clientHeight) {
        modalBody.scrollTop += e.deltaY;
        e.preventDefault();
      }
    }
  };

  return (
    <>
      <IosGroup header={<span>缩放倍率与对比建筑</span>}>
        <div className="arch-ios-controls">
          <IosSegmented<ZoomMode>
            label="缩放倍率"
            value={zoomMode}
            options={(Object.keys(ZOOM_CONFIG) as ZoomMode[]).map((mode) => ({
              value: mode,
              label: ZOOM_CONFIG[mode].label,
            }))}
            onChange={onChangeZoomMode}
          />

          <div className="arch-preset-pills" aria-label="对比组合预设">
            <button type="button" className="ios-filter-pill" onClick={() => onApplyPreset('all')}>
              全选 9 项
            </button>
            <button type="button" className="ios-filter-pill" onClick={() => onApplyPreset('biblical')}>
              圣经建筑组
            </button>
            <button
              type="button"
              className="ios-filter-pill"
              onClick={() => onApplyPreset('galilee_jerusalem')}
            >
              人体至圣殿近景
            </button>
          </div>

          <div className="arch-checklist" aria-label="勾选对比建筑">
            {SCALE_COMPARISON_ITEMS.map((item) => {
              const checked = checkedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`arch-check-chip${checked ? ' is-checked' : ''}`}
                  aria-pressed={checked}
                  onClick={() => onToggleItem(item.id)}
                >
                  <span className="arch-check-dot" aria-hidden="true" />
                  <span>{item.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </IosGroup>

      <IosGroup header={<span>同地平线真实尺度画布（左右拖动 · 点选建筑查看考据）</span>}>
        <div
          ref={scaleStageRef}
          className={`arch-scale-stage is-inside-group${isDraggingScale ? ' is-dragging' : ''}`}
          aria-label={zoom.hint}
          onPointerDown={handleScalePointerDown}
          onPointerMove={handleScalePointerMove}
          onPointerUp={handleScalePointerEnd}
          onPointerCancel={handleScalePointerEnd}
          onPointerLeave={handleScalePointerEnd}
          onWheel={handleScaleWheel}
        >
          <div className="arch-horizon-track">
            <div className="arch-scale-gridlines" aria-hidden="true">
              {zoom.gridMeters.map((m) => (
                <div
                  key={m}
                  className="arch-grid-line"
                  style={{ bottom: `${Math.round(m * zoom.pxPerM) + 8}px` }}
                >
                  <span className="arch-grid-label">{m} m</span>
                </div>
              ))}
            </div>

            {visibleItems.map((item) => {
              const isSelected = selectedItem.id === item.id;
              const drawW = Math.max(14, Math.min(340, Math.round(item.lengthM * zoom.pxPerM)));
              const drawH = Math.max(12, Math.min(220, Math.round(item.heightM * zoom.pxPerM)));
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`arch-scale-unit${isSelected ? ' is-selected' : ''}`}
                  onClick={() => {
                    if (scaleDragRef.current.moved) return;
                    onSelectItem(item.id);
                  }}
                >
                  <span className="arch-scale-metrics">
                    长 {item.lengthM}m · 高 {item.heightM}m
                  </span>
                  <div className="arch-silhouette-box">
                    {renderScaleSilhouette(item, drawW, drawH, isSelected)}
                  </div>
                  <div className="arch-unit-footer">
                    <img className="arch-unit-thumb" src={item.spriteUrl} alt="" loading="lazy" />
                    <span className="arch-unit-name">{item.name}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </IosGroup>

      <IosGroup
        header={
          <>
            <span>{selectedItem.name}</span>
            <span className={`arch-cert-badge ${CERTAINTY_META[selectedItem.certainty].cls}`}>
              {CERTAINTY_META[selectedItem.certainty].label}
            </span>
          </>
        }
      >
        <div className="arch-detail-card is-inside-group">
          <img className="arch-detail-thumb" src={selectedItem.spriteUrl} alt={selectedItem.name} />
          <div className="arch-detail-main">
            <div className="arch-meta-grid">
              <span className="arch-meta-pill">
                实测：{selectedItem.lengthM}m × {selectedItem.widthM}m × 高 {selectedItem.heightM}m
              </span>
              <span className="arch-meta-pill">{selectedItem.cubitNote}</span>
              <span className="arch-meta-pill">{selectedItem.era}</span>
              <span className="arch-meta-pill">{selectedItem.scripture}</span>
            </div>
            <p className="arch-detail-desc">{selectedItem.summary}</p>
            <p className="arch-detail-note">{selectedItem.architecturalNote}</p>
          </div>
        </div>
        {selectedItem.sceneId && onEnter3dScene && (
          <IosRow
            icon="play"
            title="进入对应 3D 实景"
            onClick={() => {
              if (selectedItem.sceneId) {
                onEnter3dScene(selectedItem.sceneId);
              }
            }}
          />
        )}
      </IosGroup>
    </>
  );
}
