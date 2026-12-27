import * as THREE from 'three';
import type { CosmicUniverseSystem } from '../CosmicUniverseSystem';
import { ME_FULL_BOUNDS } from './MiddleEastAtlasSystem';
import { EARTH_RADIUS } from './cosmicShared';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { type DeferredTextureGate, whenDecoded } from './deferredTextureGate';

/** 从 CosmicUniverseSystem 原样搬出的地球/月球外壳构建（this 为 CosmicUniverseSystem 实例） */

/**
 * 卫星贴图加载失败时自动重试（JOSHUA 2026-12-05「主页卫星图有时有、有时没有」）：
 * App 里这两张图从正式站取（共约 3MB），手机网络一闪断就整局没贴图；现在失败后 1.5s / 4s / 10s 重试并原地换图。
 */
function loadTextureWithRetry(url: string, onReady: () => void, gate?: DeferredTextureGate): THREE.Texture {
  const tex = new THREE.Texture();
  const img = new THREE.ImageLoader().setCrossOrigin('anonymous');
  const delays = [1500, 4000, 10000];
  const attempt = (n: number) => {
    img.load(
      n === 0 ? url : `${url}${url.includes('?') ? '&' : '?'}retry=${n}`,
      (image) =>
        whenDecoded(image, () => {
          tex.image = image;
          tex.needsUpdate = true;
          onReady();
        }),
      undefined,
      () => {
        if (n < delays.length) setTimeout(() => attempt(n + 1), delays[n]);
      },
    );
  };
  if (gate) gate.run(() => attempt(0));
  else attempt(0);
  return tex;
}

export function buildEarthAndMoonShell(this: CosmicUniverseSystem): void {
  // 两张大图各自到位的时刻（着色器时钟）：没到之前垫深海色、不画大中东小片（原来是黑球、黑块），到了 0.9 秒淡入
  const ready = new THREE.Vector2(1e9, 1e9);
  const stamp = (k: 'x' | 'y') => () => {
    ready[k] = earthMat.uniforms.uTime.value;
    this.onReadyRender?.();
  };
  const earthTex = loadTextureWithRetry(resolveAssetUrl('/dem/earth_marble.webp?v=4k'), stamp('x'), this.textureGate);
  earthTex.colorSpace = THREE.SRGBColorSpace;
  earthTex.anisotropy = 8;

  // 载入 4K (4096x2560) 全区域大中东真实卫星古地貌贴图（覆盖 8°E..68°E, 8°N..47°N，与创世全图 100% 同源同色阶！）
  const meFullTex = loadTextureWithRetry(resolveAssetUrl('/dem/middle_east_full_hd.webp?v=4k'), stamp('y'), this.textureGate);
  meFullTex.colorSpace = THREE.SRGBColorSpace;
  meFullTex.anisotropy = 8;

  // NASA 夜间灯光图（Black Marble 2016，公有领域），提成灰度；与其余宇宙贴图一样拉远才下载
  const nightTex = loadTextureWithRetry(resolveAssetUrl('/cosmic/earth_night_lights.webp'), () => this.onReadyRender?.(), this.textureGate);
  nightTex.colorSpace = THREE.NoColorSpace;
  nightTex.anisotropy = 4;

  const sunVec = new THREE.Vector3(0.72, 0.42, -0.55).normalize();

  const geo = new THREE.SphereGeometry(EARTH_RADIUS, 144, 144);
  const earthMat = new THREE.ShaderMaterial({
    uniforms: {
      tMarble: { value: earthTex },
      tMiddleEastFull: { value: meFullTex },
      tNight: { value: nightTex },
      uRealLight: { value: 0.0 },
      uMeBounds: {
        value: new THREE.Vector4(
          ME_FULL_BOUNDS.lonMin,
          ME_FULL_BOUNDS.lonMax - ME_FULL_BOUNDS.lonMin,
          ME_FULL_BOUNDS.latMin,
          ME_FULL_BOUNDS.latMax - ME_FULL_BOUNDS.latMin,
        ),
      },
      uTime: { value: 0 },
      uReady: { value: ready },
      uCloudStrength: { value: 0.0 },
      uSnow: { value: this.palette.earthSnow.clone() },
      uAtmo: { value: this.palette.atmo.clone() },
      uSunDir: { value: sunVec.clone() },
      uOpacity: { value: 1.0 },
    },
    transparent: true,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vUnitPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vUnitPos = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D tMarble;
      uniform sampler2D tMiddleEastFull;
      uniform sampler2D tNight;
      uniform float uRealLight;
      uniform vec4 uMeBounds;
      uniform float uTime;
      uniform float uCloudStrength;
      uniform vec2 uReady;
      uniform vec3 uSnow;
      uniform vec3 uAtmo;
      uniform vec3 uSunDir;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vUnitPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x),
              mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
              mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p = p * 2.08 + vec3(7.1, 13.7, 5.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 rd = clamp((uTime - uReady) / 0.9, 0.0, 1.0);
        vec3 globalCol = mix(vec3(0.03, 0.09, 0.2), texture2D(tMarble, vUv).rgb, rd.x);

        // 在全区域大中东经纬范围 (8°E..68°E, 8°N..47°N) 宽幅柔和羽化叠入 2.5K 超高清中东水系高程图，消除撒哈拉接缝！
        float lonDeg = (vUv.x - 0.5) * 360.0;
        float latDeg = (vUv.y - 0.5) * 180.0;
        vec2 meUv = vec2((lonDeg - uMeBounds.x) / uMeBounds.y, (latDeg - uMeBounds.z) / uMeBounds.w);
        float inMeX = smoothstep(0.0, 0.14, meUv.x) * (1.0 - smoothstep(0.88, 1.0, meUv.x));
        float inMeY = smoothstep(0.0, 0.14, meUv.y) * (1.0 - smoothstep(0.88, 1.0, meUv.y));
        float meWeight = inMeX * inMeY * rd.y;
        vec3 meCol = texture2D(tMiddleEastFull, clamp(meUv, 0.0, 1.0)).rgb;
        vec3 baseCol = mix(globalCol, meCol, meWeight);

        vec3 n = normalize(vUnitPos);
        vec3 cloudSample = vec3(n.x * 3.8 + uTime * 0.012, n.y * 4.6, n.z * 3.8 - uTime * 0.009);
        float clouds = smoothstep(0.56, 0.8, fbm3(cloudSample)) * uCloudStrength;
        vec3 surfaceCol = mix(baseCol, uSnow, clouds * 0.56);

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = dot(N, uSunDir);
        float isOcean = smoothstep(0.04, 0.16, baseCol.b - baseCol.r);
        vec3 H = normalize(uSunDir + V);
        float rim = pow(1.0 - max(dot(N, V), 0.0), 3.4);

        // A. 地图尺度的示意光：整面都看得清（原样保留）
        float softLight = 0.42 + 0.68 * smoothstep(-0.22, 0.82, ndl);
        vec3 softCol = surfaceCol * softLight;
        softCol += uSnow * isOcean * (1.0 - clouds) * pow(max(dot(N, H), 0.0), 34.0) * 0.24;
        softCol = mix(softCol, uAtmo, rim * 0.45 * softLight);

        // B. 太空里的真实光照：有晨昏线、夜面、城市灯、海面高光和薄薄一圈大气
        float day = smoothstep(-0.1, 0.24, ndl);
        float sunLit = day * (0.3 + 0.86 * pow(clamp(ndl, 0.0, 1.0), 0.72));
        vec3 dayCol = surfaceCol * sunLit;
        // 晨昏线上一条很窄的暖色
        float dusk = smoothstep(-0.12, 0.02, ndl) * (1.0 - smoothstep(0.02, 0.26, ndl));
        dayCol += vec3(1.0, 0.5, 0.26) * dusk * 0.07 * (0.4 + 0.6 * clouds);
        // 海面太阳高光：窄而亮，云下面没有
        dayCol += vec3(1.0, 0.94, 0.82) * isOcean * (1.0 - clouds) * day * (pow(max(dot(N, H), 0.0), 90.0) * 0.85 + pow(max(dot(N, H), 0.0), 14.0) * 0.07);
        // 夜面：极淡的冷色地表 + 城市灯（云层挡掉一部分）
        float lights = texture2D(tNight, vUv).r;
        vec3 nightCol = surfaceCol * vec3(0.016, 0.022, 0.036);
        nightCol += vec3(1.0, 0.76, 0.46) * pow(lights, 1.15) * 1.5 * (1.0 - clouds * 0.75);
        vec3 realCol = dayCol + nightCol * (1.0 - day);
        // 大气：边缘发蓝，只在有阳光的一侧；晨昏线附近偏暖
        vec3 airCol = mix(uAtmo, vec3(1.0, 0.62, 0.4), dusk * 0.5);
        realCol = mix(realCol, airCol * (0.25 + 0.75 * day), rim * 0.6 * smoothstep(-0.25, 0.3, ndl));

        vec3 col = mix(softCol, realCol, uRealLight);

        gl_FragColor = vec4(col, uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  this.earthMesh = new THREE.Mesh(geo, earthMat);
  this.earthSystemGroup.add(this.earthMesh);

  const atmoGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.07, 96, 96);
  const atmoMat = new THREE.ShaderMaterial({
    uniforms: {
      uAtmo: { value: this.palette.atmo.clone() },
      uSunDir: { value: sunVec.clone() },
      uOpacity: { value: 1.0 },
      uRealLight: { value: 0.0 },
    },
    transparent: true,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vPosW;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosW = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uAtmo;
      uniform vec3 uSunDir;
      uniform float uOpacity;
      uniform float uRealLight;
      varying vec3 vNormalW;
      varying vec3 vPosW;
      void main() {
        vec3 V = normalize(cameraPosition - vPosW);
        float mu = dot(vNormalW, V);
        // A. 原来的柔光圈（地图尺度）
        float rimOld = pow(clamp(0.7 - mu, 0.0, 1.0), 2.5);
        float sunSideOld = smoothstep(-0.35, 0.65, dot(-vNormalW, uSunDir));
        vec4 oldCol = vec4(uAtmo, rimOld * sunSideOld * 0.78);
        // B. 太空里的大气边：贴着地球边缘一条细亮线，往外很快淡掉；背对太阳的一侧是黑的。
        //    镜头绕到地球背后、太阳快从边缘出来时，逆光那一段特别亮（日出前的那道光弧）。
        float x = clamp(-mu / 0.357, 0.0, 1.0);
        float glow = pow(x, 2.4) * 0.6 + pow(x, 14.0) * 0.9;
        float lit = smoothstep(-0.28, 0.36, dot(vNormalW, uSunDir));
        float fwd = pow(clamp(dot(-V, uSunDir), 0.0, 1.0), 10.0);
        float limbSun = smoothstep(-0.5, 0.25, dot(vNormalW, uSunDir));
        vec3 airCol = mix(uAtmo, vec3(1.0, 0.8, 0.6), fwd * 0.7);
        float a = glow * (lit * 0.9 + fwd * limbSun * 2.4);
        vec4 newCol = vec4(airCol, a);
        vec4 c = mix(oldCol, newCol, uRealLight);
        gl_FragColor = vec4(c.rgb, c.a * uOpacity);
      }
    `,
  });
  this.atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
  this.earthSystemGroup.add(this.atmoMesh);

  // 月球：真实大小比例（地球的 0.273 倍），月海与环形山用噪声画，按真实太阳方向受光
  this.moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_RADIUS * 0.273, 48, 48),
    new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: { value: sunVec.clone() },
        uOpacity: { value: 1.0 },
      },
      transparent: true,
      vertexShader: `
        varying vec3 vUnit;
        varying vec3 vNormalW;
        void main() {
          vUnit = normalize(position);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform float uOpacity;
        varying vec3 vUnit;
        varying vec3 vNormalW;
        float hash31(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }
        float noise3(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x), mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x), mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
            f.z);
        }
        float fbm3(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 5; i++) { v += a * noise3(p); p = p * 2.07 + vec3(3.1, 7.7, 1.9); a *= 0.5; }
          return v;
        }
        void main() {
          vec3 n = normalize(vUnit);
          float maria = smoothstep(0.47, 0.6, fbm3(n * 1.9 + 4.0));
          float rough = fbm3(n * 9.0);
          float craters = smoothstep(0.62, 0.7, fbm3(n * 16.0 + 9.0)) * 0.22;
          vec3 albedo = mix(vec3(0.64, 0.63, 0.61), vec3(0.3, 0.3, 0.32), maria);
          albedo *= 0.82 + 0.36 * rough;
          albedo += craters;
          float ndl = dot(normalize(vNormalW), uSunDir);
          // 月面是粗糙的尘土，满月时几乎不暗边：用偏平的受光曲线
          float lit = smoothstep(-0.02, 0.12, ndl) * (0.35 + 0.75 * pow(clamp(ndl, 0.0, 1.0), 0.6));
          vec3 col = albedo * (lit + 0.012);
          gl_FragColor = vec4(col, uOpacity);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  this.earthSystemGroup.add(this.moonMesh);

  const mOrbitPts: THREE.Vector3[] = [];
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    mOrbitPts.push(new THREE.Vector3(Math.cos(a) * 14.2, Math.sin(a) * 1.1, Math.sin(a) * 14.2));
  }
  this.moonOrbitLine = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(mOrbitPts),
    new THREE.LineBasicMaterial({
      color: this.palette.orbitLine,
      transparent: true,
      opacity: 0.35,
    }),
  );
  this.earthSystemGroup.add(this.moonOrbitLine);
}
