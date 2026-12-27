import type { ScaleComparisonItem } from '../../data/architectureLab';

export function renderScaleSilhouette(
  item: ScaleComparisonItem,
  w: number,
  h: number,
  selected: boolean,
) {
  const fillMain = selected ? 'var(--accent-ochre)' : 'var(--world-mudbrick)';
  const fillSub = selected ? 'var(--accent-river)' : 'var(--world-rock-ochre)';
  const stroke = selected ? 'var(--text-primary)' : 'var(--border-strong)';

  switch (item.silhouetteKind) {
    case 'human':
      return (
        <svg
          className="arch-silhouette-svg"
          width={Math.max(18, w)}
          height={Math.max(22, h)}
          viewBox="0 0 24 44"
          aria-hidden="true"
        >
          <circle cx="12" cy="7" r="4.2" fill={fillMain} stroke={stroke} strokeWidth="1.2" />
          <path
            d="M6.5 14.5c0-1.5 2.5-2.5 5.5-2.5s5.5 1 5.5 2.5v13h-3V42h-5V27.5h-3v-13Z"
            fill={fillMain}
            stroke={stroke}
            strokeWidth="1.2"
          />
        </svg>
      );
    case 'boat':
      return (
        <svg className="arch-silhouette-svg" width={w} height={h} viewBox="0 0 120 26" preserveAspectRatio="none" aria-hidden="true">
          <path d="M4 10 Q18 24 60 24 Q102 24 116 10 L108 22 L12 22 Z" fill={fillMain} stroke={stroke} strokeWidth="1.4" />
          <line x1="60" y1="2" x2="60" y2="20" stroke={stroke} strokeWidth="1.5" />
        </svg>
      );
    case 'house':
      return (
        <svg className="arch-silhouette-svg" width={w} height={h} viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true">
          <rect x="4" y="8" width="112" height="32" fill="var(--world-rock-basalt)" stroke={stroke} strokeWidth="1.5" />
          <rect x="20" y="18" width="16" height="22" fill={fillSub} />
          <rect x="52" y="16" width="16" height="12" fill="var(--bg-sheet)" />
          <rect x="84" y="16" width="16" height="12" fill="var(--bg-sheet)" />
        </svg>
      );
    case 'tabernacle':
      return (
        <svg className="arch-silhouette-svg" width={w} height={h} viewBox="0 0 180 34" preserveAspectRatio="none" aria-hidden="true">
          <rect x="2" y="18" width="176" height="16" fill="var(--bg-card-subtle)" stroke={stroke} strokeWidth="1.4" strokeDasharray="4 2" />
          <rect x="24" y="6" width="60" height="28" fill={fillMain} stroke={stroke} strokeWidth="1.4" />
          <rect x="116" y="14" width="20" height="20" fill={fillSub} />
        </svg>
      );
    case 'temple':
      return (
        <svg className="arch-silhouette-svg" width={w} height={h} viewBox="0 0 120 60" preserveAspectRatio="none" aria-hidden="true">
          <rect x="6" y="8" width="92" height="52" fill={fillMain} stroke={stroke} strokeWidth="1.5" />
          <rect x="98" y="16" width="16" height="44" fill={fillSub} stroke={stroke} strokeWidth="1.4" />
          <line x1="106" y1="16" x2="106" y2="60" stroke={stroke} strokeWidth="2" />
        </svg>
      );
    case 'parthenon':
      return (
        <svg className="arch-silhouette-svg" width={w} height={h} viewBox="0 0 180 44" preserveAspectRatio="none" aria-hidden="true">
          <polygon points="6,14 90,2 174,14" fill={fillMain} stroke={stroke} strokeWidth="1.4" />
          <rect x="10" y="14" width="160" height="24" fill="var(--world-altar-stone)" stroke={stroke} strokeWidth="1.3" />
          <rect x="4" y="38" width="172" height="6" fill={fillSub} />
        </svg>
      );
    case 'ark':
      return (
        <svg className="arch-silhouette-svg" width={w} height={h} viewBox="0 0 240 36" preserveAspectRatio="none" aria-hidden="true">
          <rect x="2" y="5" width="236" height="31" fill={fillMain} stroke={stroke} strokeWidth="1.6" />
          <line x1="2" y1="15" x2="238" y2="15" stroke={stroke} strokeWidth="1" opacity="0.55" />
          <line x1="2" y1="25" x2="238" y2="25" stroke={stroke} strokeWidth="1" opacity="0.55" />
          <rect x="2" y="2" width="236" height="3" fill={fillSub} />
        </svg>
      );
    case 'colosseum':
      return (
        <svg className="arch-silhouette-svg" width={w} height={h} viewBox="0 0 220 72" preserveAspectRatio="none" aria-hidden="true">
          <path d="M8 72 L12 10 L150 10 L178 26 L212 36 L212 72 Z" fill={fillMain} stroke={stroke} strokeWidth="1.5" />
          <line x1="12" y1="28" x2="178" y2="28" stroke={stroke} strokeWidth="1" opacity="0.5" />
          <line x1="10" y1="48" x2="212" y2="48" stroke={stroke} strokeWidth="1" opacity="0.5" />
        </svg>
      );
    case 'pyramid':
      return (
        <svg className="arch-silhouette-svg" width={w} height={h} viewBox="0 0 220 140" preserveAspectRatio="none" aria-hidden="true">
          <polygon points="4,140 110,4 216,140" fill={fillMain} stroke={stroke} strokeWidth="1.6" />
          <polygon points="110,4 216,140 138,140" fill={fillSub} opacity="0.45" />
        </svg>
      );
  }
}
