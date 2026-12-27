/**
 * 文字核对探针（不截图验地图）：地址带 ?debug=1、localStorage see-debug=1 或本机开发时，挂 window.__seeLabels()，
 * 返回当前屏幕上实际画出来的地名 / 路线名文字与屏幕坐标。正式使用时不挂，零开销。
 */
import type * as maplibregl from 'maplibre-gl';

const LABEL_LAYERS = ['bible-landmarks-label-icons', 'bible-routes-labels'];

export function installMapLabelProbe(map: maplibregl.Map): void {
  if (typeof window === 'undefined') return;
  const dev = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  let flag = false;
  try {
    if (new URLSearchParams(location.search).has('debug')) localStorage.setItem('see-debug', '1');
    flag = localStorage.getItem('see-debug') === '1';
  } catch {
    /* 隐私模式忽略 */
  }
  if (!dev && !flag) return;
  (window as unknown as { __seeLabels: () => unknown }).__seeLabels = () => {
    const layers = LABEL_LAYERS.filter((id) => map.getLayer(id));
    const seen = new Set<string>();
    return map
      .queryRenderedFeatures(undefined, { layers })
      .map((f: maplibregl.MapGeoJSONFeature) => {
        const p = f.properties ?? {};
        const pt = f.geometry.type === 'Point' ? map.project(f.geometry.coordinates as [number, number]) : null;
        return {
          layer: f.layer.id,
          id: p.id,
          text: String(p.labelText ?? ''),
          focus: p.focus,
          otherEra: p.otherEra,
          x: pt ? Math.round(pt.x) : null,
          y: pt ? Math.round(pt.y) : null,
        };
      })
      .filter((r) => {
        const k = `${r.layer}:${r.id}:${r.text}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
  };
}
