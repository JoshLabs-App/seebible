/**
 * 《创世记》第 1 章 · 百里超大陆连绵山脉、大江入海三角洲、峡谷云海与天穹构建器
 */

import * as THREE from 'three';
import {
  GOD_RAY_FRAG,
  GOD_RAY_VERT,
  OCEAN_FRAG,
  OCEAN_VERT,
  SKY_VAULT_FRAG,
  SKY_VAULT_VERT,
  SOLAR_CORONA_FRAG,
  SOLAR_CORONA_VERT,
  SPIRIT_RIBBON_FRAG,
  SPIRIT_RIBBON_VERT,
  STARFIELD_FRAG,
  STARFIELD_VERT,
  TERRAIN_FRAG,
  TERRAIN_VERT,
  VALLEY_CLOUD_FRAG,
  VALLEY_CLOUD_VERT,
} from './genesis1Shaders';

export interface Genesis1Palette {
  abyss: THREE.Color;
  voidBg: THREE.Color;
  atmo: THREE.Color;
  horizon: THREE.Color;
  sunCore: THREE.Color;
  sunCorona: THREE.Color;
  gold: THREE.Color;
  cyan: THREE.Color;
  rose: THREE.Color;
  galaxyCore: THREE.Color;
  galaxyArm: THREE.Color;
  snow: THREE.Color;
  waterDeep: THREE.Color;
  waterShallow: THREE.Color;
  waterCoast: THREE.Color;
  waterFoam: THREE.Color;
  rockDeep: THREE.Color;
  rockBasalt: THREE.Color;
  rockOchre: THREE.Color;
  rockSand: THREE.Color;
  rockCrest: THREE.Color;
  lush: THREE.Color;
  reed: THREE.Color;
  altarStone: THREE.Color;
  spriteTint: THREE.Color;
}

export function readGenesis1PaletteFromTokens(): Genesis1Palette {
  const cs = getComputedStyle(document.documentElement);
  const pick = (name: string): THREE.Color => {
    const raw = cs.getPropertyValue(name).trim();
    const c = new THREE.Color();
    if (raw) c.set(raw);
    return c;
  };
  return {
    abyss: pick('--cosmic-abyss'),
    voidBg: pick('--cosmic-void'),
    atmo: pick('--cosmic-atmo'),
    horizon: pick('--world-sky-horizon'),
    sunCore: pick('--cosmic-sun-core'),
    sunCorona: pick('--cosmic-sun-corona'),
    gold: pick('--cosmic-route-gold'),
    cyan: pick('--cosmic-hud-cyan'),
    rose: pick('--cosmic-nebula-rose'),
    galaxyCore: pick('--cosmic-galaxy-core'),
    galaxyArm: pick('--cosmic-galaxy-arm'),
    snow: pick('--cosmic-earth-snow'),
    waterDeep: pick('--cosmic-earth-deep'),
    waterShallow: pick('--world-water-shallow'),
    waterCoast: pick('--world-water-coast'),
    waterFoam: pick('--world-water-foam'),
    rockDeep: pick('--world-rock-deep'),
    rockBasalt: pick('--world-rock-basalt'),
    rockOchre: pick('--world-rock-ochre'),
    rockSand: pick('--world-rock-sand'),
    rockCrest: pick('--world-rock-crest'),
    lush: pick('--cosmic-earth-lush'),
    reed: pick('--world-riparian-reed'),
    altarStone: pick('--world-altar-stone'),
    spriteTint: pick('--world-sprite-tint'),
  };
}

function hash2D(ix: number, iz: number): number {
  const s = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbmTerrain(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * smoothNoise2D(x * freq, z * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum;
}

function ridgedMountainFbm(x: number, z: number): number {
  let sum = 0;
  let amp = 0.56;
  let freq = 1;
  let weight = 1;
  for (let i = 0; i < 5; i++) {
    const n = 1.0 - Math.abs(smoothNoise2D(x * freq, z * freq) * 2.0 - 1.0);
    const ridge = n * n * weight;
    weight = Math.max(0.2, Math.min(1.0, ridge * 1.8));
    sum += ridge * amp;
    freq *= 2.12;
    amp *= 0.48;
  }
  return sum;
}

/**
 * 680m 跨度超大陆山河与大江三角洲高程采样：
 * - 北境、东境、西境全部向天际延伸为层峦叠嶂的高山脉（最高峰 ~48m），视野中零孤岛断边；
 * - 中央宽阔河谷平原蜿蜒流淌大江与东西两条支流，在南岸冲积展开壮美辫状三角洲；
 * - 南方与西南方为浩瀚深蓝大洋与深水巨鲸海湾。
 */
export function sampleGenesis1Terrain(x: number, z: number): {
  height: number;
  riverMask: number;
} {
  const coastCurve =
    24.0 +
    x * 0.18 +
    Math.sin(x * 0.021) * 28.0 +
    Math.cos(x * 0.052 + 1.1) * 11.0 +
    (fbmTerrain(x * 0.015 + 4.2, z * 0.015 - 1.8, 3) - 0.5) * 34.0;

  const inland = coastCurve - z;

  const bayDist = Math.hypot((x + 48) * 0.8, (z - 46) * 1.0);
  const whaleGulf = -11.0 * Math.exp(-Math.pow(bayDist / 48.0, 1.8));

  const archDist = Math.hypot((x - 78) * 0.75, (z - 58) * 1.1);
  const outerIsles = 8.2 * Math.exp(-Math.pow(archDist / 24.0, 2.0));

  let h = -11.5;
  if (inland > -45) {
    const plainRise = THREE.MathUtils.smoothstep(inland, -22, 36) * 6.8;
    const rollingHills =
      (fbmTerrain(x * 0.024 + 9.1, z * 0.024 + 2.4, 4) - 0.42) *
      9.5 *
      THREE.MathUtils.smoothstep(inland, 4, 58);

    // 三重递进褶皱山脉：中景山系 + 远景雄伟雪峰山链（最高 ~48m）
    const mountainMask = THREE.MathUtils.smoothstep(inland, 30, 145);
    const farRangeMask = THREE.MathUtils.smoothstep(inland, 110, 240);
    const ridgeMain = ridgedMountainFbm(x * 0.012 + 3.7, z * 0.012 - 5.2);
    const ridgeSub = ridgedMountainFbm(x * 0.029 - 8.4, z * 0.029 + 6.1);
    const mountains = mountainMask * (ridgeMain * 34.0 + ridgeSub * 10.5) + farRangeMask * ridgeMain * 18.0;

    // 东西两侧翼环抱山岭，确保左右旋转视野皆有远山延绵
    const wingMountains =
      THREE.MathUtils.smoothstep(Math.abs(x), 75, 220) *
      THREE.MathUtils.smoothstep(inland, -5, 65) *
      ridgeMain *
      24.0;

    h = -6.5 + plainRise + rollingHills + mountains + wingMountains;
  }

  h += whaleGulf + outerIsles;

  // 中央偏东圣山观景台地 (x: 16, z: -22)
  const edenDist = Math.hypot((x - 16) * 0.88, (z + 22) * 0.92);
  if (edenDist < 26) {
    const padBlend = Math.exp(-Math.pow(edenDist / 14.0, 2.4));
    h = THREE.MathUtils.lerp(h, 7.2, padBlend * 0.76);
  }

  // 大江干流、东西支流交汇与壮阔喇叭口入海河湾（彻底消除斜向浅滩网格锯齿）
  let riverMask = 0;
  if (z > -240 && z < coastCurve + 10) {
    const mainCenterX = -5.0 + Math.sin(z * 0.028 + 0.5) * 22.0 + Math.cos(z * 0.013) * 12.0;
    const distMain = Math.abs(x - mainCenterX);
    const estuaryFlare = THREE.MathUtils.smoothstep(z, coastCurve - 32, coastCurve + 4) * 6.5;
    const mainWidth =
      THREE.MathUtils.lerp(2.2, 6.8, THREE.MathUtils.smoothstep(z, -160, coastCurve - 24)) + estuaryFlare;
    riverMask = Math.max(riverMask, Math.exp(-Math.pow(distMain / mainWidth, 2.2)));

    if (z > -125 && z < -4) {
      const joinFade = THREE.MathUtils.smoothstep(z, -4, -18);
      const eastTribX = mainCenterX + Math.max(0, (-6 - z) * 0.54) + Math.sin(z * 0.055) * 5.0 * joinFade;
      const eastW = THREE.MathUtils.lerp(1.8, 3.8, THREE.MathUtils.smoothstep(z, -115, -6));
      riverMask = Math.max(riverMask, Math.exp(-Math.pow(Math.abs(x - eastTribX) / eastW, 2.1)) * joinFade);
    }

    if (z > -145 && z < -12) {
      const joinFade = THREE.MathUtils.smoothstep(z, -12, -26);
      const westTribX = mainCenterX - Math.max(0, (-14 - z) * 0.58) + Math.cos(z * 0.052) * 5.5 * joinFade;
      const westW = THREE.MathUtils.lerp(1.9, 3.8, THREE.MathUtils.smoothstep(z, -135, -14));
      riverMask = Math.max(riverMask, Math.exp(-Math.pow(Math.abs(x - westTribX) / westW, 2.1)) * joinFade);
    }
  }

  if (riverMask > 0.02 && h > 0.05) {
    const valleyCarve = Math.pow(riverMask, 0.54);
    const targetRiverBed = Math.max(0.52, h * 0.25);
    h = THREE.MathUtils.lerp(h, targetRiverBed, valleyCarve * 0.88);
  }

  return { height: h, riverMask: h > 0.02 ? riverMask : 0 };
}

export function createSoftGlowDotTexture(): THREE.CanvasTexture {
  const cs = getComputedStyle(document.documentElement);
  const core = cs.getPropertyValue('--world-tuft-mask').trim();
  const clear = cs.getPropertyValue('--world-tuft-mask-clear').trim();
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  grad.addColorStop(0, core);
  grad.addColorStop(0.42, core);
  grad.addColorStop(1, clear);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export interface Genesis1CosmosStage {
  root: THREE.Group;
  skyMaterial: THREE.ShaderMaterial;
  oceanMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  oceanMaterial: THREE.ShaderMaterial;
  terrainMesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  terrainMaterial: THREE.ShaderMaterial;
  valleyCloudMaterials: THREE.ShaderMaterial[];
  spiritGroup: THREE.Group;
  spiritMaterials: THREE.ShaderMaterial[];
  spiritParticles: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  firstLightGroup: THREE.Group;
  firstLightCoreMat: THREE.ShaderMaterial;
  godRayMaterials: THREE.ShaderMaterial[];
  waterDividePoints: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  starsMaterial: THREE.ShaderMaterial;
  astrolabeGroup: THREE.Group;
  sunMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  sunMaterial: THREE.ShaderMaterial;
  moonMesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  updatePalette: (p: Genesis1Palette) => void;
  dispose: () => void;
}

export function buildGenesis1TerrainAndCosmos(
  palette: Genesis1Palette,
  pixelRatio: number,
  isMobile: boolean,
): Genesis1CosmosStage {
  const disposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture> = [];
  const root = new THREE.Group();
  const glowDotTex = createSoftGlowDotTexture();
  disposables.push(glowDotTex);

  // 1. 960m 天穹大气与银河球壳
  const skyGeo = new THREE.SphereGeometry(920, 64, 40);
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSpirit: { value: 1 },
      uFirstLight: { value: 0 },
      uDayNightSplit: { value: 0 },
      uFirmament: { value: 0 },
      uCosmos: { value: 0 },
      uHarmony: { value: 0 },
      uLightDir: { value: new THREE.Vector3(-0.55, 0.46, -0.69).normalize() },
      uSunDir: { value: new THREE.Vector3(0.4, 0.35, -0.84).normalize() },
      uMoonDir: { value: new THREE.Vector3(-0.4, -0.35, 0.84).normalize() },
      uColAbyss: { value: palette.abyss.clone() },
      uColVoid: { value: palette.voidBg.clone() },
      uColAtmo: { value: palette.atmo.clone() },
      uColHorizon: { value: palette.horizon.clone() },
      uColSunCore: { value: palette.sunCore.clone() },
      uColSunCorona: { value: palette.sunCorona.clone() },
      uColGold: { value: palette.gold.clone() },
      uColCyan: { value: palette.cyan.clone() },
      uColRose: { value: palette.rose.clone() },
      uColGalaxyCore: { value: palette.galaxyCore.clone() },
      uColGalaxyArm: { value: palette.galaxyArm.clone() },
      uColSnow: { value: palette.snow.clone() },
    },
    vertexShader: SKY_VAULT_VERT,
    fragmentShader: SKY_VAULT_FRAG,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMaterial);
  skyMesh.renderOrder = -10;
  root.add(skyMesh);
  disposables.push(skyGeo, skyMaterial);

  // 2. 680x680 超大陆连绵山河高精网格（280x280 细分 = 78,400 顶点）
  const terrainSegs = isMobile ? 216 : 284;
  const terrainGeo = new THREE.PlaneGeometry(680, 680, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI * 0.5);
  const tPos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const riverAttr = new Float32Array(tPos.count);
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const s = sampleGenesis1Terrain(x, z);
    tPos.setY(i, s.height);
    riverAttr[i] = s.riverMask;
  }
  terrainGeo.setAttribute('aRiverMask', new THREE.BufferAttribute(riverAttr, 1));
  terrainGeo.computeVertexNormals();

  const terrainMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uLandProgress: { value: 0 },
      uFloraProgress: { value: 0 },
      uFloraOrigin: { value: new THREE.Vector2(0, 8) },
      uCosmos: { value: 0 },
      uHarmony: { value: 0 },
      uLightDir: { value: new THREE.Vector3(-0.55, 0.46, -0.69).normalize() },
      uSunDir: { value: new THREE.Vector3(0.4, 0.35, -0.84).normalize() },
      uMoonDir: { value: new THREE.Vector3(-0.4, -0.35, 0.84).normalize() },
      uColRockDeep: { value: palette.rockDeep.clone() },
      uColRockBasalt: { value: palette.rockBasalt.clone() },
      uColRockOchre: { value: palette.rockOchre.clone() },
      uColRockSand: { value: palette.rockSand.clone() },
      uColRockCrest: { value: palette.rockCrest.clone() },
      uColLush: { value: palette.lush.clone() },
      uColReed: { value: palette.reed.clone() },
      uColWaterDeep: { value: palette.waterDeep.clone() },
      uColWaterShallow: { value: palette.waterShallow.clone() },
      uColWaterCoast: { value: palette.waterCoast.clone() },
      uColWaterFoam: { value: palette.waterFoam.clone() },
      uColAtmo: { value: palette.atmo.clone() },
      uColHorizon: { value: palette.horizon.clone() },
      uColSunCorona: { value: palette.sunCorona.clone() },
      uColGold: { value: palette.gold.clone() },
      uColRose: { value: palette.rose.clone() },
      uColSnow: { value: palette.snow.clone() },
    },
    vertexShader: TERRAIN_VERT,
    fragmentShader: TERRAIN_FRAG,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMaterial);
  root.add(terrainMesh);
  disposables.push(terrainGeo, terrainMaterial);

  // 2b. 高山峡谷薄纱云海层（水平 FBM 流云带穿过半山腰，彻底告别圆点雾球）
  const valleyCloudMaterials: THREE.ShaderMaterial[] = [];
  const cloudHeights = [19.5, 29.0];
  for (let i = 0; i < cloudHeights.length; i++) {
    const cg = new THREE.PlaneGeometry(540, 420, 24, 24);
    cg.rotateX(-Math.PI * 0.5);
    const cm = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: i * 17.0 },
        uOpacity: { value: 0 },
        uColSnow: { value: palette.snow.clone() },
        uColGold: { value: palette.gold.clone() },
        uWarmth: { value: 0.25 },
      },
      vertexShader: VALLEY_CLOUD_VERT,
      fragmentShader: VALLEY_CLOUD_FRAG,
    });
    const cMesh = new THREE.Mesh(cg, cm);
    cMesh.position.set(0, cloudHeights[i], -125);
    cMesh.visible = false;
    cMesh.renderOrder = 4;
    root.add(cMesh);
    valleyCloudMaterials.push(cm);
    disposables.push(cg, cm);
  }

  // 3. 1500x1500 无垠大洋
  const oceanSegs = isMobile ? 156 : 204;
  const oceanGeo = new THREE.PlaneGeometry(1500, 1500, oceanSegs, oceanSegs);
  oceanGeo.rotateX(-Math.PI * 0.5);
  const oPos = oceanGeo.attributes.position as THREE.BufferAttribute;
  const oTerrainAttr = new Float32Array(oPos.count);
  for (let i = 0; i < oPos.count; i++) {
    const ox = oPos.getX(i);
    const oz = oPos.getZ(i);
    oTerrainAttr[i] = Math.abs(ox) < 336 && Math.abs(oz) < 336 ? sampleGenesis1Terrain(ox, oz).height : -28.0;
  }
  oceanGeo.setAttribute('aTerrainHeight', new THREE.BufferAttribute(oTerrainAttr, 1));

  const emptyRipples = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0));
  const oceanMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uSpirit: { value: 1 },
      uFirstLight: { value: 0 },
      uDayNightSplit: { value: 0 },
      uFirmament: { value: 0 },
      uLandProgress: { value: 0 },
      uCosmos: { value: 0 },
      uHarmony: { value: 0 },
      uRipples: { value: emptyRipples },
      uSpiritLocus: { value: new THREE.Vector3(0, 2.5, 22) },
      uLightDir: { value: new THREE.Vector3(-0.55, 0.46, -0.69).normalize() },
      uSunDir: { value: new THREE.Vector3(0.4, 0.35, -0.84).normalize() },
      uMoonDir: { value: new THREE.Vector3(-0.4, -0.35, 0.84).normalize() },
      uColAbyss: { value: palette.abyss.clone() },
      uColDeep: { value: palette.waterDeep.clone() },
      uColShallow: { value: palette.waterShallow.clone() },
      uColCoast: { value: palette.waterCoast.clone() },
      uColFoam: { value: palette.waterFoam.clone() },
      uColAtmo: { value: palette.atmo.clone() },
      uColHorizon: { value: palette.horizon.clone() },
      uColSunCore: { value: palette.sunCore.clone() },
      uColSunCorona: { value: palette.sunCorona.clone() },
      uColGold: { value: palette.gold.clone() },
      uColCyan: { value: palette.cyan.clone() },
      uColSnow: { value: palette.snow.clone() },
    },
    vertexShader: OCEAN_VERT,
    fragmentShader: OCEAN_FRAG,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMaterial);
  oceanMesh.renderOrder = 2;
  root.add(oceanMesh);
  disposables.push(oceanGeo, oceanMaterial);

  // 4. 圣灵幽微气韵丝带与远水星芒（严控亮度与景深距离，绝不遮挡镜头或冲白太初深渊）
  const spiritGroup = new THREE.Group();
  const spiritMaterials: THREE.ShaderMaterial[] = [];
  for (let r = 0; r < 3; r++) {
    const ribGeo = new THREE.PlaneGeometry(72, 6.5, 64, 10);
    const ribMat = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uSpirit: { value: 1 },
        uRibbonIndex: { value: r },
        uTouchWorld: { value: new THREE.Vector3() },
        uTouchActive: { value: 0 },
        uColCyan: { value: palette.cyan.clone() },
        uColGold: { value: palette.gold.clone() },
        uColCore: { value: palette.sunCore.clone() },
      },
      vertexShader: SPIRIT_RIBBON_VERT,
      fragmentShader: SPIRIT_RIBBON_FRAG,
    });
    const ribMesh = new THREE.Mesh(ribGeo, ribMat);
    ribMesh.position.set(0, 3.2 + r * 1.4, 2 + (r - 1) * 9);
    ribMesh.rotation.y = (r - 1) * 0.34;
    ribMesh.renderOrder = 6;
    spiritGroup.add(ribMesh);
    spiritMaterials.push(ribMat);
    disposables.push(ribGeo, ribMat);
  }

  const spCount = isMobile ? 160 : 240;
  const spPos = new Float32Array(spCount * 3);
  for (let i = 0; i < spCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = 4 + Math.pow(Math.random(), 0.8) * 38;
    spPos[i * 3] = Math.cos(a) * rad;
    spPos[i * 3 + 1] = 0.6 + Math.random() * 4.8;
    spPos[i * 3 + 2] = 4 + Math.sin(a) * rad * 0.75;
  }
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  const spMat = new THREE.PointsMaterial({
    map: glowDotTex,
    color: palette.cyan.clone().lerp(palette.gold, 0.35),
    size: 0.24,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const spiritParticles = new THREE.Points(spGeo, spMat);
  spiritParticles.renderOrder = 7;
  spiritGroup.add(spiritParticles);
  root.add(spiritGroup);
  disposables.push(spGeo, spMat);

  // 5. 第一日太初圣光体积光束
  const firstLightGroup = new THREE.Group();
  const coreGeo = new THREE.PlaneGeometry(140, 140);
  const firstLightCoreMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uColCore: { value: palette.sunCore.clone() },
      uColCorona: { value: palette.gold.clone() },
      uColGold: { value: palette.gold.clone() },
    },
    vertexShader: SOLAR_CORONA_VERT,
    fragmentShader: SOLAR_CORONA_FRAG,
  });
  const coreMesh = new THREE.Mesh(coreGeo, firstLightCoreMat);
  coreMesh.position.set(-165, 130, -220);
  firstLightGroup.add(coreMesh);
  disposables.push(coreGeo, firstLightCoreMat);

  const godRayMaterials: THREE.ShaderMaterial[] = [];
  const rayConeGeo = new THREE.CylinderGeometry(4.0, 34.0, 260, 18, 1, true);
  disposables.push(rayConeGeo);
  for (let i = 0; i < 9; i++) {
    const rayMat = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uColCore: { value: palette.sunCore.clone() },
        uColGold: { value: palette.gold.clone() },
      },
      vertexShader: GOD_RAY_VERT,
      fragmentShader: GOD_RAY_FRAG,
    });
    const cone = new THREE.Mesh(rayConeGeo, rayMat);
    const spreadX = (i - 4) * 20.0;
    const spreadZ = ((i % 3) - 1) * 20.0;
    cone.position.set(-68 + spreadX * 0.65, 62, -85 + spreadZ * 0.65);
    cone.rotation.z = -0.52 - (i - 4) * 0.045;
    cone.rotation.x = 0.36 + ((i % 3) - 1) * 0.04;
    cone.renderOrder = 5;
    firstLightGroup.add(cone);
    godRayMaterials.push(rayMat);
    disposables.push(rayMat);
  }
  root.add(firstLightGroup);

  // 6. 第二日水汽升腾微粒幕
  const wdCount = isMobile ? 1200 : 2000;
  const wdPos = new Float32Array(wdCount * 3);
  for (let i = 0; i < wdCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = 10 + Math.random() * 210;
    wdPos[i * 3] = Math.cos(a) * rad;
    wdPos[i * 3 + 1] = Math.random() * 85;
    wdPos[i * 3 + 2] = Math.sin(a) * rad;
  }
  const wdGeo = new THREE.BufferGeometry();
  wdGeo.setAttribute('position', new THREE.BufferAttribute(wdPos, 3));
  const wdMat = new THREE.PointsMaterial({
    map: glowDotTex,
    color: palette.snow.clone().lerp(palette.atmo, 0.35),
    size: 1.05,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const waterDividePoints = new THREE.Points(wdGeo, wdMat);
  waterDividePoints.renderOrder = 6;
  root.add(waterDividePoints);
  disposables.push(wdGeo, wdMat);

  // 7. 第四日繁星、节令黄道环、太阳与明月
  const starCount = isMobile ? 4200 : 6400;
  const starPos = new Float32Array(starCount * 3);
  const starSize = new Float32Array(starCount);
  const starPhase = new Float32Array(starCount);
  const starTemp = new Float32Array(starCount);
  const galNormal = new THREE.Vector3(0.32, 0.68, 0.65).normalize();
  const tmpDir = new THREE.Vector3();

  for (let i = 0; i < starCount; i++) {
    const inBand = i < starCount * 0.62;
    let u = Math.random() * 2 - 1;
    const theta = Math.random() * Math.PI * 2;
    if (inBand) u = (Math.random() - 0.5) * 0.36;
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    tmpDir.set(s * Math.cos(theta), u, s * Math.sin(theta));
    if (inBand) tmpDir.addScaledVector(galNormal, -tmpDir.dot(galNormal) * 0.78).normalize();
    if (tmpDir.y < -0.05) tmpDir.y = Math.abs(tmpDir.y) * 0.7 + 0.02;
    tmpDir.normalize().multiplyScalar(810);

    starPos[i * 3] = tmpDir.x;
    starPos[i * 3 + 1] = tmpDir.y;
    starPos[i * 3 + 2] = tmpDir.z;
    const brightRoll = Math.random();
    starSize[i] = brightRoll > 0.985 ? 5.2 : brightRoll > 0.92 ? 3.1 : 1.1 + brightRoll * 1.4;
    starPhase[i] = Math.random() * Math.PI * 2;
    starTemp[i] = Math.random();
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhase, 1));
  starGeo.setAttribute('aTemp', new THREE.BufferAttribute(starTemp, 1));

  const starsMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uCosmos: { value: 0 },
      uNightVisibility: { value: 1 },
      uPixelRatio: { value: pixelRatio },
      uColWarm: { value: palette.gold.clone() },
      uColCore: { value: palette.sunCore.clone() },
      uColCool: { value: palette.galaxyArm.clone() },
    },
    vertexShader: STARFIELD_VERT,
    fragmentShader: STARFIELD_FRAG,
  });
  const starPoints = new THREE.Points(starGeo, starsMaterial);
  starPoints.renderOrder = -8;
  root.add(starPoints);
  disposables.push(starGeo, starsMaterial);

  const astrolabeGroup = new THREE.Group();
  const ringRadii = [560, 620];
  for (let i = 0; i < ringRadii.length; i++) {
    const rGeo = new THREE.TorusGeometry(ringRadii[i], 0.45, 8, 160);
    const rMat = new THREE.MeshBasicMaterial({
      color: i === 0 ? palette.gold.clone() : palette.galaxyArm.clone(),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rMesh = new THREE.Mesh(rGeo, rMat);
    rMesh.rotation.x = i === 0 ? 1.12 : 0.86;
    rMesh.rotation.y = i === 0 ? 0.28 : -0.44;
    astrolabeGroup.add(rMesh);
    disposables.push(rGeo, rMat);
  }
  root.add(astrolabeGroup);

  const sunGeo = new THREE.PlaneGeometry(155, 155);
  const sunMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uColCore: { value: palette.sunCore.clone() },
      uColCorona: { value: palette.sunCorona.clone() },
      uColGold: { value: palette.gold.clone() },
    },
    vertexShader: SOLAR_CORONA_VERT,
    fragmentShader: SOLAR_CORONA_FRAG,
  });
  const sunMesh = new THREE.Mesh(sunGeo, sunMaterial);
  sunMesh.renderOrder = -5;
  root.add(sunMesh);
  disposables.push(sunGeo, sunMaterial);

  const moonCanvas = document.createElement('canvas');
  moonCanvas.width = 256;
  moonCanvas.height = 128;
  const mctx = moonCanvas.getContext('2d')!;
  const snowCss = getComputedStyle(document.documentElement).getPropertyValue('--cosmic-earth-snow').trim();
  const stoneCss = getComputedStyle(document.documentElement).getPropertyValue('--world-altar-stone').trim();
  mctx.fillStyle = snowCss;
  mctx.fillRect(0, 0, 256, 128);
  mctx.fillStyle = stoneCss;
  for (let c = 0; c < 42; c++) {
    mctx.globalAlpha = 0.14 + (c % 5) * 0.06;
    mctx.beginPath();
    mctx.arc(((c * 67) % 240) + 8, ((c * 43) % 108) + 10, 4 + (c % 16), 0, Math.PI * 2);
    mctx.fill();
  }
  const moonTex = new THREE.CanvasTexture(moonCanvas);
  moonTex.colorSpace = THREE.SRGBColorSpace;
  const moonGeo = new THREE.SphereGeometry(15.5, 32, 24);
  const moonMat = new THREE.MeshStandardMaterial({
    map: moonTex,
    emissive: palette.snow.clone(),
    emissiveMap: moonTex,
    emissiveIntensity: 0.65,
    roughness: 0.85,
    transparent: true,
    opacity: 0,
  });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.renderOrder = -5;
  root.add(moonMesh);
  disposables.push(moonTex, moonGeo, moonMat);

  return {
    root,
    skyMaterial,
    oceanMesh,
    oceanMaterial,
    terrainMesh,
    terrainMaterial,
    valleyCloudMaterials,
    spiritGroup,
    spiritMaterials,
    spiritParticles,
    firstLightGroup,
    firstLightCoreMat,
    godRayMaterials,
    waterDividePoints,
    starsMaterial,
    astrolabeGroup,
    sunMesh,
    sunMaterial,
    moonMesh,
    updatePalette: (p: Genesis1Palette) => {
      skyMaterial.uniforms.uColAbyss.value.copy(p.abyss);
      skyMaterial.uniforms.uColVoid.value.copy(p.voidBg);
      skyMaterial.uniforms.uColAtmo.value.copy(p.atmo);
      skyMaterial.uniforms.uColHorizon.value.copy(p.horizon);
      oceanMaterial.uniforms.uColDeep.value.copy(p.waterDeep);
      oceanMaterial.uniforms.uColShallow.value.copy(p.waterShallow);
      oceanMaterial.uniforms.uColCoast.value.copy(p.waterCoast);
      oceanMaterial.uniforms.uColFoam.value.copy(p.waterFoam);
      terrainMaterial.uniforms.uColRockDeep.value.copy(p.rockDeep);
      terrainMaterial.uniforms.uColRockBasalt.value.copy(p.rockBasalt);
      terrainMaterial.uniforms.uColRockOchre.value.copy(p.rockOchre);
      terrainMaterial.uniforms.uColRockSand.value.copy(p.rockSand);
      terrainMaterial.uniforms.uColLush.value.copy(p.lush);
      terrainMaterial.uniforms.uColReed.value.copy(p.reed);
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
