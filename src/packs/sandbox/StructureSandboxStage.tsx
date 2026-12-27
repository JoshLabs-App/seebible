import { useEffect, useState } from 'preact/hooks';
import { BiblicalStructure3DViewer } from '../../components/BiblicalStructure3DViewer';
import { SfIcon } from '../../components/SfIcons';
import type { StructureViewMode } from '../../engine/BiblicalStructures3D';
import {
  getCutawaySpecForPack,
  markSandboxReady,
  type SandboxPackEntry,
} from './sandboxRegistry';

export interface StructureSandboxStageProps {
  pack: SandboxPackEntry;
  themeMode: 'light' | 'dark';
  onToggleTheme: () => void;
  onBackToList: () => void;
}

export function StructureSandboxStage({
  pack,
  themeMode,
  onToggleTheme,
  onBackToList,
}: StructureSandboxStageProps) {
  const buildingId = pack.buildingId ?? 'noah_ark';
  const spec = getCutawaySpecForPack(pack.cutawaySpecId);
  const [viewMode, setViewMode] = useState<StructureViewMode>('cutaway');
  const [wireframe, setWireframe] = useState(false);
  const [activeHotspotId, setActiveHotspotId] = useState<string | undefined>(
    spec?.hotspots[0]?.id,
  );
  const [templeVariant, setTempleVariant] = useState<'solomon_temple' | 'herod_temple'>(
    buildingId === 'herod_temple' ? 'herod_temple' : 'solomon_temple',
  );
  const [arkVariant, setArkVariant] = useState<'noah_ark' | 'noah_ark_box'>(
    buildingId === 'noah_ark_box' ? 'noah_ark_box' : 'noah_ark',
  );

  useEffect(() => {
    window.__sandboxReady = false;
    setActiveHotspotId(spec?.hotspots[0]?.id);
    if (buildingId === 'herod_temple' || buildingId === 'solomon_temple') {
      setTempleVariant(buildingId);
    }
    if (buildingId === 'noah_ark' || buildingId === 'noah_ark_box') {
      setArkVariant(buildingId);
    }
  }, [pack.id, buildingId]);

  const effectiveModelId =
    buildingId === 'solomon_temple' || buildingId === 'herod_temple'
      ? templeVariant
      : buildingId === 'noah_ark' || buildingId === 'noah_ark_box'
        ? arkVariant
        : buildingId;

  const activeHotspot = spec?.hotspots.find((h) => h.id === activeHotspotId) ?? spec?.hotspots[0];

  return (
    <div className="sb-stage-wrap">
      <header className="sb-topbar">
        <div className="sb-topbar-left">
          <a
            href="?sandbox=list"
            className="sb-btn"
            onClick={(e) => {
              e.preventDefault();
              onBackToList();
            }}
          >
            <SfIcon name="chevron-left" size={14} />
            <span>沙盒目录</span>
          </a>
          <div className="sb-title-block">
            <h1 className="sb-title">{pack.title}</h1>
            <span className="sb-badge">{pack.badgeText}</span>
          </div>
        </div>

        <div className="sb-topbar-controls">
          <div className="sb-seg-group" role="group" aria-label="剖面快捷切换">
            <button
              type="button"
              className={`sb-btn${viewMode === 'cutaway' ? ' is-active' : ''}`}
              onClick={() => setViewMode('cutaway')}
            >
              剖面
            </button>
            <button
              type="button"
              className={`sb-btn${viewMode === 'exterior' ? ' is-active' : ''}`}
              onClick={() => setViewMode('exterior')}
            >
              整装
            </button>
            <button
              type="button"
              className={`sb-btn${viewMode === 'exploded' ? ' is-active' : ''}`}
              onClick={() => setViewMode('exploded')}
            >
              拆解
            </button>
          </div>

          <button
            type="button"
            className={`sb-btn${wireframe ? ' is-active' : ''}`}
            aria-pressed={wireframe}
            onClick={() => setWireframe((v) => !v)}
          >
            <SfIcon name="sparkles" size={13} />
            <span>{wireframe ? '线框已开' : '线框透视'}</span>
          </button>

          <button
            type="button"
            className="sb-btn"
            aria-label="切换日夜主题"
            onClick={onToggleTheme}
          >
            <SfIcon name={themeMode === 'dark' ? 'sun' : 'moon'} size={14} />
            <span>{themeMode === 'dark' ? '日间' : '夜间'}</span>
          </button>

          <a href="/" className="sb-btn sb-btn-primary">
            <SfIcon name="globe" size={13} />
            <span>返回完整世界</span>
          </a>
        </div>
      </header>

      <main className="sb-stage-body">
        <BiblicalStructure3DViewer
          modelId={effectiveModelId}
          viewMode={viewMode}
          activeHotspotId={activeHotspotId}
          onChangeViewMode={setViewMode}
          templeEraVariant={
            buildingId === 'solomon_temple' || buildingId === 'herod_temple'
              ? templeVariant
              : undefined
          }
          onChangeTempleEra={
            buildingId === 'solomon_temple' || buildingId === 'herod_temple'
              ? setTempleVariant
              : undefined
          }
          arkVariant={
            buildingId === 'noah_ark' || buildingId === 'noah_ark_box' ? arkVariant : undefined
          }
          onChangeArkVariant={
            buildingId === 'noah_ark' || buildingId === 'noah_ark_box' ? setArkVariant : undefined
          }
          wireframe={wireframe}
          themeMode={themeMode}
          onReady={() => markSandboxReady(pack.id)}
        />

        {spec && (
          <section className="sb-card" aria-label="考据热点导览">
            <div className="sb-hotspot-row">
              {spec.hotspots.map((spot, idx) => (
                <button
                  key={spot.id}
                  type="button"
                  className={`sb-btn${activeHotspot?.id === spot.id ? ' is-active' : ''}`}
                  onClick={() => setActiveHotspotId(spot.id)}
                >
                  <span>{idx + 1}.</span>
                  <span>{spot.label}</span>
                </button>
              ))}
            </div>
            {activeHotspot && (
              <div className="sb-hotspot-detail">
                <div className="sb-meta-row">
                  <strong className="sb-hotspot-title">{activeHotspot.label}</strong>
                  <span className="sb-pill">{activeHotspot.dimensions}</span>
                  <span className="sb-pill">{activeHotspot.scripture}</span>
                </div>
                <p className="sb-quote">{activeHotspot.verseText}</p>
                <p className="sb-muted">{activeHotspot.archaeology}</p>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
