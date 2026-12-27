/**
 * 章节 2.5D 纸片场景渲染器（全书资产架构样板，创 18）。
 * 场景描述（文字 + 元素 + 镜头）-> 自动排布 -> 每个元素一个 InstancedMesh（同类一次绘制）
 * -> 先画模糊色块、清晰图到了淡入 -> 镜头正对的先加载，周围的后补。
 */
import * as THREE from 'three';
import type { AssetTier, ChapterSceneSpec, SceneElement } from '../../data/assetLibrary/types';
import { layoutElements, type PlacedInstance } from './autoLayout';
import { AssetStreamer } from './AssetStreamer';
import { scaleInstanceCount, type QualityTier } from './deviceQuality';
import { recordChapterPerf } from './perfTelemetry';

export interface SceneMetrics {
  format: string;
  quality: QualityTier;
  firstFrameMs: number;
  shotReadyMs: number;
  allReadyMs: number;
  downloadedBytes: number;
  gpuBytes: number;
  drawCalls: number;
  requests: number;
}

interface ElementRuntime {
  el: SceneElement;
  mesh: THREE.InstancedMesh;
  mat: THREE.MeshBasicMaterial;
  spots: PlacedInstance[];
  height: number;
  tier: AssetTier | 'atlas' | 'ph';
  fadeFrom: number;
}

const FADE_MS = 320;

function cssColor(name: string): THREE.Color {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return new THREE.Color(v || 'white');
}

export class ChapterSceneRenderer {
  readonly metrics: SceneMetrics;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly runtimes = new Map<string, ElementRuntime>();
  private readonly camTarget = new THREE.Vector3();
  private readonly camPos = new THREE.Vector3();
  private readonly lookAt = new THREE.Vector3();
  private readonly t0 = performance.now();
  private raf = 0;
  private disposed = false;
  readonly streamer: AssetStreamer;
  /** 场景描述里引用、资产库还没有的编号 */
  readonly missing: string[] = [];

  constructor(
    private readonly host: HTMLElement,
    private readonly spec: ChapterSceneSpec,
    catalog: ConstructorParameters<typeof AssetStreamer>[0],
    format: 'webp' | 'ktx2',
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
    this.streamer = new AssetStreamer(catalog, format, this.renderer);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.streamer.quality.maxPixelRatio));
    this.metrics = {
      format,
      quality: this.streamer.quality.tier,
      firstFrameMs: 0, shotReadyMs: 0, allReadyMs: 0,
      downloadedBytes: 0, gpuBytes: 0, drawCalls: 0, requests: 0,
    };
    this.buildWorld();
    this.resize();
    window.addEventListener('resize', this.resize);
    this.setShot(spec.shots[0].id, true);
    this.loadAll();
    this.raf = requestAnimationFrame(this.frame);
  }

  private buildWorld(): void {
    this.scene.background = cssColor('--world-sky-horizon');
    this.scene.fog = new THREE.Fog(cssColor('--world-fog'), 14, 40);
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(60, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: cssColor('--world-rock-sand') }),
    );
    this.scene.add(ground);
    const scaledElements = this.spec.elements.map((el) => ({
      ...el,
      count: scaleInstanceCount(el.count ?? 1, this.streamer.quality.instanceScale),
    }));
    const layout = layoutElements(scaledElements);
    for (const el of scaledElements) {
      // 资产库还没有的（草稿章大多如此）先跳过，记进 missing，不报错
      if (!this.streamer.resolve(el.asset)) {
        this.missing.push(el.asset);
        continue;
      }
      const a = this.streamer.asset(el.asset);
      const spots = layout.get(el.id) ?? [];
      const height = a.sizeM * 1.6;
      const geo = new THREE.PlaneGeometry(height * a.aspect, height).translate(0, height / 2, 0);
      const mat = new THREE.MeshBasicMaterial({
        map: this.streamer.placeholder(el.asset),
        transparent: true,
        alphaTest: 0.04,
        opacity: 0.9,
        side: THREE.DoubleSide,
        forceSinglePass: true,
      });
      const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.runtimes.set(el.id, { el, mesh, mat, spots, height, tier: 'ph', fadeFrom: 0 });
    }
  }

  /** 镜头正对的元素先加载近档；周围的随后补中档；远处成群的用远景图集 */
  private loadAll(): void {
    const focus = new Set(this.spec.shots[0].focus);
    const first: Promise<unknown>[] = [];
    const rest: Promise<unknown>[] = [];
    for (const rt of this.runtimes.values()) {
      if (rt.el.anchor === 'far') {
        rest.push(this.upgrade(rt, 'far', 20)); // 远档单图 2-5KB；整张远景图集留给大地图远景合批（D-326 第 7 条）
      } else if (focus.has(rt.el.id)) {
        first.push(this.upgrade(rt, 'near', 0));
      } else {
        rest.push(this.upgrade(rt, 'mid', 10));
      }
    }
    void Promise.all(first).then(() => {
      this.metrics.shotReadyMs = Math.round(performance.now() - this.t0);
    });
    void Promise.all([...first, ...rest]).then(() => {
      if (this.disposed) return;
      this.metrics.allReadyMs = Math.round(performance.now() - this.t0);
      recordChapterPerf({
        key: `${this.spec.book}:${this.spec.chapter}`,
        book: this.spec.book,
        chapter: this.spec.chapter,
        source: 'sandbox',
        format: this.streamer.format,
        quality: this.streamer.quality.tier,
        firstFrameMs: this.metrics.firstFrameMs,
        shotReadyMs: this.metrics.shotReadyMs,
        allReadyMs: this.metrics.allReadyMs,
        downloadedBytes: this.streamer.stats.downloadedBytes,
        gpuBytes: this.streamer.stats.gpuBytes,
        drawCalls: this.renderer.info.render.calls,
        requests: this.streamer.stats.requests,
      });
    });
  }

  private upgrade(rt: ElementRuntime, tier: AssetTier | 'atlas', priority: number): Promise<void> {
    const order = { ph: 0, atlas: 1, far: 1, mid: 2, near: 3 } as const;
    if (order[tier] <= order[rt.tier]) return Promise.resolve();
    const p = tier === 'atlas' ? this.streamer.atlasFrame(rt.el.asset, priority) : this.streamer.load(rt.el.asset, tier, priority);
    return p.then((tex) => {
      if (this.disposed || order[tier] <= order[rt.tier]) return;
      const wasPh = rt.tier === 'ph';
      rt.tier = tier;
      rt.mat.map = tex;
      rt.mat.needsUpdate = true;
      if (wasPh) rt.fadeFrom = performance.now();
    });
  }

  setShot(shotId: string, instant = false): void {
    const shot = this.spec.shots.find((s) => s.id === shotId);
    if (!shot) return;
    const box = new THREE.Box3();
    for (const id of shot.focus) {
      const rt = this.runtimes.get(id);
      rt?.spots.forEach((s) => box.expandByPoint(new THREE.Vector3(s.x, 0, s.z)).expandByPoint(new THREE.Vector3(s.x, rt.height, s.z)));
      if (rt && rt.el.anchor !== 'far') void this.upgrade(rt, 'near', 0);
    }
    if (box.isEmpty()) box.setFromCenterAndSize(new THREE.Vector3(0, 1, -1), new THREE.Vector3(8, 2, 6));
    const c = box.getCenter(new THREE.Vector3());
    const r = Math.max(2.5, box.getSize(new THREE.Vector3()).length() * 0.75);
    this.camTarget.copy(c);
    this.camPos.set(c.x + r * 0.15, c.y + r * 0.55, c.z + r * 1.35);
    if (instant) {
      this.camera.position.copy(this.camPos);
      this.lookAt.copy(c);
    }
  }

  private frame = (): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.frame);
    this.camera.position.lerp(this.camPos, 0.06);
    this.lookAt.lerp(this.camTarget, 0.06);
    this.camera.lookAt(this.lookAt);
    const now = performance.now();
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    for (const rt of this.runtimes.values()) {
      rt.spots.forEach((s, i) => {
        const yaw = Math.atan2(this.camera.position.x - s.x, this.camera.position.z - s.z);
        q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
        rt.mesh.setMatrixAt(i, m.compose(new THREE.Vector3(s.x, 0, s.z), q, one));
      });
      rt.mesh.instanceMatrix.needsUpdate = true;
      if (rt.fadeFrom) {
        const k = Math.min(1, (now - rt.fadeFrom) / FADE_MS);
        rt.mat.opacity = 0.45 + 0.55 * k;
        if (k >= 1) rt.fadeFrom = 0;
      }
    }
    this.renderer.render(this.scene, this.camera);
    if (!this.metrics.firstFrameMs) this.metrics.firstFrameMs = Math.round(now - this.t0);
    const s = this.streamer.stats;
    Object.assign(this.metrics, {
      drawCalls: this.renderer.info.render.calls,
      downloadedBytes: s.downloadedBytes,
      gpuBytes: s.gpuBytes,
      requests: s.requests,
    });
  };

  private resize = (): void => {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.resize);
    this.streamer.dispose();
    this.runtimes.forEach((rt) => {
      rt.mesh.geometry.dispose();
      rt.mat.dispose();
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
