/**
 * 《创世记》第 1 章 · 第五至六日真实 3D 圣地山海与丰饶伊甸园生态舞台
 *
 * 严格遵循「平阔绿洲伊甸园 · 丰富动植物生态 · 零超前受造时序」：
 * - 第五日（day5_sea_sky, 创 1:20–23）：深海碧湾巨鲸破浪、150 尾银青鱼群、海空雁阵，园中四道清泉游鱼与白鸽、白鹳、雄鹰翔集；
 * - 第六日上（day6_beasts, 创 1:24–25）：平缓翡翠沃野（海拔 32m 平川，彻底告别半山坡！）铺展柔边繁花草茵与四道活水清溪，
 *   10 种圣经佳美果木香木（无花果、石榴、杏花、橄榄、葡萄藤、椰枣棕、乳香、香柏、古橡、芦苇，零荆棘）环抱，
 *   小鹿瞪羚、洁白羊羔与温顺雄狮、金钱豹、棕熊、赤狐、灰狼、鸵鸟及牛羊驼驴和睦食草，24 只彩蝶与流萤飞舞；
 * - 第六日下（day6_humanity / day6_very_good, 创 1:26–31）：未堕落始祖亚当与夏娃安立于伊甸园心清泉百果花茵中央，第六日晨金圣辉普照「甚好」。
 *
 * 100% 继承 tokens.css 令牌，零硬编码色值，所有地景水系与立牌实时贴合真实地形高程。
 */

import * as maplibregl from 'maplibre-gl';
import * as THREE from 'three';
import type { CreationMapPhase } from '../../data/creationChapterSpec';
import {
  buildEdenEcosystemPlacements,
  createEdenSanctuaryGround,
  type EdenSpritePlacement,
} from './CreationEdenSanctuaryBuilder';

export const CREATION_SEA_ANCHOR = { lat: 32.842, lon: 34.968, meterScale: 38 } as const;
/** 实测海拔 32.0m、300m 半径落差仅 4m 的一马平川翡翠河谷绿洲（正中 lushGreen 色带，彻底告别山半坡） */
export const CREATION_LAND_ANCHOR = { lat: 32.81325, lon: 35.10681, meterScale: 18 } as const;

interface GroundedBillboardItem {
  holder: THREE.Group;
  mat: THREE.MeshBasicMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  spec: EdenSpritePlacement;
  baseY: number;
  swayPhase: number;
}

interface WhaleItem {
  holder: THREE.Group;
  tailPivot: THREE.Group;
  rippleRing: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  speed: number;
  phase: number;
  scale: number;
}

interface BirdItem {
  holder: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  cx: number;
  cy: number;
  cz: number;
  rx: number;
  rz: number;
  speed: number;
  phase: number;
}

export interface CreationPrimevalMapRuntime {
  seaScene: THREE.Scene;
  landScene: THREE.Scene;
  setPhase: (phase: CreationMapPhase) => void;
  getPhase: () => CreationMapPhase;
  updateAndRender: (params: {
    map: maplibregl.Map;
    renderer: THREE.WebGLRenderer;
    camera: THREE.Camera;
    projMatrix: THREE.Matrix4;
    elapsedSec: number;
    bearingRad: number;
    zoom: number;
  }) => boolean;
  dispose: () => void;
}

function readTokenThreeColor(varName: string): THREE.Color {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  const c = new THREE.Color();
  if (raw) c.set(raw);
  return c;
}

export function createCreationPrimevalMapStage(
  texLoader: THREE.TextureLoader,
  shadowTex: THREE.CanvasTexture,
  onTextureReady: () => void,
): CreationPrimevalMapRuntime {
  const disposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture> = [];
  const texCache = new Map<string, THREE.Texture>();

  function getSpriteTexture(url: string): THREE.Texture {
    const cached = texCache.get(url);
    if (cached) return cached;
    const tex = texLoader.load(url, onTextureReady);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    texCache.set(url, tex);
    disposables.push(tex);
    return tex;
  }

  const sunCol = readTokenThreeColor('--world-sun');
  const hemiSky = readTokenThreeColor('--world-hemi-sky');
  const hemiGround = readTokenThreeColor('--world-hemi-ground');
  const lushDeep = readTokenThreeColor('--cosmic-earth-lush');
  const lushMid = readTokenThreeColor('--world-riparian-lush');
  const reedGreen = readTokenThreeColor('--world-riparian-reed');
  const waterDeep = readTokenThreeColor('--world-water-deep');
  const waterShallow = readTokenThreeColor('--world-water-shallow');
  const waterCoast = readTokenThreeColor('--world-water-coast');
  const waterFoam = readTokenThreeColor('--world-water-foam');
  const spriteTint = readTokenThreeColor('--world-sprite-tint');
  const birdFeather = readTokenThreeColor('--world-altar-stone').lerp(sunCol, 0.45);
  const goldBeam = readTokenThreeColor('--cosmic-route-gold');
  const blossomRose = readTokenThreeColor('--cosmic-nebula-rose');
  const blossomIvory = readTokenThreeColor('--arch-linen');
  const butterflyCyan = readTokenThreeColor('--cosmic-nebula-cyan');

  let currentPhase: CreationMapPhase = 'off';
  const blend = {
    seaSky: 0,
    beasts: 0,
    humanity: 0,
    veryGood: 0,
  };

  // ── 1. 海洋与天空场景（第五日大鱼、150 尾银青游鱼群与海空飞鸟雁阵） ──
  const seaScene = new THREE.Scene();
  const seaSun = new THREE.DirectionalLight(sunCol, 1.6);
  seaSun.position.set(-70, 140, 80);
  const seaHemi = new THREE.HemisphereLight(hemiSky, waterDeep, 1.05);
  seaScene.add(seaSun, seaHemi);

  const seaRoot = new THREE.Group();
  seaScene.add(seaRoot);

  const whaleBodyMat = new THREE.MeshStandardMaterial({
    color: waterDeep.clone().lerp(waterShallow, 0.36),
    roughness: 0.35,
    metalness: 0.08,
    transparent: true,
    opacity: 0,
  });
  const whaleBellyMat = new THREE.MeshStandardMaterial({
    color: waterFoam.clone(),
    roughness: 0.45,
    transparent: true,
    opacity: 0,
  });
  disposables.push(whaleBodyMat, whaleBellyMat);

  const torsoGeo = new THREE.CapsuleGeometry(0.42, 1.45, 8, 16);
  torsoGeo.rotateZ(Math.PI * 0.5);
  torsoGeo.scale(1.25, 0.78, 0.85);
  const bellyGeo = new THREE.SphereGeometry(0.38, 14, 10);
  bellyGeo.scale(2.1, 0.42, 0.74);
  bellyGeo.translate(0.1, -0.14, 0);
  const finGeo = new THREE.ConeGeometry(0.24, 0.82, 4);
  finGeo.scale(0.35, 1.0, 1.0);
  const flukeGeo = new THREE.ConeGeometry(0.55, 0.65, 4);
  flukeGeo.rotateX(Math.PI * 0.5);
  flukeGeo.scale(1.35, 0.16, 0.85);
  const rippleGeo = new THREE.RingGeometry(0.55, 0.82, 32);
  rippleGeo.rotateX(-Math.PI * 0.5);
  disposables.push(torsoGeo, bellyGeo, finGeo, flukeGeo, rippleGeo);

  const whaleSpecs = [
    { cx: -2.5, cz: -1.8, rx: 8.5, rz: 6.0, speed: 0.28, phase: 0.4, scale: 3.1 },
    { cx: 6.8, cz: 4.2, rx: 7.5, rz: 5.5, speed: 0.23, phase: 2.3, scale: 2.6 },
    { cx: -8.2, cz: 6.2, rx: 6.8, rz: 5.0, speed: 0.31, phase: 4.4, scale: 2.3 },
  ];

  const whales: WhaleItem[] = whaleSpecs.map((ws) => {
    const holder = new THREE.Group();
    const body = new THREE.Mesh(torsoGeo, whaleBodyMat);
    const belly = new THREE.Mesh(bellyGeo, whaleBellyMat);
    const leftFin = new THREE.Mesh(finGeo, whaleBodyMat);
    leftFin.position.set(0.18, -0.08, 0.42);
    leftFin.rotation.set(0.95, 0.2, -0.3);
    const rightFin = new THREE.Mesh(finGeo, whaleBodyMat);
    rightFin.position.set(0.18, -0.08, -0.42);
    rightFin.rotation.set(-0.95, -0.2, -0.3);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(-1.12, 0.02, 0);
    const fluke = new THREE.Mesh(flukeGeo, whaleBodyMat);
    fluke.position.set(-0.32, 0, 0);
    tailPivot.add(fluke);

    holder.add(body, belly, leftFin, rightFin, tailPivot);
    holder.scale.setScalar(ws.scale);
    seaRoot.add(holder);

    const rMat = new THREE.MeshBasicMaterial({
      color: waterFoam.clone(),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    disposables.push(rMat);
    const rippleRing = new THREE.Mesh(rippleGeo, rMat);
    rippleRing.position.y = 0.08;
    seaRoot.add(rippleRing);

    return { holder, tailPivot, rippleRing, ...ws };
  });

  const fishCount = 150;
  const fishGeo = new THREE.ConeGeometry(0.14, 0.62, 5);
  fishGeo.rotateZ(-Math.PI * 0.5);
  fishGeo.scale(1.0, 0.52, 0.32);
  const fishMat = new THREE.MeshStandardMaterial({
    color: waterFoam.clone().lerp(waterShallow, 0.35),
    emissive: waterShallow.clone().multiplyScalar(0.25),
    roughness: 0.25,
    transparent: true,
    opacity: 0,
  });
  const fishInstanced = new THREE.InstancedMesh(fishGeo, fishMat, fishCount);
  seaRoot.add(fishInstanced);
  disposables.push(fishGeo, fishMat);

  const fishSeeds = Array.from({ length: fishCount }, (_, i) => {
    const school = i % 5;
    const schoolCenters: Array<[number, number]> = [
      [-4, 2],
      [8, -6],
      [-12, -9],
      [4, 13],
      [15, 3],
    ];
    const [scx, scz] = schoolCenters[school];
    return {
      scx,
      scz,
      orbitR: 3.2 + (i % 7) * 0.85,
      speed: 0.52 + (school % 3) * 0.12,
      phase: (i * 0.42) % (Math.PI * 2),
      yOffset: 0.06 + (i % 4) * 0.05,
      scale: 0.85 + (i % 5) * 0.18,
    };
  });

  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        0, 0, 0.18,
        0, 0, -0.18,
        0.68, 0.05, -0.06,
      ]),
      3,
    ),
  );
  wingGeo.computeVertexNormals();
  const birdMat = new THREE.MeshBasicMaterial({
    color: birdFeather,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
  });
  disposables.push(wingGeo, birdMat);

  function spawnBirdFlock(
    parent: THREE.Group,
    count: number,
    baseHeight: number,
    radiusSpread: number,
  ): BirdItem[] {
    const list: BirdItem[] = [];
    for (let i = 0; i < count; i++) {
      const holder = new THREE.Group();
      const leftWing = new THREE.Mesh(wingGeo, birdMat);
      const rightWing = new THREE.Mesh(wingGeo, birdMat);
      rightWing.scale.x = -1;
      holder.add(leftWing, rightWing);
      const s = 1.35 + (i % 4) * 0.25;
      holder.scale.setScalar(s);
      parent.add(holder);
      list.push({
        holder,
        leftWing,
        rightWing,
        cx: ((i % 5) - 2) * 3.8,
        cy: baseHeight + (i % 6) * 1.35,
        cz: (Math.floor(i / 5) - 2) * 3.6,
        rx: radiusSpread + (i % 4) * 2.8,
        rz: radiusSpread * 0.78 + (i % 3) * 2.4,
        speed: 0.36 + (i % 5) * 0.055,
        phase: (i * 0.58) % (Math.PI * 2),
      });
    }
    return list;
  }

  const seaBirds = spawnBirdFlock(seaRoot, 34, 8.5, 13.5);

  // ── 2. 平缓绿洲丰饶伊甸园舞台（翡翠草茵 + 四道清泉活水 + 50 株果木香柏 + 39 只飞禽走兽 + 彩蝶游鱼 + 始祖） ──
  const landScene = new THREE.Scene();
  const landSun = new THREE.DirectionalLight(sunCol, 1.65);
  landSun.position.set(-80, 150, 90);
  const landHemi = new THREE.HemisphereLight(hemiSky, hemiGround, 1.02);
  landScene.add(landSun, landHemi);

  const landRoot = new THREE.Group();
  landScene.add(landRoot);

  const sanctuaryGround = createEdenSanctuaryGround({
    sunCol,
    lushDeep,
    lushMid,
    reedGreen,
    waterDeep,
    waterShallow,
    waterCoast,
    waterFoam,
    goldBeam,
    blossomRose,
    blossomIvory,
    butterflyCyan,
  });
  landRoot.add(sanctuaryGround.group);

  const gardenSkyBirds = spawnBirdFlock(landRoot, 26, 12.2, 16.5);

  const billboards: GroundedBillboardItem[] = [];
  const placements = buildEdenEcosystemPlacements();

  placements.forEach((spec, idx) => {
    const tex = getSpriteTexture(spec.url);
    const holder = new THREE.Group();
    holder.position.set(spec.x, 0, spec.z);

    const geo = new THREE.PlaneGeometry(spec.size, spec.size);
    geo.translate(0, spec.size * 0.5, 0);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: spriteTint.clone(),
      transparent: true,
      opacity: 0,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 6;
    holder.add(mesh);

    const shadowWidth =
      spec.category === 'human'
        ? spec.size * 0.36
        : spec.category === 'bird_perched'
          ? spec.size * 0.42
          : spec.size * 0.56;
    const shadowDepth = shadowWidth * 0.46;
    const shGeo = new THREE.PlaneGeometry(shadowWidth, shadowDepth);
    shGeo.rotateX(-Math.PI * 0.5);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const shMesh = new THREE.Mesh(shGeo, shadowMat);
    shMesh.position.y = 0.07;
    shMesh.renderOrder = 4;
    holder.add(shMesh);

    disposables.push(geo, mat, shGeo, shadowMat);
    landRoot.add(holder);
    billboards.push({
      holder,
      mat,
      shadowMat,
      spec,
      baseY: 0,
      swayPhase: idx * 1.19,
    });
  });

  // 草间微光飞虫与晨露流萤（64 粒）
  const insectCount = 64;
  const insectPos = new Float32Array(insectCount * 3);
  const insectSeeds = new Float32Array(insectCount * 2);
  for (let i = 0; i < insectCount; i++) {
    const a = (i / insectCount) * Math.PI * 2;
    const r = 2.6 + (i % 11) * 1.75;
    insectPos[i * 3] = Math.cos(a) * r;
    insectPos[i * 3 + 1] = 0.85 + (i % 5) * 0.44;
    insectPos[i * 3 + 2] = Math.sin(a) * r;
    insectSeeds[i * 2] = 0.78 + (i % 6) * 0.22;
    insectSeeds[i * 2 + 1] = i * 0.73;
  }
  const insectGeo = new THREE.BufferGeometry();
  insectGeo.setAttribute('position', new THREE.BufferAttribute(insectPos, 3));
  const insectMat = new THREE.PointsMaterial({
    color: goldBeam.clone().lerp(sunCol, 0.55),
    size: 4.2,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const insectPoints = new THREE.Points(insectGeo, insectMat);
  insectPoints.renderOrder = 7;
  landRoot.add(insectPoints);
  disposables.push(insectGeo, insectMat);

  // 园心始祖脚下温润晨曦柔光环
  const haloGeo = new THREE.CircleGeometry(4.2, 48);
  haloGeo.rotateX(-Math.PI * 0.5);
  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uHuman: { value: 0 },
      uVeryGood: { value: 0 },
      uGold: { value: goldBeam.clone() },
      uSun: { value: sunCol.clone() },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uHuman;
      uniform float uVeryGood;
      uniform vec3 uGold;
      uniform vec3 uSun;
      varying vec2 vUv;
      void main() {
        float r = length((vUv - 0.5) * 2.0);
        float glow = exp(-r * r * 3.2) * smoothstep(1.0, 0.15, r);
        vec3 col = mix(uGold, uSun, 0.58);
        float alpha = glow * (uHuman * 0.24 + uVeryGood * 0.20);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const humanHaloMesh = new THREE.Mesh(haloGeo, haloMat);
  humanHaloMesh.position.set(-0.15, 0.09, -0.5);
  humanHaloMesh.renderOrder = 5;
  landRoot.add(humanHaloMesh);
  disposables.push(haloGeo, haloMat);

  // 创 1:31「神看着一切所造的都甚好」第六日天际金色圣洁晨辉帷幕
  const beamGeo = new THREE.ConeGeometry(13.5, 32, 32, 1, true);
  beamGeo.translate(0, 16, 0);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uVeryGood: { value: 0 },
      uGold: { value: goldBeam.clone() },
      uSun: { value: sunCol.clone() },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uVeryGood;
      uniform vec3 uGold;
      uniform vec3 uSun;
      varying vec2 vUv;
      void main() {
        float fadeY = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
        float streak = 0.78 + 0.22 * sin(vUv.x * 37.699);
        vec3 col = mix(uGold, uSun, vUv.y);
        float alpha = fadeY * streak * uVeryGood * 0.16;
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const veryGoodBeamMesh = new THREE.Mesh(beamGeo, beamMat);
  veryGoodBeamMesh.position.set(0, 0, 0);
  veryGoodBeamMesh.rotation.z = 0.14;
  veryGoodBeamMesh.renderOrder = 8;
  landRoot.add(veryGoodBeamMesh);
  disposables.push(beamGeo, beamMat);

  let lastTerrainZoom = -1;
  let lastTerrainMs = 0;
  let lastCenterElev = -9999;
  let prevElapsedSec = -1;
  const dummy = new THREE.Object3D();
  const rotXMat = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), Math.PI / 2);

  function updateBirds(list: BirdItem[], t: number): void {
    for (const b of list) {
      const a = b.phase + t * b.speed;
      const x = b.cx + Math.cos(a) * b.rx;
      const z = b.cz + Math.sin(a) * b.rz;
      const y = b.cy + Math.sin(t * 1.4 + b.phase) * 0.65;
      b.holder.position.set(x, y, z);
      const dx = -Math.sin(a) * b.rx;
      const dz = Math.cos(a) * b.rz;
      b.holder.rotation.y = Math.atan2(dx, dz);
      const flap = Math.sin(t * 6.8 + b.phase * 2.3) * 0.52;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    }
  }

  return {
    seaScene,
    landScene,
    setPhase: (phase) => {
      currentPhase = phase;
    },
    getPhase: () => currentPhase,
    updateAndRender: ({ map, renderer, camera, projMatrix, elapsedSec, bearingRad, zoom }) => {
      const tgtSeaSky = currentPhase !== 'off' ? 1 : 0;
      const tgtBeasts =
        currentPhase === 'day6_beasts' ||
        currentPhase === 'day6_humanity' ||
        currentPhase === 'day6_very_good'
          ? 1
          : 0;
      const tgtHuman =
        currentPhase === 'day6_humanity' || currentPhase === 'day6_very_good' ? 1 : 0;
      const tgtVeryGood = currentPhase === 'day6_very_good' ? 1 : 0;

      const dt =
        prevElapsedSec < 0
          ? 0.016
          : Math.min(0.05, Math.max(0.002, elapsedSec - prevElapsedSec));
      prevElapsedSec = elapsedSec;

      const slowApproach = (cur: number, tgt: number, dur: number) => {
        const diff = tgt - cur;
        if (Math.abs(diff) < 0.001) return tgt;
        const stepVal =
          diff * (1 - Math.exp((-dt * 1.9) / dur)) +
          Math.sign(diff) * Math.min(Math.abs(diff), (dt / dur) * 0.55);
        return Math.abs(stepVal) >= Math.abs(diff) ? tgt : cur + stepVal;
      };
      blend.seaSky = slowApproach(blend.seaSky, tgtSeaSky, 2.2);
      blend.beasts = slowApproach(blend.beasts, tgtBeasts, 2.4);
      blend.humanity = slowApproach(blend.humanity, tgtHuman, 2.4);
      blend.veryGood = slowApproach(blend.veryGood, tgtVeryGood, 3.0);

      if (blend.seaSky < 0.008 && currentPhase === 'off') {
        return false;
      }

      // 更新第五日海洋巨鲸、涟漪、游鱼群与飞鸟
      whaleBodyMat.opacity = blend.seaSky * 0.96;
      whaleBellyMat.opacity = blend.seaSky * 0.92;
      fishMat.opacity = blend.seaSky * 0.9;
      birdMat.opacity = blend.seaSky * 0.95;

      for (const w of whales) {
        const a = w.phase + elapsedSec * w.speed;
        const wx = w.cx + Math.cos(a) * w.rx;
        const wz = w.cz + Math.sin(a) * w.rz;
        const bob = Math.sin(elapsedSec * 1.15 + w.phase);
        const wy = bob * 0.42 - 0.08;
        w.holder.position.set(wx, wy, wz);
        const tx = -Math.sin(a) * w.rx;
        const tz = Math.cos(a) * w.rz;
        w.holder.rotation.set(0, Math.atan2(-tz, tx), bob * 0.16);
        w.tailPivot.rotation.z = Math.sin(elapsedSec * 3.4 + w.phase) * 0.32;

        const rippleCycle = (elapsedSec * 0.55 + w.phase * 0.3) % 1;
        w.rippleRing.position.set(wx, 0.08, wz);
        const rScale = w.scale * (1.1 + rippleCycle * 3.2);
        w.rippleRing.scale.setScalar(rScale);
        w.rippleRing.material.opacity = (1 - rippleCycle) * 0.52 * blend.seaSky;
      }

      for (let i = 0; i < fishCount; i++) {
        const f = fishSeeds[i];
        const a = f.phase + elapsedSec * f.speed;
        const fx = f.scx + Math.cos(a) * f.orbitR;
        const fz = f.scz + Math.sin(a * 1.2) * f.orbitR * 0.82;
        const fy = f.yOffset + Math.sin(elapsedSec * 2.8 + f.phase) * 0.06;
        const dx = -Math.sin(a) * f.orbitR;
        const dz = Math.cos(a * 1.2) * f.orbitR * 0.82 * 1.2;
        dummy.position.set(fx, fy, fz);
        dummy.rotation.set(0, Math.atan2(-dz, dx), 0);
        dummy.scale.setScalar(f.scale * blend.seaSky);
        dummy.updateMatrix();
        fishInstanced.setMatrixAt(i, dummy.matrix);
      }
      fishInstanced.instanceMatrix.needsUpdate = true;

      updateBirds(seaBirds, elapsedSec);
      updateBirds(gardenSkyBirds, elapsedSec);

      if (zoom >= 9.6) {
        const seaMerc = maplibregl.MercatorCoordinate.fromLngLat(
          [CREATION_SEA_ANCHOR.lon, CREATION_SEA_ANCHOR.lat],
          0.6,
        );
        const zoomTaper = zoom > 14.0 ? Math.max(0.38, 1 - (zoom - 14.0) * 0.68) : 1.0;
        const seaScale =
          seaMerc.meterInMercatorCoordinateUnits() * CREATION_SEA_ANCHOR.meterScale * zoomTaper;
        const seaMatrix = new THREE.Matrix4()
          .makeTranslation(seaMerc.x, seaMerc.y, seaMerc.z)
          .scale(new THREE.Vector3(seaScale, -seaScale, seaScale))
          .multiply(rotXMat);
        camera.projectionMatrix = projMatrix.clone().multiply(seaMatrix);
        renderer.resetState();
        renderer.render(seaScene, camera);
      }

      // 更新并渲染平阔绿洲上的丰饶伊甸园生态舞台
      if (zoom >= 10.2) {
        const centerElev =
          map.queryTerrainElevation([CREATION_LAND_ANCHOR.lon, CREATION_LAND_ANCHOR.lat]) ?? 0;
        const nowMs = performance.now();
        if (
          Math.abs(zoom - lastTerrainZoom) >= 0.35 ||
          Math.abs(centerElev - lastCenterElev) >= 0.4 ||
          nowMs - lastTerrainMs > 550
        ) {
          lastTerrainZoom = zoom;
          lastCenterElev = centerElev;
          lastTerrainMs = nowMs;
          const cosLat = Math.cos((CREATION_LAND_ANCHOR.lat * Math.PI) / 180);
          const mPerLat = 111320;
          const mPerLon = 111320 * cosLat;
          const ms = CREATION_LAND_ANCHOR.meterScale;
          const getLocalY = (lx: number, lz: number): number => {
            const dLon = (lx * ms) / mPerLon;
            const dLat = -(lz * ms) / mPerLat;
            const ptElev = map.queryTerrainElevation([
              CREATION_LAND_ANCHOR.lon + dLon,
              CREATION_LAND_ANCHOR.lat + dLat,
            ]);
            return ptElev !== null ? (ptElev - centerElev) / ms : 0;
          };

          sanctuaryGround.sampleTerrain(getLocalY);

          for (const bb of billboards) {
            bb.baseY = getLocalY(bb.spec.x, bb.spec.z) + 0.05;
          }
          humanHaloMesh.position.y = getLocalY(-0.15, -0.5) + 0.09;
        }

        sanctuaryGround.update({
          elapsedSec,
          floraVis: blend.seaSky,
          seaSkyVis: blend.seaSky,
          beastsVis: blend.beasts,
          humanVis: blend.humanity,
          veryGoodVis: blend.veryGood,
        });

        for (const bb of billboards) {
          const { category, roamRadius, roamSpeed, bobAmp = 0 } = bb.spec;
          const catVis =
            category === 'tree' || category === 'bird_perched'
              ? blend.seaSky
              : category === 'beast'
                ? blend.beasts
                : blend.humanity;
          bb.holder.visible = catVis > 0.01;
          if (!bb.holder.visible) continue;
          const easeVis = catVis * catVis * (3 - 2 * catVis);
          bb.mat.opacity = easeVis;
          bb.shadowMat.opacity = easeVis * (bobAmp > 0.2 ? 0.25 : 0.46);

          const roamX =
            roamRadius > 0 ? Math.sin(elapsedSec * roamSpeed + bb.swayPhase) * roamRadius : 0;
          const roamZ =
            roamRadius > 0
              ? Math.cos(elapsedSec * roamSpeed * 0.84 + bb.swayPhase) * roamRadius * 0.72
              : 0;
          const flightBob =
            bobAmp > 0 ? Math.abs(Math.sin(elapsedSec * 1.65 + bb.swayPhase)) * bobAmp : 0;
          const windTilt =
            category === 'tree' ? Math.sin(elapsedSec * 0.58 + bb.swayPhase) * 0.02 : 0;

          bb.holder.rotation.set(0, bearingRad, windTilt);
          bb.holder.position.set(bb.spec.x + roamX, bb.baseY + flightBob, bb.spec.z + roamZ);
          const popScale = 0.84 + 0.16 * easeVis;
          bb.holder.scale.setScalar(popScale);
        }

        const posAttr = insectGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < insectCount; i++) {
          const spd = insectSeeds[i * 2];
          const ph = insectSeeds[i * 2 + 1];
          const a = ph + elapsedSec * 0.32 * spd;
          const r = 2.6 + (i % 11) * 1.75;
          posAttr.setXYZ(
            i,
            Math.cos(a) * r,
            1.05 + Math.sin(elapsedSec * 2.1 * spd + ph) * 0.42,
            Math.sin(a) * r,
          );
        }
        posAttr.needsUpdate = true;
        insectMat.opacity = blend.beasts * 0.84;
        insectPoints.visible = blend.beasts > 0.02;

        haloMat.uniforms.uHuman.value = blend.humanity;
        haloMat.uniforms.uVeryGood.value = blend.veryGood;
        humanHaloMesh.visible = blend.humanity > 0.01;

        beamMat.uniforms.uVeryGood.value = blend.veryGood;
        veryGoodBeamMesh.visible = blend.veryGood > 0.01;

        const landMerc = maplibregl.MercatorCoordinate.fromLngLat(
          [CREATION_LAND_ANCHOR.lon, CREATION_LAND_ANCHOR.lat],
          centerElev + 0.18,
        );
        const landScale =
          landMerc.meterInMercatorCoordinateUnits() * CREATION_LAND_ANCHOR.meterScale;
        const landMatrix = new THREE.Matrix4()
          .makeTranslation(landMerc.x, landMerc.y, landMerc.z)
          .scale(new THREE.Vector3(landScale, -landScale, landScale))
          .multiply(rotXMat);
        camera.projectionMatrix = projMatrix.clone().multiply(landMatrix);
        renderer.resetState();
        renderer.render(landScene, camera);
      }

      return true;
    },
    dispose: () => {
      sanctuaryGround.dispose();
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
