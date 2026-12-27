import * as THREE from 'three';
import type { SpecialMillionCrowdRiverActSpec, SpecialMillionCrowdRiverSpec } from '../../data/specials/types';
import { resolveAssetUrl } from '../../utils/assetUrl';
import type { SpecialMoodPalette } from './moodPalette';

export interface MillionCrowdRiverUpdateParams {
  actIndex: number;
  timeSec: number;
  celestialHour: number;
  seaParting: number;
  fogDensity: number;
  camera: THREE.Camera;
  palette: SpecialMoodPalette;
  spriteTint: THREE.Color;
  torchColor: THREE.Color;
}

export interface MillionCrowdRiverRuntime {
  group: THREE.Group;
  loadErrors: string[];
  waitReady: () => Promise<void>;
  update: (params: MillionCrowdRiverUpdateParams) => void;
  dispose: () => void;
}

const REDSEA_TERRAIN_GLSL = /* glsl */ `
  float sampleRedSeaY(float x, float z) {
    float bankWest = x < -108.0 ? min(7.5, (-108.0 - x) * 0.10) : 0.0;
    float bankEast = x > 260.0 ? min(8.5, (x - 260.0) * 0.14) : 0.0;
    float inCorridor = (abs(z) <= 18.0 && x >= -112.0 && x <= 264.0) ? 1.0 : 0.0;
    float seabed = inCorridor > 0.5 ? -0.20 : -6.5;
    float inBetween = (x >= -108.0 && x <= 260.0) ? seabed : 0.0;
    float dunes = sin(x * 0.09 + z * 0.08) * 0.45;
    return max(-6.8, bankWest + bankEast + inBetween + dunes * 0.35);
  }
`;

const CLUSTER_VERT = /* glsl */ `
  attribute vec4 aLane;
  attribute vec4 aMeta;

  uniform float uTime;
  uniform float uMode;
  uniform float uMinX;
  uniform float uMaxX;
  uniform float uCenterZ;
  uniform float uHalfWidthZ;
  uniform float uFlowSpeed;
  uniform float uDensity;
  uniform float uAnimRows;
  uniform float uStrideRate;

  varying vec2 vUv;
  varying float vCell;
  varying float vAnimRow;
  varying float vShade;
  varying float vTorchSeed;
  varying vec3 vWorldPos;

  ${REDSEA_TERRAIN_GLSL}

  void main() {
    if (aMeta.w > uDensity) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vUv = vec2(0.0);
      vCell = 0.0;
      vAnimRow = 0.0;
      vShade = 0.0;
      vTorchSeed = 0.0;
      vWorldPos = vec3(0.0);
      return;
    }

    float spanX = max(12.0, uMaxX - uMinX);
    float u = aLane.x;
    float scrollSpd = uMode > 0.5 ? uFlowSpeed : (uFlowSpeed * 0.48);
    if (scrollSpd > 0.001) {
      u = fract(aLane.x + (uTime * scrollSpd * aLane.z) / spanX);
    }
    float wx = mix(uMinX, uMaxX, u);
    float meander = uMode > 0.5 ? sin(wx * 0.055 + aLane.y * 1.4) * 1.15 : 0.0;
    float wz = uCenterZ + aLane.y * uHalfWidthZ + meander;
    if (uMode > 0.5 && wx >= -108.0 && wx <= 260.0) {
      wz = clamp(wz, -15.4, 15.4);
    }
    // 坡地防半身被埋：中心 + 左右两边 + 朝镜头一侧取最高点落脚（JOSHUA 2026-12-08）
    vec2 toCam = cameraPosition.xz - vec2(wx, wz);
    vec2 fwd = toCam / max(length(toCam), 0.001);
    vec2 side = vec2(fwd.y, -fwd.x);
    float halfFoot = 2.15 * aLane.w * 0.9;
    float wy = max(
      max(sampleRedSeaY(wx, wz), sampleRedSeaY(wx + side.x * halfFoot, wz + side.y * halfFoot)),
      max(sampleRedSeaY(wx - side.x * halfFoot, wz - side.y * halfFoot),
          sampleRedSeaY(wx + fwd.x * halfFoot * 0.7, wz + fwd.y * halfFoot * 0.7))
    ) + 0.03;

    float camDistXZ = length(cameraPosition.xz - vec2(wx, wz));
    if (camDistXZ < 5.5) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vUv = vec2(0.0);
      vCell = 0.0;
      vAnimRow = 0.0;
      vShade = 0.0;
      vTorchSeed = 0.0;
      vWorldPos = vec3(wx, wy, wz);
      return;
    }

    float effectiveRate = uFlowSpeed > 0.05 ? uStrideRate : 1.5;
    float rowCount = max(1.0, uAnimRows);
    float animRow = mod(floor(uTime * effectiveRate * aLane.z + aMeta.y * 2.5), rowCount);
    float bob = uFlowSpeed > 0.05 ? abs(sin(uTime * effectiveRate * 1.1 + aMeta.y)) * 0.055 : 0.0;
    float h = 2.15 * aLane.w;
    float w = h * 2.45;

    vec3 camRight = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
    vec3 worldPos = vec3(wx, wy + bob, wz)
      + camRight * (position.x * w)
      + vec3(0.0, position.y * h, 0.0);

    vUv = uv;
    vCell = aMeta.x;
    vAnimRow = animRow;
    vShade = aMeta.z;
    vTorchSeed = aMeta.y;
    vWorldPos = worldPos;
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const CLUSTER_FRAG = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform float uAnimRows;
  uniform vec3 uTint;
  uniform vec3 uTorchColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uTorchIntensity;
  uniform float uTime;

  varying vec2 vUv;
  varying float vCell;
  varying float vAnimRow;
  varying float vShade;
  varying float vTorchSeed;
  varying vec3 vWorldPos;

  void main() {
    float colIdx = mod(floor(vCell + 0.5), 2.0);
    float rowCount = max(1.0, uAnimRows);
    float rowTop = rowCount > 1.5
      ? clamp(floor(vAnimRow + 0.5), 0.0, rowCount - 1.0)
      : floor(floor(vCell + 0.5) * 0.5);
    float totalRows = rowCount > 1.5 ? rowCount : 2.0;
    float rowFromBottom = (totalRows - 1.0) - rowTop;

    vec2 localUv = clamp(vUv, vec2(0.008), vec2(0.992));
    vec2 atlasUv = vec2((colIdx + localUv.x) * 0.5, (rowFromBottom + localUv.y) / totalRows);

    vec4 tex = texture2D(uAtlas, atlasUv);
    if (tex.a < 0.44) discard;

    vec3 col = tex.rgb * uTint * vShade;
    float warmPulse = 0.5 + 0.5 * sin(uTime * 4.4 + vTorchSeed);
    col += uTorchColor * (uTorchIntensity * 0.16 * (0.65 + 0.35 * warmPulse));

    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.92));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const RIBBON_VERT = /* glsl */ `
  varying vec3 vWorldPos;

  ${REDSEA_TERRAIN_GLSL}

  void main() {
    vec3 pos = position;
    pos.y = sampleRedSeaY(pos.x, pos.z) + 0.15;
    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const RIBBON_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uMode;
  uniform float uMinX;
  uniform float uMaxX;
  uniform float uCenterZ;
  uniform float uHalfWidthZ;
  uniform float uFlowSpeed;
  uniform float uDensity;
  uniform float uTorchIntensity;
  uniform float uFogDensity;
  uniform vec3 uTint;
  uniform vec3 uRockColor;
  uniform vec3 uTorchColor;
  uniform vec3 uShallowColor;
  uniform vec3 uFogColor;

  varying vec3 vWorldPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  void main() {
    float maskX = smoothstep(uMinX - 2.0, uMinX + 5.0, vWorldPos.x)
      * (1.0 - smoothstep(uMaxX - 5.0, uMaxX + 2.0, vWorldPos.x));
    float meander = uMode > 0.5 ? sin(vWorldPos.x * 0.055) * 1.15 : 0.0;
    float dz = abs(vWorldPos.z - (uCenterZ + meander));
    float maskZ = 1.0 - smoothstep(uHalfWidthZ - 2.6, uHalfWidthZ + 1.0, dz);
    float seaGate = (uMode > 0.5 && vWorldPos.x > -108.0 && vWorldPos.x < 260.0)
      ? (1.0 - smoothstep(15.6, 17.5, abs(vWorldPos.z)))
      : 1.0;

    float areaMask = maskX * maskZ * seaGate * uDensity;
    if (areaMask < 0.02) discard;

    float dist = length(cameraPosition - vWorldPos);
    float distFade = smoothstep(13.0, 30.0, dist);

    float scrollX = -uTime * max(0.18, uFlowSpeed * 0.72);
    vec2 crowdUv = vec2(vWorldPos.x * 0.65 + scrollX, vWorldPos.z * 0.85);
    float n1 = valueNoise(crowdUv * 1.8);
    float n2 = valueNoise(crowdUv * 4.3 + vec2(11.3, 5.7));
    float grain = n1 * 0.55 + n2 * 0.45;
    float crowdMask = smoothstep(0.28, 0.76, grain) * areaMask * distFade;

    vec3 linen = mix(uTint, uShallowColor, 0.14);
    vec3 wool = mix(uRockColor * 0.68, uTint * 0.78, 0.45);
    vec3 darkCloak = uRockColor * 0.34;
    vec3 tapestry = mix(darkCloak, mix(wool, linen, smoothstep(0.45, 0.85, n2)), smoothstep(0.25, 0.75, n1));

    float torchGlow = 0.0;
    if (uTorchIntensity > 0.02) {
      vec2 torchCoord = vec2(vWorldPos.x * 0.78 + scrollX * 0.95, vWorldPos.z * 0.95);
      vec2 cell = floor(torchCoord);
      vec2 f = fract(torchCoord) - 0.5;
      float r = hash21(cell);
      if (r > 0.78) {
        float flicker = 0.68 + 0.32 * sin(uTime * 5.8 + r * 43.0);
        torchGlow += exp(-dot(f, f) * 16.0) * flicker * uTorchIntensity;
      }
      vec2 cellB = floor(torchCoord * 1.45 + vec2(7.1, 3.9));
      vec2 fB = fract(torchCoord * 1.45 + vec2(7.1, 3.9)) - 0.5;
      float rB = hash21(cellB);
      if (rB > 0.84) {
        float flickerB = 0.72 + 0.28 * cos(uTime * 4.7 + rB * 31.0);
        torchGlow += exp(-dot(fB, fB) * 18.0) * 0.75 * flickerB * uTorchIntensity;
      }
    }

    vec3 col = tapestry + uTorchColor * torchGlow * 1.45;
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.92));

    float alpha = clamp(crowdMask * 0.88 + torchGlow * 0.92 * areaMask, 0.0, 0.95);
    if (alpha < 0.03) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const DUST_VERT = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldPos;

  ${REDSEA_TERRAIN_GLSL}

  void main() {
    vec3 pos = position;
    pos.y = sampleRedSeaY(pos.x, pos.z) + 1.55 + sin(pos.x * 0.06 + uTime * 0.9) * 0.42;
    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const DUST_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uMinX;
  uniform float uMaxX;
  uniform float uCenterZ;
  uniform float uHalfWidthZ;
  uniform float uFlowSpeed;
  uniform float uDustIntensity;
  uniform float uTorchIntensity;
  uniform float uFogDensity;
  uniform vec3 uRockColor;
  uniform vec3 uTorchColor;
  uniform vec3 uFogColor;

  varying vec3 vWorldPos;

  void main() {
    float maskX = smoothstep(uMinX, uMinX + 12.0, vWorldPos.x)
      * (1.0 - smoothstep(uMaxX - 12.0, uMaxX, vWorldPos.x));
    float maskZ = 1.0 - smoothstep(uHalfWidthZ * 0.55, uHalfWidthZ + 4.0, abs(vWorldPos.z - uCenterZ));
    float w1 = sin(vWorldPos.x * 0.09 - uTime * (0.45 + uFlowSpeed * 0.3) + vWorldPos.z * 0.14) * 0.5 + 0.5;
    float w2 = cos(vWorldPos.x * 0.17 + vWorldPos.z * 0.21 - uTime * 0.8) * 0.5 + 0.5;
    float alpha = maskX * maskZ * (0.35 + 0.65 * w1 * w2) * uDustIntensity * 0.20;
    if (alpha < 0.01) discard;

    vec3 dustCol = mix(uRockColor, uTorchColor, clamp(uTorchIntensity * 0.48, 0.0, 0.55));
    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    dustCol = mix(dustCol, uFogColor, clamp(fogFactor, 0.0, 0.92));
    gl_FragColor = vec4(dustCol, alpha);
  }
`;

function loadImageAsync(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`集群图集资源加载失败: ${url}`));
    img.src = url;
  });
}

function buildStaticClusterAtlas(images: HTMLImageElement[]): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx || images.length === 0) return canvas;

  const cellW = 512;
  const cellH = 256;
  const detRand = (s: number) => {
    const v = Math.sin(s * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  };

  for (let cell = 0; cell < 4; cell++) {
    const ox = (cell % 2) * cellW;
    const oy = Math.floor(cell / 2) * cellH;
    const baseY = oy + cellH - 4;
    for (let pass = 0; pass < 2; pass++) {
      const count = 9;
      for (let i = 0; i < count; i++) {
        const seed = cell * 130 + pass * 77 + i * 11;
        const img = images[(cell * 3 + pass * 2 + i) % images.length];
        const aspect = img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 0.72;
        const scaleH = pass === 0 ? 0.72 : 0.86;
        const h = cellH * scaleH * (0.9 + detRand(seed + 1) * 0.14);
        const w = h * aspect;
        const cx = ox + 32 + ((cellW - 64) * (i + 0.25 + detRand(seed + 2) * 0.5)) / count;
        ctx.save();
        ctx.filter = pass === 0 ? 'brightness(0.76)' : 'none';
        ctx.translate(cx, pass === 0 ? baseY - 6 : baseY);
        if (detRand(seed + 3) > 0.5) ctx.scale(-1, 1);
        ctx.drawImage(img, -w * 0.5, -h, w, h);
        ctx.restore();
      }
    }
  }
  return canvas;
}

/** 从 5x4 (1600x1280) 8向步态图集提取侧身列（第 2 列）合成 2 列变体 × 4 行步态帧 (1024x1024) */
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
          const isCamel = img.src.includes('camel');
          const scaleH = pass === 0 ? (isCamel ? 0.72 : 0.76) : isCamel ? 0.90 : 0.92;
          const h = cellH * scaleH * (0.9 + detRand(seed + 1) * 0.14);
          const w = h * aspect;
          const cx = ox + 34 + ((cellW - 68) * (i + 0.25 + detRand(seed + 2) * 0.5)) / count;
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

function createClusterMesh(
  count: number,
  name: string,
  uniforms: Record<string, THREE.IUniform>,
  disposables: Array<{ dispose: () => void }>,
): THREE.InstancedMesh {
  const cardGeo = new THREE.PlaneGeometry(1, 1);
  cardGeo.translate(0, 0.5, 0);
  const laneArr = new Float32Array(count * 4);
  const metaArr = new Float32Array(count * 4);

  for (let i = 0; i < count; i++) {
    const u0 = (i * 0.61803398875) % 1;
    const zRand = Math.sin(i * 78.233 + 13.7 + count * 0.1) * 43758.5453;
    const v0 = (zRand - Math.floor(zRand)) * 2 - 1;
    const spdRand = Math.sin(i * 41.7 + 7.1) * 19371.3;
    const speedK = 0.85 + (spdRand - Math.floor(spdRand)) * 0.33;
    const sclRand = Math.sin(i * 23.1 + 4.9) * 12457.7;
    const scaleK = 0.88 + (sclRand - Math.floor(sclRand)) * 0.30;

    laneArr[i * 4] = u0;
    laneArr[i * 4 + 1] = v0;
    laneArr[i * 4 + 2] = speedK;
    laneArr[i * 4 + 3] = scaleK;

    metaArr[i * 4] = i % 4;
    metaArr[i * 4 + 1] = (i * 0.73) % (Math.PI * 2);
    metaArr[i * 4 + 2] = 0.86 + ((i % 5) * 0.045);
    metaArr[i * 4 + 3] = (i * 0.381966) % 1;
  }

  cardGeo.setAttribute('aLane', new THREE.InstancedBufferAttribute(laneArr, 4));
  cardGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(metaArr, 4));
  disposables.push(cardGeo);

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: CLUSTER_VERT,
    fragmentShader: CLUSTER_FRAG,
    transparent: false,
    depthWrite: true,
    side: THREE.DoubleSide,
  });
  disposables.push(mat);

  const mesh = new THREE.InstancedMesh(cardGeo, mat, count);
  mesh.name = name;
  mesh.frustumCulled = false;
  const idMat = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    mesh.setMatrixAt(i, idMat);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

export function createMillionCrowdRiver(spec: SpecialMillionCrowdRiverSpec): MillionCrowdRiverRuntime {
  const group = new THREE.Group();
  group.name = 'spectacle-million-crowd-river';

  const loadErrors: string[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const clusterCount = Math.max(120, Math.min(800, Math.round(spec.clusterCount || 640)));
  const useAnimSheets = Boolean(spec.animatedClusterSheets && spec.animatedClusterSheets.length > 0);
  const israelUrls = useAnimSheets ? (spec.animatedClusterSheets ?? []) : spec.clusterSources;

  const atlasCanvas = document.createElement('canvas');
  atlasCanvas.width = 4;
  atlasCanvas.height = 4;
  const atlasTex = new THREE.CanvasTexture(atlasCanvas);
  atlasTex.colorSpace = THREE.SRGBColorSpace;
  atlasTex.generateMipmaps = true;
  atlasTex.minFilter = THREE.LinearMipmapLinearFilter;
  atlasTex.magFilter = THREE.LinearFilter;
  disposables.push(atlasTex);

  const loadList = (urls: string[]) =>
    Promise.all(
      urls.map((src) =>
        loadImageAsync(resolveAssetUrl(src)).catch((err: unknown) => {
          loadErrors.push(String(err));
          return null;
        }),
      ),
    );

  const israelReady = loadList(israelUrls).then((res) => {
    const valid = res.filter((im): im is HTMLImageElement => im !== null);
    if (valid.length > 0) {
      atlasTex.image = useAnimSheets ? buildAnimatedClusterAtlas(valid) : buildStaticClusterAtlas(valid);
      atlasTex.needsUpdate = true;
    }
  });

  const makeUniforms = (tex: THREE.Texture, animRows: number, strideRate: number) => ({
    uAtlas: { value: tex },
    uAnimRows: { value: animRows },
    uStrideRate: { value: strideRate },
    uTime: { value: 0 },
    uMode: { value: 0 },
    uMinX: { value: -145 },
    uMaxX: { value: -111 },
    uCenterZ: { value: 0 },
    uHalfWidthZ: { value: 24 },
    uFlowSpeed: { value: 0 },
    uDensity: { value: 0.9 },
    uTorchIntensity: { value: 0 },
    uDustIntensity: { value: 0.2 },
    uFogDensity: { value: 0.0022 },
    uTint: { value: new THREE.Color() },
    uRockColor: { value: new THREE.Color() },
    uTorchColor: { value: new THREE.Color() },
    uShallowColor: { value: new THREE.Color() },
    uFogColor: { value: new THREE.Color() },
  });

  const sharedUniforms = makeUniforms(atlasTex, useAnimSheets ? 4 : 1, 5.4);
  const clusterMesh = createClusterMesh(clusterCount, 'million-crowd-clusters', sharedUniforms, disposables);
  group.add(clusterMesh);

  const ribbonGeo = new THREE.PlaneGeometry(540, 44, 120, 16);
  ribbonGeo.rotateX(-Math.PI / 2);
  ribbonGeo.translate(85, 0, 0);
  disposables.push(ribbonGeo);

  const ribbonMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    vertexShader: RIBBON_VERT,
    fragmentShader: RIBBON_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  disposables.push(ribbonMat);
  const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonMesh.name = 'million-crowd-ribbon';
  ribbonMesh.frustumCulled = false;
  group.add(ribbonMesh);

  const dustGeo = new THREE.PlaneGeometry(460, 36, 48, 6);
  dustGeo.rotateX(-Math.PI / 2);
  dustGeo.translate(75, 0, 0);
  disposables.push(dustGeo);

  const dustMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    vertexShader: DUST_VERT,
    fragmentShader: DUST_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  disposables.push(dustMat);
  const dustMesh = new THREE.Mesh(dustGeo, dustMat);
  dustMesh.name = 'million-crowd-dust-veil';
  dustMesh.frustumCulled = false;
  group.add(dustMesh);

  // 可选法老追兵大军走廊（4 帧真步态军阵集群 + 沙尘扬起）
  const hasPursuers = Boolean(spec.pursuerSources && spec.pursuerSources.length > 0 && spec.pursuerActs);
  let pursuerReady: Promise<void> = Promise.resolve();
  let pursuerUniforms: ReturnType<typeof makeUniforms> | null = null;
  let pursuerGroup: THREE.Group | null = null;
  let pursuerDustMesh: THREE.Mesh | null = null;

  if (hasPursuers && spec.pursuerSources) {
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 4;
    pCanvas.height = 4;
    const pTex = new THREE.CanvasTexture(pCanvas);
    pTex.colorSpace = THREE.SRGBColorSpace;
    pTex.generateMipmaps = true;
    pTex.minFilter = THREE.LinearMipmapLinearFilter;
    pTex.magFilter = THREE.LinearFilter;
    disposables.push(pTex);

    pursuerReady = loadList(spec.pursuerSources).then((res) => {
      const valid = res.filter((im): im is HTMLImageElement => im !== null);
      if (valid.length > 0) {
        pTex.image = buildAnimatedClusterAtlas(valid);
        pTex.needsUpdate = true;
      }
    });

    pursuerUniforms = makeUniforms(pTex, 4, 6.2);
    pursuerGroup = new THREE.Group();
    pursuerGroup.name = 'pharaoh-pursuer-legions';
    const pCount = Math.max(80, Math.min(480, Math.round(spec.pursuerClusterCount || 320)));
    const pClusterMesh = createClusterMesh(pCount, 'pharaoh-pursuer-clusters', pursuerUniforms, disposables);
    pursuerGroup.add(pClusterMesh);

    const pDustMat = new THREE.ShaderMaterial({
      uniforms: pursuerUniforms,
      vertexShader: DUST_VERT,
      fragmentShader: DUST_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposables.push(pDustMat);
    pursuerDustMesh = new THREE.Mesh(dustGeo, pDustMat);
    pursuerDustMesh.name = 'pharaoh-pursuer-dust';
    pursuerDustMesh.frustumCulled = false;
    pursuerGroup.add(pursuerDustMesh);
    group.add(pursuerGroup);
  }

  const readyPromise = Promise.all([israelReady, pursuerReady]).then(() => undefined);

  const syncUniformSet = (
    u: ReturnType<typeof makeUniforms>,
    cfg: SpecialMillionCrowdRiverActSpec,
    p: MillionCrowdRiverUpdateParams,
    isNightOrDawn: boolean,
  ) => {
    u.uTime.value = p.timeSec;
    u.uMode.value = cfg.mode === 'crossing' ? 1.0 : 0.0;
    u.uMinX.value = cfg.minX;
    u.uMaxX.value = cfg.maxX;
    u.uCenterZ.value = cfg.centerZ ?? 0;
    u.uHalfWidthZ.value = cfg.halfWidthZ;
    u.uFlowSpeed.value = cfg.flowSpeed;
    u.uDensity.value = cfg.density;
    u.uTorchIntensity.value = isNightOrDawn ? cfg.torchIntensity : cfg.torchIntensity * 0.2;
    u.uDustIntensity.value = cfg.dustIntensity;
    u.uFogDensity.value = p.fogDensity;
    u.uTint.value.copy(p.spriteTint).multiplyScalar(1.10);
    u.uRockColor.value.copy(p.palette.rock);
    u.uTorchColor.value.copy(p.torchColor);
    u.uShallowColor.value.copy(p.palette.waterShallow);
    u.uFogColor.value.copy(p.palette.fog);
  };

  const update = (p: MillionCrowdRiverUpdateParams): void => {
    const actCfg = spec.acts[p.actIndex];
    const pCfg = spec.pursuerActs?.[p.actIndex];
    const showIsrael = Boolean(actCfg && actCfg.visible);
    const showPursuers = Boolean(pursuerGroup && pursuerUniforms && pCfg && pCfg.visible);

    group.visible = showIsrael || showPursuers;
    if (!group.visible) return;

    const isNightOrDawn = p.celestialHour >= 18.0 || p.celestialHour <= 5.9;
    clusterMesh.visible = showIsrael;
    ribbonMesh.visible = showIsrael;
    if (showIsrael && actCfg) {
      syncUniformSet(sharedUniforms, actCfg, p, isNightOrDawn);
      dustMesh.visible = actCfg.dustIntensity > 0.02;
    } else {
      dustMesh.visible = false;
    }

    if (pursuerGroup && pursuerUniforms) {
      pursuerGroup.visible = showPursuers;
      if (showPursuers && pCfg) {
        syncUniformSet(pursuerUniforms, pCfg, p, isNightOrDawn);
        if (pursuerDustMesh) pursuerDustMesh.visible = pCfg.dustIntensity > 0.02;
      }
    }
  };

  const dispose = (): void => {
    disposables.forEach((d) => d.dispose());
  };

  return {
    group,
    loadErrors,
    waitReady: () => readyPromise,
    update,
    dispose,
  };
}
