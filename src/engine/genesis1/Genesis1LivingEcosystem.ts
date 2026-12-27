/**
 * 《创世记》第 1 章 · 航拍比例细密真三维森林绒冠（14,000 簇）、河谷兽群与圣山台地构建器
 *
 * 比例美学铁律：
 * - 单簇树冠严格遵循真实航拍山河比例（0.38m ~ 0.85m），绝不出现巨大黑三角圆锥或巨型绿气球；
 * - 14,000 簇温暖通透的翠绿、橄榄金与盛花树冠沿大江支流、冲积扇与山麓沟谷成片紧密簇拥，形成真实细腻的立体森林绒毯！
 */

import * as THREE from 'three';
import { buildGenesis1SeaSkyLife } from './Genesis1SeaSkyLife';
import { GOD_RAY_FRAG, GOD_RAY_VERT } from './genesis1Shaders';
import {
  createSoftGlowDotTexture,
  type Genesis1Palette,
  sampleGenesis1Terrain,
} from './Genesis1TerrainAndCosmos';

interface CanopyInstanceMeta {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rotY: number;
  seedOffset: number;
}

export interface Genesis1EcosystemRuntime {
  root: THREE.Group;
  triggerWhaleBreach: (worldX?: number, worldZ?: number) => void;
  update: (params: {
    time: number;
    dt: number;
    landProgress: number;
    floraProgress: number;
    floraOrigin: THREE.Vector2;
    seaSkyProgress: number;
    beastsProgress: number;
    humanityProgress: number;
    sunUpFactor: number;
    cameraYaw: number;
    touchWorld: THREE.Vector3 | null;
    onSplashRipple: (x: number, z: number, strength: number) => void;
  }) => void;
  dispose: () => void;
}

export function buildGenesis1LivingEcosystem(
  palette: Genesis1Palette,
  isMobile: boolean,
  onTextureReady?: () => void,
): Genesis1EcosystemRuntime {
  const disposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture> = [];
  const root = new THREE.Group();
  const glowDotTex = createSoftGlowDotTexture();
  disposables.push(glowDotTex);

  let seed = 29;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const groveNoise = (x: number, z: number): number =>
    Math.sin(x * 0.042 + z * 0.031) * 0.36 +
    Math.cos(x * 0.075 - z * 0.062 + 1.4) * 0.36 +
    Math.sin((x + z) * 0.021) * 0.28;

  // 1. 21,000 簇航拍级连片丝绒森林树冠（微尺度团簇交叠成毯，温暖透光叶色，零散点颗粒！）
  const canopyMax = isMobile ? 12000 : 21000;
  const canopyGeo = new THREE.DodecahedronGeometry(0.54, 0);
  const cPos = canopyGeo.attributes.position as THREE.BufferAttribute;
  const cNorm = canopyGeo.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < cPos.count; i++) {
    const py = cPos.getY(i);
    cPos.setXYZ(i, cPos.getX(i), py * 0.72 + 0.24, cPos.getZ(i));
    // 向上偏置法线，令整片林海在阳光与晚霞下呈现通透丝绒受光面，背光面温润不死黑
    const nx = cNorm.getX(i) * 0.46;
    const ny = Math.max(0.55, cNorm.getY(i) * 0.50 + 0.70);
    const nz = cNorm.getZ(i) * 0.46;
    const len = Math.hypot(nx, ny, nz) || 1;
    cNorm.setXYZ(i, nx / len, ny / len, nz / len);
  }

  const canopyMat = new THREE.MeshStandardMaterial({
    color: palette.snow.clone(),
    emissive: palette.reed.clone().lerp(palette.lush, 0.45),
    emissiveIntensity: 0.22,
    roughness: 0.86,
    metalness: 0.0,
  });
  const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, canopyMax);
  canopyInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(canopyInst);
  disposables.push(canopyGeo, canopyMat);

  const canopyMeta: CanopyInstanceMeta[] = [];
  const tmpColor = new THREE.Color();
  // 提亮叶色线性反射率，赋予森林阳光翠绿、橄榄绿、金秋无花果与河畔杏花层次
  const emeraldCrown = palette.lush.clone().lerp(palette.reed, 0.38).multiplyScalar(1.48);
  const oliveCrown = palette.reed.clone().lerp(palette.lush, 0.35).multiplyScalar(1.42);
  const cedarCrown = palette.lush.clone().lerp(palette.waterShallow, 0.14).multiplyScalar(1.26);
  const goldenFruitCrown = palette.reed.clone().lerp(palette.gold, 0.46).multiplyScalar(1.36);
  const blossomCrown = palette.snow.clone().lerp(palette.rose, 0.30);

  for (let attempt = 0; attempt < canopyMax * 5 && canopyMeta.length < canopyMax; attempt++) {
    const tx = (rand() - 0.5) * 440;
    const tz = -250 + rand() * 320;
    // 圣山观景草坪中央留出阳光空地 (x: 16, z: -22)
    if (Math.hypot(tx - 16, tz + 22) < 6.8) continue;

    const s = sampleGenesis1Terrain(tx, tz);
    if (s.height < 1.1 || s.height > 25.0 || s.riverMask > 0.30) continue;

    const hDx = sampleGenesis1Terrain(tx + 2.2, tz).height - s.height;
    const hDz = sampleGenesis1Terrain(tx, tz + 2.2).height - s.height;
    const slope = Math.hypot(hDx, hDz) / 2.2;
    if (slope > 0.52) continue;

    // 紧贴大江与山谷溪流形成浓郁连片河岸走廊林带，山腰形成绵密林海（彻底杜绝草甸上零散落单圆球）
    const nearRiver = s.riverMask > 0.04 ? 0.58 : 0;
    const gVal = groveNoise(tx, tz) + nearRiver;
    if (gVal < 0.22) continue;

    const idx = canopyMeta.length;
    const roll = rand();
    if (s.height > 14.0) {
      tmpColor.copy(cedarCrown).lerp(oliveCrown, rand() * 0.45);
    } else if (s.riverMask > 0.05 && roll > 0.82) {
      tmpColor.copy(roll > 0.92 ? blossomCrown : goldenFruitCrown);
    } else if (roll < 0.46) {
      tmpColor.copy(emeraldCrown).multiplyScalar(0.90 + rand() * 0.22);
    } else if (roll < 0.84) {
      tmpColor.copy(oliveCrown).multiplyScalar(0.90 + rand() * 0.22);
    } else {
      tmpColor.copy(goldenFruitCrown).lerp(oliveCrown, 0.4);
    }
    canopyInst.setColorAt(idx, tmpColor);

    const baseScale = 0.85 + rand() * 0.95;
    const widthSpread = 1.55 + rand() * 0.55;
    const heightCushion = s.height > 12.0 ? 0.82 + rand() * 0.28 : 0.58 + rand() * 0.24;
    canopyMeta.push({
      x: tx,
      y: s.height - 0.20,
      z: tz,
      sx: baseScale * widthSpread,
      sy: baseScale * heightCushion,
      sz: baseScale * (1.50 + rand() * 0.55),
      rotY: rand() * Math.PI * 2,
      seedOffset: -s.riverMask * 24.0 + Math.max(0, s.height - 6.0) * 1.5 + rand() * 24.0,
    });
  }
  canopyInst.count = canopyMeta.length;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;

  // 2. 金色生机微尘（微细柔光）
  const pollenCount = isMobile ? 180 : 320;
  const pollenPos = new Float32Array(pollenCount * 3);
  for (let i = 0; i < pollenCount; i++) {
    const px = (rand() - 0.5) * 260;
    const pz = -140 + rand() * 190;
    const py = Math.max(1.0, sampleGenesis1Terrain(px, pz).height) + 1.5 + rand() * 16.0;
    pollenPos[i * 3] = px;
    pollenPos[i * 3 + 1] = py;
    pollenPos[i * 3 + 2] = pz;
  }
  const pollenGeo = new THREE.BufferGeometry();
  pollenGeo.setAttribute('position', new THREE.BufferAttribute(pollenPos, 3));
  const pollenMat = new THREE.PointsMaterial({
    map: glowDotTex,
    color: palette.gold.clone().lerp(palette.sunCore, 0.5),
    size: 0.65,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const pollenPoints = new THREE.Points(pollenGeo, pollenMat);
  root.add(pollenPoints);
  disposables.push(pollenGeo, pollenMat);

  // 3. 第六日河谷百兽与伊甸圣山台地（暖白羊群与金褐鹿群，加自发光暖调防发蓝；圣山晨金光柱冠冕大地）
  const herdMax = 110;
  const beastGeo = new THREE.CapsuleGeometry(0.16, 0.36, 4, 8);
  beastGeo.rotateZ(Math.PI * 0.5);
  beastGeo.translate(0, 0.22, 0);
  const beastMat = new THREE.MeshBasicMaterial({
    color: palette.snow.clone().lerp(palette.gold, 0.28),
    transparent: true,
    opacity: 0,
  });
  const herdInst = new THREE.InstancedMesh(beastGeo, beastMat, herdMax);
  herdInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(herdInst);
  disposables.push(beastGeo, beastMat);

  const herdZones: Array<[number, number]> = [
    [-22, -10],
    [22, 4],
    [-8, -42],
    [14, -20],
    [42, -24],
  ];
  const herdMeta: Array<{ cx: number; cz: number; r: number; spd: number; ph: number; sc: number }> = [];
  for (let i = 0; i < herdMax; i++) {
    const [zx, zz] = herdZones[i % herdZones.length];
    const ox = zx + (rand() - 0.5) * 14;
    const oz = zz + (rand() - 0.5) * 12;
    const s = sampleGenesis1Terrain(ox, oz);
    if (s.height < 0.8 || s.riverMask > 0.4) continue;
    herdMeta.push({
      cx: ox,
      cz: oz,
      r: 0.9 + rand() * 2.5,
      spd: 0.16 + rand() * 0.14,
      ph: rand() * Math.PI * 2,
      sc: 0.85 + rand() * 0.45,
    });
  }
  herdInst.count = herdMeta.length;

  const texLoader = new THREE.TextureLoader();
  const makeHumanBillboard = (url: string, size: number, hx: number, hz: number) => {
    const tex = texLoader.load(url, () => onTextureReady?.());
    tex.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.PlaneGeometry(size, size);
    g.translate(0, size * 0.5, 0);
    const m = new THREE.MeshBasicMaterial({
      map: tex,
      color: palette.spriteTint.clone(),
      transparent: true,
      alphaTest: 0.06,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(g, m);
    const hy = sampleGenesis1Terrain(hx, hz).height;
    mesh.position.set(hx, hy, hz);
    mesh.visible = false;
    root.add(mesh);
    disposables.push(tex, g, m);
    return { mesh, mat: m, baseY: hy };
  };

  const adam = makeHumanBillboard('/sprites/persons/adam/prime_unfallen_stand.webp', 2.4, 15.2, -22.2);
  const eve = makeHumanBillboard('/sprites/persons/eve/prime_unfallen_stand.webp', 2.25, 16.8, -21.9);

  const sanctuaryHaloGeo = new THREE.CylinderGeometry(4.2, 11.5, 76, 28, 1, true);
  sanctuaryHaloGeo.translate(0, 38, 0);
  const sanctuaryHaloMat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uColCore: { value: palette.sunCore.clone() },
      uColGold: { value: palette.gold.clone() },
    },
    vertexShader: GOD_RAY_VERT,
    fragmentShader: GOD_RAY_FRAG,
  });
  const sanctuaryHaloMesh = new THREE.Mesh(sanctuaryHaloGeo, sanctuaryHaloMat);
  sanctuaryHaloMesh.position.set(16.0, sampleGenesis1Terrain(16.0, -22.0).height - 1.0, -22.0);
  sanctuaryHaloMesh.renderOrder = 8;
  root.add(sanctuaryHaloMesh);
  disposables.push(sanctuaryHaloGeo, sanctuaryHaloMat);

  const seaSky = buildGenesis1SeaSkyLife(palette, isMobile);
  root.add(seaSky.root);

  const dummy = new THREE.Object3D();

  return {
    root,
    triggerWhaleBreach: seaSky.triggerWhaleBreach,
    update: ({
      time,
      dt,
      landProgress,
      floraProgress,
      floraOrigin,
      seaSkyProgress,
      beastsProgress,
      humanityProgress,
      sunUpFactor,
      cameraYaw,
      touchWorld,
      onSplashRipple,
    }) => {
      const waveRadius = Math.pow(Math.max(0, Math.min(1, floraProgress)), 1.12) * 220.0;
      const emerge = THREE.MathUtils.smoothstep(landProgress, 0, 1);

      canopyInst.visible = floraProgress > 0.015 && landProgress > 0.2;
      if (canopyInst.visible) {
        canopyMat.emissiveIntensity = 0.06 + 0.24 * sunUpFactor;
        for (let i = 0; i < canopyMeta.length; i++) {
          const m = canopyMeta[i];
          // 树木滞后于青草地毯约 18m 抽芽，再经历约 48m 波程（约 2.4 秒/棵）由幼苗向上拔高并舒展树冠！
          const d = Math.hypot(m.x - floraOrigin.x, m.z - floraOrigin.y) + m.seedOffset * 0.75 + 18.0;
          const grow = Math.max(0, Math.min(1, (waveRadius - d) / 48.0)) * emerge;
          if (grow <= 0.008) {
            dummy.scale.setScalar(0.0001);
          } else {
            const sproutUp = 1 - Math.pow(1 - Math.min(1, grow * 1.25), 2.4);
            const crownSpread = grow * grow * (3 - 2 * grow);
            const curveDrop = (m.x * m.x + m.z * m.z) * 0.000018;
            const wy = THREE.MathUtils.lerp(-26.0, m.y - (1 - sproutUp) * 0.35, emerge) - curveDrop;
            dummy.position.set(m.x, wy, m.z);
            dummy.rotation.set(0, m.rotY, 0);
            dummy.scale.set(
              m.sx * (0.12 + 0.88 * crownSpread),
              m.sy * sproutUp,
              m.sz * (0.12 + 0.88 * crownSpread),
            );
          }
          dummy.updateMatrix();
          canopyInst.setMatrixAt(i, dummy.matrix);
        }
        canopyInst.instanceMatrix.needsUpdate = true;
      }

      pollenPoints.visible = floraProgress > 0.08;
      if (pollenPoints.visible) {
        pollenMat.opacity = floraProgress * (0.26 + humanityProgress * 0.24);
        const pArr = pollenGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pollenCount; i++) {
          let py = pArr.getY(i) + dt * 0.55;
          if (py > 32) py = 2.5;
          pArr.setY(i, py);
        }
        pArr.needsUpdate = true;
      }

      herdInst.visible = beastsProgress > 0.02 && landProgress > 0.5;
      if (herdInst.visible) {
        beastMat.opacity = beastsProgress * (0.45 + 0.55 * sunUpFactor);
        for (let i = 0; i < herdMeta.length; i++) {
          const h = herdMeta[i];
          const a = time * h.spd + h.ph;
          const bx = h.cx + Math.cos(a) * h.r;
          const bz = h.cz + Math.sin(a * 0.85) * h.r;
          const groundH = sampleGenesis1Terrain(bx, bz).height;
          const curveDrop = (bx * bx + bz * bz) * 0.000018;
          const by = THREE.MathUtils.lerp(-26.0, groundH, emerge) - curveDrop;
          dummy.position.set(bx, by, bz);
          dummy.rotation.set(0, Math.atan2(-Math.cos(a * 0.85), -Math.sin(a)), 0);
          dummy.scale.setScalar(h.sc * beastsProgress);
          dummy.updateMatrix();
          herdInst.setMatrixAt(i, dummy.matrix);
        }
        herdInst.instanceMatrix.needsUpdate = true;
      }

      const showHuman = humanityProgress > 0.01 && landProgress > 0.6;
      adam.mesh.visible = showHuman;
      eve.mesh.visible = showHuman;
      if (showHuman) {
        const lum = Math.max(0.85, 0.45 + 0.65 * sunUpFactor);
        for (const p of [adam, eve]) {
          const curveDrop = (p.mesh.position.x ** 2 + p.mesh.position.z ** 2) * 0.000018;
          p.mesh.position.y = THREE.MathUtils.lerp(-26.0, p.baseY, emerge) - curveDrop;
          p.mesh.rotation.y = cameraYaw;
          p.mat.opacity = humanityProgress;
          p.mat.color.copy(palette.spriteTint).multiplyScalar(lum);
        }
      }

      sanctuaryHaloMesh.visible = showHuman;
      if (sanctuaryHaloMesh.visible) {
        sanctuaryHaloMat.uniforms.uTime.value = time;
        sanctuaryHaloMat.uniforms.uIntensity.value = humanityProgress * 0.85;
      }

      seaSky.update({
        time,
        dt,
        seaSkyProgress,
        beastsProgress,
        touchWorld,
        onSplashRipple,
      });
    },
    dispose: () => {
      seaSky.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
