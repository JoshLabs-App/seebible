/**
 * 首帧封面退出与嵌壳消息闭环：
 * - revealBootUi(): 无缝地图界面挂上即撤 #boot-curtain，模糊地图改垫在地图壳层下，界面先出（D-500）；
 * - dismissBootCurtain(): 真实 3D 首帧绘制完成后撤封面、地图画布淡入；
 * - postStageToneAfterFirstFrame(): 嵌壳首条 stage-tone 等真实首帧落定后再通知父页。
 */

let curtainDismissed = false;
let resolveFirstFrame: (() => void) | null = null;
/** 真实地图首帧画完（封面撤下）时兑现；内嵌时父页 AskBible 等它再下载外壳，免得抢带宽 / 主线程（D-351） */
export const bootFirstFrame: Promise<void> = new Promise((r) => {
  resolveFirstFrame = r;
});

/** 内嵌时向父页发 stage-tone：首条等真实地图首帧（兜底 12 秒），之后的直接发（D-351） */
export function postStageToneAfterFirstFrame(tone: string): () => void {
  let alive = true;
  const send = () => {
    if (alive) window.parent.postMessage({ type: 'kandao:stage-tone', tone }, '*');
  };
  const t = window.setTimeout(send, 12000);
  void bootFirstFrame.then(() => {
    window.clearTimeout(t);
    send();
  });
  return () => {
    alive = false;
    window.clearTimeout(t);
  };
}

function fadeOutCurtainNode(): void {
  const el = document.getElementById('boot-curtain');
  if (!el || el.classList.contains('boot-curtain--done')) return;
  el.classList.add('boot-curtain--done');
  window.setTimeout(() => {
    try {
      el.remove();
    } catch {
      /* 节点已移除忽略 */
    }
  }, 240);
}

/** 真实地图还没画好时地图壳层最多垫多久模糊底图；到点也让地图淡入（瓦片边到边显示），免得一直看不到地图 */
const MAP_PENDING_CAP_MS = 9000;
let uiRevealed = false;

/**
 * 读经界面先出（D-500）：无缝地图界面一挂上就撤掉最上层封面，经文字幕、播放条立刻可见；
 * 同一张模糊地图由 html[data-boot-cover] 画在地图壳层底下，地图画布保持隐藏直到真实首帧（dismissBootCurtain）。
 */
export function revealBootUi(): void {
  if (uiRevealed || curtainDismissed || typeof document === 'undefined') return;
  uiRevealed = true;
  fadeOutCurtainNode();
  window.setTimeout(clearMapPending, MAP_PENDING_CAP_MS);
}

function clearMapPending(): void {
  const root = document.documentElement;
  if (!root.hasAttribute('data-map-pending')) return;
  root.removeAttribute('data-map-pending');
  // 地图画布 0.45 秒淡入盖住模糊底图后，再撤掉底图
  window.setTimeout(() => root.removeAttribute('data-boot-cover'), 600);
}

export function dismissBootCurtain(): void {
  if (curtainDismissed || typeof document === 'undefined') return;
  curtainDismissed = true;
  resolveFirstFrame?.();
  fadeOutCurtainNode();
  clearMapPending();
}

/** 每次地图画出首帧都广播一次（不止开机那次），太空回地图的过渡等它揭幕（D-506，features/shell/deepSpaceHandoff.ts） */
export function announceMapFirstFrame(): void {
  window.dispatchEvent(new Event('kd:map-first-frame'));
}
