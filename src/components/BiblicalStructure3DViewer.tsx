/**
 * 圣经核心建筑 3D 交互剖面解剖展台（BiblicalStructure3DViewer）
 *
 * - 异步按需拉取目标建筑微包（buildBiblicalStructureAsync），挂载期间呈现干净加载态
 * - 博物馆级三点暖石光影 + PCF 软阴影 + 内部圣所点光
 * - 单指/鼠标 360° 丝滑轨道旋转、滚轮缩放、点击考据热点自动平滑运镜特写
 * - 支持「剖面透视」「整装外观」「分层拆解」实时切换及线框解剖透视
 */

import { useEffect, useRef, useState } from 'preact/hooks';
import * as THREE from 'three';
import {
  buildBiblicalStructureAsync,
  readArchPalette,
  type BiblicalStructureModelId,
  type BuiltBiblicalStructure,
  type StructureViewMode,
} from '../engine/BiblicalStructures3D';
import { SfIcon } from './SfIcons';

export interface BiblicalStructure3DViewerProps {
  modelId: BiblicalStructureModelId;
  viewMode: StructureViewMode;
  activeHotspotId?: string;
  onChangeViewMode: (mode: StructureViewMode) => void;
  /** 所罗门圣殿 vs 希律圣殿切换（仅在双殿模式下提供） */
  templeEraVariant?: 'solomon_temple' | 'herod_temple';
  onChangeTempleEra?: (variant: 'solomon_temple' | 'herod_temple') => void;
  /** 挪亚方舟两说并陈切换：主流巨舰工程还原 vs 字面平顶木箱 Tebah */
  arkVariant?: 'noah_ark' | 'noah_ark_box';
  onChangeArkVariant?: (variant: 'noah_ark' | 'noah_ark_box') => void;
  /** 可选线框解剖模式（主要用于沙盒微包验收） */
  wireframe?: boolean;
  /** 可选主题切换同步（触发读取明暗舞台背景令牌） */
  themeMode?: 'light' | 'dark';
  /** 异步模型挂载并首帧渲染完成后的回调 */
  onReady?: () => void;
}

interface OrbitState {
  theta: number;
  phi: number;
  radius: number;
  target: THREE.Vector3;
  desiredTheta: number;
  desiredPhi: number;
  desiredRadius: number;
  desiredTarget: THREE.Vector3;
}

function posToSpherical(
  pos: [number, number, number],
  target: [number, number, number],
): { theta: number; phi: number; radius: number } {
  const dx = pos[0] - target[0];
  const dy = pos[1] - target[1];
  const dz = pos[2] - target[2];
  const radius = Math.max(8, Math.hypot(dx, dy, dz));
  const phi = THREE.MathUtils.clamp(
    Math.acos(THREE.MathUtils.clamp(dy / radius, -0.99, 0.99)),
    0.16,
    Math.PI * 0.48,
  );
  const theta = Math.atan2(dx, dz);
  return { theta, phi, radius };
}

function applyWireframeToGroup(group: THREE.Group, enabled: boolean): void {
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((mat) => {
      if ('wireframe' in mat && typeof mat.wireframe === 'boolean') {
        const ud = mat.userData as { __origWireframe?: boolean };
        if (ud.__origWireframe === undefined) {
          ud.__origWireframe = mat.wireframe;
        }
        mat.wireframe = enabled ? true : ud.__origWireframe;
      }
    });
  });
}

function readStageBackdrop(palStageBg: THREE.Color, themeMode?: 'light' | 'dark'): THREE.Color {
  if (themeMode !== 'dark' || typeof window === 'undefined') return palStageBg.clone();
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--bg-canvas').trim();
  if (!raw) return palStageBg.clone();
  try {
    return new THREE.Color(raw);
  } catch {
    return palStageBg.clone();
  }
}

export function BiblicalStructure3DViewer({
  modelId,
  viewMode,
  activeHotspotId,
  onChangeViewMode,
  templeEraVariant,
  onChangeTempleEra,
  arkVariant,
  onChangeArkVariant,
  wireframe = false,
  themeMode,
  onReady,
}: BiblicalStructure3DViewerProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const builtRef = useRef<BuiltBiblicalStructure | null>(null);
  const orbitRef = useRef<OrbitState | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const lastHotspotRef = useRef<string | undefined>(undefined);
  const viewModeRef = useRef<StructureViewMode>(viewMode);
  const wireframeRef = useRef<boolean>(wireframe);
  const onReadyRef = useRef(onReady);

  viewModeRef.current = viewMode;
  wireframeRef.current = wireframe;
  onReadyRef.current = onReady;

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // 异步按需初始化与切换建筑模型
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    const abortController = new AbortController();
    let cleanupRenderer: (() => void) | null = null;

    setIsLoading(true);
    setLoadError(null);
    lastHotspotRef.current = undefined;

    const pal = readArchPalette();

    buildBiblicalStructureAsync(modelId, { palette: pal, signal: abortController.signal })
      .then((built) => {
        if (cancelled) {
          built.dispose();
          return;
        }

        const width = Math.max(320, host.clientWidth || 720);
        const height = Math.max(280, host.clientHeight || 420);

        const renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: true,
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.24;
        renderer.domElement.className = 'arch-3d-canvas';

        host.innerHTML = '';
        host.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const bgCol = readStageBackdrop(pal.stageBg, themeMode);
        scene.background = bgCol;
        scene.fog = new THREE.FogExp2(bgCol.getHex(), 0.0018);
        sceneRef.current = scene;

        const camera = new THREE.PerspectiveCamera(36, width / height, 0.5, 600);

        const stageFloorGeo = new THREE.CylinderGeometry(135, 140, 1.5, 48);
        const stageFloorMat = new THREE.MeshStandardMaterial({
          color: pal.stageFloor,
          roughness: 0.94,
          metalness: 0.02,
        });
        const stageFloor = new THREE.Mesh(stageFloorGeo, stageFloorMat);
        stageFloor.position.y = -0.8;
        stageFloor.receiveShadow = true;
        scene.add(stageFloor);

        const grid = new THREE.GridHelper(220, 22, pal.stageGrid.getHex(), pal.stageGrid.getHex());
        grid.position.y = -0.02;
        const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
        gridMats.forEach((m) => {
          m.transparent = true;
          m.opacity = 0.36;
        });
        scene.add(grid);

        const hemi = new THREE.HemisphereLight(pal.linen.getHex(), pal.stageFloor.getHex(), 1.35);
        scene.add(hemi);

        const sun = new THREE.DirectionalLight(pal.linen.getHex(), 2.55);
        sun.position.set(68, 92, 74);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.near = 10;
        sun.shadow.camera.far = 320;
        const d = 88;
        sun.shadow.camera.left = -d;
        sun.shadow.camera.right = d;
        sun.shadow.camera.top = d;
        sun.shadow.camera.bottom = -d;
        sun.shadow.bias = -0.0005;
        scene.add(sun);

        const frontFill = new THREE.DirectionalLight(pal.goldBright.getHex(), 1.05);
        frontFill.position.set(-18, 26, 85);
        scene.add(frontFill);

        const rim = new THREE.DirectionalLight(pal.linen.getHex(), 0.72);
        rim.position.set(-72, 48, -64);
        scene.add(rim);

        const innerLight = new THREE.PointLight(pal.goldBright.getHex(), 2.4, 85, 1.3);
        innerLight.position.set(0, 8, 8);
        scene.add(innerLight);

        built.setViewMode(viewModeRef.current);
        if (wireframeRef.current) {
          applyWireframeToGroup(built.group, true);
        }
        scene.add(built.group);
        builtRef.current = built;

        const initSph = posToSpherical(built.defaultCamera.pos, built.defaultCamera.target);
        const orbit: OrbitState = {
          theta: initSph.theta,
          phi: initSph.phi,
          radius: initSph.radius,
          target: new THREE.Vector3(...built.defaultCamera.target),
          desiredTheta: initSph.theta,
          desiredPhi: initSph.phi,
          desiredRadius: initSph.radius,
          desiredTarget: new THREE.Vector3(...built.defaultCamera.target),
        };
        orbitRef.current = orbit;

        const drag = { active: false, lastX: 0, lastY: 0, pointerId: -1 };
        const onPointerDown = (e: PointerEvent) => {
          drag.active = true;
          drag.lastX = e.clientX;
          drag.lastY = e.clientY;
          drag.pointerId = e.pointerId;
          renderer.domElement.setPointerCapture?.(e.pointerId);
        };
        const onPointerMove = (e: PointerEvent) => {
          if (!drag.active) return;
          const dx = e.clientX - drag.lastX;
          const dy = e.clientY - drag.lastY;
          drag.lastX = e.clientX;
          drag.lastY = e.clientY;
          orbit.desiredTheta -= dx * 0.0075;
          orbit.desiredPhi = THREE.MathUtils.clamp(orbit.desiredPhi - dy * 0.006, 0.16, Math.PI * 0.47);
        };
        const onPointerUp = (e: PointerEvent) => {
          if (!drag.active) return;
          drag.active = false;
          if (drag.pointerId === e.pointerId) {
            renderer.domElement.releasePointerCapture?.(e.pointerId);
          }
        };
        const onWheel = (e: WheelEvent) => {
          e.preventDefault();
          const factor = e.deltaY > 0 ? 1.09 : 0.92;
          orbit.desiredRadius = THREE.MathUtils.clamp(orbit.desiredRadius * factor, 14, 220);
        };

        renderer.domElement.addEventListener('pointerdown', onPointerDown);
        renderer.domElement.addEventListener('pointermove', onPointerMove);
        renderer.domElement.addEventListener('pointerup', onPointerUp);
        renderer.domElement.addEventListener('pointercancel', onPointerUp);
        renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

        const ro = new ResizeObserver(() => {
          const nw = Math.max(300, host.clientWidth || 720);
          const nh = Math.max(260, host.clientHeight || 420);
          camera.aspect = nw / nh;
          camera.updateProjectionMatrix();
          renderer.setSize(nw, nh);
        });
        ro.observe(host);

        const startTime = performance.now();
        let rafId = 0;
        let signaledReady = false;

        const animate = () => {
          rafId = requestAnimationFrame(animate);
          const elapsed = (performance.now() - startTime) * 0.001;

          orbit.theta += (orbit.desiredTheta - orbit.theta) * 0.12;
          orbit.phi += (orbit.desiredPhi - orbit.phi) * 0.12;
          orbit.radius += (orbit.desiredRadius - orbit.radius) * 0.12;
          orbit.target.lerp(orbit.desiredTarget, 0.12);

          const sinPhi = Math.sin(orbit.phi);
          camera.position.set(
            orbit.target.x + orbit.radius * sinPhi * Math.sin(orbit.theta),
            orbit.target.y + orbit.radius * Math.cos(orbit.phi),
            orbit.target.z + orbit.radius * sinPhi * Math.cos(orbit.theta),
          );
          camera.lookAt(orbit.target);

          built.update(elapsed);
          renderer.render(scene, camera);

          if (!signaledReady) {
            signaledReady = true;
            setIsLoading(false);
            onReadyRef.current?.();
          }
        };
        animate();

        cleanupRenderer = () => {
          cancelAnimationFrame(rafId);
          ro.disconnect();
          renderer.domElement.removeEventListener('pointerdown', onPointerDown);
          renderer.domElement.removeEventListener('pointermove', onPointerMove);
          renderer.domElement.removeEventListener('pointerup', onPointerUp);
          renderer.domElement.removeEventListener('pointercancel', onPointerUp);
          renderer.domElement.removeEventListener('wheel', onWheel);
          built.dispose();
          stageFloorGeo.dispose();
          stageFloorMat.dispose();
          grid.geometry.dispose();
          gridMats.forEach((m) => m.dispose());
          renderer.dispose();
          builtRef.current = null;
          orbitRef.current = null;
          sceneRef.current = null;
        };
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : '3D 模型加载失败';
        setLoadError(msg);
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
      abortController.abort();
      cleanupRenderer?.();
    };
  }, [modelId]);

  // 响应日夜主题切换更新展台背景色
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const pal = readArchPalette();
    const bgCol = readStageBackdrop(pal.stageBg, themeMode);
    scene.background = bgCol;
    scene.fog = new THREE.FogExp2(bgCol.getHex(), 0.0018);
  }, [themeMode]);

  // 实时响应剖面 / 整装 / 拆解模式切换
  useEffect(() => {
    builtRef.current?.setViewMode(viewMode);
  }, [viewMode]);

  // 实时响应线框模式切换
  useEffect(() => {
    if (builtRef.current) {
      applyWireframeToGroup(builtRef.current.group, wireframe);
    }
  }, [wireframe]);

  // 点击热点时平滑飞镜到对应特写机位
  useEffect(() => {
    if (!activeHotspotId || activeHotspotId === lastHotspotRef.current) return;
    const built = builtRef.current;
    const orbit = orbitRef.current;
    if (!built || !orbit) return;
    lastHotspotRef.current = activeHotspotId;
    const cam = built.hotspotCameras[activeHotspotId];
    if (!cam) return;
    const sph = posToSpherical(cam.pos, cam.target);
    orbit.desiredTheta = sph.theta;
    orbit.desiredPhi = sph.phi;
    orbit.desiredRadius = sph.radius;
    orbit.desiredTarget.set(...cam.target);
    if (cam.preferCutaway && viewMode === 'exterior') {
      onChangeViewMode('cutaway');
    }
  }, [activeHotspotId, modelId, isLoading]);

  const resetCamera = () => {
    const built = builtRef.current;
    const orbit = orbitRef.current;
    if (!built || !orbit) return;
    const sph = posToSpherical(built.defaultCamera.pos, built.defaultCamera.target);
    orbit.desiredTheta = sph.theta;
    orbit.desiredPhi = sph.phi;
    orbit.desiredRadius = sph.radius;
    orbit.desiredTarget.set(...built.defaultCamera.target);
  };

  return (
    <div className="arch-3d-stage-shell">
      <div className="arch-3d-toolbar">
        <div className="arch-3d-mode-group" role="group" aria-label="3D 剖面视图模式">
          <button
            type="button"
            className={`arch-3d-chip${viewMode === 'cutaway' ? ' is-active' : ''}`}
            onClick={() => onChangeViewMode('cutaway')}
          >
            <span>剖面透视</span>
          </button>
          <button
            type="button"
            className={`arch-3d-chip${viewMode === 'exterior' ? ' is-active' : ''}`}
            onClick={() => onChangeViewMode('exterior')}
          >
            <span>整装外观</span>
          </button>
          <button
            type="button"
            className={`arch-3d-chip${viewMode === 'exploded' ? ' is-active' : ''}`}
            onClick={() => onChangeViewMode('exploded')}
          >
            <span>分层拆解</span>
          </button>
        </div>

        {templeEraVariant && onChangeTempleEra && (
          <div className="arch-3d-mode-group" role="group" aria-label="第一圣殿与第二圣殿切换">
            <button
              type="button"
              className={`arch-3d-chip${templeEraVariant === 'solomon_temple' ? ' is-active' : ''}`}
              onClick={() => onChangeTempleEra('solomon_temple')}
            >
              <span>所罗门第一圣殿 1:1</span>
            </button>
            <button
              type="button"
              className={`arch-3d-chip${templeEraVariant === 'herod_temple' ? ' is-active' : ''}`}
              onClick={() => onChangeTempleEra('herod_temple')}
            >
              <span>希律第二圣殿</span>
            </button>
          </div>
        )}

        {arkVariant && onChangeArkVariant && (
          <div className="arch-3d-mode-group" role="group" aria-label="挪亚方舟学界两说对比">
            <button
              type="button"
              className={`arch-3d-chip${arkVariant === 'noah_ark' ? ' is-active' : ''}`}
              onClick={() => onChangeArkVariant('noah_ark')}
            >
              <span>主流巨舰工程还原</span>
            </button>
            <button
              type="button"
              className={`arch-3d-chip${arkVariant === 'noah_ark_box' ? ' is-active' : ''}`}
              onClick={() => onChangeArkVariant('noah_ark_box')}
            >
              <span>字面平顶木箱 Tebah</span>
            </button>
          </div>
        )}

        <button
          type="button"
          className="arch-3d-reset-btn"
          onClick={resetCamera}
          title="重置 3D 镜头角度"
        >
          <SfIcon name="compass" size={12} />
          <span>重置视角</span>
        </button>
      </div>

      <div className="arch-3d-viewport" aria-label="圣经重点建筑 3D 交互模型展台">
        <div ref={hostRef} style={{ width: '100%', height: '100%' }} />
        {(isLoading || loadError) && (
          <div
            role="status"
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              background: 'var(--bg-sheet)',
              color: loadError ? 'var(--accent-warn)' : 'var(--text-secondary)',
              fontSize: '13px',
              fontWeight: 500,
              pointerEvents: 'none',
            }}
          >
            <SfIcon name="refresh" size={15} />
            <span>{loadError ? `加载失败：${loadError}` : '正在按需加载 1:1 圣经建筑 3D 微包…'}</span>
          </div>
        )}
      </div>

      <div className="arch-3d-hint-bar">
        <span>拖拽 360 度旋转 · 滚轮缩放 · 1:1 圣经肘制比例（1 肘约 0.457 m）</span>
        <span>点击下方热点自动飞镜特写</span>
      </div>
    </div>
  );
}
