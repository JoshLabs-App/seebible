/**
 * 展品卡「3D 转着看」按钮 + 全屏查看层（O-64）。展馆页与单件详情页共用这一个组件。
 * 没有对应模型的展品不渲染任何东西；点开才动态加载 three 与模型，关闭即释放。
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { SfIcon } from '../../components/SfIcons';
import { museumModelTitle, museumModelUrl } from '../../data/archaeology/museumModels';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { useLazyComponent } from './seamlessHelpers';
import '../../styles/seamless/museum-detail.css';
import '../../styles/seamless/museum-3d.css';

export function Museum3DButton({ cardId, nameZh }: { cardId: string; nameZh: string }) {
  const url = museumModelUrl(cardId);
  const [open, setOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [imageTourOpen, setImageTourOpen] = useState(false);
  const isSolomonTemple = cardId === 'solomon_temple_complex';
  const TourView = useLazyComponent(isSolomonTemple && tourOpen, () => import('./TempleTourViewer').then((m) => m.TempleTourViewer));
  const ImageTourView = useLazyComponent(isSolomonTemple && imageTourOpen, () => import('./TempleImageTour').then((m) => m.TempleImageTour));
  if (!url && !isSolomonTemple) return null;
  return (
    <>
      {isSolomonTemple && (
        <button type="button" className="museum-card-open-hint" onClick={() => setImageTourOpen(true)}>
          <SfIcon name="museum" size={13} />
          <span>进入导览</span>
        </button>
      )}
      {isSolomonTemple && (
        <button type="button" className="museum-card-open-hint" onClick={() => setTourOpen(true)}>
          <SfIcon name="cube" size={13} />
          <span>3D 示意模型</span>
        </button>
      )}
      {url && !isSolomonTemple && (
        <button type="button" className="museum-card-open-hint" onClick={() => setOpen(true)}>
          <SfIcon name="cube" size={13} />
          <span>3D 转着看</span>
        </button>
      )}
      {open && url && <Museum3DViewer url={url} nameZh={museumModelTitle(cardId, nameZh)} onClose={() => setOpen(false)} />}
      {tourOpen && TourView && <TourView onClose={() => setTourOpen(false)} />}
      {imageTourOpen && ImageTourView && <ImageTourView onClose={() => setImageTourOpen(false)} />}
    </>
  );
}

function Museum3DViewer({ url, nameZh, onClose }: { url: string; nameZh: string; onClose: () => void }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    let stage: { dispose: () => void } | null = null;
    let alive = true;
    void import('../../engine/museumModelStage')
      .then(({ mountMuseumModelStage }) => {
        if (alive && hostRef.current) stage = mountMuseumModelStage(hostRef.current, resolveAssetUrl(url), setState);
      })
      .catch(() => alive && setState('failed'));
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      alive = false;
      stage?.dispose();
      window.removeEventListener('keydown', onKey);
    };
  }, [url]);

  return (
    <div className="museum-3d-layer" role="dialog" aria-label={`${nameZh} 3D 模型`} onClick={onClose}>
      <figure onClick={(e) => e.stopPropagation()}>
        <div ref={hostRef} className="museum-3d-stage" />
        {state !== 'ready' && (
          <div className="museum-3d-status">{state === 'failed' ? '模型暂时打不开' : '正在载入模型…'}</div>
        )}
        <figcaption>
          <strong>{nameZh}</strong>
          <span>按经文与考古资料复原的示意模型，尺寸以展品卡为准 · 拖动旋转，双指或滚轮缩放</span>
        </figcaption>
        <button type="button" className="museum-3d-close" aria-label="关闭" onClick={onClose}>
          <SfIcon name="xmark" size={14} />
        </button>
      </figure>
    </div>
  );
}
