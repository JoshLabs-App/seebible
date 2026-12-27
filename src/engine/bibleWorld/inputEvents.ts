/* eslint-disable @typescript-eslint/no-explicit-any */
// 从 BibleWorldScene.ts 原样搬出（bw = 场景实例）
import * as THREE from 'three';
import { GENESIS_WORLD_BOUNDS, sampleLevantElevation } from '../levantTerrain';

export function bindInputEventsImpl(bw: any): void {
    const dom = bw.renderer.domElement;
    const shell = bw.container.parentElement ?? bw.container;
    dom.style.touchAction = 'none';

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };
    dom.addEventListener('contextmenu', onContextMenu);
    bw.cleanupInputListeners.push(() => dom.removeEventListener('contextmenu', onContextMenu));

    const clearInertia = () => {
      bw.panVel.x = 0;
      bw.panVel.z = 0;
      bw.orbitVel.theta = 0;
      bw.orbitVel.phi = 0;
      bw.zoomVel = 0;
    };

    const onPointerDown = (e: PointerEvent) => {
      bw.lastManualInputAt = performance.now();
      bw.lastPointerMoveAt = bw.lastManualInputAt;
      bw.flightAnim = null;
      clearInertia();
      try {
        dom.setPointerCapture?.(e.pointerId);
      } catch {
        // 忽略合成事件不支持 pointer capture 的情况
      }
      bw.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      bw.pointerDownPos = { x: e.clientX, y: e.clientY, time: performance.now() };
      bw.dragStarted = false;
      // 尊重顶栏「平移 / 旋转」切换，并保留右键/中键/Alt+拖拽随时临时旋转！
      bw.activeDragMode =
        e.button === 2 || e.button === 1 || e.altKey || e.shiftKey
          ? 'orbit'
          : bw.preferredDragMode;
      if (bw.pointers.size === 1) {
        bw.hadMultiTouch = false;
        bw.pinchPrevDist = 0;
        bw.pinchPrevMid = null;
      } else if (bw.pointers.size >= 2) {
        bw.hadMultiTouch = true;
        const pts = [...bw.pointers.values()];
        bw.pinchPrevDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        bw.pinchPrevMid = {
          x: (pts[0].x + pts[1].x) * 0.5,
          y: (pts[0].y + pts[1].y) * 0.5,
        };
        bw.dragStarted = true;
      }
      bw.requestFrames(6);
    };
    dom.addEventListener('pointerdown', onPointerDown);
    bw.cleanupInputListeners.push(() => dom.removeEventListener('pointerdown', onPointerDown));

    const onPointerMove = (e: PointerEvent) => {
      if (!bw.pointers.has(e.pointerId)) return;
      const prev = bw.pointers.get(e.pointerId)!;

      // 5px 防误触死区：Mac 触控板轻点或指尖轻微抖动绝不把画面带跑！
      if (bw.pointers.size === 1 && !bw.dragStarted) {
        const distFromDown = Math.hypot(
          e.clientX - bw.pointerDownPos.x,
          e.clientY - bw.pointerDownPos.y,
        );
        if (distFromDown < 5) {
          return;
        }
        bw.dragStarted = true;
        bw.lastPointerMoveAt = performance.now();
        bw.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        return;
      }

      const nowMove = performance.now();
      const rawDtMs = nowMove - bw.lastPointerMoveAt;
      if (rawDtMs > 75) {
        bw.panVel.x = 0;
        bw.panVel.z = 0;
        bw.orbitVel.theta = 0;
        bw.orbitVel.phi = 0;
      }
      const moveDt = Math.max(0.012, Math.min(0.05, rawDtMs * 0.001));
      bw.lastPointerMoveAt = nowMove;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      bw.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const isTouchInput = e.pointerType === 'touch';
      const viewH = Math.max(360, bw.container.clientHeight || 780);

      if (bw.pointers.size === 1) {
        bw.zoomVel = 0;
        if (bw.targetCosmicLevel >= 0.055) {
          // 4K 地球与深空模式：按当前离地海拔实时缩放拖拽灵敏度（手机触屏更稳重不窜）
          const panGain = bw.cosmicSystem.getGlobePanScale(bw.cosmicLevel);
          const globeTouchGain = isTouchInput ? 0.42 : 0.66;
          const dTheta = -dx * 0.0029 * panGain * globeTouchGain;
          const dPhi = -dy * 0.0024 * panGain * globeTouchGain;
          bw.cosmicOrbit.targetTheta += dTheta;
          bw.cosmicOrbit.targetPhi = Math.max(
            0.16,
            Math.min(2.96, bw.cosmicOrbit.targetPhi + dPhi),
          );
          const maxOrbitVel = isTouchInput ? 0.9 : 1.8;
          bw.orbitVel.theta = Math.max(
            -maxOrbitVel,
            Math.min(maxOrbitVel, bw.orbitVel.theta * 0.55 + (dTheta / moveDt) * 0.45),
          );
          bw.orbitVel.phi = Math.max(
            -maxOrbitVel,
            Math.min(maxOrbitVel, bw.orbitVel.phi * 0.55 + (dPhi / moveDt) * 0.45),
          );
          bw.panVel.x = 0;
          bw.panVel.z = 0;
          bw.requestFrames(24);
        } else if (bw.activeDragMode === 'orbit') {
          // 右键或 Alt/Shift + 左键或切至「旋转」模式：三维环绕旋转与俯仰建筑特写
          const orbitGain = isTouchInput ? 0.68 : 0.92;
          const dTheta = -dx * 0.0034 * orbitGain;
          const dPhi = -dy * 0.0026 * orbitGain;
          bw.targetSpherical.theta += dTheta;
          bw.targetSpherical.phi = Math.max(
            0.22,
            Math.min(1.24, bw.targetSpherical.phi + dPhi),
          );
          const maxOrbitVel = isTouchInput ? 1.5 : 2.8;
          bw.orbitVel.theta = Math.max(
            -maxOrbitVel,
            Math.min(maxOrbitVel, bw.orbitVel.theta * 0.55 + (dTheta / moveDt) * 0.45),
          );
          bw.orbitVel.phi = Math.max(
            -maxOrbitVel,
            Math.min(maxOrbitVel, bw.orbitVel.phi * 0.55 + (dPhi / moveDt) * 0.45),
          );
          bw.panVel.x = 0;
          bw.panVel.z = 0;
          bw.requestFrames(24);
        } else {
          // 按视口高度与 FOV=36° 计算真实 1:1 像素投影比例，触屏施加 0.70 稳重阻尼避免小屏划飞
          const basePanScale = (bw.spherical.radius * 0.64984) / viewH;
          const panScale = basePanScale * (isTouchInput ? 0.70 : 0.96);
          const forward = new THREE.Vector3();
          bw.camera.getWorldDirection(forward);
          forward.y = 0;
          forward.normalize();
          const right = new THREE.Vector3()
            .crossVectors(forward, THREE.Object3D.DEFAULT_UP)
            .normalize();

          const stepX = right.x * (-dx * panScale) + forward.x * (dy * panScale);
          const stepZ = right.z * (-dx * panScale) + forward.z * (dy * panScale);
          bw.targetLookAt.x += stepX;
          bw.targetLookAt.z += stepZ;
          const maxPanSpeed = bw.spherical.radius * (isTouchInput ? 1.1 : 2.0);
          const nextVx = bw.panVel.x * 0.55 + (stepX / moveDt) * 0.45;
          const nextVz = bw.panVel.z * 0.55 + (stepZ / moveDt) * 0.45;
          const speed = Math.hypot(nextVx, nextVz);
          if (speed > maxPanSpeed && speed > 1e-6) {
            const clampRatio = maxPanSpeed / speed;
            bw.panVel.x = nextVx * clampRatio;
            bw.panVel.z = nextVz * clampRatio;
          } else {
            bw.panVel.x = nextVx;
            bw.panVel.z = nextVz;
          }
          bw.orbitVel.theta = 0;
          bw.orbitVel.phi = 0;

          if (bw.activeSceneId !== 'ch33') {
            bw.targetLookAt.x = Math.max(-24, Math.min(24, bw.targetLookAt.x));
            bw.targetLookAt.z = Math.max(-24, Math.min(24, bw.targetLookAt.z));
            bw.targetLookAt.y =
              bw.miniDiorama.sampleElevation(bw.targetLookAt.x, bw.targetLookAt.z) + 0.5;
            bw.requestFrames(28);
            return;
          }

          const curLon = 35.51 + bw.targetLookAt.x * (0.62 / 84.0);
          const curLat = 32.15 - bw.targetLookAt.z * (0.34 / 52.0);
          const inGenesisDem =
            curLon >= GENESIS_WORLD_BOUNDS.lonMin &&
            curLon <= GENESIS_WORLD_BOUNDS.lonMax &&
            curLat >= GENESIS_WORLD_BOUNDS.latMin &&
            curLat <= GENESIS_WORLD_BOUNDS.latMax;
          bw.targetLookAt.y = inGenesisDem
            ? sampleLevantElevation(bw.targetLookAt.x, bw.targetLookAt.z) + 0.45
            : 0.65;

          // 向东越过伊朗高原、向西越过意大利/希腊、向南越过红海或向北越过黑海继续平拖时，
          // 绝不撞死墙或露出空白边，而是按当前精确经纬度原位丝滑切入 3D 整颗地球，360° 畅游全球各大洲！
          const beyondExtendedMe =
            curLon < 15.5 || curLon > 60.5 || curLat < 16.0 || curLat > 45.0;
          if (beyondExtendedMe && bw.spherical.radius >= 260) {
            const clampedLat = Math.max(-75, Math.min(75, curLat));
            const syncPhi = Math.PI * 0.5 - (clampedLat * Math.PI) / 180;
            const syncTheta = Math.PI * 0.5 + (curLon * Math.PI) / 180;
            bw.cosmicOrbit.targetPhi = syncPhi;
            bw.cosmicOrbit.targetTheta = syncTheta;
            bw.cosmicOrbit.phi = syncPhi;
            bw.cosmicOrbit.theta = syncTheta;
            bw.cosmicLevel = 0.34;
            bw.targetCosmicLevel = Math.max(
              0.46,
              Math.min(0.86, 0.36 + (bw.spherical.radius / 3250) * 0.36),
            );
          }
          bw.requestFrames(28);
        }
      } else if (bw.pointers.size === 2) {
        const pts = [...bw.pointers.values()];
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;
        // 使用对数比例缩放，手机端双指轻捏即可丝滑放大/缩小，并记录轻柔松手惯性
        if (bw.pinchPrevDist > 0 && dist > 0) {
          const ratio = dist / Math.max(24, bw.pinchPrevDist);
          const zoomDelta = -Math.log(ratio) * 540;
          bw.applyUnifiedZoomDelta(zoomDelta, midX, midY);
          bw.zoomVel = bw.zoomVel * 0.45 + (zoomDelta / moveDt) * 0.55;
        }
        // 使用双指中点位移做轻柔俯仰/环视（绝不拿单指 dx/dy 在捏合时导致画面剧烈晃动）
        if (bw.pinchPrevMid) {
          const midDx = midX - bw.pinchPrevMid.x;
          const midDy = midY - bw.pinchPrevMid.y;
          const distChange = Math.abs(dist - bw.pinchPrevDist);
          if (distChange < 6 && (Math.abs(midDx) > 0.5 || Math.abs(midDy) > 0.5)) {
            if (bw.targetCosmicLevel >= 0.055) {
              const panGain = bw.cosmicSystem.getGlobePanScale(bw.cosmicLevel);
              bw.cosmicOrbit.targetTheta -= midDx * 0.0024 * panGain;
              bw.cosmicOrbit.targetPhi = Math.max(
                0.16,
                Math.min(2.96, bw.cosmicOrbit.targetPhi - midDy * 0.002 * panGain),
              );
            } else {
              bw.targetSpherical.theta -= midDx * 0.0026;
              bw.targetSpherical.phi = Math.max(
                0.25,
                Math.min(1.24, bw.targetSpherical.phi - midDy * 0.002),
              );
            }
          }
        }
        bw.pinchPrevDist = dist;
        bw.pinchPrevMid = { x: midX, y: midY };
        bw.requestFrames(24);
      }
    };
    dom.addEventListener('pointermove', onPointerMove);
    bw.cleanupInputListeners.push(() => dom.removeEventListener('pointermove', onPointerMove));

    const endPointer = (e: PointerEvent) => {
      try {
        if (dom.hasPointerCapture?.(e.pointerId)) {
          dom.releasePointerCapture(e.pointerId);
        }
      } catch {
        // 忽略释放异常
      }
      bw.pointers.delete(e.pointerId);
      if (bw.pointers.size === 1) {
        // 从双指捏合松开一指回到单指时，重置锚点避免画面突跳
        const [rem] = bw.pointers.values();
        bw.pinchPrevDist = 0;
        bw.pinchPrevMid = null;
        bw.dragStarted = false;
        bw.pointerDownPos = { x: rem.x, y: rem.y, time: performance.now() };
      } else if (bw.pointers.size === 0) {
        bw.pinchPrevDist = 0;
        bw.pinchPrevMid = null;
        bw.activeDragMode = bw.preferredDragMode;
        bw.dragStarted = false;
        // 如果松手前停顿超过 65ms（非快速轻拨），则立即停稳不滑行；否则保留克制惯性滑行
        if (performance.now() - bw.lastPointerMoveAt > 65) {
          clearInertia();
        } else {
          bw.requestFrames(42);
        }
      }
      const moved = Math.hypot(e.clientX - bw.pointerDownPos.x, e.clientY - bw.pointerDownPos.y);
      const elapsed = performance.now() - bw.pointerDownPos.time;
      if (!bw.hadMultiTouch && e.button === 0 && moved < 8 && elapsed < 360) {
        bw.handleTapRaycast(e.clientX, e.clientY);
      }
      if (bw.pointers.size === 0) {
        bw.hadMultiTouch = false;
      }
    };

    const onWindowBlur = () => {
      bw.pointers.clear();
      bw.pinchPrevDist = 0;
      bw.pinchPrevMid = null;
      bw.dragStarted = false;
      bw.hadMultiTouch = false;
    };
    window.addEventListener('blur', onWindowBlur);
    bw.cleanupInputListeners.push(() => window.removeEventListener('blur', onWindowBlur));

    dom.addEventListener('pointerup', endPointer);
    dom.addEventListener('pointercancel', endPointer);
    bw.cleanupInputListeners.push(() => {
      dom.removeEventListener('pointerup', endPointer);
      dom.removeEventListener('pointercancel', endPointer);
    });

    // 全舞台统一拦截电脑触摸板双指捏合（ctrlKey wheel）与顺滑双指滚动缩放：
    // 即使鼠标悬停在地标胶囊或水印上捏合，也绝不误触发浏览器整页缩放！
    const onWheel = (e: WheelEvent) => {
      const isPinch = e.ctrlKey || e.metaKey;
      if (!isPinch && bw.isInsideScrollableUi(e.target)) {
        return;
      }
      e.preventDefault();
      bw.lastManualInputAt = performance.now();
      bw.flightAnim = null;

      const normY = bw.normalizeWheelDelta(e.deltaY, e.deltaMode);
      const normX = bw.normalizeWheelDelta(e.deltaX, e.deltaMode);

      const softCompress = (v: number, limit: number) => limit * Math.tanh(v / limit);

      if (e.shiftKey && !isPinch) {
        // Shift + 双指上下/左右滑动：平滑环绕旋转与调节俯仰角
        const rotDelta = Math.abs(normX) > Math.abs(normY) ? normX : normY;
        if (bw.targetCosmicLevel >= 0.055) {
          bw.cosmicOrbit.targetTheta -= rotDelta * 0.0032;
        } else {
          bw.targetSpherical.theta -= rotDelta * 0.0032;
        }
      } else if (isPinch) {
        // macOS / 笔记本触摸板双指捏合：柔性 tanh 压缩避免单次快捏跨越数级，近景极细腻、高空越拉越宽广！
        bw.applyUnifiedZoomDelta(softCompress(normY * 3.8, 86), e.clientX, e.clientY);
      } else if (Math.abs(normX) > Math.abs(normY) * 1.25 && Math.abs(normX) > 1.2) {
        // MacBook 触控板双指左右横划：直接 360° 顺滑旋转环视 3D 建筑与山谷（无需按任何键盘修饰键！）
        const rot = softCompress(normX * 0.45, 52) * 0.0046;
        if (bw.targetCosmicLevel >= 0.055) {
          const panGain = bw.cosmicSystem.getGlobePanScale(bw.cosmicLevel);
          bw.cosmicOrbit.targetTheta += rot * panGain;
        } else {
          bw.targetSpherical.theta += rot;
        }
      } else if (Math.abs(normY) >= Math.abs(normX) * 1.25 && Math.abs(normY) > 0.4) {
        // 触摸板双指上下推拉或鼠标滚轮：方向轴锁定防止斜划误触，柔性惯性压缩杜绝一拉跳小图！
        const effectiveDelta = softCompress(normY * 0.54, 68);
        bw.applyUnifiedZoomDelta(effectiveDelta, e.clientX, e.clientY);
      }
      bw.requestFrames(42);
    };
    shell.addEventListener('wheel', onWheel, { passive: false });
    bw.cleanupInputListeners.push(() => shell.removeEventListener('wheel', onWheel));

    // Safari / WebKit 原生触摸板双指捏合事件支持（gesturestart / gesturechange）
    interface WebKitGestureEvent extends UIEvent {
      scale: number;
      clientX?: number;
      clientY?: number;
    }
    const onGestureStart = (ev: Event) => {
      const ge = ev as WebKitGestureEvent;
      ge.preventDefault();
      bw.gesturePrevScale = ge.scale || 1;
      bw.lastManualInputAt = performance.now();
      bw.flightAnim = null;
    };
    const onGestureChange = (ev: Event) => {
      const ge = ev as WebKitGestureEvent;
      ge.preventDefault();
      // iOS Safari 双指触控已由 PointerEvents 处理，仅在桌面触控板（<2 触点）时响应 gesturechange，避免双重缩放与坐标偏移
      if (bw.pointers.size >= 2) {
        bw.gesturePrevScale = ge.scale || 1;
        return;
      }
      const curScale = ge.scale || 1;
      if (bw.gesturePrevScale > 0 && curScale > 0) {
        const ratio = curScale / bw.gesturePrevScale;
        const delta = 82 * Math.tanh((-Math.log(ratio) * 185) / 82);
        bw.applyUnifiedZoomDelta(delta, ge.clientX, ge.clientY);
      }
      bw.gesturePrevScale = curScale;
      bw.lastManualInputAt = performance.now();
      bw.requestFrames(42);
    };
    const onGestureEnd = (ev: Event) => {
      ev.preventDefault();
      bw.gesturePrevScale = 1;
    };
    shell.addEventListener('gesturestart', onGestureStart, { passive: false });
    shell.addEventListener('gesturechange', onGestureChange, { passive: false });
    shell.addEventListener('gestureend', onGestureEnd, { passive: false });
    bw.cleanupInputListeners.push(() => {
      shell.removeEventListener('gesturestart', onGestureStart);
      shell.removeEventListener('gesturechange', onGestureChange);
      shell.removeEventListener('gestureend', onGestureEnd);
    });

    // 桌面键盘快捷缩放（+ / - 丝滑缩放，0 回到创世全图，方向键微移）
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === '=' || e.key === '+') {
        e.preventDefault();
        bw.lastManualInputAt = performance.now();
        bw.flightAnim = null;
        bw.applyUnifiedZoomDelta(-95);
        bw.requestFrames(28);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        bw.lastManualInputAt = performance.now();
        bw.flightAnim = null;
        bw.applyUnifiedZoomDelta(95);
        bw.requestFrames(28);
      } else if (e.key === '0') {
        e.preventDefault();
        bw.flyToGenesisPanorama(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    bw.cleanupInputListeners.push(() => window.removeEventListener('keydown', onKeyDown));
}

export function nudgeLookAtTowardPointerImpl(bw: any, clientX: number, clientY: number, zoomRatio: number): void {
    const rect = bw.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    bw.groundRaycaster.setFromCamera(ndc, bw.camera);
    bw.groundPlane.constant = -bw.currentLookAt.y;
    const hit = new THREE.Vector3();
    if (!bw.groundRaycaster.ray.intersectPlane(bw.groundPlane, hit)) return;

    const extMinX = (14.0 - 35.51) * (84.0 / 0.62);
    const extMaxX = (62.0 - 35.51) * (84.0 / 0.62);
    const extMinZ = (32.15 - 46.0) * (52.0 / 0.34);
    const extMaxZ = (32.15 - 15.0) * (52.0 / 0.34);
    const clampedX = Math.max(extMinX, Math.min(extMaxX, hit.x));
    const clampedZ = Math.max(extMinZ, Math.min(extMaxZ, hit.z));
    const pull = Math.max(0, Math.min(0.42, (1 - zoomRatio) * 0.72));
    bw.targetLookAt.x += (clampedX - bw.targetLookAt.x) * pull;
    bw.targetLookAt.z += (clampedZ - bw.targetLookAt.z) * pull;
    const lonAfter = 35.51 + bw.targetLookAt.x * (0.62 / 84.0);
    const latAfter = 32.15 - bw.targetLookAt.z * (0.34 / 52.0);
    const insideDem =
      lonAfter >= GENESIS_WORLD_BOUNDS.lonMin &&
      lonAfter <= GENESIS_WORLD_BOUNDS.lonMax &&
      latAfter >= GENESIS_WORLD_BOUNDS.latMin &&
      latAfter <= GENESIS_WORLD_BOUNDS.latMax;
    bw.targetLookAt.y = insideDem
      ? sampleLevantElevation(bw.targetLookAt.x, bw.targetLookAt.z) + 0.45
      : 0.65;
}

export function applyUnifiedZoomDeltaImpl(bw: any, rawDelta: number, clientX?: number, clientY?: number): void {
    const clamped = Math.max(-96, Math.min(96, rawDelta));
    const now = performance.now();
    if (bw.targetCosmicLevel < 0.055) {
      if (bw.activeSceneId !== 'ch33') {
        // 加利利海 / 迦百农 / 雅典等 3D 微缩实景：支持细腻推拉（r=6..74），触顶停顿后再刻意向外拉远才升空回到 4K 地球，防止单次捏合误切全景！
        const prevR = Math.max(6.0, bw.targetSpherical.radius);
        const altProg = Math.max(0, Math.min(1, Math.log(prevR / 6.0) / Math.log(74.0 / 6.0)));
        const gain = 0.0011 + Math.pow(altProg, 1.35) * 0.0018;
        const nextR = prevR * Math.exp(clamped * gain);
        if (nextR <= 74.0) {
          bw.targetSpherical.radius = Math.max(6.0, nextR);
          if (nextR < 72.0) {
            bw.dioramaMaxEdgeAt = 0;
          } else if (bw.dioramaMaxEdgeAt === 0) {
            bw.dioramaMaxEdgeAt = now;
          }
        } else if (prevR >= 72.5 && bw.dioramaMaxEdgeAt > 0 && now - bw.dioramaMaxEdgeAt > 450 && clamped > 18) {
          bw.dioramaMaxEdgeAt = 0;
          const [lat, lon] = bw.cartridge.returnLatLon;
          const syncPhi = Math.PI * 0.5 - (lat * Math.PI) / 180;
          const syncTheta = Math.PI * 0.5 + (lon * Math.PI) / 180;
          bw.cosmicOrbit.phi = syncPhi;
          bw.cosmicOrbit.targetPhi = syncPhi;
          bw.cosmicOrbit.theta = syncTheta;
          bw.cosmicOrbit.targetTheta = syncTheta;
          bw.cosmicLevel = 0.16;
          bw.targetCosmicLevel = 0.22;
        } else {
          bw.targetSpherical.radius = 74.0;
          if (bw.dioramaMaxEdgeAt === 0) {
            bw.dioramaMaxEdgeAt = now;
          }
        }
        return;
      }

      const prevR = Math.max(4.5, bw.targetSpherical.radius);
      const altProgress = Math.max(
        0,
        Math.min(1, Math.log(prevR / 4.5) / Math.log(3250 / 4.5)),
      );
      // 近景 0.00105 -> 中景 0.0020 -> 全图高空 0.00335：越拉越舒展、过渡越来越大！
      const progressiveGain = 0.00105 + Math.pow(altProgress, 1.45) * 0.0023;
      const nextR = prevR * Math.exp(clamped * progressiveGain);
      if (nextR <= 3250) {
        bw.targetSpherical.radius = Math.max(4.5, nextR);
        if (clamped < 0 && clientX !== undefined && clientY !== undefined && prevR > 14) {
          // 双指放大推进时顺着鼠标/指针位置锚定贴近目标古邦或地标
          bw.nudgeLookAtTowardPointer(clientX, clientY, bw.targetSpherical.radius / prevR);
        } else if (clamped > 0 && nextR > 220) {
          // 仅在持续向外缩小升空时平滑归正为上北下南 (theta -> 0)，并在高空柔和居中与中东地图方位 100% 对齐
          const alignT = Math.min(1, (nextR - 220) / 2200) * 0.1;
          bw.targetSpherical.theta += (0 - bw.targetSpherical.theta) * alignT;
          bw.targetSpherical.phi += (0.25 - bw.targetSpherical.phi) * alignT;
          if (nextR > 950) {
            const centerPull = Math.min(1, (nextR - 950) / 1800) * 0.07;
            bw.targetLookAt.x += (486 - bw.targetLookAt.x) * centerPull;
            bw.targetLookAt.z += (-430 - bw.targetLookAt.z) * centerPull;
          }
        }
      } else {
        bw.targetSpherical.radius = 3250;
        const curLon = 35.51 + bw.targetLookAt.x * (0.62 / 84.0);
        const curLat = 32.15 - bw.targetLookAt.z * (0.34 / 52.0);
        const syncPhi = Math.PI * 0.5 - (curLat * Math.PI) / 180;
        const syncTheta = Math.PI * 0.5 + (curLon * Math.PI) / 180;
        bw.cosmicOrbit.targetPhi = syncPhi;
        bw.cosmicOrbit.targetTheta = syncTheta;
        bw.cosmicOrbit.phi = syncPhi;
        bw.cosmicOrbit.theta = syncTheta;
        bw.targetCosmicLevel = 0.52;
      }
    } else {
      // 4K 地球与宇宙深空：一路平滑深潜至 L=0.06；若在低空继续刻意双指放大，自动落入最近 3D 实景！
      const spaceProgress = Math.max(0, Math.min(1, (bw.targetCosmicLevel - 0.06) / 5.4));
      const cosmicGain = 0.0011 + Math.pow(spaceProgress, 1.35) * 0.0022;
      const nextLevel = bw.targetCosmicLevel + clamped * cosmicGain;
      if (
        clamped < 0 &&
        (bw.cosmicLevel >= 1.2 || bw.targetCosmicLevel >= 1.24) &&
        nextLevel < 1.22 &&
        bw.callbacks.onReturnToSeamlessFromSpace
      ) {
        bw.zoomVel = 0;
        bw.targetCosmicLevel = 1.24;
        bw.cosmicLevel = 1.24;
        bw.callbacks.onReturnToSeamlessFromSpace();
        return;
      }
      if (nextLevel <= 0.06 && bw.targetCosmicLevel <= 0.068 && clamped < -16) {
        if (bw.globeMinEdgeAt === 0) {
          bw.globeMinEdgeAt = now;
        } else if (now - bw.globeMinEdgeAt > 400) {
          bw.globeMinEdgeAt = 0;
          const lat = 90 - (bw.cosmicOrbit.phi * 180) / Math.PI;
          const lon = (bw.cosmicOrbit.theta * 180) / Math.PI - 90;
          bw.callbacks.onAutoEnterNearestScene?.(lat, lon);
          return;
        }
      } else if (nextLevel > 0.07) {
        bw.globeMinEdgeAt = 0;
      }
      bw.targetCosmicLevel = Math.max(0.06, Math.min(7.6, nextLevel));
    }
}
