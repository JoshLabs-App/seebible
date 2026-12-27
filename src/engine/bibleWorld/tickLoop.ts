/* eslint-disable @typescript-eslint/no-explicit-any */
// 从 BibleWorldScene.ts 原样搬出（bw = 场景实例）
import * as THREE from 'three';

export function tickImpl(bw: any): void {
    if (bw.disposed) return;

    const now = performance.now();
    const dtSec = Math.min(0.05, Math.max(0.001, (now - bw.prevTickNow) * 0.001));
    bw.prevTickNow = now;
    const elapsedSec = (now - bw.clockStart) * 0.001;

    // 1. 推进流动河水、流云山影与晨风芦苇着色器时钟
    bw.terrainUniforms.uTime.value = elapsedSec;
    bw.foliageUniforms.uTime.value = elapsedSec;
    if (bw.waterMesh) {
      bw.waterMesh.material.uniforms.uTime.value = elapsedSec;
    }
    if (bw.trailDashMesh) {
      // 古商道引导虚线柔和向前流动
      (bw.trailDashMesh.material as unknown as { dashOffset: number }).dashOffset =
        -elapsedSec * 0.45;
    }

    // 2. 地面沙盘与低空地球保持稳重静止（杜绝左右自动摇摆）；仅进入太空尺度（地球远景 / 太阳系 / 银河系 / 万千星云）时缓慢单向公转流转
    const idleMs = now - bw.lastManualInputAt;

    if (!bw.flightAnim && bw.pointers.size === 0 && bw.cosmicLevel >= 1.65 && !bw.idleSpinPaused) {
      // 太空模式自动慢速自转：随松手时间 0..1.2s 丝滑恢复转速，地球/太阳系/银河系/万千星云全程具有真实三维立体视差流转！
      const resumeEase = Math.min(1, idleMs / 1200);
      const spaceSpinRadPerSec =
        bw.cosmicLevel < 1.95
          ? 0.085
          : bw.cosmicLevel < 3.0
            ? 0.068
            : bw.cosmicLevel < 4.0
              ? 0.055
              : 0.048;
      bw.cosmicOrbit.targetTheta += dtSec * spaceSpinRadPerSec * resumeEase;
      bw.cosmicOrbit.targetPhi +=
        Math.sin(elapsedSec * 0.22) * 0.008 * dtSec * resumeEase;
      bw.cosmicOrbit.targetPhi = Math.max(0.26, Math.min(2.75, bw.cosmicOrbit.targetPhi));
    }

    // 触屏按住期间使用紧跟手高响应阻尼（接近原生 1:1 跟手）；松手后切换为顺滑惯性减速阻尼
    const isTouching = bw.pointers.size > 0;
    const damp = 1 - Math.exp(-(isTouching ? 26.0 : 10.5) * dtSec);
    const radiusDamp = 1 - Math.exp(-(isTouching ? 24.0 : 9.5) * dtSec);

    if (!bw.flightAnim && !isTouching) {
      const inertiaDecay = Math.exp(-13 * dtSec);
      let inertiaActive = false;

      if (Math.hypot(bw.panVel.x, bw.panVel.z) > 0.02 && bw.targetCosmicLevel < 0.055) {
        bw.targetLookAt.x += bw.panVel.x * dtSec;
        bw.targetLookAt.z += bw.panVel.z * dtSec;
        if (bw.activeSceneId !== 'ch33') {
          bw.targetLookAt.x = Math.max(-24, Math.min(24, bw.targetLookAt.x));
          bw.targetLookAt.z = Math.max(-24, Math.min(24, bw.targetLookAt.z));
          bw.targetLookAt.y =
            bw.miniDiorama.sampleElevation(bw.targetLookAt.x, bw.targetLookAt.z) + 0.5;
        }
        bw.panVel.x *= inertiaDecay;
        bw.panVel.z *= inertiaDecay;
        inertiaActive = true;
      } else {
        bw.panVel.x = 0;
        bw.panVel.z = 0;
      }

      if (Math.hypot(bw.orbitVel.theta, bw.orbitVel.phi) > 0.004) {
        if (bw.targetCosmicLevel >= 0.055) {
          bw.cosmicOrbit.targetTheta += bw.orbitVel.theta * dtSec;
          bw.cosmicOrbit.targetPhi = Math.max(
            0.16,
            Math.min(2.96, bw.cosmicOrbit.targetPhi + bw.orbitVel.phi * dtSec),
          );
        } else {
          bw.targetSpherical.theta += bw.orbitVel.theta * dtSec;
          bw.targetSpherical.phi = Math.max(
            0.22,
            Math.min(1.24, bw.targetSpherical.phi + bw.orbitVel.phi * dtSec),
          );
        }
        bw.orbitVel.theta *= inertiaDecay;
        bw.orbitVel.phi *= inertiaDecay;
        inertiaActive = true;
      } else {
        bw.orbitVel.theta = 0;
        bw.orbitVel.phi = 0;
      }

      if (Math.abs(bw.zoomVel) > 6) {
        const zoomStep = Math.max(-40, Math.min(40, bw.zoomVel * dtSec * 0.45));
        if (bw.targetCosmicLevel < 0.055 && bw.activeSceneId !== 'ch33') {
          const prevR = Math.max(6.0, bw.targetSpherical.radius);
          const altProg = Math.max(0, Math.min(1, Math.log(prevR / 6.0) / Math.log(74.0 / 6.0)));
          const gain = 0.0011 + Math.pow(altProg, 1.35) * 0.0018;
          bw.targetSpherical.radius = Math.max(6.0, Math.min(74.0, prevR * Math.exp(zoomStep * gain)));
        } else if (bw.targetCosmicLevel >= 0.055) {
          const spaceProgress = Math.max(0, Math.min(1, (bw.targetCosmicLevel - 0.06) / 5.4));
          const cosmicGain = 0.0011 + Math.pow(spaceProgress, 1.35) * 0.0022;
          const nextTarget = bw.targetCosmicLevel + zoomStep * cosmicGain;
          if (
            zoomStep < 0 &&
            (bw.cosmicLevel >= 1.2 || bw.targetCosmicLevel >= 1.24) &&
            nextTarget < 1.22 &&
            bw.callbacks.onReturnToSeamlessFromSpace
          ) {
            bw.zoomVel = 0;
            bw.targetCosmicLevel = 1.24;
            bw.cosmicLevel = 1.24;
            bw.callbacks.onReturnToSeamlessFromSpace();
          } else {
            bw.targetCosmicLevel = Math.max(0.06, Math.min(7.6, nextTarget));
          }
        } else {
          const prevR = Math.max(4.5, bw.targetSpherical.radius);
          const altProgress = Math.max(0, Math.min(1, Math.log(prevR / 4.5) / Math.log(3250 / 4.5)));
          const progressiveGain = 0.00105 + Math.pow(altProgress, 1.45) * 0.0023;
          bw.targetSpherical.radius = Math.max(4.5, Math.min(3250, prevR * Math.exp(zoomStep * progressiveGain)));
        }
        bw.zoomVel *= Math.exp(-7.2 * dtSec);
        inertiaActive = true;
      } else {
        bw.zoomVel = 0;
      }

      if (inertiaActive) {
        bw.dirtyFrames = Math.max(bw.dirtyFrames, 4);
      }
    }
    if (bw.flightAnim) {
      const rawT = Math.min(1, (now - bw.flightAnim.startTime) / bw.flightAnim.durationMs);
      const smoothRange = (e0: number, e1: number, x: number) => {
        const s = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
        return s * s * (3 - 2 * s);
      };
      // 太阳系 <-> 地球两段式公转接力：先看着地球沿太阳蓝色轨道悠然转过来，再贴着轨道无缝放大展开 4K 地球！
      let eased = 0.5 - 0.5 * Math.cos(Math.PI * rawT);
      let angleEased = eased;
      if (bw.flightAnim.orbitalMode === 'to-earth') {
        const orbitBell = Math.sin(Math.PI * Math.min(1, rawT / 0.82));
        bw.cosmicSystem.advanceOrbitPhase(orbitBell * 0.48 * dtSec);
        eased = 0.14 * smoothRange(0, 0.44, rawT) + 0.86 * smoothRange(0.3, 1.0, rawT);
        angleEased = smoothRange(0.05, 0.96, rawT);
      } else if (bw.flightAnim.orbitalMode === 'to-solar') {
        bw.cosmicSystem.advanceOrbitPhase(Math.sin(Math.PI * rawT) * 0.24 * dtSec);
      }
      const uZ = bw.flightAnim.startUZ + (bw.flightAnim.endUZ - bw.flightAnim.startUZ) * eased;

      if (uZ <= 0) {
        bw.cosmicLevel = 0;
        bw.targetCosmicLevel = 0;
        // 对数平滑穿越 3D 沙盘：uZ=-0.45 (r=22 约旦河东现场) <-> uZ=0 (r=3080 创世记全境大陆)，同时平滑归正正北朝向以对齐中东地图！
        const tLocalToMacro = Math.max(0, Math.min(1, 1 + uZ / 0.45));
        const r = 22 * Math.pow(3080 / 22, tLocalToMacro);
        bw.spherical.radius = r;
        bw.targetSpherical.radius = r;
        bw.targetSpherical.theta = -2.35 * (1 - tLocalToMacro);
        bw.targetSpherical.phi = 1.02 * (1 - tLocalToMacro) + 0.25 * tLocalToMacro;
        bw.targetLookAt.set(
          20.6 * (1 - tLocalToMacro) + 486 * tLocalToMacro,
          1.2,
          -5.3 * (1 - tLocalToMacro) + -344 * tLocalToMacro,
        );
      } else {
        bw.cosmicLevel = uZ;
        bw.targetCosmicLevel = uZ;
        bw.spherical.radius = 3080;
        bw.targetSpherical.radius = 3080;
      }

      bw.cosmicOrbit.phi =
        bw.flightAnim.startPhi + (bw.flightAnim.endPhi - bw.flightAnim.startPhi) * angleEased;
      bw.cosmicOrbit.theta =
        bw.flightAnim.startTheta + (bw.flightAnim.endTheta - bw.flightAnim.startTheta) * angleEased;
      bw.cosmicOrbit.targetPhi = bw.cosmicOrbit.phi;
      bw.cosmicOrbit.targetTheta = bw.cosmicOrbit.theta;

      bw.dirtyFrames = Math.max(bw.dirtyFrames, 12);
      if (rawT >= 1) {
        bw.flightAnim = null;
      }
    } else {
      // 按真实帧间隔平滑（D-505）：60 帧时等于旧的每帧 0.12，120 帧屏不再快一倍，掉帧时也不顿
      bw.cosmicLevel += (bw.targetCosmicLevel - bw.cosmicLevel) * (1 - Math.exp(-7.67 * dtSec));
      if (Math.abs(bw.targetCosmicLevel - bw.cosmicLevel) < 0.0015) {
        bw.cosmicLevel = bw.targetCosmicLevel;
      }
      bw.cosmicOrbit.phi += (bw.cosmicOrbit.targetPhi - bw.cosmicOrbit.phi) * damp;
      bw.cosmicOrbit.theta += (bw.cosmicOrbit.targetTheta - bw.cosmicOrbit.theta) * damp;
    }

    bw.currentLookAt.lerp(bw.targetLookAt, damp);
    const pullOutBoost = bw.cosmicLevel > 0 && bw.cosmicLevel < 0.26 ? bw.cosmicLevel * 145 : 0;
    if (!bw.flightAnim) {
      const curR = Math.max(4.5, bw.spherical.radius);
      const dstR = Math.max(4.5, bw.targetSpherical.radius + pullOutBoost);
      bw.spherical.radius = Math.exp(
        Math.log(curR) + (Math.log(dstR) - Math.log(curR)) * radiusDamp,
      );
    }
    bw.spherical.phi += (bw.targetSpherical.phi - bw.spherical.phi) * damp;
    bw.spherical.theta += (bw.targetSpherical.theta - bw.spherical.theta) * damp;
    bw.currentFramingShift += (bw.bottomSheetRatio - bw.currentFramingShift) * damp;

    const w = Math.max(1, bw.container.clientWidth);
    const h = Math.max(1, bw.container.clientHeight);
    // 进入太空模式 (地球 -> 无限) 时，底部已收束为极简透明震撼标尺，让地球/太阳系/银河/星云稳居画幅黄金正中！
    const spaceModeWeight = Math.max(0, Math.min(1, (bw.cosmicLevel - 1.15) / 0.25));
    const abyssCenterWeight = 1 - Math.max(0, Math.min(1, (bw.cosmicLevel - 5.8) / 1.4));
    const effectiveRatio =
      bw.currentFramingShift * (1 - spaceModeWeight) + 0.1 * spaceModeWeight;
    const shiftPx = Math.round(h * effectiveRatio * 0.42 * abyssCenterWeight);

    // 镜头一开始拉离近景就放行宇宙层贴图下载（D-496），比真正显示（0.055）略早，减少拉远时的空白
    if (bw.cosmicLevel > 0.001) bw.cosmicSystem.ensureTextures();
    if (bw.cosmicLevel >= 0.055) {
      bw.cosmicSystem.camera.setViewOffset(w, h, 0, shiftPx, w, h);
      const cosmicPins = bw.cosmicSystem.updateAndRender(
        bw.renderer,
        bw.cosmicLevel,
        bw.cosmicOrbit.phi,
        bw.cosmicOrbit.theta,
        elapsedSec,
        w,
        h,
      );
      bw.cosmicSystem.scheduleShaderWarmup(bw.renderer);
      if (!bw.hadLocalPinsCleared) {
        bw.hadLocalPinsCleared = true;
        bw.callbacks.onPinsProject?.([], [], []);
      }
      const nowCosmic = performance.now();
      const isFlyingNow = Boolean(bw.flightAnim);
      if (
        nowCosmic - bw.lastCosmicSyncMs >= 42 ||
        bw.lastLocalCosmicReported.level === 0 ||
        bw.lastLocalCosmicReported.flying !== isFlyingNow
      ) {
        bw.lastCosmicSyncMs = nowCosmic;
        bw.lastLocalCosmicReported = { level: bw.cosmicLevel, flying: isFlyingNow, macro: false };
        bw.callbacks.onCosmicChange?.(bw.cosmicLevel, cosmicPins, isFlyingNow, false);
      }
    } else if (bw.activeSceneId !== 'ch33') {
      // 多地标 3D 微缩实景渲染分支（加利利海耶稣生平 / 雅典亚略巴古保罗传道）
      bw.hadLocalPinsCleared = false;
      if (bw.camera.near !== 0.4 || bw.camera.far !== 420) {
        bw.camera.near = 0.4;
        bw.camera.far = 420;
        bw.camera.updateProjectionMatrix();
      }
      const offset = new THREE.Vector3().setFromSpherical(bw.spherical);
      bw.camera.position.copy(bw.currentLookAt).add(offset);
      bw.camera.lookAt(bw.currentLookAt);
      bw.camera.setViewOffset(w, h, 0, shiftPx, w, h);
      bw.miniDiorama.update(elapsedSec, dtSec, bw.spherical.theta);
      bw.renderer.render(bw.miniDiorama.scene, bw.camera);
      const nowMini = performance.now();
      if (nowMini - bw.lastPinSyncMs >= 42) {
        bw.lastPinSyncMs = nowMini;
        bw.projectMiniScenePins(w, h);
      }
      const isFlyingNow = Boolean(bw.flightAnim);
      if (
        bw.lastLocalCosmicReported.level !== 0 ||
        bw.lastLocalCosmicReported.flying !== isFlyingNow ||
        bw.lastLocalCosmicReported.macro !== false
      ) {
        bw.lastLocalCosmicReported = { level: 0, flying: isFlyingNow, macro: false };
        bw.callbacks.onCosmicChange?.(0, [], isFlyingNow, false);
      }
    } else {
      bw.hadLocalPinsCleared = false;
      bw.genesisLandmarksSystem?.update(
        bw.spherical.radius,
        bw.spherical.theta,
        bw.spherical.phi,
        elapsedSec,
      );

      // 1. 动态视锥体裁剪（将 far/near 压缩在 ~150 以内，同时完整涵盖 22,000 宽的全球延展裙边，杜绝远景裁切与 Z-fighting！）
      const desiredNear = Math.max(0.45, Math.min(180, bw.spherical.radius * 0.04));
      const desiredFar = Math.max(480, bw.spherical.radius * 5.8 + 4200);
      if (
        Math.abs(desiredNear - bw.camera.near) / bw.camera.near > 0.04 ||
        Math.abs(desiredFar - bw.camera.far) / bw.camera.far > 0.08
      ) {
        bw.camera.near = desiredNear;
        bw.camera.far = desiredFar;
        bw.camera.updateProjectionMatrix();
      }

      // 2. 核区 30m 精细网与全境大陆网物理互斥渲染（近景镂空大陆核区、高空独绘大陆单网，永远 0 重叠三角面！）
      const showCoreDetail = bw.spherical.radius < 175;
      if (bw.terrainMesh) {
        bw.terrainMesh.visible = showCoreDetail;
      }
      bw.continentHoleUniform.value = showCoreDetail ? 1.0 : 0.0;

      // 3. 近景河道波光网在拉高过 r=150 前丝滑淡隐，避免远景小块水面与大陆重面闪烁
      if (bw.waterMesh) {
        const localWaterFade = Math.max(0, Math.min(1, 1 - (bw.spherical.radius - 85) / 65));
        bw.waterMesh.visible = localWaterFade > 0.01;
        bw.waterMesh.material.uniforms.uWaterFade.value = localWaterFade;
      }

      // 4. 阴影贴图仅在近景 33 章现场启用，杜绝高空俯瞰时小范围阴影盒随镜头移动产生明暗闪烁
      bw.sunLight.castShadow = bw.spherical.radius < 125;

      // 高空俯瞰创世记全境大陆时自动消除远雾并同步叠入中东地理色彩，让三维全图与中东地图、世界地图 100% 视觉对齐！
      bw.terrainUniforms.uAtlasBlend.value = Math.max(
        0,
        Math.min(1, (bw.spherical.radius - 75) / 380),
      );
      if (bw.scene.fog instanceof THREE.FogExp2) {
        const fogFade = Math.max(0, 1 - Math.max(0, bw.spherical.radius - 32) / 95);
        bw.scene.fog.density = 0.0115 * fogFade * fogFade;
      }

      const offset = new THREE.Vector3().setFromSpherical(bw.spherical);
      bw.camera.position.copy(bw.currentLookAt).add(offset);
      bw.camera.lookAt(bw.currentLookAt);

      bw.cameraRight.setFromMatrixColumn(bw.camera.matrixWorld, 0).setY(0).normalize();
      if (bw.caravanSystem) {
        const storyOffset = Math.max(0, bw.routeProgress - 0.08);
        bw.caravanSystem.update(elapsedSec, storyOffset, bw.spherical.theta, bw.cameraRight);
      }
      if (bw.jacobCurve && bw.jacobMesh) {
        const jTan = bw.jacobCurve.getTangentAt(0.15).setY(0).normalize();
        const jFlip = jTan.dot(bw.cameraRight) >= 0 ? 1 : -1;
        bw.jacobMesh.scale.set(jFlip, 1, 1);
        bw.jacobMesh.rotation.z = 0;
        bw.jacobMesh.position.set(0, 0, 0);
      }
      if (bw.esauActor && bw.esauMesh && bw.jacobActor) {
        // 以扫在相会阶段（routeProgress < 0.4）始终面向雅各，绝不背身转回头；仅在创 33:16 返程西珥后转向南行
        let esauDirX = -1;
        if (bw.routeProgress >= 0.4 && bw.esauCurve) {
          const eTan = bw.esauCurve.getTangentAt(0.2).setY(0).normalize();
          esauDirX = eTan.dot(bw.cameraRight) >= 0 ? 1 : -1;
        } else {
          const toJacob = new THREE.Vector3()
            .subVectors(bw.jacobActor.position, bw.esauActor.position)
            .setY(0);
          esauDirX = toJacob.dot(bw.cameraRight) >= 0 ? 1 : -1;
        }
        bw.esauMesh.scale.set(esauDirX, 1, 1);
        bw.esauMesh.rotation.z = 0;
        bw.esauMesh.position.set(0, 0, 0);
      }
      bw.familyRanksGroup.children.forEach((rankHolder: THREE.Object3D) => {
        const spriteMesh = rankHolder.children[0];
        if (spriteMesh) {
          spriteMesh.scale.y = 1;
          spriteMesh.rotation.z = 0;
          spriteMesh.position.set(0, 0, 0);
        }
      });

      bw.sunLight.target.position.copy(bw.currentLookAt);
      bw.sunLight.position.copy(bw.currentLookAt).add(new THREE.Vector3(26, 17, 14));
      bw.camera.setViewOffset(w, h, 0, shiftPx, w, h);

      for (const holder of bw.billboardHolders) {
        holder.rotation.y = bw.spherical.theta;
      }

      bw.renderer.render(bw.scene, bw.camera);
      const nowUi = performance.now();
      if (bw.isReady && nowUi - bw.lastPinSyncMs >= 42) {
        bw.lastPinSyncMs = nowUi;
        bw.projectLandmarkPins(w, h);
      }
      const isMacroNow = bw.spherical.radius >= 120;
      const isFlyingNow = Boolean(bw.flightAnim);
      if (
        bw.lastLocalCosmicReported.level !== 0 ||
        bw.lastLocalCosmicReported.flying !== isFlyingNow ||
        bw.lastLocalCosmicReported.macro !== isMacroNow
      ) {
        bw.lastLocalCosmicReported = { level: 0, flying: isFlyingNow, macro: isMacroNow };
        bw.callbacks.onCosmicChange?.(0, [], isFlyingNow, isMacroNow);
      }
    }

    // 智能省电策略：网页在后台隐藏或抽屉拉满全屏专心读文字时，暂停 3D 连续重绘；世界可见时保持鲜活流淌
    const worldVisible = !document.hidden && bw.bottomSheetRatio < 0.6;
    if (worldVisible || bw.dirtyFrames > 0) {
      if (bw.dirtyFrames > 0) bw.dirtyFrames--;
      bw.isAnimating = true;
      bw.rafId = requestAnimationFrame(bw.tick);
    } else {
      bw.isAnimating = false;
    }
}
