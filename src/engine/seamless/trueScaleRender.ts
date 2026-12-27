/**
 * D-355 真实比例现场的渲染：1 单位 = 1 米，原点放在现场自带 DEM 网格的零点高度（base），
 * 不做缩放放大、不做旧沙盘的五点山脊包络；地形贴合全由现场自己的网格负责。
 */
import * as maplibregl from 'maplibre-gl';
import * as THREE from 'three';
import type { ActiveAnchorRuntime } from './typesAndTargets';

type TrueScaleStep = (
  query: (lon: number, lat: number) => number | null,
  zoom: number,
  center: [number, number],
) => number | null;

/** 返回是否已渲染（网格零点就绪） */
export function renderTrueScaleRuntime(
  map: maplibregl.Map,
  renderer: THREE.WebGLRenderer,
  camera: THREE.Camera,
  projMatrix: THREE.Matrix4,
  zoom: number,
  rt: ActiveAnchorRuntime,
): boolean {
  const step = rt.root.userData.trueScaleStep as TrueScaleStep | undefined;
  if (!step) return false;
  const c = map.getCenter();
  const base = step(
    (lon, lat) => {
      const e = map.queryTerrainElevation([lon, lat]);
      return e ? e : null;
    },
    zoom,
    [c.lng, c.lat],
  );
  if (base === null) return false;
  const m = maplibregl.MercatorCoordinate.fromLngLat([rt.site.lon, rt.site.lat], base);
  const scale = m.meterInMercatorCoordinateUnits();
  const rotX = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  const local = new THREE.Matrix4().makeTranslation(m.x, m.y, m.z).scale(new THREE.Vector3(scale, -scale, scale)).multiply(rotX);
  camera.projectionMatrix = projMatrix.clone().multiply(local);
  renderer.resetState();
  renderer.render(rt.scene, camera);
  return true;
}
