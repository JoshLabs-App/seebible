/** 方舟外壳 Blender 模型（public/models/noah-ark-hull.glb，由 scripts/blender/noah_ark_hull.py 生成）。
 * 加载成功替换代码外壳；失败保持代码外壳不动。网格名约定 hull_port / hull_stbd_stern / hull_stbd_bow / hull_stbd_mid。 */
import * as THREE from 'three';
import { resolveAssetUrl } from '../utils/assetUrl';

export const ARK_HULL_GLB = '/models/noah-ark-hull.glb';

export interface ArkCodeHull {
  root: THREE.Object3D;
  cutawayGroup: THREE.Object3D;
  codeMeshes: THREE.Mesh[];
  track: <T extends { dispose: () => void }>(item: T) => T;
}

export function swapInArkHullGlb(h: ArkCodeHull): void {
  void import('three/examples/jsm/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader().load(
    resolveAssetUrl(ARK_HULL_GLB),
    (gltf) => {
      const found: THREE.Mesh[] = [];
      gltf.scene.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) found.push(o as THREE.Mesh);
      });
      if (found.length < 4) return;
      for (const m of found) {
        m.castShadow = true;
        m.receiveShadow = true;
        h.track(m.geometry);
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.side = THREE.DoubleSide;
        h.track(mat);
        [mat.map, mat.normalMap, mat.roughnessMap].forEach((t) => t && h.track(t));
        (m.name.startsWith('hull_stbd_mid') ? h.cutawayGroup : h.root).add(m);
      }
      h.codeMeshes.forEach((m) => m.removeFromParent());
    },
    undefined,
    () => {
      /* 离线或缺文件：保留代码外壳 */
    },
  )).catch(() => {});
}
