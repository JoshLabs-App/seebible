/**
 * 历史纵深与圣地真实海拔剖面面板（HistoryElevationPanel）
 *
 * 三大核心视图：
 * 1. 「帝国与两约」：8 大古帝国疆域更替滑块，重点解析「两约之间 400 年」如何衔接旧约与新约
 * 2. 「千年切片」：耶路撒冷 / 巴比伦 / 以弗所 / 罗马时光切片交互进度条，动态对比城垣面积、建筑高度与人口演变
 * 3. 「圣地海拔剖面」：纯 SVG 高精度真实高程折线图（含 0m 海平面与负海拔裂谷），点击节点直飞 4K 地球坐标
 */

import { useEffect, useMemo, useState } from 'preact/hooks';
import type { ArchaeologicalCertainty, SceneId } from '../cartridges/types';
import type { BibleEraId } from '../data/bibleWorldTypes';
import {
  CITY_TIMELAPSE_CATALOG,
  TIMELAPSE_CITY_OPTIONS,
  type TimelapseCityId,
} from '../data/cityTimelapseExtras';
import {
  ELEVATION_PROFILES,
  IMPERIAL_EPOCHS,
  type ElevationProfileSpec,
  type ElevationSamplePoint,
} from '../data/historicalAtlasLayers';
import { IosGroup, IosRow, IosSegmented, IosSheet } from './IosSheet';
import { SfIcon } from './SfIcons';
import '../styles/history-layers.css';

export type HistoryPanelTab = 'empires' | 'jerusalem' | 'elevation';

export interface HistoryElevationPanelProps {
  open: boolean;
  isDarkTheme: boolean;
  onFlyToLatLon: (lat: number, lon: number, level: number) => void;
  onSelectEra?: (eraId: BibleEraId) => void;
  onSelectEpoch?: (epochId: string | null) => void;
  onEnter3dScene?: (sceneId: SceneId) => void;
  onClose: () => void;
}

const CERTAINTY_LABELS: Record<ArchaeologicalCertainty, { label: string; cls: string }> = {
  certain: { label: '考古确凿', cls: 'cert-certain' },
  mainstream: { label: '主流拟定', cls: 'cert-mainstream' },
  debated: { label: '两说并陈', cls: 'cert-debated' },
};

interface SvgProfileGeometry {
  polylinePoints: string;
  areaPath: string;
  zeroLineY: number | null;
  minLineY: number;
  maxLineY: number;
  nodes: {
    point: ElevationSamplePoint;
    x: number;
    y: number;
    isBelowSea: boolean;
  }[];
}

function buildSvgProfileGeometry(profile: ElevationProfileSpec): SvgProfileGeometry {
  const width = 360;
  const height = 186;
  const padLeft = 38;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const minE = profile.minElevationM;
  const maxE = profile.maxElevationM;
  const spanE = Math.max(1, maxE - minE);
  const totalDist = Math.max(1, profile.totalDistanceKm);

  const toX = (distKm: number) => padLeft + (distKm / totalDist) * plotW;
  const toY = (elevM: number) => padTop + ((maxE - elevM) / spanE) * plotH;

  const nodes = profile.points.map((point) => ({
    point,
    x: Number(toX(point.distanceKm).toFixed(1)),
    y: Number(toY(point.elevationM).toFixed(1)),
    isBelowSea: point.elevationM < 0,
  }));

  const polylinePoints = nodes.map((n) => `${n.x},${n.y}`).join(' ');
  const baselineY = Number(toY(minE).toFixed(1));
  const firstX = nodes[0]?.x ?? padLeft;
  const lastX = nodes[nodes.length - 1]?.x ?? width - padRight;
  const areaPath =
    nodes.length > 0
      ? `M ${firstX},${baselineY} ` +
        nodes.map((n) => `L ${n.x},${n.y}`).join(' ') +
        ` L ${lastX},${baselineY} Z`
      : '';

  const zeroLineY = minE < 0 && maxE > 0 ? Number(toY(0).toFixed(1)) : null;

  return {
    polylinePoints,
    areaPath,
    zeroLineY,
    minLineY: baselineY,
    maxLineY: padTop,
    nodes,
  };
}

export function HistoryElevationPanel({
  open,
  isDarkTheme,
  onFlyToLatLon,
  onSelectEra,
  onSelectEpoch,
  onEnter3dScene,
  onClose,
}: HistoryElevationPanelProps) {
  const [activeTab, setActiveTab] = useState<HistoryPanelTab>('empires');
  const [empireIdx, setEmpireIdx] = useState<number>(4); // 默认定位在「两约之间 400 年」
  const [epochOverlayCleared, setEpochOverlayCleared] = useState<boolean>(false);
  const [timelapseCityId, setTimelapseCityId] = useState<TimelapseCityId>('jerusalem');
  const [sliceIdx, setSliceIdx] = useState<number>(5); // 默认定位在耶路撒冷「大希律扩建圣殿」
  const [profileId, setProfileId] = useState<string>(ELEVATION_PROFILES[0].id);
  const [selectedPointId, setSelectedPointId] = useState<string>(
    ELEVATION_PROFILES[0].points[2].id,
  );

  const currentEpoch = IMPERIAL_EPOCHS[empireIdx] ?? IMPERIAL_EPOCHS[0];
  const currentCity = CITY_TIMELAPSE_CATALOG[timelapseCityId];
  const currentSlices = currentCity.slices;
  const currentSlice = currentSlices[sliceIdx] ?? currentSlices[0];
  const currentProfile = useMemo(
    () => ELEVATION_PROFILES.find((p) => p.id === profileId) ?? ELEVATION_PROFILES[0],
    [profileId],
  );
  const svgGeo = useMemo(() => buildSvgProfileGeometry(currentProfile), [currentProfile]);

  const selectedPoint = useMemo(
    () =>
      currentProfile.points.find((pt) => pt.id === selectedPointId) ??
      currentProfile.points[0],
    [currentProfile, selectedPointId],
  );

  useEffect(() => {
    if (!open || !onSelectEpoch) return;
    if (activeTab === 'empires' && !epochOverlayCleared) {
      onSelectEpoch(currentEpoch.id);
    }
  }, [open, activeTab, epochOverlayCleared, currentEpoch.id, onSelectEpoch]);

  if (!open) return null;

  const handleClose = () => {
    onSelectEpoch?.(null);
    onClose();
  };

  const handleSelectEmpire = (idx: number) => {
    const clamped = Math.max(0, Math.min(IMPERIAL_EPOCHS.length - 1, idx));
    setEmpireIdx(clamped);
    setEpochOverlayCleared(false);
    const epoch = IMPERIAL_EPOCHS[clamped];
    if (epoch) {
      onSelectEpoch?.(epoch.id);
      onFlyToLatLon(epoch.focusView[0], epoch.focusView[1], epoch.focusView[2]);
    }
  };

  const handleClearEpochOverlay = () => {
    setEpochOverlayCleared(true);
    onSelectEpoch?.(null);
  };

  const handleSelectCity = (nextCityId: TimelapseCityId) => {
    setTimelapseCityId(nextCityId);
    setSliceIdx(0);
    const firstSlice = CITY_TIMELAPSE_CATALOG[nextCityId].slices[0];
    if (firstSlice) {
      onFlyToLatLon(firstSlice.focusLatLon[0], firstSlice.focusLatLon[1], firstSlice.focusLatLon[2]);
    }
  };

  const handleSelectSlice = (idx: number) => {
    const clamped = Math.max(0, Math.min(currentSlices.length - 1, idx));
    setSliceIdx(clamped);
    const slice = currentSlices[clamped];
    if (slice) {
      onFlyToLatLon(slice.focusLatLon[0], slice.focusLatLon[1], slice.focusLatLon[2]);
    }
  };

  const handleSwitchProfile = (nextId: string) => {
    setProfileId(nextId);
    const found = ELEVATION_PROFILES.find((p) => p.id === nextId);
    if (found && found.points.length > 0) {
      const mid = found.points[Math.floor(found.points.length / 2)];
      setSelectedPointId(mid.id);
      onFlyToLatLon(mid.lat, mid.lon, 0.16);
    }
  };

  const handleSelectElevationPoint = (pt: ElevationSamplePoint) => {
    setSelectedPointId(pt.id);
    onFlyToLatLon(pt.lat, pt.lon, 0.16);
  };

  const epochCert = CERTAINTY_LABELS[currentEpoch.certainty];
  const sliceCert = CERTAINTY_LABELS[currentSlice.certainty];

  return (
    <IosSheet
      className="is-wide"
      title="历史纵深与海拔"
      subtitle="帝国演变 · 圣城千年 · 圣地海拔剖面"
      ariaLabel="历史纵深与圣地海拔剖面"
      darkSurface={isDarkTheme}
      onClose={handleClose}
      headerExtra={
        <IosSegmented<HistoryPanelTab>
          label="历史与海拔模块切换"
          value={activeTab}
          options={[
            { value: 'empires', label: '帝国与两约' },
            { value: 'jerusalem', label: '千年切片' },
            { value: 'elevation', label: '海拔剖面' },
          ]}
          onChange={setActiveTab}
        />
      }
    >
      {activeTab === 'empires' && (
        <>
          <IosGroup header={<span>古帝国疆域更替（滑块或点选时期）</span>}>
            <div className="history-stepper-inner">
              <div className="history-stepper-head">
                <span className="history-year-pill">{currentEpoch.yearLabel}</span>
                <div className="history-stepper-actions">
                  <button
                    type="button"
                    className="history-step-btn"
                    disabled={empireIdx <= 0}
                    aria-label="上一历史时期"
                    onClick={() => handleSelectEmpire(empireIdx - 1)}
                  >
                    <SfIcon name="chevron-left" size={15} />
                  </button>
                  <span className="history-step-counter">
                    {empireIdx + 1} / {IMPERIAL_EPOCHS.length}
                  </span>
                  <button
                    type="button"
                    className="history-step-btn"
                    disabled={empireIdx >= IMPERIAL_EPOCHS.length - 1}
                    aria-label="下一历史时期"
                    onClick={() => handleSelectEmpire(empireIdx + 1)}
                  >
                    <SfIcon name="chevron-right" size={15} />
                  </button>
                  {onSelectEpoch && (
                    <button
                      type="button"
                      className="history-step-btn"
                      disabled={epochOverlayCleared}
                      title="清除球面疆域叠加"
                      aria-label="清除球面疆域叠加"
                      onClick={handleClearEpochOverlay}
                    >
                      <SfIcon name="xmark" size={14} />
                    </button>
                  )}
                </div>
              </div>

              <input
                type="range"
                className="history-range-slider"
                min={0}
                max={IMPERIAL_EPOCHS.length - 1}
                step={1}
                value={empireIdx}
                aria-label="古帝国历史年代滑块"
                onInput={(e) => handleSelectEmpire(Number((e.target as HTMLInputElement).value))}
              />

              <div className="history-chip-strip">
                {IMPERIAL_EPOCHS.map((epoch, idx) => (
                  <button
                    key={epoch.id}
                    type="button"
                    className={`ios-filter-pill${idx === empireIdx ? ' is-active' : ''}`}
                    onClick={() => handleSelectEmpire(idx)}
                  >
                    {epoch.shortName}
                  </button>
                ))}
              </div>
            </div>
          </IosGroup>

          <IosGroup
            header={
              <>
                <span>{currentEpoch.empireName}</span>
                <span className={`history-cert-badge ${epochCert.cls}`}>{epochCert.label}</span>
              </>
            }
          >
            <IosRow
              icon="map-pin"
              title={`核心都城：${currentEpoch.capitalName}`}
              value={`${currentEpoch.territoryPoints.length} 处疆域轮廓`}
            />
            <IosRow title="圣经救赎脉络" sub={currentEpoch.bibleContext} />
            <IosRow title="同期世界坐标" sub={currentEpoch.worldContext} />
            <IosRow title="历史转折关键" sub={currentEpoch.keyShift} />
          </IosGroup>

          {currentEpoch.subPhases && currentEpoch.subPhases.length > 0 && (
            <IosGroup
              header={<span>两约之间 400 年五段衔接（前 430 至前 4）</span>}
            >
              {currentEpoch.subPhases.map((phase) => (
                <IosRow
                  key={phase.label}
                  title={phase.label}
                  value={phase.years}
                  sub={phase.note}
                />
              ))}
            </IosGroup>
          )}

          <IosGroup>
            <IosRow
              icon="compass"
              title="飞抵帝国疆域中心"
              onClick={() =>
                onFlyToLatLon(
                  currentEpoch.focusView[0],
                  currentEpoch.focusView[1],
                  currentEpoch.focusView[2],
                )
              }
            />
            {onSelectEra && (
              <IosRow
                icon="globe"
                title="切换地图时代"
                onClick={() => onSelectEra(currentEpoch.eraId)}
              />
            )}
            {onEnter3dScene && currentEpoch.featuredSceneId && (
              <IosRow
                icon="sparkles"
                title="进入 3D 实景"
                onClick={() => onEnter3dScene(currentEpoch.featuredSceneId!)}
              />
            )}
          </IosGroup>
        </>
      )}

      {activeTab === 'jerusalem' && (
        <>
          <div className="ios-group-wrap">
            <IosSegmented<TimelapseCityId>
              label="千年时光切片城市切换"
              value={timelapseCityId}
              options={TIMELAPSE_CITY_OPTIONS}
              onChange={handleSelectCity}
            />
          </div>

          <IosGroup
            header={
              <>
                <span>{currentCity.name}千年时光切片</span>
                <span>{currentCity.subtitle}</span>
              </>
            }
          >
            <div className="history-stepper-inner">
              <div className="history-stepper-head">
                <span className="history-year-pill">{currentSlice.yearLabel}</span>
                <div className="history-stepper-actions">
                  <button
                    type="button"
                    className="history-step-btn"
                    disabled={sliceIdx <= 0}
                    aria-label={`上一${currentCity.name}切片`}
                    onClick={() => handleSelectSlice(sliceIdx - 1)}
                  >
                    <SfIcon name="chevron-left" size={15} />
                  </button>
                  <span className="history-step-counter">
                    {sliceIdx + 1} / {currentSlices.length}
                  </span>
                  <button
                    type="button"
                    className="history-step-btn"
                    disabled={sliceIdx >= currentSlices.length - 1}
                    aria-label={`下一${currentCity.name}切片`}
                    onClick={() => handleSelectSlice(sliceIdx + 1)}
                  >
                    <SfIcon name="chevron-right" size={15} />
                  </button>
                </div>
              </div>

              <input
                type="range"
                className="history-range-slider"
                min={0}
                max={currentSlices.length - 1}
                step={1}
                value={sliceIdx}
                aria-label={`${currentCity.name}千年时光滑块`}
                onInput={(e) =>
                  handleSelectSlice(Number((e.target as HTMLInputElement).value))
                }
              />

              <div className="history-timeline-nodes">
                {currentSlices.map((slice, idx) => (
                  <button
                    key={slice.id}
                    type="button"
                    className={`history-timeline-node ${
                      idx === sliceIdx ? 'is-active' : ''
                    }`}
                    onClick={() => handleSelectSlice(idx)}
                  >
                    <span className="history-node-year">{slice.yearLabel}</span>
                    <span className="history-node-name">{slice.title}</span>
                  </button>
                ))}
              </div>
            </div>
          </IosGroup>

          <IosGroup
            header={
              <>
                <span>{currentSlice.title}</span>
                <span className={`history-cert-badge ${sliceCert.cls}`}>{sliceCert.label}</span>
              </>
            }
          >
            <div className="history-bars-group-ios">
              <div className="history-metric-bar">
                <div className="history-metric-head">
                  <span>城垣范围对比</span>
                  <strong>{currentSlice.walledAreaLabel}</strong>
                </div>
                <div className="history-progress-track">
                  <div
                    className="history-progress-fill is-area"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(
                          6,
                          Math.round((currentSlice.walledAreaHa / currentCity.maxAreaHa) * 100),
                        ),
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div className="history-metric-bar">
                <div className="history-metric-head">
                  <span>代表建筑制高点</span>
                  <strong>约 {currentSlice.structureHeightM} 米</strong>
                </div>
                <div className="history-progress-track">
                  <div
                    className="history-progress-fill is-height"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(
                          8,
                          Math.round(
                            (currentSlice.structureHeightM / currentCity.maxHeightM) * 100,
                          ),
                        ),
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>
            <IosRow title="人口规模估算" sub={currentSlice.populationEstimate} />
            <IosRow title="核心地标构筑" sub={currentSlice.keyStructure} />
            <IosRow
              title={`圣经经文与考古史实（${currentSlice.scriptureRef}）`}
              sub={currentSlice.historicalFact}
            />
          </IosGroup>

          <IosGroup>
            <IosRow
              icon="map-pin"
              title={currentCity.flyLabel}
              onClick={() =>
                onFlyToLatLon(
                  currentSlice.focusLatLon[0],
                  currentSlice.focusLatLon[1],
                  currentSlice.focusLatLon[2],
                )
              }
            />
            {onEnter3dScene && currentSlice.sceneId && (
              <IosRow
                icon="sparkles"
                title={currentSlice.sceneId === 'kingdom' ? '进入所罗门圣殿 3D' : '进入 3D 实景'}
                onClick={() => onEnter3dScene(currentSlice.sceneId!)}
              />
            )}
          </IosGroup>
        </>
      )}

      {activeTab === 'elevation' && (
        <>
          <IosGroup
            header={
              <>
                <span>选择海拔剖面路线</span>
                <span>共 {ELEVATION_PROFILES.length} 条</span>
              </>
            }
          >
            {ELEVATION_PROFILES.map((profile) => {
              const active = profile.id === currentProfile.id;
              return (
                <IosRow
                  key={profile.id}
                  selected={active}
                  title={profile.title}
                  sub={profile.subtitle}
                  value={`跨度 ${profile.totalDistanceKm} km`}
                  trailing={active ? <SfIcon name="check" size={16} className="ios-check-ico" /> : undefined}
                  onClick={() => handleSwitchProfile(profile.id)}
                />
              );
            })}
          </IosGroup>

          <IosGroup header={<span>{currentProfile.title} · 高程剖面图（点击节点飞抵坐标）</span>}>
            <div className="history-svg-card-ios">
              <div className="history-svg-wrap">
                <svg
                  viewBox="0 0 360 186"
                  className="history-elevation-svg"
                  role="img"
                  aria-label={`${currentProfile.title} 真实海拔剖面图`}
                >
                  <line
                    x1="38"
                    y1={svgGeo.maxLineY}
                    x2="342"
                    y2={svgGeo.maxLineY}
                    className="elev-grid-line"
                  />
                  <text x="34" y={svgGeo.maxLineY + 3} className="elev-axis-text">
                    +{currentProfile.maxElevationM}m
                  </text>

                  <line
                    x1="38"
                    y1={svgGeo.minLineY}
                    x2="342"
                    y2={svgGeo.minLineY}
                    className="elev-grid-line"
                  />
                  <text x="34" y={svgGeo.minLineY + 3} className="elev-axis-text">
                    {currentProfile.minElevationM}m
                  </text>

                  {svgGeo.zeroLineY !== null && (
                    <g>
                      <line
                        x1="38"
                        y1={svgGeo.zeroLineY}
                        x2="342"
                        y2={svgGeo.zeroLineY}
                        className="elev-sea-line"
                      />
                      <text x="34" y={svgGeo.zeroLineY + 3} className="elev-sea-text">
                        0m
                      </text>
                      <text x="340" y={svgGeo.zeroLineY - 4} className="elev-sea-tag">
                        海平面 0m
                      </text>
                    </g>
                  )}

                  <path d={svgGeo.areaPath} className="elev-area-fill" />
                  <polyline points={svgGeo.polylinePoints} className="elev-line-stroke" />

                  {svgGeo.nodes.map((node) => {
                    const isSelected = node.point.id === selectedPoint.id;
                    return (
                      <g
                        key={node.point.id}
                        className="elev-node-group"
                        onClick={() => handleSelectElevationPoint(node.point)}
                      >
                        <circle cx={node.x} cy={node.y} r="14" className="elev-node-hit" />
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r={isSelected ? 5.5 : 4}
                          className={`elev-node-dot ${
                            node.isBelowSea ? 'is-below-sea' : 'is-above-sea'
                          } ${isSelected ? 'is-selected' : ''}`}
                        />
                        <text x={node.x} y={node.y - 9} className="elev-node-val">
                          {node.point.elevationM > 0
                            ? `+${node.point.elevationM}m`
                            : `${node.point.elevationM}m`}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="history-point-chips">
                {currentProfile.points.map((pt) => (
                  <button
                    key={pt.id}
                    type="button"
                    className={`ios-filter-pill${pt.id === selectedPoint.id ? ' is-active' : ''}`}
                    onClick={() => handleSelectElevationPoint(pt)}
                  >
                    <span>{pt.label}</span>
                    <strong>{pt.elevationM > 0 ? `+${pt.elevationM}m` : `${pt.elevationM}m`}</strong>
                  </button>
                ))}
              </div>
            </div>
          </IosGroup>

          <IosGroup
            header={
              <>
                <span>
                  {selectedPoint.label}（
                  {selectedPoint.elevationM > 0
                    ? `+${selectedPoint.elevationM}m`
                    : `${selectedPoint.elevationM}m`}
                  ）
                </span>
                <span>距起点 {selectedPoint.distanceKm} km</span>
              </>
            }
          >
            <IosRow title="地形说明" sub={selectedPoint.note} />
            <IosRow
              title={`圣经地理原理解析（${currentProfile.scriptureRef}）`}
              sub={currentProfile.biblePrinciple}
            />
            <IosRow
              icon="map-pin"
              title={`飞抵 ${selectedPoint.label}`}
              onClick={() =>
                onFlyToLatLon(selectedPoint.lat, selectedPoint.lon, 0.16)
              }
            />
          </IosGroup>
        </>
      )}
    </IosSheet>
  );
}
