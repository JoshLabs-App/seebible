/**
 * 博物馆 3D 聚焦激活态（跨层共享，避免给引擎与桥接层增行数；JOSHUA 2026-12-15）
 * 也放地图上三维模型的总开关：三维村落和古迹模型不画、也不下载，地名处改立手绘图片（D-518，JOSHUA 2026-12-16「3d类的目前在地图中，都不好看，是负资产」「用图片更好看」）。
 */

/** 三维模型总开关：改成 true 就恢复「从博物馆去现场时画三维模型」，代码和素材都还在 */
const MAP_3D_MODELS: boolean = false;

/**
 * 读经时在地图里搭的小场景（小人、树、房屋、牲畜、船车模型、伊甸园小树）总开关（D-520，JOSHUA 2026-12-16
 * 「画在地图里的小3D，里面的人，树，房屋都做得不好，不如用图片」）：关着就不搭、不下载，地点处立手绘图片。
 */
const MAP_DIORAMAS: boolean = false;

export function mapDioramasOn(): boolean {
  return MAP_DIORAMAS;
}

let museumFocusActive = false;
const listeners = new Set<() => void>();

export function setMuseumFocusActive(v: boolean): void {
  if (museumFocusActive === v) return;
  museumFocusActive = v;
  for (const fn of listeners) fn();
}

export function isMuseumFocusActive(): boolean {
  return museumFocusActive;
}

/** 地图上此刻要不要画三维村落 / 古迹模型 */
export function map3dModelsOn(): boolean {
  return MAP_3D_MODELS && museumFocusActive;
}

/** 返回取消监听的函数 */
export function onMuseumFocusChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
