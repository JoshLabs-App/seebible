/**
 * 《创世记》第 2 章 · 伊甸园原生态舞台
 *
 * 在同一片真实 30m 高程山谷上按「所得即所见」分幕显现（严格守受造时序）：
 * - eden_rest（2:1–3）：第七日安息，大地安静，柔和金辉；
 * - eden_mist_man（2:4–7）：野地还没有草木，雾气从地上腾，亚当被造出现；
 * - eden_garden（2:8–9）：伊甸园果树成林，生命树与分别善恶树立在园中；
 * - eden_rivers（2:10–14）：一河出伊甸分为四道，滋润园子；
 * - eden_command（2:15–17）：修理看守，分别善恶树前显出警戒光；
 * - eden_animals（2:18–20）：野地走兽与空中飞鸟到人面前，一一命名；
 * - eden_woman（2:21–23）：取肋造女人，领到那人跟前；
 * - eden_one_flesh（2:24–25）：二人成为一体，圣洁金辉。
 *
 * 伊甸位置经文未能确指：创 2–7 隐去全部底图，只在纯色地面上展示（D-339），不宣称任何真实坐标。
 * 100% 继承 tokens.css 令牌，所有立牌实时贴合真实 30m 地形海拔。
 */

import * as maplibregl from 'maplibre-gl';
import * as THREE from 'three';
import type { EdenMapPhase } from '../../data/edenChapterSpec';

export const EDEN_GARDEN_ANCHOR = { lat: 32.812, lon: 34.986, meterScale: 20 } as const;

type EdenWeightKey =
  | 'rest'
  | 'trees'
  | 'special'
  | 'rivers'
  | 'adam'
  | 'eve'
  | 'adam_fig'
  | 'eve_fig'
  | 'adam_skins'
  | 'eve_skins'
  | 'animals'
  | 'command'
  | 'glory'
  | 'cherub'
  | 'mist';

interface EdenBillboard {
  holder: THREE.Group;
  mat: THREE.MeshBasicMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  x: number;
  z: number;
  baseY: number;
  weight: EdenWeightKey;
  swayPhase: number;
  roam: boolean;
}

export interface EdenGardenMapRuntime {
  scene: THREE.Scene;
  setPhase: (phase: EdenMapPhase) => void;
  getPhase: () => EdenMapPhase;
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

const ALL_KEYS: readonly EdenWeightKey[] = [
  'rest',
  'trees',
  'special',
  'rivers',
  'adam',
  'eve',
  'adam_fig',
  'eve_fig',
  'adam_skins',
  'eve_skins',
  'animals',
  'command',
  'glory',
  'cherub',
  'mist',
];

/** 每一幕看得见什么：只按经文记载，不提前出现后面才有的东西 */
function targetsForPhase(phase: EdenMapPhase): Record<EdenWeightKey, number> {
  const t: Record<EdenWeightKey, number> = {
    rest: 0,
    trees: 0,
    special: 0,
    rivers: 0,
    adam: 0,
    eve: 0,
    adam_fig: 0,
    eve_fig: 0,
    adam_skins: 0,
    eve_skins: 0,
    animals: 0,
    command: 0,
    glory: 0,
    cherub: 0,
    mist: 0,
  };
  switch (phase) {
    case 'eden_rest':
      t.rest = 1;
      // 2:1–3 承第一章造齐万物；2:4–6 才转入「野地还没有草木」
      t.trees = 0.35;
      break;
    case 'eden_mist_man':
      t.mist = 1;
      t.adam = 1;
      break;
    case 'eden_garden':
      t.trees = 1;
      t.special = 1;
      t.adam = 1;
      break;
    case 'eden_rivers':
      t.trees = 1;
      t.special = 1;
      t.rivers = 1;
      t.adam = 1;
      break;
    case 'eden_command':
      t.trees = 1;
      t.special = 1;
      t.rivers = 1;
      t.adam = 1;
      t.command = 1;
      break;
    case 'eden_animals':
      t.trees = 1;
      t.special = 1;
      t.rivers = 1;
      t.adam = 1;
      t.animals = 1;
      break;
    case 'eden_woman':
      t.trees = 1;
      t.special = 1;
      t.rivers = 1;
      t.adam = 1;
      t.eve = 1;
      break;
    case 'eden_one_flesh':
      t.trees = 1;
      t.special = 1;
      t.rivers = 1;
      t.adam = 1;
      t.eve = 1;
      t.glory = 1;
      break;
    case 'eden_fall_tempt':
      // 3:1–7 仍在园中，二人尚未堕落的样子
      t.trees = 1;
      t.special = 1;
      t.rivers = 1;
      t.adam = 1;
      t.eve = 1;
      break;
    case 'eden_fall_hide':
      // 3:8–19 二人已用无花果树叶编作裙子（3:7）
      t.trees = 1;
      t.special = 1;
      t.rivers = 1;
      t.adam_fig = 1;
      t.eve_fig = 1;
      break;
    case 'eden_fall_skins':
      // 3:20–24 神用皮子作衣服给他们穿（3:21）
      t.trees = 1;
      t.special = 1;
      t.rivers = 1;
      t.adam_skins = 1;
      t.eve_skins = 1;
      // 3:24 在伊甸园的东边安设基路伯和四面转动发火焰的剑（B 布局东在右）
      t.cherub = 1;
      break;
    case 'eden_outside':
      // 创 4–7：园外空地，什么伊甸景物都不摆
      break;
    default:
      break;
  }
  return t;
}

export function createEdenGardenMapStage(
  texLoader: THREE.TextureLoader,
  shadowTex: THREE.Texture,
  onTextureReady: () => void,
): EdenGardenMapRuntime {
  const disposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture> = [];

  const sunCol = readTokenThreeColor('--world-sun');
  const hemiSky = readTokenThreeColor('--world-hemi-sky');
  const hemiGround = readTokenThreeColor('--world-hemi-ground');
  const waterDeep = readTokenThreeColor('--world-water-deep');
  const waterShallow = readTokenThreeColor('--world-water-shallow');
  const waterFoam = readTokenThreeColor('--world-water-foam');
  const spriteTint = readTokenThreeColor('--world-sprite-tint');
  const goldBeam = readTokenThreeColor('--cosmic-route-gold');
  const riparianLush = readTokenThreeColor('--world-riparian-lush');

  let currentPhase: EdenMapPhase = 'off';
  const blend = Object.fromEntries(ALL_KEYS.map((k) => [k, 0])) as Record<EdenWeightKey, number>;

  // ── 场景与光照 ──
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(sunCol, 1.62);
  sun.position.set(-76, 148, 86);
  const hemi = new THREE.HemisphereLight(hemiSky, hemiGround, 0.98);
  scene.add(sun, hemi);
  const root = new THREE.Group();
  scene.add(root);

  const billboards: EdenBillboard[] = [];

  function addSpriteBillboard(
    url: string,
    w: number,
    h: number,
    x: number,
    z: number,
    weight: EdenWeightKey,
    idx: number,
    roam = false,
  ): void {
    const tex = texLoader.load(url, onTextureReady);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    disposables.push(tex);

    const holder = new THREE.Group();
    holder.position.set(x, 0, z);

    const geo = new THREE.PlaneGeometry(w, h);
    geo.translate(0, h * 0.5, 0);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: spriteTint.clone(),
      transparent: true,
      opacity: 0,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    holder.add(mesh);

    const shGeo = new THREE.PlaneGeometry(w * 0.66, w * 0.3);
    shGeo.rotateX(-Math.PI * 0.5);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const shMesh = new THREE.Mesh(shGeo, shadowMat);
    shMesh.position.y = 0.06;
    holder.add(shMesh);

    disposables.push(geo, mat, shGeo, shadowMat);
    root.add(holder);
    billboards.push({ holder, mat, shadowMat, x, z, baseY: 0, weight, swayPhase: idx * 1.17, roam });
  }

  // ── 园中果树（2:8–9 各样的树） ──
  const treeSpots: Array<[string, number, number, number]> = [
    ['/sprites/flora/fig_tree.webp', -10.5, -7.0, 8.4],
    ['/sprites/flora/olive_tree.webp', 10.5, -9.5, 8.6],
    ['/sprites/flora/pomegranate.webp', -14.5, -2.0, 7.8],
    ['/sprites/flora/almond.webp', 14.0, 5.0, 8.2],
    ['/sprites/flora/date_palm.webp', -5.6, -10.0, 8.8],
    ['/sprites/flora/fig_tree.webp', 6.2, -9.6, 8.0],
    ['/sprites/flora/olive_tree.webp', -13.8, -6.2, 7.6],
    ['/sprites/flora/pomegranate.webp', 13.6, -7.0, 7.8],
    ['/sprites/sacred_oak.webp', 0.4, -14.5, 8.6],
  ];
  treeSpots.forEach(([url, x, z, sz], i) => addSpriteBillboard(url, sz * 1.05, sz, x, z, 'trees', i));

  // ── 园当中：生命树（左）与分别善恶树（右），2:9 ──
  addSpriteBillboard('/sprites/sacred_oak.webp', 9.2, 8.8, -2.6, -2.4, 'special', 201);
  addSpriteBillboard('/sprites/sacred_oak.webp', 9.2, 8.8, 2.6, -2.6, 'special', 202);

  // ── 野地走兽与空中飞鸟（2:19–20 带到人面前命名） ──
  const animalSpots: Array<[string, number, number, number, number, boolean]> = [
    ['/sprites/fauna/lion.webp', 3.4, 2.7, 6.4, -4.6, true],
    ['/sprites/fauna/gazelle.webp', 2.8, 2.3, 7.8, -0.6, true],
    ['/sprites/fauna/bear.webp', 3.2, 2.6, -6.9, -4.0, true],
    ['/sprites/fauna/fox.webp', 2.4, 2.0, -7.9, 1.2, true],
    ['/sprites/fauna/eagle.webp', 2.5, 2.0, 3.8, -7.2, false],
    ['/sprites/fauna/dove.webp', 1.7, 1.4, -3.8, -7.4, false],
    ['/sprites/fauna/raven.webp', 1.6, 1.35, 0.8, -8.2, false],
  ];
  animalSpots.forEach(([url, w, h, x, z, roam], i) =>
    addSpriteBillboard(url, w, h, x, z, 'animals', 301 + i, roam),
  );

  // ── 亚当与夏娃（2:7 / 2:22） ──
  addSpriteBillboard('/sprites/persons/adam/prime_unfallen_stand.webp', 7.2, 9.2, -1.45, 2.6, 'adam', 401);
  addSpriteBillboard('/sprites/persons/eve/prime_unfallen_stand.webp', 6.6, 8.4, 1.45, 2.75, 'eve', 402);
  // ── 创 3 的换装（3:7 无花果树叶、3:21 皮衣），站位与上面相同 ──
  addSpriteBillboard('/sprites/persons/adam/prime_fig_leaves_stand.webp', 7.2, 9.2, -1.45, 2.6, 'adam_fig', 403);
  addSpriteBillboard('/sprites/persons/eve/prime_fig_leaves_stand.webp', 6.6, 8.4, 1.45, 2.75, 'eve_fig', 406);
  addSpriteBillboard('/sprites/persons/adam/prime_skins_stand.webp', 7.2, 9.2, -1.45, 2.6, 'adam_skins', 404);
  addSpriteBillboard('/sprites/persons/eve/prime_skins_stand.webp', 6.6, 8.4, 1.45, 2.75, 'eve_skins', 405);
  // ── 东门基路伯与火焰剑（3:24），只在逐出一幕出现 ──
  addSpriteBillboard('/sprites/sacred/cherub_east_gate.webp', 11, 11, 10.5, 6, 'cherub', 501);

  // ── 光晕 / 光环材质工厂（安息、荣耀、生命树、善恶树、女人） ──
  function makeRadialGlow(radius: number, colorA: THREE.Color, colorB: THREE.Color): {
    mesh: THREE.Mesh;
    mat: THREE.ShaderMaterial;
  } {
    const geo = new THREE.CircleGeometry(radius, 48);
    geo.rotateX(-Math.PI * 0.5);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uVal: { value: 0 },
        uColorA: { value: colorA.clone() },
        uColorB: { value: colorB.clone() },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uVal;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying vec2 vUv;
        void main() {
          float r = length((vUv - 0.5) * 2.0);
          float glow = exp(-r * r * 3.2) * smoothstep(1.0, 0.15, r);
          float alpha = glow * uVal * 0.42;
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(mix(uColorA, uColorB, 0.55), alpha);
        }
      `,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.13;
    root.add(mesh);
    disposables.push(geo, mat);
    return { mesh, mat };
  }

  const restGlow = makeRadialGlow(7.2, goldBeam, sunCol);
  const gloryGlow = makeRadialGlow(5.2, goldBeam, sunCol);
  const lifeGlow = makeRadialGlow(2.9, riparianLush, goldBeam);
  lifeGlow.mesh.position.set(-2.6, 0.13, -2.4);
  const knowledgeGlow = makeRadialGlow(3.1, goldBeam, waterFoam);
  knowledgeGlow.mesh.position.set(2.6, 0.13, -2.6);
  const eveGlow = makeRadialGlow(2.6, goldBeam, sunCol);
  eveGlow.mesh.position.set(1.45, 0.13, 2.75);

  // ── 圣洁光柱（荣耀 / 女人受造），2:22–24 ──
  function makeBeam(radius: number, height: number): {
    mesh: THREE.Mesh;
    mat: THREE.ShaderMaterial;
  } {
    const geo = new THREE.ConeGeometry(radius, height, 32, 1, true);
    geo.translate(0, height * 0.5, 0);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uVal: { value: 0 }, uGold: { value: goldBeam.clone() }, uSun: { value: sunCol.clone() } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uVal;
        uniform vec3 uGold;
        uniform vec3 uSun;
        varying vec2 vUv;
        void main() {
          float fadeY = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.4, vUv.y);
          float streak = 0.78 + 0.22 * sin(vUv.x * 37.699);
          vec3 col = mix(uGold, uSun, vUv.y);
          float alpha = fadeY * streak * uVal * 0.2;
          if (alpha < 0.003) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const mesh = new THREE.Mesh(geo, mat);
    root.add(mesh);
    disposables.push(geo, mat);
    return { mesh, mat };
  }
  const gloryBeam = makeBeam(8.5, 26);
  gloryBeam.mesh.position.set(0, 0, 0.6);
  const eveBeam = makeBeam(1.15, 11);
  eveBeam.mesh.position.set(1.45, 0, 2.75);

  // ── 四道河（2:10–14）：一源分四支，逐顶点贴地形 ──
  // B 布局（D-339）：泉在园子远端（北），四道河朝镜头方向（南）分开；东在右
  const riverBranches: Array<Array<[number, number]>> = [
    [[0, -9], [-2, -6.5], [-6, -2.5], [-11, 2.5], [-16, 7]], // 比逊（往哈腓拉）
    [[0, -9], [-0.8, -5.5], [-3.6, 0.2], [-5.6, 5.5], [-7.5, 12]], // 希底结
    [[0, -9], [0.8, -5.5], [3.8, 0.2], [5.8, 5.5], [7.5, 12]], // 伯拉
    [[0, -9], [3, -7.2], [7.5, -4.6], [12.5, -1.6], [17.5, 0.8]], // 基训
  ];

  interface RiverRibbon {
    geo: THREE.BufferGeometry;
    xs: Float32Array;
    zs: Float32Array;
    mat: THREE.ShaderMaterial;
  }
  const riverRibbons: RiverRibbon[] = [];

  for (const branch of riverBranches) {
    const curve = new THREE.CatmullRomCurve3(branch.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const SEG = 20;
    const WIDTH = 0.9;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const xs: number[] = [];
    const zs: number[] = [];
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG;
      const p = curve.getPoint(t);
      const tan = curve.getTangent(t);
      const nl = Math.hypot(tan.z, tan.x) || 1;
      const ox = (tan.z / nl) * WIDTH * 0.5;
      const oz = (-tan.x / nl) * WIDTH * 0.5;
      pos.push(p.x + ox, 0, p.z + oz, p.x - ox, 0, p.z - oz);
      xs.push(p.x + ox, p.x - ox);
      zs.push(p.z + oz, p.z - oz);
      uv.push(0, t, 1, t);
      if (i < SEG) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uOpacity: { value: 0 },
        uTime: { value: 0 },
        uColor: { value: waterDeep.clone().lerp(waterShallow, 0.5) },
        uHighlight: { value: waterFoam.clone() },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        uniform float uTime;
        uniform vec3 uColor;
        uniform vec3 uHighlight;
        varying vec2 vUv;
        void main() {
          float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
          float flow = 0.5 + 0.5 * sin(vUv.y * 42.0 - uTime * 2.4);
          vec3 col = mix(uColor, uHighlight, flow * 0.55);
          float alpha = uOpacity * edge * (0.35 + 0.45 * flow);
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const mesh = new THREE.Mesh(geo, mat);
    root.add(mesh);
    disposables.push(geo, mat);
    riverRibbons.push({ geo, xs: new Float32Array(xs), zs: new Float32Array(zs), mat });
  }

  // ── 雾气上腾（2:6） ──
  const mistCount = 44;
  const mistPos = new Float32Array(mistCount * 3);
  const mistSeed = new Float32Array(mistCount);
  for (let i = 0; i < mistCount; i++) {
    const a = (i / mistCount) * Math.PI * 2;
    const r = 2.4 + (i % 11) * 1.15;
    mistPos[i * 3] = Math.cos(a) * r;
    mistPos[i * 3 + 1] = 0.4 + (i % 7) * 0.35;
    mistPos[i * 3 + 2] = Math.sin(a) * r;
    mistSeed[i] = i * 0.57;
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
  const mistMat = new THREE.PointsMaterial({
    color: waterFoam.clone().lerp(sunCol, 0.4),
    size: 3.6,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mistPoints = new THREE.Points(mistGeo, mistMat);
  root.add(mistPoints);
  disposables.push(mistGeo, mistMat);

  let lastTerrainZoom = -1;
  let lastTerrainMs = 0;
  let prevElapsedSec = -1;
  const rotXMat = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), Math.PI / 2);

  function updateTerrainAnchors(map: maplibregl.Map): void {
    const centerElev = map.queryTerrainElevation([EDEN_GARDEN_ANCHOR.lon, EDEN_GARDEN_ANCHOR.lat]) ?? 0;
    const cosLat = Math.cos((EDEN_GARDEN_ANCHOR.lat * Math.PI) / 180);
    const mPerLat = 111320;
    const mPerLon = 111320 * cosLat;
    const ms = EDEN_GARDEN_ANCHOR.meterScale;
    for (const bb of billboards) {
      const dLon = (bb.x * ms) / mPerLon;
      const dLat = -(bb.z * ms) / mPerLat;
      const elev = map.queryTerrainElevation([
        EDEN_GARDEN_ANCHOR.lon + dLon,
        EDEN_GARDEN_ANCHOR.lat + dLat,
      ]);
      if (elev !== null) bb.baseY = (elev - centerElev) / ms + 0.08;
    }
    for (const rb of riverRibbons) {
      const posAttr = rb.geo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < rb.xs.length; i++) {
        const lon = EDEN_GARDEN_ANCHOR.lon + (rb.xs[i] * ms) / mPerLon;
        const lat = EDEN_GARDEN_ANCHOR.lat - (rb.zs[i] * ms) / mPerLat;
        const elev = map.queryTerrainElevation([lon, lat]);
        posAttr.setY(i, elev !== null ? (elev - centerElev) / ms + 0.12 : 0.12);
      }
      posAttr.needsUpdate = true;
    }
  }

  return {
    scene,
    setPhase: (phase) => {
      currentPhase = phase;
    },
    getPhase: () => currentPhase,
    updateAndRender: ({ map, renderer, camera, projMatrix, elapsedSec, bearingRad, zoom }) => {
      if (zoom < 10.2) return false;
      const targets = targetsForPhase(currentPhase);

      const dt =
        prevElapsedSec < 0 ? 0.016 : Math.min(0.05, Math.max(0.002, elapsedSec - prevElapsedSec));
      prevElapsedSec = elapsedSec;

      const slowApproach = (cur: number, tgt: number, dur: number) => {
        const diff = tgt - cur;
        if (Math.abs(diff) < 0.001) return tgt;
        const stepVal =
          diff * (1 - Math.exp((-dt * 1.9) / dur)) +
          Math.sign(diff) * Math.min(Math.abs(diff), (dt / dur) * 0.55);
        return Math.abs(stepVal) >= Math.abs(diff) ? tgt : cur + stepVal;
      };

      let anyVisible = false;
      for (const key of ALL_KEYS) {
        blend[key] = slowApproach(blend[key], targets[key], 5.4);
        if (blend[key] > 0.008) anyVisible = true;
      }
      if (!anyVisible && currentPhase === 'off') return false;

      const nowMs = performance.now();
      if (Math.abs(zoom - lastTerrainZoom) >= 0.4 || nowMs - lastTerrainMs > 600) {
        lastTerrainZoom = zoom;
        lastTerrainMs = nowMs;
        updateTerrainAnchors(map);
      }

      // 立牌显隐、摇曳与走兽漫步
      for (const bb of billboards) {
        const w = blend[bb.weight];
        bb.holder.visible = w > 0.01;
        if (!bb.holder.visible) continue;
        const ease = w * w * (3 - 2 * w);
        bb.mat.opacity = ease;
        bb.shadowMat.opacity = ease * 0.46;
        const roamX = bb.roam ? Math.sin(elapsedSec * 0.2 + bb.swayPhase) * 0.85 : 0;
        const roamZ = bb.roam ? Math.cos(elapsedSec * 0.16 + bb.swayPhase) * 0.55 : 0;
        const windTilt = Math.sin(elapsedSec * 0.62 + bb.swayPhase) * 0.022;
        bb.holder.rotation.set(0, bearingRad, windTilt);
        bb.holder.position.set(bb.x + roamX, bb.baseY, bb.z + roamZ);
        bb.holder.scale.setScalar(0.8 + 0.2 * ease);
      }

      // 光晕
      restGlow.mat.uniforms.uVal.value = blend.rest;
      gloryGlow.mat.uniforms.uVal.value = blend.glory;
      lifeGlow.mat.uniforms.uVal.value = blend.special * 0.3;
      knowledgeGlow.mat.uniforms.uVal.value = blend.special * 0.22 + blend.command * 0.5;
      eveGlow.mat.uniforms.uVal.value = blend.eve;
      const pulse = 1 + Math.sin(elapsedSec * 1.6) * 0.06;
      knowledgeGlow.mesh.scale.setScalar(pulse);

      gloryBeam.mat.uniforms.uVal.value = blend.glory;
      gloryBeam.mesh.visible = blend.glory > 0.01;
      eveBeam.mat.uniforms.uVal.value = blend.eve * 0.8;
      eveBeam.mesh.visible = blend.eve > 0.01;

      // 四道河
      for (const rb of riverRibbons) {
        rb.mat.uniforms.uOpacity.value = blend.rivers * 0.85;
        rb.mat.uniforms.uTime.value = elapsedSec;
      }

      // 雾气
      mistMat.opacity = blend.mist * 0.5;
      mistPoints.visible = blend.mist > 0.01;
      if (mistPoints.visible) {
        const posAttr = mistGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < mistCount; i++) {
          const ph = mistSeed[i];
          const a = ph + elapsedSec * 0.22;
          const r = 2.4 + (i % 11) * 1.15 + Math.sin(elapsedSec * 0.4 + ph) * 0.3;
          posAttr.setXYZ(
            i,
            Math.cos(a) * r,
            0.4 + ((i % 7) * 0.35 + elapsedSec * 0.32) % 2.6,
            Math.sin(a) * r,
          );
        }
        posAttr.needsUpdate = true;
      }

      const centerElev =
        map.queryTerrainElevation([EDEN_GARDEN_ANCHOR.lon, EDEN_GARDEN_ANCHOR.lat]) ?? 0;
      const merc = maplibregl.MercatorCoordinate.fromLngLat(
        [EDEN_GARDEN_ANCHOR.lon, EDEN_GARDEN_ANCHOR.lat],
        centerElev + 1.5,
      );
      const scale = merc.meterInMercatorCoordinateUnits() * EDEN_GARDEN_ANCHOR.meterScale;
      const matrix = new THREE.Matrix4()
        .makeTranslation(merc.x, merc.y, merc.z)
        .scale(new THREE.Vector3(scale, -scale, scale))
        .multiply(rotXMat);
      camera.projectionMatrix = projMatrix.clone().multiply(matrix);
      renderer.resetState();
      renderer.render(scene, camera);
      return true;
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
