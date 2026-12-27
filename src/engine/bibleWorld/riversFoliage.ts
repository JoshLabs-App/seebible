/* eslint-disable @typescript-eslint/no-explicit-any */
// 从 BibleWorldScene.ts 原样搬出（bw = 场景实例）
import * as THREE from 'three';
import { DEM_BOUNDS, sampleDemWorld, sampleLevantElevation } from '../levantTerrain';
import { createFoliageTuftTexture } from './worldHelpers';

export function buildShaderRiversImpl(bw: any): void {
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
    const maskAttr = new Float32Array(pos.count);

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i);
      const s = sampleDemWorld(wx, wz);
      // 有水区域干净抬出河床至少 0.045，旱地严格沉在地下，与同分辨率地形三角面 0 交叉！
      pos.setY(i, s.waterWeight > 0.22 ? Math.max(s.worldY + 0.045, s.waterSurfaceY) : s.worldY - 0.14);
      maskAttr[i] = s.waterWeight;
    }
    geo.setAttribute('aWater', new THREE.BufferAttribute(maskAttr, 1));
    geo.computeVertexNormals();

    const waterMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
      uniforms: {
        uTime: { value: 0 },
        uWaterFade: { value: 1.0 },
        uDeepColor: { value: bw.palette.waterDeep.clone() },
        uShallowColor: { value: bw.palette.waterShallow.clone() },
        uSkyColor: { value: bw.palette.skyHorizon.clone() },
        uFoamColor: { value: bw.palette.waterFoam.clone() },
        uSunDir: { value: bw.sunLight.position.clone().normalize() },
      },
      vertexShader: `
        attribute float aWater;
        varying float vWater;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        void main() {
          vWater = aWater;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uWaterFade;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uSkyColor;
        uniform vec3 uFoamColor;
        uniform vec3 uSunDir;
        varying float vWater;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;

        float waveNoise(vec2 p) {
          return sin(p.x * 7.5 + sin(p.y * 5.2)) * cos(p.y * 8.3 - p.x * 3.1);
        }

        void main() {
          if (vWater < 0.28 || uWaterFade < 0.01) discard;

          float camDist = length(cameraPosition - vWorldPos);
          // 高频水波与碎金高光随视距平滑滤波衰减，杜绝拉远时高频走样闪烁
          float rippleAtten = 1.0 - smoothstep(18.0, 92.0, camDist);

          vec2 flowA = vWorldPos.xz * 2.2 + vec2(uTime * 0.95, sin(uTime * 0.4) * 0.2);
          vec2 flowB = vWorldPos.xz * 4.8 + vec2(uTime * 1.45, -uTime * 0.45);
          float depthFactor = smoothstep(0.28, 0.88, vWater);
          float ripple = (waveNoise(flowA) * 0.065 + waveNoise(flowB) * 0.035) * rippleAtten;
          vec3 N = normalize(vNormalW + vec3(ripple, 0.0, -ripple));
          vec3 V = normalize(cameraPosition - vWorldPos);

          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
          vec3 baseWater = mix(uShallowColor, uDeepColor, depthFactor);
          vec3 col = mix(baseWater, uSkyColor, fresnel * 0.52);

          vec3 H = normalize(uSunDir + V);
          float spec = pow(max(dot(N, H), 0.0), 36.0) * 0.45 * rippleAtten;
          col += vec3(spec);

          float foamWave = sin(vWorldPos.x * 4.8 + uTime * 2.0 + vWorldPos.z * 2.8) * 0.5 + 0.5;
          float bankFoam = smoothstep(0.28, 0.38, vWater) * (1.0 - smoothstep(0.38, 0.54, vWater));
          float streamStreak = smoothstep(0.76, 0.98, waveNoise(vWorldPos.xz * vec2(1.4, 3.8) + vec2(uTime * 1.2, 0.0))) * 0.14 * rippleAtten;
          col = mix(col, uFoamColor, bankFoam * (0.24 + 0.22 * foamWave) * rippleAtten + streamStreak);

          float alpha = smoothstep(0.28, 0.62, vWater) * 0.9 * uWaterFade;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    bw.waterMesh = new THREE.Mesh(geo, waterMat);
    bw.waterMesh.renderOrder = 1;
    bw.scene.add(bw.waterMesh);
}

export function buildRiparianFoliageTuftsImpl(bw: any): void {
    const tuftTex = createFoliageTuftTexture();

    // 交叉十字双平面几何体，任何角度看都自然蓬松不扁平
    const p1 = new THREE.PlaneGeometry(0.42, 0.38);
    p1.translate(0, 0.18, 0);
    const p2 = p1.clone();
    p2.rotateY(Math.PI / 2);

    const mergedGeo = new THREE.BufferGeometry();
    const pos1 = p1.attributes.position.array as Float32Array;
    const pos2 = p2.attributes.position.array as Float32Array;
    const uv1 = p1.attributes.uv.array as Float32Array;
    const uv2 = p2.attributes.uv.array as Float32Array;
    const norm1 = p1.attributes.normal.array as Float32Array;
    const norm2 = p2.attributes.normal.array as Float32Array;

    const join = (a: Float32Array, b: Float32Array) => {
      const out = new Float32Array(a.length + b.length);
      out.set(a, 0);
      out.set(b, a.length);
      return out;
    };
    mergedGeo.setAttribute('position', new THREE.BufferAttribute(join(pos1, pos2), 3));
    mergedGeo.setAttribute('normal', new THREE.BufferAttribute(join(norm1, norm2), 3));
    mergedGeo.setAttribute('uv', new THREE.BufferAttribute(join(uv1, uv2), 2));
    mergedGeo.setIndex([0, 2, 1, 2, 3, 1, 4, 6, 5, 6, 7, 5]);

    const mat = new THREE.MeshStandardMaterial({
      map: tuftTex,
      alphaTest: 0.42,
      roughness: 0.92,
      side: THREE.DoubleSide,
    });
    // 晨风阵阵吹拂河岸芦苇与柽柳（顶端随风波浪轻摆，根部牢牢钉在河滩上）
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = bw.foliageUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
            float heightTip = clamp(transformed.y / 0.36, 0.0, 1.0);
            float gust = sin(uTime * 2.1 + instPos.x * 0.65 + instPos.z * 0.45) * 0.075
                       + cos(uTime * 3.4 - instPos.x * 0.9) * 0.025;
            transformed.x += gust * heightTip * heightTip;
          #endif`,
        );
    };

    const items: { x: number; y: number; z: number; s: number; r: number; lush: number }[] = [];
    for (let i = 0; i < 9000 && items.length < 2600; i++) {
      const rx = (Math.sin(i * 91.73 + 0.4) * 0.5 + 0.5) * (DEM_BOUNDS.worldWidth - 4) - (DEM_BOUNDS.worldWidth / 2 - 2);
      const rz = (Math.cos(i * 57.31 + 1.1) * 0.5 + 0.5) * (DEM_BOUNDS.worldDepth - 4) - (DEM_BOUNDS.worldDepth / 2 - 2);
      const s = sampleDemWorld(rx, rz);
      const nearShechem = Math.hypot(rx - -29.6, rz - -9.6) < 4.5;
      if ((s.waterWeight > 0.14 && s.waterWeight < 0.52) || (nearShechem && i % 4 === 0)) {
        const scale = 0.55 + (Math.sin(i * 13.7) * 0.5 + 0.5) * 0.95;
        items.push({
          x: rx,
          y: s.worldY - 0.02,
          z: rz,
          s: scale,
          r: (i * 2.399) % (Math.PI * 2),
          lush: Math.sin(i * 7.1) * 0.5 + 0.5,
        });
      }
    }

    const inst = new THREE.InstancedMesh(mergedGeo, mat, items.length);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    items.forEach((it, idx) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.scale.set(it.s, it.s * (0.8 + it.lush * 0.45), it.s);
      dummy.rotation.y = it.r;
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);

      color.copy(bw.palette.riparianReed).lerp(bw.palette.riparianLush, it.lush);
      inst.setColorAt(idx, color);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    bw.scene.add(inst);
}

export function buildRibbonTrailsImpl(bw: any): void {
    const toCurve = (pts: readonly [number, number][]) =>
      new THREE.CatmullRomCurve3(
        pts.map(([wx, wz]) => new THREE.Vector3(wx, sampleLevantElevation(wx, wz) + 0.08, wz)),
      );

    bw.jacobCurve = toCurve(bw.cartridge.jacobRoutePoints);
    bw.esauCurve = toCurve(bw.cartridge.esauSeirRoutePoints);

    // 使用紧贴地形高度采样的细腻古道轨迹线 + 柔和里程路标小石点，彻底杜绝山体斜坡三角面穿插残片！
    const jacobPts = bw.jacobCurve.getSpacedPoints(260).map((p: THREE.Vector3) => {
      p.y = sampleLevantElevation(p.x, p.z) + 0.06;
      return p;
    });
    const jacobLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(jacobPts),
      new THREE.LineDashedMaterial({
        color: bw.palette.trailActive,
        dashSize: 0.42,
        gapSize: 0.24,
        transparent: true,
        opacity: 0.88,
      }),
    );
    jacobLine.computeLineDistances();
    bw.trailDashMesh = jacobLine;
    bw.scene.add(jacobLine);

    const esauPts = bw.esauCurve.getSpacedPoints(90).map((p: THREE.Vector3) => {
      p.y = sampleLevantElevation(p.x, p.z) + 0.06;
      return p;
    });
    const seirMat = new THREE.LineDashedMaterial({
      color: bw.palette.trailSeir,
      dashSize: 0.45,
      gapSize: 0.35,
      transparent: true,
      opacity: 0.72,
    });
    const seirLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(esauPts), seirMat);
    seirLine.computeLineDistances();
    bw.scene.add(seirLine);
}
