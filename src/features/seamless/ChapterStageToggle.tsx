import { SfIcon } from '../../components/SfIcons';
import { triggerHaptic } from '../../utils/nativeBridge';

/**
 * 顶栏「本章演出」入口按钮。
 *
 * 独立成文件是为了让 SeamlessTopHeader 与 SeamlessAtlasView 都不越过 800 行上限，
 * 同时不把浮层本体（体积较大）拖进首屏 chunk。
 */
export function ChapterStageToggle({
  open,
  onToggle,
}: {
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className={`seamless-nav-icon${open ? ' is-tool-active' : ''}`}
      title="本章演出：分镜、地点与考据"
      aria-label="本章演出"
      aria-pressed={open}
      onClick={() => {
        triggerHaptic('selection');
        onToggle();
      }}
    >
      <SfIcon name="lineage" size={18} />
    </button>
  );
}
