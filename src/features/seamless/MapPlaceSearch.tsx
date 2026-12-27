/**
 * 地图地名搜索入口：顶栏放大镜按钮 + 搜索面板（MapPlaceSearchPanel）。
 * 随顶栏（SeamlessTopHeader）一起懒加载，不占地图主包。选中后交给上层：圣经地点飞过去并弹地点卡，现代地名只飞过去。
 */
import { useCallback, useState } from 'preact/hooks';
import { MapPlaceSearchPanel as Panel, type PlacePick } from './MapPlaceSearchPanel';
import { SfIcon } from '../../components/SfIcons';
import { triggerHaptic } from '../../utils/nativeBridge';

interface MapPlaceSearchProps {
  onPickPlace: (pick: PlacePick) => void;
}

export function MapPlaceSearch({ onPickPlace }: MapPlaceSearchProps) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <div className="map-place-search">
      <button
        type="button"
        className={`seamless-nav-icon${open ? ' is-tool-active' : ''}`}
        title="搜索地名"
        aria-label="搜索地名"
        aria-expanded={open}
        onClick={() => {
          triggerHaptic('selection');
          setOpen((v) => !v);
        }}
      >
        <SfIcon name="search" size={18} />
      </button>
      {open && (
        <Panel
          onClose={close}
          onPick={(pick) => {
            triggerHaptic('selection');
            setOpen(false);
            onPickPlace(pick);
          }}
        />
      )}
    </div>
  );
}
