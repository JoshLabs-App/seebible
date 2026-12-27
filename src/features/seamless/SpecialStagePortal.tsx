/**
 * 真实 3D 圣地大地图 ⇄ 特别章 3D 奇观舞台 懒加载桥接器（零首包膨胀）
 */

import { SfIcon } from '../../components/SfIcons';
import type { SpecialChapterCatalogEntry } from '../../data/specials/catalog';
import { triggerHaptic } from '../../utils/nativeBridge';
import { useLazyComponent } from './seamlessHelpers';

export interface SpecialStagePortalProps {
  /** 正在飞抵或开启中的目标特别章 */
  activeEntry: SpecialChapterCatalogEntry | null;
  phase: 'idle' | 'flying' | 'open';
  /** 当前读经页面匹配到的特别章（用于底部引导胶囊） */
  matchedEntry: SpecialChapterCatalogEntry | null;
  showEntryPill: boolean;
  onLaunch: (entry: SpecialChapterCatalogEntry) => void;
  onSkipFlight: () => void;
  onClose: () => void;
}

export function SpecialStagePortal({
  activeEntry,
  phase,
  matchedEntry,
  showEntryPill,
  onLaunch,
  onSkipFlight,
  onClose,
}: SpecialStagePortalProps) {
  const SpecialViewComp = useLazyComponent(phase === 'open' && Boolean(activeEntry), () =>
    import('../special/SpecialChapterView').then((m) => m.SpecialChapterView),
  );

  return (
    <>
      {showEntryPill && matchedEntry && phase === 'idle' && (
        <button
          type="button"
          className="sp-map-entry-pill"
          onClick={() => {
            triggerHaptic('selection');
            onLaunch(matchedEntry);
          }}
          aria-label={`进入 ${matchedEntry.title} 3D 奇观舞台`}
        >
          <span className="sp-map-entry-icon" aria-hidden="true">
            <SfIcon name={matchedEntry.icon} size={14} />
          </span>
          <span className="sp-map-entry-label">{matchedEntry.title}</span>
          <span className="sp-map-entry-tag">3D 奇观 · {matchedEntry.actsCount} 幕</span>
          <SfIcon name="chevron-right" size={13} />
        </button>
      )}

      {phase === 'flying' && activeEntry && (
        <button
          type="button"
          className="sp-flyin-toast"
          onClick={() => {
            triggerHaptic('light');
            onSkipFlight();
          }}
          aria-label={`正在飞抵 ${activeEntry.placeLabel}，点击立即进入 3D 奇观`}
        >
          <SfIcon name={activeEntry.icon} size={14} />
          <span>
            飞抵 {activeEntry.placeLabel} · 即将潜入「{activeEntry.title}」
          </span>
          <span className="sp-flyin-skip">立即进入</span>
        </button>
      )}

      {phase === 'open' && activeEntry && (
        <div className="sp-portal-stage" role="dialog" aria-label={`${activeEntry.title} 3D 奇观舞台`}>
          {SpecialViewComp && (
            <SpecialViewComp
              specialId={activeEntry.id}
              backLabel="返回地图"
              onBack={onClose}
            />
          )}
        </div>
      )}
    </>
  );
}
