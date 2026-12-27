/**
 * 迦百农第一世纪会堂 3D 微包（加利利黑玄武岩墙体 + 三面石阶长凳 + 两列石柱 + 妥拉柜）
 */

import * as THREE from 'three';
import type {
  ArchColorPalette,
  BuiltBiblicalStructure,
  StructureViewMode,
} from '../../engine/BiblicalStructures3D';
import { createMaterialKit } from './sharedMaterials';

export function buildCapernaumSynagogue3D(pal: ArchColorPalette): BuiltBiblicalStructure {
  const root = new THREE.Group();
  const mats = createMaterialKit(pal);
  const geos: THREE.BufferGeometry[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };

  const frontWallGroup = new THREE.Group();
  const roofGroup = new THREE.Group();
  root.add(frontWallGroup, roofGroup);

  // 玄武岩石铺地基（24 × 18 肘）
  const floor = new THREE.Mesh(trackG(new THREE.BoxGeometry(36, 1.2, 26)), mats.basalt);
  floor.position.y = 0.6;
  floor.receiveShadow = true;
  root.add(floor);

  // 三面黑色火山玄武岩厚墙
  const backW = new THREE.Mesh(trackG(new THREE.BoxGeometry(36, 11, 1.8)), mats.basalt);
  backW.position.set(0, 6.7, -12.1);
  backW.castShadow = true;
  root.add(backW);

  const westW = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.8, 11, 26)), mats.basalt);
  westW.position.set(-17.1, 6.7, 0);
  westW.castShadow = true;
  root.add(westW);

  const eastW = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.8, 11, 26)), mats.basalt);
  eastW.position.set(17.1, 6.7, 0);
  eastW.castShadow = true;
  root.add(eastW);

  // 可剖切南墙（朝耶路撒冷方向三门）
  const southW = new THREE.Mesh(trackG(new THREE.BoxGeometry(36, 11, 1.8)), mats.basalt);
  southW.position.set(0, 6.7, 12.1);
  southW.castShadow = true;
  frontWallGroup.add(southW);

  // 内部两列玄武岩石柱
  const colGeo = trackG(new THREE.CylinderGeometry(0.65, 0.72, 10.2, 12));
  for (let i = 0; i < 5; i++) {
    const cx = -11 + i * 5.5;
    for (const cz of [-5.2, 5.2]) {
      const col = new THREE.Mesh(colGeo, mats.limestoneShade);
      col.position.set(cx, 6.3, cz);
      col.castShadow = true;
      root.add(col);
    }
  }

  // 三面两级阶梯石凳（供会众环坐听道）
  for (let tier = 0; tier < 2; tier++) {
    const benchN = new THREE.Mesh(trackG(new THREE.BoxGeometry(31, 0.75, 1.4)), mats.limestoneShade);
    benchN.position.set(0, 1.5 + tier * 0.75, -10.2 + tier * 1.3);
    root.add(benchN);
  }

  // 中央宣读台 Bema + 妥拉经卷木柜（Aron Kodesh）
  const bema = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.2, 1.4, 3.2)), mats.cedar);
  bema.position.set(0, 1.9, 0);
  root.add(bema);

  const torahArk = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.6, 5.2, 2.2)), mats.acacia);
  torahArk.position.set(-13.5, 3.8, 0);
  root.add(torahArk);

  // 香柏木梁瓦顶
  const roof = new THREE.Mesh(trackG(new THREE.BoxGeometry(38, 1.2, 28)), mats.cedar);
  roof.position.set(0, 12.8, 0);
  roof.castShadow = true;
  roofGroup.add(roof);

  const setViewMode = (mode: StructureViewMode) => {
    if (mode === 'exterior') {
      frontWallGroup.visible = true;
      roofGroup.visible = true;
      roofGroup.position.set(0, 0, 0);
    } else if (mode === 'cutaway') {
      frontWallGroup.visible = false;
      roofGroup.visible = false;
    } else {
      frontWallGroup.visible = false;
      roofGroup.visible = true;
      roofGroup.position.set(0, 8, 0);
    }
  };

  return {
    group: root,
    defaultCamera: {
      pos: [38, 28, 38],
      target: [0, 5, 0],
    },
    hotspotCameras: {
      syn_basalt: { pos: [34, 18, 34], target: [0, 6, 0], preferCutaway: false },
      syn_hall: { pos: [20, 18, 26], target: [0, 4, 0], preferCutaway: true },
      syn_bema: { pos: [12, 12, 16], target: [-4, 3, 0], preferCutaway: true },
    },
    setViewMode,
    update: () => {},
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.dispose();
    },
  };
}
