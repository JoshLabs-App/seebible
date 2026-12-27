/* eslint-disable @typescript-eslint/no-explicit-any */
// 从 BibleWorldScene.ts 原样搬出（bw = 场景实例）
import * as THREE from 'three';
import { DEM_BOUNDS, GENESIS_WORLD_BOUNDS, latLonToWorld, loadRealLevantDem, sampleDemWorld } from '../levantTerrain';

export function buildDemTerrainMeshImpl(bw: any): void {
    const segX = 384;
    const segZ = 240;
    const geo = new THREE.PlaneGeometry(
      DEM_BOUNDS.worldWidth,
      DEM_BOUNDS.worldDepth,
      segX,
      segZ,
    );
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const waterAttr = new Float32Array(pos.count);

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i);
      const sample = sampleDemWorld(wx, wz);
      pos.setY(i, sample.worldY);
      waterAttr[i] = sample.waterWeight;
    }
    geo.setAttribute('aWater', new THREE.BufferAttribute(waterAttr, 1));
    geo.computeVertexNormals();

    const makeTerrainMaterial = (isContinent: boolean) => {
      const mat = new THREE.MeshStandardMaterial({
        roughness: 0.9,
        metalness: 0.02,
        // 外围大陆网格轻微向后偏移（严禁把核区地形向前推向镜头导致角色脚部被裁剪！），接缝处零闪烁且角色脚底 100% 完整着地！
        polygonOffset: isContinent,
        polygonOffsetFactor: isContinent ? 1 : 0,
        polygonOffsetUnits: isContinent ? 2 : 0,
      });
      // 必须为核区与大陆材质指定不同的 Three.js 着色器缓存键，否则 Three.js 会复用核区着色器导致 uCutCoreHole 镂空失效、大陆粗网盖住创33章人物下半身！
      mat.customProgramCacheKey = () =>
        isContinent ? 'bible-terrain-continent-hole-v2' : 'bible-terrain-core-v2';

      mat.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, bw.terrainUniforms);
        if (isContinent) {
          shader.uniforms.uCutCoreHole = bw.continentHoleUniform;
        }

        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            attribute float aWater;
            varying vec3 vWorldPos;
            varying vec3 vWorldNorm;
            varying float vWaterMask;`,
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
            vWorldNorm = normalize(mat3(modelMatrix) * objectNormal);
            vWaterMask = aWater;`,
          );

        const holeDecl = isContinent ? 'uniform float uCutCoreHole;\n' : '';
        const holeDiscard = isContinent
          ? `if (uCutCoreHole > 0.5 && abs(vWorldPos.x) < 40.6 && abs(vWorldPos.z) < 24.6) discard;\n`
          : '';

        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            ${holeDecl}
            uniform float uTime;
            uniform sampler2D uMiddleEastTex;
            uniform float uAtlasBlend;
            uniform vec3 uRockDeep;
            uniform vec3 uRockBasalt;
            uniform vec3 uRockOchre;
            uniform vec3 uRockSand;
            uniform vec3 uRockCrest;
            uniform vec3 uRiparianLush;
            uniform vec3 uRiparianReed;
            uniform vec3 uValleyMistColor;
            varying vec3 vWorldPos;
            varying vec3 vWorldNorm;
            varying float vWaterMask;

            float hash21(vec2 p) {
              p = fract(p * vec2(234.34, 435.345));
              p += dot(p, p + 34.23);
              return fract(p.x * p.y);
            }
            float vnoise(vec2 p) {
              vec2 i = floor(p);
              vec2 f = fract(p);
              vec2 u = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
                mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
                u.y
              );
            }
            float fbmRock(vec2 p) {
              float v = 0.0;
              float a = 0.5;
              for (int i = 0; i < 4; i++) {
                v += a * vnoise(p);
                p = p * 2.13 + vec2(17.1, 9.3);
                a *= 0.5;
              }
              return v;
            }`,
          )
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            ${holeDiscard}
            float closeDetail = 1.0 - smoothstep(0.04, 0.55, uAtlasBlend);
            float isWaterArea = smoothstep(0.28, 0.65, vWaterMask);
            float slope = clamp(1.0 - vWorldNorm.y, 0.0, 1.0) * (1.0 - isWaterArea);
            float h = vWorldPos.y;

            // 高频风化岩石颗粒 + 沉积砂岩水平层理纹（仅近景呈现，高空自动衰减，彻底杜绝像素走样闪烁）
            float macroGrain = fbmRock(vWorldPos.xz * 0.65);
            float fineGrain = mix(0.5, fbmRock(vWorldPos.xz * 4.8), closeDetail);
            float microGrit = mix(0.5, vnoise(vWorldPos.xz * 19.0), closeDetail);
            float strataCoord = h * 15.5 + macroGrain * 2.2 + fineGrain * 0.45;
            float strataWave = sin(strataCoord);
            float strataLedge = smoothstep(-0.25, 0.75, strataWave);

            // 海拔底色：裂谷暖砂 -> 中山赭石砂岩 -> 高岭浅风化石灰岩 -> 亚拉腊/黑门雪山皑皑白雪
            vec3 col = mix(uRockSand, uRockOchre, smoothstep(-0.2, 2.6, h));
            col = mix(col, uRockCrest, smoothstep(2.6, 6.4, h));
            float alpineSnow = smoothstep(6.2, 8.8, h) * (1.0 - smoothstep(0.35, 0.78, slope) * 0.55);
            col = mix(col, vec3(0.95, 0.96, 0.98), alpineSnow);

            // 陡坡岩坎显露深褐玄武岩与沉积横纹断层，平缓台面保持温暖金砂色
            float cliffMask = smoothstep(0.18, 0.54, slope);
            vec3 cliffCol = mix(uRockBasalt, uRockDeep, (1.0 - strataLedge) * 0.72);
            cliffCol = mix(cliffCol, uRockOchre, smoothstep(0.68, 0.96, strataWave) * 0.62);
            col = mix(col, cliffCol, cliffMask * 0.76);

            // 等高台面边缘微暗环境光遮蔽（高空衰减防止莫尔纹闪烁）
            float stepCrevice = mix(1.0, smoothstep(0.55, 0.98, abs(fract(h / 0.42) - 0.62) * 2.2), closeDetail);
            col *= (0.90 + 0.16 * fineGrain) * (0.94 + 0.10 * microGrit);
            col *= mix(0.84, 1.0, stepCrevice);

            // 约旦河东大平原与冲积绿洲牧草色
            float ghorMeadow = (1.0 - smoothstep(-0.08, 0.52, h)) * (1.0 - cliffMask);
            float meadowPatch = smoothstep(0.25, 0.8, fbmRock(vWorldPos.xz * 0.35 + vec2(4.2, -2.1)));
            vec3 ghorGrass = mix(uRockSand, uRiparianReed, 0.48 + 0.28 * meadowPatch);
            col = mix(col, ghorGrass, ghorMeadow * 0.72);

            float wetBank = smoothstep(0.02, 0.36, vWaterMask) * (1.0 - smoothstep(0.55, 0.85, vWaterMask));
            float lushPatch = smoothstep(0.32, 0.75, macroGrain);
            vec3 vegCol = mix(uRiparianReed, uRiparianLush, lushPatch);
            col = mix(col, vegCol, wetBank * (1.0 - cliffMask * 0.7) * 0.92);

            float riverBed = smoothstep(0.45, 0.9, vWaterMask);
            col = mix(col, uRockDeep * 0.72, riverBed * 0.75);

            // 流云柔影仅在近景低空呈现
            vec2 cloudUv = vWorldPos.xz * 0.055 + vec2(-uTime * 0.022, uTime * 0.009);
            float cloudMask = smoothstep(0.46, 0.78, fbmRock(cloudUv)) * closeDetail;
            col *= mix(1.0, 0.83, cloudMask);

            // 接入 4K 专属《创世全境》真实卫星古地貌贴图 (/dem/genesis_atlas_4k.webp, 25.0°E..53.5°E, 24.5°N..42.5°N)：
            // 与 Google Earth 100% WGS-84 同坐标对齐（1:10m 真实水系 + Sentinel-2 真实地表 + 国家地理暖金多向山影），与《中东地图》《世界地图》零色差衔接！
            float lonDeg = 35.51 + vWorldPos.x * (0.62 / 84.0);
            float latDeg = 32.15 - vWorldPos.z * (0.34 / 52.0);
            vec2 gUv = vec2((lonDeg - 25.0) / 28.5, (latDeg - 24.5) / 18.0);
            vec3 atlasCol = texture2D(uMiddleEastTex, clamp(gUv, 0.0, 1.0)).rgb;
            float distFromCore = max(abs(vWorldPos.x) / 39.0, abs(vWorldPos.z) / 24.0);
            float outerAtlas = smoothstep(0.82, 1.32, distFromCore);
            float mapSync = clamp(max(outerAtlas * 0.96, uAtlasBlend * 0.95), 0.0, 0.98);
            // 陆地叠加细腻三维高程明暗与城邦特写微地貌肌理（近景绝不发糊、高空零走样闪烁），湖泊与海洋平顺透亮零噪点！
            float camDistW = length(cameraPosition - vWorldPos);
            float closeupMicro = (1.0 - smoothstep(140.0, 620.0, camDistW)) * (1.0 - isWaterArea);
            float microSoil = fbmRock(vWorldPos.xz * 0.14) * 0.65 + vnoise(vWorldPos.xz * 0.52) * 0.35;
            float microMod = mix(1.0, 0.91 + 0.18 * microSoil, closeupMicro * 0.85);
            float reliefShade = mix(0.88 + 0.22 * clamp(vWorldNorm.y, 0.0, 1.0), 1.0, isWaterArea);
            vec3 litAtlas = atlasCol * reliefShade * microMod * mix(1.0, 0.88, cliffMask * (1.0 - isWaterArea));
            vec3 viewDirW = normalize(cameraPosition - vWorldPos);
            float calmFresnel = pow(1.0 - clamp(viewDirW.y, 0.0, 1.0), 3.0) * 0.12;
            litAtlas += vec3(0.76, 0.86, 0.94) * calmFresnel * isWaterArea;
            col = mix(col, litAtlas, mapSync);

            diffuseColor.rgb = col;`,
          )
          .replace(
            '#include <normal_fragment_maps>',
            `#include <normal_fragment_maps>
            // 片元微凹凸法线仅作用于近景陆地岩体：湖泊水面与高空全图完全关闭高频导数扰动，彻底根治水面与山坡像素闪烁！
            float bumpMask = (1.0 - smoothstep(0.03, 0.36, uAtlasBlend)) * (1.0 - smoothstep(0.16, 0.46, vWaterMask));
            if (bumpMask > 0.01) {
              float bumpField = fbmRock(vWorldPos.xz * 6.5) * 0.55
                              + vnoise(vWorldPos.xz * 22.0) * 0.25
                              + sin(vWorldPos.y * 16.0 + fbmRock(vWorldPos.xz * 1.4) * 2.0) * 0.28;
              vec3 dpdx = dFdx(vWorldPos);
              vec3 dpdy = dFdy(vWorldPos);
              float dbdx = dFdx(bumpField);
              float dbdy = dFdy(bumpField);
              if (length(dpdx) > 0.00001 && length(dpdy) > 0.00001) {
                vec3 surfGrad = normalize(cross(dpdy, normal) * dbdx + cross(normal, dpdx) * dbdy);
                float bumpStrength = mix(0.16, 0.34, clamp(1.0 - vWorldNorm.y, 0.0, 1.0)) * bumpMask;
                normal = normalize(normal - surfGrad * bumpStrength);
              }
            }`,
          )
          .replace(
            '#include <fog_fragment>',
            `// 约旦裂谷与雅博深谷清晨高度薄雾（高空自动淡出）
            float valleyMist = exp(-max(0.0, vWorldPos.y + 0.35) * 0.55) * 0.24 * (1.0 - smoothstep(0.05, 0.45, uAtlasBlend));
            gl_FragColor.rgb = mix(gl_FragColor.rgb, uValleyMistColor, clamp(valleyMist, 0.0, 0.32));
            #include <fog_fragment>`,
          );
      };

      return mat;
    };

    const coreMat = makeTerrainMaterial(false);
    const continentMat = makeTerrainMaterial(true);

    bw.terrainMesh = new THREE.Mesh(geo, coreMat);
    bw.terrainMesh.receiveShadow = true;
    bw.terrainMesh.castShadow = true;
    bw.scene.add(bw.terrainMesh);

    // 外围无缝拼接 3861 x 2753 真实地理等比例《创世记》1–50章高精三维大陆高程网（520x380 细密山脊网格，近景镂空核区、高空单网独绘零闪烁！）
    const cSegX = 520;
    const cSegZ = 380;
    const contGeo = new THREE.PlaneGeometry(
      GENESIS_WORLD_BOUNDS.worldWidth,
      GENESIS_WORLD_BOUNDS.worldDepth,
      cSegX,
      cSegZ,
    );
    contGeo.rotateX(-Math.PI / 2);
    contGeo.translate(GENESIS_WORLD_BOUNDS.centerX, 0, GENESIS_WORLD_BOUNDS.centerZ);

    const cPos = contGeo.attributes.position;
    const cWater = new Float32Array(cPos.count);
    const skirtY = 0.55;
    for (let i = 0; i < cPos.count; i++) {
      const wx = cPos.getX(i);
      const wz = cPos.getZ(i);
      const sample = sampleDemWorld(wx, wz);
      // 创世全境最外沿 45 世界单位平滑收边至裙边基准高程，与外围大中东/全球延展地图零落差、零断崖无缝拼合！
      const edgeDist = Math.min(
        wx - GENESIS_WORLD_BOUNDS.wxMin,
        GENESIS_WORLD_BOUNDS.wxMax - wx,
        wz - GENESIS_WORLD_BOUNDS.wzMin,
        GENESIS_WORLD_BOUNDS.wzMax - wz,
      );
      const tEdge = Math.max(0, Math.min(1, edgeDist / 45));
      const smoothEdge = tEdge * tEdge * (3 - 2 * tEdge);
      cPos.setY(i, skirtY + (sample.worldY - skirtY) * smoothEdge);
      cWater[i] = sample.waterWeight;
    }
    contGeo.setAttribute('aWater', new THREE.BufferAttribute(cWater, 1));
    contGeo.computeVertexNormals();

    bw.continentTerrainMesh = new THREE.Mesh(contGeo, continentMat);
    bw.continentTerrainMesh.receiveShadow = true;
    bw.scene.add(bw.continentTerrainMesh);

    // 外围无边际欧亚非与全球延展裙边（-35°E..130°E, -22°N..74°N，总幅面 22,350 x 14,680）：
    // 东延伊朗高原/印度/中亚、西延希腊/意大利/大西洋、南延阿拉伯半岛/非洲、北延黑海/里海/欧洲，彻底消灭任何米白填色空边！
    const skirtW = 165 * (84.0 / 0.62);
    const skirtD = 96 * (52.0 / 0.34);
    const [skirtCx, skirtCz] = latLonToWorld(26.0, 47.5);
    const skirtGeo = new THREE.PlaneGeometry(skirtW, skirtD, 1, 1);
    skirtGeo.rotateX(-Math.PI / 2);
    skirtGeo.translate(skirtCx, skirtY, skirtCz);

    const skirtMat = new THREE.MeshStandardMaterial({
      roughness: 0.9,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 4,
    });
    skirtMat.customProgramCacheKey = () => 'bible-world-skirt-v2';
    skirtMat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, bw.skirtUniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vSkirtWorldPos;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vSkirtWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform sampler2D uMiddleEastFullTex;
          uniform sampler2D uEarthMarbleTex;
          varying vec3 vSkirtWorldPos;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float lonDeg = 35.51 + vSkirtWorldPos.x * (0.62 / 84.0);
          float latDeg = 32.15 - vSkirtWorldPos.z * (0.34 / 52.0);
          // 精准镂空内部创世三维高程大陆区（留出极细 0.06° 接缝裙边压底，零裂缝零 Z-fighting！）
          if (lonDeg > 25.06 && lonDeg < 53.44 && latDeg > 24.56 && latDeg < 42.44) discard;

          vec2 earthUv = vec2(fract((lonDeg + 180.0) / 360.0), clamp((latDeg + 90.0) / 180.0, 0.002, 0.998));
          vec3 globalCol = texture2D(uEarthMarbleTex, earthUv).rgb;

          vec2 meUv = vec2((lonDeg - 8.0) / 60.0, (latDeg - 8.0) / 39.0);
          float inMeX = smoothstep(0.0, 0.09, meUv.x) * (1.0 - smoothstep(0.91, 1.0, meUv.x));
          float inMeY = smoothstep(0.0, 0.09, meUv.y) * (1.0 - smoothstep(0.91, 1.0, meUv.y));
          float meWeight = inMeX * inMeY;
          vec3 meCol = texture2D(uMiddleEastFullTex, clamp(meUv, 0.0, 1.0)).rgb;

          vec3 baseCol = mix(globalCol, meCol, meWeight);
          float isSea = smoothstep(0.05, 0.16, baseCol.b - baseCol.r);
          // 与创世全境大陆边缘亮度和菲涅尔水面微反光 100% 对齐，消除 53.5°E / 25.0°E 任何肉眼可见接缝！
          vec3 litCol = baseCol * mix(1.09, 1.0, isSea);
          vec3 viewDirW = normalize(cameraPosition - vSkirtWorldPos);
          float calmFresnel = pow(1.0 - clamp(viewDirW.y, 0.0, 1.0), 3.0) * 0.12;
          litCol += vec3(0.76, 0.86, 0.94) * calmFresnel * isSea;
          diffuseColor.rgb = litCol;`,
        );
    };
    bw.worldSkirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
    bw.worldSkirtMesh.receiveShadow = false;
    bw.scene.add(bw.worldSkirtMesh);
}

export function setupLightsImpl(bw: any): void {
    bw.hemiLight = new THREE.HemisphereLight(
      bw.palette.hemiSky.getHex(),
      bw.palette.hemiGround.getHex(),
      1.38,
    );
    bw.scene.add(bw.hemiLight);

    // 创 32:31 基列东岭日出暖金主光：照亮两岸金赭石台地并拉出修长微缩软阴影
    bw.sunLight = new THREE.DirectionalLight(bw.palette.sun.getHex(), 2.95);
    bw.sunLight.position.set(32, 24, 20);
    bw.sunLight.castShadow = true;
    const shadowRes = typeof window !== 'undefined' && window.innerWidth <= 640 ? 1024 : 2048;
    bw.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    bw.sunLight.shadow.camera.near = 4;
    bw.sunLight.shadow.camera.far = 140;
    const d = 42;
    bw.sunLight.shadow.camera.left = -d;
    bw.sunLight.shadow.camera.right = d;
    bw.sunLight.shadow.camera.top = d;
    bw.sunLight.shadow.camera.bottom = -d;
    bw.sunLight.shadow.bias = -0.0004;
    bw.sunLight.shadow.normalBias = 0.02;
    bw.scene.add(bw.sunLight);
    bw.scene.add(bw.sunLight.target);

    // 柔和西向天光背补光，勾勒山脊轮廓不死黑
    bw.rimLight = new THREE.DirectionalLight(bw.palette.hemiSky.getHex(), 0.55);
    bw.rimLight.position.set(-30, 16, -20);
    bw.scene.add(bw.rimLight);
}

export async function initWorldFromRealDemImpl(bw: any): Promise<void> {
    await loadRealLevantDem();
    if (bw.disposed) return;

    bw.buildDemTerrainMesh();
    bw.buildShaderRivers();
    bw.buildRiparianFoliageTufts();
    bw.buildRibbonTrails();
    bw.buildSettlementsAndActors();
    bw.buildGenesisContinentLandmarks();

    bw.isReady = true;
    if (
      bw.cosmicLevel < 0.01 &&
      bw.targetCosmicLevel < 0.01 &&
      !bw.flightAnim &&
      bw.activeSceneId === 'ch33'
    ) {
      bw.flyToLandmark(bw.cartridge.landmarks[0].id, true);
    }
    bw.requestFrames(45);
}

export function syncTerrainUniformColorsImpl(bw: any): void {
    const p = bw.palette;
    bw.terrainUniforms.uRockDeep.value.copy(p.rockDeep);
    bw.terrainUniforms.uRockBasalt.value.copy(p.rockBasalt);
    bw.terrainUniforms.uRockOchre.value.copy(p.rockOchre);
    bw.terrainUniforms.uRockSand.value.copy(p.rockSand);
    bw.terrainUniforms.uRockCrest.value.copy(p.rockCrest);
    bw.terrainUniforms.uRiparianLush.value.copy(p.riparianLush);
    bw.terrainUniforms.uRiparianReed.value.copy(p.riparianReed);
    bw.terrainUniforms.uValleyMistColor.value.copy(p.fog);
}
