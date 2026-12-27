/**
 * 尼罗河三角洲与西奈北岸的沿海潟湖，以及两河下游的干陆范围（事项 45，D-578）。
 * 底图的水面按 DEM 高程 0 米等值线涂色，沿海潟湖和两河下游平原的高程在 0 米上下，边缘成一格一格的锯齿；
 * 这里给每个潟湖一圈平滑的水面轮廓（画在底图之上），再在它周围垫一圈干陆（画在底图之下，盖住高程数据里零星的低洼格子）。
 * 轮廓取现代潟湖的大致形状（[经度, 北纬]，闭合环）；圣经时代三角洲东北的海岸和潟湖比今天靠南，具体范围学界说法不一，
 * 这里只做平滑，不改范围，见 docs/DECISIONS.md D-578。
 */

type Ring = Array<[number, number]>;

export interface LagoonShape {
  id: string;
  name: string;
  ring: Ring;
}

const close = (pts: Array<[number, number]>): Ring => [...pts, pts[0]];

export const COASTAL_LAGOONS: LagoonShape[] = [
  { id: 'lake_manzala', name: '曼扎拉潟湖', ring: close([[31.83, 31.4], [32.0, 31.36], [32.15, 31.3], [32.26, 31.24], [32.3, 31.12], [32.28, 31.02], [32.16, 30.98], [32.0, 31.0], [31.86, 31.06], [31.8, 31.18], [31.78, 31.3]]) },
  { id: 'lake_burullus', name: '布鲁卢斯潟湖', ring: close([[30.62, 31.5], [30.8, 31.57], [31.0, 31.59], [31.2, 31.56], [31.18, 31.47], [30.98, 31.44], [30.78, 31.43]]) },
  { id: 'lake_bardawil', name: '巴达维尔潟湖', ring: close([[32.75, 31.12], [32.95, 31.22], [33.15, 31.26], [33.35, 31.24], [33.55, 31.15], [33.4, 31.08], [33.15, 31.07], [32.92, 31.05]]) },
  { id: 'lake_idku', name: '艾德库潟湖', ring: close([[30.18, 31.22], [30.28, 31.27], [30.38, 31.25], [30.36, 31.18], [30.24, 31.16]]) },
];

/** 绕环中心放大 k 倍（垫干陆用：比水面大一圈，盖住周围零星的低洼格子） */
export function scaleRing(ring: Ring, k: number): Ring {
  const pts = ring.slice(0, -1);
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const out = pts.map(([x, y]): [number, number] => [cx + (x - cx) * k, cy + (y - cy) * k]);
  return [...out, out[0]];
}

/** 两河下游平原干陆范围（幼发拉底河、底格里斯河下游到巴士拉以北；南缘在波斯湾岸线以北，不盖海） */
export const LOWER_MESOPOTAMIA_LAND: Ring = close([[45.4, 31.9], [47.0, 32.05], [47.9, 31.7], [48.25, 31.2], [48.25, 30.45], [47.7, 30.35], [46.9, 30.4], [45.6, 30.6], [45.0, 31.2]]);
