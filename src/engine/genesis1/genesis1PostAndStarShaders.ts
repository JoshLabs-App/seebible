/**
 * 《创世记》第 1 章 · 第四日光谱繁星、等离子日冕与半分辨率 HDR ACES 辉光后处理着色器
 * （自 genesis1Shaders 拆出，保持单文件远低于 800 行门禁）
 */

const GLSL_SOLAR_NOISE = /* glsl */ `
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

export const STARFIELD_VERT = /* glsl */ `
attribute float aSize;
attribute float aPhase;
attribute float aTemp;

uniform float uTime;
uniform float uCosmos;
uniform float uPixelRatio;

varying float vTwinkle;
varying float vTemp;
varying float vElev;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec3 dir = normalize(wp.xyz);
  vElev = dir.y;
  vTemp = aTemp;
  vTwinkle = 0.68 + 0.32 * sin(uTime * (1.4 + aTemp * 1.8) + aPhase);

  vec4 mv = viewMatrix * wp;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uPixelRatio * (0.65 + 0.45 * vTwinkle) * uCosmos;
}
`;

export const STARFIELD_FRAG = /* glsl */ `
precision highp float;

varying float vTwinkle;
varying float vTemp;
varying float vElev;

uniform float uCosmos;
uniform float uNightVisibility;
uniform vec3 uColWarm;
uniform vec3 uColCore;
uniform vec3 uColCool;

void main() {
  if (uCosmos <= 0.005 || vElev < -0.04) discard;
  vec2 p = gl_PointCoord - 0.5;
  float d = length(p);
  if (d > 0.5) discard;

  float core = exp(-d * 9.5);
  float crossSpike = (exp(-abs(p.x) * 26.0) * exp(-abs(p.y) * 5.0) + exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 5.0)) * 0.42;
  float shape = core + crossSpike * step(0.65, vTemp);

  vec3 starCol = mix(uColWarm, uColCore, smoothstep(0.0, 0.55, vTemp));
  starCol = mix(starCol, uColCool, smoothstep(0.55, 1.0, vTemp));

  float horizonFade = smoothstep(-0.02, 0.16, vElev);
  float alpha = shape * vTwinkle * horizonFade * uCosmos * uNightVisibility;
  if (alpha < 0.006) discard;
  gl_FragColor = vec4(starCol * 1.45, clamp(alpha, 0.0, 1.0));
}
`;

export const SOLAR_CORONA_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const SOLAR_CORONA_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;

uniform float uTime;
uniform float uIntensity;
uniform vec3 uColCore;
uniform vec3 uColCorona;
uniform vec3 uColGold;

${GLSL_SOLAR_NOISE}

void main() {
  if (uIntensity <= 0.003) discard;
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;

  float ang = atan(p.y, p.x);
  float rays = fbm5(vec2(ang * 3.2, r * 2.6 - uTime * 0.28));
  float disc = smoothstep(0.24, 0.16, r);
  float corona = exp(-r * 3.6) * (0.72 + 0.48 * rays) * (1.0 - smoothstep(0.72, 1.0, r));

  vec3 col = mix(uColCorona, uColGold, corona);
  col = mix(col, uColCore * 1.8, disc);
  float alpha = clamp((disc + corona * 0.88) * uIntensity, 0.0, 1.0);
  gl_FragColor = vec4(col, alpha);
}
`;

export const POST_FULLSCREEN_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const POST_BLOOM_EXTRACT_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene;
uniform vec2 uTexelSize;

vec3 sampleThreshold(vec2 uv) {
  vec3 c = texture2D(tScene, uv).rgb;
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float knee = smoothstep(0.72, 1.28, lum);
  return c * knee;
}

void main() {
  vec2 d = uTexelSize * 1.75;
  vec3 sum = sampleThreshold(vUv) * 0.28;
  sum += sampleThreshold(vUv + vec2(d.x, d.y)) * 0.12;
  sum += sampleThreshold(vUv + vec2(-d.x, d.y)) * 0.12;
  sum += sampleThreshold(vUv + vec2(d.x, -d.y)) * 0.12;
  sum += sampleThreshold(vUv + vec2(-d.x, -d.y)) * 0.12;
  sum += sampleThreshold(vUv + vec2(d.x * 2.2, 0.0)) * 0.06;
  sum += sampleThreshold(vUv + vec2(-d.x * 2.2, 0.0)) * 0.06;
  sum += sampleThreshold(vUv + vec2(0.0, d.y * 2.2)) * 0.06;
  sum += sampleThreshold(vUv + vec2(0.0, -d.y * 2.2)) * 0.06;
  gl_FragColor = vec4(sum, 1.0);
}
`;

export const POST_BLOOM_COMPOSITE_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene;
uniform sampler2D tBloom;
uniform vec2 uBloomTexel;
uniform float uBloomStrength;

vec3 acesFilm(vec3 x) {
  float a = 2.51;
  float b = 0.03;
  float c = 2.43;
  float d = 0.59;
  float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec3 hdr = texture2D(tScene, vUv).rgb;

  vec2 b = uBloomTexel * 2.1;
  vec3 bloom = texture2D(tBloom, vUv).rgb * 0.32;
  bloom += texture2D(tBloom, vUv + vec2(b.x, b.y)).rgb * 0.17;
  bloom += texture2D(tBloom, vUv + vec2(-b.x, b.y)).rgb * 0.17;
  bloom += texture2D(tBloom, vUv + vec2(b.x, -b.y)).rgb * 0.17;
  bloom += texture2D(tBloom, vUv + vec2(-b.x, -b.y)).rgb * 0.17;

  vec3 col = hdr + bloom * uBloomStrength;
  col = acesFilm(col * 1.05);

  vec2 vc = vUv - 0.5;
  float vig = 1.0 - dot(vc, vc) * 0.22;
  col *= clamp(vig, 0.80, 1.0);

  col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));
  gl_FragColor = vec4(col, 1.0);
}
`;
