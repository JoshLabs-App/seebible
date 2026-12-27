/**
 * 右侧远近拉杆给人物栏让位（D-538）。
 *
 * 手机竖屏上人物栏排满五位时，右边会伸到拉杆胶囊走的那一列底下；胶囊离开「现场」往上拉就压住第四、五位。
 * 这里量出人物栏在拉杆轨道上占的那一段（换算成 0..1），交给 AltitudeScaleRuler 的 thumbKeepOutU：
 * 这一段里大胶囊停在人物栏上方，真实位置用轨道上的小圆钮表示。人物栏收起、没有人物、
 * 或屏幕够宽（人物栏够不到胶囊那一列）时返回 0，拉杆照常。
 */
import { useEffect, useState } from 'preact/hooks';

const PANEL = '.stage-cast-panel';
const TRACK = '.scale-ruler[data-side="right"] .scale-ruler-track';
const PILL = '.scale-ruler[data-side="right"] .scale-ruler-thumb';
/** 胶囊与人物栏之间留的空 */
const GAP_PX = 6;

function measure(): number {
  const panel = document.querySelector<HTMLElement>(PANEL);
  const track = document.querySelector<HTMLElement>(TRACK);
  const pill = document.querySelector<HTMLElement>(PILL);
  if (!panel || !track || !pill) return 0;
  const p = panel.getBoundingClientRect();
  const t = track.getBoundingClientRect();
  const w = pill.offsetWidth;
  const h = pill.offsetHeight;
  if (p.width < 1 || p.height < 1 || t.height < 1) return 0;
  // 人物栏右沿够不到胶囊那一列：不用让
  if (p.right + GAP_PX <= t.right - w) return 0;
  // 胶囊中心最低能到哪：胶囊下沿在人物栏上沿之上留一个间距
  const centerY = p.top - GAP_PX - h / 2;
  const u = (t.bottom - centerY) / t.height;
  if (!(u > 0.02)) return 0;
  return Math.min(0.6, Math.round(u * 1000) / 1000);
}

export function useCastKeepOutU(enabled: boolean): number {
  const [u, setU] = useState(0);
  useEffect(() => {
    if (!enabled) {
      setU(0);
      return;
    }
    let raf = 0;
    const run = () => {
      raf = 0;
      setU(measure());
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(run);
    };
    schedule();
    // 人物栏展开 / 收起、换章换人、播放坞变高、窗口变化都会改位置：盯住地图壳的子树与尺寸
    const shell = document.querySelector<HTMLElement>('.seamless-atlas-shell');
    const sizes = new ResizeObserver(schedule);
    const tree = new MutationObserver(schedule);
    if (shell) {
      sizes.observe(shell);
      tree.observe(shell, { childList: true, subtree: true });
    }
    window.addEventListener('resize', schedule);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      sizes.disconnect();
      tree.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [enabled]);
  return u;
}
