/**
 * 按章运镜的「回现场」小把手（O-71）：地图主视图只需要这一点点，不能为它把整个运镜控制器打进主分包。
 * 运镜控制器挂上时登记；取本章现场落点的同时先停下运镜，免得交还手动时运镜收尾把刚起飞的镜头叫停。
 */
let handle: (() => { lat: number; lon: number } | null) | null = null;

export function setShotStageHandle(fn: typeof handle): void {
  handle = fn;
}

export function activeShotStagePlace(): { lat: number; lon: number } | null {
  return handle?.() ?? null;
}
