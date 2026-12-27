// 由原文件原样搬出的 GLSL 着色器源码
export const SHARED_NOISE_GLSL = /* glsl */ `
  float hash31(vec3 p) {
    p = fract(p * vec3(443.8975, 397.2973, 491.1871));
    p += dot(p, p.yxz + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
    float nx00 = mix(n000, n100, u.x);
    float nx10 = mix(n010, n110, u.x);
    float nx01 = mix(n001, n101, u.x);
    float nx11 = mix(n011, n111, u.x);
    float nxy0 = mix(nx00, nx10, u.y);
    float nxy1 = mix(nx01, nx11, u.y);
    return mix(nxy0, nxy1, u.z);
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p = p * 2.04 + vec3(1.7, 9.2, 4.3);
      a *= 0.5;
    }
    return v;
  }
`;

export const SOLAR_GLSL_1 = /* glsl */ `
        varying vec2 vUv;
        varying vec3 vObjNormal;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec3 vObjPos;
        void main() {
          vUv = uv;
          vObjPos = normalize(position);
          vObjNormal = normalize(normal);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
`;

export const SOLAR_GLSL_2 = /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        uniform float uHasTex;
        uniform sampler2D uPhotosphereTex;
        uniform vec3 uCore;
        uniform vec3 uCorona;

        varying vec2 vUv;
        varying vec3 vObjNormal;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec3 vObjPos;

        ${SHARED_NOISE_GLSL}

        void main() {
          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float mu = max(dot(N, V), 0.0);

          // 太阳差动自转: 赤道自转角速度高于两极
          float lat = vObjPos.y;
          float diffOmega = 1.0 - 0.24 * lat * lat;
          float uPrimary = fract(vUv.x + uTime * 0.0085 * diffOmega);
          float uSecondary = fract(vUv.x - uTime * 0.0052 * diffOmega + 0.017);

          // 等离子体微尺度缓慢翻涌扰动
          float swirlA = fbm3(vObjPos * 9.5 + vec3(uTime * 0.06, -uTime * 0.04, uTime * 0.05));
          float swirlB = fbm3(vObjPos * 16.0 - vec3(uTime * 0.05, uTime * 0.07, -uTime * 0.03));
          vec2 flowOffset = vec2(swirlA - 0.5, swirlB - 0.5) * 0.012;

          vec3 texCol;
          if (uHasTex > 0.5) {
            vec2 uvA = vec2(uPrimary, clamp(vUv.y + flowOffset.y, 0.003, 0.997)) + vec2(flowOffset.x, 0.0);
            vec2 uvB = vec2(uSecondary, clamp(vUv.y - flowOffset.y * 0.7, 0.003, 0.997));
            vec3 sampleA = texture2D(uPhotosphereTex, uvA).rgb;
            vec3 sampleB = texture2D(uPhotosphereTex, uvB).rgb;
            texCol = mix(sampleA, sampleB, 0.28);
          } else {
            float gran = fbm3(vObjPos * 26.0 + vec3(uTime * 0.08));
            float fine = fbm3(vObjPos * 52.0 - vec3(uTime * 0.1));
            float val = smoothstep(0.26, 0.78, gran * 0.68 + fine * 0.32);
            texCol = mix(vec3(0.75, 0.22, 0.03), vec3(1.0, 0.92, 0.68), val);
          }

          // 真实 5778K 恒星黑体炽白耀金光球层（彻底告别暗红棕橘皮球！中心炽白刺眼、向边缘过渡为熔金暖橙）
          float limbDarkening = pow(max(mu, 0.001), 0.36);
          float texLum = dot(texCol, vec3(0.299, 0.587, 0.114));
          // 柔和提取对流米粒微起伏，仅在真实黑子本影处保留深琥珀小斑点
          float granDetail = clamp((texLum - 0.34) * 0.65 + 0.86, 0.42, 1.15);

          vec3 centerIncandescent = vec3(1.0, 0.99, 0.92) * 1.38;
          vec3 midSolarGold = vec3(1.0, 0.86, 0.46) * 1.18;
          vec3 limbMoltenOrange = vec3(1.0, 0.54, 0.14) * 0.98;

          vec3 baseBlackbody = mix(
            limbMoltenOrange,
            mix(midSolarGold, centerIncandescent, smoothstep(0.45, 0.95, limbDarkening)),
            limbDarkening
          );
          vec3 photosphere = baseBlackbody * granDetail;

          // 边缘炽亮色球光环，与外层日冕无缝熔接
          float chromosphereRim = pow(1.0 - mu, 3.2);
          photosphere += vec3(1.0, 0.78, 0.36) * chromosphereRim * 0.55;

          gl_FragColor = vec4(photosphere, uOpacity);
        }
`;

export const SOLAR_GLSL_3 = /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
`;

export const SOLAR_GLSL_4 = /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uCore;
        uniform vec3 uCorona;
        uniform float uSunRadiusNorm;
        varying vec2 vUv;

        float hash12(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
            mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float angularRayNoise(float angle, float freq, float phase) {
          vec2 dir = vec2(cos(angle), sin(angle)) * freq;
          return noise2(dir + vec2(phase, -phase * 0.6));
        }

        void main() {
          float r = length(vUv);
          if (r > 1.0) discard;

          float theta = atan(vUv.y, vUv.x);
          float dr = max(0.0, r - uSunRadiusNorm * 0.94);

          // 真实光学逆幂散射日冕（彻底剔除弯曲风扇条纹！让炽白恒星本体与金白日冕浑然一体！）
          float outerMask = 1.0 - smoothstep(0.58, 1.0, r);
          float innerCoreBloom = exp(-pow(r / max(0.01, uSunRadiusNorm * 1.18), 2.1)) * 0.62;
          float inversePowerGlow = (0.38 / (1.0 + pow(dr * 9.2, 1.75))) * smoothstep(uSunRadiusNorm * 0.65, uSunRadiusNorm * 1.02, r);

          // 笔直纤细的真实直线日冕光芒微丝（绝不弯曲成风车！）
          float straightRays = angularRayNoise(theta, 18.0, uTime * 0.03) * 0.55
                             + angularRayNoise(theta + 1.1, 38.0, -uTime * 0.04) * 0.45;
          float rayGlow = exp(-dr * 5.8) * (0.78 + 0.45 * straightRays) * smoothstep(uSunRadiusNorm * 0.88, uSunRadiusNorm * 1.05, r) * 0.42;

          // 高级电影镜头直线光学星芒（十字主芒 + 柔和斜芒）
          float spikeH = exp(-abs(vUv.y) * 58.0) * exp(-abs(vUv.x) * 3.2);
          float spikeV = exp(-abs(vUv.x) * 58.0) * exp(-abs(vUv.y) * 3.2);
          float spikeD1 = exp(-abs(vUv.x - vUv.y) * 76.0) * exp(-r * 4.8);
          float spikeD2 = exp(-abs(vUv.x + vUv.y) * 76.0) * exp(-r * 4.8);
          float diffraction = (spikeH + spikeV) * 0.16 + (spikeD1 + spikeD2) * 0.07;

          float intensity = (innerCoreBloom + inversePowerGlow + rayGlow + diffraction) * outerMask;
          vec3 glareWhite = vec3(1.0, 0.98, 0.9);
          vec3 warmGold = mix(uCore, uCorona, 0.55);
          vec3 deepAmber = mix(uCorona, vec3(1.0, 0.46, 0.12), 0.45);
          vec3 col = mix(glareWhite, mix(warmGold, deepAmber, smoothstep(0.06, 0.48, dr)), smoothstep(0.0, 0.14, dr));

          gl_FragColor = vec4(col, clamp(intensity, 0.0, 1.0) * uOpacity);
        }
`;

export const SOLAR_GLSL_5 = /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
`;

export const SOLAR_GLSL_6 = /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uCore;
        uniform vec3 uCorona;
        uniform float uSunRadiusNorm;
        varying vec2 vUv;

        float hash12(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
            mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm2(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise2(p);
            p = p * 2.1 + vec2(3.1, 7.4);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          float r = length(vUv);
          if (r < uSunRadiusNorm * 0.94 || r > 1.0) discard;

          float theta = atan(vUv.y, vUv.x);
          float h = max(0.0, r - uSunRadiusNorm * 0.99);

          // 多个离散角度太阳日珥喷发区
          float arcBand =
            exp(-pow(sin(theta - 0.52) * 3.8, 2.0)) * 1.00 +
            exp(-pow(sin(theta - 2.24) * 4.2, 2.0)) * 0.92 +
            exp(-pow(sin(theta + 2.18) * 4.5, 2.0)) * 0.85 +
            exp(-pow(sin(theta + 0.78) * 3.6, 2.0)) * 0.78;

          vec2 polarCoord = vec2(cos(theta), sin(theta)) * 4.2 + vec2(h * 11.0 - uTime * 0.22, uTime * 0.14);
          float flame = fbm2(polarCoord);
          float reach = 0.032 + arcBand * (0.11 + 0.08 * flame);

          float tongue = (1.0 - smoothstep(0.0, reach, h)) * smoothstep(uSunRadiusNorm * 0.96, uSunRadiusNorm * 1.005, r);
          float wisps = smoothstep(0.32, 0.82, flame);

          // 磁环空心感：突出底部与拱顶亮线
          float archShell = 0.55 + 0.75 * exp(-pow((h - reach * 0.52) / max(reach * 0.24, 0.01), 2.0));
          float alpha = tongue * wisps * archShell * arcBand;

          vec3 flameCol = mix(vec3(1.0, 0.28, 0.06), uCore, smoothstep(0.08, 0.0, h) * 0.65 + wisps * 0.25);
          gl_FragColor = vec4(flameCol * 1.2, clamp(alpha, 0.0, 0.88) * uOpacity);
        }
`;

export const SOLAR_GLSL_7 = /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
`;

export const SOLAR_GLSL_8 = /* glsl */ `
        uniform float uOpacity;
        uniform vec3 uCore;
        uniform vec3 uCorona;
        varying vec2 vUv;
        void main() {
          float d = length(vUv);
          if (d > 1.0) discard;
          float glow = exp(-d * 4.8) * 0.28 + exp(-d * 2.3) * 0.08;
          float edgeFade = 1.0 - smoothstep(0.62, 1.0, d);
          vec3 col = mix(uCorona, uCore, exp(-d * 5.2));
          gl_FragColor = vec4(col, glow * edgeFade * uOpacity);
        }
`;

export const SOLAR_GLSL_9 = /* glsl */ `
          varying vec2 vUv;
          varying vec3 vNormal;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vNormal = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
`;

export const SOLAR_GLSL_10 = /* glsl */ `
          uniform float uTime;
          uniform float uOpacity;
          uniform float uPhase;
          uniform float uSpeed;
          uniform vec3 uCore;
          uniform vec3 uCorona;
          varying vec2 vUv;
          varying vec3 vNormal;
          varying vec3 vWorldPos;
          void main() {
            vec3 V = normalize(cameraPosition - vWorldPos);
            float coreBeam = pow(abs(dot(normalize(vNormal), V)), 0.75);
            float archEnds = sin(vUv.x * 3.14159265);
            float flow = 0.55 + 0.45 * sin(vUv.x * 16.0 - uTime * uSpeed * 3.2 + uPhase);
            float pulse = 0.65 + 0.35 * sin(uTime * 1.4 + uPhase * 2.1);
            vec3 col = mix(vec3(1.0, 0.30, 0.06), uCore, archEnds * 0.65);
            float alpha = archEnds * coreBeam * flow * pulse * 0.78;
            gl_FragColor = vec4(col, alpha * uOpacity);
          }
`;

export const SOLAR_GLSL_11 = /* glsl */ `
        varying vec3 vObjPos;
        varying vec3 vSolarPos;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          vObjPos = normalize(position);
          // 利用行星中心相对太阳中心 (0,0,0) 的世界位置求精准光照方向
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vSolarPos = position;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
`;

export const SOLAR_GLSL_12 = /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        uniform float uPlanetType;
        uniform vec3 uEarthBlue;
        uniform vec3 uSandTone;
        uniform vec3 uGoldTone;
        uniform vec3 uCyanTone;
        uniform vec3 uCorona;

        varying vec3 vObjPos;
        varying vec3 vSolarPos;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;

        ${SHARED_NOISE_GLSL}

        void main() {
          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          // 由外部通过 uniform 传入或由太阳世界位置计算不依赖父级缩放的光照方向
          // 注: 行星本体材质使用 uSunWorldPos 更准确，若无则近似世界原点; 下方统一用 uSunWorldPos 替换
          vec3 p = normalize(vObjPos);
          float lat = asin(clamp(p.y, -1.0, 1.0));
          float lon = atan(p.z, p.x);

          vec3 albedo = vec3(0.5);
          vec3 rimColor = vec3(0.5);
          float rimStrength = 0.25;
          float specStrength = 0.05;

          if (uPlanetType < 0.5) {
            // 水星: 陨石坑硅酸盐灰褐岩石表面
            float craters = fbm3(p * 11.0);
            float micro = fbm3(p * 28.0);
            float shade = smoothstep(0.28, 0.76, craters * 0.65 + micro * 0.35);
            albedo = mix(vec3(0.30, 0.28, 0.27), mix(uSandTone, vec3(0.68, 0.64, 0.60), 0.72), shade);
            rimColor = vec3(0.55, 0.50, 0.46);
            rimStrength = 0.08;
          } else if (uPlanetType < 1.5) {
            // 金星: 硫酸云涡旋条带 + 浓厚金奶油大气边缘光
            float swirl = fbm3(vec3(p.x * 3.5 + uTime * 0.04, p.y * 6.5, p.z * 3.5));
            float bands = 0.5 + 0.5 * sin(p.y * 9.0 + swirl * 4.5);
            albedo = mix(mix(uGoldTone, vec3(0.78, 0.58, 0.34), 0.5), vec3(0.97, 0.89, 0.70), bands * 0.7 + swirl * 0.3);
            rimColor = vec3(1.0, 0.88, 0.62);
            rimStrength = 0.42;
          } else if (uPlanetType < 2.5) {
            // 地球: 深蓝大洋 + 陆地轮廓 + 流云 + 瑞利散射蔚蓝大气边
            float cont = fbm3(p * 3.4 + vec3(0.8, 0.2, 1.3));
            float landMask = smoothstep(0.49, 0.55, cont);
            float iceMask = smoothstep(0.78, 0.90, abs(p.y));
            vec3 oceanCol = mix(uEarthBlue, vec3(0.05, 0.24, 0.56), 0.45);
            vec3 landCol = mix(vec3(0.18, 0.42, 0.24), uSandTone, smoothstep(0.52, 0.72, cont) * 0.55);
            albedo = mix(oceanCol, landCol, landMask);
            albedo = mix(albedo, vec3(0.94, 0.97, 1.0), iceMask);
            float clouds = smoothstep(0.52, 0.78, fbm3(p * 5.2 + vec3(uTime * 0.04, 0.0, -uTime * 0.03)));
            albedo = mix(albedo, vec3(0.98, 0.99, 1.0), clouds * 0.62);
            rimColor = mix(uCyanTone, vec3(0.38, 0.72, 1.0), 0.65);
            rimStrength = 0.55;
            specStrength = (1.0 - landMask) * (1.0 - clouds * 0.7) * 0.32;
          } else if (uPlanetType < 3.5) {
            // 火星: 铁锈赤赭地貌 + 极冠冰盖 + 薄尘大气
            float terrain = fbm3(p * 5.5 + vec3(2.1, 0.4, 0.9));
            float poles = smoothstep(0.84, 0.94, abs(p.y));
            vec3 rustDark = mix(uCorona, vec3(0.44, 0.16, 0.09), 0.72);
            vec3 rustLight = mix(uSandTone, vec3(0.84, 0.43, 0.23), 0.68);
            albedo = mix(rustDark, rustLight, smoothstep(0.32, 0.74, terrain));
            albedo = mix(albedo, vec3(0.93, 0.91, 0.89), poles);
            rimColor = vec3(0.94, 0.58, 0.38);
            rimStrength = 0.24;
          } else if (uPlanetType < 4.5) {
            // 木星: 程序化高精细纬向气流带 + 涡旋剪切片 + 经典大红斑 (Great Red Spot)
            float turb = fbm3(vec3(p.x * 6.0, p.y * 14.0, p.z * 6.0));
            float fineTurb = fbm3(vec3(p.x * 16.0 + turb * 1.8, p.y * 28.0, p.z * 16.0));
            float yBand = p.y + (turb - 0.5) * 0.095 + (fineTurb - 0.5) * 0.032;

            float zonePattern = sin(yBand * 22.0) * 0.5 + 0.5;
            float subBands = sin(yBand * 48.0 + turb * 3.0) * 0.5 + 0.5;

            vec3 creamZone = vec3(0.94, 0.88, 0.76);
            vec3 ochreBelt = mix(uSandTone, vec3(0.76, 0.49, 0.29), 0.72);
            vec3 umberBelt = vec3(0.50, 0.28, 0.18);
            vec3 polarSlate = vec3(0.46, 0.43, 0.40);

            albedo = mix(ochreBelt, creamZone, smoothstep(0.28, 0.76, zonePattern));
            albedo = mix(albedo, umberBelt, (1.0 - smoothstep(0.15, 0.45, subBands)) * 0.45);
            albedo = mix(albedo, polarSlate, smoothstep(0.66, 0.95, abs(p.y)) * 0.72);

            // 大红斑 (南纬约 22 度，经度 0.75 rad 处椭圆反气旋风暴)
            float dLat = (lat + 0.38) / 0.135;
            float dLon = mod(lon - 0.75 + 3.14159265, 6.2831853) - 3.14159265;
            float dLonScaled = dLon / 0.245;
            float rSpot = sqrt(dLat * dLat + dLonScaled * dLonScaled);
            if (rSpot < 1.35) {
              float angleSpot = atan(dLat, dLonScaled) + (1.35 - rSpot) * 4.5;
              float swirlSpot = 0.5 + 0.5 * sin(rSpot * 14.0 - angleSpot * 2.0 + fineTurb * 2.0);
              float spotMask = 1.0 - smoothstep(0.68, 1.15, rSpot);
              vec3 spotOuter = vec3(0.84, 0.34, 0.20);
              vec3 spotCore = vec3(0.68, 0.20, 0.12);
              vec3 spotCol = mix(spotCore, spotOuter, swirlSpot * 0.65 + (1.0 - rSpot) * 0.35);
              albedo = mix(albedo, spotCol, spotMask * 0.92);
            }
            rimColor = vec3(0.95, 0.85, 0.68);
            rimStrength = 0.28;
          } else if (uPlanetType < 5.5) {
            // 土星: 柔和香槟金乳脂气带 + 微弱极区六边形冷调
            float turb = fbm3(vec3(p.x * 4.5, p.y * 12.0, p.z * 4.5));
            float bands = 0.5 + 0.5 * sin((p.y + (turb - 0.5) * 0.04) * 26.0);
            vec3 paleCream = vec3(0.93, 0.86, 0.68);
            vec3 warmGold = mix(uGoldTone, vec3(0.76, 0.64, 0.44), 0.55);
            albedo = mix(warmGold, paleCream, bands * 0.72 + turb * 0.28);
            albedo = mix(albedo, vec3(0.56, 0.58, 0.54), smoothstep(0.72, 0.98, abs(p.y)) * 0.65);
            rimColor = vec3(0.94, 0.86, 0.68);
            rimStrength = 0.25;
          } else if (uPlanetType < 6.5) {
            // 天王星: 冰蓝青甲烷雾层与极地微亮
            float band = 0.5 + 0.5 * sin(p.y * 10.0 + fbm3(p * 4.0) * 1.5);
            albedo = mix(mix(uCyanTone, vec3(0.44, 0.80, 0.84), 0.65), vec3(0.66, 0.90, 0.92), band * 0.55);
            rimColor = vec3(0.62, 0.92, 0.95);
            rimStrength = 0.38;
          } else {
            // 海王星: 深邃钴蓝冰巨星 + 高空白色甲烷卷云条纹
            float streak = fbm3(vec3(p.x * 4.0, p.y * 16.0, p.z * 4.0));
            float wisp = smoothstep(0.62, 0.82, streak);
            albedo = mix(vec3(0.14, 0.32, 0.78), mix(uEarthBlue, vec3(0.24, 0.52, 0.92), 0.5), 0.5 + 0.5 * sin(p.y * 14.0));
            albedo = mix(albedo, vec3(0.78, 0.88, 1.0), wisp * 0.42);
            rimColor = vec3(0.42, 0.68, 1.0);
            rimStrength = 0.44;
          }

          // 由太阳中心方向照亮 (向内指向太阳: 由 update 写入 uSunDir 或直接从 vWorldPos 计算)
          // 在局部/世界坐标系中注入 uSunDir uniform 保证太阳光照晨昏线绝对精准
          gl_FragColor = vec4(albedo, uOpacity);
        }
`;

export const SOLAR_GLSL_13 = /* glsl */ `
          vec3 L = normalize(uSunWorldPos - vWorldPos);
          float ndl = dot(N, L);
          // 柔和行星晨昏线过渡 (Twilight Terminator) + 宇宙柔和星光夜面兜底，保证全八大行星立体轮廓与色彩清晰可见
          float diffuse = smoothstep(-0.18, 0.44, ndl);
          float lit = 0.24 + 0.88 * diffuse;

          // 海洋/气态冰层微弱高光
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 26.0) * specStrength * diffuse;

          // 向阳面大气边缘瑞利散射光晕 + 选中星体时的克制暗金边晕
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8);
          float dayEdge = 0.34 + 0.66 * smoothstep(-0.24, 0.36, ndl);
          vec3 selectRim = mix(uCorona, vec3(1.0, 0.92, 0.68), 0.5) * fresnel * 0.72 * uSelected;
          vec3 finalCol = albedo * lit + vec3(1.0, 0.97, 0.90) * spec + rimColor * fresnel * rimStrength * dayEdge + selectRim;

          gl_FragColor = vec4(finalCol, uOpacity);
`;

export const SOLAR_GLSL_14 = /* glsl */ `
        varying vec3 vLocalPos;
        varying vec3 vWorldPos;
        varying float vPlanetScale;
        void main() {
          vLocalPos = position;
          vPlanetScale = length(vec3(modelMatrix[0].xyz));
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
`;

export const SOLAR_GLSL_15 = /* glsl */ `
        uniform float uOpacity;
        uniform float uInnerR;
        uniform float uOuterR;
        uniform float uPlanetRadius;
        uniform vec3 uPlanetWorldPos;
        uniform vec3 uSunWorldPos;
        uniform vec3 uSandTone;
        uniform vec3 uGoldTone;

        varying vec3 vLocalPos;
        varying vec3 vWorldPos;
        varying float vPlanetScale;

        void main() {
          float r = length(vLocalPos.xy);
          float t = clamp((r - uInnerR) / (uOuterR - uInnerR), 0.0, 1.0);

          // 卡西尼环缝 (Cassini Division, t ~ 0.62..0.68) 与恩克环缝 (Encke Gap, t ~ 0.89)
          float cassini = 1.0 - 0.94 * exp(-pow((t - 0.65) / 0.026, 2.0));
          float encke = 1.0 - 0.68 * exp(-pow((t - 0.895) / 0.008, 2.0));

          // 冰晶同心细环纹密度曲线 (C环半透明 -> B环厚实亮白金 -> A环细密冷金)
          float cRing = smoothstep(0.0, 0.16, t) * 0.34;
          float bRing = smoothstep(0.16, 0.24, t) * (1.0 - smoothstep(0.60, 0.64, t)) * 0.88;
          float aRing = smoothstep(0.66, 0.70, t) * (1.0 - smoothstep(0.95, 1.0, t)) * 0.62;
          float ringlet = 0.72 + 0.18 * sin(t * 145.0) + 0.10 * cos(t * 310.0);

          float density = clamp((cRing + bRing + aRing) * cassini * encke * ringlet, 0.0, 0.94);
          if (density < 0.01) discard;

          // 土星本体向背阳面投射在光环上的真实柱面阴影
          vec3 sunDir = normalize(uSunWorldPos - uPlanetWorldPos);
          vec3 rel = vWorldPos - uPlanetWorldPos;
          float proj = dot(rel, sunDir);
          float perpDist = length(rel - sunDir * proj);
          float worldPlanetR = uPlanetRadius * vPlanetScale;
          float inShadow = step(proj, 0.0) * (1.0 - smoothstep(worldPlanetR * 0.94, worldPlanetR * 1.08, perpDist));
          float shadowFactor = mix(1.0, 0.14, inShadow);

          vec3 warmIce = mix(uGoldTone, vec3(0.95, 0.90, 0.78), 0.75);
          vec3 coolIce = mix(uSandTone, vec3(0.76, 0.74, 0.72), 0.65);
          vec3 ringCol = mix(coolIce, warmIce, smoothstep(0.15, 0.58, t) * (1.0 - smoothstep(0.65, 0.90, t) * 0.4));

          gl_FragColor = vec4(ringCol * shadowFactor, density * uOpacity);
        }
`;

export const SOLAR_GLSL_16 = /* glsl */ `
            varying vec2 vPos;
            void main() {
              vPos = position.xy;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
`;

export const SOLAR_GLSL_17 = /* glsl */ `
            uniform float uOpacity;
            uniform vec3 uCyanTone;
            varying vec2 vPos;
            void main() {
              float r = length(vPos);
              float band = 0.5 + 0.5 * sin(r * 65.0);
              vec3 col = mix(uCyanTone, vec3(0.78, 0.94, 0.98), 0.6);
              gl_FragColor = vec4(col, (0.14 + 0.14 * band) * uOpacity);
            }
`;

export const SOLAR_GLSL_18 = /* glsl */ `
        attribute float aSize;
        attribute vec3 color;
        uniform float uPixelRatio;
        varying vec3 vColor;
        void main() {
          vColor = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uPixelRatio * (52.0 / max(4.0, -mv.z)), 1.0, 5.5);
          gl_Position = projectionMatrix * mv;
        }
`;

export const SOLAR_GLSL_19 = /* glsl */ `
        uniform float uOpacity;
        varying vec3 vColor;
        void main() {
          vec2 d = gl_PointCoord * 2.0 - 1.0;
          float r2 = dot(d, d);
          if (r2 > 1.0) discard;
          float alpha = smoothstep(1.0, 0.25, r2) * 0.62;
          gl_FragColor = vec4(vColor, alpha * uOpacity);
        }
`;
