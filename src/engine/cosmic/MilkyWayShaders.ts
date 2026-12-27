// 由原文件原样搬出的 GLSL 着色器源码
export const MW_GLSL_1 = /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float scaleX = length(vec3(modelMatrix[0].xyz));
          mvCenter.xy += position.xy * scaleX;
          gl_Position = projectionMatrix * mvCenter;
        }
`;

export const MW_GLSL_2 = /* glsl */ `
        uniform sampler2D tMap;
        uniform float uHasTex;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          if (uHasTex < 0.5 || uOpacity <= 0.002) discard;
          vec4 tex = texture2D(tMap, vUv);
          if (tex.a < 0.008) discard;
          // 与深空星系场同色温、同亮度权重（暖金核+柔蓝旋臂，绝不偏白偏亮）！
          vec3 naturalCol = tex.rgb * vec3(1.04, 0.94, 0.88);
          float intensity = tex.a * uOpacity * 0.72;
          gl_FragColor = vec4(naturalCol * intensity, intensity);
        }
`;

export const MW_GLSL_3 = /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;

      void main() {
        vUv = uv;
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
`;

export const MW_GLSL_4 = /* glsl */ `
      uniform sampler2D uDiskMap;
      uniform float uHasTex;
      uniform float uOpacity;
      uniform float uDeepFade;
      uniform float uLayerY;
      uniform float uLayerWeight;
      uniform vec3 uCoreColor;
      uniform vec3 uArmColor;
      uniform vec3 uRoseColor;
      uniform vec3 uCamPos;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;

      void main() {
        vec2 centered = vUv * 2.0 - 1.0;
        float rNorm = length(centered);
        if (rNorm > 0.99) discard;

        vec3 viewDir = normalize(uCamPos - vWorldPos);
        float absViewCos = abs(dot(normalize(vWorldNormal), viewDir));

        // 侧视时平滑隐藏偏离银道面的上下薄层以免看出分层片缘，仅保留赤道层体现暗尘埃带
        float layerAbs = abs(uLayerY);
        float edgeOnKeep = mix(smoothstep(0.06, 0.34, absViewCos), 1.0, 1.0 - smoothstep(0.02, 0.14, layerAbs));

        // 厚盘集中在中心，外盘呈真实薄盘自然收薄
        float radialThin = 1.0 - smoothstep(0.32, 0.88, rNorm) * smoothstep(0.05, 0.36, layerAbs);

        vec4 texel = vec4(0.0);
        if (uHasTex > 0.5) {
          texel = texture2D(uDiskMap, vUv);
        } else {
          // 贴图到达前的 0ms 程序化丝绒星盘兜底
          float theta = atan(centered.y, centered.x);
          float rw = rNorm * 36.0;
          float wind = 2.45 * log(1.0 + rw * 0.36);
          float spiral = 0.5 + 0.5 * cos((theta - wind) * 4.0);
          float core = exp(-rNorm * rNorm * 14.0);
          float diskEnv = exp(-rNorm * 3.1) * (1.0 - smoothstep(0.72, 0.98, rNorm));
          vec3 col = mix(uArmColor * 0.72, uCoreColor * 1.12, clamp(core * 1.6, 0.0, 1.0));
          float a = clamp((core * 0.88 + spiral * diskEnv * 0.55) * (1.0 - smoothstep(0.75, 0.98, rNorm)), 0.0, 0.95);
          texel = vec4(col, a);
        }

        // 原汁原味呈现与万千星系同源的哈勃天文摄影色彩（仅保留极克制的暗尘埃微调，绝不过度染色）
        float luma = dot(texel.rgb, vec3(0.299, 0.587, 0.114));
        float coreWeight = exp(-rNorm * rNorm * 18.0);
        vec3 tinted = mix(texel.rgb, texel.rgb * mix(uArmColor * 1.15, uCoreColor * 1.12, coreWeight), 0.14);

        // 在侧视（edge-on）时于赤道中间层强化深棕黑星际暗尘埃带吸收感
        float isEquatorial = 1.0 - smoothstep(0.0, 0.14, layerAbs);
        float edgeOnStrength = 1.0 - smoothstep(0.05, 0.38, absViewCos);
        float dustBandMask = smoothstep(0.10, 0.34, rNorm) * (1.0 - smoothstep(0.72, 0.94, rNorm));
        float dustDarken = edgeOnStrength * isEquatorial * dustBandMask;
        vec3 darkDustTint = vec3(0.06, 0.03, 0.02);
        tinted = mix(tinted, darkDustTint, dustDarken * 0.68);

        // 远景 (uDeepFade -> 1.0) 下完全熄灭多层立体切片，100% 交由同源哈勃双生层呈现！
        float deepMod = 1.0 - uDeepFade;
        float viewAlphaBoost = mix(1.18, 0.96, smoothstep(0.05, 0.45, absViewCos));
        float alpha = texel.a * uLayerWeight * edgeOnKeep * radialThin * viewAlphaBoost * uOpacity * deepMod;
        alpha = clamp(alpha, 0.0, 0.92);

        // 确保未加载暗尘埃带在侧视也能提供足够吸收权重
        alpha = max(alpha, dustDarken * 0.55 * uOpacity * deepMod);
        if (alpha < 0.002) discard;

        // 微弱点缀玫瑰红星云余辉保持色泽润度
        tinted += uRoseColor * (max(0.0, texel.r - texel.b) * 0.14 * (1.0 - coreWeight));
        tinted *= mix(0.85, 1.08, smoothstep(0.0, 0.5, luma));

        gl_FragColor = vec4(tinted, alpha);
      }
`;

export const MW_GLSL_5 = /* glsl */ `
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        varying vec3 vLocalDir;

        void main() {
          vLocalDir = position;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPos;
        }
`;

export const MW_GLSL_6 = /* glsl */ `
        uniform vec3 uCoreColor;
        uniform float uOpacity;
        uniform float uDeepFade;

        varying vec3 vNormalView;
        varying vec3 vViewPos;
        varying vec3 vLocalDir;

        void main() {
          vec3 n = normalize(vNormalView);
          vec3 v = normalize(vViewPos);
          float facing = max(0.0, dot(n, v));

          // 四次方柔和体积羽化，彻底消除任何球体几何轮廓感
          float softBody = pow(facing, 2.8);
          float hotCore = pow(facing, 6.2);

          // 极轻微的赤道尘埃压暗感（当视角接近侧视银道面时，核球中央略微被尘埃带切分）
          float eqCut = exp(-(vLocalDir.y * vLocalDir.y) * 28.0);
          float dustMod = 1.0 - eqCut * 0.28;

          vec3 ivoryCenter = mix(uCoreColor, vec3(1.0, 0.96, 0.88), 0.65);
          vec3 col = mix(uCoreColor * 0.92, ivoryCenter, hotCore);
          float intensity = (softBody * 0.22 + hotCore * 0.30) * dustMod;
          float alpha = clamp(intensity * uOpacity * (1.0 - uDeepFade), 0.0, 1.0);
          if (alpha < 0.002) discard;

          gl_FragColor = vec4(col, alpha);
        }
`;

export const MW_GLSL_7 = /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          // 屏幕空间朝向的宽域柔和银心光晕，消除俯仰偏折
          vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float scaleX = length(vec3(modelMatrix[0].xyz));
          mvCenter.xy += position.xy * scaleX;
          gl_Position = projectionMatrix * mvCenter;
        }
`;

export const MW_GLSL_8 = /* glsl */ `
        uniform vec3 uCoreColor;
        uniform float uOpacity;
        uniform float uDeepFade;
        varying vec2 vUv;

        void main() {
          float d = length(vUv);
          if (d > 1.0) discard;
          float g = exp(-d * 4.2) * 0.42;
          float edge = 1.0 - smoothstep(0.55, 1.0, d);
          float alpha = g * edge * uOpacity * (1.0 - uDeepFade);
          vec3 col = mix(uCoreColor, vec3(1.0, 0.94, 0.80), exp(-d * 6.0));
          gl_FragColor = vec4(col, alpha);
        }
`;

export const MW_GLSL_9 = /* glsl */ `
        attribute float aSize;
        attribute float aPhase;
        attribute float aSpike;
        attribute vec3 color;

        uniform float uTime;
        uniform float uPixelRatio;

        uniform float uNear;
        uniform float uMaxPt;
        varying float vNear;
        varying vec3 vCol;
        varying float vSpike;
        varying float vTwinkle;

        void main() {
          vCol = color;
          vSpike = aSpike;
          vTwinkle = 0.88 + 0.12 * sin(uTime * 1.15 + aPhase);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float dist = max(1.5, -mv.z);
          float basePt = aSize * uPixelRatio * (48.0 / dist);
          gl_PointSize = clamp(basePt, 1.0, uMaxPt);
          // 镜头在银盘里时，贴在跟前的星淡掉（那一层由近邻恒星来画），其余的星画小一些
          vNear = smoothstep(uNear * 0.35, uNear + 0.0001, length(mv.xyz));
          gl_Position = projectionMatrix * mv;
        }
`;

export const MW_GLSL_10 = /* glsl */ `
        uniform float uOpacity;
        uniform float uDeepFade;

        varying vec3 vCol;
        varying float vSpike;
        varying float vTwinkle;

        varying float vNear;
        void main() {
          vec2 d = gl_PointCoord * 2.0 - 1.0;
          float r2 = dot(d, d);
          if (r2 > 1.0) discard;

          float core = exp(-r2 * 5.2);
          float halo = exp(-r2 * 1.9) * 0.42;

          // 亮巨星带有柔和微妙的十字衍射星芒
          float spikeTerm = 0.0;
          if (vSpike > 0.1) {
            float sx = exp(-abs(d.y) * 14.0) * exp(-abs(d.x) * 3.2);
            float sy = exp(-abs(d.x) * 14.0) * exp(-abs(d.y) * 3.2);
            spikeTerm = (sx + sy) * 0.48 * vSpike;
          }

          // 近看银河系时显现 55,000 颗璀璨独立恒星，拉远汇入万千星系深场 (uDeepFade -> 1) 时 100% 隐去离散白星点，避免压缩成高对比白漩涡！
          float alpha = (core + halo + spikeTerm) * vTwinkle * uOpacity * (1.0 - uDeepFade) * vNear;
          gl_FragColor = vec4(vCol, clamp(alpha, 0.0, 1.0));
        }
`;

export const MW_GLSL_11 = /* glsl */ `
        attribute vec3 aCenter;
        attribute vec4 aParam;
        attribute vec3 aTint;

        varying vec2 vUv;
        varying vec3 vTint;
        varying float vSeed;

        void main() {
          vUv = uv;
          vTint = aTint;
          vSeed = aParam.z;

          float size = aParam.x;
          float rot = aParam.y;
          float cr = cos(rot);
          float sr = sin(rot);
          vec2 localCorner = vec2(
            position.x * cr - position.y * sr,
            position.x * sr + position.y * cr
          ) * size;

          // 在视图空间展开 Billboard，保持柔和三维体积视差且无薄片穿模边
          vec4 mvCenter = modelViewMatrix * vec4(aCenter, 1.0);
          float worldScale = length(vec3(modelMatrix[0].xyz));
          mvCenter.xy += localCorner * worldScale;
          gl_Position = projectionMatrix * mvCenter;
        }
`;

export const MW_GLSL_12 = /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        uniform float uDeepFade;

        varying vec2 vUv;
        varying vec3 vTint;
        varying float vSeed;

        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;

          // 程序化两叶非对称星云絮团，避免僵硬圆盘感
          float angle = atan(p.y, p.x);
          float lobe = 0.78 + 0.22 * sin(angle * 2.0 + vSeed) + 0.14 * cos(angle * 3.0 - vSeed * 1.7 + uTime * 0.08);
          float wispy = 0.82 + 0.18 * sin(p.x * 4.5 + vSeed) * cos(p.y * 4.5 - vSeed);
          float density = exp(-r * r * 3.4) * lobe * wispy;
          float edgeFade = 1.0 - smoothstep(0.55, 1.0, r);

          float alpha = density * edgeFade * 0.22 * uOpacity * (1.0 - uDeepFade);
          if (alpha < 0.002) discard;

          gl_FragColor = vec4(vTint, alpha);
        }
`;
