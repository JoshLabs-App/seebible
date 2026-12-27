/**
 * 地图现场聚焦条（动态懒加载，仅在从博物馆「去地图看」直达某建筑细节时出现）
 * 支持查看尺规与时代、上一处/下一处同城连逛、读经及一键返回博物馆原展馆。
 */

import '../../styles/seamless/museum-catalog.css';
import { SfIcon } from '../../components/SfIcons';
import type { Museum3DFocusRequest } from '../../data/archaeology/museumSiteCameras';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { triggerHaptic } from '../../utils/nativeBridge';

interface MuseumSiteFocusBarProps {
  focus: Museum3DFocusRequest;
  onSelectFocus: (next: Museum3DFocusRequest) => void;
  onBackToMuseum: (cityId: string) => void;
  onReadScripture?: (bookId: string, chapter: number) => void;
  onClose: () => void;
}

export function MuseumSiteFocusBar({
  focus,
  onSelectFocus,
  onBackToMuseum,
  onReadScripture,
  onClose,
}: MuseumSiteFocusBarProps) {
  const list = focus.siblings ?? [];
  const idx = typeof focus.siblingIndex === 'number' ? focus.siblingIndex : -1;
  const hasPrev = list.length > 1 && idx >= 0;
  const prevItem = hasPrev ? list[(idx - 1 + list.length) % list.length] : null;
  const nextItem = hasPrev ? list[(idx + 1) % list.length] : null;

  return (
    <aside className="museum-focus-bar" aria-label="考古现场聚焦条">
      <div className="museum-focus-main">
        {focus.imageUrl && (
          <img
            className="museum-focus-thumb"
            src={resolveAssetUrl(focus.imageUrl)}
            alt={focus.titleZh}
            decoding="async"
          />
        )}
        <div className="museum-focus-info">
          <div className="museum-focus-title-row">
            <strong className="museum-focus-title">{focus.titleZh}</strong>
            {focus.certainty && <span className="museum-focus-cert">{focus.certainty}</span>}
          </div>
          <span className="museum-focus-sub">
            {focus.eraLabel}
            {focus.subtitleZh ? ` · ${focus.subtitleZh}` : ''}
          </span>
        </div>
        <button
          type="button"
          className="museum-focus-close"
          aria-label="关闭现场聚焦条"
          onClick={() => {
            triggerHaptic('selection');
            onClose();
          }}
        >
          <SfIcon name="xmark" size={14} />
        </button>
      </div>

      <div className="museum-focus-actions">
        {prevItem && nextItem && (
          <div className="museum-focus-step-group">
            <button
              type="button"
              className="museum-focus-btn"
              onClick={() => {
                triggerHaptic('selection');
                onSelectFocus({ ...prevItem, siblings: list });
              }}
            >
              <SfIcon name="chevron-left" size={13} />
              <span>上一处</span>
            </button>
            <button
              type="button"
              className="museum-focus-btn"
              onClick={() => {
                triggerHaptic('selection');
                onSelectFocus({ ...nextItem, siblings: list });
              }}
            >
              <span>下一处 ({idx + 1}/{list.length})</span>
              <SfIcon name="chevron-right" size={13} />
            </button>
          </div>
        )}
        <div className="museum-focus-right-group">
          {focus.bookId && focus.chapter && onReadScripture && (
            <button
              type="button"
              className="museum-focus-btn"
              onClick={() => {
                triggerHaptic('selection');
                onReadScripture(focus.bookId!, focus.chapter!);
              }}
            >
              <SfIcon name="book-open" size={13} />
              <span>读经</span>
            </button>
          )}
          <button
            type="button"
            className="museum-focus-btn is-primary"
            onClick={() => {
              triggerHaptic('selection');
              onBackToMuseum(focus.cityId);
            }}
          >
            <SfIcon name="museum" size={13} />
            <span>回博物馆</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
