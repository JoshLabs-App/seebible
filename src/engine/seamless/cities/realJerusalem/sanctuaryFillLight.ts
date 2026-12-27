/**
 * 希律圣所正面补光（D-381，O-40 ②）：圣所正面朝东，全图日光从西北来，正面机位里门面背光发暗、金饰看不清。
 * 在正面东侧放一盏弱聚光灯只照圣所门面：窄光锥 + 截止距离只够到圣所本身，不改全图光照。
 * 灯随平台顶面贴地（与圣所同一 base），每次地形重贴时一起挪。
 */
import * as THREE from 'three';
import type { LocalMonument } from './cityLayout';
import { bearingToRotY } from './geo';
import type { TerrainGrid } from './terrainGrid';

/** 补光强度：日光 2.05、半球补光 0.62，这盏只补背光面一小半 */
export const SANCTUARY_FILL_INTENSITY = 0.85;
/** 灯离门面多远（米，正面方向） */
const LIGHT_OFFSET = 120;
/** 截止距离：过门面再往后约一个圣所进深就熄 */
const CUTOFF = 200;

export interface SanctuaryFillLight {
  group: THREE.Group;
  light: THREE.SpotLight;
  resnap: (t: TerrainGrid) => void;
}

export function buildSanctuaryFillLight(m: LocalMonument, porchRise: number, base: (t: TerrainGrid) => number): SanctuaryFillLight {
  const [, d, h] = m.src.size;
  const r = bearingToRotY(m.src.rotDeg);
  const c = Math.cos(r);
  const s = Math.sin(r);
  // 本地 -z 端为门廊（正面）
  const at = (lx: number, lz: number): [number, number] => [m.x + lx * c + lz * s, m.z - lx * s + lz * c];
  const [lx, lz] = at(0, -d * 0.5 - LIGHT_OFFSET);
  const [tx, tz] = at(0, -d * 0.4);
  const light = new THREE.SpotLight(undefined, SANCTUARY_FILL_INTENSITY, CUTOFF, Math.atan2(h * 0.75, LIGHT_OFFSET), 0.45, 0);
  light.name = 'real-jlm-sanctuary-fill';
  light.castShadow = false;
  const group = new THREE.Group();
  group.name = 'real-jlm-sanctuary-fill-rig';
  group.add(light, light.target);
  const resnap = (t: TerrainGrid) => {
    const y = base(t);
    light.position.set(lx, y + porchRise + h * 0.75, lz);
    light.target.position.set(tx, y + porchRise + h * 0.5, tz);
    light.target.updateMatrixWorld();
  };
  return { group, light, resnap };
}
