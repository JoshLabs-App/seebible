/**
 * 3D 现场统一日光（D-348，对齐《帝国时代2》）：西北上方暖色强日光 + 低半球补光。
 *
 * - 光从西北（-X, -Z）高处照下，与建筑顶点烘焙（西北面亮 / 东南面暗）及
 *   `addGroundContactShadow` 东南向拖长投影同向；
 * - 日光强、补光弱，背光面更暗、对比更强；屋顶总照度与旧版持平，灰泥白墙不过曝；
 * - 颜色只来自令牌：`--world-sun` 混 `--world-rock-crest`、`--world-hemi-sky` 混 `--world-rock-sand`（混色在 createAnchorBuildEnvironment）。
 */
import * as THREE from 'three';

/** 日光来向（指向太阳）：西北上方，仰角约 50° */
export const WORLD_SUN_POSITION: readonly [number, number, number] = [-95, 165, -80];
/** 接地投影每米高度向东南拖出的长度（与仰角一致） */
export const WORLD_SHADOW_DRAG_PER_METER = 0.78;

const SUN_INTENSITY = 2.05;
const FILL_INTENSITY = 0.62;

export function addWorldSunRig(
  scene: THREE.Scene,
  sunColor: THREE.ColorRepresentation,
  fillSky: THREE.ColorRepresentation,
  fillGround: THREE.ColorRepresentation,
): void {
  const sun = new THREE.DirectionalLight(sunColor, SUN_INTENSITY);
  sun.position.set(WORLD_SUN_POSITION[0], WORLD_SUN_POSITION[1], WORLD_SUN_POSITION[2]);
  const fill = new THREE.HemisphereLight(fillSky, fillGround, FILL_INTENSITY);
  scene.add(sun, fill);
}
