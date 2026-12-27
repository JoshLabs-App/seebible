// 由原文件原样搬出的 GLSL 着色器源码
export const ME_GLSL_1 = /* glsl */ `
          attribute vec3 aSide;
          uniform float uHalfWidth;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 p = position + aSide * uHalfWidth;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }
`;

export const ME_GLSL_2 = /* glsl */ `
          uniform vec3 uColor;
          uniform vec3 uCasingColor;
          uniform vec3 uChevronTint;
          uniform float uHalfWidth;
          uniform float uOpacity;
          uniform float uTime;
          uniform float uFlowSpeed;
          uniform float uChevronStrength;
          uniform float uIsMaritime;
          uniform float uIsActive;
          varying vec2 vUv;

          void main() {
            float across = abs(vUv.y - 0.5) * 2.0;
            float outerAlpha = 1.0 - smoothstep(0.74, 1.0, across);
            if (outerAlpha < 0.01) discard;

            // 海路航线（如保罗地中海航程）呈现柔和航海断续节奏，陆路古道呈连续双描边纤细丝带
            float dashUnit = max(0.032, uHalfWidth * 5.2);
            float maritimeMask = 1.0;
            if (uIsMaritime > 0.5 && uIsActive < 0.5) {
              float mPhase = fract(vUv.x / (dashUnit * 1.15) - uTime * uFlowSpeed * 0.4);
              maritimeMask = smoothstep(0.04, 0.14, mPhase) * (1.0 - smoothstep(0.72, 0.84, mPhase));
              if (maritimeMask < 0.02) discard;
            }

            float coreMask = 1.0 - smoothstep(0.50, 0.64, across);
            float casingRim = smoothstep(0.46, 0.60, across) * (1.0 - smoothstep(0.76, 0.92, across));

            // 沿行进方向纤细利落向前推进的人字方向标（>>>）
            float chevronPhase = fract(vUv.x / dashUnit - uTime * uFlowSpeed + abs(vUv.y - 0.5) * 1.08);
            float chevronBand = smoothstep(0.06, 0.12, chevronPhase) * (1.0 - smoothstep(0.18, 0.25, chevronPhase));
            float chevronMask = (1.0 - smoothstep(0.30, 0.50, across)) * chevronBand * uChevronStrength;

            float boost = 1.05 + 0.16 * (1.0 - across) + 0.16 * uIsActive;
            vec3 coreCol = mix(uColor * boost, uChevronTint, chevronMask * (0.64 + 0.24 * uIsActive));
            vec3 finalCol = mix(uCasingColor, coreCol, coreMask);
            float alphaWeight = max(coreMask * 0.96, casingRim * 0.86);

            gl_FragColor = vec4(finalCol, outerAlpha * alphaWeight * maritimeMask * uOpacity);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
`;
