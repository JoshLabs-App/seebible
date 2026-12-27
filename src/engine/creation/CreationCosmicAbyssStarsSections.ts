/** 创世天象：太初活水流体场、渊面水波、分水粒子流与第四日深空星海分段构建（自 CreationCosmicSolarMoonBuilder 原样拆出）。 */
import * as THREE from 'three';
import type { CosmicRigBuildContext } from './CreationCosmicSolarMoonBuilder';
import { resolveAssetUrl } from '../../utils/assetUrl';

export function detRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function buildCosmicFluidBackdrop(c: CosmicRigBuildContext) {
  const { palette, disposables } = c;
  // ── 0. 全屏太初深渊活水流体场（从第 1 节起整个空间即浸润在缓慢翻涌的液态水纹与暗流之中，第四日星海展开时自然退隐） ──
  const fluidBackdropGeo = new THREE.PlaneGeometry(26, 36);
  const fluidBackdropMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uFluidBg: { value: 1 },
      uLight: { value: 0 },
      uSpirit: { value: 1 },
      uSpiritUv: { value: new THREE.Vector2(0.5, 0.5) },
      uAbyss: { value: palette.abyssBg.clone() },
      uDeep: { value: palette.earthDeep.clone() },
      uShallow: { value: palette.earthShallow.clone() },
      uOchre: { value: palette.earthOchre.clone() },
      uCyan: { value: palette.spiritCyan.clone() },
      uGold: { value: palette.starGold.clone() },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFluidBg;
      uniform float uLight;
      uniform float uSpirit;
      uniform vec2 uSpiritUv;
      uniform vec3 uAbyss;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uOchre;
      uniform vec3 uCyan;
      uniform vec3 uGold;
      varying vec2 vUv;

      float hash2(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }
      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float fbm2(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += a * noise2(p);
          p = rot * p * 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        if (uFluidBg < 0.005) discard;
        vec2 uv = (vUv - 0.5) * vec2(2.2, 3.2);
        // 极缓慢呼吸涌动的深海/母体羊水般浓稠流体纹路
        float breath = 0.96 + 0.04 * sin(uTime * 0.14);
        vec2 q = vec2(
          fbm2(uv * 1.15 * breath + vec2(uTime * 0.011, -uTime * 0.009)),
          fbm2(uv * 1.15 * breath + vec2(-uTime * 0.010, uTime * 0.012) + 5.2)
        );
        vec2 r = vec2(
          fbm2(uv * 1.65 + 2.4 * q + vec2(1.7, 9.2) + uTime * 0.008),
          fbm2(uv * 1.65 + 2.4 * q + vec2(8.3, 2.8) - uTime * 0.007)
        );
        float f = fbm2(uv * 1.4 + 2.2 * r);
        float ridge = pow(clamp(1.0 - abs(f * 2.0 - 1.0), 0.0, 1.0), 2.6);

        // 关键物理法则：未造光前 (uLight=0) 背景深渊完全无环境光（纯黑），唯独神的灵游走所到之处照亮周围一小片深海水流！
        vec2 dSp = (vUv - uSpiritUv) * vec2(1.0, 1.55);
        float spiritSpot = exp(-dot(dSp, dSp) * 20.0) * uSpirit;

        // 当第一日「要有光」出现光体（左上 vUv=(0.24, 0.72)）时，光体照亮深海母体水境
        vec2 dLight = (vUv - vec2(0.24, 0.72)) * vec2(1.0, 1.35);
        float lightBodyHalo = exp(-dot(dLight, dLight) * 1.85) * uLight;

        float illum = clamp(spiritSpot * 0.92 + lightBodyHalo * 0.75, 0.0, 1.0);

        // 融合万米深海的幽蓝与母亲子宫般温润内敛的暖琥珀色底韵
        vec3 pitchAbyss = uAbyss * (0.28 + 0.72 * uLight);
        vec3 deepSeaTone = mix(uDeep, uShallow, smoothstep(0.25, 0.85, f));
        vec3 wombWarmTone = mix(uOchre * 0.45, uGold * 0.58, ridge);
        vec3 litFluid = mix(deepSeaTone, wombWarmTone, 0.26 + 0.18 * uLight) * (0.52 + 0.68 * ridge);
        litFluid += mix(uCyan, uGold, 0.42) * ridge * spiritSpot * 0.36;

        vec3 col = mix(pitchAbyss, litFluid, illum);
        gl_FragColor = vec4(col, uFluidBg * 0.96);
      }
    `,
  });
  const fluidBackdropMesh = new THREE.Mesh(fluidBackdropGeo, fluidBackdropMat);
  fluidBackdropMesh.position.set(0, 0, -15.8);
  fluidBackdropMesh.renderOrder = -10;
  disposables.push(fluidBackdropGeo, fluidBackdropMat);
  return { fluidBackdropMat, fluidBackdropMesh };
}

export function buildCosmicAbyssWater(c: CosmicRigBuildContext) {
  const { palette, disposables } = c;
  // ── 1. 第 0–1 日：太初渊面水波（Tehom 暗海微澜，倒映神的灵与太初圣光） ──
  const abyssWaterGeo = new THREE.PlaneGeometry(11.5, 5.6, 48, 32);
  abyssWaterGeo.rotateX(-Math.PI * 0.43);
  const abyssWaterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uSpirit: { value: 1 },
      uLight: { value: 0 },
      uDeep: { value: palette.earthDeep.clone() },
      uCyan: { value: palette.spiritCyan.clone() },
      uAtmo: { value: palette.atmoColor.clone() },
      uSunCore: { value: palette.sunCore.clone() },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w1 = sin(p.x * 1.6 + uTime * 0.55) * cos(p.z * 1.9 - uTime * 0.42);
        float w2 = sin((p.x * 2.9 - p.z * 2.4) + uTime * 0.78) * 0.45;
        vWave = (w1 + w2) * 0.5 + 0.5;
        p.y += (w1 + w2) * 0.055;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uSpirit;
      uniform float uLight;
      uniform vec3 uDeep;
      uniform vec3 uCyan;
      uniform vec3 uAtmo;
      uniform vec3 uSunCore;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vec2 c = vUv - vec2(0.5, 0.52);
        float fadeX = smoothstep(0.5, 0.12, abs(c.x));
        float fadeY = smoothstep(0.5, 0.10, abs(c.y));
        float ripple = sin(vUv.x * 28.0 + uTime * 0.9) * cos(vUv.y * 22.0 - uTime * 0.7);
        float crest = smoothstep(0.35, 0.92, vWave + ripple * 0.18);
        float centerColumn = exp(-c.x * c.x * 9.5);
        vec3 spiritReflect = mix(uDeep, mix(uAtmo, uCyan, 0.55), crest * 0.75) * (0.45 + 0.85 * centerColumn);
        vec3 lightReflect = mix(uDeep, uSunCore, crest * centerColumn * 0.88);
        vec3 col = mix(spiritReflect, lightReflect, clamp(uLight * 0.85, 0.0, 1.0));
        float alpha = fadeX * fadeY * (0.16 + 0.36 * crest * centerColumn) * uOpacity * max(uSpirit, uLight * 0.8);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const abyssWaterMesh = new THREE.Mesh(abyssWaterGeo, abyssWaterMat);
  abyssWaterMesh.position.set(0, -1.42, -1.1);
  disposables.push(abyssWaterGeo, abyssWaterMat);
  return { abyssWaterMat, abyssWaterMesh };
}

export function buildCosmicWaterDivision(c: CosmicRigBuildContext) {
  const { palette, disposables } = c;
  // ── 1b. 第二日「将水分为上下」三维升腾分水粒子流（从下水球面缓慢剥离升入上水天穹） ──
  const divideCount = 320;
  const divideDirs = new Float32Array(divideCount * 3);
  const divideSeeds = new Float32Array(divideCount * 3);
  for (let i = 0; i < divideCount; i++) {
    const u = detRand(i * 19 + 5) * 2 - 1;
    const th = detRand(i * 37 + 11) * Math.PI * 2;
    const sq = Math.sqrt(Math.max(0, 1 - u * u));
    divideDirs[i * 3] = sq * Math.cos(th);
    divideDirs[i * 3 + 1] = u;
    divideDirs[i * 3 + 2] = sq * Math.sin(th);
    divideSeeds[i * 3] = detRand(i * 53 + 17); // 粒子个体延迟与周期偏移
    divideSeeds[i * 3 + 1] = 0.55 + detRand(i * 67 + 23) * 0.85; // 粒子尺寸
    divideSeeds[i * 3 + 2] = (detRand(i * 79 + 29) - 0.5) * 1.4; // 旋流角速度
  }
  const waterDivideGeo = new THREE.BufferGeometry();
  waterDivideGeo.setAttribute('position', new THREE.BufferAttribute(divideDirs, 3));
  waterDivideGeo.setAttribute('aSeed', new THREE.BufferAttribute(divideSeeds, 3));
  const waterDivideMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSplit: { value: 0 },
      uAtmo: { value: palette.atmoColor.clone() },
      uSnow: { value: palette.earthSnow.clone() },
      uCyan: { value: palette.spiritCyan.clone() },
    },
    vertexShader: `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uSplit;
      varying float vAlpha;
      varying float vMix;
      void main() {
        vec3 dir = normalize(position);
        // 缓慢升腾波次：uSplit 从 0->1 推进时，水汽流束从球面 r=1.04 缓缓剥离上升至上水层 r=1.34，并持续缓慢循环升腾
        float cycle = fract(uTime * 0.085 + aSeed.x);
        float lift = smoothstep(0.0, 0.88, uSplit) * (0.25 + 0.75 * cycle);
        float radius = mix(1.03, 1.33, lift);
        float swirl = uTime * 0.14 + aSeed.z * lift * 0.85;
        float cs = cos(swirl);
        float sn = sin(swirl);
        vec3 p = dir * radius;
        p.xz = mat2(cs, -sn, sn, cs) * p.xz;

        // 在球体边缘（limb）更明显，呈现环绕水球向苍穹升腾的立体水幕感
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float limbBoost = 0.45 + 0.55 * (1.0 - abs(dot(normalize(normalMatrix * dir), vec3(0.0, 0.0, 1.0))));
        float fadeCycle = sin(cycle * 3.14159265);
        vAlpha = fadeCycle * limbBoost * sin(clamp(uSplit, 0.0, 1.0) * 3.14159265 * 0.82 + 0.18);
        vMix = lift;
        gl_PointSize = clamp(aSeed.y * 24.0 / max(1.0, -mv.z), 2.0, 8.5);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uSplit;
      uniform vec3 uAtmo;
      uniform vec3 uSnow;
      uniform vec3 uCyan;
      varying float vAlpha;
      varying float vMix;
      void main() {
        if (uSplit < 0.01) discard;
        vec2 d = gl_PointCoord - 0.5;
        float r = length(d) * 2.0;
        float soft = exp(-r * r * 3.4);
        vec3 col = mix(mix(uCyan, uAtmo, 0.45), uSnow, vMix * 0.72);
        float alpha = soft * vAlpha * smoothstep(0.0, 0.14, uSplit) * 0.76;
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const waterDividePoints = new THREE.Points(waterDivideGeo, waterDivideMat);
  disposables.push(waterDivideGeo, waterDivideMat);
  return { waterDivideMat, waterDividePoints };
}

export function buildCosmicStarfield(c: CosmicRigBuildContext) {
  const { palette, disposables, loader } = c;
  // ── 2. 第四日深空天幕：2600 颗多色温恒星 + 斜贯银河旋臂 + 创世星云帷幔 ──
  const deepSkyGroup = new THREE.Group();

  const starCount = 2600;
  const starPos = new Float32Array(starCount * 3);
  const starDrift = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const starSeed = new Float32Array(starCount * 2);
  for (let i = 0; i < starCount; i++) {
    const u = detRand(i * 17 + 3) * 2 - 1;
    const theta = detRand(i * 31 + 7) * Math.PI * 2;
    const r = 18 + detRand(i * 43 + 11) * 26;
    const sq = Math.sqrt(Math.max(0, 1 - u * u));
    starPos[i * 3] = r * sq * Math.cos(theta);
    starPos[i * 3 + 1] = r * u;
    starPos[i * 3 + 2] = -Math.abs(r * sq * Math.sin(theta)) - 4.0;

    // 第四日初：众星从外部深空无序飘入、旋聚归位的初始离散偏移
    starDrift[i * 3] = (detRand(i * 101 + 5) - 0.5) * 18.0;
    starDrift[i * 3 + 1] = (detRand(i * 107 + 9) - 0.5) * 16.0;
    starDrift[i * 3 + 2] = -detRand(i * 113 + 15) * 14.0;

    const pick = detRand(i * 59 + 13);
    const c =
      pick < 0.28
        ? palette.starGold
        : pick < 0.68
          ? palette.starText
          : pick < 0.88
            ? palette.galaxyArm
            : palette.nebulaRose;
    const br = 0.52 + detRand(i * 73 + 19) * 0.48;
    starCol[i * 3] = c.r * br;
    starCol[i * 3 + 1] = c.g * br;
    starCol[i * 3 + 2] = c.b * br;
    starSeed[i * 2] = 0.7 + detRand(i * 89 + 23) * 1.9;
    starSeed[i * 2 + 1] = detRand(i * 97 + 29) * Math.PI * 2;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aDrift', new THREE.BufferAttribute(starDrift, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  starGeo.setAttribute('aSeed', new THREE.BufferAttribute(starSeed, 2));
  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    uniforms: {
      uTime: { value: 0 },
      uStars: { value: 0 },
      uOrder: { value: 0 },
    },
    vertexShader: `
      attribute vec3 aDrift;
      attribute vec2 aSeed;
      uniform float uTime;
      uniform float uOrder;
      varying vec3 vCol;
      varying float vTwinkle;
      void main() {
        vCol = color;
        float chaos = pow(max(0.0, 1.0 - uOrder), 2.2);
        vec3 pos = position + aDrift * chaos;
        vTwinkle = 0.62 + 0.38 * sin(uTime * (0.9 + aSeed.x * 0.8) + aSeed.y);
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = clamp(aSeed.x * 38.0 / max(1.0, -mv.z), 1.6, 6.2);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uStars;
      varying vec3 vCol;
      varying float vTwinkle;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r = length(d) * 2.0;
        float core = exp(-r * r * 5.2);
        float spike = (exp(-abs(d.x) * 26.0) * exp(-abs(d.y) * 6.0) + exp(-abs(d.y) * 26.0) * exp(-abs(d.x) * 6.0)) * 0.35;
        float alpha = (core + spike) * vTwinkle * uStars;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(vCol * (1.0 + core * 0.5), alpha);
      }
    `,
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  deepSkyGroup.add(starPoints);
  disposables.push(starGeo, starMat);

  // 银河旋臂斜贯星盘（采样 /cosmic/milky_way_disk.webp + 体积核球柔光）
  const mwTex = loader.load(resolveAssetUrl('/cosmic/milky_way_disk.webp'));
  mwTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(mwTex);

  const galaxyGeo = new THREE.PlaneGeometry(20, 20);
  const galaxyMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      tDisk: { value: mwTex },
      uOpacity: { value: 0 },
      uCore: { value: palette.galaxyCore.clone() },
      uArm: { value: palette.galaxyArm.clone() },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDisk;
      uniform float uOpacity;
      uniform vec3 uCore;
      uniform vec3 uArm;
      varying vec2 vUv;
      void main() {
        vec4 tex = texture2D(tDisk, vUv);
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float edge = smoothstep(1.0, 0.22, r);
        float bulge = exp(-r * r * 6.5);
        vec3 col = tex.rgb * mix(uArm, uCore, bulge * 0.72 + 0.2) * 1.15 + uCore * bulge * 0.28;
        float lum = dot(tex.rgb, vec3(0.333));
        float alpha = clamp((lum * 0.75 + bulge * 0.32) * edge * uOpacity * 0.58, 0.0, 0.65);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const galaxyMesh = new THREE.Mesh(galaxyGeo, galaxyMat);
  galaxyMesh.position.set(1.35, 2.45, -14.5);
  galaxyMesh.rotation.set(0.92, -0.34, 0.68);
  deepSkyGroup.add(galaxyMesh);
  disposables.push(galaxyGeo, galaxyMat);

  // 创世之柱星云柔纱（采样 /cosmic/nebula_pillars_atlas.webp 左上象限）
  const nebTex = loader.load(resolveAssetUrl('/cosmic/nebula_pillars_atlas.webp'));
  nebTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(nebTex);

  const nebulaGeo = new THREE.PlaneGeometry(8.5, 8.5);
  const nebulaMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      tNebula: { value: nebTex },
      uOpacity: { value: 0 },
      uRose: { value: palette.nebulaRose.clone() },
      uCyan: { value: palette.nebulaCyan.clone() },
      uGold: { value: palette.nebulaGold.clone() },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tNebula;
      uniform float uOpacity;
      uniform vec3 uRose;
      uniform vec3 uCyan;
      uniform vec3 uGold;
      varying vec2 vUv;
      void main() {
        vec2 atlasUv = vUv * 0.48 + vec2(0.01, 0.51);
        vec4 s = texture2D(tNebula, atlasUv);
        float r = length((vUv - 0.5) * 2.0);
        float mask = smoothstep(0.98, 0.18, r);
        vec3 tint = mix(uCyan, mix(uRose, uGold, vUv.y), 0.52);
        vec3 col = mix(s.rgb, s.rgb * tint * 1.4, 0.45);
        float lum = max(s.r, max(s.g, s.b));
        float alpha = lum * mask * uOpacity * 0.36;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const nebulaMesh = new THREE.Mesh(nebulaGeo, nebulaMat);
  nebulaMesh.position.set(2.2, 3.6, -13.2);
  nebulaMesh.rotation.z = -0.25;
  deepSkyGroup.add(nebulaMesh);
  disposables.push(nebulaGeo, nebulaMat);
  return { deepSkyGroup, starMat, starPoints, galaxyMat, galaxyMesh, nebulaMat };
}
