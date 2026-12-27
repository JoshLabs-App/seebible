/**
 * 场景大画面的摆放算法（与 scripts/tableau/preview_tableau.py 同一套规则）。
 * 单位 H = 画面高度；x 从画面中线起算。图层框 box=[x0,y0,x1,y1]。
 * 每段经文给图层一个位移/缩放（以图层底边中点为原点），再整体叠一个按深度打折的镜头推近：
 *   宽屏少推一点（f = clamp(1 − (宽高比 − 0.6) × 0.35, 0.65, 1)，s' = 1 + (s − 1) × f），
 *   k = 1 + (s' − 1) × (0.55 + 0.45 × depth)，以世界点 (fx, fy) 为原点缩放，再把 fx 平移到屏幕正中。
 * 同一套公式在 scripts/tableau/tableau_geom.py（审片图与 check:tableaux 门禁用）。
 */

export interface TableauLayer {
  id: string;
  src?: string;
  fx?: string;
  box: [number, number, number, number];
  depth: number;
}

export interface TableauSet { x?: number; y?: number; s?: number }

export interface TableauBeat {
  from: number;
  to: number;
  title: string;
  ref: string;
  cam: { s?: number; fx?: number; fy?: number };
  show: Record<string, number>;
  set: Record<string, TableauSet>;
  labels?: { text: string; layer: string; at: [number, number] }[];
}

export interface TableauDoc {
  id: string;
  book: string;
  chapter: number;
  title: string;
  placeNote: string;
  artNote: string;
  maxAspect: number;
  /** 与地图衔接：画面里这一点（单位 H）对准地图上的经纬度，打开时从地图上这一点推进来 */
  anchor?: { lat: number; lon: number; layer: string; at: [number, number] };
  layers: TableauLayer[];
  beats: TableauBeat[];
}

export function findTableauBeat(doc: TableauDoc, verse: number | null): number {
  if (verse == null) return 0;
  let idx = 0;
  doc.beats.forEach((b, i) => {
    if (verse >= b.from) idx = i;
  });
  return idx;
}

interface Frame { k: number; s: number; ox: number; oy: number; tx: number; ty: number; fx: number; fy: number; pan: number }

/** 镜头推近量随屏幕宽高比打折：手机竖屏照卡带推近，电脑横屏少推一点、两边多看一些。 */
export function camScale(beat: TableauBeat, W: number, H: number): number {
  const f = Math.min(1, Math.max(0.65, 1 - (W / H - 0.6) * 0.35));
  return 1 + ((beat.cam.s ?? 1) - 1) * f;
}

function frameOf(layer: TableauLayer, beat: TableauBeat, W: number, H: number): Frame {
  const [x0, , x1, y1] = layer.box;
  const cam = beat.cam;
  const set = beat.set[layer.id] ?? {};
  const cx0 = W / 2;
  return {
    k: 1 + (camScale(beat, W, H) - 1) * (0.55 + 0.45 * layer.depth),
    s: set.s ?? 1,
    ox: cx0 + ((x0 + x1) / 2) * H,
    oy: y1 * H,
    tx: (set.x ?? 0) * H,
    ty: (set.y ?? 0) * H,
    fx: cx0 + (cam.fx ?? 0) * H,
    fy: (cam.fy ?? 0.3) * H,
    pan: (cam.fx ?? 0) * H,
  };
}

export interface LayerPlacement {
  left: number;
  top: number;
  width: number;
  height: number;
  transform: string;
}

/** 图层的静态框 + 本段的变换（transform-origin 取图层底边中点）。 */
export function placeLayer(layer: TableauLayer, beat: TableauBeat, W: number, H: number): LayerPlacement {
  const [x0, y0, x1, y1] = layer.box;
  const f = frameOf(layer, beat, W, H);
  const dx = (f.k - 1) * (f.ox - f.fx) + f.k * f.tx - f.pan;
  const dy = (f.k - 1) * (f.oy - f.fy) + f.k * f.ty;
  return {
    left: W / 2 + x0 * H,
    top: y0 * H,
    width: (x1 - x0) * H,
    height: (y1 - y0) * H,
    transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${(f.k * f.s).toFixed(4)})`,
  };
}

/** 图层上某一点（同样单位）在本段画面里的屏幕位置，用来摆名字标签。 */
export function pointOnLayer(layer: TableauLayer, beat: TableauBeat, at: [number, number], W: number, H: number) {
  const f = frameOf(layer, beat, W, H);
  const px = W / 2 + at[0] * H;
  const py = at[1] * H;
  const x1 = f.ox + (px - f.ox) * f.s + f.tx;
  const y1 = f.oy + (py - f.oy) * f.s + f.ty;
  return { x: f.fx + (x1 - f.fx) * f.k - f.pan, y: f.fy + (y1 - f.fy) * f.k };
}
