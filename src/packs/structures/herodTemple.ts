/**
 * 希律第二圣殿 3D 微包（主前 20 年扩建 · 约 2:20 / 可 13:1 / 太 27:51）
 * 1:4 比例展示 14.4 万㎡圣殿山巨台、皇家柱廊、100 肘白石贴金宏伟立面与无约柜至圣所
 */

import * as THREE from 'three';
import type {
  ArchColorPalette,
  BuiltBiblicalStructure,
  StructureViewMode,
} from '../../engine/BiblicalStructures3D';
import { createMaterialKit } from './sharedMaterials';

export function buildHerodTemple3D(pal: ArchColorPalette): BuiltBiblicalStructure {
  const root = new THREE.Group();
  const mats = createMaterialKit(pal);
  const geos: THREE.BufferGeometry[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };

  // 圣殿山人工巨型方石台基（含西墙 / 哭墙巨石挡土墙）
  const platform = new THREE.Mesh(trackG(new THREE.BoxGeometry(124, 12, 86)), mats.limestoneShade);
  platform.position.set(0, 6, 0);
  platform.receiveShadow = true;
  platform.castShadow = true;
  root.add(platform);

  const deckY = 12;

  // 四周外邦人院柱廊 + 南侧皇家柱廊（Royal Stoa）
  const stoaSouth = new THREE.Mesh(trackG(new THREE.BoxGeometry(118, 9, 10)), mats.limestone);
  stoaSouth.position.set(0, deckY + 4.5, 37);
  stoaSouth.castShadow = true;
  root.add(stoaSouth);
  const stoaNorth = new THREE.Mesh(trackG(new THREE.BoxGeometry(118, 6.5, 6)), mats.limestone);
  stoaNorth.position.set(0, deckY + 3.25, -39);
  root.add(stoaNorth);

  // 内院围墙（妇女院 + 祭司院）
  const innerCourtWallN = new THREE.Mesh(trackG(new THREE.BoxGeometry(58, 7, 1.8)), mats.limestone);
  innerCourtWallN.position.set(2, deckY + 3.5, -18);
  root.add(innerCourtWallN);
  const innerCourtWallS = new THREE.Mesh(trackG(new THREE.BoxGeometry(58, 7, 1.8)), mats.limestone);
  innerCourtWallS.position.set(2, deckY + 3.5, 18);
  root.add(innerCourtWallS);

  // 希律高达 100 肘的白石贴金主殿立面（正面 T 形宏伟门楼）
  const sanctuaryFacade = new THREE.Group();
  const sanctuarySouth = new THREE.Group();
  const sanctuaryRoof = new THREE.Group();
  root.add(sanctuaryFacade, sanctuarySouth, sanctuaryRoof);

  const facadeLeft = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.5, 32, 11.5)), mats.limestone);
  facadeLeft.position.set(8, deckY + 16, -11.2);
  facadeLeft.castShadow = true;
  sanctuaryFacade.add(facadeLeft);

  const facadeRight = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.5, 32, 11.5)), mats.limestone);
  facadeRight.position.set(8, deckY + 16, 11.2);
  facadeRight.castShadow = true;
  sanctuarySouth.add(facadeRight);

  const facadeTop = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.8, 10, 34)), mats.limestone);
  facadeTop.position.set(8, deckY + 27, 0);
  facadeTop.castShadow = true;
  sanctuaryFacade.add(facadeTop);

  // 贴金正门饰条（约瑟夫记：日光下白石与黄金耀眼如雪山）
  const goldTrim = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.0, 1.8, 34.2)), mats.goldBright);
  goldTrim.position.set(8, deckY + 32.4, 0);
  sanctuaryFacade.add(goldTrim);

  // 圣殿主身（北墙、西墙、可剖切南墙与屋顶）
  const bodyN = new THREE.Mesh(trackG(new THREE.BoxGeometry(32, 26, 2.2)), mats.limestone);
  bodyN.position.set(-9, deckY + 13, -10);
  sanctuaryFacade.add(bodyN);
  const bodyW = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.2, 26, 22)), mats.limestone);
  bodyW.position.set(-25, deckY + 13, 0);
  sanctuaryFacade.add(bodyW);
  const bodyS = new THREE.Mesh(trackG(new THREE.BoxGeometry(32, 26, 2.2)), mats.limestone);
  bodyS.position.set(-9, deckY + 13, 10);
  sanctuarySouth.add(bodyS);
  const roof = new THREE.Mesh(trackG(new THREE.BoxGeometry(34, 1.8, 22.5)), mats.gold);
  roof.position.set(-9, deckY + 26.8, 0);
  sanctuaryRoof.add(roof);

  // 内部：从上到下裂为两半的厚重幔子（太 27:51）+ 无约柜仅留基石的至圣所
  const veilL = new THREE.Mesh(trackG(new THREE.PlaneGeometry(8.5, 21)), mats.tapestryVeil);
  veilL.rotation.y = Math.PI * 0.5;
  veilL.position.set(-12, deckY + 11, -5.2);
  veilL.rotation.z = 0.08;
  const veilR = new THREE.Mesh(trackG(new THREE.PlaneGeometry(8.5, 21)), mats.tapestryVeil);
  veilR.rotation.y = Math.PI * 0.5;
  veilR.position.set(-12, deckY + 11, 5.2);
  veilR.rotation.z = -0.08;
  root.add(veilL, veilR);

  const foundationStone = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.2, 1.2, 4.2)), mats.limestoneShade);
  foundationStone.position.set(-18.5, deckY + 0.6, 0);
  root.add(foundationStone);

  const altar = new THREE.Mesh(trackG(new THREE.BoxGeometry(10, 5.2, 10)), mats.limestone);
  altar.position.set(24, deckY + 2.6, 0);
  altar.castShadow = true;
  root.add(altar);

  const setViewMode = (mode: StructureViewMode) => {
    if (mode === 'exterior') {
      sanctuarySouth.visible = true;
      sanctuaryRoof.visible = true;
      sanctuaryRoof.position.set(0, 0, 0);
      veilL.position.z = -4.2;
      veilR.position.z = 4.2;
    } else if (mode === 'cutaway') {
      sanctuarySouth.visible = false;
      sanctuaryRoof.visible = false;
      veilL.position.z = -6.0;
      veilR.position.z = 6.0;
    } else {
      sanctuarySouth.visible = false;
      sanctuaryRoof.visible = true;
      sanctuaryRoof.position.set(0, 15, 0);
    }
  };

  return {
    group: root,
    defaultCamera: {
      pos: [96, 62, 92],
      target: [0, 18, 0],
    },
    hotspotCameras: {
      tpl_solomon_core: { pos: [52, 34, 48], target: [-6, 22, 0], preferCutaway: true },
      tpl_two_pillars: { pos: [58, 30, 40], target: [8, 22, 0], preferCutaway: false },
      tpl_herod_platform: { pos: [108, 68, 96], target: [0, 12, 0], preferCutaway: false },
      tpl_herod_sanctuary: { pos: [56, 36, 46], target: [4, 24, 0], preferCutaway: false },
      tpl_veil_empty: { pos: [12, 28, 36], target: [-16, 18, 0], preferCutaway: true },
    },
    setViewMode,
    update: () => {},
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.dispose();
    },
  };
}
