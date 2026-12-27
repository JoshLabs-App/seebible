import type { ArchitectureCutawaySpec } from '../../data/architectureLab';

export interface LabCutawayDiagramProps {
  spec: ArchitectureCutawaySpec;
  activeHotspotId: string;
  onSelectHotspot: (id: string) => void;
}

export function LabCutawayDiagram({
  spec,
  activeHotspotId,
  onSelectHotspot,
}: LabCutawayDiagramProps) {
  const isSelected = (id: string) => activeHotspotId === id;

  return (
    <svg
      className="arch-cutaway-svg"
      viewBox="0 0 800 380"
      role="img"
      aria-label={`${spec.name} 交互剖面考据图`}
    >
      <rect x="0" y="0" width="800" height="380" rx="12" fill="var(--bg-card-subtle)" stroke="var(--border-subtle)" />
      <line x1="24" y1="342" x2="776" y2="342" stroke="var(--border-strong)" strokeWidth="2" />

      {spec.id === 'tabernacle' && (
        <g>
          <rect x="44" y="52" width="712" height="276" rx="4" fill="var(--bg-card)" stroke="var(--border-strong)" strokeWidth="2.5" strokeDasharray="8 4" />
          <rect x="748" y="142" width="12" height="96" fill="var(--accent-ochre)" />
          <text x="720" y="132" fontSize="11" fill="var(--text-secondary)" textAnchor="end">
            东侧门帘 (20 肘)
          </text>
          <rect x="92" y="118" width="308" height="144" fill="var(--world-rock-sand)" stroke="var(--accent-covenant)" strokeWidth="2.5" />
          <rect x="92" y="86" width="308" height="28" fill="var(--world-rock-deep)" stroke="var(--border-strong)" strokeWidth="1.5" />
          <line x1="205" y1="118" x2="205" y2="262" stroke="var(--accent-river)" strokeWidth="4" strokeDasharray="5 3" />
          <rect x="132" y="174" width="34" height="26" rx="2" fill="var(--accent-ochre)" stroke="var(--text-primary)" strokeWidth="1.5" />
          <rect x="260" y="138" width="28" height="16" fill="var(--accent-ochre)" />
          <circle cx="274" cy="236" r="10" fill="var(--accent-ochre)" />
          <rect x="220" y="180" width="18" height="18" fill="var(--accent-covenant)" />
          <circle cx="496" cy="190" r="16" fill="var(--accent-river-soft)" stroke="var(--accent-river)" strokeWidth="2" />
          <rect x="568" y="164" width="52" height="52" fill="var(--accent-warn-soft)" stroke="var(--accent-warn)" strokeWidth="2.2" />
          <text x="148" y="282" fontSize="11" fill="var(--text-secondary)" textAnchor="middle">
            至圣所 (10×10 肘)
          </text>
          <text x="302" y="282" fontSize="11" fill="var(--text-secondary)" textAnchor="middle">
            圣所 (20×10 肘)
          </text>
          <text x="560" y="282" fontSize="11" fill="var(--text-secondary)" textAnchor="middle">
            外院：洗濯盆与铜祭坛
          </text>
        </g>
      )}

      {spec.id === 'noah_ark' && (
        <g>
          <rect x="84" y="112" width="632" height="186" fill="var(--world-mudbrick)" stroke="var(--text-primary)" strokeWidth="2.5" />
          <rect x="76" y="84" width="648" height="10" fill="var(--world-rock-deep)" stroke="var(--text-primary)" strokeWidth="1.5" />
          <rect x="84" y="94" width="632" height="18" fill="var(--bg-sheet)" stroke="var(--accent-river)" strokeWidth="1.5" strokeDasharray="6 3" />
          <line x1="92" y1="172" x2="708" y2="172" stroke="var(--text-primary)" strokeWidth="2.5" />
          <line x1="92" y1="230" x2="708" y2="230" stroke="var(--text-primary)" strokeWidth="2.5" />
          {[180, 260, 340, 420, 500, 580, 650].map((vx) => (
            <line key={vx} x1={vx} y1="114" x2={vx} y2="296" stroke="var(--border-strong)" strokeWidth="1.2" strokeDasharray="4 4" />
          ))}
          <rect x="130" y="240" width="28" height="54" fill="var(--accent-ochre)" stroke="var(--text-primary)" strokeWidth="1.8" />
          <text x="400" y="74" fontSize="11.5" fill="var(--text-secondary)" textAnchor="middle">
            300 肘长 (137 米) × 50 肘宽 (22.9 米) × 30 肘高 (13.7 米) · 平顶长方体木箱
          </text>
          <text x="688" y="146" fontSize="11" fill="var(--text-primary)" textAnchor="end">上层</text>
          <text x="688" y="206" fontSize="11" fill="var(--text-primary)" textAnchor="end">中层</text>
          <text x="688" y="268" fontSize="11" fill="var(--text-primary)" textAnchor="end">下层</text>
        </g>
      )}

      {spec.id === 'solomon_vs_herod' && (
        <g>
          <rect x="78" y="186" width="172" height="118" fill="var(--world-rock-sand)" stroke="var(--accent-covenant)" strokeWidth="2.2" />
          <rect x="250" y="202" width="52" height="102" fill="var(--world-mudbrick)" stroke="var(--text-primary)" strokeWidth="1.8" />
          <line x1="276" y1="204" x2="276" y2="304" stroke="var(--accent-ochre)" strokeWidth="4" />
          <line x1="148" y1="186" x2="148" y2="304" stroke="var(--accent-river)" strokeWidth="2.5" />
          <text x="188" y="330" fontSize="11.5" fill="var(--text-primary)" textAnchor="middle">
            所罗门圣殿 (前 966 年 · 高约 13.7 米)
          </text>
          <rect x="342" y="256" width="410" height="64" fill="var(--world-altar-stone)" stroke="var(--text-primary)" strokeWidth="2" />
          <rect x="472" y="84" width="164" height="172" fill="var(--bg-card)" stroke="var(--accent-ochre)" strokeWidth="2.4" />
          <rect x="492" y="132" width="62" height="124" fill="var(--accent-river-soft)" stroke="var(--accent-river)" strokeWidth="2" />
          <text x="548" y="336" fontSize="11.5" fill="var(--text-primary)" textAnchor="middle">
            希律第二圣殿 (主前 20 年扩建 · 台基 485 米 · 门楼高约 45 米)
          </text>
        </g>
      )}

      {spec.id === 'capernaum_synagogue' && (
        <g>
          <rect x="112" y="86" width="576" height="168" fill="var(--bg-card)" stroke="var(--border-strong)" strokeWidth="2" />
          <text x="400" y="106" fontSize="11" fill="var(--text-muted)" textAnchor="middle">
            上层：主后 4-5 世纪白色石灰岩会堂重修遗迹（非耶稣时期）
          </text>
          <rect x="112" y="254" width="576" height="58" fill="var(--world-rock-basalt)" stroke="var(--text-primary)" strokeWidth="2.4" />
          <text x="400" y="290" fontSize="11.5" fill="var(--text-on-accent)" textAnchor="middle">
            下层原基：主后 1 世纪黑色玄武岩墙基（耶稣实际讲道原址）
          </text>
          <rect x="146" y="158" width="146" height="94" fill="var(--bg-card-subtle)" stroke="var(--border-strong)" strokeWidth="1.5" />
          <rect x="344" y="186" width="112" height="66" fill="var(--accent-ochre-soft)" stroke="var(--accent-ochre)" strokeWidth="1.8" />
          <rect x="526" y="162" width="120" height="90" fill="var(--accent-river-soft)" stroke="var(--accent-river)" strokeWidth="1.8" />
        </g>
      )}

      {spec.hotspots.map((spot, idx) => {
        const active = isSelected(spot.id);
        return (
          <g
            key={spot.id}
            className="arch-hotspot-zone"
            role="button"
            tabIndex={0}
            aria-label={`查看 ${spot.label}`}
            onClick={() => onSelectHotspot(spot.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectHotspot(spot.id);
              }
            }}
          >
            <rect
              x={spot.x}
              y={spot.y}
              width={spot.w}
              height={spot.h}
              rx="4"
              fill={active ? 'var(--accent-river-soft)' : 'transparent'}
              stroke={active ? 'var(--accent-river)' : 'transparent'}
              strokeWidth={active ? 2.2 : 0}
            />
            <circle
              cx={spot.pinX}
              cy={spot.pinY}
              r={active ? 14 : 12}
              fill={active ? 'var(--accent-river)' : 'var(--accent-ochre)'}
              stroke="var(--bg-card)"
              strokeWidth="2"
            />
            <text
              x={spot.pinX}
              y={spot.pinY + 4}
              fontSize="11"
              fontWeight="700"
              fill="var(--text-on-accent)"
              textAnchor="middle"
            >
              {idx + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
