/**
 * 所罗门第一圣殿 3D 微包（1:1 圣经肘制 — 王上 6–7 章、代下 3–4 章）
 * 主殿内长 60 肘 + 廊 10 肘 × 宽 20 肘 × 高 30 肘 + 三层旁屋 + 雅斤波阿斯 + 十二铜牛铜海 + 十盆座 + 大铜祭坛
 */

import * as THREE from 'three';
import type {
  ArchColorPalette,
  BuiltBiblicalStructure,
  StructureViewMode,
} from '../../engine/BiblicalStructures3D';
import { createMaterialKit } from './sharedMaterials';
import { buildArkOfCovenant, buildIncenseAltar, buildMenorah, buildPriestScaleFigure, buildShowbreadTable } from './sacredProps';

export function buildSolomonTemple3D(pal: ArchColorPalette): BuiltBiblicalStructure {
  const root = new THREE.Group();
  const mats = createMaterialKit(pal);
  const geos: THREE.BufferGeometry[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const flames: THREE.Mesh[] = [];

  // ── 1) 摩利亚山圣殿内院白石平台与主基座 ──
  const courtyard = new THREE.Mesh(trackG(new THREE.BoxGeometry(148, 3.0, 96)), mats.limestoneShade);
  courtyard.position.set(12, -1.5, 0);
  courtyard.receiveShadow = true;
  root.add(courtyard);

  const podium = new THREE.Mesh(trackG(new THREE.BoxGeometry(84, 4.0, 42)), mats.limestone);
  podium.position.set(-18, 2.0, 0);
  podium.receiveShadow = true;
  podium.castShadow = true;
  root.add(podium);

  for (let s = 0; s < 8; s++) {
    const step = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.4, 0.5, 22)), mats.limestone);
    step.position.set(24.7 + s * 1.15, 3.75 - s * 0.5, 0);
    step.receiveShadow = true;
    root.add(step);
  }

  const baseY = 4.0;
  const northWestShell = new THREE.Group();
  const southShell = new THREE.Group();
  const roofShell = new THREE.Group();
  root.add(northWestShell, southShell, roofShell);

  // ── 2) 主殿外石墙（长 70 肘 × 宽 20 肘 × 高 30 肘） ──
  const wallNSGeo = trackG(new THREE.BoxGeometry(72, 30, 2.4));
  const northWall = new THREE.Mesh(wallNSGeo, mats.limestone);
  northWall.position.set(-17, baseY + 15, -11.2);
  northWall.castShadow = true;
  northWall.receiveShadow = true;
  northWestShell.add(northWall);

  const northGoldLiner = new THREE.Mesh(trackG(new THREE.PlaneGeometry(60, 29.2)), mats.gold);
  northGoldLiner.position.set(-22, baseY + 14.8, -9.92);
  northWestShell.add(northGoldLiner);

  const southWall = new THREE.Mesh(wallNSGeo, mats.limestone);
  southWall.position.set(-17, baseY + 15, 11.2);
  southWall.castShadow = true;
  southWall.receiveShadow = true;
  southShell.add(southWall);

  const westWall = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.6, 30, 24.8)), mats.limestone);
  westWall.position.set(-53.2, baseY + 15, 0);
  westWall.castShadow = true;
  northWestShell.add(westWall);

  const westGoldLiner = new THREE.Mesh(trackG(new THREE.PlaneGeometry(20, 20)), mats.goldBright);
  westGoldLiner.rotation.y = Math.PI * 0.5;
  westGoldLiner.position.set(-51.85, baseY + 10.5, 0);
  northWestShell.add(westGoldLiner);

  // 东向殿廊门面 Ulam
  const porchLeft = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.6, 30, 6.2)), mats.limestone);
  porchLeft.position.set(18.0, baseY + 15, -9.2);
  porchLeft.castShadow = true;
  northWestShell.add(porchLeft);

  const porchRight = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.6, 30, 6.2)), mats.limestone);
  porchRight.position.set(18.0, baseY + 15, 9.2);
  porchRight.castShadow = true;
  southShell.add(porchRight);

  const porchLintel = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.0, 8.5, 24.8)), mats.limestone);
  porchLintel.position.set(18.0, baseY + 25.8, 0);
  porchLintel.castShadow = true;
  northWestShell.add(porchLintel);

  const sanctDoorGeo = trackG(new THREE.BoxGeometry(0.6, 18, 4.4));
  const doorN = new THREE.Mesh(sanctDoorGeo, mats.gold);
  doorN.position.set(8.0, baseY + 9, -4.4);
  doorN.rotation.y = -0.5;
  const doorS = new THREE.Mesh(sanctDoorGeo, mats.gold);
  doorS.position.set(8.0, baseY + 9, 4.4);
  doorS.rotation.y = 0.5;
  root.add(doorN, doorS);

  // ── 3) 三层旁屋与高窗、屋顶 ──
  const sideWingNorth = new THREE.Mesh(trackG(new THREE.BoxGeometry(66, 16, 7.2)), mats.limestoneShade);
  sideWingNorth.position.set(-22, baseY + 8, -15.8);
  sideWingNorth.castShadow = true;
  northWestShell.add(sideWingNorth);

  const sideWingWest = new THREE.Mesh(trackG(new THREE.BoxGeometry(7.2, 16, 38.8)), mats.limestoneShade);
  sideWingWest.position.set(-57.6, baseY + 8, 0);
  sideWingWest.castShadow = true;
  northWestShell.add(sideWingWest);

  const sideWingSouth = new THREE.Mesh(trackG(new THREE.BoxGeometry(66, 16, 7.2)), mats.limestoneShade);
  sideWingSouth.position.set(-22, baseY + 8, 15.8);
  sideWingSouth.castShadow = true;
  southShell.add(sideWingSouth);

  const winGeo = trackG(new THREE.BoxGeometry(3.2, 2.8, 2.7));
  for (let w = 0; w < 7; w++) {
    const wx = -44 + w * 8.2;
    const nw = new THREE.Mesh(winGeo, mats.acacia);
    nw.position.set(wx, baseY + 23.5, -11.2);
    northWestShell.add(nw);
    const sw = new THREE.Mesh(winGeo, mats.acacia);
    sw.position.set(wx, baseY + 23.5, 11.2);
    southShell.add(sw);
  }

  const roofSlab = new THREE.Mesh(trackG(new THREE.BoxGeometry(75, 2.0, 26)), mats.cedar);
  roofSlab.position.set(-17, baseY + 31.0, 0);
  roofSlab.castShadow = true;
  roofShell.add(roofSlab);
  const parapet = new THREE.Mesh(trackG(new THREE.BoxGeometry(75.4, 1.8, 26.4)), mats.limestone);
  parapet.position.set(-17, baseY + 32.4, 0);
  roofShell.add(parapet);

  // ── 4) 殿廊前双铜柱：雅斤与波阿斯 ──
  const buildTwinPillar = (zPos: number) => {
    const pg = new THREE.Group();
    pg.position.set(22.2, baseY, zPos);

    const plinth = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.2, 1.2, 4.2)), mats.limestoneShade);
    plinth.position.y = 0.6;
    pg.add(plinth);

    const shaft = new THREE.Mesh(trackG(new THREE.CylinderGeometry(1.75, 1.9, 18, 20)), mats.bronze);
    shaft.position.y = 10.2;
    shaft.castShadow = true;
    pg.add(shaft);

    const capLower = new THREE.Mesh(trackG(new THREE.SphereGeometry(2.35, 16, 12)), mats.bronze);
    capLower.scale.set(1, 0.85, 1);
    capLower.position.y = 20.6;
    pg.add(capLower);

    const capUpper = new THREE.Mesh(trackG(new THREE.CylinderGeometry(2.75, 1.9, 2.4, 16)), mats.bronze);
    capUpper.position.y = 22.8;
    pg.add(capUpper);

    const ringGeo = trackG(new THREE.TorusGeometry(2.35, 0.24, 8, 24));
    ringGeo.rotateX(Math.PI * 0.5);
    for (const ry of [19.8, 21.5]) {
      const ring = new THREE.Mesh(ringGeo, mats.gold);
      ring.position.y = ry;
      pg.add(ring);
    }
    return pg;
  };
  root.add(buildTwinPillar(6.8), buildTwinPillar(-6.8));

  // ── 5) 圣殿内部：金灯台阵、隔墙、二大基路伯与约柜 ──
  const innerFloor = new THREE.Mesh(trackG(new THREE.BoxGeometry(60, 0.25, 20)), mats.gold);
  innerFloor.position.set(-22, baseY + 0.12, 0);
  root.add(innerFloor);

  for (let i = 0; i < 5; i++) {
    const mx = -26 + i * 7.2;
    for (const mz of [-7.4, 7.4]) {
      const m = buildMenorah(mats, geos, 1.35);
      m.group.position.set(mx, baseY + 0.24, mz);
      root.add(m.group);
      flames.push(...m.flames);
    }
  }

  const oracleWall = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.8, 20, 20)), mats.gold);
  oracleWall.position.set(-32, baseY + 10, 0);
  southShell.add(oracleWall);

  // 至圣所一组按需生成：进到幔前一站（或剖面/拆解视图）才构建，进站前不占资源
  const mostHolyGroup = new THREE.Group();
  root.add(mostHolyGroup);
  let templeArk: ReturnType<typeof buildArkOfCovenant> | null = null;
  const ensureMostHoly = () => {
    if (!templeArk) buildMostHoly();
  };

  const bigCherubBodyGeo = trackG(new THREE.CylinderGeometry(0.9, 1.3, 8.2, 12));
  const bigCherubHeadGeo = trackG(new THREE.SphereGeometry(1.05, 12, 12));
  const bigWingGeo = trackG(new THREE.BoxGeometry(0.45, 3.2, 4.9));

  const buildMostHoly = () => {
  for (const side of [-1, 1]) {
    const cg = new THREE.Group();
    cg.position.set(-43.5, baseY + 0.24, side * 5.0);
    const body = new THREE.Mesh(bigCherubBodyGeo, mats.goldBright);
    body.position.y = 4.1;
    cg.add(body);
    const head = new THREE.Mesh(bigCherubHeadGeo, mats.goldBright);
    head.position.y = 9.0;
    cg.add(head);
    for (const wz of [-2.45, 2.45]) {
      const w = new THREE.Mesh(bigWingGeo, mats.goldBright);
      w.position.set(0.4, 7.2, wz);
      cg.add(w);
    }
    mostHolyGroup.add(cg);
  }

  templeArk = buildArkOfCovenant(mats, geos);
  templeArk.group.scale.setScalar(1.35);
  templeArk.group.position.set(-42.0, baseY + 0.25, 0);
  mostHolyGroup.add(templeArk.group);
  };

  // ── 5b) 圣所陈设：陈设饼桌（北侧，王上 7:48）、金香坛（幔前，出 30；王上 7:49）与幔子（代下 3:14） ──
  const showbread = buildShowbreadTable(mats, geos);
  showbread.position.set(-8, baseY + 0.24, -6.4);
  root.add(showbread);

  const incense = buildIncenseAltar(mats, geos);
  incense.group.position.set(-28.6, baseY + 0.24, 0);
  root.add(incense.group);
  flames.push(incense.ember);

  // 幔子：蓝色、紫色、朱红色线与细麻织成、绣基路伯（代下 3:14），两幅可向两侧展开/合上
  const veilGroup = new THREE.Group();
  veilGroup.position.set(-31.4, baseY, 0);
  root.add(veilGroup);
  const veilPanelGeo = trackG(new THREE.BoxGeometry(0.18, 20, 10.4));
  const veilPanelL = new THREE.Mesh(veilPanelGeo, mats.tapestryVeil);
  veilPanelL.position.set(0, 10, -4.9);
  const veilPanelR = new THREE.Mesh(veilPanelGeo, mats.tapestryVeil);
  veilPanelR.position.set(0, 10, 4.9);
  veilGroup.add(veilPanelL, veilPanelR);
  const veilRodGeo = trackG(new THREE.CylinderGeometry(0.16, 0.16, 20.4, 10));
  veilRodGeo.rotateX(Math.PI * 0.5);
  const veilRod = new THREE.Mesh(veilRodGeo, mats.gold);
  veilRod.position.y = 20.1;
  veilGroup.add(veilRod);
  let veilOpen = false;
  let veilSlide = 0;
  const setVeilOpen = (open: boolean) => {
    veilOpen = open;
    if (open) ensureMostHoly();
  };

  // ── 6) 内院三大宏伟铜器：十二铜牛铸铜海 + 大铜祭坛 + 十盆座 ──
  const seaGroup = new THREE.Group();
  seaGroup.position.set(40, 0, 22);
  root.add(seaGroup);

  const oxBodyGeo = trackG(new THREE.BoxGeometry(2.6, 1.5, 1.15));
  const oxHeadGeo = trackG(new THREE.BoxGeometry(0.95, 0.85, 0.85));
  for (let dir = 0; dir < 4; dir++) {
    const baseAngle = dir * Math.PI * 0.5;
    for (const offset of [-0.3, 0, 0.3]) {
      const ang = baseAngle + offset;
      const ox = new THREE.Group();
      ox.position.set(Math.cos(ang) * 3.2, 1.0, Math.sin(ang) * 3.2);
      ox.rotation.y = -ang;
      ox.add(new THREE.Mesh(oxBodyGeo, mats.bronzeDark));
      const oh = new THREE.Mesh(oxHeadGeo, mats.bronze);
      oh.position.set(1.5, 0.35, 0);
      ox.add(oh);
      seaGroup.add(ox);
    }
  }
  const seaBowl = new THREE.Mesh(trackG(new THREE.CylinderGeometry(5.2, 3.8, 4.6, 28)), mats.bronze);
  seaBowl.position.y = 4.2;
  seaBowl.castShadow = true;
  seaGroup.add(seaBowl);
  const seaRim = new THREE.Mesh(trackG(new THREE.TorusGeometry(5.2, 0.32, 10, 28)), mats.bronze);
  seaRim.rotation.x = Math.PI * 0.5;
  seaRim.position.y = 6.5;
  seaGroup.add(seaRim);
  const seaWater = new THREE.Mesh(trackG(new THREE.CylinderGeometry(4.95, 4.95, 0.14, 28)), mats.water);
  seaWater.position.y = 6.35;
  seaGroup.add(seaWater);

  const bigAltar = new THREE.Group();
  bigAltar.position.set(52, 0, 0);
  root.add(bigAltar);
  const altarTier1 = new THREE.Mesh(trackG(new THREE.BoxGeometry(20, 4.0, 20)), mats.bronzeDark);
  altarTier1.position.y = 2.0;
  altarTier1.castShadow = true;
  bigAltar.add(altarTier1);
  const altarTier2 = new THREE.Mesh(trackG(new THREE.BoxGeometry(17.2, 6.0, 17.2)), mats.bronze);
  altarTier2.position.y = 7.0;
  altarTier2.castShadow = true;
  bigAltar.add(altarTier2);
  const bigHornGeo = trackG(new THREE.ConeGeometry(0.85, 2.0, 6));
  for (const hx of [-8.2, 8.2]) {
    for (const hz of [-8.2, 8.2]) {
      const h = new THREE.Mesh(bigHornGeo, mats.bronze);
      h.position.set(hx, 10.9, hz);
      bigAltar.add(h);
    }
  }
  const bigEmber = new THREE.Mesh(trackG(new THREE.BoxGeometry(12.5, 0.5, 12.5)), mats.ember);
  bigEmber.position.y = 10.1;
  bigAltar.add(bigEmber);
  const bigFlame = new THREE.Mesh(trackG(new THREE.ConeGeometry(2.4, 3.6, 8)), mats.ember);
  bigFlame.position.y = 11.8;
  bigAltar.add(bigFlame);
  flames.push(bigFlame);
  const bigRamp = new THREE.Mesh(trackG(new THREE.BoxGeometry(14, 1.2, 8.5)), mats.limestoneShade);
  bigRamp.position.set(14.5, 4.4, 0);
  bigRamp.rotation.z = -0.58;
  bigAltar.add(bigRamp);

  const standFrameGeo = trackG(new THREE.BoxGeometry(3.4, 2.8, 3.4));
  const wheelGeo = trackG(new THREE.CylinderGeometry(0.72, 0.72, 0.25, 12));
  wheelGeo.rotateX(Math.PI * 0.5);
  const smallBasinGeo = trackG(new THREE.CylinderGeometry(1.75, 1.1, 1.2, 14));
  for (let i = 0; i < 5; i++) {
    const sx = -26 + i * 11.5;
    for (const sz of [-29.5, 29.5]) {
      const st = new THREE.Group();
      st.position.set(sx, 0, sz);
      const fr = new THREE.Mesh(standFrameGeo, mats.bronze);
      fr.position.y = 2.1;
      fr.castShadow = true;
      st.add(fr);
      const bs = new THREE.Mesh(smallBasinGeo, mats.bronze);
      bs.position.y = 4.1;
      st.add(bs);
      for (const wx of [-1.2, 1.2]) {
        for (const wz of [-1.75, 1.75]) {
          const wh = new THREE.Mesh(wheelGeo, mats.bronzeDark);
          wh.position.set(wx, 0.72, wz);
          st.add(wh);
        }
      }
      root.add(st);
    }
  }

  const priest = buildPriestScaleFigure(mats, geos);
  priest.position.set(32, 0, -10);
  root.add(priest);

  const setViewMode = (mode: StructureViewMode) => {
    if (mode === 'exterior') {
      southShell.visible = true;
      roofShell.visible = true;
      roofShell.position.set(0, 0, 0);
    } else if (mode === 'cutaway') {
      ensureMostHoly();
      southShell.visible = false;
      roofShell.visible = false;
    } else {
      ensureMostHoly();
      southShell.visible = false;
      roofShell.visible = true;
      roofShell.position.set(0, 18, 0);
    }
  };

  return {
    group: root,
    defaultCamera: {
      pos: [95, 58, 92],
      target: [4, 12, 0],
    },
    hotspotCameras: {
      tpl_solomon_core: { pos: [-12, 34, 62], target: [-24, 14, 0], preferCutaway: true },
      tpl_two_pillars: { pos: [52, 24, 34], target: [22, 14, 0], preferCutaway: false },
      tpl_herod_platform: { pos: [108, 66, 98], target: [10, 10, 0], preferCutaway: false },
      tpl_herod_sanctuary: { pos: [82, 32, 54], target: [34, 12, 6], preferCutaway: false },
      tpl_veil_empty: { pos: [-26, 22, 36], target: [-42, 12, 0], preferCutaway: true },
    },
    setViewMode,
    setVeilOpen,
    setZone: (zone: 'courtyard' | 'holy' | 'mostHoly') => {
      if (zone === 'mostHoly') ensureMostHoly();
    },
    update: (t: number) => {
      flames.forEach((f, idx) => {
        f.scale.set(1, 1 + Math.sin(t * 7 + idx * 1.3) * 0.14, 1);
      });
      if (templeArk) templeArk.glowMesh.scale.setScalar(1 + Math.sin(t * 2.0) * 0.08);
      veilSlide += ((veilOpen ? 1 : 0) - veilSlide) * 0.045;
      veilPanelL.position.z = -4.9 - veilSlide * 4.6;
      veilPanelR.position.z = 4.9 + veilSlide * 4.6;
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.dispose();
    },
  };
}
