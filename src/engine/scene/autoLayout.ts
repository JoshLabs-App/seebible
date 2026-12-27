/**
 * 场景自动排布（D-327 第 12 条）：只读场景描述里的锚点与数量，算出每个实例的地面坐标。
 * 默认不手工摆位，同一份描述在任何章都按同一规则落位；逐节审过走位的章可用 `at` 指定落点（D-402）。z 正向朝镜头。
 */
import type { SceneAnchor, SceneElement } from '../../data/assetLibrary/types';

export interface PlacedInstance {
  x: number;
  z: number;
}

const ANCHORS: Record<Exclude<SceneAnchor, 'far'>, [number, number]> = {
  center: [0, -1.2],
  left: [-3.0, -1.6],
  right: [3.0, -1.6],
  'front-left': [-1.0, 1.0],
  'front-right': [1.2, 0.8],
  'tent-door': [-2.2, -0.5],
  'back-left': [-4.4, 0.2],
};

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export function layoutElements(elements: SceneElement[]): Map<string, PlacedInstance[]> {
  const out = new Map<string, PlacedInstance[]>();
  const used = new Map<SceneAnchor, number>();
  elements.forEach((el, idx) => {
    const n = Math.max(1, el.count ?? 1);
    const list: PlacedInstance[] = [];
    if (el.at) {
      const spread = el.spread && el.spread > 0 && el.spread < 1 ? el.spread : 1;
      for (let i = 0; i < n; i += 1) list.push({ x: el.at[0] + i * spread * 0.75, z: el.at[1] + (i % 2) * 0.25 });
    } else if (el.anchor === 'far') {
      const rnd = seeded(idx * 977 + 17);
      for (let i = 0; i < n; i += 1) list.push({ x: 3.5 + rnd() * 7, z: -7 + rnd() * 4.5 });
    } else {
      const [ax, az] = ANCHORS[el.anchor];
      const slot = used.get(el.anchor) ?? 0;
      const spread = el.spread && el.spread > 0 && el.spread < 1 ? el.spread : 1;
      for (let i = 0; i < n; i += 1) {
        const k = slot + i * spread;
        list.push({ x: ax + k * 0.75, z: az + (Math.round(slot + i) % 2) * 0.25 });
      }
      used.set(el.anchor, slot + Math.max(1, (n - 1) * spread + 1));
    }
    out.set(el.id, list);
  });
  return out;
}
