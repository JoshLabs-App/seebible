import { effect } from '@preact/signals';
import { cosmicAnchorPins } from '../../state/worldSignals';
import { earthTexturesArrived } from './deepSpaceEarthWarm';

/**
 * 地图与太空交接的「沉入深空」过渡（D-506）。
 *
 * 以前无缝地图拉到最远时直接卸掉地图、换上 3D 宇宙，中间是一刀硬切（冷开时还会空一下）。
 * 现在交接分三段：① 地图继续跟手往外拉的同时，一层深空色幕 0.26 秒渐显盖上；
 * ② 幕全黑后再切换；③ 新画面真正画出第一帧（太空：宇宙层回报第一帧；回地图：地图首帧事件）后幕 0.52 秒渐隐，
 * 地球 / 地图从深空里浮出来。最多垫一段时间，到点也一定揭幕。系统设了「减少动态效果」就照旧直接切。
 */
const FADE_IN_MS = 260;
const FADE_OUT_MS = 520;
/** 揭幕前等地球贴图的最长时间 */
const TEXTURE_WAIT_MS = 2500;
/** 与 utils/bootCurtain.ts 里 announceMapFirstFrame 派发的事件同名：地图画出首帧 */
const MAP_FIRST_FRAME_EVENT = 'kd:map-first-frame';

let busy = false;

function reducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function runVeiled(doSwitch: () => void, waitReady: (ready: () => void) => () => void, maxWaitMs: number): void {
  if (busy || typeof document === 'undefined' || reducedMotion()) {
    doSwitch();
    return;
  }
  busy = true;
  // 地图退场时已经自己盖了一层同色的幕（.is-exiting-space）：这里直接接上，不再等一遍渐显
  const alreadyDark = Boolean(document.querySelector('.seamless-atlas-shell.is-exiting-space'));
  const veil = document.createElement('div');
  veil.setAttribute('aria-hidden', 'true');
  veil.dataset.deepSpaceVeil = '';
  Object.assign(veil.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '9000',
    background: 'var(--cosmic-void)',
    opacity: alreadyDark ? '1' : '0',
    pointerEvents: 'none',
    transition: alreadyDark ? 'none' : `opacity ${FADE_IN_MS}ms ease-in`,
    willChange: 'opacity',
  });
  document.body.appendChild(veil);
  requestAnimationFrame(() => requestAnimationFrame(() => (veil.style.opacity = '1')));

  window.setTimeout(() => {
    let done = false;
    let stopWaiting: (() => void) | null = null;
    const reveal = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      stopWaiting?.();
      // 多等两帧，确认新画面已上屏再揭幕
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          veil.style.transition = `opacity ${FADE_OUT_MS}ms ease-out`;
          veil.style.opacity = '0';
          window.setTimeout(() => {
            veil.remove();
            busy = false;
          }, FADE_OUT_MS + 80);
        }),
      );
    };
    const timer = window.setTimeout(reveal, maxWaitMs);
    try {
      doSwitch();
    } finally {
      stopWaiting = waitReady(reveal);
      if (done) stopWaiting();
    }
  }, alreadyDark ? 40 : FADE_IN_MS);
}

/** 无缝地图到太空：等宇宙层回报第一帧（cosmicAnchorPins 换成新数组）再揭幕 */
export function handoffToDeepSpace(doSwitch: () => void): void {
  runVeiled(
    doSwitch,
    (ready) => {
      const start = cosmicAnchorPins.peek();
      // 宇宙层回报第一帧、并且地球日面图与大中东图都到位才揭幕（冷缓存下不先露出黑球）；图最多再等 2.5 秒，超时照常揭幕
      const t0 = performance.now();
      let firstFrame = false;
      let poll = 0;
      const check = () => {
        if (firstFrame && (earthTexturesArrived() || performance.now() - t0 > TEXTURE_WAIT_MS)) {
          window.clearInterval(poll);
          ready();
        }
      };
      const stop = effect(() => {
        if (cosmicAnchorPins.value !== start) {
          firstFrame = true;
          check();
        }
      });
      poll = window.setInterval(check, 100);
      return () => {
        stop();
        window.clearInterval(poll);
      };
    },
    7500,
  );
}

/** 太空回无缝地图：等地图首帧再揭幕；瓦片慢时最多垫 2.5 秒，宁可让人看着地图加载也不久黑 */
export function handoffToSeamlessMap(doSwitch: () => void): void {
  runVeiled(
    doSwitch,
    (ready) => {
      window.addEventListener(MAP_FIRST_FRAME_EVENT, ready);
      return () => window.removeEventListener(MAP_FIRST_FRAME_EVENT, ready);
    },
    2500,
  );
}
