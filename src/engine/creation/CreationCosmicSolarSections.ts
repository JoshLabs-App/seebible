/** 创世天象：第四日太阳系、普照光流与地月系统分段构建（自 CreationCosmicSolarMoonBuilder 原样拆出）。 */
import * as THREE from 'three';
import { detRand } from './CreationCosmicAbyssStarsSections';
import type { CosmicRigBuildContext } from './CreationCosmicSolarMoonBuilder';
import { resolveAssetUrl } from '../../utils/assetUrl';

export function buildCosmicSolarSystem(c: CosmicRigBuildContext) {
  const { palette, disposables, loader } = c;
  // ── 3. 第四日太阳与太阳系行星轨道群（从远方深空飘来 -> 无序行星各自归位 -> 汇入有序黄道轨道） ──
  const solarSystemGroup = new THREE.Group();
  const sunSettledPos = new THREE.Vector3(-0.78, 1.88, -4.25);
  const sunArrivalStart = new THREE.Vector3(-2.65, 3.55, -11.2);
  const sunWorldPos = sunSettledPos.clone();
  const moonWorldPos = new THREE.Vector3();
  solarSystemGroup.position.copy(sunWorldPos);

  const sunPhotoTex = loader.load(resolveAssetUrl('/cosmic/sun_photosphere.webp'));
  sunPhotoTex.colorSpace = THREE.SRGBColorSpace;
  sunPhotoTex.wrapS = THREE.RepeatWrapping;
  sunPhotoTex.wrapT = THREE.ClampToEdgeWrapping;
  disposables.push(sunPhotoTex);

  const sunGeo = new THREE.SphereGeometry(0.56, 48, 36);
  const sunMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      tPhoto: { value: sunPhotoTex },
      uTime: { value: 0 },
      uSun: { value: 0 },
      uCore: { value: palette.sunCore.clone() },
      uCorona: { value: palette.sunCorona.clone() },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform sampler2D tPhoto;
      uniform float uTime;
      uniform float uSun;
      uniform vec3 uCore;
      uniform vec3 uCorona;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        float mu = max(dot(normalize(vNormalV), normalize(vViewDir)), 0.0);
        vec2 uv1 = vec2(fract(vUv.x + uTime * 0.014), vUv.y);
        vec2 uv2 = vec2(fract(vUv.x - uTime * 0.008 + 0.31), vUv.y);
        vec3 gran = mix(texture2D(tPhoto, uv1).rgb, texture2D(tPhoto, uv2).rgb, 0.35);
        float limb = pow(max(mu, 0.02), 0.42);
        vec3 base = mix(uCorona, uCore, clamp(limb * 0.92 + gran.r * 0.28, 0.0, 1.0));
        gl_FragColor = vec4(base * (0.95 + 0.25 * limb), uSun);
      }
    `,
  });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  solarSystemGroup.add(sunMesh);
  disposables.push(sunGeo, sunMat);

  // 太阳丝状日冕辉光面片（始终朝向相机）
  const coronaGeo = new THREE.PlaneGeometry(3.4, 3.4);
  const coronaMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSun: { value: 0 },
      uCore: { value: palette.sunCore.clone() },
      uCorona: { value: palette.sunCorona.clone() },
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
      uniform float uSun;
      uniform vec3 uCore;
      uniform vec3 uCorona;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float ang = atan(p.y, p.x);
        float rays = 0.84 + 0.16 * sin(ang * 12.0 + uTime * 0.55) * cos(ang * 7.0 - uTime * 0.38);
        float inner = exp(-r * r * 7.2);
        float outer = exp(-r * 3.1) * rays * 0.62;
        float edge = smoothstep(1.0, 0.18, r);
        vec3 col = mix(uCorona, uCore, clamp(inner * 1.4, 0.0, 1.0));
        float alpha = (inner + outer) * edge * uSun * 0.88;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const coronaMesh = new THREE.Mesh(coronaGeo, coronaMat);
  solarSystemGroup.add(coronaMesh);
  disposables.push(coronaGeo, coronaMat);

  // 太阳系倾角轨道平面与代表行星（水星、金星、火星、木星、带环土星）
  const eclipticGroup = new THREE.Group();
  eclipticGroup.rotation.set(1.12, 0.08, -0.24);
  solarSystemGroup.add(eclipticGroup);

  interface SolarPlanetItem {
    mesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
    orbitLine: THREE.LineLoop<THREE.BufferGeometry, THREE.LineBasicMaterial>;
    ringMesh?: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
    orbitR: number;
    speed: number;
    phase0: number;
    chaosOffset: THREE.Vector3;
  }

  // 每颗行星初始带有不同三维方向与倾角的远方离散偏移，随 uOrder 缓缓旋入同一黄道轨道面
  const planetConfigs = [
    { orbitR: 0.92, radius: 0.048, speed: 0.52, phase0: 0.9, color: palette.earthSand, hasRing: false, chaos: new THREE.Vector3(-2.2, 1.8, -3.5) },
    { orbitR: 1.24, radius: 0.072, speed: 0.38, phase0: 2.3, color: palette.sunCore, hasRing: false, chaos: new THREE.Vector3(2.8, 2.2, -4.2) },
    { orbitR: 1.62, radius: 0.062, speed: 0.28, phase0: 5.5, color: palette.sunCorona, hasRing: false, chaos: new THREE.Vector3(-2.6, -1.9, -3.8) },
    { orbitR: 2.08, radius: 0.142, speed: 0.19, phase0: 0.22, color: palette.nebulaGold, hasRing: false, chaos: new THREE.Vector3(3.4, -1.5, -4.8) },
    { orbitR: 2.58, radius: 0.122, speed: 0.13, phase0: -0.35, color: palette.galaxyCore, hasRing: true, chaos: new THREE.Vector3(3.9, 2.6, -5.6) },
  ];

  const solarPointLight = new THREE.PointLight(palette.sunCore.getHex(), 3.2, 24, 0.6);
  solarSystemGroup.add(solarPointLight);

  const planetItems: SolarPlanetItem[] = planetConfigs.map((cfg) => {
    const pts: THREE.Vector3[] = [];
    const segs = 96;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * cfg.orbitR, 0, Math.sin(a) * cfg.orbitR * 0.88));
    }
    const oGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const oMat = new THREE.LineBasicMaterial({
      color: palette.orbitLine.clone().lerp(palette.starGold, cfg.hasRing ? 0.45 : 0.18),
      transparent: true,
      opacity: 0,
    });
    const orbitLine = new THREE.LineLoop(oGeo, oMat);
    eclipticGroup.add(orbitLine);
    disposables.push(oGeo, oMat);

    const pGeo = new THREE.SphereGeometry(cfg.radius, 24, 18);
    const pMat = new THREE.MeshStandardMaterial({
      color: cfg.color.clone(),
      roughness: 0.68,
      metalness: 0.05,
      emissive: cfg.color.clone().multiplyScalar(0.18),
      transparent: true,
      opacity: 0,
    });
    const mesh = new THREE.Mesh(pGeo, pMat);
    eclipticGroup.add(mesh);
    disposables.push(pGeo, pMat);

    let ringMesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> | undefined;
    if (cfg.hasRing) {
      const rGeo = new THREE.RingGeometry(cfg.radius * 1.45, cfg.radius * 2.45, 48);
      rGeo.rotateX(Math.PI * 0.42);
      const rMat = new THREE.MeshBasicMaterial({
        color: palette.starGold.clone(),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      });
      ringMesh = new THREE.Mesh(rGeo, rMat);
      mesh.add(ringMesh);
      disposables.push(rGeo, rMat);
    }

    return {
      mesh,
      orbitLine,
      ringMesh,
      orbitR: cfg.orbitR,
      speed: cfg.speed,
      phase0: cfg.phase0,
      chaosOffset: cfg.chaos,
    };
  });
  return { solarSystemGroup, sunSettledPos, sunArrivalStart, sunWorldPos, moonWorldPos, sunMat, coronaMat, coronaMesh, solarPointLight, planetItems };
}

export function buildCosmicSunlightStream(c: CosmicRigBuildContext & ReturnType<typeof buildCosmicSolarSystem>) {
  const { palette, disposables, sunWorldPos } = c;
  // ── 3b. 太阳普照地球的柔和金光粒子流（展现太阳与旋转地球、月球的实时光能互动：「普照在地上」） ──
  const streamCount = 96;
  const streamSeeds = new Float32Array(streamCount * 3);
  const streamDummyPos = new Float32Array(streamCount * 3);
  for (let i = 0; i < streamCount; i++) {
    streamSeeds[i * 3] = detRand(i * 23 + 3); // 进度偏移
    streamSeeds[i * 3 + 1] = (detRand(i * 41 + 9) - 0.5) * 0.55; // 横向散布
    streamSeeds[i * 3 + 2] = 0.55 + detRand(i * 61 + 17) * 0.85; // 尺寸
  }
  const streamGeo = new THREE.BufferGeometry();
  streamGeo.setAttribute('position', new THREE.BufferAttribute(streamDummyPos, 3));
  streamGeo.setAttribute('aSeed', new THREE.BufferAttribute(streamSeeds, 3));
  const streamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 0 },
      uSunPos: { value: sunWorldPos.clone() },
      uEarthPos: { value: new THREE.Vector3() },
      uGold: { value: palette.starGold.clone() },
      uCore: { value: palette.sunCore.clone() },
    },
    vertexShader: `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform vec3 uSunPos;
      uniform vec3 uEarthPos;
      varying float vFade;
      void main() {
        float t = fract(aSeed.x + uTime * 0.16);
        vec3 dir = normalize(uEarthPos - uSunPos);
        vec3 side = normalize(cross(dir, vec3(0.0, 0.0, 1.0)));
        float arc = sin(t * 3.14159265);
        vec3 p = mix(uSunPos, uEarthPos, t) + side * (aSeed.y * (0.35 + 0.65 * arc));
        vFade = sin(t * 3.14159265) * (1.0 - smoothstep(0.78, 0.98, t));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(aSeed.z * 20.0 / max(1.0, -mv.z), 1.8, 6.5);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uStrength;
      uniform vec3 uGold;
      uniform vec3 uCore;
      varying float vFade;
      void main() {
        if (uStrength < 0.01) discard;
        vec2 d = gl_PointCoord - 0.5;
        float r = length(d) * 2.0;
        float glow = exp(-r * r * 4.2);
        vec3 col = mix(uGold, uCore, glow * 0.55);
        float alpha = glow * vFade * uStrength * 0.38;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const solarLightStreamPoints = new THREE.Points(streamGeo, streamMat);
  disposables.push(streamGeo, streamMat);
  return { streamMat, solarLightStreamPoints };
}

export function buildCosmicEarthMoon(c: CosmicRigBuildContext) {
  const { palette, disposables } = c;
  // ── 4. 第四日地球与月亮系统（三维大倾角环绕白道：前侧掠过地球右下外缘、后侧绕过地球左上背侧，绝不遮挡地球中心！） ──
  const moonPivotGroup = new THREE.Group();
  moonPivotGroup.rotation.set(0.62, 0.0, 0.34);

  const moonOrbitPts: THREE.Vector3[] = [];
  const moonOrbitR = 1.48;
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    moonOrbitPts.push(new THREE.Vector3(Math.cos(a) * moonOrbitR, 0, Math.sin(a) * moonOrbitR * 0.86));
  }
  const moonOrbitGeo = new THREE.BufferGeometry().setFromPoints(moonOrbitPts);
  const moonOrbitMat = new THREE.LineBasicMaterial({
    color: palette.starText.clone().lerp(palette.atmoColor, 0.32),
    transparent: true,
    opacity: 0,
  });
  const moonOrbitLine = new THREE.LineLoop(moonOrbitGeo, moonOrbitMat);
  moonPivotGroup.add(moonOrbitLine);
  disposables.push(moonOrbitGeo, moonOrbitMat);

  const moonGeo = new THREE.SphereGeometry(0.285, 48, 36);
  const moonMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uMoon: { value: 0 },
      uSunDirW: { value: new THREE.Vector3(-0.55, 0.62, -0.56).normalize() },
      uLitCol: { value: palette.earthSnow.clone() },
      uWarmTint: { value: palette.starGold.clone() },
      uDarkCol: { value: palette.earthDeep.clone() },
      uAtmoShine: { value: palette.atmoColor.clone() },
    },
    vertexShader: `
      varying vec3 vObjPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vObjPos = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uMoon;
      uniform vec3 uSunDirW;
      uniform vec3 uLitCol;
      uniform vec3 uWarmTint;
      uniform vec3 uDarkCol;
      uniform vec3 uAtmoShine;
      varying vec3 vObjPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p *= 2.12;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float maria = smoothstep(0.42, 0.68, fbm(vObjPos * 2.8 + vec3(1.2, 0.4, 2.1)));
        float craters = fbm(vObjPos * 11.5 - vec3(0.7, 2.3, 1.1));
        float albedo = mix(0.94, 0.54, maria) * (0.86 + 0.26 * craters);

        float ndl = dot(N, normalize(uSunDirW));
        float dayTerm = smoothstep(-0.14, 0.32, ndl);
        vec3 litSurface = mix(uLitCol, uWarmTint, 0.16) * albedo;
        // 背阳面带柔和地球反照清辉（Earthshine），使整轮明月在夜空晶莹立体可辨
        vec3 earthShine = mix(uDarkCol, uAtmoShine, 0.32) * albedo * 0.36;
        vec3 col = mix(earthShine, litSurface, dayTerm * (0.58 + 0.48 * max(0.0, ndl)));

        float rim = pow(1.0 - max(dot(N, V), 0.0), 2.6);
        col += uLitCol * rim * 0.22 * (0.35 + 0.65 * dayTerm);
        gl_FragColor = vec4(col, uMoon);
      }
    `,
  });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonPivotGroup.add(moonMesh);
  disposables.push(moonGeo, moonMat);
  return { moonPivotGroup, moonOrbitR, moonOrbitMat, moonOrbitLine, moonMat, moonMesh };
}
