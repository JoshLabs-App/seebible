/* eslint-disable @typescript-eslint/no-explicit-any */
// 从 BibleWorldScene.ts 原样搬出（bw = 场景实例）
import type * as THREE from 'three';
import type { ChapterCartridge } from '../../cartridges/types';

export function switchSceneCartridgeImpl(bw: any, cartridge: ChapterCartridge, instant = false): void {
    bw.lastManualInputAt = performance.now();
    bw.flightAnim = null;
    bw.cartridge = cartridge;
    bw.activeSceneId = cartridge.sceneId;
    bw.cosmicLevel = 0;
    bw.targetCosmicLevel = 0;

    if (cartridge.sceneId !== 'ch33' && cartridge.sceneId !== 'ch27') {
      bw.miniDiorama.buildScene(cartridge.sceneId, cartridge);
    } else {
      bw.ensureCh33World();
    }

    const firstLm = cartridge.landmarks[0];
    if (firstLm) {
      bw.flyToLandmark(firstLm.id, instant);
    }
    bw.requestFrames(60);
}

export function toggleAthensAltarViewImpl(bw: any): boolean {
    const focused = bw.miniDiorama.toggleAltarFocus();
    if (focused) {
      const y = bw.miniDiorama.sampleElevation(3.4, -3.2);
      bw.targetLookAt.set(4.5, y + 1.4, -0.8);
      bw.targetSpherical.set(16.5, 1.18, -2.35);
    } else {
      bw.flyToLandmark('unknown_god_altar');
    }
    bw.requestFrames(70);
    return focused;
}

export function stepSevenBowsImpl(bw: any): number {
    if (!bw.jacobActor || !bw.esauActor) return bw.bowCount;
    bw.bowCount = Math.min(7, bw.bowCount + 1);
    const t = bw.bowCount / 7;
    // 主人雅各从队伍最前头(wz=11.1)向南一步一拜迎向四百人最前头的主人以扫(wz=13.4)！
    const wx = 11.1 - t * 0.15;
    const wz = 11.1 + t * 2.2;
    bw.placeOnGround(bw.jacobActor, wx, wz);

    if (bw.bowCount < 7) {
      bw.setJacobSpriteTexture(bw.texJacobBow);
      bw.esauActor.visible = true;
    } else {
      bw.setJacobSpriteTexture(bw.texEmbrace);
      bw.esauActor.visible = false;
    }
    bw.requestFrames(28);
    return bw.bowCount;
}

export function resetSevenBowsImpl(bw: any): void {
    bw.bowCount = 0;
    bw.setJacobSpriteTexture(bw.texJacobStand);
    if (bw.esauActor && bw.esauCurve) {
      bw.esauActor.visible = true;
      const ept = bw.esauCurve.getPointAt(0.015);
      bw.placeOnGround(bw.esauActor, ept.x, ept.z);
    }
    bw.updateActorsByProgress(bw.routeProgress);
    bw.requestFrames(20);
}

export function addAltarStoneImpl(bw: any): number {
    bw.altarStoneCount = Math.min(5, bw.altarStoneCount + 1);
    if (bw.altarStoneCount < 5) {
      bw.altarStones.forEach((s: THREE.Mesh, idx: number) => {
        s.visible = idx < bw.altarStoneCount;
      });
      if (bw.altarFullSprite) bw.altarFullSprite.visible = false;
    } else {
      // 5块原石垒满，立起精美原石祭坛
      bw.altarStones.forEach((s: THREE.Mesh) => {
        s.visible = false;
      });
      if (bw.altarFullSprite) bw.altarFullSprite.visible = true;
    }
    bw.requestFrames(22);
    return bw.altarStoneCount;
}

export function setRouteProgressImpl(bw: any, progress: number): void {
    bw.routeProgress = Math.max(0, Math.min(1, progress));
    if (bw.activeSceneId !== 'ch33') {
      bw.miniDiorama.setRouteProgress(bw.routeProgress);
      if (bw.activeSceneId === 'galilee') {
        if (bw.routeProgress >= 0.65 && bw.routeProgress < 0.8) {
          bw.miniDiorama.setStormIntensity(1.0);
        } else if (bw.routeProgress >= 0.8) {
          bw.miniDiorama.setStormIntensity(0.0);
        }
      }
      bw.requestFrames(60);
      return;
    }
    if (bw.bowCount === 0 || progress > 0.35 || progress < 0.18) {
      bw.setJacobSpriteTexture(progress >= 0.25 && progress <= 0.28 ? bw.texEmbrace : bw.texJacobStand);
      if (bw.esauActor) {
        bw.esauActor.visible = !(progress >= 0.25 && progress <= 0.28);
      }
    }
    bw.updateActorsByProgress(bw.routeProgress);
    bw.requestFrames(16);
}

export function disposeImpl(bw: any): void {
    bw.disposed = true;
    cancelAnimationFrame(bw.rafId);
    for (const off of bw.cleanupInputListeners) {
      off();
    }
    bw.cleanupInputListeners = [];
    bw.resizeObserver.disconnect();
    bw.genesisLandmarksSystem?.dispose();
    bw.miniDiorama.dispose();
    bw.cosmicSystem.dispose();
    bw.renderer.dispose();
}
