/**
 * 建筑全书铺开、按章点亮（D-333）：本章地点或当前时代的建筑正常亮度；
 * 其他时代的遗址调暗变淡，仍可看见，作背景层。
 */
import * as THREE from 'three';
import type { BibleEraId } from '../../data/bibleAllRoutes';
import type { ActiveAnchorRuntime } from './typesAndTargets';

// 其他时代的建筑是参照物，不是噪音：只轻压一点，看得清（D-335）
const DIM_COLOR = 0.72;
const DIM_OPACITY = 0.88;

export function isSiteLit(
  rt: ActiveAnchorRuntime,
  era: BibleEraId | 'all',
  focusIds: ReadonlySet<string> | null,
): boolean {
  const id = rt.site.id.replace(/^gen_/, '');
  if (focusIds && (focusIds.has(id) || focusIds.has(rt.site.id))) return true;
  if (era === 'all' || !rt.site.eras || rt.site.eras.length === 0) return true;
  return rt.site.eras.includes(era);
}

type DimMat = THREE.Material & { color?: THREE.Color; opacity: number; transparent: boolean };

/** 每个网格首次调暗时克隆一份暗材质，亮/暗之间只换引用，不影响共用同一材质的其他建筑 */
export function applySiteDim(rt: ActiveAnchorRuntime, dim: boolean): void {
  const state = rt.root.userData as { dimmed?: boolean };
  if (Boolean(state.dimmed) === dim) return;
  state.dimmed = dim;
  rt.root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.material || Array.isArray(mesh.material)) return;
    const ud = mesh.userData as { litMat?: THREE.Material; dimMat?: THREE.Material };
    if (dim) {
      if (!ud.dimMat) {
        ud.litMat = mesh.material;
        const m = mesh.material.clone() as DimMat;
        if (m.color) m.color.multiplyScalar(DIM_COLOR);
        m.opacity = (m.opacity ?? 1) * DIM_OPACITY;
        m.transparent = true;
        ud.dimMat = m;
      }
      mesh.material = ud.dimMat;
    } else if (ud.litMat) {
      mesh.material = ud.litMat;
    }
  });
}
