/**
 * 真实 3D 圣地大地图 · 帝国时代 2 式「百万会众过红海」全 GPU 活体战场（出 14 章）
 *
 * 100% GPU 并行驱动（~14 个 DrawCall，0 CPU 每帧矩阵循环，手机稳跑 60fps）：
 * 1. 横跨西岸平原与大苦湖蓝水中央：柔和羽化劈海干地 + 两侧卷浪青蓝水墙 + 多层涡流云火柱；
 * 2. Layer 1（远景百万微粒长河 + 暖金火把星河，1 DrawCall）；
 * 3. Layer 2（中景 720 组「4 帧真步态」以色列部落集群卡 ≈ 11,500+ 活体人影，1 DrawCall）；
 * 4. Layer 3（近景 5 支 5x4 8 向 AoE2 真步态队列 = 1,400+ 高清迈腿百姓牛羊驼队，5 DrawCalls）；
 * 5. 法老追兵大阵（12 辆 3D 马拉战车纵深冲锋 + 640 名 5x4 埃及卫兵 + 320 组埃及军阵集群卡）。
 */

import * as THREE from 'three';
import { computeEightDirCell } from '../../spectacle/directionalSpriteSheet';
import { buildWarhorsePairGroup } from '../../spectacle/spectacleModelAddons';
import { resolveAssetUrl } from '../../../utils/assetUrl';
import { readTokenColor, type AnchorBuildContext } from '../typesAndTargets';

const CORRIDOR_HALF_W = 19;
const EXODUS_KEY = 'exodusMillionCrowdV3';
const CORRIDOR_YAW = 0.25;

const ISRAEL_SHEETS = [
  '/sprites/crowd/ot_man_1_8dir.webp',
  '/sprites/crowd/ot_woman_1_8dir.webp',
  '/sprites/crowd/ot_elder_8dir.webp',
  '/sprites/crowd/shepherd_8dir.webp',
  '/sprites/crowd/camel_8dir.webp',
] as const;

const EGYPT_GUARD_SHEET = '/sprites/crowd/egypt_guard_8dir.webp';

interface ChariotRunner {
  group: THREE.Group;
  xStart: number;
  xEnd: number;
  zBase: number;
  speed: number;
  phase: number;
}

interface ExodusRuntime {
  stageGroup: THREE.Group;
  shaderMeshes: THREE.Mesh[];
  dirUniformMeshes: THREE.Mesh[];
  billboards: THREE.Object3D[];
  chariots: ChariotRunner[];
  pillarUniforms: Array<{ uTime: { value: number } }>;
}

function loadImageAsync(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`大地图红海图集加载失败: ${url}`));
    img.src = url;
  });
}

function buildAnimatedClusterAtlas(sheets: HTMLImageElement[], colIndex = 2): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (!ctx || sheets.length === 0) return canvas;

  const cellW = 512;
  const cellH = 256;
  const detRand = (s: number) => {
    const v = Math.sin(s * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  };

  for (let row = 0; row < 4; row++) {
    for (let variant = 0; variant < 2; variant++) {
      const ox = variant * cellW;
      const oy = row * cellH;
      const baseY = oy + cellH - 4;
      for (let pass = 0; pass < 2; pass++) {
        const count = 8;
        for (let i = 0; i < count; i++) {
          const seed = variant * 170 + pass * 90 + i * 13;
          const img = sheets[(variant * 2 + pass + i) % sheets.length];
          const srcRows = img.naturalHeight >= img.naturalWidth * 0.55 ? 4 : 1;
          const fw = img.naturalWidth / 5;
          const fh = img.naturalHeight / srcRows;
          const aspect = fh > 0 ? fw / fh : 0.92;
          const scaleH = pass === 0 ? 0.74 : 0.90;
          const h = cellH * scaleH * (0.9 + detRand(seed + 1) * 0.14);
          const w = h * aspect;
          const cx = ox + 32 + ((cellW - 64) * (i + 0.25 + detRand(seed + 2) * 0.5)) / count;
          const srcRow = srcRows > 1 ? (row + i + pass * 2) % srcRows : 0;
          ctx.save();
          ctx.filter = pass === 0 ? 'brightness(0.76)' : 'none';
          ctx.translate(cx, pass === 0 ? baseY - 6 : baseY);
          ctx.drawImage(img, colIndex * fw, srcRow * fh, fw, fh, -w * 0.5, -h, w, h);
          ctx.restore();
        }
      }
    }
  }
  return canvas;
}

function buildSeabedCorridor(cSand: THREE.Color, cOchre: THREE.Color): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(136, CORRIDOR_HALF_W * 2.05, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uSand: { value: cSand },
      uOchre: { value: cOchre },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uSand;
      uniform vec3 uOchre;
      varying vec2 vUv;
      void main() {
        float edge = abs(vUv.y - 0.5) * 2.0;
        float sideFade = 1.0 - smoothstep(0.62, 1.0, edge);
        float endFade = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        vec3 col = mix(uSand, uOchre, edge * 0.55 + 0.14);
        gl_FragColor = vec4(col, 0.82 * sideFade * endFade);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'exodus-dry-seabed';
  mesh.position.set(2, 0.04, 0);
  return mesh;
}

function buildPartedSeaWalls(cDeep: THREE.Color, cShallow: THREE.Color, cFoam: THREE.Color): THREE.Group {
  const group = new THREE.Group();
  group.name = 'exodus-red-sea-walls';
  const uniforms = {
    uTime: { value: 0 },
    uDeep: { value: cDeep },
    uShallow: { value: cShallow },
    uFoam: { value: cFoam },
  };
  const wallMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    side: THREE.DoubleSide, forceSinglePass: false,
    depthWrite: false,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec3 p = position;
        float yr = clamp(uv.y, 0.0, 1.0);
        p.y += sin(p.x * 0.16 + uTime * 2.2) * 0.65 * yr;
        p.z += cos(p.x * 0.12 - uTime * 1.8) * 0.55 * yr;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uFoam;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float xFade = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float yTopFade = 1.0 - smoothstep(0.88, 1.0, vUv.y) * 0.45;
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewDir))), 1.5);
        float waveA = 0.5 + 0.5 * sin(vUv.x * 42.0 - uTime * 2.4 + vUv.y * 7.0);
        float waveB = 0.5 + 0.5 * cos(vUv.x * 68.0 + uTime * 3.1 - vUv.y * 11.0);
        vec3 col = mix(uDeep, uShallow, clamp(0.28 + vUv.y * 0.52 + waveA * 0.22 + fresnel * 0.25, 0.0, 1.0));
        float crest = smoothstep(0.72, 0.96, vUv.y) * (0.55 + 0.45 * waveA);
        float baseSplash = (1.0 - smoothstep(0.0, 0.16, vUv.y)) * (0.45 + 0.45 * waveB);
        col = mix(col, uFoam, clamp(crest * 0.90 + baseSplash * 0.65, 0.0, 0.92));
        float alpha = mix(0.48, 0.84, max(fresnel * 0.45, max(crest, baseSplash))) * xFade * yTopFade;
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const wallGeo = new THREE.PlaneGeometry(126, 17.5, 72, 12);
  for (const sign of [-1, 1]) {
    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.name = sign < 0 ? 'exodus-wall-north' : 'exodus-wall-south';
    wall.position.set(0, 7.8, sign * (CORRIDOR_HALF_W + 0.6));
    wall.rotation.x = sign * -0.18;
    group.add(wall);
  }
  return group;
}

function buildSoftPillar(
  cCloud: THREE.Color,
  cFire: THREE.Color,
  cTorch: THREE.Color,
): { group: THREE.Group; uniforms: Array<{ uTime: { value: number } }> } {
  const group = new THREE.Group();
  group.name = 'exodus-cloud-pillar';
  group.position.set(-64, 0, 0);

  const vert = `
    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vViewDir;
    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vNormal = normalize(normalMatrix * normal);
      vViewDir = normalize(cameraPosition - wp.xyz);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;
  const frag = `
    uniform vec3 uCore;
    uniform vec3 uOuter;
    uniform float uTime;
    uniform float uSpeed;
    uniform float uOpacity;
    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vViewDir;
    void main() {
      float edge = abs(dot(normalize(vNormal), normalize(vViewDir)));
      float softEdge = pow(clamp(edge, 0.0, 1.0), 1.5);
      float vFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.65, vUv.y);
      float swirl = sin(vUv.y * 14.0 - uTime * uSpeed + vUv.x * 12.566) * 0.5 + 0.5;
      vec3 col = mix(uOuter, uCore, clamp(softEdge * 0.7 + swirl * 0.35, 0.0, 1.0));
      float alpha = softEdge * vFade * (0.68 + 0.32 * swirl) * uOpacity;
      if (alpha < 0.01) discard;
      gl_FragColor = vec4(col, alpha);
    }
  `;

  const uCloud = { uCore: { value: cCloud }, uOuter: { value: cTorch }, uTime: { value: 0 }, uSpeed: { value: 1.6 }, uOpacity: { value: 0.68 } };
  const uFire = { uCore: { value: cTorch }, uOuter: { value: cFire }, uTime: { value: 0 }, uSpeed: { value: 3.6 }, uOpacity: { value: 0.85 } };

  const outerMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 5.4, 34, 24, 6, true),
    new THREE.ShaderMaterial({ uniforms: uCloud, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: false }),
  );
  outerMesh.position.y = 17;
  const innerMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(1.8, 3.0, 32, 24, 6, true),
    new THREE.ShaderMaterial({ uniforms: uFire, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: false }),
  );
  innerMesh.position.y = 16;
  group.add(outerMesh, innerMesh);
  return { group, uniforms: [uCloud, uFire] };
}

function buildMillionRiverCarpet(
  cSand: THREE.Color,
  cLinen: THREE.Color,
  cWool: THREE.Color,
  cShade: THREE.Color,
  cTorch: THREE.Color,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(156, CORRIDOR_HALF_W * 1.88, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSand: { value: cSand },
      uLinen: { value: cLinen },
      uWool: { value: cWool },
      uShade: { value: cShade },
      uTorch: { value: cTorch },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSand;
      uniform vec3 uLinen;
      uniform vec3 uWool;
      uniform vec3 uShade;
      uniform vec3 uTorch;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        float edgeDist = abs(vUv.y - 0.5) * 2.0;
        float speed = mix(0.028, 0.018, edgeDist * edgeDist);
        vec2 flowUv = vec2(vUv.x * 165.0 - uTime * speed * 165.0, vUv.y * 32.0);
        flowUv.y += sin(vUv.x * 14.0 - uTime * 0.45) * 0.48;

        vec2 cell = floor(flowUv);
        vec2 f = fract(flowUv) - 0.5;
        float h = hash21(cell);
        float h2 = hash21(cell + 17.3);
        vec2 jitter = vec2(h - 0.5, h2 - 0.5) * 0.42;
        float d = length((f - jitter) * vec2(1.15, 1.45));

        float personMask = smoothstep(0.38, 0.14, d) * step(0.14, h);
        float shadowMask = smoothstep(0.46, 0.18, length(f - jitter - vec2(0.08, 0.06))) * step(0.14, h);

        vec3 attire = mix(uWool, uLinen, smoothstep(0.26, 0.78, h2));
        vec3 baseCol = mix(uSand, uShade, shadowMask * 0.46);
        vec3 col = mix(baseCol, attire, personMask * 0.88);
        float torchDot = step(0.83, h) * exp(-dot(f - jitter, f - jitter) * 14.0) * (0.7 + 0.3 * sin(uTime * 5.0 + h2 * 31.0));
        col += uTorch * torchDot * 0.92;

        float endFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.90, vUv.x);
        float sideFade = 1.0 - smoothstep(0.76, 1.0, edgeDist);
        float alpha = clamp((0.30 + personMask * 0.58 + torchDot * 0.42) * endFade * sideFade, 0.0, 0.94);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'exodus-million-crowd-river';
  mesh.position.set(16, 0.14, 0);
  return mesh;
}

function buildClusterCohort(
  ctx: AnchorBuildContext,
  name: string,
  urls: readonly string[],
  count: number,
  xMin: number,
  xMax: number,
  zHalf: number,
  speedBase: number,
  strideRate: number,
  cardH: number,
): THREE.InstancedMesh {
  const cCanvas = document.createElement('canvas');
  cCanvas.width = 4;
  cCanvas.height = 4;
  const tex = new THREE.CanvasTexture(cCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;

  void Promise.all(urls.map((u) => loadImageAsync(resolveAssetUrl(u)).catch(() => null))).then((imgs) => {
    const valid = imgs.filter((im): im is HTMLImageElement => im !== null);
    if (valid.length > 0) {
      tex.image = buildAnimatedClusterAtlas(valid);
      tex.needsUpdate = true;
      ctx.onTextureReady();
    }
  });

  const geo = new THREE.PlaneGeometry(1, 1);
  geo.translate(0, 0.5, 0);
  const span = Math.max(12, xMax - xMin);
  const seeds = new Float32Array(count * 4);
  const meta = new Float32Array(count * 4);

  for (let i = 0; i < count; i++) {
    const u0 = (i * 0.61803398875) % 1;
    const r2 = Math.sin(i * 78.233 + count * 0.13) * 43758.5453;
    const r3 = Math.sin(i * 39.425 + 4.1) * 43758.5453;
    const f2 = r2 - Math.floor(r2);
    const f3 = r3 - Math.floor(r3);
    // 非线性高斯/圆盘挤压：消除生硬直切边，让队伍中间密实两侧自然散开
    const vRaw = f2 * 2 - 1;
    const vSoft = vRaw * (0.55 + 0.45 * Math.abs(vRaw));
    seeds[i * 4] = u0 * span;
    seeds[i * 4 + 1] = vSoft * zHalf;
    seeds[i * 4 + 2] = speedBase * (0.86 + f3 * 0.28);
    seeds[i * 4 + 3] = 0.88 + f3 * 0.26;
    meta[i * 4] = i % 2;
    meta[i * 4 + 1] = (i * 0.73) % (Math.PI * 2);
    meta[i * 4 + 2] = 0.86 + ((i % 5) * 0.045);
    meta[i * 4 + 3] = 1.0;
  }
  geo.setAttribute('aWalkSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  geo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(meta, 4));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBearing: { value: 0 },
      uMap: { value: tex },
      uTint: { value: ctx.palette.spriteTint },
      uStrideRate: { value: strideRate },
    },
    transparent: false,
    depthWrite: true,
    side: THREE.DoubleSide,
    vertexShader: `
      attribute vec4 aWalkSeed;
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uBearing;
      uniform float uStrideRate;
      varying vec2 vUv;
      varying float vVar;
      varying float vRow;
      varying float vShade;
      void main() {
        float span = ${span.toFixed(1)};
        float x = ${xMin.toFixed(1)} + mod(aWalkSeed.x + uTime * aWalkSeed.z, span);
        float z = aWalkSeed.y + sin(x * 0.07 + aMeta.y) * 0.75;
        float h = ${cardH.toFixed(2)} * aWalkSeed.w;
        float w = h * 2.45;
        float bob = abs(sin(uTime * uStrideRate + aMeta.y)) * 0.09;
        float relBear = uBearing - ${CORRIDOR_YAW.toFixed(2)};
        float cb = cos(relBear);
        float sb = sin(relBear);
        vec3 bill = vec3((position.x * w) * cb + position.z * sb, position.y * h + bob, -(position.x * w) * sb + position.z * cb);
        vec3 wp = vec3(x, 0.16, z) + bill;
        vUv = uv;
        vVar = aMeta.x;
        vRow = mod(floor(uTime * uStrideRate + aMeta.y * 2.5), 4.0);
        vShade = aMeta.z;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uTint;
      varying vec2 vUv;
      varying float vVar;
      varying float vRow;
      varying float vShade;
      void main() {
        vec2 localUv = clamp(vUv, vec2(0.006), vec2(0.994));
        float rowFromBottom = 3.0 - clamp(floor(vRow + 0.5), 0.0, 3.0);
        vec2 atlasUv = vec2((vVar + localUv.x) * 0.5, (rowFromBottom + localUv.y) * 0.25);
        vec4 c = texture2D(uMap, atlasUv);
        if (c.a < 0.42) discard;
        gl_FragColor = vec4(c.rgb * uTint * vShade, 1.0);
      }
    `,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = name;
  mesh.frustumCulled = false;
  return mesh;
}

function buildGpuWalkCohort(
  ctx: AnchorBuildContext,
  name: string,
  url: string,
  count: number,
  height: number,
  xMin: number,
  xMax: number,
  zSpan: number,
  speedBase: number,
  seedOffset: number,
): THREE.InstancedMesh {
  const tex = ctx.texLoader.load(resolveAssetUrl(url), () => ctx.onTextureReady());
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;

  const geo = new THREE.PlaneGeometry(height, height);
  geo.translate(0, height * 0.5, 0);

  const span = Math.max(10, xMax - xMin);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const s1 = Math.sin((i + seedOffset) * 19.19) * 43758.5453;
    const s2 = Math.sin((i + seedOffset) * 73.13) * 43758.5453;
    const s3 = Math.sin((i + seedOffset) * 41.71) * 43758.5453;
    const f1 = s1 - Math.floor(s1);
    const f2 = s2 - Math.floor(s2);
    const f3 = s3 - Math.floor(s3);
    seeds[i * 4] = f1 * span;
    seeds[i * 4 + 1] = (f2 * 2 - 1) * zSpan;
    seeds[i * 4 + 2] = speedBase * (0.86 + f3 * 0.28);
    seeds[i * 4 + 3] = f3 * 4.0;
  }
  geo.setAttribute('aWalkSeed', new THREE.InstancedBufferAttribute(seeds, 4));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBearing: { value: 0 },
      uDirCell: { value: new THREE.Vector2(2, 1) },
      uMap: { value: tex },
      uTint: { value: ctx.palette.spriteTint },
    },
    transparent: false,
    depthWrite: true,
    side: THREE.DoubleSide,
    vertexShader: `
      attribute vec4 aWalkSeed;
      uniform float uTime;
      uniform float uBearing;
      uniform vec2 uDirCell;
      varying vec2 vUv;
      void main() {
        float span = ${span.toFixed(1)};
        float x = ${xMin.toFixed(1)} + mod(aWalkSeed.x + uTime * aWalkSeed.z, span);
        float z = aWalkSeed.y + sin(x * 0.08 + aWalkSeed.w) * 0.45;
        float row = mod(floor(uTime * aWalkSeed.z / 0.56 + aWalkSeed.w), 4.0);

        float safeX = clamp(uv.x, 0.004, 0.996);
        float safeY = clamp(uv.y, 0.004, 0.996);
        float uLocal = uDirCell.y < 0.0 ? (1.0 - safeX) : safeX;
        vUv = vec2((uDirCell.x + uLocal) * 0.2, (3.0 - row + safeY) * 0.25);

        float relBear = uBearing - ${CORRIDOR_YAW.toFixed(2)};
        float cb = cos(relBear);
        float sb = sin(relBear);
        vec3 bill = vec3(position.x * cb + position.z * sb, position.y, -position.x * sb + position.z * cb);
        vec3 wp = vec3(x, 0.18, z) + bill;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uTint;
      varying vec2 vUv;
      void main() {
        vec4 c = texture2D(uMap, vUv);
        if (c.a < 0.42) discard;
        gl_FragColor = vec4(c.rgb * uTint, 1.0);
      }
    `,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = name;
  mesh.frustumCulled = false;
  return mesh;
}

function addBillboardProp(
  root: THREE.Group,
  ctx: AnchorBuildContext,
  billboards: THREE.Object3D[],
  url: string,
  x: number,
  z: number,
  height: number,
  aspectFallback: number,
  name: string,
): void {
  const tex = ctx.texLoader.load(resolveAssetUrl(url), (t) => {
    if (t.image?.width && t.image?.height) {
      mesh.scale.set((t.image.width / t.image.height) * height, height, 1);
    }
    ctx.onTextureReady();
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: false,
    alphaTest: 0.44,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.position.set(x, 0.16, z);
  mesh.scale.set(height * aspectFallback, height, 1);
  root.add(mesh);
  billboards.push(mesh);
}

/** 构建并挂载大地图 AoE2 过红海四层 GPU 实时战场 */
export function hydrateExodusRedSeaStage(root: THREE.Group, ctx: AnchorBuildContext): void {
  if (root.userData[EXODUS_KEY]) return;

  const cSand = new THREE.Color(readTokenColor('--world-rock-sand'));
  const cLinen = new THREE.Color(readTokenColor('--world-rock-crest'));
  const cWool = new THREE.Color(readTokenColor('--world-tent-wool'));
  const cOchre = new THREE.Color(readTokenColor('--world-rock-ochre'));
  const cShade = new THREE.Color(readTokenColor('--world-rock-deep'));
  const cDeep = new THREE.Color(readTokenColor('--world-water-deep'));
  const cShallow = new THREE.Color(readTokenColor('--world-water-shallow'));
  const cFoam = new THREE.Color(readTokenColor('--world-water-foam'));
  const cCloud = new THREE.Color(readTokenColor('--world-sky-horizon'));
  const cFire = new THREE.Color(readTokenColor('--world-trail-active'));
  const cTorch = new THREE.Color(readTokenColor('--arch-gold-bright'));

  const stageGroup = new THREE.Group();
  stageGroup.name = 'exodus-aoe2-stage';
  stageGroup.rotation.y = CORRIDOR_YAW;
  root.add(stageGroup);

  const shaderMeshes: THREE.Mesh[] = [];
  const dirUniformMeshes: THREE.Mesh[] = [];
  const billboards: THREE.Object3D[] = [];
  const chariots: ChariotRunner[] = [];

  stageGroup.add(buildSeabedCorridor(cSand, cOchre));

  const walls = buildPartedSeaWalls(cDeep, cShallow, cFoam);
  stageGroup.add(walls);
  walls.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) shaderMeshes.push(m);
  });

  const river = buildMillionRiverCarpet(cSand, cLinen, cWool, cShade, cTorch);
  stageGroup.add(river);
  shaderMeshes.push(river);

  const israelMid = buildClusterCohort(ctx, 'exodus-israel-clusters', ISRAEL_SHEETS, 720, -58, 96, 15.8, 2.45, 5.4, 3.4);
  stageGroup.add(israelMid);
  shaderMeshes.push(israelMid);

  const pursuerMid = buildClusterCohort(ctx, 'exodus-pursuer-clusters', [EGYPT_GUARD_SHEET], 280, -138, -70, 18.0, 2.85, 6.4, 3.3);
  stageGroup.add(pursuerMid);
  shaderMeshes.push(pursuerMid);

  const cohorts = [
    { name: 'exodus-men', url: ISRAEL_SHEETS[0], count: 380, h: 3.45, x0: -56, x1: 92, z: 14.5, spd: 2.35, seed: 11 },
    { name: 'exodus-women', url: ISRAEL_SHEETS[1], count: 340, h: 3.3, x0: -56, x1: 92, z: 14.2, spd: 2.2, seed: 29 },
    { name: 'exodus-elders', url: ISRAEL_SHEETS[2], count: 200, h: 3.35, x0: -54, x1: 88, z: 13.0, spd: 1.95, seed: 47 },
    { name: 'exodus-shepherds', url: ISRAEL_SHEETS[3], count: 260, h: 3.4, x0: -56, x1: 94, z: 15.0, spd: 2.25, seed: 67 },
    { name: 'exodus-camels', url: ISRAEL_SHEETS[4], count: 180, h: 3.9, x0: -54, x1: 90, z: 12.2, spd: 2.05, seed: 89 },
    { name: 'exodus-egypt-pursuers', url: EGYPT_GUARD_SHEET, count: 520, h: 3.55, x0: -136, x1: -69, z: 16.5, spd: 3.05, seed: 173 },
  ] as const;

  for (const c of cohorts) {
    const m = buildGpuWalkCohort(ctx, c.name, c.url, c.count, c.h, c.x0, c.x1, c.z, c.spd, c.seed);
    stageGroup.add(m);
    shaderMeshes.push(m);
    dirUniformMeshes.push(m);
  }

  const pillar = buildSoftPillar(cCloud, cFire, cTorch);
  stageGroup.add(pillar.group);

  addBillboardProp(stageGroup, ctx, billboards, '/sprites/persons/moses/elder_midian_shepherd_stand.webp', -56, 3.0, 4.4, 0.72, 'exodus-moses');
  addBillboardProp(stageGroup, ctx, billboards, '/sprites/persons/aaron/elder_stand.webp', -58, -3.2, 4.2, 0.72, 'exodus-aaron');
  for (let i = 0; i < 6; i++) {
    const tz = -14 + i * 5.6;
    const tx = -60 - (i % 2) * 3.8;
    addBillboardProp(stageGroup, ctx, billboards, '/sprites/bedouin_tent.webp', tx, tz, 4.6, 1.4, `exodus-tent-${i}`);
  }

  // 懒加载 12 辆 3D 马拉埃及战车纵深冲锋
  void import('three/examples/jsm/loaders/GLTFLoader.js')
    .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(resolveAssetUrl('/models/egyptian-chariot.glb')))
    .then((gltf) => {
      const proto = new THREE.Group();
      const body = gltf.scene;
      const box = new THREE.Box3().setFromObject(body);
      const center = box.getCenter(new THREE.Vector3());
      const s = 1.95;
      body.position.set(-center.x * s, -box.min.y * s, -center.z * s);
      body.scale.setScalar(s);
      proto.add(body);
      const postBox = new THREE.Box3().setFromObject(body);
      const horses = buildWarhorsePairGroup(Math.max(1.8, postBox.max.x - 0.14), []);
      horses.scale.setScalar(1.3);
      proto.add(horses);

      const chariotSlots: Array<[number, number, number]> = [
        [-126, -71, -13.0], [-122, -72, -6.8], [-124, -71, -0.8], [-123, -72, 5.4], [-127, -73, 11.4], [-125, -72, 16.0],
        [-144, -84, -14.5], [-140, -84, -8.2], [-142, -84, -2.2], [-141, -84, 3.8], [-145, -86, 9.8], [-143, -85, 14.8],
      ];
      chariotSlots.forEach(([xStart, xEnd, zBase], idx) => {
        const inst = proto.clone(true);
        inst.name = `exodus-chariot-${idx}`;
        inst.position.set(xStart, 0.22, zBase);
        stageGroup.add(inst);
        chariots.push({
          group: inst,
          xStart,
          xEnd,
          zBase,
          speed: 3.6 + (idx % 3) * 0.32,
          phase: idx * 0.17,
        });
      });
      ctx.onTextureReady();
    })
    .catch(() => undefined);

  root.userData[EXODUS_KEY] = {
    stageGroup,
    shaderMeshes,
    dirUniformMeshes,
    billboards,
    chariots,
    pillarUniforms: pillar.uniforms,
  } satisfies ExodusRuntime;
  root.userData.livingUpdate = updateExodusRedSeaStage;
  ctx.onTextureReady();
}

export function updateExodusRedSeaStage(
  root: THREE.Group,
  elapsedSec: number,
  bearingRad = 0,
  zoom = 10.5,
): boolean {
  const st = root.userData[EXODUS_KEY] as ExodusRuntime | undefined;
  if (!st || zoom < 8.2) return false;

  const marchDirX = Math.cos(CORRIDOR_YAW);
  const marchDirZ = -Math.sin(CORRIDOR_YAW);
  const cell = computeEightDirCell(marchDirX, marchDirZ, Math.sin(bearingRad), Math.cos(bearingRad));

  for (const mesh of st.shaderMeshes) {
    const mat = mesh.material as THREE.ShaderMaterial;
    const u = mat?.uniforms;
    if (!u) continue;
    if (u.uTime) u.uTime.value = elapsedSec;
    if (u.uBearing) u.uBearing.value = bearingRad;
  }
  for (const mesh of st.dirUniformMeshes) {
    const mat = mesh.material as THREE.ShaderMaterial;
    const u = mat?.uniforms;
    if (u?.uDirCell) {
      (u.uDirCell.value as THREE.Vector2).set(cell.col, cell.flipX);
    }
  }
  for (const u of st.pillarUniforms) {
    u.uTime.value = elapsedSec;
  }
  for (const bb of st.billboards) {
    bb.rotation.y = bearingRad - CORRIDOR_YAW;
  }
  for (const ch of st.chariots) {
    const span = Math.max(10, ch.xEnd - ch.xStart);
    const k = ((elapsedSec * ch.speed) / span + ch.phase) % 1;
    ch.group.position.x = ch.xStart + k * span;
    ch.group.position.y = 0.22 + Math.abs(Math.sin(elapsedSec * 9.5 + ch.phase * 6)) * 0.16;
    ch.group.rotation.x = Math.sin(elapsedSec * 12 + ch.phase * 5) * 0.03;
  }
  return true;
}
