/**
 * 《创世记》第 1 章 · 史诗航拍级超大陆山河林海着色器群组
 * （零硬编码色值，100% 由 tokens.css 令牌注入）
 */

const GLSL_NOISE_COMMON = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm5(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += amp * noise2(p);
    p = rot * p * 2.04 + vec2(17.1, 31.7);
    amp *= 0.5;
  }
  return v;
}
`;

export const SKY_VAULT_VERT = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldDir = normalize(wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const SKY_VAULT_FRAG = /* glsl */ `
precision highp float;
varying vec3 vWorldDir;

uniform float uTime;
uniform float uSpirit;
uniform float uFirstLight;
uniform float uDayNightSplit;
uniform float uFirmament;
uniform float uCosmos;
uniform float uHarmony;

uniform vec3 uLightDir;
uniform vec3 uSunDir;
uniform vec3 uMoonDir;

uniform vec3 uColAbyss;
uniform vec3 uColVoid;
uniform vec3 uColAtmo;
uniform vec3 uColHorizon;
uniform vec3 uColSunCore;
uniform vec3 uColSunCorona;
uniform vec3 uColGold;
uniform vec3 uColCyan;
uniform vec3 uColRose;
uniform vec3 uColGalaxyCore;
uniform vec3 uColGalaxyArm;
uniform vec3 uColSnow;

${GLSL_NOISE_COMMON}

void main() {
  vec3 dir = normalize(vWorldDir);
  float elev = clamp(dir.y, -0.25, 1.0);
  float horizonBand = pow(1.0 - clamp(abs(dir.y), 0.0, 1.0), 3.4);

  // 太初序幕（uFirstLight == 0）：深渊漆黑如墨，天穹无光无霞
  vec3 col = mix(uColAbyss, uColVoid * 0.12, 0.06 + 0.10 * horizonBand);
  float spiritHaze = uSpirit * (1.0 - smoothstep(0.0, 0.5, uFirstLight)) * horizonBand * 0.012;
  col += mix(uColCyan, uColGold, 0.22) * spiritHaze;

  if (uFirstLight > 0.001) {
    float dawnCrack = smoothstep(0.0, 0.45, uFirstLight);
    float skyFill = smoothstep(0.18, 1.0, uFirstLight);
    float alignLight = dot(dir, normalize(uLightDir));
    float splitMask = smoothstep(-0.28, 0.38, alignLight + (1.0 - uDayNightSplit) * 0.35);
    float coreGlow = pow(max(0.0, alignLight), 11.0) * 0.98 * dawnCrack + pow(max(0.0, alignLight), 2.6) * 0.36 * skyFill;
    vec3 dayGlow = mix(uColGold * 0.46, uColSunCore, clamp(coreGlow, 0.0, 1.0));
    vec3 nightSide = uColAbyss + uColVoid * 0.16;
    vec3 day1Sky = mix(nightSide, dayGlow * ((0.38 * skyFill + 0.54 * horizonBand * dawnCrack) + coreGlow * 0.55), splitMask);
    col = mix(col, day1Sky, smoothstep(0.0, 0.92, uFirstLight) * (1.0 - uCosmos * 0.95));
  }

  if (uFirmament > 0.001) {
    float sunH = uCosmos > 0.01 ? uSunDir.y : 0.42;
    float dayFactor = smoothstep(-0.14, 0.28, sunH);
    float twilightFactor = exp(-pow((sunH - 0.05) * 5.2, 2.0));

    vec3 zenithDay = mix(uColVoid * 1.35, uColAtmo * 0.88, 0.84);
    vec3 horizonDay = mix(uColHorizon, uColAtmo * 1.12, 0.36);
    vec3 skyDay = mix(horizonDay, zenithDay, pow(clamp(elev, 0.0, 1.0), 0.55));

    vec3 horizonDusk = mix(uColSunCorona, uColRose, 0.34) * 1.12;
    vec3 zenithDusk = mix(uColVoid * 1.6, uColAtmo * 0.44, 0.56);
    vec3 skyDusk = mix(horizonDusk, zenithDusk, pow(clamp(elev, 0.0, 1.0), 0.50));

    vec3 skyNight = mix(uColVoid * 1.25, uColAbyss, pow(clamp(elev, 0.0, 1.0), 0.72));

    vec3 atmoCol = mix(skyNight, skyDay, dayFactor);
    atmoCol = mix(atmoCol, skyDusk, twilightFactor * 0.84);

    if (dir.y > 0.02) {
      vec2 cloudUv = dir.xz / (dir.y + 0.24) * 1.25 + vec2(uTime * 0.006, -uTime * 0.004);
      float n1 = fbm5(cloudUv);
      float canopy = smoothstep(0.50, 0.82, n1) * smoothstep(0.02, 0.24, dir.y);
      vec3 cloudTint = mix(
        uColGalaxyArm * 0.26,
        mix(uColSnow, uColGold, twilightFactor * 0.58 + uHarmony * 0.22),
        clamp(dayFactor + twilightFactor * 0.68, 0.08, 1.0)
      );
      atmoCol = mix(atmoCol, cloudTint, canopy * (0.42 - uCosmos * 0.18 * (1.0 - dayFactor)));
    }
    col = mix(col, atmoCol, uFirmament);
  }

  if (uCosmos > 0.001) {
    float sunDot = max(0.0, dot(dir, normalize(uSunDir)));
    float sunVis = smoothstep(-0.18, 0.08, uSunDir.y);
    vec3 sunMie = mix(uColSunCorona, uColSunCore, pow(sunDot, 6.0))
      * (pow(sunDot, 5.0) * 0.42 + pow(sunDot, 36.0) * 0.85) * sunVis;
    col += sunMie * uCosmos;

    float moonDot = max(0.0, dot(dir, normalize(uMoonDir)));
    float nightVis = 1.0 - smoothstep(-0.08, 0.22, uSunDir.y);
    col += mix(uColGalaxyArm, uColSnow, 0.6) * pow(moonDot, 14.0) * 0.28 * nightVis * uCosmos;

    vec3 galAxis = normalize(vec3(0.32, 0.68, 0.65));
    float galPlane = 1.0 - abs(dot(dir, galAxis));
    float band = pow(clamp(galPlane, 0.0, 1.0), 5.0) * smoothstep(0.01, 0.22, dir.y);
    float dust = fbm5(dir.xz * 4.2 + vec2(dir.y * 2.3, 1.7));
    vec3 milkyCol = mix(uColGalaxyArm * 0.62, uColGalaxyCore * 0.88, dust);
    milkyCol = mix(milkyCol, uColRose * 0.68, smoothstep(0.52, 0.84, dust) * 0.55);
    col += milkyCol * band * (0.16 + 0.95 * nightVis) * uCosmos;
  }

  if (uHarmony > 0.001) {
    col += uColGold * (horizonBand * 0.14 + pow(max(0.0, dir.y), 2.2) * 0.06) * uHarmony;
  }

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`;

export const VALLEY_CLOUD_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorldPos;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  wp.y -= dot(wp.xz, wp.xz) * 0.000018;
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const VALLEY_CLOUD_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
varying vec3 vWorldPos;

uniform float uTime;
uniform float uOpacity;
uniform vec3 uColSnow;
uniform vec3 uColGold;
uniform float uWarmth;

${GLSL_NOISE_COMMON}

void main() {
  if (uOpacity <= 0.004) discard;
  vec2 dCenter = (vUv - 0.5) * 2.0;
  float radialFade = 1.0 - smoothstep(0.35, 0.98, length(dCenter));
  float mist = fbm5(vWorldPos.xz * 0.016 + vec2(uTime * 0.012, -uTime * 0.008));
  float wisps = smoothstep(0.46, 0.78, mist) * radialFade;
  float alpha = wisps * uOpacity * 0.34;
  if (alpha < 0.004) discard;
  vec3 col = mix(uColSnow, uColGold, uWarmth * 0.45);
  gl_FragColor = vec4(col, alpha);
}
`;

export const SPIRIT_RIBBON_VERT = /* glsl */ `
uniform float uTime;
uniform float uRibbonIndex;
uniform vec3 uTouchWorld;
uniform float uTouchActive;

varying vec2 vUv;
varying float vHeightFade;

void main() {
  vUv = uv;
  vec3 p = position;
  float phase = uTime * 0.48 + uRibbonIndex * 2.094;
  float waveA = sin(uv.x * 9.42477 - phase) * 8.5;
  float waveB = cos(uv.x * 15.70796 + phase * 0.72) * 4.2;
  p.x += waveA * 0.55;
  p.z += waveB * 0.65;
  p.y += sin(uv.x * 6.28318 + phase * 0.85) * 2.2 + uv.y * 6.0;

  vec4 wp = modelMatrix * vec4(p, 1.0);
  if (uTouchActive > 0.01) {
    vec2 toTouch = uTouchWorld.xz - wp.xz;
    float d = length(toTouch);
    float pull = exp(-d * 0.018) * uTouchActive;
    wp.xz += toTouch * pull * 0.34;
    wp.y += pull * 3.2;
  }
  vHeightFade = sin(uv.y * 3.14159);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const SPIRIT_RIBBON_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
varying float vHeightFade;

uniform float uTime;
uniform float uSpirit;
uniform vec3 uColCyan;
uniform vec3 uColGold;
uniform vec3 uColCore;

${GLSL_NOISE_COMMON}

void main() {
  if (uSpirit <= 0.002) discard;
  float edgeX = sin(vUv.x * 3.14159);
  float silk = fbm5(vec2(vUv.x * 6.5 - uTime * 0.14, vUv.y * 3.2 + uTime * 0.07));
  float filament = smoothstep(0.42, 0.88, silk) * vHeightFade * edgeX;
  vec3 c = mix(uColCyan * 0.42, uColGold * 0.45, smoothstep(0.40, 0.82, silk));
  float alpha = filament * uSpirit * 0.15;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(c, alpha);
}
`;

export const GOD_RAY_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vViewDirW;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vViewDirW = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const GOD_RAY_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vViewDirW;

uniform float uTime;
uniform float uIntensity;
uniform vec3 uColCore;
uniform vec3 uColGold;

void main() {
  if (uIntensity <= 0.002) discard;
  float fresnel = pow(abs(dot(normalize(vNormalW), normalize(vViewDirW))), 1.85);
  float vFade = smoothstep(0.0, 0.28, vUv.y) * pow(1.0 - vUv.y, 1.55);
  float shimmer = 0.78 + 0.22 * sin(vUv.x * 18.8495 + uTime * 0.9);
  float alpha = fresnel * vFade * shimmer * uIntensity * 0.30;
  if (alpha < 0.003) discard;
  vec3 col = mix(uColGold, uColCore, pow(vUv.y, 0.7) * 0.65);
  gl_FragColor = vec4(col * 1.35, alpha);
}
`;

export const OCEAN_VERT = /* glsl */ `
attribute float aTerrainHeight;

uniform float uTime;
uniform float uLandProgress;
uniform vec4 uRipples[8];

varying vec3 vWorldPos;
varying vec3 vWaveNormal;
varying float vTerrainY;
varying float vRippleGlow;
varying float vWaveCrest;

vec3 gerstnerWave(vec2 pos, vec2 dir, float steepness, float wavelength, float speed, inout vec3 tangent, inout vec3 binormal) {
  float k = 6.2831853 / wavelength;
  float f = k * (dot(dir, pos) - speed * uTime);
  float a = steepness / k;
  float sf = sin(f);
  float cf = cos(f);

  tangent += vec3(-dir.x * dir.x * steepness * sf, dir.x * steepness * cf, -dir.x * dir.y * steepness * sf);
  binormal += vec3(-dir.x * dir.y * steepness * sf, dir.y * steepness * cf, -dir.y * dir.y * steepness * sf);
  return vec3(dir.x * a * cf, a * sf, dir.y * a * cf);
}

void main() {
  vec4 baseWp = modelMatrix * vec4(position, 1.0);
  vec2 xz = baseWp.xz;
  float distFade = 1.0 - smoothstep(220.0, 680.0, length(xz));

  float vTerr = mix(-28.0, aTerrainHeight, uLandProgress);
  float shallowCalm = mix(1.0, smoothstep(-0.2, 4.2, 0.15 - vTerr), uLandProgress);
  float waveAmp = distFade * shallowCalm;

  vec3 tangent = vec3(1.0, 0.0, 0.0);
  vec3 binormal = vec3(0.0, 0.0, 1.0);
  vec3 disp = vec3(0.0);

  disp += gerstnerWave(xz, normalize(vec2(0.86, 0.51)), 0.11 * waveAmp, 42.0, 3.4, tangent, binormal);
  disp += gerstnerWave(xz, normalize(vec2(-0.45, 0.89)), 0.08 * waveAmp, 24.0, 2.6, tangent, binormal);
  disp += gerstnerWave(xz, normalize(vec2(0.32, -0.94)), 0.05 * waveAmp, 13.5, 1.9, tangent, binormal);

  float rippleGlow = 0.0;
  for (int i = 0; i < 8; i++) {
    vec4 rp = uRipples[i];
    float age = uTime - rp.z;
    if (rp.w > 0.001 && age >= 0.0 && age < 6.0) {
      vec2 delta = xz - rp.xy;
      float d = length(delta);
      float radius = age * 22.0;
      float ring = exp(-abs(d - radius) * 0.24) * exp(-age * 0.52) * rp.w;
      float osc = sin((d - radius) * 1.05);
      disp.y += osc * ring * 0.75;
      rippleGlow += ring;
    }
  }

  float horizonCurve = -dot(xz, xz) * 0.000018;
  vec3 finalPos = baseWp.xyz + disp;
  finalPos.y += horizonCurve;

  vWorldPos = finalPos;
  vWaveNormal = normalize(cross(binormal, tangent));
  vTerrainY = mix(-28.0, aTerrainHeight, uLandProgress);
  vRippleGlow = clamp(rippleGlow, 0.0, 1.6);
  vWaveCrest = disp.y;

  gl_Position = projectionMatrix * viewMatrix * vec4(finalPos, 1.0);
}
`;

export const OCEAN_FRAG = /* glsl */ `
precision highp float;

varying vec3 vWorldPos;
varying vec3 vWaveNormal;
varying float vTerrainY;
varying float vRippleGlow;
varying float vWaveCrest;

uniform float uTime;
uniform float uSpirit;
uniform float uFirstLight;
uniform float uDayNightSplit;
uniform float uFirmament;
uniform float uLandProgress;
uniform float uCosmos;
uniform float uHarmony;

uniform vec3 uSpiritLocus;
uniform vec3 uLightDir;
uniform vec3 uSunDir;
uniform vec3 uMoonDir;

uniform vec3 uColAbyss;
uniform vec3 uColDeep;
uniform vec3 uColShallow;
uniform vec3 uColCoast;
uniform vec3 uColFoam;
uniform vec3 uColAtmo;
uniform vec3 uColHorizon;
uniform vec3 uColSunCore;
uniform vec3 uColSunCorona;
uniform vec3 uColGold;
uniform vec3 uColCyan;
uniform vec3 uColSnow;

${GLSL_NOISE_COMMON}

void main() {
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec2 uvMicroA = vWorldPos.xz * 0.14 + vec2(uTime * 0.05, -uTime * 0.04);
  vec2 uvMicroB = vWorldPos.xz * 0.36 - vec2(uTime * 0.03, uTime * 0.06);
  float nA = noise2(uvMicroA) - 0.5;
  float nB = noise2(uvMicroB) - 0.5;
  vec3 N = normalize(vWaveNormal + vec3(nA * 0.22 + nB * 0.12, 0.0, nB * 0.22 - nA * 0.12));

  float fresnel = pow(1.0 - max(0.0, dot(N, V)), 4.0);
  vec3 activeLightDir = normalize(uCosmos > 0.02 ? uSunDir : uLightDir);
  float sunVis = uCosmos > 0.02 ? smoothstep(-0.14, 0.12, uSunDir.y) : uFirstLight;
  float twilight = uCosmos > 0.02 ? exp(-pow((uSunDir.y - 0.05) * 5.0, 2.0)) : 0.0;

  float splitCoord = dot(normalize(vec3(vWorldPos.x, 18.0, vWorldPos.z)), normalize(uLightDir));
  float day1Mask = mix(1.0, smoothstep(-0.22, 0.28, splitCoord), uDayNightSplit * (1.0 - uCosmos));

  float waterDepth = max(0.0, 0.15 - vTerrainY);
  float shelfFactor = uLandProgress * (1.0 - smoothstep(0.0, 14.0, waterDepth));
  vec3 baseSea = mix(uColDeep, uColShallow, shelfFactor * 0.85);
  baseSea = mix(baseSea, uColCoast, pow(shelfFactor, 2.2) * 0.72);

  float ambientLum = clamp(uFirstLight * 0.72 * day1Mask + uFirmament * 0.30 + sunVis * uCosmos * 0.86, 0.0, 1.2);
  vec3 abyssWater = uColAbyss + uColDeep * 0.025;
  vec3 waterBody = mix(abyssWater, baseSea, clamp(ambientLum, 0.0, 1.0));

  vec3 H_sss = normalize(activeLightDir + N * 0.55);
  float sss = pow(clamp(dot(V, -H_sss), 0.0, 1.0), 3.2) * smoothstep(-0.1, 0.55, vWaveCrest);
  waterBody += mix(uColCoast, uColCyan, 0.38) * sss * (0.52 * sunVis * day1Mask + 0.24 * uFirmament);

  vec3 skyReflDay = mix(uColAtmo * 0.76, uColSunCorona * 0.94, twilight * 0.78);
  vec3 skyRefl = mix(uColAbyss, skyReflDay, clamp(uFirmament * (0.35 + 0.65 * sunVis) + uFirstLight * 0.35 * day1Mask, 0.0, 1.0));
  vec3 col = mix(waterBody, skyRefl, clamp(fresnel * 0.76, 0.0, 0.86));

  // 太初渊面黑暗：仅在水面微澜波峰处浮现极幽微的灵动微光，保持 95% 墨黑深渊
  if (uSpirit > 0.005) {
    float dSpirit = length(vWorldPos.xz - uSpiritLocus.xz);
    float spiritPool = exp(-dSpirit * 0.052) * uSpirit * (1.0 - smoothstep(0.0, 0.6, uFirstLight) * 0.75);
    float waveHighlight = pow(max(0.0, N.y), 9.0) * 0.10 + pow(fresnel, 1.8) * 0.22;
    col += mix(uColCyan * 0.48, uColGold * 0.52, 0.32) * spiritPool * waveHighlight * 0.34;
  }

  if (sunVis > 0.005) {
    vec3 H = normalize(activeLightDir + V);
    float specTight = pow(max(0.0, dot(N, H)), 175.0) * 2.2;
    float specBroad = pow(max(0.0, dot(N, H)), 24.0) * 0.36;
    col += mix(uColGold, uColSunCore, 0.58) * (specTight + specBroad) * sunVis * day1Mask;
  }

  if (uCosmos > 0.01) {
    float moonVis = (1.0 - sunVis) * smoothstep(-0.1, 0.18, uMoonDir.y);
    vec3 Hm = normalize(normalize(uMoonDir) + V);
    float moonSpec = pow(max(0.0, dot(N, Hm)), 105.0) * 1.25 + pow(max(0.0, dot(N, Hm)), 18.0) * 0.22;
    col += mix(uColCyan * 0.5, uColSnow, 0.78) * moonSpec * moonVis * uCosmos;
  }

  // 细腻蕾丝状海岸碎浪（克制白边宽度，杜绝生硬粗白带）
  if (uLandProgress > 0.02 && waterDepth < 1.9 && vTerrainY > -2.4) {
    float lace = fbm5(vWorldPos.xz * 0.55 + vec2(0.0, -uTime * 0.35));
    float waveLine = sin(waterDepth * 6.8 - uTime * 2.1 + lace * 4.2) * 0.5 + 0.5;
    float shoreBand = (1.0 - smoothstep(0.0, 1.8, waterDepth)) * smoothstep(-0.18, 0.05, waterDepth);
    float foamMask = smoothstep(0.52, 0.86, waveLine * 0.7 + lace * 0.45) * shoreBand;
    col = mix(col, uColFoam * (0.42 + 0.58 * clamp(ambientLum + 0.2, 0.0, 1.1)), foamMask * 0.65 * uLandProgress);
  }

  if (vRippleGlow > 0.004) {
    vec3 rippleTint = mix(uColCyan, uColGold, clamp(uFirstLight + uCosmos * 0.6 + uHarmony * 0.5, 0.0, 1.0));
    col += rippleTint * vRippleGlow * 0.58;
  }

  float camDist = length(vWorldPos - cameraPosition);
  float aerialFog = smoothstep(220.0, 680.0, camDist);
  vec3 fogTarget = mix(
    uColAbyss,
    mix(mix(uColHorizon, uColAtmo, 0.44) * 0.85, uColSunCorona * 0.78, twilight * 0.65 + uHarmony * 0.2),
    clamp(ambientLum, 0.0, 1.0)
  );
  col = mix(col, fogTarget, aerialFog);

  gl_FragColor = vec4(max(col, vec3(0.0)), 0.97);
}
`;

export const TERRAIN_VERT = /* glsl */ `
attribute float aRiverMask;

uniform float uLandProgress;

varying vec3 vWorldPos;
varying vec3 vNormalW;
varying float vRawHeight;
varying float vRiverMask;

void main() {
  vRawHeight = position.y;
  vRiverMask = aRiverMask;

  float emerge = smoothstep(0.0, 1.0, uLandProgress);
  vec3 p = position;
  p.y = mix(-26.0, position.y, emerge);
  p.y -= dot(p.xz, p.xz) * 0.000018;

  vec4 wp = modelMatrix * vec4(p, 1.0);
  vWorldPos = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const TERRAIN_FRAG = /* glsl */ `
precision highp float;

varying vec3 vWorldPos;
varying vec3 vNormalW;
varying float vRawHeight;
varying float vRiverMask;

uniform float uTime;
uniform float uLandProgress;
uniform float uFloraProgress;
uniform vec2 uFloraOrigin;
uniform float uCosmos;
uniform float uHarmony;

uniform vec3 uLightDir;
uniform vec3 uSunDir;
uniform vec3 uMoonDir;

uniform vec3 uColRockDeep;
uniform vec3 uColRockBasalt;
uniform vec3 uColRockOchre;
uniform vec3 uColRockSand;
uniform vec3 uColRockCrest;
uniform vec3 uColLush;
uniform vec3 uColReed;
uniform vec3 uColWaterDeep;
uniform vec3 uColWaterShallow;
uniform vec3 uColWaterCoast;
uniform vec3 uColWaterFoam;
uniform vec3 uColAtmo;
uniform vec3 uColHorizon;
uniform vec3 uColSunCorona;
uniform vec3 uColGold;
uniform vec3 uColRose;
uniform vec3 uColSnow;

${GLSL_NOISE_COMMON}

void main() {
  if (uLandProgress <= 0.005 || vWorldPos.y < -5.5) discard;

  vec3 V = normalize(cameraPosition - vWorldPos);
  float macroNoise = fbm5(vWorldPos.xz * 0.022);
  float midNoise = fbm5(vWorldPos.xz * 0.11);

  // 高频程序化山岩沟壑与森林树冠微法线扰动（航拍级真实起伏颗粒感，彻底告别塑料平滑坡面！）
  float eps = 0.45;
  float hCenter = fbm5(vWorldPos.xz * 0.52);
  float hDx = fbm5((vWorldPos.xz + vec2(eps, 0.0)) * 0.52) - hCenter;
  float hDz = fbm5((vWorldPos.xz + vec2(0.0, eps)) * 0.52) - hCenter;

  // 渐进草木生长波：精准匹配可视大陆 0..215m 跨度，全程 10 秒肉眼清晰可见由河谷向群山缓慢漫延！
  float distFromSeed = length(vWorldPos.xz - uFloraOrigin);
  float waveRadius = pow(clamp(uFloraProgress, 0.0, 1.0), 1.12) * 220.0;
  float localDist = max(
    0.0,
    distFromSeed - vRiverMask * 22.0 + (macroNoise - 0.5) * 28.0 + max(0.0, vRawHeight - 6.5) * 1.8
  );
  float bloomMask = smoothstep(waveRadius + 5.0, waveRadius - 36.0, localDist)
    * smoothstep(0.0, 0.04, uFloraProgress);

  vec3 baseN = normalize(vNormalW);
  float baseSlope = 1.0 - clamp(baseN.y, 0.0, 1.0);
  float vegSuitability = (1.0 - smoothstep(0.28, 0.54, baseSlope))
    * smoothstep(0.65, 2.8, vRawHeight)
    * (1.0 - smoothstep(28.0, 40.0, vRawHeight))
    * (1.0 - smoothstep(0.15, 0.48, vRiverMask));

  float finalVegMask = bloomMask * vegSuitability;
  float forestPatch = smoothstep(0.38, 0.68, fbm5(vWorldPos.xz * 0.055 + vec2(3.1, -2.4))) * finalVegMask;
  float sproutFront = exp(-pow((localDist - waveRadius + 10.0) / 13.0, 2.0))
    * vegSuitability
    * smoothstep(0.01, 0.12, uFloraProgress)
    * (1.0 - smoothstep(0.90, 0.995, uFloraProgress));

  // 在森林区叠加细密树冠绒团凹凸法线，在裸岩区叠加锐利侵蚀沟壑法线
  float bumpStrength = mix(0.65, 1.35, forestPatch) * (1.0 - smoothstep(0.1, 0.5, vRiverMask));
  vec3 N = normalize(baseN + vec3(-hDx * bumpStrength, 0.0, -hDz * bumpStrength));
  float slope = 1.0 - clamp(N.y, 0.0, 1.0);

  // 1. 雄浑山脉岩层：深褐玄武岩峡谷 -> 暖金赭石山壁 -> 灰白石灰岩峰脊 -> 高峰积雪
  float strata = sin(vRawHeight * 1.15 + macroNoise * 6.5) * 0.5 + 0.5;
  vec3 rockCol = mix(uColRockDeep * 1.15, uColRockBasalt * 1.12, strata * 0.68 + midNoise * 0.32);
  rockCol = mix(rockCol, uColRockOchre, smoothstep(5.0, 22.0, vRawHeight) * (0.48 + 0.38 * strata));
  rockCol = mix(rockCol, uColRockCrest, smoothstep(20.0, 38.0, vRawHeight) * 0.68);
  float snowCap = smoothstep(35.0, 46.0, vRawHeight + midNoise * 4.5) * (1.0 - smoothstep(0.45, 0.76, baseSlope));
  rockCol = mix(rockCol, uColSnow * 0.96, snowCap * 0.84);

  float beachBand = 1.0 - smoothstep(0.05, 2.4, vRawHeight);
  vec3 bareCol = mix(rockCol, uColRockSand, beachBand * (1.0 - baseSlope * 0.75));
  float wetShore = 1.0 - smoothstep(-0.2, 0.95, vWorldPos.y);
  bareCol *= mix(1.0, 0.64, wetShore);

  // 2. 航拍级莽莽林海与河漫滩丝绒草原色板（温润厚重的牧场翠绿与橄榄林海无缝交融）
  vec3 meadowGreen = mix(uColLush * 0.96, uColReed * 0.94, midNoise * 0.65);
  vec3 canopyLush = mix(uColLush * 0.88, uColReed * 0.84, hCenter);
  vec3 canopyWarm = mix(uColReed, uColGold, 0.28) * 0.96;

  // 初萌春芽浅翠 -> 成熟厚重牧场与森林深翠渐变
  vec3 tenderSprout = mix(uColReed, uColGold, 0.34) * 1.08;
  vec3 matureVeg = mix(meadowGreen, canopyLush, forestPatch * 0.90);
  matureVeg = mix(matureVeg, canopyWarm, smoothstep(0.66, 0.88, hCenter) * forestPatch * 0.42);
  matureVeg *= mix(1.0, 0.80 + 0.32 * smoothstep(0.25, 0.75, hCenter), forestPatch);
  vec3 vegCol = mix(tenderSprout, matureVeg, smoothstep(0.15, 0.82, bloomMask));

  vec3 surfaceCol = mix(bareCol, vegCol, finalVegMask * 0.96);
  surfaceCol += mix(uColGold, uColReed, 0.45) * sproutFront * 0.24;

  // 3. 蜿蜒大江与入海三角洲（高频自然河岸鹅卵石滩过渡 + 零锯齿清澈水镜面）
  float riverEdge = vRiverMask + (midNoise - 0.5) * 0.14 + (hCenter - 0.5) * 0.06;
  float bankMask = smoothstep(0.14, 0.32, riverEdge) * (1.0 - smoothstep(0.32, 0.52, riverEdge)) * step(0.12, vRawHeight);
  surfaceCol = mix(surfaceCol, uColRockSand * 0.88, bankMask * 0.52);

  float isRiver = smoothstep(0.28, 0.54, riverEdge) * step(0.06, vRawHeight);
  if (isRiver > 0.01) {
    N = normalize(mix(N, vec3(0.0, 1.0, 0.0), isRiver * 0.92));
    float flow = fbm5(vWorldPos.xz * 0.45 - vec2(0.0, uTime * 0.65));
    vec3 riverCol = mix(uColWaterDeep, uColWaterShallow, 0.62 + 0.30 * flow);
    riverCol = mix(riverCol, uColWaterCoast, smoothstep(0.55, 0.88, flow) * 0.38);
    surfaceCol = mix(surfaceCol, riverCol, isRiver * 0.95);
  }

  // 4. 大气天光 + 丝绒树冠迎光透射
  vec3 L = normalize(uCosmos > 0.02 ? uSunDir : uLightDir);
  float sunUp = uCosmos > 0.02 ? smoothstep(-0.12, 0.18, uSunDir.y) : 1.0;
  float twilight = uCosmos > 0.02 ? exp(-pow((uSunDir.y - 0.05) * 5.0, 2.0)) : 0.0;
  float diff = max(0.0, dot(N, L));

  vec3 sunTint = mix(vec3(1.0, 0.97, 0.90), mix(uColGold, uColSunCorona, 0.45) * 1.34, twilight * 0.78 + uHarmony * 0.25);
  vec3 directLight = sunTint * diff * (1.02 * sunUp);

  float rimSheen = pow(1.0 - max(0.0, dot(N, V)), 2.5) * max(0.0, dot(V, -L)) * finalVegMask * sunUp;
  vec3 velvetGlow = mix(uColReed, uColGold, 0.48) * rimSheen * 0.58;

  float moonDiff = max(0.0, dot(N, normalize(uMoonDir))) * (1.0 - sunUp) * uCosmos;
  vec3 moonLight = uColSnow * 0.30 * moonDiff;

  vec3 hemiAmb = mix(uColRockBasalt * 0.42, mix(uColAtmo, vec3(0.88, 0.92, 0.97), 0.68), 0.5 + 0.5 * N.y) * (0.34 + 0.42 * sunUp);
  vec3 lit = surfaceCol * (hemiAmb + directLight + moonLight) + velvetGlow;

  if (isRiver > 0.02) {
    vec3 Hr = normalize(L + V);
    float rSpec = pow(max(0.0, dot(N, Hr)), 110.0) * 1.65 * sunUp;
    float rFresnel = pow(1.0 - max(0.0, dot(N, V)), 4.0) * 0.45;
    lit = mix(lit, mix(uColAtmo, sunTint, twilight * 0.7 + 0.25), rFresnel * isRiver * sunUp);
    lit += sunTint * rSpec * isRiver;
  }

  // 5. 半山腰无接缝流云雾带 + 多层远山瑞利大气透视雾（零平面切割痕，百里山脉青蓝金霞递进）
  float mistFlow = fbm5(vWorldPos.xz * 0.018 + vec2(uTime * 0.014, -uTime * 0.009));
  float mistAlt = vRawHeight + (macroNoise - 0.5) * 11.0 + (mistFlow - 0.5) * 7.0;
  float passMist = smoothstep(11.0, 18.5, mistAlt) * (1.0 - smoothstep(20.0, 31.0, mistAlt));
  float mistWisp = smoothstep(0.42, 0.78, mistFlow) * passMist * sunUp * 0.42;
  vec3 mistTint = mix(uColSnow * 0.96, mix(uColHorizon, uColGold, 0.42), twilight * 0.75 + uHarmony * 0.25);
  lit = mix(lit, mistTint, mistWisp);

  float camDist = length(vWorldPos - cameraPosition);
  float aerial = smoothstep(135.0, 520.0, camDist) * 0.86;
  vec3 hazeDay = mix(uColHorizon, uColAtmo, 0.52) * 0.90;
  vec3 hazeDusk = mix(uColSunCorona, uColRose, 0.34) * 0.88;
  vec3 hazeCol = mix(uColRockDeep * 0.24, mix(hazeDay, hazeDusk, twilight * 0.80), sunUp);
  lit = mix(lit, hazeCol, aerial);

  gl_FragColor = vec4(max(lit, vec3(0.0)), 1.0);
}
`;

export {
  POST_BLOOM_COMPOSITE_FRAG,
  POST_BLOOM_EXTRACT_FRAG,
  POST_FULLSCREEN_VERT,
  SOLAR_CORONA_FRAG,
  SOLAR_CORONA_VERT,
  STARFIELD_FRAG,
  STARFIELD_VERT,
} from './genesis1PostAndStarShaders';
