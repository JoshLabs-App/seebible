/**
 * 《创世记》第 1 章 · 手机多指触控、鼠标轨道球、惯性阻尼与 3D 水面射线投射控制器
 * （自 Genesis1WorldEngine 拆出，独立管理单指旋转触水、双指缩放平移与双击聚焦）
 */

import * as THREE from 'three';
import { sampleGenesis1Terrain } from './Genesis1TerrainAndCosmos';

export interface Genesis1CameraRigState {
  azimuth: number;
  elevation: number;
  distance: number;
  target: THREE.Vector3;
  tgtAzimuth: number;
  tgtElevation: number;
  tgtDistance: number;
  tgtTarget: THREE.Vector3;
  velAzimuth: number;
  velElevation: number;
  cameraModified: boolean;
}

export interface Genesis1InputCallbacks {
  isVisible: () => boolean;
  onUnlockAudio: () => void;
  onWaterTouch: (worldPos: THREE.Vector3, isInitialDown: boolean) => void;
  onWaterTap: (worldPos: THREE.Vector3 | null, isDoubleTap: boolean) => void;
  onAdvanceGesture: (deltaCharge: number) => void;
  onResizeViewport: () => void;
  onCameraModified: () => void;
}

export class Genesis1InputController {
  public readonly rig: Genesis1CameraRigState = {
    azimuth: 0.24,
    elevation: 0.24,
    distance: 36,
    target: new THREE.Vector3(0, 0.8, 0),
    tgtAzimuth: 0.24,
    tgtElevation: 0.24,
    tgtDistance: 36,
    tgtTarget: new THREE.Vector3(0, 0.8, 0),
    velAzimuth: 0,
    velElevation: 0,
    cameraModified: false,
  };

  public isHolding = false;
  public touchWorld: THREE.Vector3 | null = null;
  public touchActiveStrength = 0;

  private readonly dom: HTMLCanvasElement;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly cb: Genesis1InputCallbacks;

  private readonly pointers = new Map<number, { x: number; y: number }>();
  private prevPinchDist = 0;
  private prevMidX = 0;
  private prevMidY = 0;
  private lastTapMs = 0;
  private pointerMovedDist = 0;
  private lastPointerRippleMs = 0;

  private readonly raycaster = new THREE.Raycaster();
  private readonly waterPlaneMath = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly tmpNdc = new THREE.Vector2();
  private readonly tmpHit = new THREE.Vector3();
  private cleanupFn: () => void = () => {};

  constructor(
    dom: HTMLCanvasElement,
    camera: THREE.PerspectiveCamera,
    callbacks: Genesis1InputCallbacks,
  ) {
    this.dom = dom;
    this.camera = camera;
    this.cb = callbacks;
    this.bind();
  }

  public applyPreset(
    p: { azimuth: number; elevation: number; distance: number; target: [number, number, number] },
    instant: boolean,
  ): void {
    this.rig.tgtAzimuth = p.azimuth;
    this.rig.tgtElevation = p.elevation;
    this.rig.tgtDistance = p.distance;
    this.rig.tgtTarget.set(p.target[0], p.target[1], p.target[2]);
    this.rig.velAzimuth = 0;
    this.rig.velElevation = 0;
    if (instant) {
      this.rig.azimuth = p.azimuth;
      this.rig.elevation = p.elevation;
      this.rig.distance = p.distance;
      this.rig.target.copy(this.rig.tgtTarget);
    }
  }

  public updateCamera(dt: number): void {
    if (this.pointers.size === 0) {
      this.rig.tgtAzimuth += this.rig.velAzimuth;
      this.rig.tgtElevation = Math.max(0.08, Math.min(1.24, this.rig.tgtElevation + this.rig.velElevation));
      this.rig.velAzimuth *= Math.pow(0.88, dt * 60);
      this.rig.velElevation *= Math.pow(0.88, dt * 60);
    }
    // 手指拖拽时 120Hz 紧贴跟手，切幕/飞跃机位时走 2.8s 舒缓电影摇臂平滑运镜
    const camSpeed = this.pointers.size > 0 ? 10.5 : 1.45;
    const camEase = 1 - Math.exp(-dt * camSpeed);
    this.rig.azimuth += (this.rig.tgtAzimuth - this.rig.azimuth) * camEase;
    this.rig.elevation += (this.rig.tgtElevation - this.rig.elevation) * camEase;
    this.rig.distance += (this.rig.tgtDistance - this.rig.distance) * camEase;
    this.rig.target.lerp(this.rig.tgtTarget, camEase);

    const cosE = Math.cos(this.rig.elevation);
    const sinE = Math.sin(this.rig.elevation);
    const camX = this.rig.target.x + Math.sin(this.rig.azimuth) * cosE * this.rig.distance;
    const camZ = this.rig.target.z + Math.cos(this.rig.azimuth) * cosE * this.rig.distance;
    const terrainFloor =
      Math.abs(camX) < 168 && Math.abs(camZ) < 168
        ? Math.max(0, sampleGenesis1Terrain(camX, camZ).height) + 4.0
        : 2.5;
    const camY = Math.max(terrainFloor, 2.5, this.rig.target.y + sinE * this.rig.distance);
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(this.rig.target);

    this.touchActiveStrength = Math.max(0, this.touchActiveStrength - dt * 1.4);
  }

  private raycastWater(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.dom.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.tmpNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -(((clientY - rect.top) / rect.height) * 2 - 1),
    );
    this.raycaster.setFromCamera(this.tmpNdc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.waterPlaneMath, this.tmpHit);
    if (!hit || Math.hypot(hit.x, hit.z) > 320) return null;
    return hit;
  }

  private bind(): void {
    const dom = this.dom;

    const onPointerDown = (e: PointerEvent) => {
      if (!this.cb.isVisible()) return;
      this.cb.onUnlockAudio();
      try {
        dom.setPointerCapture(e.pointerId);
      } catch {
        // 兼容合成触摸事件
      }
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.pointers.size === 1) {
        this.pointerMovedDist = 0;
        this.isHolding = true;
        this.rig.velAzimuth = 0;
        this.rig.velElevation = 0;

        const hit = this.raycastWater(e.clientX, e.clientY);
        if (hit) {
          this.touchWorld = hit.clone();
          this.touchActiveStrength = 1;
          this.cb.onWaterTouch(this.touchWorld, true);
        }
        this.cb.onAdvanceGesture(0.24);
      } else if (this.pointers.size === 2) {
        this.isHolding = false;
        const pts = [...this.pointers.values()];
        this.prevPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        this.prevMidX = (pts[0].x + pts[1].x) * 0.5;
        this.prevMidY = (pts[0].y + pts[1].y) * 0.5;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const prev = this.pointers.get(e.pointerId);
      if (!prev || !this.cb.isVisible()) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      prev.x = e.clientX;
      prev.y = e.clientY;

      if (this.pointers.size === 1) {
        const stepDist = Math.hypot(dx, dy);
        this.pointerMovedDist += stepDist;

        const orbitSpeed = 0.0052;
        this.rig.tgtAzimuth -= dx * orbitSpeed;
        this.rig.tgtElevation = Math.max(0.08, Math.min(1.24, this.rig.tgtElevation + dy * orbitSpeed * 0.82));
        this.rig.velAzimuth = -dx * orbitSpeed * 0.45;
        this.rig.velElevation = dy * orbitSpeed * 0.35;
        if (this.pointerMovedDist > 12 && !this.rig.cameraModified) {
          this.rig.cameraModified = true;
          this.cb.onCameraModified();
        }

        const nowMs = performance.now();
        const hit = this.raycastWater(e.clientX, e.clientY);
        if (hit) {
          this.touchWorld = hit.clone();
          this.touchActiveStrength = 1;
          if (nowMs - this.lastPointerRippleMs > 58) {
            this.lastPointerRippleMs = nowMs;
            this.cb.onWaterTouch(this.touchWorld, false);
          }
        }
        this.cb.onAdvanceGesture(stepDist * 0.0068);
      } else if (this.pointers.size >= 2) {
        const pts = [...this.pointers.values()];
        const dist = Math.max(12, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;

        if (this.prevPinchDist > 12) {
          const ratio = this.prevPinchDist / dist;
          this.rig.tgtDistance = Math.max(16, Math.min(235, this.rig.tgtDistance * ratio));
          if (!this.rig.cameraModified) {
            this.rig.cameraModified = true;
            this.cb.onCameraModified();
          }
        }
        const panDx = midX - this.prevMidX;
        const panDy = midY - this.prevMidY;
        const panScale = this.rig.tgtDistance * 0.0014;
        const cosA = Math.cos(this.rig.azimuth);
        const sinA = Math.sin(this.rig.azimuth);
        this.rig.tgtTarget.x = Math.max(-95, Math.min(95, this.rig.tgtTarget.x - (panDx * cosA - panDy * sinA) * panScale));
        this.rig.tgtTarget.z = Math.max(-95, Math.min(95, this.rig.tgtTarget.z - (-panDx * sinA - panDy * cosA) * panScale));

        this.prevPinchDist = dist;
        this.prevMidX = midX;
        this.prevMidY = midY;
        this.cb.onAdvanceGesture(0.02);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      this.pointers.delete(e.pointerId);
      if (this.pointers.size === 0) {
        this.isHolding = false;
        const now = performance.now();
        if (this.pointerMovedDist < 10) {
          const hit = this.raycastWater(e.clientX, e.clientY);
          const isDouble = now - this.lastTapMs < 310;
          if (isDouble && hit) {
            this.rig.tgtTarget.set(
              Math.max(-85, Math.min(85, hit.x)),
              Math.max(1.5, Math.min(14, this.rig.tgtTarget.y)),
              Math.max(-85, Math.min(85, hit.z)),
            );
            this.rig.tgtDistance = Math.max(22, this.rig.tgtDistance * 0.68);
            this.rig.cameraModified = true;
          }
          this.cb.onWaterTap(hit ? hit.clone() : null, isDouble);
          this.lastTapMs = now;
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!this.cb.isVisible()) return;
      e.preventDefault();
      this.cb.onUnlockAudio();
      const factor = Math.exp(e.deltaY * 0.0012);
      this.rig.tgtDistance = Math.max(16, Math.min(235, this.rig.tgtDistance * factor));
      this.rig.cameraModified = true;
      this.cb.onCameraModified();
    };

    const onResize = () => this.cb.onResizeViewport();

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', onResize);

    this.cleanupFn = () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
    };
  }

  public dispose(): void {
    this.cleanupFn();
  }
}
