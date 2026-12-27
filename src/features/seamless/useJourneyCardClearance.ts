/**
 * 路线页底部进度卡片（「××全卷路线 · 1–N 章」）开着时，量出卡片上沿离地图底边多高，
 * 写进 --journey-card-clear。右下「现场 / 回现场」、尺度标尺、时代面板和时代巡览浮条
 * 用 --map-corner-floor（它和 --map-corner-bottom 取大）落脚，整组抬到卡片上方，不再压字（D-527）。
 * 卡片不在时删掉变量，位置回到原来的 --map-corner-bottom。
 */
import { useEffect } from 'preact/hooks';

const CARD_SELECTOR = '.seamless-journey-card';
/** 卡片上沿到「回现场」下沿的间距，与卡片到播放坞同距 */
const GAP_PX = 10;

export function useJourneyCardClearance(): void {
  useEffect(() => {
    const root = document.documentElement;
    const shell = document.querySelector<HTMLElement>('.seamless-atlas-shell');
    if (!shell) return;
    let raf = 0;
    let card: HTMLElement | null = null;
    let dock: HTMLElement | null = null;
    let last = '';

    const write = (value: string) => {
      if (value === last) return;
      last = value;
      if (value) root.style.setProperty('--journey-card-clear', value);
      else root.style.removeProperty('--journey-card-clear');
    };

    const measure = () => {
      raf = 0;
      const next = shell.querySelector<HTMLElement>(CARD_SELECTOR);
      if (next !== card) {
        if (card) sizes.unobserve(card);
        if (next) sizes.observe(next);
        card = next;
        // 宿主报新的底栏高度时，卡片的 bottom 内联样式会变：盯住卡片外层
        const nextDock = next?.parentElement ?? null;
        if (nextDock !== dock) {
          dock = nextDock;
          if (dock) dockAttrs.observe(dock, { attributes: true, attributeFilter: ['style', 'class'] });
        }
      }
      if (!card || card.offsetParent === null) {
        write('');
        return;
      }
      const clear = shell.getBoundingClientRect().bottom - card.getBoundingClientRect().top + GAP_PX;
      write(clear > 0 ? `${Math.round(clear)}px` : '');
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    const sizes = new ResizeObserver(schedule);
    sizes.observe(shell);
    const dockAttrs = new MutationObserver(schedule);
    // 卡片出现 / 收起（外壳直接子节点增减），以及外壳的内嵌偏移、坞隐藏等 class / style 变化
    const shellChanges = new MutationObserver(schedule);
    shellChanges.observe(shell, { childList: true, attributes: true, attributeFilter: ['style', 'class'] });
    measure();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      sizes.disconnect();
      dockAttrs.disconnect();
      shellChanges.disconnect();
      root.style.removeProperty('--journey-card-clear');
    };
  }, []);
}
