/**
 * 圣地城邑与圣殿山上空盘旋飞鸟（极轻 1 DrawCall InstancedMesh，零外部贴图，100% 消费 tokens.css）
 * - 内陆城邑：鸽群与飞鸟（暖麻白 / 灰石白）；
 * - 沿海港口：地中海白鸥（更高展弦比，盘旋半径更舒展）。
 */

import * as THREE from 'three';
import { readSceneTokenColor as readTokenColor } from '../sceneTokens';
import { createBirdSilhouetteGeometry } from '../birdGeometry';

export interface CirclingBirdsOptions {
  count: number;
  radiusMin: number;
  radiusMax: number;
  altitudeMin: number;
  altitudeMax: number;
  birdScale: number;
  seed: number;
  isCoastal?: boolean;
  centerX?: number;
  centerZ?: number;
}

export interface CirclingBirdsHandle {
  mesh: THREE.InstancedMesh;
  update: (elapsedSec: number, baseY?: number) => void;
}

function hash01(seed: number, salt: number): number {
  const v = Math.sin(seed * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** 掠翼飞鸟剪影几何（D-498：单三角形翼改为多段弧形翼，俯视不再呈规则三角） */
function createBirdWingGeometry(): THREE.BufferGeometry {
  return createBirdSilhouetteGeometry({
    span: 0.46,
    tipSweep: -0.26,
    dihedral: 0.07,
    segments: 3,
    bodyLength: 0.4,
    bodyHalfWidth: 0.05,
  });
}

export function buildCirclingBirds(opts: CirclingBirdsOptions): CirclingBirdsHandle {
  const geo = createBirdWingGeometry();
  const cMain = new THREE.Color(readTokenColor('--arch-linen'));
  const mat = new THREE.MeshBasicMaterial({
    color: cMain,
    side: THREE.DoubleSide,
  });

  const count = Math.max(1, opts.count);
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = 'city-circling-birds';
  mesh.frustumCulled = false;

  const orbits: Array<{
    cx: number;
    cz: number;
    r: number;
    alt: number;
    speed: number;
    phase: number;
    scale: number;
    flapFreq: number;
    dir: number;
  }> = [];

  for (let i = 0; i < count; i++) {
    const r = opts.radiusMin + hash01(opts.seed + i, 1) * (opts.radiusMax - opts.radiusMin);
    const alt = opts.altitudeMin + hash01(opts.seed + i, 2) * (opts.altitudeMax - opts.altitudeMin);
    const speed = (0.14 + hash01(opts.seed + i, 3) * 0.16) * (opts.isCoastal ? 1.15 : 1);
    const phase = hash01(opts.seed + i, 4) * Math.PI * 2;
    const scale = opts.birdScale * (0.82 + hash01(opts.seed + i, 5) * 0.42);
    const flapFreq = 4.2 + hash01(opts.seed + i, 6) * 2.4;
    const dir = i % 3 === 0 ? -1 : 1;
    orbits.push({
      cx: (opts.centerX ?? 0) + (hash01(opts.seed + i, 7) - 0.5) * 8,
      cz: (opts.centerZ ?? 0) + (hash01(opts.seed + i, 8) - 0.5) * 8,
      r,
      alt,
      speed,
      phase,
      scale,
      flapFreq,
      dir,
    });
  }

  const dummy = new THREE.Object3D();
  const update = (elapsedSec: number, baseY = 0) => {
    for (let i = 0; i < orbits.length; i++) {
      const o = orbits[i];
      const ang = o.phase + elapsedSec * o.speed * o.dir;
      const x = o.cx + Math.cos(ang) * o.r;
      const z = o.cz + Math.sin(ang) * o.r;
      const bob = Math.sin(elapsedSec * 1.4 + o.phase) * 0.85;
      const yaw = -ang + (o.dir > 0 ? 0 : Math.PI);
      const wingTilt = Math.sin(elapsedSec * o.flapFreq + o.phase) * 0.38;
      dummy.position.set(x, baseY + o.alt + bob, z);
      dummy.rotation.set(wingTilt * 0.4, yaw, 0.18 * o.dir + wingTilt * 0.22);
      dummy.scale.set(o.scale, o.scale * (0.7 + Math.abs(Math.cos(elapsedSec * o.flapFreq)) * 0.5), o.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  update(0, 0);
  return { mesh, update };
}
