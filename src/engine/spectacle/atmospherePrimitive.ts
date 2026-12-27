import * as THREE from 'three';
import { readRainbowColorsFromTokens, type SpecialMoodPalette } from './moodPalette';

export interface AtmospherePrimitiveParams {
  timeSec: number;
  rainIntensity: number;
  lightningIntensity: number;
  rainbowVisibility: number;
  starsVisibility: number;
  palette: SpecialMoodPalette;
}

export interface AtmospherePrimitiveRuntime {
  group: THREE.Group;
  update: (params: AtmospherePrimitiveParams) => void;
  dispose: () => void;
}

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uSkyTop;
  uniform vec3 uSkyHorizon;
  uniform float uLightningFlash;
  varying vec3 vWorldDir;

  void main() {
    float h = clamp(vWorldDir.y * 1.15 + 0.08, 0.0, 1.0);
    vec3 col = mix(uSkyHorizon, uSkyTop, pow(h, 0.65));
    col += vec3(uLightningFlash * 0.24);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const RAINBOW_VERT = /* glsl */ `
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RAINBOW_FRAG = /* glsl */ `
  uniform vec3 uC0;
  uniform vec3 uC1;
  uniform vec3 uC2;
  uniform vec3 uC3;
  uniform vec3 uC4;
  uniform vec3 uC5;
  uniform float uOpacity;
  varying vec3 vLocalPos;

  void main() {
    // 基于 RingGeometry(20.0, 25.5) 本地极坐标精确计算七彩径向光谱与半圆弧端羽化
    float dist = length(vLocalPos.xy);
    float r = clamp((dist - 20.0) / 5.5, 0.0, 1.0);
    float radialFade = pow(sin(r * 3.14159265), 1.05);
    float theta = atan(vLocalPos.y, vLocalPos.x) / 3.14159265;
    float arcFade = smoothstep(0.02, 0.16, theta) * smoothstep(0.98, 0.84, theta);

    float band = r * 5.0;
    vec3 col = uC0;
    if (band < 1.0) col = mix(uC0, uC1, band);
    else if (band < 2.0) col = mix(uC1, uC2, band - 1.0);
    else if (band < 3.0) col = mix(uC2, uC3, band - 2.0);
    else if (band < 4.0) col = mix(uC3, uC4, band - 3.0);
    else col = mix(uC4, uC5, band - 4.0);

    // 微提色度以穿过晨雾保持柔和可见的立约虹彩
    float alpha = radialFade * arcFade * uOpacity;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col * 1.15, alpha);
  }
`;

/** 用纯数学 RGBA DataTexture 生成柔边圆斑（零颜色字面量） */
function createSoftParticleTexture(): THREE.DataTexture {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / (size - 1)) * 2 - 1;
      const v = (y / (size - 1)) * 2 - 1;
      const distSq = u * u + v * v;
      const alpha = Math.exp(-distSq / 0.22) * Math.max(0, 1 - distSq);
      const idx = (y * size + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

export function createAtmospherePrimitive(): AtmospherePrimitiveRuntime {
  const group = new THREE.Group();
  group.name = 'spectacle-atmosphere';

  // 1. 天空渐变穹顶（扩至 520m 覆盖无边海天一线）
  const skyGeo = new THREE.SphereGeometry(520, 32, 20);
  const skyUniforms = {
    uSkyTop: { value: new THREE.Color() },
    uSkyHorizon: { value: new THREE.Color() },
    uLightningFlash: { value: 0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.name = 'sky-dome';
  group.add(skyMesh);

  const softDotTex = createSoftParticleTexture();

  // 2. 不画雨粒子（D-389，JOSHUA「白色的东西从上往下走，不好看」）：
  //    暴雨只靠天色、闪电与浪表现；章节数据里的 rainIntensity 保留但不再画粒子，门禁 check-no-wind-lines.mjs 拦下落粒子。

  // 3. 柔光星空点阵
  const starCount = 520;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(0.18 + Math.random() * 0.82);
    const r = 460;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    size: 7.2,
    map: softDotTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.name = 'night-stars';
  group.add(starPoints);

  // 4. 光谱柔和渐变彩虹弧（真极坐标着色器，完整跨越亚拉拉天际）
  const rainbowTokens = readRainbowColorsFromTokens();
  const rainbowGeo = new THREE.RingGeometry(20.0, 25.5, 96, 1, 0, Math.PI);
  const rainbowUniforms = {
    uC0: { value: rainbowTokens.bands[0] },
    uC1: { value: rainbowTokens.bands[1] },
    uC2: { value: rainbowTokens.bands[2] },
    uC3: { value: rainbowTokens.bands[3] },
    uC4: { value: rainbowTokens.bands[4] },
    uC5: { value: rainbowTokens.bands[5] },
    uOpacity: { value: 0 },
  };
  const rainbowMat = new THREE.ShaderMaterial({
    uniforms: rainbowUniforms,
    vertexShader: RAINBOW_VERT,
    fragmentShader: RAINBOW_FRAG,
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
  });
  const rainbowMesh = new THREE.Mesh(rainbowGeo, rainbowMat);
  rainbowMesh.name = 'rainbow-covenant-arc';
  rainbowMesh.renderOrder = 2;
  rainbowMesh.position.set(0, -2.5, -28);
  rainbowMesh.rotation.y = 0.16;
  group.add(rainbowMesh);

  const update = (p: AtmospherePrimitiveParams): void => {
    const pulse =
      p.lightningIntensity > 0.02
        ? Math.max(0, Math.sin(p.timeSec * 9.5) * Math.sin(p.timeSec * 3.7)) * p.lightningIntensity
        : 0;
    skyUniforms.uSkyTop.value.copy(p.palette.skyTop);
    skyUniforms.uSkyHorizon.value.copy(p.palette.skyHorizon);
    skyUniforms.uLightningFlash.value = pulse;

    starPoints.visible = p.starsVisibility > 0.03;
    if (starPoints.visible) {
      starMat.color.copy(p.palette.sun).lerp(p.palette.foam, 0.58);
      starMat.opacity = THREE.MathUtils.clamp(p.starsVisibility * 0.94, 0, 0.96);
    }

    rainbowMesh.visible = p.rainbowVisibility > 0.03;
    if (rainbowMesh.visible) {
      rainbowUniforms.uOpacity.value = p.rainbowVisibility * 0.94;
    }
  };

  const dispose = (): void => {
    skyGeo.dispose();
    skyMat.dispose();
    softDotTex.dispose();
    starGeo.dispose();
    starMat.dispose();
    rainbowGeo.dispose();
    rainbowMat.dispose();
  };

  return { group, update, dispose };
}
