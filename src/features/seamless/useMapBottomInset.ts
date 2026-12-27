/**
 * 实测底部浮层（读经卡片 / 播放条）顶边到屏幕底的距离，推给地图做底部内边距，
 * 让镜头中心落在露出来的地图区域中间，而不是整屏中间（JOSHUA 2026-12-05）。
 */
import { useEffect, useRef } from 'preact/hooks';
import type { MutableRef } from 'preact/hooks';
import type { SeamlessAtlasEngine } from '../../engine/SeamlessAtlasEngine';

/** 读经卡片（cosmic-awe-bar）与旧版路线坞，哪个在就量哪个 */
const DOCK_SELECTOR = '.cosmic-awe-bar, .seamless-journey-dock, .home-showcase-poster';
/** 地名 / 路线资料卡：手机上占满宽度时也要让开，否则地名处的图片被卡片挡住（D-518） */
const CARD_SELECTOR = '.seamless-landmark-card';

function visibleCard(): HTMLElement | null {
  const el = document.querySelector<HTMLElement>(CARD_SELECTOR);
  return el && el.offsetParent !== null && el.offsetWidth > window.innerWidth * 0.7 ? el : null;
}

export function useMapBottomInset(engineRef: MutableRef<SeamlessAtlasEngine | null>, ready: unknown, reading: boolean): void {
  const hadCard = useRef(false);
  useEffect(() => {
    let raf = 0;
    let tries = 0;
    let observed: Element | null = null;
    const ro = new ResizeObserver(() => measure());
    function measure() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const engine = engineRef.current;
        const card = visibleCard();
        const dock =
          card ?? [...document.querySelectorAll<HTMLElement>(DOCK_SELECTOR)].find((el) => el.offsetParent !== null) ?? null;
        if (dock && dock !== observed) {
          if (observed) ro.unobserve(observed);
          ro.observe(dock);
          observed = dock;
        }
        // 引擎异步建好、浮层挂载晚：最多再等约 2 秒
        if ((!engine || !dock) && tries++ < 120) {
          measure();
          return;
        }
        if (!engine) return;
        const vh = window.innerHeight;
        const inset = dock && dock.offsetParent !== null ? vh - dock.getBoundingClientRect().top : 0;
        engine.setBottomInset(Math.min(Math.max(inset, 0), vh * 0.6), hadCard.current || card !== null, reading ? 0.24 : 0.4);
        hadCard.current = card !== null;
      });
    }
    window.addEventListener('resize', measure);
    measure();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [engineRef, ready, reading]);
}
