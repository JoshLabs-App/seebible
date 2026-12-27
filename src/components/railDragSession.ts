/**
 * 远近拉杆「一根杆拉到底」的跨画面拖动会话（D-538）。
 *
 * 地面段和太空段是两套画面，交接时旧画面连同它的拉杆一起卸掉。按住的那根手指如果被抓在旧拉杆上，
 * 拉杆一卸手就断了。所以带 persistDrag 的拉杆把手指抓在 document.body 上，会话记在这里；
 * 新画面的拉杆挂上时接管同一根手指接着拖，松手前不用重新按。
 */

export interface RailDragSession {
  pointerId: number;
  /** 按下时的纵坐标与当时的位置（0..1） */
  startY: number;
  startU: number;
  /** 按在胶囊上：按位移算；按在轨道上：按落点算 */
  fromThumb: boolean;
  /** 最近一次手指纵坐标：新拉杆接管时据此立刻对齐 */
  lastY: number;
  moved: boolean;
}

export interface RailDragSink {
  move: (e: PointerEvent) => void;
  finish: (e: PointerEvent, cancelled: boolean) => void;
}

let session: RailDragSession | null = null;
let sink: RailDragSink | null = null;

function onMove(e: PointerEvent): void {
  if (!session || e.pointerId !== session.pointerId) return;
  session.lastY = e.clientY;
  sink?.move(e);
}

function end(e: PointerEvent, cancelled: boolean): void {
  if (!session || e.pointerId !== session.pointerId) return;
  const s = sink;
  stop();
  s?.finish(e, cancelled);
}

const onUp = (e: PointerEvent) => end(e, false);
const onCancel = (e: PointerEvent) => end(e, true);

function stop(): void {
  if (!session) return;
  const id = session.pointerId;
  session = null;
  window.removeEventListener('pointermove', onMove, true);
  window.removeEventListener('pointerup', onUp, true);
  window.removeEventListener('pointercancel', onCancel, true);
  try {
    if (document.body.hasPointerCapture?.(id)) document.body.releasePointerCapture(id);
  } catch {
    // 手指已经抬起
  }
}

export function beginRailDrag(e: PointerEvent, startU: number, fromThumb: boolean): void {
  stop();
  session = { pointerId: e.pointerId, startY: e.clientY, startU, fromThumb, lastY: e.clientY, moved: false };
  try {
    document.body.setPointerCapture(e.pointerId);
  } catch {
    // 合成事件抓不住也无妨：下面的 window 监听照样收得到
  }
  window.addEventListener('pointermove', onMove, true);
  window.addEventListener('pointerup', onUp, true);
  window.addEventListener('pointercancel', onCancel, true);
}

export function getRailDrag(): RailDragSession | null {
  return session;
}

/** 当前挂着的拉杆登记自己来收拖动；卸载时传回同一个对象注销 */
export function setRailDragSink(next: RailDragSink | null, prev?: RailDragSink): void {
  if (next === null && prev && sink !== prev) return;
  sink = next;
}
