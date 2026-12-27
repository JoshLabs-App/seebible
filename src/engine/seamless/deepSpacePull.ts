// 无缝地图拉到地球最远后继续往外拉：交接进太阳系 / 银河系宇宙层。
// 滚轮（含触控板捏合）与手机双指捏合共用同一套累计阈值。
export interface DeepSpacePullOptions {
  getZoom: () => number;
  isBlocked: () => boolean;
  onTrigger: () => void;
}

const EDGE_ZOOM = 1.25;
const TRIGGER_ACCUM = 240;
/** 往外拉到这一级就提前预热宇宙层（D-505）：壳层收到事件后先下 3D 引擎分包和宇宙贴图，交接时不再等网络 */
const APPROACH_ZOOM = 2.6;
export const DEEP_SPACE_APPROACH_EVENT = 'kd:deep-space-approach'; // 壳层 features/shell/deepSpacePrewarm.ts 监听同名事件

export function bindDeepSpacePull(container: HTMLElement, opts: DeepSpacePullOptions): () => void {
  let accum = 0;
  let pinchPrev = 0;
  let approached = false;
  const approach = () => {
    if (approached || opts.getZoom() > APPROACH_ZOOM) return;
    approached = true;
    window.dispatchEvent(new Event(DEEP_SPACE_APPROACH_EVENT));
  };
  const push = (amount: number) => {
    accum += amount;
    if (accum > TRIGGER_ACCUM) {
      accum = 0;
      opts.onTrigger();
    }
  };
  const onWheel = (e: WheelEvent) => {
    if (opts.isBlocked()) return;
    if (e.deltaY > 0) approach();
    if (e.deltaY > 0 && opts.getZoom() <= EDGE_ZOOM) push(e.deltaY);
    else if (e.deltaY < 0) accum = 0;
  };
  const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const onTouchStart = (e: TouchEvent) => {
    pinchPrev = e.touches.length === 2 ? dist(e.touches) : 0;
  };
  const onTouchMove = (e: TouchEvent) => {
    if (opts.isBlocked() || e.touches.length !== 2) return;
    const d = dist(e.touches);
    if (pinchPrev > 0 && d < pinchPrev) approach();
    if (pinchPrev > 0 && d < pinchPrev && opts.getZoom() <= EDGE_ZOOM) push((pinchPrev - d) * 2);
    else if (d > pinchPrev) accum = 0;
    pinchPrev = d;
  };
  container.addEventListener('wheel', onWheel, { passive: true });
  container.addEventListener('touchstart', onTouchStart, { passive: true });
  container.addEventListener('touchmove', onTouchMove, { passive: true });
  return () => {
    container.removeEventListener('wheel', onWheel);
    container.removeEventListener('touchstart', onTouchStart);
    container.removeEventListener('touchmove', onTouchMove);
  };
}
