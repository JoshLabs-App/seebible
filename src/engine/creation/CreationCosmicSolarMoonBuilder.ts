/**
 * 《创世记》第 1 章 · 太初渊水 + 第四日星空银河、太阳系八大行星、地球月亮构筑器
 *
 * 专为 390x844 手机竖屏黄金视口精算透视构图：
 * - 太初渊水（Tehom）：暗海微澜倒映三位一体神的灵气韵
 * - 深空天幕（又造众星）：2600 颗多色温闪烁恒星 + 斜贯天际的银河系旋臂星盘 + 创世星云帷幔
 * - 太阳与太阳系（大的管昼 · 定节令日子年岁）：5778K 光球米粒组织太阳 + 金冕日珥 + 行星椭圆轨道与土星冰环
 * - 月球与白道（小的管夜）：三维陨石坑月海着色器月球，与太阳方向严格物理一致的盈亏月相
 *
 * 100% 继承 tokens.css 色彩令牌，零硬编码色值。
 */

import * as THREE from 'three';

export interface CreationCosmicPalette {
  abyssBg: THREE.Color;
  voidBg: THREE.Color;
  sunCore: THREE.Color;
  sunCorona: THREE.Color;
  earthDeep: THREE.Color;
  earthShallow: THREE.Color;
  earthSand: THREE.Color;
  earthOchre: THREE.Color;
  earthLush: THREE.Color;
  earthSnow: THREE.Color;
  atmoColor: THREE.Color;
  orbitLine: THREE.Color;
  galaxyCore: THREE.Color;
  galaxyArm: THREE.Color;
  nebulaRose: THREE.Color;
  nebulaCyan: THREE.Color;
  nebulaGold: THREE.Color;
  starText: THREE.Color;
  starGold: THREE.Color;
  spiritCyan: THREE.Color;
}

export interface CosmicCelestialRig {
  fluidBackdropMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  abyssWaterMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  waterDividePoints: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  solarLightStreamPoints: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  deepSkyGroup: THREE.Group;
  solarSystemGroup: THREE.Group;
  moonPivotGroup: THREE.Group;
  moonMesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  moonOrbitLine: THREE.LineLoop<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  sunWorldPos: THREE.Vector3;
  moonWorldPos: THREE.Vector3;
    update: (params: {
    time: number;
    fluidBackdrop: number;
    abyssWater: number;
    waterDivide: number;
    cosmosOrder: number;
    spirit: number;
    spiritScreenUv: THREE.Vector2;
    light: number;
    stars: number;
    galaxyNebula: number;
    orbits: number;
    sun: number;
    solarPlanets: number;
    moon: number;
    earthPos: THREE.Vector3;
    earthScale: number;
    camera: THREE.Camera;
  }) => void;
  dispose: () => void;
}

import { buildCosmicFluidBackdrop, buildCosmicAbyssWater, buildCosmicWaterDivision, buildCosmicStarfield } from './CreationCosmicAbyssStarsSections';
import { buildCosmicSolarSystem, buildCosmicSunlightStream, buildCosmicEarthMoon } from './CreationCosmicSolarSections';

function createCosmicRigContext(palette: CreationCosmicPalette) {
  const disposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture> = [];
  const loader = new THREE.TextureLoader();
  return { palette, disposables, loader };
}
export type CosmicRigBuildContext = ReturnType<typeof createCosmicRigContext>;

export function buildCreationCelestialRig(palette: CreationCosmicPalette): CosmicCelestialRig {
  const c0 = createCosmicRigContext(palette);
  const c1 = { ...c0, ...buildCosmicFluidBackdrop(c0) };
  const c2 = { ...c1, ...buildCosmicAbyssWater(c1) };
  const c3 = { ...c2, ...buildCosmicWaterDivision(c2) };
  const c4 = { ...c3, ...buildCosmicStarfield(c3) };
  const c5 = { ...c4, ...buildCosmicSolarSystem(c4) };
  const c6 = { ...c5, ...buildCosmicSunlightStream(c5) };
  const c7 = { ...c6, ...buildCosmicEarthMoon(c6) };
  const { disposables, fluidBackdropMat, fluidBackdropMesh, abyssWaterMat, abyssWaterMesh, waterDivideMat, waterDividePoints, deepSkyGroup, starMat, starPoints, galaxyMat, galaxyMesh, nebulaMat, solarSystemGroup, sunSettledPos, sunArrivalStart, sunWorldPos, moonWorldPos, sunMat, coronaMat, coronaMesh, solarPointLight, planetItems, streamMat, solarLightStreamPoints, moonPivotGroup, moonOrbitR, moonOrbitMat, moonOrbitLine, moonMat, moonMesh } = c7;

  const tmpSunDir = new THREE.Vector3();
  const moonArrivalOffset = new THREE.Vector3(2.85, 1.95, -4.4);

  return {
    fluidBackdropMesh,
    abyssWaterMesh,
    waterDividePoints,
    solarLightStreamPoints,
    deepSkyGroup,
    solarSystemGroup,
    moonPivotGroup,
    moonMesh,
    moonOrbitLine,
    sunWorldPos,
    moonWorldPos,
    update: ({
      time,
      fluidBackdrop,
      abyssWater,
      waterDivide,
      cosmosOrder,
      spirit,
      spiritScreenUv,
      light,
      stars,
      galaxyNebula,
      orbits,
      sun,
      solarPlanets,
      moon,
      earthPos,
      earthScale,
      camera,
    }) => {
      fluidBackdropMesh.visible = fluidBackdrop > 0.005;
      fluidBackdropMat.uniforms.uTime.value = time;
      fluidBackdropMat.uniforms.uFluidBg.value = fluidBackdrop;
      fluidBackdropMat.uniforms.uLight.value = light;
      fluidBackdropMat.uniforms.uSpirit.value = spirit;
      fluidBackdropMat.uniforms.uSpiritUv.value.copy(spiritScreenUv);

      abyssWaterMesh.visible = abyssWater > 0.005;
      abyssWaterMat.uniforms.uTime.value = time;
      abyssWaterMat.uniforms.uOpacity.value = abyssWater;
      abyssWaterMat.uniforms.uSpirit.value = spirit;
      abyssWaterMat.uniforms.uLight.value = light;

      waterDividePoints.position.copy(earthPos);
      waterDividePoints.scale.setScalar(earthScale);
      waterDividePoints.visible = waterDivide > 0.01;
      waterDivideMat.uniforms.uTime.value = time;
      waterDivideMat.uniforms.uSplit.value = waterDivide;

      // 无序飘入 -> 有序轨道收敛缓动因子（0=远方离散漂浮，1=锁定和谐天体轨道）
      const orderClamped = Math.max(0, Math.min(1, cosmosOrder));
      const orderEase = 1 - Math.pow(1 - orderClamped, 2.75);
      const chaosFactor = 1 - orderEase;

      deepSkyGroup.visible = stars > 0.005 || galaxyNebula > 0.005;
      starMat.uniforms.uTime.value = time;
      starMat.uniforms.uStars.value = stars;
      starMat.uniforms.uOrder.value = orderClamped;
      starPoints.rotation.y = time * 0.018;
      galaxyMesh.rotation.z = 0.68 + Math.sin(time * 0.05) * 0.04;
      galaxyMat.uniforms.uOpacity.value = galaxyNebula * orderEase;
      nebulaMat.uniforms.uOpacity.value = galaxyNebula * orderEase;

      // 太阳从远方深空缓缓飘来落座，并带有柔和呼吸微摆
      sunWorldPos.lerpVectors(sunArrivalStart, sunSettledPos, orderEase);
      sunWorldPos.x += Math.sin(time * 0.22) * 0.035 * orderEase + Math.sin(orderClamped * 3.14159) * 0.22;
      sunWorldPos.y += Math.cos(time * 0.18) * 0.028 * orderEase;
      solarSystemGroup.position.copy(sunWorldPos);

      solarSystemGroup.visible = sun > 0.005 || orbits > 0.005;
      sunMat.uniforms.uTime.value = time * 1.45;
      sunMat.uniforms.uSun.value = sun;
      coronaMat.uniforms.uTime.value = time * 1.3;
      coronaMat.uniforms.uSun.value = sun;
      coronaMesh.quaternion.copy(camera.quaternion);
      solarPointLight.intensity = sun * 3.2;

      // 行星从四方无序三维深空缓缓旋聚，汇入同一黄道平面并点亮有序轨道环
      const orbitRingReveal = Math.max(0, Math.min(1, (orderClamped - 0.36) / 0.58));
      for (const item of planetItems) {
        const ang = item.phase0 + time * item.speed + chaosFactor * 1.8;
        const targetX = Math.cos(ang) * item.orbitR;
        const targetZ = Math.sin(ang) * item.orbitR * 0.88;
        item.mesh.position.set(
          targetX + item.chaosOffset.x * chaosFactor,
          item.chaosOffset.y * chaosFactor,
          targetZ + item.chaosOffset.z * chaosFactor,
        );
        item.mesh.rotation.y = time * 0.55;
        item.mesh.visible = solarPlanets > 0.01;
        item.mesh.material.opacity = solarPlanets;
        item.orbitLine.visible = orbits * orbitRingReveal > 0.01;
        item.orbitLine.material.opacity = orbits * orbitRingReveal * 0.38;
        if (item.ringMesh) {
          item.ringMesh.material.opacity = solarPlanets * 0.82;
        }
      }

      // 月球从外部远方飘来 -> 被旋转的地球引力捕获 -> 沿三维倾角白道宽幅绕地公转（前侧绕经右下、后侧绕经左上并受地球自然遮挡）
      moonPivotGroup.position.copy(earthPos);
      moonPivotGroup.scale.setScalar(earthScale);
      moonPivotGroup.visible = moon > 0.005 || orbits > 0.005;
      const moonAngle = -0.52 + orderEase * 0.62 + time * 0.28;
      const orderedMoonX = Math.cos(moonAngle) * moonOrbitR;
      const orderedMoonY = Math.sin(moonAngle) * 0.12;
      const orderedMoonZ = Math.sin(moonAngle) * moonOrbitR * 0.86;
      moonMesh.position.set(
        orderedMoonX + moonArrivalOffset.x * chaosFactor,
        orderedMoonY + moonArrivalOffset.y * chaosFactor,
        orderedMoonZ + moonArrivalOffset.z * chaosFactor,
      );
      moonMesh.rotation.y = -moonAngle;
      moonMesh.visible = moon > 0.005;
      moonMat.uniforms.uMoon.value = moon;

      moonPivotGroup.updateMatrixWorld();
      moonMesh.getWorldPosition(moonWorldPos);

      // 太阳到月球的实时光照方向（含前向可视分量，令月球绕地公转时自然展现盈亏变化）
      tmpSunDir
        .copy(sunWorldPos)
        .sub(moonWorldPos)
        .setZ(2.6)
        .normalize();
      moonMat.uniforms.uSunDirW.value.copy(tmpSunDir);
      moonOrbitLine.visible = (orbits > 0.01 || moon > 0.05) && orbitRingReveal > 0.02;
      moonOrbitMat.opacity = Math.max(orbits * 0.38, moon * 0.36) * orbitRingReveal;

      // 太阳向地球输送金光粒子流（有序轨道结合后温柔流动，直观展现日地光热互动）
      solarLightStreamPoints.visible = sun * orderEase > 0.02;
      streamMat.uniforms.uTime.value = time;
      streamMat.uniforms.uStrength.value = sun * orderEase;
      streamMat.uniforms.uSunPos.value.copy(sunWorldPos);
      streamMat.uniforms.uEarthPos.value.copy(earthPos);
    },
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
