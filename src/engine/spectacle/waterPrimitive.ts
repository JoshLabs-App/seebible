import * as THREE from 'three';
import type { SpecialMoodPalette } from './moodPalette';

export interface WaterPrimitiveParams {
  timeSec: number;
  waterLevel: number;
  stormIntensity: number;
  seaParting: number;
  sunDir: THREE.Vector3;
  palette: SpecialMoodPalette;
  visible: boolean;
}

export interface WaterPrimitiveRuntime {
  group: THREE.Group;
  update: (params: WaterPrimitiveParams) => void;
  getSurfaceHeight: (x: number, z: number, waterLevel: number, storm: number, parting: number, timeSec: number) => number;
  dispose: () => void;
}

const WATER_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uStorm;
  uniform float uParting;
  uniform float uWaterLevel;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vCrest;
  varying float vShoreRim;

  void main() {
    vec3 pos = position;
    float amp = mix(0.08, 1.82, uStorm);
    float w1 = sin(pos.x * 0.21 + uTime * 1.65) * cos(pos.z * 0.18 + uTime * 1.35);
    float w2 = sin((pos.x * 0.72 - pos.z * 0.60) * 0.36 + uTime * 2.45) * 0.48;
    float w3 = cos(pos.x * 0.54 + pos.z * 0.46 - uTime * 3.1) * 0.28;
    float wave = (w1 + w2 + w3) * amp;

    // 368m 无边红海通道：x ∈ [-112, +264]，|z| < 18.0 裁剪露出 36m 干地大道
    float inGulf = smoothstep(-114.0, -106.0, pos.x) * (1.0 - smoothstep(258.0, 266.0, pos.x));
    float absZ = abs(pos.z);
    float corridor = (1.0 - smoothstep(16.4, 18.2, absZ)) * inGulf * uParting;
    float rimSwell = exp(-pow((absZ - 19.2) / 2.4, 2.0)) * inGulf * uParting * 1.45;

    float finalY = uWaterLevel + wave * (1.0 - corridor * 0.94) + rimSwell - corridor * 3.8;

    float dx = cos(pos.x * 0.18 + uTime * 1.45) * 0.18 * amp;
    float dz = -sin(pos.z * 0.16 + uTime * 1.15) * 0.16 * amp;

    vec3 displaced = vec3(pos.x, finalY, pos.z);
    vWorldPos = (modelMatrix * vec4(displaced, 1.0)).xyz;
    vNormal = normalize(vec3(-dx, 1.0, -dz));
    vShoreRim = rimSwell;
    vCrest = clamp((wave / max(0.2, amp)) * 0.5 + 0.5, 0.0, 1.0);
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(displaced, 1.0);
  }
`;

const WATER_FRAG = /* glsl */ `
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uFoamColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uStorm;
  uniform float uParting;
  uniform float uTime;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vCrest;
  varying float vShoreRim;

  void main() {
    float inGulf = smoothstep(-114.0, -106.0, vWorldPos.x) * (1.0 - smoothstep(258.0, 266.0, vWorldPos.x));
    float corridorCut = (1.0 - smoothstep(16.4, 18.0, abs(vWorldPos.z))) * inGulf * uParting;
    if (corridorCut > 0.45) discard;

    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 N = normalize(vNormal);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);

    float waveBand = sin(vWorldPos.x * 0.75 - vWorldPos.z * 0.65 + uTime * 2.8) * 0.5 + 0.5;
    vec3 baseWater = mix(uDeepColor, uShallowColor, clamp(vCrest * 0.62 + vShoreRim * 0.25, 0.0, 1.0));
    float sunSpec = pow(max(dot(reflect(-normalize(uSunDir), N), V), 0.0), 34.0);
    float crestFoam = smoothstep(0.68 - uStorm * 0.26, 0.96, vCrest + waveBand * 0.15) * (0.12 + uStorm * 0.66);

    vec3 rimTint = mix(uShallowColor * 1.35, uSunColor * 0.65 + uShallowColor * 0.55, 0.42);
    vec3 col = mix(baseWater, rimTint, clamp(fresnel * 0.55, 0.0, 0.72));
    col += uSunColor * sunSpec * 0.46;
    col = mix(col, uFoamColor, clamp(crestFoam + vShoreRim * 0.22, 0.0, 0.68));

    float alpha = mix(0.86, 0.94, fresnel * 0.5) * (1.0 - smoothstep(0.24, 0.45, corridorCut));
    gl_FragColor = vec4(col, alpha);
  }
`;

// ── 过红海专用：高细分半透明卷浪立体水墙着色器 ──
const WALL_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uParting;
  uniform float uSideSign; // -1 北墙, +1 南墙
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec3 pos = position;
    // yRatio: 0 贴近海床干地边，1 为水墙顶部卷浪峰
    float yRatio = clamp(uv.y, 0.0, 1.0);
    // 优雅内凹海浪弧面：底部稳贴海床，中段微压向通道，顶部回卷浪冠（平滑避免僵硬竖褶帘感）
    float curlZ = -uSideSign * (sin(yRatio * 3.14159) * 2.2 - pow(yRatio, 2.2) * 1.6);
    float waveRipple = sin(pos.x * 0.16 - uTime * 2.8 + yRatio * 2.6) * 0.55 * yRatio;
    float surgeY = sin(pos.x * 0.22 + uTime * 2.2) * 0.52 * yRatio;

    pos.z += (curlZ + uSideSign * waveRipple);
    pos.y = (pos.y + 10.5) * max(0.02, uParting) + surgeY;

    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(normalMatrix * normalize(vec3(waveRipple * 0.22, 0.32, -uSideSign)));
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WALL_FRAG = /* glsl */ `
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uFoamColor;
  uniform vec3 uSunColor;
  uniform float uTime;
  uniform float uParting;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    float xFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
    float yRatio = clamp(vUv.y, 0.0, 1.0);

    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 N = normalize(vNormal);
    float fresnel = pow(1.0 - abs(dot(N, V)), 1.65);

    // 有机交错海浪水脉与焦散折射波纹（消除密集垂直窗帘条纹）
    float streamA = sin(vWorldPos.x * 0.72 + yRatio * 5.2 - uTime * 2.6) * 0.5 + 0.5;
    float streamB = cos(vWorldPos.x * 1.35 - yRatio * 9.5 - uTime * 4.4) * 0.5 + 0.5;
    float caustic = smoothstep(0.25, 0.88, streamA * 0.55 + streamB * 0.45);

    // 清澈宝石青蓝内部透射（保留水体质感与远景景深层次）
    vec3 deepAqua = uDeepColor * 1.25 + vec3(0.0, 0.10, 0.18);
    vec3 brightCyan = mix(uShallowColor * 1.75 + vec3(0.02, 0.14, 0.20), uFoamColor, 0.22);
    vec3 waterCol = mix(deepAqua, brightCyan, clamp(0.32 + yRatio * 0.46 + caustic * 0.38 + fresnel * 0.38, 0.0, 1.0));
    waterCol += (uShallowColor + vec3(0.0, 0.10, 0.14)) * fresnel * 0.52 + uSunColor * fresnel * 0.10;

    // 柔和羽化顶冠浪沫与水脚激浪白沫
    float topFoam = smoothstep(0.76, 0.96, yRatio) * (0.58 + 0.42 * streamA);
    float baseFoam = (1.0 - smoothstep(0.0, 0.16, yRatio)) * (0.45 + 0.45 * streamB);
    float foamMask = clamp(topFoam + baseFoam + smoothstep(0.78, 0.98, caustic) * 0.24, 0.0, 0.88);
    vec3 col = mix(waterCol, uFoamColor * 1.12, foamMask);

    float topAlphaFade = 1.0 - smoothstep(0.90, 1.0, yRatio) * 0.35;
    float alpha = mix(0.46, 0.82, max(fresnel * 0.50, foamMask)) * xFade * topAlphaFade * uParting;
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createWaterPrimitive(): WaterPrimitiveRuntime {
  const group = new THREE.Group();
  group.name = 'spectacle-water';

  // 1. 无边海平面（980x980 直抵海天一线地平线）
  const geo = new THREE.PlaneGeometry(980, 980, 136, 124);
  geo.rotateX(-Math.PI / 2);
  geo.translate(76, 0, 0);

  const uniforms = {
    uTime: { value: 0 },
    uStorm: { value: 0 },
    uParting: { value: 0 },
    uWaterLevel: { value: 0 },
    uDeepColor: { value: new THREE.Color() },
    uShallowColor: { value: new THREE.Color() },
    uFoamColor: { value: new THREE.Color() },
    uSunColor: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, -0.5) },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: WATER_VERT,
    fragmentShader: WATER_FRAG,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'water-surface';
  group.add(mesh);

  // 2. 红海左右高细分半透明立体卷浪水墙（384m 长 × 21.0m 高，中心 x=+76，贯穿 x=-116..+268 无边海域）
  const wallGeo = new THREE.PlaneGeometry(384, 21.0, 148, 36);
  const createWall = (sideSign: number, name: string) => {
    const wUniforms = {
      uTime: { value: 0 },
      uParting: { value: 0 },
      uSideSign: { value: sideSign },
      uDeepColor: { value: new THREE.Color() },
      uShallowColor: { value: new THREE.Color() },
      uFoamColor: { value: new THREE.Color() },
      uSunColor: { value: new THREE.Color() },
    };
    const wMat = new THREE.ShaderMaterial({
      uniforms: wUniforms,
      vertexShader: WALL_VERT,
      fragmentShader: WALL_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const wMesh = new THREE.Mesh(wallGeo, wMat);
    wMesh.name = name;
    wMesh.position.set(76, -0.4, sideSign * 17.8);
    wMesh.visible = false;
    group.add(wMesh);
    return { mesh: wMesh, mat: wMat, uniforms: wUniforms };
  };

  const northWall = createWall(-1, 'water-wall-north');
  const southWall = createWall(1, 'water-wall-south');

  const getSurfaceHeight = (
    x: number,
    z: number,
    waterLevel: number,
    storm: number,
    parting: number,
    timeSec: number,
  ): number => {
    const amp = THREE.MathUtils.lerp(0.08, 1.82, storm);
    const w1 = Math.sin(x * 0.21 + timeSec * 1.65) * Math.cos(z * 0.18 + timeSec * 1.35);
    const w2 = Math.sin((x * 0.72 - z * 0.60) * 0.36 + timeSec * 2.45) * 0.48;
    const w3 = Math.cos(x * 0.54 + z * 0.46 - timeSec * 3.1) * 0.28;
    const inGulf =
      THREE.MathUtils.smoothstep(x, -114.0, -106.0) * (1 - THREE.MathUtils.smoothstep(x, 258.0, 266.0));
    const corridor = (1 - THREE.MathUtils.smoothstep(Math.abs(z), 16.4, 18.2)) * inGulf * parting;
    return waterLevel + (w1 + w2 + w3) * amp * (1 - corridor * 0.94);
  };

  const update = (p: WaterPrimitiveParams): void => {
    group.visible = p.visible;
    if (!p.visible) return;
    uniforms.uTime.value = p.timeSec;
    uniforms.uStorm.value = p.stormIntensity;
    uniforms.uParting.value = p.seaParting;
    uniforms.uWaterLevel.value = p.waterLevel;
    uniforms.uDeepColor.value.copy(p.palette.waterDeep);
    uniforms.uShallowColor.value.copy(p.palette.waterShallow);
    uniforms.uFoamColor.value.copy(p.palette.foam);
    uniforms.uSunColor.value.copy(p.palette.sun);
    uniforms.uSunDir.value.copy(p.sunDir).normalize();

    const showWalls = p.seaParting > 0.04;
    for (const wall of [northWall, southWall]) {
      wall.mesh.visible = showWalls;
      if (!showWalls) continue;
      wall.mesh.position.y = p.waterLevel - 0.35;
      wall.uniforms.uTime.value = p.timeSec;
      wall.uniforms.uParting.value = p.seaParting;
      wall.uniforms.uDeepColor.value.copy(p.palette.waterDeep);
      wall.uniforms.uShallowColor.value.copy(p.palette.waterShallow);
      wall.uniforms.uFoamColor.value.copy(p.palette.foam);
      wall.uniforms.uSunColor.value.copy(p.palette.sun);
    }
  };

  const dispose = (): void => {
    geo.dispose();
    mat.dispose();
    wallGeo.dispose();
    northWall.mat.dispose();
    southWall.mat.dispose();
  };

  return { group, update, getSurfaceHeight, dispose };
}
