import * as THREE from 'three';
import type {
  ActAuditMetrics,
  SpecialActSpec,
  SpecialAuditReport,
  SpecialChapterSpec,
  SpecialWorldTargets,
} from '../../data/specials/types';
import { createAtmospherePrimitive, type AtmospherePrimitiveRuntime } from './atmospherePrimitive';
import { createCastAndPropsPrimitive, type CastAndPropsRuntime } from './castAndPropsPrimitive';
import { createMillionCrowdRiver, type MillionCrowdRiverRuntime } from './millionCrowdRiver';
import {
  lerpMoodPalette,
  readAllMoodPalettes,
  SPECIAL_LOOK_DEV_LOCK,
  type SpecialMoodPalette,
} from './moodPalette';
import { createSacredAndTerrainPrimitive, type SacredAndTerrainRuntime } from './sacredAndTerrainPrimitive';
import { runActAudit } from './SpecialAuditProbe';
import { createWaterPrimitive, type WaterPrimitiveRuntime } from './waterPrimitive';

export interface SpecialEngineTelemetry {
  actIndex: number;
  gestureProgress: number;
  audit: ActAuditMetrics | null;
}

export interface SpecialAuditBridge {
  ready: boolean;
  chapterId: string;
  getActCount: () => number;
  setActAndSettle: (actIndex: number, gestureProgress?: number) => Promise<ActAuditMetrics>;
  inspectCloseup: (entityId: string) => Promise<{ ok: boolean; dot?: number }>;
  inspectTopDown: (actIndex: number) => Promise<void>;
  runFullAudit: () => Promise<SpecialAuditReport>;
  getLastAudit: () => ActAuditMetrics | null;
}

declare global {
  interface Window {
    __specialAudit?: SpecialAuditBridge;
  }
}

export class SpecialChapterEngine {
  private readonly host: HTMLElement;
  private readonly spec: SpecialChapterSpec;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly ambientLight: THREE.AmbientLight;
  private readonly fog: THREE.FogExp2;

  private readonly palettes = readAllMoodPalettes();
  private readonly currentPalette: SpecialMoodPalette;
  private readonly targetPalette: SpecialMoodPalette;

  private readonly terrainAndSacred: SacredAndTerrainRuntime;
  private readonly water: WaterPrimitiveRuntime;
  private readonly atmosphere: AtmospherePrimitiveRuntime;
  private readonly castAndProps: CastAndPropsRuntime;
  private readonly millionCrowdRiver: MillionCrowdRiverRuntime | null;

  private worldState: SpecialWorldTargets;
  private activeActIndex = 0;
  private gestureProgress = 0;
  private cameraAzimuth = 0;
  private cameraElevation = 0.25;
  private cameraDistance = 40;
  private cameraTarget = new THREE.Vector3();
  private targetCamAzimuth = 0;
  private targetCamElevation = 0.25;
  private targetCamDistance = 40;
  private targetCamFocus = new THREE.Vector3();

  private readonly runtimeErrors: string[] = [];
  private debugGroup: THREE.Group | null = null;
  private disposed = false;
  private rafId = 0;
  private elapsedSec = 0;
  private prevNow = performance.now();
  private lastAudit: ActAuditMetrics | null = null;
  private onTelemetry?: (t: SpecialEngineTelemetry) => void;
  private onActSync?: (actIndex: number, gestureProgress: number) => void;

  // 触控与指针状态
  private dragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  constructor(
    host: HTMLElement,
    spec: SpecialChapterSpec,
    onTelemetry?: (t: SpecialEngineTelemetry) => void,
    onActSync?: (actIndex: number, gestureProgress: number) => void,
  ) {
    this.host = host;
    this.spec = spec;
    this.onTelemetry = onTelemetry;
    this.onActSync = onActSync;

    const w = Math.max(1, host.clientWidth || 390);
    const h = Math.max(1, host.clientHeight || 844);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = SPECIAL_LOOK_DEV_LOCK.toneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.4, 960);

    const firstAct = spec.acts[0];
    this.currentPalette = this.clonePalette(this.palettes[firstAct.mood]);
    this.targetPalette = this.clonePalette(this.palettes[firstAct.mood]);
    this.worldState = { ...firstAct.world };

    this.fog = new THREE.FogExp2(this.currentPalette.fog.getHex(), 0.0040);
    this.scene.fog = this.fog;

    // 博物馆级沙盘保底环境光与柔和轮廓光，物理消灭暗部死黑块
    this.ambientLight = new THREE.AmbientLight(this.currentPalette.hemiSky, 0.58);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(
      this.currentPalette.hemiSky,
      this.currentPalette.hemiGround,
      1.15,
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(this.currentPalette.sun, 1.65);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 160;
    const d = 48;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    // 投影只留淡淡一层，人脚下不压一块黑（JOSHUA 2026-12-08）
    this.sunLight.shadow.intensity = 0.5;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(this.currentPalette.hemiSky, 0.55);
    this.rimLight.position.set(-40, 26, 38);
    this.scene.add(this.rimLight);

    this.terrainAndSacred = createSacredAndTerrainPrimitive(spec.terrainProfile);
    this.water = createWaterPrimitive();
    this.atmosphere = createAtmospherePrimitive();
    this.castAndProps = createCastAndPropsPrimitive(spec);
    this.millionCrowdRiver = spec.millionCrowdRiver ? createMillionCrowdRiver(spec.millionCrowdRiver) : null;

    this.scene.add(
      this.atmosphere.group,
      this.terrainAndSacred.group,
      this.water.group,
      this.castAndProps.group,
    );
    if (this.millionCrowdRiver) {
      this.scene.add(this.millionCrowdRiver.group);
    }

    this.applyActSnap(0, 0);
    this.bindEvents();
    this.installAuditBridge();
    this.startLoop();
  }

  private clonePalette(p: SpecialMoodPalette): SpecialMoodPalette {
    return {
      id: p.id,
      skyTop: p.skyTop.clone(),
      skyHorizon: p.skyHorizon.clone(),
      fog: p.fog.clone(),
      sun: p.sun.clone(),
      hemiSky: p.hemiSky.clone(),
      hemiGround: p.hemiGround.clone(),
      waterDeep: p.waterDeep.clone(),
      waterShallow: p.waterShallow.clone(),
      foam: p.foam.clone(),
      rock: p.rock.clone(),
      accent: p.accent.clone(),
    };
  }

  private getEffectiveTargets(act: SpecialActSpec, gestureProgress: number): SpecialWorldTargets {
    if (!act.interactiveDelta || gestureProgress <= 0.001) {
      return { ...act.world };
    }
    const out: SpecialWorldTargets = { ...act.world };
    const k = Math.max(0, Math.min(1, gestureProgress));
    (Object.keys(act.interactiveDelta) as Array<keyof SpecialWorldTargets>).forEach((key) => {
      const v = act.interactiveDelta?.[key];
      if (typeof v === 'number') {
        out[key] = THREE.MathUtils.lerp(act.world[key], v, k);
      }
    });
    return out;
  }

  public setAct(actIndex: number, resetGesture = true): void {
    const clamped = Math.max(0, Math.min(this.spec.acts.length - 1, actIndex));
    this.activeActIndex = clamped;
    if (resetGesture) this.gestureProgress = 0;
    const act = this.spec.acts[clamped];
    this.targetPalette.id = act.mood;
    const m = this.palettes[act.mood];
    lerpMoodPalette(this.targetPalette, m, m, 1);
    this.targetCamAzimuth = act.camera.azimuth;
    this.targetCamElevation = act.camera.elevation;
    this.targetCamDistance = act.camera.distance;
    this.targetCamFocus.set(...act.camera.target);
  }

  public setGestureProgress(progress: number): void {
    this.gestureProgress = Math.max(0, Math.min(1, progress));
  }

  public applyActSnap(actIndex: number, gestureProgress = 0): void {
    const clamped = Math.max(0, Math.min(this.spec.acts.length - 1, actIndex));
    this.activeActIndex = clamped;
    this.gestureProgress = Math.max(0, Math.min(1, gestureProgress));
    const act = this.spec.acts[clamped];
    const m = this.palettes[act.mood];
    lerpMoodPalette(this.currentPalette, m, m, 1);
    lerpMoodPalette(this.targetPalette, m, m, 1);
    this.worldState = this.getEffectiveTargets(act, this.gestureProgress);
    this.cameraAzimuth = act.camera.azimuth;
    this.cameraElevation = act.camera.elevation;
    this.cameraDistance = act.camera.distance;
    this.cameraTarget.set(...act.camera.target);
    this.targetCamAzimuth = this.cameraAzimuth;
    this.targetCamElevation = this.cameraElevation;
    this.targetCamDistance = this.cameraDistance;
    this.targetCamFocus.copy(this.cameraTarget);
    this.syncScene(0);
  }

  private syncScene(dt: number): void {
    const act = this.spec.acts[this.activeActIndex];
    const desired = this.getEffectiveTargets(act, this.gestureProgress);
    const lerpAlpha = dt <= 0 ? 1 : 1 - Math.exp(-dt * 4.5);

    (Object.keys(desired) as Array<keyof SpecialWorldTargets>).forEach((k) => {
      this.worldState[k] = THREE.MathUtils.lerp(this.worldState[k], desired[k], lerpAlpha);
    });
    lerpMoodPalette(this.currentPalette, this.currentPalette, this.targetPalette, lerpAlpha);

    this.cameraAzimuth = THREE.MathUtils.lerp(this.cameraAzimuth, this.targetCamAzimuth, lerpAlpha);
    this.cameraElevation = THREE.MathUtils.lerp(this.cameraElevation, this.targetCamElevation, lerpAlpha);
    this.cameraDistance = THREE.MathUtils.lerp(this.cameraDistance, this.targetCamDistance, lerpAlpha);
    this.cameraTarget.lerp(this.targetCamFocus, lerpAlpha);

    const cosEl = Math.cos(this.cameraElevation);
    this.camera.position.set(
      this.cameraTarget.x + Math.sin(this.cameraAzimuth) * cosEl * this.cameraDistance,
      this.cameraTarget.y + Math.sin(this.cameraElevation) * this.cameraDistance,
      this.cameraTarget.z + Math.cos(this.cameraAzimuth) * cosEl * this.cameraDistance,
    );
    this.camera.lookAt(this.cameraTarget);
    this.camera.updateMatrixWorld();

    // 太阳方位随 celestialHour 变化并守住曝光上限
    const hourAngle = ((this.worldState.celestialHour - 6) / 24) * Math.PI * 2;
    const sunElev = Math.max(0.22, Math.sin(hourAngle) * 0.85 + 0.35);
    const sunDir = new THREE.Vector3(
      Math.cos(hourAngle) * 0.65,
      sunElev,
      -0.45,
    ).normalize();

    this.sunLight.position.copy(sunDir).multiplyScalar(75).add(new THREE.Vector3(this.cameraTarget.x, 0, this.cameraTarget.z));
    this.sunLight.target.position.set(this.cameraTarget.x, 0, this.cameraTarget.z);
    this.sunLight.target.updateMatrixWorld();
    this.sunLight.color.copy(this.currentPalette.sun);
    const dayFactor = THREE.MathUtils.clamp(Math.sin(hourAngle) * 0.5 + 0.68, 0.45, 1.0);
    this.sunLight.intensity = Math.min(SPECIAL_LOOK_DEV_LOCK.maxDirectionalIntensity, 0.95 + dayFactor * 1.1);
    this.renderer.toneMappingExposure = THREE.MathUtils.clamp(
      0.96 + dayFactor * 0.16,
      SPECIAL_LOOK_DEV_LOCK.exposureMin,
      SPECIAL_LOOK_DEV_LOCK.exposureMax,
    );

    this.ambientLight.color.copy(this.currentPalette.hemiSky).lerp(this.currentPalette.foam, 0.25);
    this.ambientLight.intensity = 0.52 + (1 - dayFactor) * 0.22;
    this.hemiLight.color.copy(this.currentPalette.hemiSky);
    this.hemiLight.groundColor.copy(this.currentPalette.hemiGround);
    this.rimLight.color.copy(this.currentPalette.foam);
    this.fog.color.copy(this.currentPalette.fog);
    this.fog.density = 0.0018 + this.worldState.mistDensity * 0.0032;

    this.atmosphere.update({
      timeSec: this.elapsedSec,
      rainIntensity: this.worldState.rainIntensity,
      lightningIntensity: this.worldState.lightningIntensity,
      rainbowVisibility: this.worldState.rainbowVisibility,
      starsVisibility: this.worldState.starsVisibility,
      palette: this.currentPalette,
    });

    const pillarAnchor =
      this.spec.actPillarAnchors?.[this.activeActIndex] ?? this.spec.pillarAnchor ?? [0, 0, 0];

    this.terrainAndSacred.update({
      timeSec: this.elapsedSec,
      cloudPillar: this.worldState.cloudPillar,
      firePillar: this.worldState.firePillar,
      holyBeam: this.worldState.holyBeam,
      palette: this.currentPalette,
      pillarAnchor,
    });

    this.water.update({
      timeSec: this.elapsedSec,
      waterLevel: this.worldState.waterLevel,
      stormIntensity: this.worldState.stormIntensity,
      seaParting: this.worldState.seaParting,
      sunDir,
      palette: this.currentPalette,
      visible: this.worldState.waterLevel > -6.5,
    });

    const spriteTint = this.currentPalette.sun.clone().lerp(this.currentPalette.hemiSky, 0.5);
    const torchColor = this.currentPalette.accent.clone().lerp(this.currentPalette.sun, 0.45);
    const dustColor = this.currentPalette.rock.clone().lerp(this.currentPalette.foam, 0.48);

    this.castAndProps.update({
      actIndex: this.activeActIndex,
      timeSec: this.elapsedSec,
      celestialHour: this.worldState.celestialHour,
      waterLevel: this.worldState.waterLevel,
      stormIntensity: this.worldState.stormIntensity,
      seaParting: this.worldState.seaParting,
      getTerrainHeight: this.terrainAndSacred.getTerrainHeight,
      getWaterHeight: this.water.getSurfaceHeight,
      camera: this.camera,
      spriteTint,
      torchColor,
      dustColor,
    });

    this.millionCrowdRiver?.update({
      actIndex: this.activeActIndex,
      timeSec: this.elapsedSec,
      celestialHour: this.worldState.celestialHour,
      seaParting: this.worldState.seaParting,
      fogDensity: this.fog.density,
      camera: this.camera,
      palette: this.currentPalette,
      spriteTint,
      torchColor,
    });

    this.renderer.render(this.scene, this.camera);
  }

  public computeCurrentAudit(): ActAuditMetrics {
    const act = this.spec.acts[this.activeActIndex];
    const metrics = runActAudit({
      spec: this.spec,
      act,
      camera: this.camera,
      renderer: this.renderer,
      terrainMesh: this.terrainAndSacred.terrainMesh,
      entities: this.castAndProps.entities,
      loadErrors: [...this.castAndProps.loadErrors, ...(this.millionCrowdRiver?.loadErrors ?? [])],
      runtimeErrors: this.runtimeErrors,
      getTerrainHeight: this.terrainAndSacred.getTerrainHeight,
      getWaterHeight: this.water.getSurfaceHeight,
      pillarAnchor: this.spec.actPillarAnchors?.[this.activeActIndex] ?? this.spec.pillarAnchor ?? [0, 0, 0],
      worldState: {
        waterLevel: this.worldState.waterLevel,
        stormIntensity: this.worldState.stormIntensity,
        seaParting: this.worldState.seaParting,
        rainbowVisibility: this.worldState.rainbowVisibility,
        timeSec: this.elapsedSec,
        gestureProgress: this.gestureProgress,
      },
      viewportWidth: this.host.clientWidth || window.innerWidth,
      viewportHeight: this.host.clientHeight || window.innerHeight,
    });
    this.lastAudit = metrics;
    return metrics;
  }

  private installAuditBridge(): void {
    window.__specialAudit = {
      ready: false,
      chapterId: this.spec.id,
      getActCount: () => this.spec.acts.length,
      setActAndSettle: async (actIndex: number, gestureProgress = 0) => {
        await Promise.all([this.castAndProps.waitReady(), this.millionCrowdRiver?.waitReady()]);
        if (this.debugGroup) {
          this.scene.remove(this.debugGroup);
          this.debugGroup = null;
        }
        this.applyActSnap(actIndex, gestureProgress);
        this.onActSync?.(this.activeActIndex, this.gestureProgress);
        const metrics = this.computeCurrentAudit();
        this.onTelemetry?.({
          actIndex: this.activeActIndex,
          gestureProgress: this.gestureProgress,
          audit: metrics,
        });
        return metrics;
      },
      inspectCloseup: async (entityId: string) => {
        await this.castAndProps.waitReady();
        const ent = this.castAndProps.entities.get(entityId);
        if (!ent || !ent.visible) return { ok: false };
        const box = ent.getBox();
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const radius = Math.max(2.5, size.length() * 0.55);

        // 临时添加航向检验箭头（金色=模型车头方向，白色=实际行进向量），直到下次 setActAndSettle 清除
        if (this.debugGroup) {
          this.scene.remove(this.debugGroup);
        }
        const debugGroup = new THREE.Group();
        ent.object.updateMatrixWorld();
        const worldFwd = ent.localForward.clone().applyQuaternion(ent.object.quaternion).setY(0).normalize();
        const fwdArrow = new THREE.ArrowHelper(worldFwd, center, radius * 1.4, this.currentPalette.accent.getHex(), 0.7, 0.4);
        debugGroup.add(fwdArrow);
        let dot: number | undefined;
        if (ent.moveDir) {
          const mv = ent.moveDir.clone().setY(0).normalize();
          dot = Number(worldFwd.dot(mv).toFixed(3));
          const mvArrow = new THREE.ArrowHelper(mv, center.clone().add(new THREE.Vector3(0, 0.35, 0)), radius * 1.6, this.currentPalette.foam.getHex(), 0.7, 0.4);
          debugGroup.add(mvArrow);
        }
        this.debugGroup = debugGroup;
        this.scene.add(debugGroup);

        this.cameraTarget.copy(center);
        this.targetCamFocus.copy(center);
        this.cameraAzimuth = 0.65;
        this.targetCamAzimuth = 0.65;
        this.cameraElevation = 0.42;
        this.targetCamElevation = 0.42;
        this.cameraDistance = Math.min(28, Math.max(8.5, radius * 2.4));
        this.targetCamDistance = this.cameraDistance;
        this.syncScene(0);
        return { ok: true, dot };
      },
      inspectTopDown: async (actIndex: number) => {
        await this.castAndProps.waitReady();
        this.applyActSnap(actIndex, 1);
        this.cameraElevation = 1.42;
        this.targetCamElevation = 1.42;
        this.cameraAzimuth = -1.57;
        this.targetCamAzimuth = -1.57;
        this.cameraDistance = Math.max(78, this.cameraDistance * 1.45);
        this.targetCamDistance = this.cameraDistance;
        this.syncScene(0);
      },
      runFullAudit: async (): Promise<SpecialAuditReport> => {
        await Promise.all([this.castAndProps.waitReady(), this.millionCrowdRiver?.waitReady()]);
        const acts: ActAuditMetrics[] = [];
        for (let i = 0; i < this.spec.acts.length; i++) {
          const progress = this.spec.acts[i].interactiveDelta ? 1 : 0;
          this.applyActSnap(i, progress);
          acts.push(this.computeCurrentAudit());
        }
        const passedActs = acts.filter((a) => a.pass).length;
        return {
          chapterId: this.spec.id,
          title: this.spec.title,
          viewportWidth: this.host.clientWidth || window.innerWidth,
          viewportHeight: this.host.clientHeight || window.innerHeight,
          overallPass: passedActs === acts.length,
          passedActs,
          totalActs: acts.length,
          acts,
        };
      },
      getLastAudit: () => this.lastAudit,
    };
    void Promise.all([this.castAndProps.waitReady(), this.millionCrowdRiver?.waitReady()]).then(() => {
      if (window.__specialAudit && !this.disposed) {
        window.__specialAudit.ready = true;
      }
    });
  }

  public resize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.host.clientWidth || 390);
    const h = Math.max(1, this.host.clientHeight || 844);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.syncScene(0);
  }

  private readonly onResize = () => this.resize();

  private readonly onPointerDown = (e: PointerEvent) => {
    this.dragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private readonly onPointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.targetCamAzimuth -= dx * 0.0055;
    this.targetCamElevation = THREE.MathUtils.clamp(this.targetCamElevation + dy * 0.004, 0.08, 0.72);
  };

  private readonly onPointerUp = () => {
    this.dragging = false;
  };

  private readonly onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.targetCamDistance = THREE.MathUtils.clamp(this.targetCamDistance + e.deltaY * 0.025, 16, 72);
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('resize', this.onResize);
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
  }

  private startLoop(): void {
    let lastEmit = 0;
    const tick = (now: number) => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - this.prevNow) / 1000));
      this.prevNow = now;
      this.elapsedSec += dt;
      this.syncScene(dt);
      if (now - lastEmit > 280) {
        lastEmit = now;
        const metrics = this.computeCurrentAudit();
        this.onTelemetry?.({
          actIndex: this.activeActIndex,
          gestureProgress: this.gestureProgress,
          audit: metrics,
        });
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    const dom = this.renderer.domElement;
    window.removeEventListener('resize', this.onResize);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('wheel', this.onWheel);
    this.terrainAndSacred.dispose();
    this.water.dispose();
    this.atmosphere.dispose();
    this.castAndProps.dispose();
    this.millionCrowdRiver?.dispose();
    this.renderer.dispose();
    dom.remove();
    if (window.__specialAudit?.chapterId === this.spec.id) {
      delete window.__specialAudit;
    }
  }
}
