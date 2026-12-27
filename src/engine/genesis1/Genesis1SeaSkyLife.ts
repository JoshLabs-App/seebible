/**
 * 《创世记》第 1 章 · 宏观航拍级海空生灵构建器（外海巨鲸群、大陆架鱼群、V 字迁徙雁阵与花谷流萤）
 */

import * as THREE from 'three';
import {
  createSoftGlowDotTexture,
  type Genesis1Palette,
  sampleGenesis1Terrain,
} from './Genesis1TerrainAndCosmos';

interface ArticulatedWhale {
  root: THREE.Group;
  spineMid: THREE.Group;
  tailFluke: THREE.Group;
  rippleMesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  wakeMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  speed: number;
  phase: number;
  baseScale: number;
  breachTimer: number;
  breachDuration: number;
}

interface SoaringBird {
  root: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  flockIdx: number;
  slotOffset: THREE.Vector3;
  phase: number;
}

export interface Genesis1SeaSkyRuntime {
  root: THREE.Group;
  triggerWhaleBreach: (worldX?: number, worldZ?: number) => void;
  update: (params: {
    time: number;
    dt: number;
    seaSkyProgress: number;
    beastsProgress: number;
    touchWorld: THREE.Vector3 | null;
    onSplashRipple: (x: number, z: number, strength: number) => void;
  }) => void;
  dispose: () => void;
}

export function buildGenesis1SeaSkyLife(
  palette: Genesis1Palette,
  isMobile: boolean,
): Genesis1SeaSkyRuntime {
  const disposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture> = [];
  const root = new THREE.Group();
  const glowDotTex = createSoftGlowDotTexture();
  disposables.push(glowDotTex);

  let seed = 73;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // 1. 6 头宏观外海大鱼（巨鲸群巡游深水峡湾，带航拍可见的白沫尾迹与破水跃浪）
  const whaleBodyMat = new THREE.MeshStandardMaterial({
    color: palette.waterDeep.clone().lerp(palette.waterShallow, 0.45),
    roughness: 0.30,
    metalness: 0.12,
    transparent: true,
    opacity: 0,
  });
  const whaleBellyMat = new THREE.MeshStandardMaterial({
    color: palette.waterFoam.clone(),
    roughness: 0.45,
    transparent: true,
    opacity: 0,
  });
  const headGeo = new THREE.CapsuleGeometry(0.62, 1.55, 8, 16);
  headGeo.rotateZ(Math.PI * 0.5);
  headGeo.scale(1.22, 0.80, 0.86);
  const bellyGeo = new THREE.SphereGeometry(0.54, 14, 10);
  bellyGeo.scale(1.95, 0.42, 0.76);
  bellyGeo.translate(0.12, -0.22, 0);
  const tailConeGeo = new THREE.ConeGeometry(0.52, 1.7, 10);
  tailConeGeo.rotateZ(Math.PI * 0.5);
  tailConeGeo.translate(-0.78, 0, 0);
  const pecFinGeo = new THREE.ConeGeometry(0.28, 1.18, 4);
  pecFinGeo.scale(0.35, 1.0, 1.0);
  const flukeGeo = new THREE.ConeGeometry(0.78, 0.88, 4);
  flukeGeo.rotateX(Math.PI * 0.5);
  flukeGeo.scale(1.42, 0.16, 0.9);
  const whaleRingGeo = new THREE.RingGeometry(1.2, 1.85, 32);
  whaleRingGeo.rotateX(-Math.PI * 0.5);
  const wakeGeo = new THREE.PlaneGeometry(5.5, 2.2);
  wakeGeo.rotateX(-Math.PI * 0.5);
  wakeGeo.translate(-3.2, 0, 0);
  disposables.push(
    whaleBodyMat,
    whaleBellyMat,
    headGeo,
    bellyGeo,
    tailConeGeo,
    pecFinGeo,
    flukeGeo,
    whaleRingGeo,
    wakeGeo,
  );

  const whaleConfigs = [
    { cx: -38, cz: 44, rx: 18, rz: 12, speed: 0.22, phase: 0.3, baseScale: 2.65 },
    { cx: -24, cz: 56, rx: 21, rz: 14, speed: 0.19, phase: 1.4, baseScale: 2.35 },
    { cx: 6, cz: 58, rx: 24, rz: 13, speed: 0.21, phase: 2.8, baseScale: 2.85 },
    { cx: 34, cz: 66, rx: 19, rz: 12, speed: 0.24, phase: 4.1, baseScale: 2.25 },
    { cx: -56, cz: 30, rx: 15, rz: 11, speed: 0.25, phase: 5.0, baseScale: 2.15 },
    { cx: -8, cz: 78, rx: 26, rz: 14, speed: 0.17, phase: 5.8, baseScale: 3.05 },
  ];

  const whales: ArticulatedWhale[] = whaleConfigs.map((cfg) => {
    const wRoot = new THREE.Group();
    const head = new THREE.Mesh(headGeo, whaleBodyMat);
    const belly = new THREE.Mesh(bellyGeo, whaleBellyMat);
    const finL = new THREE.Mesh(pecFinGeo, whaleBodyMat);
    finL.position.set(0.2, -0.15, 0.58);
    finL.rotation.set(1.0, 0.2, -0.32);
    const finR = new THREE.Mesh(pecFinGeo, whaleBodyMat);
    finR.position.set(0.2, -0.15, -0.58);
    finR.rotation.set(-1.0, -0.2, -0.32);

    const spineMid = new THREE.Group();
    spineMid.position.set(-0.68, 0, 0);
    const tailBody = new THREE.Mesh(tailConeGeo, whaleBodyMat);
    const tailFluke = new THREE.Group();
    tailFluke.position.set(-1.45, 0, 0);
    const fluke = new THREE.Mesh(flukeGeo, whaleBodyMat);
    fluke.position.set(-0.28, 0, 0);
    tailFluke.add(fluke);
    spineMid.add(tailBody, tailFluke);

    wRoot.add(head, belly, finL, finR, spineMid);
    wRoot.scale.setScalar(cfg.baseScale);
    wRoot.visible = false;
    root.add(wRoot);

    const ringMat = new THREE.MeshBasicMaterial({
      color: palette.waterFoam.clone(),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const wakeMat = new THREE.MeshBasicMaterial({
      map: glowDotTex,
      color: palette.waterFoam.clone(),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(ringMat, wakeMat);

    const rippleMesh = new THREE.Mesh(whaleRingGeo, ringMat);
    rippleMesh.position.y = 0.18;
    rippleMesh.visible = false;

    const wakeMesh = new THREE.Mesh(wakeGeo, wakeMat);
    wakeMesh.position.y = 0.15;
    wakeMesh.scale.setScalar(cfg.baseScale * 0.72);
    wakeMesh.visible = false;

    root.add(rippleMesh, wakeMesh);

    return {
      root: wRoot,
      spineMid,
      tailFluke,
      rippleMesh,
      wakeMesh,
      ...cfg,
      breachTimer: -1,
      breachDuration: 2.6,
    };
  });

  // 跃水飞沫粒子池
  const sprayCount = 120;
  const sprayPos = new Float32Array(sprayCount * 3);
  const sprayVel = Array.from({ length: sprayCount }, () => new THREE.Vector3());
  let sprayLife = 0;
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
  const sprayMat = new THREE.PointsMaterial({
    map: glowDotTex,
    color: palette.snow.clone(),
    size: 1.35,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sprayPoints = new THREE.Points(sprayGeo, sprayMat);
  sprayPoints.renderOrder = 9;
  root.add(sprayPoints);
  disposables.push(sprayGeo, sprayMat);

  const spawnSprayBurst = (bx: number, bz: number) => {
    sprayLife = 1.65;
    for (let i = 0; i < sprayCount; i++) {
      sprayPos[i * 3] = bx + (Math.random() - 0.5) * 3.8;
      sprayPos[i * 3 + 1] = 0.5 + Math.random() * 1.4;
      sprayPos[i * 3 + 2] = bz + (Math.random() - 0.5) * 3.8;
      const a = Math.random() * Math.PI * 2;
      const spd = 4.2 + Math.random() * 8.5;
      sprayVel[i].set(Math.cos(a) * spd, 7.5 + Math.random() * 10.5, Math.sin(a) * spd);
    }
    (sprayGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  };

  // 2. 大陆架浅海与三角洲河口 480 尾银青游鱼群
  const fishCount = isMobile ? 320 : 480;
  const fishGeo = new THREE.ConeGeometry(0.18, 0.88, 5);
  fishGeo.rotateZ(-Math.PI * 0.5);
  fishGeo.scale(1.0, 0.48, 0.32);
  const fishMat = new THREE.MeshStandardMaterial({
    color: palette.cyan.clone().lerp(palette.snow, 0.52),
    emissive: palette.cyan.clone().multiplyScalar(0.38),
    roughness: 0.22,
    transparent: true,
    opacity: 0,
  });
  const fishInst = new THREE.InstancedMesh(fishGeo, fishMat, fishCount);
  fishInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(fishInst);
  disposables.push(fishGeo, fishMat);

  const schoolCenters: Array<[number, number]> = [
    [-28, 32],
    [-46, 42],
    [4, 38],
    [26, 48],
    [-12, 52],
    [44, 58],
  ];
  const fishSeeds = Array.from({ length: fishCount }, (_, i) => {
    const [scx, scz] = schoolCenters[i % schoolCenters.length];
    return {
      scx,
      scz,
      r: 4.5 + (i % 11) * 1.35,
      speed: 0.48 + (i % 4) * 0.11,
      phase: i * 0.37,
      depth: -0.28 - (i % 5) * 0.16,
      scale: 0.85 + (i % 5) * 0.22,
    };
  });

  // 3. 宏观高空 V 字迁徙雁阵与盘旋白鹳群（掠过河谷、林海与海岸上空）
  const birdWingGeo = new THREE.BufferGeometry();
  birdWingGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([0, 0, 0.12, 0.56, 0.05, -0.08, 0, 0, -0.14, 0, 0, 0.12, 0, 0, -0.14, 0.56, 0.05, -0.08]),
      3,
    ),
  );
  birdWingGeo.computeVertexNormals();
  const birdMat = new THREE.MeshBasicMaterial({
    color: palette.snow.clone().lerp(palette.gold, 0.20),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
  });
  disposables.push(birdWingGeo, birdMat);

  const flockSpecs = [
    { cx: -12, cy: 24, cz: -8, rx: 46, rz: 32, speed: 0.19, count: isMobile ? 15 : 21 },
    { cx: 28, cy: 30, cz: -28, rx: 52, rz: 36, speed: 0.16, count: isMobile ? 15 : 21 },
    { cx: -36, cy: 20, cz: 26, rx: 38, rz: 28, speed: 0.22, count: isMobile ? 13 : 19 },
    { cx: 8, cy: 36, cz: -62, rx: 58, rz: 34, speed: 0.14, count: isMobile ? 13 : 19 },
  ];

  const soaringBirds: SoaringBird[] = [];
  flockSpecs.forEach((fl, flockIdx) => {
    for (let j = 0; j < fl.count; j++) {
      const bRoot = new THREE.Group();
      const lw = new THREE.Mesh(birdWingGeo, birdMat);
      const rw = new THREE.Mesh(birdWingGeo, birdMat);
      rw.scale.x = -1;
      bRoot.add(lw, rw);
      bRoot.scale.setScalar(0.95 + (j % 3) * 0.18);
      bRoot.visible = false;
      root.add(bRoot);

      // V 字雁阵编队偏移
      const rank = Math.ceil(j / 2);
      const side = j === 0 ? 0 : j % 2 === 1 ? 1 : -1;
      const slotOffset = new THREE.Vector3(
        side * rank * 1.55 + (rand() - 0.5) * 0.4,
        (rand() - 0.5) * 0.9,
        -rank * 1.45,
      );
      soaringBirds.push({
        root: bRoot,
        leftWing: lw,
        rightWing: rw,
        flockIdx,
        slotOffset,
        phase: j * 0.42 + flockIdx * 1.7,
      });
    }
  });

  // 4. 第六日河谷金辉流萤/彩蝶微光群
  const bfCount = isMobile ? 90 : 150;
  const bfPos = new Float32Array(bfCount * 3);
  for (let i = 0; i < bfCount; i++) {
    const bx = (rand() - 0.5) * 110;
    const bz = -6 + (rand() - 0.5) * 85;
    const th = sampleGenesis1Terrain(bx, bz).height;
    bfPos[i * 3] = bx;
    bfPos[i * 3 + 1] = Math.max(1.5, th + 1.2 + rand() * 4.5);
    bfPos[i * 3 + 2] = bz;
  }
  const bfGeo = new THREE.BufferGeometry();
  bfGeo.setAttribute('position', new THREE.BufferAttribute(bfPos, 3));
  const bfMat = new THREE.PointsMaterial({
    map: glowDotTex,
    color: palette.gold.clone().lerp(palette.sunCore, 0.45),
    size: 0.92,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bfPoints = new THREE.Points(bfGeo, bfMat);
  root.add(bfPoints);
  disposables.push(bfGeo, bfMat);

  const dummy = new THREE.Object3D();
  const tmpFlockDir = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();

  const triggerWhaleBreach = (worldX?: number, worldZ?: number) => {
    let best = whales[0];
    if (worldX !== undefined && worldZ !== undefined) {
      let minDist = Infinity;
      for (const w of whales) {
        const d = Math.hypot(w.root.position.x - worldX, w.root.position.z - worldZ);
        if (d < minDist) {
          minDist = d;
          best = w;
        }
      }
    } else {
      best = whales[Math.floor(Math.random() * whales.length)];
    }
    if (best.breachTimer < 0) {
      best.breachTimer = 0;
      spawnSprayBurst(best.root.position.x, best.root.position.z);
    }
  };

  return {
    root,
    triggerWhaleBreach,
    update: ({ time, dt, seaSkyProgress, beastsProgress, touchWorld, onSplashRipple }) => {
      const showSeaSky = seaSkyProgress > 0.01;
      whaleBodyMat.opacity = seaSkyProgress;
      whaleBellyMat.opacity = seaSkyProgress;

      for (const w of whales) {
        w.root.visible = showSeaSky;
        w.rippleMesh.visible = showSeaSky;
        w.wakeMesh.visible = showSeaSky;
        if (!showSeaSky) continue;

        const ang = time * w.speed + w.phase;
        const wx = w.cx + Math.cos(ang) * w.rx;
        const wz = w.cz + Math.sin(ang) * w.rz;
        const heading = Math.atan2(-Math.cos(ang) * w.rz, -Math.sin(ang) * w.rx);

        let wy = -0.45 + Math.sin(time * 0.95 + w.phase) * 0.55;
        let pitch = Math.cos(time * 0.95 + w.phase) * 0.15;
        let roll = 0;

        if (w.breachTimer >= 0) {
          w.breachTimer += dt;
          const u = w.breachTimer / w.breachDuration;
          if (u >= 1) {
            w.breachTimer = -1;
            onSplashRipple(wx, wz, 1.65);
          } else {
            wy = -0.35 + Math.sin(u * Math.PI) * 8.5;
            pitch = (0.5 - u) * 1.48;
            roll = Math.sin(u * Math.PI * 2) * 0.28;
            if (Math.abs(u - 0.82) < 0.03) onSplashRipple(wx, wz, 1.5);
          }
        }

        w.root.position.set(wx, wy, wz);
        w.root.rotation.set(roll, heading, pitch);
        w.spineMid.rotation.z = Math.sin(time * 3.0 + w.phase) * 0.18;
        w.tailFluke.rotation.z = Math.sin(time * 3.0 + w.phase - 0.8) * 0.32;

        const surfaceProx = Math.max(0, 1 - Math.abs(wy + 0.1) * 0.85);
        w.rippleMesh.position.set(wx, 0.18, wz);
        const cyc = (time * 0.65 + w.phase) % 1;
        w.rippleMesh.scale.setScalar((1 + cyc * 1.8) * w.baseScale);
        w.rippleMesh.material.opacity = seaSkyProgress * surfaceProx * (1 - cyc) * 0.55;

        w.wakeMesh.position.set(wx, 0.15, wz);
        w.wakeMesh.rotation.y = heading;
        w.wakeMesh.material.opacity = seaSkyProgress * surfaceProx * 0.34;
      }

      sprayPoints.visible = sprayLife > 0.01 && showSeaSky;
      if (sprayPoints.visible) {
        sprayLife = Math.max(0, sprayLife - dt);
        sprayMat.opacity = Math.min(0.92, sprayLife * 0.85);
        const spAttr = sprayGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < sprayCount; i++) {
          sprayVel[i].y -= 13.5 * dt;
          spAttr.setXYZ(
            i,
            spAttr.getX(i) + sprayVel[i].x * dt,
            Math.max(-0.2, spAttr.getY(i) + sprayVel[i].y * dt),
            spAttr.getZ(i) + sprayVel[i].z * dt,
          );
        }
        spAttr.needsUpdate = true;
      }

      fishInst.visible = showSeaSky;
      if (showSeaSky) {
        fishMat.opacity = seaSkyProgress * 0.92;
        for (let i = 0; i < fishCount; i++) {
          const fs = fishSeeds[i];
          const a = time * fs.speed + fs.phase;
          let fx = fs.scx + Math.cos(a) * fs.r;
          let fz = fs.scz + Math.sin(a * 1.15) * fs.r * 0.82;
          if (touchWorld) {
            const dx = fx - touchWorld.x;
            const dz = fz - touchWorld.z;
            const d = Math.hypot(dx, dz);
            if (d < 14.0 && d > 0.05) {
              const push = (1 - d / 14.0) * 5.2;
              fx += (dx / d) * push;
              fz += (dz / d) * push;
            }
          }
          const heading = Math.atan2(-Math.cos(a * 1.15), -Math.sin(a)) + Math.sin(time * 6 + i) * 0.14;
          dummy.position.set(fx, fs.depth, fz);
          dummy.rotation.set(0, heading, 0);
          dummy.scale.setScalar(fs.scale * seaSkyProgress);
          dummy.updateMatrix();
          fishInst.setMatrixAt(i, dummy.matrix);
        }
        fishInst.instanceMatrix.needsUpdate = true;
      }

      birdMat.opacity = seaSkyProgress;
      for (const b of soaringBirds) {
        b.root.visible = showSeaSky;
        if (!showSeaSky) continue;
        const fl = flockSpecs[b.flockIdx];
        const a = time * fl.speed + b.flockIdx * 1.5;
        const leadX = fl.cx + Math.cos(a) * fl.rx;
        const leadZ = fl.cz + Math.sin(a) * fl.rz;
        const leadY = fl.cy + Math.sin(time * 0.7 + b.flockIdx) * 2.2;

        tmpFlockDir.set(-Math.sin(a) * fl.rx, 0, Math.cos(a) * fl.rz).normalize();
        tmpRight.set(-tmpFlockDir.z, 0, tmpFlockDir.x);

        const bx = leadX + tmpRight.x * b.slotOffset.x + tmpFlockDir.x * b.slotOffset.z;
        const bz = leadZ + tmpRight.z * b.slotOffset.x + tmpFlockDir.z * b.slotOffset.z;
        const by = leadY + b.slotOffset.y + Math.sin(time * 2.4 + b.phase) * 0.25;

        const heading = Math.atan2(tmpFlockDir.x, tmpFlockDir.z);
        b.root.position.set(bx, by, bz);
        b.root.rotation.set(0, heading, Math.sin(a) * 0.16);
        const flap = Math.sin(time * 6.8 + b.phase) * 0.48;
        b.leftWing.rotation.z = flap;
        b.rightWing.rotation.z = -flap;
      }

      bfPoints.visible = beastsProgress > 0.02;
      if (bfPoints.visible) {
        bfMat.opacity = beastsProgress * 0.72;
        const bfAttr = bfGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < bfCount; i++) {
          bfAttr.setX(i, bfAttr.getX(i) + Math.sin(time * 1.2 + i) * dt * 0.55);
          bfAttr.setZ(i, bfAttr.getZ(i) + Math.cos(time * 1.1 + i * 0.7) * dt * 0.55);
        }
        bfAttr.needsUpdate = true;
      }
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
