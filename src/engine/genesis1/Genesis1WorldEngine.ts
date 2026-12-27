/**
 * 《创世记》第 1 章 · 主交互三维世界引擎（Three.js WebGL2 + 半分辨率 HDR 辉光 + 手机多指手势）
 */

import * as THREE from 'three';
import { Genesis1SoundSynth } from '../../audio/genesis1SoundSynth';
import {
  GENESIS1_ACTS,
  GENESIS1_CAMERA_PRESETS,
  type Genesis1ActSpec,
  type Genesis1VistaId,
  getGenesis1ActByVerse,
} from '../../data/genesis1InteractiveSpec';
import { Genesis1InputController } from './Genesis1InputController';
import type { Genesis1EcosystemRuntime } from './Genesis1LivingEcosystem';
import {
  POST_BLOOM_COMPOSITE_FRAG,
  POST_BLOOM_EXTRACT_FRAG,
  POST_FULLSCREEN_VERT,
} from './genesis1Shaders';
import {
  buildGenesis1TerrainAndCosmos,
  type Genesis1CosmosStage,
  readGenesis1PaletteFromTokens,
} from './Genesis1TerrainAndCosmos';

export interface Genesis1Telemetry {
  actIndex: number;
  actCompleted: boolean;
  gestureProgress: number;
  celestialHour: number;
  soundEnabled: boolean;
  cameraModified: boolean;
}

export interface Genesis1EngineCallbacks {
  onTelemetryChange?: (telemetry: Genesis1Telemetry) => void;
  onMilestoneCompleted?: (act: Genesis1ActSpec) => void;
}

export class Genesis1WorldEngine {
  private readonly host: HTMLElement;
  private readonly callbacks: Genesis1EngineCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly sound = new Genesis1SoundSynth();
  private readonly input: Genesis1InputController;

  private readonly cosmosStage: Genesis1CosmosStage;
  private ecosystem: Genesis1EcosystemRuntime | null = null;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;

  private sceneRT: THREE.WebGLRenderTarget;
  private bloomRT: THREE.WebGLRenderTarget;
  private readonly postScene = new THREE.Scene();
  private readonly postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly extractMat: THREE.ShaderMaterial;
  private readonly compositeMat: THREE.ShaderMaterial;
  private readonly postQuad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  private state = {
    spirit: 1,
    firstLight: 0,
    dayNightSplit: 0,
    firmament: 0,
    waterDivide: 0,
    landElevation: 0,
    floraBloom: 0,
    cosmosLuminaries: 0,
    seaAndSkyLife: 0,
    landBeasts: 0,
    humanityHarmony: 0,
    celestialHour: 0,
  };
  private targetCelestialHour = 0;
  private userScrubbedHour = false;
  private autoCycleDayNight = false;

  private readonly completedActs = new Set<number>([0]);
  private activeAct: Genesis1ActSpec = GENESIS1_ACTS[0];
  private initialized = false;
  private gestureProgress = 1;
  private interactiveGateEnabled = false;

  private readonly floraOrigin = new THREE.Vector2(0, -8);
  private rippleCursor = 0;
  private visible = true;
  private disposed = false;
  private rafId = 0;
  private elapsedSec = 0;
  private prevNow = performance.now();
  private lastTelemetryEmitMs = 0;

  constructor(host: HTMLElement, initialVerse: number, callbacks: Genesis1EngineCallbacks = {}) {
    this.host = host;
    this.callbacks = callbacks;

    const isMobile = (typeof window !== 'undefined' && window.innerWidth <= 768) || navigator.maxTouchPoints > 1;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, host.clientWidth || 390);
    const h = Math.max(1, host.clientHeight || 844);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    host.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(45, w / h, 0.5, 1950);

    const palette = readGenesis1PaletteFromTokens();
    this.hemiLight = new THREE.HemisphereLight(palette.atmo, palette.rockDeep, 0.9);
    this.sunLight = new THREE.DirectionalLight(palette.sunCore, 1.55);
    this.sunLight.position.set(28, 36, -24);
    this.scene.add(this.hemiLight, this.sunLight);

    this.cosmosStage = buildGenesis1TerrainAndCosmos(palette, dpr, isMobile);
    this.scene.add(this.cosmosStage.root);

    void import('./Genesis1LivingEcosystem').then(({ buildGenesis1LivingEcosystem }) => {
      if (this.disposed) return;
      this.ecosystem = buildGenesis1LivingEcosystem(palette, isMobile);
      this.scene.add(this.ecosystem.root);
    });

    const rtType = this.renderer.capabilities.isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const rw = Math.max(2, Math.floor(w * dpr));
    const rh = Math.max(2, Math.floor(h * dpr));
    this.sceneRT = new THREE.WebGLRenderTarget(rw, rh, {
      type: rtType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
    });
    this.bloomRT = new THREE.WebGLRenderTarget(Math.max(2, rw >> 1), Math.max(2, rh >> 1), {
      type: rtType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
    });

    this.extractMat = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: this.sceneRT.texture },
        uTexelSize: { value: new THREE.Vector2(1 / rw, 1 / rh) },
      },
      vertexShader: POST_FULLSCREEN_VERT,
      fragmentShader: POST_BLOOM_EXTRACT_FRAG,
      depthTest: false,
      depthWrite: false,
    });
    this.compositeMat = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: this.sceneRT.texture },
        tBloom: { value: this.bloomRT.texture },
        uBloomTexel: { value: new THREE.Vector2(2 / rw, 2 / rh) },
        uBloomStrength: { value: 0.58 },
      },
      vertexShader: POST_FULLSCREEN_VERT,
      fragmentShader: POST_BLOOM_COMPOSITE_FRAG,
      depthTest: false,
      depthWrite: false,
    });
    this.postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.extractMat);
    this.postScene.add(this.postQuad);

    this.input = new Genesis1InputController(this.renderer.domElement, this.camera, {
      isVisible: () => this.visible && !this.disposed,
      onUnlockAudio: () => this.sound.unlock(),
      onWaterTouch: (pos, isInitial) => {
        this.pushWaterRipple(pos.x, pos.z, isInitial ? 0.95 : 0.72);
        this.sound.playWaterTouchPluck(pos.x / 35, pos.z / 35, isInitial ? 0.7 : 0.42);
        if (isInitial && this.activeAct.index === 4 && this.state.floraBloom < 0.22) {
          this.floraOrigin.set(pos.x, pos.z);
        }
      },
      onWaterTap: (pos, isDoubleTap) => {
        if (pos && this.state.seaAndSkyLife > 0.35) {
          this.ecosystem?.triggerWhaleBreach(pos.x, pos.z);
          this.sound.playWhaleBreach();
        }
        if (isDoubleTap) this.emitTelemetry(true);
      },
      onAdvanceGesture: (delta) => this.advanceGestureCharge(delta),
      onCameraModified: () => this.emitTelemetry(false),
      onResizeViewport: () => this.handleResize(),
    });

    this.setVerse(initialVerse, { autoCompleteGesture: true, instant: true });
    this.emitTelemetry(true);
    this.rafId = requestAnimationFrame(this.tick);
  }

  public setVisible(visible: boolean): void {
    if (this.visible === visible) return;
    this.visible = visible;
    if (visible) this.prevNow = performance.now();
  }

  public setVoiceSpeaking(speaking: boolean): void {
    this.sound.setVoiceSpeaking(speaking);
  }

  public toggleSound(): boolean {
    const next = !this.sound.isEnabled();
    this.sound.setEnabled(next);
    if (next) this.sound.unlock();
    this.emitTelemetry(true);
    return next;
  }

  public isSoundEnabled(): boolean {
    return this.sound.isEnabled();
  }

  public setInteractiveGateEnabled(enabled: boolean): void {
    this.interactiveGateEnabled = enabled;
    if (!enabled) {
      this.completedActs.add(this.activeAct.index);
      this.gestureProgress = 1;
      this.emitTelemetry(true);
    }
  }

  public setVerse(
    verse: number,
    options: { autoCompleteGesture?: boolean; instant?: boolean } = {},
  ): void {
    const nextAct = getGenesis1ActByVerse(verse);
    const actChanged = !this.initialized || nextAct.index !== this.activeAct.index;
    this.initialized = true;
    this.activeAct = nextAct;
    this.sound.setActIndex(nextAct.index);

    for (let i = 0; i < nextAct.index; i++) {
      this.completedActs.add(i);
    }

    if (options.autoCompleteGesture || !this.interactiveGateEnabled || nextAct.index === 0) {
      this.completedActs.add(nextAct.index);
      this.gestureProgress = 1;
    } else if (actChanged && !this.completedActs.has(nextAct.index)) {
      this.gestureProgress = 0;
    } else if (this.completedActs.has(nextAct.index)) {
      this.gestureProgress = 1;
    }

    if (actChanged) {
      this.userScrubbedHour = false;
      this.targetCelestialHour = nextAct.targets.defaultCelestialHour;
      this.input.applyPreset(nextAct.targets.camera, Boolean(options.instant));
      this.input.rig.cameraModified = false;
    }

    if (options.instant) {
      const eff = this.computeEffectiveTargets();
      this.state.spirit = eff.spirit;
      this.state.firstLight = eff.firstLight;
      this.state.dayNightSplit = eff.dayNightSplit;
      this.state.firmament = eff.firmament;
      this.state.waterDivide = eff.waterDivide;
      this.state.landElevation = eff.landElevation;
      this.state.floraBloom = eff.floraBloom;
      this.state.cosmosLuminaries = eff.cosmosLuminaries;
      this.state.seaAndSkyLife = eff.seaAndSkyLife;
      this.state.landBeasts = eff.landBeasts;
      this.state.humanityHarmony = eff.humanityHarmony;
      this.state.celestialHour = this.targetCelestialHour;
    }

    this.emitTelemetry(true);
  }

  public completeActiveCreationGesture(): void {
    if (this.completedActs.has(this.activeAct.index) && this.gestureProgress >= 1) return;
    this.completedActs.add(this.activeAct.index);
    this.gestureProgress = 1;
    this.sound.playCreationMilestone(this.activeAct.gestureKind);
    if (this.activeAct.index === 6) {
      this.ecosystem?.triggerWhaleBreach();
    }
    this.pushWaterRipple(0, 0, 1.35);
    this.callbacks.onMilestoneCompleted?.(this.activeAct);
    this.emitTelemetry(true);
  }

  public replayCurrentActGesture(): void {
    if (this.activeAct.index === 0) {
      this.pushWaterRipple(0, 0, 1.2);
      this.sound.playCreationMilestone('glide_spirit');
      return;
    }
    // 亲手重演：将当前幕受造状态归零，完整重看 6～8 秒从无到有的缓慢生长/破晓全过程
    this.completedActs.add(this.activeAct.index);
    this.gestureProgress = 1;
    const prev = GENESIS1_ACTS[Math.max(0, this.activeAct.index - 1)].targets;
    this.state.firstLight = prev.firstLight;
    this.state.dayNightSplit = prev.dayNightSplit;
    this.state.firmament = prev.firmament;
    this.state.waterDivide = prev.waterDivide;
    this.state.landElevation = prev.landElevation;
    this.state.floraBloom = prev.floraBloom;
    this.state.cosmosLuminaries = prev.cosmosLuminaries;
    this.state.seaAndSkyLife = prev.seaAndSkyLife;
    this.state.landBeasts = prev.landBeasts;
    this.state.humanityHarmony = prev.humanityHarmony;
    this.sound.playCreationMilestone(this.activeAct.gestureKind);
    this.emitTelemetry(true);
  }

  public setCelestialHour(hour: number): void {
    this.userScrubbedHour = true;
    this.autoCycleDayNight = false;
    this.targetCelestialHour = ((hour % 24) + 24) % 24;
    this.emitTelemetry(true);
  }

  public flyToVista(vistaId: Genesis1VistaId): void {
    const preset = GENESIS1_CAMERA_PRESETS[vistaId];
    if (!preset) return;
    this.input.applyPreset(preset, false);
    this.input.rig.cameraModified = vistaId !== 'overview';
    if (vistaId === 'whale_bay' && this.state.seaAndSkyLife > 0.3) {
      this.ecosystem?.triggerWhaleBreach(-14, 15);
      this.sound.playWhaleBreach();
    }
    this.emitTelemetry(true);
  }

  public resetCameraToActDefault(): void {
    this.input.applyPreset(this.activeAct.targets.camera, false);
    this.input.rig.cameraModified = false;
    this.emitTelemetry(true);
  }

  public triggerWhaleBreach(): void {
    if (this.state.seaAndSkyLife > 0.1) {
      this.ecosystem?.triggerWhaleBreach();
      this.sound.playWhaleBreach();
    }
  }

  public refreshThemePalette(): void {
    this.cosmosStage.updatePalette(readGenesis1PaletteFromTokens());
  }

  public renderAt(verse: number): void {
    this.setVerse(verse, { autoCompleteGesture: true, instant: true });
    this.elapsedSec = 8.4;
    this.stepSimulation(0.016);
    this.renderFrame();
  }

  private handleResize(): void {
    if (this.disposed) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, this.host.clientWidth || 390);
    const h = Math.max(1, this.host.clientHeight || 844);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);

    const rw = Math.max(2, Math.floor(w * dpr));
    const rh = Math.max(2, Math.floor(h * dpr));
    this.sceneRT.setSize(rw, rh);
    this.bloomRT.setSize(Math.max(2, rw >> 1), Math.max(2, rh >> 1));
    this.extractMat.uniforms.uTexelSize.value.set(1 / rw, 1 / rh);
    this.compositeMat.uniforms.uBloomTexel.value.set(2 / rw, 2 / rh);
  }

  private computeEffectiveTargets() {
    const cur = this.activeAct.targets;
    if (this.completedActs.has(this.activeAct.index) || this.activeAct.index === 0) {
      return cur;
    }
    const prev = GENESIS1_ACTS[Math.max(0, this.activeAct.index - 1)].targets;
    const p = Math.max(0, Math.min(1, this.gestureProgress * 0.55));
    const mix = (a: number, b: number) => a + (b - a) * p;
    return {
      spirit: mix(prev.spirit, cur.spirit),
      firstLight: mix(prev.firstLight, cur.firstLight),
      dayNightSplit: mix(prev.dayNightSplit, cur.dayNightSplit),
      firmament: mix(prev.firmament, cur.firmament),
      waterDivide: mix(prev.waterDivide, cur.waterDivide),
      landElevation: mix(prev.landElevation, cur.landElevation),
      floraBloom: mix(prev.floraBloom, cur.floraBloom),
      cosmosLuminaries: mix(prev.cosmosLuminaries, cur.cosmosLuminaries),
      defaultCelestialHour: cur.defaultCelestialHour,
      seaAndSkyLife: mix(prev.seaAndSkyLife, cur.seaAndSkyLife),
      landBeasts: mix(prev.landBeasts, cur.landBeasts),
      humanityHarmony: mix(prev.humanityHarmony, cur.humanityHarmony),
      camera: cur.camera,
    };
  }

  private pushWaterRipple(wx: number, wz: number, strength = 1.0): void {
    const ripples = this.cosmosStage.oceanMaterial.uniforms.uRipples.value as THREE.Vector4[];
    ripples[this.rippleCursor].set(wx, wz, this.elapsedSec, strength);
    this.rippleCursor = (this.rippleCursor + 1) % ripples.length;
  }

  private advanceGestureCharge(deltaCharge: number): void {
    if (this.completedActs.has(this.activeAct.index)) return;
    this.gestureProgress = Math.min(1, this.gestureProgress + deltaCharge);
    this.emitTelemetry(false);
    if (this.gestureProgress >= 0.995) {
      this.completeActiveCreationGesture();
    }
  }

  private tick = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.tick);
    if (!this.visible || document.hidden) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - this.prevNow) * 0.001));
    this.prevNow = now;
    this.elapsedSec += dt;

    this.stepSimulation(dt);
    this.renderFrame();
    this.emitTelemetry(false);
  };

  private stepSimulation(dt: number): void {
    if (this.input.isHolding && !this.completedActs.has(this.activeAct.index)) {
      this.advanceGestureCharge(dt * 0.78);
    }

    if (this.autoCycleDayNight && this.state.cosmosLuminaries > 0.25) {
      this.targetCelestialHour = (this.targetCelestialHour + dt * 0.85) % 24;
    } else if (!this.userScrubbedHour && this.state.cosmosLuminaries > 0.25) {
      this.targetCelestialHour = (this.targetCelestialHour + dt * 0.045) % 24;
    }

    const eff = this.computeEffectiveTargets();
    // 触摸按住时可轻柔加速生长节奏（1.45x），松手时保持从容舒缓的自然演进（5.5s ~ 8.0s 全程）
    const touchBoost = this.input.isHolding ? 1.45 : 1.0;
    const stepOrganic = (cur: number, tgt: number, forwardSec: number, reverseSec = 2.6): number => {
      const diff = tgt - cur;
      if (Math.abs(diff) < 0.0005) return tgt;
      const duration = (diff > 0 ? forwardSec : reverseSec) / touchBoost;
      // 柔和首尾缓冲 + 恒定中段推进速率，确保全程肉眼清晰可见慢慢生长、绝不瞬切！
      const distRatio = Math.min(1, Math.abs(diff));
      const softTail = 0.35 + 0.65 * Math.sin(Math.min(1, distRatio * 1.4) * Math.PI * 0.5);
      const step = (dt / duration) * softTail * 1.28;
      if (Math.abs(diff) <= step) return tgt;
      return cur + Math.sign(diff) * step;
    };

    // 严格受造因果衔接门控：从太初黑暗跨幕直跳时，先有光（太初圣光或日月天光）-> 裸岩山河隆起出水面 -> 再从裸岩慢慢长出青草森林！
    const hasLight = this.state.firstLight >= 0.42 || this.state.cosmosLuminaries >= 0.25;
    const firmamentTarget = eff.firmament > 0 && !hasLight && eff.cosmosLuminaries < 0.5 ? 0 : eff.firmament;
    const landTarget = eff.landElevation > 0 && !hasLight && eff.cosmosLuminaries < 0.5 ? 0 : eff.landElevation;
    const floraTarget = eff.floraBloom > 0 && this.state.landElevation < 0.78 ? 0 : eff.floraBloom;
    const beastsTarget = eff.landBeasts > 0 && this.state.floraBloom < 0.55 ? 0 : eff.landBeasts;
    const humanTarget = eff.humanityHarmony > 0 && this.state.floraBloom < 0.72 ? 0 : eff.humanityHarmony;

    this.state.spirit = stepOrganic(this.state.spirit, eff.spirit, 4.8, 3.4);
    this.state.firstLight = stepOrganic(this.state.firstLight, eff.firstLight, 6.8, 3.2);
    this.state.dayNightSplit = stepOrganic(this.state.dayNightSplit, eff.dayNightSplit, 7.2, 3.2);
    this.state.firmament = stepOrganic(this.state.firmament, firmamentTarget, 6.8, 3.2);
    this.state.waterDivide = stepOrganic(this.state.waterDivide, eff.waterDivide, 6.4, 3.2);
    this.state.landElevation = stepOrganic(this.state.landElevation, landTarget, 8.4, 3.6);
    this.state.floraBloom = stepOrganic(this.state.floraBloom, floraTarget, 10.6, 3.4);
    this.state.cosmosLuminaries = stepOrganic(this.state.cosmosLuminaries, eff.cosmosLuminaries, 6.8, 3.2);
    this.state.seaAndSkyLife = stepOrganic(this.state.seaAndSkyLife, eff.seaAndSkyLife, 6.4, 3.0);
    this.state.landBeasts = stepOrganic(this.state.landBeasts, beastsTarget, 6.4, 3.0);
    this.state.humanityHarmony = stepOrganic(this.state.humanityHarmony, humanTarget, 6.8, 3.0);

    let hDiff = this.targetCelestialHour - this.state.celestialHour;
    if (hDiff > 12) hDiff -= 24;
    if (hDiff < -12) hDiff += 24;
    this.state.celestialHour = ((this.state.celestialHour + hDiff * (1 - Math.exp(-dt * 4.5))) % 24 + 24) % 24;

    this.input.updateCamera(dt);

    const sunAngle = ((this.state.celestialHour - 6.0) / 24.0) * Math.PI * 2;
    const sunDir = new THREE.Vector3(
      Math.cos(sunAngle) * 0.88,
      Math.sin(sunAngle) * 0.78,
      -0.46 - Math.sin(sunAngle) * 0.25,
    ).normalize();
    const moonDir = sunDir.clone().multiplyScalar(-1);
    moonDir.y = Math.max(-0.4, -sunDir.y * 0.85 + 0.12);
    moonDir.normalize();

    const firstLightDir = new THREE.Vector3(-0.56, 0.48, -0.67).normalize();
    const t = this.elapsedSec;
    const cs = this.cosmosStage;
    const touchW = this.input.touchWorld;
    const touchStr = this.input.touchActiveStrength;

    cs.skyMaterial.uniforms.uTime.value = t;
    cs.skyMaterial.uniforms.uSpirit.value = this.state.spirit;
    cs.skyMaterial.uniforms.uFirstLight.value = this.state.firstLight;
    cs.skyMaterial.uniforms.uDayNightSplit.value = this.state.dayNightSplit;
    cs.skyMaterial.uniforms.uFirmament.value = this.state.firmament;
    cs.skyMaterial.uniforms.uCosmos.value = this.state.cosmosLuminaries;
    cs.skyMaterial.uniforms.uHarmony.value = this.state.humanityHarmony;
    cs.skyMaterial.uniforms.uLightDir.value.copy(firstLightDir);
    cs.skyMaterial.uniforms.uSunDir.value.copy(sunDir);
    cs.skyMaterial.uniforms.uMoonDir.value.copy(moonDir);

    const spiritLocusX = touchW && touchStr > 0.1
      ? THREE.MathUtils.lerp(Math.sin(t * 0.32) * 24, touchW.x, touchStr)
      : Math.sin(t * 0.32) * 24;
    const spiritLocusZ = touchW && touchStr > 0.1
      ? THREE.MathUtils.lerp(18 + Math.cos(t * 0.26) * 18, touchW.z, touchStr)
      : 18 + Math.cos(t * 0.26) * 18;

    cs.oceanMaterial.uniforms.uTime.value = t;
    cs.oceanMaterial.uniforms.uSpirit.value = this.state.spirit;
    cs.oceanMaterial.uniforms.uFirstLight.value = this.state.firstLight;
    cs.oceanMaterial.uniforms.uDayNightSplit.value = this.state.dayNightSplit;
    cs.oceanMaterial.uniforms.uFirmament.value = this.state.firmament;
    cs.oceanMaterial.uniforms.uLandProgress.value = this.state.landElevation;
    cs.oceanMaterial.uniforms.uCosmos.value = this.state.cosmosLuminaries;
    cs.oceanMaterial.uniforms.uHarmony.value = this.state.humanityHarmony;
    cs.oceanMaterial.uniforms.uSpiritLocus.value.set(spiritLocusX, 1.2, spiritLocusZ);
    cs.oceanMaterial.uniforms.uLightDir.value.copy(firstLightDir);
    cs.oceanMaterial.uniforms.uSunDir.value.copy(sunDir);
    cs.oceanMaterial.uniforms.uMoonDir.value.copy(moonDir);

    cs.terrainMaterial.uniforms.uTime.value = t;
    cs.terrainMaterial.uniforms.uLandProgress.value = this.state.landElevation;
    cs.terrainMaterial.uniforms.uFloraProgress.value = this.state.floraBloom;
    cs.terrainMaterial.uniforms.uFloraOrigin.value.copy(this.floraOrigin);
    cs.terrainMaterial.uniforms.uCosmos.value = this.state.cosmosLuminaries;
    cs.terrainMaterial.uniforms.uHarmony.value = this.state.humanityHarmony;
    cs.terrainMaterial.uniforms.uLightDir.value.copy(firstLightDir);
    cs.terrainMaterial.uniforms.uSunDir.value.copy(sunDir);
    cs.terrainMaterial.uniforms.uMoonDir.value.copy(moonDir);
    cs.terrainMesh.visible = this.state.landElevation > 0.005;

    const sunUpFactor = this.state.cosmosLuminaries > 0.02
      ? THREE.MathUtils.smoothstep(sunDir.y, -0.14, 0.22)
      : Math.max(0.25, this.state.firstLight);
    const twilightWarmth = this.state.cosmosLuminaries > 0.02 ? Math.exp(-Math.pow((sunDir.y - 0.05) * 5.0, 2)) : 0.2;

    for (let i = 0; i < cs.valleyCloudMaterials.length; i++) {
      const vm = cs.valleyCloudMaterials[i];
      vm.uniforms.uTime.value = t + i * 19.0;
      vm.uniforms.uOpacity.value = Math.max(0, (this.state.landElevation - 0.4) / 0.6) * (0.25 + 0.75 * sunUpFactor);
      vm.uniforms.uWarmth.value = twilightWarmth + this.state.humanityHarmony * 0.35;
    }

    cs.spiritGroup.visible = this.state.spirit > 0.006;
    if (cs.spiritGroup.visible) {
      for (const sm of cs.spiritMaterials) {
        sm.uniforms.uTime.value = t;
        sm.uniforms.uSpirit.value = this.state.spirit;
        if (touchW) sm.uniforms.uTouchWorld.value.copy(touchW);
        sm.uniforms.uTouchActive.value = touchStr;
      }
      cs.spiritParticles.material.opacity =
        this.state.spirit * (1 - Math.min(1, this.state.firstLight * 0.78)) * 0.24;
      cs.spiritParticles.rotation.y = t * 0.05;
    }

    const firstLightVis = this.state.firstLight * (1 - this.state.cosmosLuminaries * 0.96);
    cs.firstLightGroup.visible = firstLightVis > 0.006;
    if (cs.firstLightGroup.visible) {
      cs.firstLightCoreMat.uniforms.uTime.value = t;
      cs.firstLightCoreMat.uniforms.uIntensity.value = firstLightVis;
      cs.firstLightGroup.children[0].quaternion.copy(this.camera.quaternion);
      for (const rm of cs.godRayMaterials) {
        rm.uniforms.uTime.value = t;
        rm.uniforms.uIntensity.value = firstLightVis;
      }
    }

    cs.waterDividePoints.visible = this.state.waterDivide > 0.01;
    if (cs.waterDividePoints.visible) {
      cs.waterDividePoints.material.opacity = this.state.waterDivide * 0.68;
      const wdAttr = cs.waterDividePoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < wdAttr.count; i++) {
        let wy = wdAttr.getY(i) + dt * 2.2;
        if (wy > 34) wy = 0.2;
        wdAttr.setY(i, wy);
      }
      wdAttr.needsUpdate = true;
    }

    cs.starsMaterial.uniforms.uTime.value = t;
    cs.starsMaterial.uniforms.uCosmos.value = this.state.cosmosLuminaries;
    cs.starsMaterial.uniforms.uNightVisibility.value = 1.0 - sunUpFactor * 0.82;

    cs.astrolabeGroup.visible = this.state.cosmosLuminaries > 0.02;
    if (cs.astrolabeGroup.visible) {
      cs.astrolabeGroup.rotation.y = t * 0.018;
      for (const child of cs.astrolabeGroup.children) {
        const mesh = child as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
        mesh.material.opacity = this.state.cosmosLuminaries * (0.12 + (1 - sunUpFactor) * 0.18);
      }
    }

    cs.sunMesh.visible = this.state.cosmosLuminaries > 0.01 && sunDir.y > -0.22;
    if (cs.sunMesh.visible) {
      cs.sunMesh.position.copy(sunDir).multiplyScalar(680);
      cs.sunMesh.quaternion.copy(this.camera.quaternion);
      cs.sunMaterial.uniforms.uTime.value = t;
      cs.sunMaterial.uniforms.uIntensity.value =
        this.state.cosmosLuminaries * THREE.MathUtils.smoothstep(sunDir.y, -0.22, 0.04);
    }

    cs.moonMesh.visible = this.state.cosmosLuminaries > 0.01 && moonDir.y > -0.18;
    if (cs.moonMesh.visible) {
      cs.moonMesh.position.copy(moonDir).multiplyScalar(645);
      cs.moonMesh.rotation.y = t * 0.08;
      cs.moonMesh.material.opacity =
        this.state.cosmosLuminaries * THREE.MathUtils.smoothstep(moonDir.y, -0.16, 0.08) * (1 - sunUpFactor * 0.65);
    }

    const activeL = this.state.cosmosLuminaries > 0.05 ? sunDir : firstLightDir;
    this.sunLight.position.copy(activeL).multiplyScalar(280);
    this.sunLight.intensity = 0.35 + 1.45 * sunUpFactor;
    this.hemiLight.intensity = 0.25 + 0.85 * Math.max(sunUpFactor, this.state.firmament * 0.5);

    this.ecosystem?.update({
      time: t,
      dt,
      landProgress: this.state.landElevation,
      floraProgress: this.state.floraBloom,
      floraOrigin: this.floraOrigin,
      seaSkyProgress: this.state.seaAndSkyLife,
      beastsProgress: this.state.landBeasts,
      humanityProgress: this.state.humanityHarmony,
      sunUpFactor,
      cameraYaw: this.input.rig.azimuth,
      touchWorld: touchStr > 0.08 ? touchW : null,
      onSplashRipple: (rx, rz, str) => this.pushWaterRipple(rx, rz, str),
    });
  }

  private renderFrame(): void {
    this.renderer.setRenderTarget(this.sceneRT);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);

    this.postQuad.material = this.extractMat;
    this.renderer.setRenderTarget(this.bloomRT);
    this.renderer.render(this.postScene, this.postCam);

    this.compositeMat.uniforms.uBloomStrength.value =
      0.52 + this.state.firstLight * 0.16 + this.state.humanityHarmony * 0.14;
    this.postQuad.material = this.compositeMat;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCam);
  }

  private emitTelemetry(force: boolean): void {
    if (!this.callbacks.onTelemetryChange) return;
    const now = performance.now();
    if (!force && now - this.lastTelemetryEmitMs < 110) return;
    this.lastTelemetryEmitMs = now;
    this.callbacks.onTelemetryChange({
      actIndex: this.activeAct.index,
      actCompleted: this.completedActs.has(this.activeAct.index),
      gestureProgress: this.completedActs.has(this.activeAct.index) ? 1 : this.gestureProgress,
      celestialHour: this.state.celestialHour,
      soundEnabled: this.sound.isEnabled(),
      cameraModified: this.input.rig.cameraModified,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.input.dispose();
    this.sound.dispose();
    this.cosmosStage.dispose();
    this.ecosystem?.dispose();
    this.sceneRT.dispose();
    this.bloomRT.dispose();
    this.extractMat.dispose();
    this.compositeMat.dispose();
    this.postQuad.geometry.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.host) {
      this.host.removeChild(this.renderer.domElement);
    }
  }
}
