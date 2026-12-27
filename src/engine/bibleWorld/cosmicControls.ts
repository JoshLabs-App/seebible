/* eslint-disable @typescript-eslint/no-explicit-any */
// 从 BibleWorldScene.ts 原样搬出（bw = 场景实例）
import * as THREE from 'three';
import type { ThematicLayerFlags } from '../cosmic/ThematicMapOverlay';
import { CANAAN_DEFAULT_PHI, CANAAN_DEFAULT_THETA } from '../CosmicUniverseSystem';

export function setCosmicLevelImpl(bw: any, level: number, instant = false): void {
    bw.lastManualInputAt = performance.now();
    const clean = Math.max(0, Math.min(7.6, level));

    if (instant) {
      bw.flightAnim = null;
      bw.targetCosmicLevel = clean;
      bw.cosmicLevel = clean;
      if (clean === 0) {
        bw.targetSpherical.radius = 22;
        bw.spherical.radius = 22;
      } else if (clean <= 1.6) {
        bw.cosmicOrbit.targetPhi = CANAAN_DEFAULT_PHI;
        bw.cosmicOrbit.targetTheta = CANAAN_DEFAULT_THETA;
        bw.cosmicOrbit.phi = CANAAN_DEFAULT_PHI;
        bw.cosmicOrbit.theta = CANAAN_DEFAULT_THETA;
      }
      bw.requestFrames(16);
      return;
    }

    const currentUZ =
      bw.cosmicLevel > 0.005
        ? bw.cosmicLevel
        : -0.45 * Math.max(0, Math.min(1, 1 - Math.log(Math.max(20, bw.spherical.radius) / 20) / Math.log(2550 / 20)));
    const endUZ = clean === 0 ? -0.45 : clean;
    const span = Math.abs(endUZ - currentUZ);

    // 精确同步创世全图中心经纬 (38.7°E, 33.8°N) 与中东球面地图起点，确保巡礼穿越时海岸线与大陆无缝接力！
    const genesisCenterPhi = Math.PI * 0.5 - (33.8 * Math.PI) / 180;
    const genesisCenterTheta = Math.PI * 0.5 + (38.7 * Math.PI) / 180;
    const startPhi = bw.cosmicLevel > 0.005 ? bw.cosmicOrbit.phi : genesisCenterPhi;
    const startTheta = bw.cosmicLevel > 0.005 ? bw.cosmicOrbit.theta : genesisCenterTheta;

    const isSolarToEarth = currentUZ >= 1.9 && clean >= 1.15 && clean <= 1.72;
    const isEarthToSolar = currentUZ >= 1.15 && currentUZ <= 1.78 && clean >= 2.02 && clean <= 2.75;
    const orbitalMode: 'to-earth' | 'to-solar' | null = isSolarToEarth
      ? 'to-earth'
      : isEarthToSolar
        ? 'to-solar'
        : null;

    const shortestThetaTarget = (fromTheta: number, targetTheta: number) => {
      const twoPi = Math.PI * 2;
      const diff = ((((targetTheta - fromTheta + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI;
      return fromTheta + diff;
    };

    const rawEndPhi = isEarthToSolar
      ? 0.86
      : clean <= 0.65
        ? genesisCenterPhi
        : clean <= 1.65
          ? CANAAN_DEFAULT_PHI
          : bw.cosmicOrbit.targetPhi;
    const rawEndTheta = isEarthToSolar
      ? startTheta - 0.52
      : clean <= 0.65
        ? shortestThetaTarget(startTheta, genesisCenterTheta)
        : clean <= 1.65
          ? shortestThetaTarget(startTheta, CANAAN_DEFAULT_THETA) + (isSolarToEarth ? 0.24 : 0)
          : bw.cosmicOrbit.targetTheta;

    const durationMs = isSolarToEarth
      ? 4200
      : isEarthToSolar
        ? 3600
        : Math.max(2400, Math.min(11500, 1600 + span * 1320));

    bw.flightAnim = {
      startUZ: currentUZ,
      endUZ,
      startPhi,
      endPhi: rawEndPhi,
      startTheta,
      endTheta: rawEndTheta,
      startTime: performance.now(),
      durationMs,
      orbitalMode,
    };
    bw.targetCosmicLevel = clean;
    bw.requestFrames(90);
}

export function stepZoomImpl(bw: any, direction: 'in' | 'out'): void {
    const isMacroNow =
      bw.cosmicLevel < 0.055 && bw.activeSceneId === 'ch33' && bw.spherical.radius >= 180;
    if (direction === 'out') {
      if (bw.cosmicLevel < 0.055 && bw.activeSceneId !== 'ch33') {
        const [lat, lon] = bw.cartridge.returnLatLon;
        bw.flyToGlobeLatLon(lat, lon, 0.36, false);
        return;
      }
      if (bw.cosmicLevel < 0.055 && !isMacroNow) {
        bw.flyToGenesisPanorama(false);
        return;
      }
      if (isMacroNow) {
        bw.setCosmicLevel(0.56, false);
        return;
      }
      const stops = [0.14, 0.34, 0.58, 0.96, 1.5, 2.45, 3.45, 4.85, 7.5];
      const cur = bw.flightAnim ? bw.flightAnim.endUZ : bw.cosmicLevel;
      const next = stops.find((s) => s > cur + 0.1) ?? 7.5;
      bw.setCosmicLevel(next, false);
    } else {
      if (isMacroNow) {
        bw.flyToLandmark('penuel_jabbok');
        return;
      }
      if (bw.cosmicLevel < 0.055) {
        bw.targetSpherical.radius = Math.max(6.5, bw.targetSpherical.radius * 0.65);
        bw.requestFrames(36);
        return;
      }
      const stops = [0.08, 0.18, 0.36, 0.58, 0.96, 1.5, 2.45, 3.45, 4.85, 7.5];
      const cur = bw.flightAnim ? bw.flightAnim.endUZ : bw.cosmicLevel;
      const prev = [...stops].reverse().find((s) => s < cur - 0.08) ?? 0.08;
      if (cur >= 1.22 && prev < 1.24 && bw.callbacks.onReturnToSeamlessFromSpace) {
        bw.callbacks.onReturnToSeamlessFromSpace();
        return;
      }
      bw.setCosmicLevel(prev, false);
    }
}

export function handleTapRaycastImpl(bw: any, clientX: number, clientY: number): void {
    const rect = bw.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );

    if (bw.cosmicLevel >= 0.055) {
      // 点击 4K 地球上的任意 3D 世界文明建筑或圣经奇观：自动低空飞近特写并弹出高清建筑鉴赏卡！
      const picked = bw.cosmicSystem.pickGlobeMonument(ndc);
      if (picked) {
        bw.callbacks.onPickGlobeMonument?.(picked);
      }
      return;
    }

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, bw.camera);

    const targets =
      bw.activeSceneId === 'ch33' ? bw.interactiveTargets : bw.miniDiorama.interactiveTargets;
    const hits = raycaster.intersectObjects(targets, true);
    if (hits.length > 0) {
      const genesisSpotId = hits[0].object.userData?.genesisSpotId as string | undefined;
      if (genesisSpotId && bw.activeSceneId === 'ch33' && bw.spherical.radius >= 95) {
        bw.flyToMacroSpot(genesisSpotId);
        bw.callbacks.onSelectGenesisSpot?.(genesisSpotId);
        return;
      }
      const actorId = hits[0].object.userData?.actorId as string | undefined;
      if (actorId && bw.callbacks.onTapActor) {
        bw.callbacks.onTapActor(actorId);
      }
    }
}

export function flyToGlobeLatLonImpl(bw: any, latDeg: number, lonDeg: number, level = 0.52, instant = false): void {
    bw.lastManualInputAt = performance.now();
    const cleanLevel = Math.max(0.06, Math.min(1.22, level));
    const targetPhi = Math.max(0.22, Math.min(Math.PI - 0.22, Math.PI * 0.5 - (latDeg * Math.PI) / 180));
    const rawTheta = Math.PI * 0.5 + (lonDeg * Math.PI) / 180;

    if (instant) {
      bw.flightAnim = null;
      bw.cosmicLevel = cleanLevel;
      bw.targetCosmicLevel = cleanLevel;
      bw.cosmicOrbit.phi = targetPhi;
      bw.cosmicOrbit.targetPhi = targetPhi;
      bw.cosmicOrbit.theta = rawTheta;
      bw.cosmicOrbit.targetTheta = rawTheta;
      bw.requestFrames(20);
      return;
    }

    const currentUZ =
      bw.cosmicLevel > 0.005
        ? bw.cosmicLevel
        : -0.45 *
          Math.max(
            0,
            Math.min(1, 1 - Math.log(Math.max(20, bw.spherical.radius) / 20) / Math.log(2550 / 20)),
          );
    const genesisCenterPhi = Math.PI * 0.5 - (33.8 * Math.PI) / 180;
    const genesisCenterTheta = Math.PI * 0.5 + (38.7 * Math.PI) / 180;
    const startPhi = bw.cosmicLevel > 0.005 ? bw.cosmicOrbit.phi : genesisCenterPhi;
    const startTheta = bw.cosmicLevel > 0.005 ? bw.cosmicOrbit.theta : genesisCenterTheta;
    const twoPi = Math.PI * 2;
    const deltaTheta = ((((rawTheta - startTheta + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI;
    const endTheta = startTheta + deltaTheta;
    const angularDist = Math.hypot(targetPhi - startPhi, deltaTheta);
    const levelDist = Math.abs(cleanLevel - currentUZ);

    bw.flightAnim = {
      startUZ: currentUZ,
      endUZ: cleanLevel,
      startPhi,
      endPhi: targetPhi,
      startTheta,
      endTheta,
      startTime: performance.now(),
      durationMs: Math.max(1350, Math.min(3400, 1100 + angularDist * 1150 + levelDist * 950)),
      orbitalMode: null,
    };
    bw.targetCosmicLevel = cleanLevel;
    bw.requestFrames(90);
}

export function setThematicLayersImpl(bw: any, flags: ThematicLayerFlags): void {
    bw.cosmicSystem.setThematicLayers(flags);
    bw.requestFrames(24);
}
