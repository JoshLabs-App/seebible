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
