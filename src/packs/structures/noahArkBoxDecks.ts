/**
 * 挪亚平顶方舟 Tebah 内部三层甲板、分间格舱、灯火与人体比例辅助构建器
 */

import * as THREE from 'three';
import type { ArchColorPalette } from '../../engine/BiblicalStructures3D';
import type { MaterialKit } from './sharedMaterials';

export interface NoahArkBoxDecksParams {
  root: THREE.Group;
  upperDeckGroup: THREE.Group;
  middleDeckGroup: THREE.Group;
  mats: MaterialKit;
  pal: ArchColorPalette;
  trackG: <T extends THREE.BufferGeometry>(g: T) => T;
  flames: THREE.Mesh[];
  L: number;
  W: number;
  baseY: number;
  deck1Y: number;
  deck2Y: number;
  topWallH: number;
  doorX: number;
}

export function buildNoahArkBoxDecks({
  root,
  upperDeckGroup,
  middleDeckGroup,
  mats,
  pal,
  trackG,
  flames,
  L,
  W,
  baseY,
  deck1Y,
  deck2Y,
  topWallH,
  doorX,
}: NoahArkBoxDecksParams): void {
  // 贯穿三层的双列巨型歌斐木立柱
  const colGeo = trackG(new THREE.BoxGeometry(0.46, topWallH, 0.46));
  for (let x = -42; x <= 42; x += 6) {
    for (const cz of [-2.6, 2.6]) {
      const col = new THREE.Mesh(colGeo, mats.acacia);
      col.position.set(x, baseY + topWallH * 0.5, cz);
      col.castShadow = true;
      root.add(col);
    }
  }

  // 中层与上层歌斐木甲板
  const midDeckMesh = new THREE.Mesh(trackG(new THREE.BoxGeometry(L - 1.5, 0.32, W - 1.4)), mats.cedar);
  midDeckMesh.position.set(0, deck1Y, 0);
  midDeckMesh.receiveShadow = true;
  middleDeckGroup.add(midDeckMesh);

  const upDeckMesh = new THREE.Mesh(trackG(new THREE.BoxGeometry(L - 1.5, 0.32, W - 1.4)), mats.cedar);
  upDeckMesh.position.set(0, deck2Y, 0);
  upDeckMesh.receiveShadow = true;
  upperDeckGroup.add(upDeckMesh);

  // A. 下层重舱
  const stallWallGeo = trackG(new THREE.BoxGeometry(0.24, 2.55, 5.1));
  const railBarGeo = trackG(new THREE.BoxGeometry(5.6, 0.16, 0.16));
  for (let x = -42; x <= 42; x += 6) {
    if (x >= -24 && x <= -12) continue;
    for (const sz of [-5.2, 5.2]) {
      const sw = new THREE.Mesh(stallWallGeo, mats.acacia);
      sw.position.set(x, baseY + 1.35, sz);
      root.add(sw);
    }
  }
  for (let x = -39; x <= 39; x += 6) {
    if (x >= -22 && x <= -14) continue;
    for (const ry of [baseY + 0.75, baseY + 1.45, baseY + 2.1]) {
      const rb = new THREE.Mesh(railBarGeo, mats.cedar);
      rb.position.set(x, ry, -2.65);
      root.add(rb);
    }
  }
  const ballast = new THREE.Mesh(trackG(new THREE.BoxGeometry(L - 6, 0.35, 2.8)), mats.limestoneShade);
  ballast.position.set(0, baseY + 0.18, 0);
  root.add(ballast);

  // B. 中层甲板：分间格舱 Qinnim + 粮草谷物陶罐储藏舱
  for (let x = -42; x <= 42; x += 6) {
    for (const sz of [-5.2, 5.2]) {
      const sw = new THREE.Mesh(stallWallGeo, mats.acacia);
      sw.position.set(x, deck1Y + 1.45, sz);
      middleDeckGroup.add(sw);
    }
  }
  const baleGeo = trackG(new THREE.BoxGeometry(1.9, 1.05, 1.3));
  const jarGeo = trackG(new THREE.CylinderGeometry(0.36, 0.28, 1.25, 10));
  for (let x = -9; x <= 15; x += 6) {
    for (let row = 0; row < 2; row++) {
      const bale = new THREE.Mesh(baleGeo, mats.gold);
      bale.position.set(x - 1.2, deck1Y + 0.68 + row * 1.02, -4.8);
      middleDeckGroup.add(bale);
    }
    for (let j = 0; j < 3; j++) {
      const jar = new THREE.Mesh(jarGeo, mats.bronze);
      jar.position.set(x + 1.4, deck1Y + 0.78, -5.8 + j * 1.15);
      middleDeckGroup.add(jar);
    }
  }

  // 层间木质斜梯
  const stairGeo = trackG(new THREE.BoxGeometry(6.8, 0.24, 2.2));
  const stair1 = new THREE.Mesh(stairGeo, mats.cedar);
  stair1.position.set(-14, baseY + 1.55, 0);
  stair1.rotation.z = 0.44;
  root.add(stair1);

  const stair2 = new THREE.Mesh(stairGeo, mats.cedar);
  stair2.position.set(16, deck1Y + 1.55, 0);
  stair2.rotation.z = 0.44;
  middleDeckGroup.add(stair2);

  // C. 上层甲板：东端挪亚一家居室 + 禽鸟轻仓
  const livingDivider = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.3, 2.75, W - 1.8)), mats.cedar);
  livingDivider.position.set(22, deck2Y + 1.5, 0);
  upperDeckGroup.add(livingDivider);

  const diningTable = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.6, 0.22, 2.4)), mats.acacia);
  diningTable.position.set(32, deck2Y + 1.15, -1.2);
  upperDeckGroup.add(diningTable);
  const tableLegGeo = trackG(new THREE.BoxGeometry(0.2, 1.0, 0.2));
  for (const lx of [30.1, 33.9]) {
    for (const lz of [-2.1, -0.3]) {
      const leg = new THREE.Mesh(tableLegGeo, mats.acacia);
      leg.position.set(lx, deck2Y + 0.65, lz);
      upperDeckGroup.add(leg);
    }
  }
  const cotGeo = trackG(new THREE.BoxGeometry(3.2, 0.45, 1.5));
  for (const cx of [39.5, 44.2]) {
    const cot = new THREE.Mesh(cotGeo, mats.linen);
    cot.position.set(cx, deck2Y + 0.4, -5.2);
    upperDeckGroup.add(cot);
  }

  const cageGeo = trackG(new THREE.BoxGeometry(4.8, 1.65, 3.6));
  for (let x = -39; x <= 15; x += 6) {
    const cage = new THREE.Mesh(cageGeo, mats.cedar);
    cage.position.set(x, deck2Y + 0.98, -5.0);
    upperDeckGroup.add(cage);
  }

  // 舱内温暖陶土油灯照明
  const lampOrbGeo = trackG(new THREE.SphereGeometry(0.28, 10, 10));
  const lampCoords: Array<[number, number, number]> = [
    [-28, deck1Y + 2.3, 0],
    [0, deck1Y + 2.3, 0],
    [32, deck2Y + 1.48, -1.2],
    [-16, deck2Y + 2.3, 0],
  ];
  lampCoords.forEach(([lx, ly, lz]) => {
    const orb = new THREE.Mesh(lampOrbGeo, mats.ember);
    orb.position.set(lx, ly, lz);
    root.add(orb);
    flames.push(orb);

    const pt = new THREE.PointLight(pal.goldBright.getHex(), 1.45, 36, 1.6);
    pt.position.set(lx, ly, lz);
    root.add(pt);
  });

  // 1.75m 挪亚人体真实比例参照
  const noah = new THREE.Group();
  noah.position.set(doorX + 4.2, 0, W * 0.5 + 7.2);
  const noahRobe = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.14, 0.24, 1.0, 10)), mats.linen);
  noahRobe.position.y = 0.5;
  noahRobe.castShadow = true;
  noah.add(noahRobe);
  const noahCloak = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.17, 0.22, 0.55, 10)), mats.acacia);
  noahCloak.position.y = 0.72;
  noah.add(noahCloak);
  const noahHead = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.13, 10, 10)), mats.limestoneShade);
  noahHead.position.y = 1.14;
  noah.add(noahHead);
  const noahStaff = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.028, 0.032, 1.42, 6)), mats.cedar);
  noahStaff.position.set(0.28, 0.71, 0.08);
  noah.add(noahStaff);
  root.add(noah);
}
