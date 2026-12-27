/* eslint-disable @typescript-eslint/no-explicit-any */
// 从 BibleWorldScene.ts 原样搬出（bw = 场景实例）
import * as THREE from 'three';
import type { GeoLandmark } from '../../cartridges/types';
import type { GenesisRealmId } from '../../data/genesisWorldAtlas';
import { sampleLevantElevation } from '../levantTerrain';
import { readPaletteFromTokens } from './worldHelpers';

export function flyToGenesisPanoramaImpl(bw: any, instant = false): void {
    bw.lastManualInputAt = performance.now();
    bw.flightAnim = null;
    bw.activeSceneId = 'ch33';
    bw.ensureCh33World();
    bw.targetCosmicLevel = 0;
    bw.cosmicLevel = 0;
    bw.activeGenesisSpotId = null;
    bw.activeGenesisRealmFilter = null;
    bw.genesisLandmarksSystem?.setSelection(null, null);

    // 对准新月沃土与迦南-两河几何中心 (wx=486, wz=-580)，确保北端亚拉腊雪山方舟完整落于顶栏下方零遮挡，且南端埃及金字塔与红海留白舒展！
    bw.targetLookAt.set(486, 1.5, -580);
    bw.targetSpherical.set(3240, 0.25, 0.0);

    if (instant) {
      bw.currentLookAt.copy(bw.targetLookAt);
      bw.spherical.copy(bw.targetSpherical);
    }
    bw.requestFrames(90);
}

export function flyToGenesisRealmImpl(bw: any, realmId: GenesisRealmId | null): void {
    bw.ensureCh33World();
    bw.lastManualInputAt = performance.now();
    bw.flightAnim = null;
    bw.targetCosmicLevel = 0;
    bw.cosmicLevel = 0;
    bw.activeGenesisRealmFilter = realmId;
    bw.activeGenesisSpotId = null;
    bw.genesisLandmarksSystem?.setSelection(null, realmId);

    if (!realmId) {
      bw.flyToGenesisPanorama(false);
      return;
    }

    const rEntry = bw.genesisLandmarksSystem?.realms.get(realmId);
    if (!rEntry) return;
    bw.targetLookAt.set(rEntry.wx, rEntry.groundY + 1.2, rEntry.wz);
    const spanDeg = Math.max(rEntry.realm.radiusLon, rEntry.realm.radiusLat);
    const radius = Math.max(460, Math.min(1650, spanDeg * 420));
    bw.targetSpherical.set(radius, 0.44, 0.0);
    bw.requestFrames(85);
}

export function flyToMacroSpotImpl(bw: any, spotId: string): void {
    const entry = bw.genesisLandmarksSystem?.landmarks.get(spotId);
    if (!entry) return;
    bw.lastManualInputAt = performance.now();
    bw.flightAnim = null;
    bw.targetCosmicLevel = 0;
    bw.cosmicLevel = 0;
    bw.activeGenesisSpotId = spotId;
    bw.activeGenesisRealmFilter = entry.spot.realmId;
    bw.genesisLandmarksSystem?.setSelection(spotId, entry.spot.realmId);
    bw.targetLookAt.set(entry.wx, entry.groundY + 1.0, entry.wz);
    // 飞抵名城《帝国时代》经典黄金等轴测特写视角（phi=0.86 立体俯仰角，主奇观与周边聚落主次错落尽收眼底！）
    bw.targetSpherical.set(185, 0.86, -0.18);
    bw.requestFrames(80);
}

export function layoutFamilyRanksImpl(bw: any): void {
    const placeBatch = (
      curve: THREE.CatmullRomCurve3,
      centerU: number,
      members: { name: string; du: number; side: number }[],
    ) => {
      for (const m of members) {
        const obj = bw.familyRanksGroup.getObjectByName(m.name);
        if (!obj) continue;
        const u = Math.max(0.01, Math.min(0.99, centerU + m.du));
        const pt = curve.getPointAt(u);
        const tan = curve.getTangentAt(u).setY(0).normalize();
        const sideX = -tan.z;
        const sideZ = tan.x;
        bw.placeOnGround(obj, pt.x + sideX * m.side, pt.z + sideZ * m.side);
      }
    };

    const maidsCluster = [
      { name: 'rank_maids_m1', du: 0.002, side: -0.35 },
      { name: 'rank_maids_m2', du: -0.001, side: 0.42 },
      { name: 'rank_maids_c1', du: -0.005, side: -0.68 },
      { name: 'rank_maids_c2', du: -0.006, side: -0.05 },
      { name: 'rank_maids_c3', du: -0.007, side: 0.72 },
      { name: 'rank_maids_c4', du: -0.01, side: 0.22 },
    ];
    const leahCluster = [
      { name: 'rank_leah_m', du: 0.002, side: 0.05 },
      { name: 'rank_leah_c1', du: -0.003, side: -0.55 },
      { name: 'rank_leah_c2', du: -0.004, side: 0.62 },
      { name: 'rank_leah_c3', du: -0.007, side: -0.25 },
      { name: 'rank_leah_c4', du: -0.008, side: 0.34 },
      { name: 'rank_leah_c5', du: -0.01, side: -0.78 },
      { name: 'rank_leah_c6', du: -0.011, side: 0.02 },
      { name: 'rank_leah_c7', du: -0.012, side: 0.76 },
    ];
    const rachelCluster = [
      { name: 'rank_rachel_m', du: 0.001, side: -0.15 },
      { name: 'rank_rachel_c1', du: -0.004, side: 0.38 },
    ];

    // 1–16节：雅各在最前(u=0.958)，后方三批「母亲+孩子」紧密成簇依次连着排布
    if (bw.routeProgress < 0.44 && bw.caravanSystem) {
      const c = bw.caravanSystem.caravanCurve;
      const us =
        bw.rankOrderMode === 'scripture' ? [0.932, 0.902, 0.87] : [0.87, 0.902, 0.932];
      placeBatch(c, us[0], maidsCluster);
      placeBatch(c, us[1], leahCluster);
      placeBatch(c, us[2], rachelCluster);
      bw.requestFrames(18);
      return;
    }

    if (!bw.jacobCurve) return;
    const baseOffset = Math.max(0, bw.routeProgress - 0.16) * 0.72;
    const us =
      bw.rankOrderMode === 'scripture'
        ? [0.148 + baseOffset, 0.132 + baseOffset, 0.116 + baseOffset]
        : [0.116 + baseOffset, 0.132 + baseOffset, 0.148 + baseOffset];
    placeBatch(bw.jacobCurve, Math.min(0.95, us[0]), maidsCluster);
    placeBatch(bw.jacobCurve, Math.min(0.95, us[1]), leahCluster);
    placeBatch(bw.jacobCurve, Math.min(0.95, us[2]), rachelCluster);
    bw.requestFrames(18);
}

export function updateActorsByProgressImpl(bw: any, p: number): void {
    if (!bw.jacobCurve || !bw.jacobActor) return;
    if (p < 0.44 && bw.caravanSystem) {
      // 1–16节：主人雅各始终走在全队最前头（u=0.958，3–4节相拥时上前至 u=0.998 与以扫抱颈同哭）！
      const ju = p >= 0.24 ? 0.998 : 0.958;
      const pt = bw.caravanSystem.caravanCurve.getPointAt(ju);
      bw.placeOnGround(bw.jacobActor, pt.x, pt.z);
    } else {
      const jacobU = Math.min(0.99, 0.154 + Math.max(0, p - 0.16) * 0.78);
      const pt = bw.jacobCurve.getPointAt(jacobU);
      bw.placeOnGround(bw.jacobActor, pt.x, pt.z);
    }
    bw.layoutFamilyRanks();

    // 严格受造与建造时序门禁：创 33:17 雅各抵达疏割才盖房搭棚，1–16节尚未建造！
    bw.succothSettlementGroup.visible = p >= 0.45;

    if (p >= 0.98 && bw.altarStoneCount === 0 && bw.altarFullSprite) {
      bw.altarFullSprite.visible = true;
    }

    const returning = p >= 0.4;
    bw.caravanSystem?.setEsauReturning(returning);
    if (bw.esauCurve && bw.esauActor) {
      if (returning) {
        const ep = Math.min(0.95, 0.03 + ((p - 0.4) / 0.36) * 0.65);
        const ept = bw.esauCurve.getPointAt(ep);
        bw.placeOnGround(bw.esauActor, ept.x, ept.z);
      } else {
        const ept = bw.esauCurve.getPointAt(0.005);
        bw.placeOnGround(bw.esauActor, ept.x, ept.z);
      }
    }
}

export function flyToLandmarkImpl(bw: any, landmarkId: string, instant = false): void {
    const lm: GeoLandmark | undefined = bw.cartridge.landmarks.find((l: GeoLandmark) => l.id === landmarkId);
    if (!lm) return;

    if (instant) {
      bw.flightAnim = null;
      bw.cosmicLevel = 0;
      bw.targetCosmicLevel = 0;
    } else if (bw.cosmicLevel > 0.05) {
      bw.setCosmicLevel(0, false);
    }

    const groundY =
      bw.activeSceneId === 'ch33'
        ? sampleLevantElevation(lm.wx, lm.wz)
        : bw.miniDiorama.sampleElevation(lm.wx, lm.wz);
    const [lx, ly, lz] = lm.cameraPreset.lookAtOffset ?? [0, 0.4, 0];
    bw.targetLookAt.set(lm.wx + lx, groundY + ly, lm.wz + lz);

    const [ox, oy, oz] = lm.cameraPreset.offset;
    bw.targetSpherical.setFromVector3(new THREE.Vector3(ox, oy, oz));

    if (instant) {
      bw.currentLookAt.copy(bw.targetLookAt);
      bw.spherical.copy(bw.targetSpherical);
      bw.currentFramingShift = bw.bottomSheetRatio;
    }
    bw.requestFrames(55);
}

export function refreshThemePaletteImpl(bw: any): void {
    bw.palette = readPaletteFromTokens();
    bw.syncTerrainUniformColors();
    bw.scene.background = bw.palette.skyHorizon.clone();
    bw.scene.fog = new THREE.FogExp2(bw.palette.fog.getHex(), 0.0115);
    bw.hemiLight.color.copy(bw.palette.hemiSky);
    bw.hemiLight.groundColor.copy(bw.palette.hemiGround);
    bw.sunLight.color.copy(bw.palette.sun);

    if (bw.waterMesh) {
      const u = bw.waterMesh.material.uniforms;
      u.uDeepColor.value.copy(bw.palette.waterDeep);
      u.uShallowColor.value.copy(bw.palette.waterShallow);
      u.uSkyColor.value.copy(bw.palette.skyHorizon);
      u.uFoamColor.value.copy(bw.palette.waterFoam);
    }
    const cs = getComputedStyle(document.documentElement);
    bw.genesisLandmarksSystem?.updateThemeTint(
      new THREE.Color(cs.getPropertyValue('--world-sprite-tint').trim()),
    );
    bw.miniDiorama.refreshPalette(bw.buildMiniDioramaPalette());
    bw.requestFrames(12);
}
