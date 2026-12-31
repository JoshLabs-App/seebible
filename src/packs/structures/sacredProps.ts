/**
 * 圣所共享器物与人体比例尺辅助几何构建器（约柜、七枝金灯台、祭司比例参照）
 */

import * as THREE from 'three';
import type { MaterialKit } from './sharedMaterials';

/** 辅助：构建精雕约柜（出 25:10–22：2.5 × 1.5 × 1.5 肘，含施恩座、二基路伯展翼与抬杠） */
export function buildArkOfCovenant(
  mats: MaterialKit,
  geometries: THREE.BufferGeometry[],
): { group: THREE.Group; glowMesh: THREE.Mesh } {
  const g = new THREE.Group();
  const trackG = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometries.push(geo);
    return geo;
  };

  const body = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.5, 1.45, 2.5)), mats.gold);
  body.position.y = 0.85;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const footGeo = trackG(new THREE.BoxGeometry(0.22, 0.18, 0.22));
  for (const fx of [-0.62, 0.62]) {
    for (const fz of [-1.1, 1.1]) {
      const foot = new THREE.Mesh(footGeo, mats.goldBright);
      foot.position.set(fx, 0.09, fz);
      g.add(foot);
    }
  }

  const rim = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.66, 0.16, 2.66)), mats.goldBright);
  rim.position.y = 1.62;
  g.add(rim);

  const mercy = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.52, 0.14, 2.52)), mats.goldBright);
  mercy.position.y = 1.72;
  g.add(mercy);

  const poleGeo = trackG(new THREE.CylinderGeometry(0.06, 0.06, 4.4, 10));
  poleGeo.rotateX(Math.PI * 0.5);
  for (const px of [-0.84, 0.84]) {
    const pole = new THREE.Mesh(poleGeo, mats.gold);
    pole.position.set(px, 0.32, 0);
    g.add(pole);
  }

  const cherubBodyGeo = trackG(new THREE.CylinderGeometry(0.14, 0.2, 0.72, 10));
  const cherubHeadGeo = trackG(new THREE.SphereGeometry(0.15, 10, 10));
  const wingGeo = trackG(new THREE.BoxGeometry(0.08, 0.42, 1.12));

  for (const side of [-1, 1]) {
    const cg = new THREE.Group();
    cg.position.set(0, 1.78, side * 0.92);

    const torso = new THREE.Mesh(cherubBodyGeo, mats.goldBright);
    torso.position.y = 0.36;
    cg.add(torso);

    const head = new THREE.Mesh(cherubHeadGeo, mats.goldBright);
    head.position.set(0, 0.8, -side * 0.06);
    cg.add(head);

    for (const wx of [-0.26, 0.26]) {
      const wing = new THREE.Mesh(wingGeo, mats.goldBright);
      wing.position.set(wx, 0.88, -side * 0.46);
      wing.rotation.x = side * 0.36;
      wing.rotation.z = wx > 0 ? -0.18 : 0.18;
      cg.add(wing);
    }
    g.add(cg);
  }

  const glowMesh = new THREE.Mesh(trackG(new THREE.SphereGeometry(1.15, 16, 12)), mats.shekinah);
  glowMesh.position.set(0, 2.35, 0);
  g.add(glowMesh);

  return { group: g, glowMesh };
}

/** 辅助：构建精金七枝灯台 Menorah（出 25:31–40） */
export function buildMenorah(
  mats: MaterialKit,
  geometries: THREE.BufferGeometry[],
  scale = 1,
): { group: THREE.Group; flames: THREE.Mesh[] } {
  const g = new THREE.Group();
  const flames: THREE.Mesh[] = [];
  const trackG = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometries.push(geo);
    return geo;
  };

  const base = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.24, 0.56, 0.24, 12)), mats.gold);
  base.position.y = 0.12;
  g.add(base);

  const stem = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.065, 0.095, 2.5, 10)), mats.goldBright);
  stem.position.y = 1.42;
  g.add(stem);

  const radii = [0.34, 0.62, 0.9];
  const cupGeo = trackG(new THREE.CylinderGeometry(0.09, 0.055, 0.16, 10));
  const flameGeo = trackG(new THREE.ConeGeometry(0.055, 0.18, 8));

  const centerCup = new THREE.Mesh(cupGeo, mats.goldBright);
  centerCup.position.set(0, 2.7, 0);
  g.add(centerCup);
  const centerFlame = new THREE.Mesh(flameGeo, mats.ember);
  centerFlame.position.set(0, 2.86, 0);
  g.add(centerFlame);
  flames.push(centerFlame);

  radii.forEach((rad, idx) => {
    const arcGeo = trackG(new THREE.TorusGeometry(rad, 0.042, 8, 20, Math.PI));
    const arc = new THREE.Mesh(arcGeo, mats.goldBright);
    arc.rotation.z = Math.PI;
    arc.position.y = 2.62 - idx * 0.02;
    g.add(arc);

    for (const side of [-1, 1]) {
      const cup = new THREE.Mesh(cupGeo, mats.goldBright);
      cup.position.set(side * rad, 2.7, 0);
      g.add(cup);
      const fl = new THREE.Mesh(flameGeo, mats.ember);
      fl.position.set(side * rad, 2.86, 0);
      g.add(fl);
      flames.push(fl);
    }
  });

  g.scale.setScalar(scale);
  return { group: g, flames };
}

/** 辅助：构建洁白细麻祭司人体比例参照（高 3.83 肘 ≈ 1.75 m） */
export function buildPriestScaleFigure(
  mats: MaterialKit,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const g = new THREE.Group();
  const trackG = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometries.push(geo);
    return geo;
  };
  const robe = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.32, 0.52, 2.95, 10)), mats.linen);
  robe.position.y = 1.48;
  robe.castShadow = true;
  g.add(robe);
  const sash = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.38, 0.4, 0.34, 10)), mats.tapestry);
  sash.position.y = 2.1;
  g.add(sash);
  const head = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.32, 10, 10)), mats.limestoneShade);
  head.position.y = 3.28;
  g.add(head);
  const turban = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.34, 0.32, 0.26, 10)), mats.linen);
  turban.position.y = 3.55;
  g.add(turban);
  return g;
}

/** 辅助：构建陈设饼桌（出 25:23–30：皂荚木包金，长 2 肘 × 宽 1 肘 × 高 1.5 肘，四环二杠，桌上常摆陈设饼十二个——列上 24:5–9） */
export function buildShowbreadTable(
  mats: MaterialKit,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const g = new THREE.Group();
  const trackG = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometries.push(geo);
    return geo;
  };

  // 桌面（长沿 z 轴 2 肘、宽 1 肘、厚 0.12 肘），桌身高 1.5 肘
  const top = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.0, 0.12, 2.0)), mats.gold);
  top.position.y = 1.44;
  top.castShadow = true;
  g.add(top);
  // 桌框与牙边（出 25:25：一掌宽的框子与金牙边）
  const frame = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.1, 0.18, 2.1)), mats.goldBright);
  frame.position.y = 1.3;
  g.add(frame);
  const legGeo = trackG(new THREE.BoxGeometry(0.14, 1.38, 0.14));
  for (const lx of [-0.4, 0.4]) {
    for (const lz of [-0.85, 0.85]) {
      const leg = new THREE.Mesh(legGeo, mats.gold);
      leg.position.set(lx, 0.69, lz);
      g.add(leg);
    }
  }
  // 四环与二杠（出 25:26–28：皂荚木包金）
  const ringGeo = trackG(new THREE.TorusGeometry(0.11, 0.03, 8, 14));
  for (const lz of [-0.85, 0.85]) {
    for (const lx of [-0.52, 0.52]) {
      const ring = new THREE.Mesh(ringGeo, mats.goldBright);
      ring.position.set(lx, 1.18, lz);
      ring.rotation.y = Math.PI * 0.5;
      g.add(ring);
    }
  }
  const poleGeo = trackG(new THREE.CylinderGeometry(0.045, 0.045, 2.9, 8));
  poleGeo.rotateX(Math.PI * 0.5);
  for (const lx of [-0.56, 0.56]) {
    const pole = new THREE.Mesh(poleGeo, mats.acacia);
    pole.position.set(lx, 1.18, 0);
    g.add(pole);
  }
  // 陈设饼十二个：两摞各六个（利 24:6）
  const loafGeo = trackG(new THREE.CylinderGeometry(0.3, 0.32, 0.09, 12));
  for (const stackZ of [-0.5, 0.5]) {
    for (let i = 0; i < 6; i++) {
      const loaf = new THREE.Mesh(loafGeo, mats.linen);
      loaf.position.set(0, 1.56 + i * 0.1, stackZ);
      g.add(loaf);
    }
  }
  return g;
}

/** 辅助：构建金香坛（出 30:1–3：皂荚木包金，见方 1 肘 × 高 2 肘，四角出坛角，金牙边，四环二杠） */
export function buildIncenseAltar(
  mats: MaterialKit,
  geometries: THREE.BufferGeometry[],
): { group: THREE.Group; ember: THREE.Mesh } {
  const g = new THREE.Group();
  const trackG = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometries.push(geo);
    return geo;
  };

  const body = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.0, 2.0, 1.0)), mats.gold);
  body.position.y = 1.0;
  body.castShadow = true;
  g.add(body);
  const crown = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.14, 0.12, 1.14)), mats.goldBright);
  crown.position.y = 2.02;
  g.add(crown);
  const hornGeo = trackG(new THREE.ConeGeometry(0.11, 0.34, 8));
  for (const hx of [-0.42, 0.42]) {
    for (const hz of [-0.42, 0.42]) {
      const horn = new THREE.Mesh(hornGeo, mats.goldBright);
      horn.position.set(hx, 2.2, hz);
      g.add(horn);
    }
  }
  const ringGeo = trackG(new THREE.TorusGeometry(0.1, 0.028, 8, 14));
  for (const hz of [-0.34, 0.34]) {
    for (const hx of [-0.53, 0.53]) {
      const ring = new THREE.Mesh(ringGeo, mats.goldBright);
      ring.position.set(hx, 0.72, hz);
      ring.rotation.y = Math.PI * 0.5;
      g.add(ring);
    }
  }
  const poleGeo = trackG(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 8));
  poleGeo.rotateX(Math.PI * 0.5);
  for (const hx of [-0.57, 0.57]) {
    const pole = new THREE.Mesh(poleGeo, mats.acacia);
    pole.position.set(hx, 0.72, 0);
    g.add(pole);
  }
  const ember = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.3, 0.34, 0.1, 12)), mats.ember);
  ember.position.y = 2.12;
  g.add(ember);
  return { group: g, ember };
}
