/**
 * 太空段月球、太阳、八大行星的真实贴图（事项 243 · T2；按需下载的飞行包里，主场景包不引）。
 *
 * 做法：不动主场景包里现成的球体和着色器，进太空后在这里给它们的着色器打一小段补丁——
 * 把程序画的底色换成等距圆柱贴图的颜色，晨昏线、大气边光、选中光晕、日冕日珥、土星环影子这些程序效果都照旧。
 * 太阳原来就留了贴图的位置（光球），直接换图。土星环用带透明的一维径向环贴图。
 * 月球：贴图中心是 0 度经度（面向地球的一面），所以每帧把月球转到「近面朝地球」。
 *
 * 分级（升降规则在 data/cosmicJourney/textureTier.ts）：进太空各取 1K；镜头靠近哪一颗，那一颗升到这台设备能用的最高档
 * （手机 2K，月球与金星桌面且网络好才 4K），同一时间只有一颗是高档，别的退回 1K；离开太空全部释放。
 * 省流量模式只用 1K、不升档。取不到、离线、总开关关、?cosmosreal=0、出错：悄悄退回程序画法（太阳退回程序米粒），不黑屏。
 * 共用 cosmosTexturesPack.ts 取清单与图片，不另写一套。
 */
import * as THREE from 'three';
import { BODY_LOAD_FROM, bodyTexturesWanted, pickNearBody, type NearCandidate } from '../../data/cosmicJourney/textureTier';
import { cosmosIsPhoneClass, cosmosTierFiles, loadCosmosImage, loadCosmosTextures, type CosmosTextureFile } from './cosmosTexturesPack';
import type { PlanetEntry, SolarRenderer } from './SolarRenderer';

type Mat = THREE.ShaderMaterial;
type SphereMesh = THREE.Mesh<THREE.SphereGeometry, Mat>;
type BodyKind = 'sun' | 'planet' | 'moon';

interface Body {
  id: string;
  kind: BodyKind;
  mesh: SphereMesh;
  files: CosmosTextureFile[];
  lo: THREE.Texture | null;
  hi: THREE.Texture | null;
  /** 高档那张正在下载 */
  hiLoading: boolean;
  /** 土星：环 */
  ring?: THREE.Mesh<THREE.RingGeometry, Mat>;
  ringTex?: THREE.Texture | null;
}

type State = 'idle' | 'loading' | 'ready' | 'off';
const NEAR_CHECK_SEC = 0.25;
const APPLY_PER_FRAME = 2;

const DECLS = 'uniform sampler2D uRealMap;\nuniform float uRealMix;\n';

/** 把贴图颜色换进行星底色（行星着色器输出不做色彩空间转换，底色是屏幕色，所以用 linearToOutputTexel 转回去） */
function patchPlanet(m: Mat): void {
  if (m.userData.realPatched) return;
  m.userData.realPatched = true;
  m.uniforms.uRealMap = { value: null };
  m.uniforms.uRealMix = { value: 0 };
  m.vertexShader = m.vertexShader.replace('void main() {', 'varying vec2 vRealUv;\nvoid main() {\n  vRealUv = uv;');
  m.fragmentShader = m.fragmentShader
    .replace('uniform vec3 uCorona;', `uniform vec3 uCorona;\n${DECLS}varying vec2 vRealUv;`)
    .replace(
      'vec3 L = normalize(uSunWorldPos - vWorldPos);',
      'if (uRealMix > 0.5) albedo = linearToOutputTexel(vec4(texture2D(uRealMap, vRealUv).rgb, 1.0)).rgb;\n          vec3 L = normalize(uSunWorldPos - vWorldPos);',
    );
  m.needsUpdate = true;
}

/** 太阳：原来的着色器只拿贴图的亮度微调，真实光球的颜色与米粒、黑子看不出来；有贴图时把贴图颜色混进去（中心偏亮、边缘昏暗照旧） */
function patchSun(m: Mat): void {
  if (m.userData.realPatched) return;
  m.userData.realPatched = true;
  m.fragmentShader = m.fragmentShader.replace(
    'vec3 photosphere = baseBlackbody * granDetail;',
    `vec3 photosphere = baseBlackbody * granDetail;
          if (uHasTex > 0.5) {
            vec3 realSun = texCol * mix(1.2, 2.0, smoothstep(0.2, 0.95, limbDarkening));
            photosphere = mix(photosphere, realSun, 0.5);
          }`,
  );
  m.needsUpdate = true;
}

/** 月球着色器本身在线性空间里算光、最后统一转色，贴图直接取线性值 */
function patchMoon(m: Mat): void {
  if (m.userData.realPatched) return;
  m.userData.realPatched = true;
  m.uniforms.uRealMap = { value: null };
  m.uniforms.uRealMix = { value: 0 };
  m.vertexShader = m.vertexShader.replace('void main() {', 'varying vec2 vRealUv;\nvoid main() {\n  vRealUv = uv;');
  m.fragmentShader = m.fragmentShader
    .replace('void main() {', `${DECLS}varying vec2 vRealUv;\nvoid main() {`)
    .replace('albedo += craters;', 'albedo += craters;\n          if (uRealMix > 0.5) albedo = texture2D(uRealMap, vRealUv).rgb;');
  m.needsUpdate = true;
}

/** 土星环：t 是从内缘到外缘的位置，横向取环贴图的颜色与透明度，影子照旧 */
function patchRing(m: Mat): void {
  if (m.userData.realPatched) return;
  m.userData.realPatched = true;
  m.uniforms.uRealMap = { value: null };
  m.uniforms.uRealMix = { value: 0 };
  m.fragmentShader = m.fragmentShader
    .replace('uniform vec3 uGoldTone;', `uniform vec3 uGoldTone;\n${DECLS}`)
    .replace('if (density < 0.01) discard;', 'vec4 rt = texture2D(uRealMap, vec2(t, 0.5));\n          if (uRealMix > 0.5) density = rt.a;\n          if (density < 0.01) discard;')
    .replace(
      'gl_FragColor = vec4(ringCol * shadowFactor, density * uOpacity);',
      'if (uRealMix > 0.5) ringCol = linearToOutputTexel(vec4(rt.rgb * 1.3, 1.0)).rgb;\n          gl_FragColor = vec4(ringCol * shadowFactor, density * uOpacity);',
    );
  m.needsUpdate = true;
}

export class RealBodyTextures {
  /** 现在有几颗在用真实贴图、哪一颗是高档（页面里读数，验收时用） */
  public readonly stats = { state: 'idle' as State, lo: 0, hiId: '' as string, hiPx: 0, gl: 0 };

  constructor() {
    // 页面里读数用（验收时看升降档、释放）；只是一个小对象，没有别的作用
    if (typeof window !== 'undefined') (window as unknown as { __cosmosBodies?: unknown }).__cosmosBodies = this.stats;
  }
  private state: State = 'idle';
  private epoch = 0;
  private bodies: Body[] = [];
  private maxTex = 2048;
  private aniso = 2;
  private hiId: string | null = null;
  private nearClock = 0;
  private readonly pending: Array<() => void> = [];
  private readonly tmp = new THREE.Vector3();
  private readonly cand: NearCandidate[] = [];

  public update(renderer: THREE.WebGLRenderer, camera: THREE.Camera, solar: SolarRenderer, moon: SphereMesh | null, level: number, dtSec: number): void {
    try {
      this.stats.gl = renderer.info.memory.textures;
      const held = this.state === 'loading' || this.state === 'ready';
      if (!bodyTexturesWanted(level, held)) {
        if (this.state !== 'idle') this.release();
        return;
      }
      if (this.state === 'idle') {
        if (level > BODY_LOAD_FROM) {
          this.maxTex = renderer.capabilities.maxTextureSize;
          this.aniso = Math.min(cosmosIsPhoneClass() ? 2 : 4, renderer.capabilities.getMaxAnisotropy());
          void this.start(solar, moon);
        }
        return;
      }
      if (this.state !== 'ready') return;
      for (let i = 0; i < APPLY_PER_FRAME && this.pending.length; i++) this.pending.shift()!();
      this.faceEarth(moon);
      this.nearClock += dtSec;
      if (this.nearClock >= NEAR_CHECK_SEC) {
        this.nearClock = 0;
        this.retier(camera);
      }
    } catch {
      this.fallBack();
    }
  }

  private collect(solar: SolarRenderer, moon: SphereMesh | null): Body[] {
    const out: Body[] = [{ id: 'sun', kind: 'sun', mesh: solar.sunMesh, files: [], lo: null, hi: null, hiLoading: false }];
    for (const p of solar.planets as PlanetEntry[]) {
      if (p.spec.id === 'earth') continue;
      const b: Body = { id: p.spec.id, kind: 'planet', mesh: p.bodyMesh, files: [], lo: null, hi: null, hiLoading: false };
      if (p.spec.id === 'saturn' && p.ringMesh) {
        b.ring = p.ringMesh;
        b.ringTex = null;
      }
      out.push(b);
    }
    if (moon) out.push({ id: 'moon', kind: 'moon', mesh: moon, files: [], lo: null, hi: null, hiLoading: false });
    return out;
  }

  private async start(solar: SolarRenderer, moon: SphereMesh | null): Promise<void> {
    this.state = 'loading';
    this.stats.state = 'loading';
    const epoch = ++this.epoch;
    try {
      const doc = await loadCosmosTextures();
      if (epoch !== this.epoch) return;
      const bodies = this.collect(solar, moon);
      let any = false;
      for (const b of bodies) {
        b.files = cosmosTierFiles(doc, b.id, this.maxTex);
        if (b.files.length) any = true;
      }
      if (!any) {
        this.state = 'off';
        this.stats.state = 'off';
        return;
      }
      this.bodies = bodies;
      this.state = 'ready';
      this.stats.state = 'ready';
      for (const b of bodies) {
        if (!b.files.length) continue;
        // 先 1K；各自到了各自上，一颗失败不影响别的颗
        loadCosmosImage(b.files[0].url).then(
          (img) => this.queue(epoch, () => this.setLo(b, this.makeTexture(img, b.kind === 'sun' || b.kind === 'moon' || b.kind === 'planet'))),
          () => undefined,
        );
        if (b.ring) {
          const rf = cosmosTierFiles(doc, 'saturn-ring', this.maxTex);
          if (rf.length) {
            const top = rf[rf.length - 1];
            loadCosmosImage(top.url).then(
              (img) => this.queue(epoch, () => this.setRing(b, this.makeTexture(img, false))),
              () => undefined,
            );
          }
        }
      }
    } catch {
      if (epoch === this.epoch) this.fallBack();
    }
  }

  private queue(epoch: number, job: () => void): void {
    if (epoch !== this.epoch) return;
    this.pending.push(() => {
      if (epoch === this.epoch) job();
    });
  }

  private makeTexture(img: HTMLImageElement, wrapU: boolean): THREE.Texture {
    const t = new THREE.Texture(img);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = wrapU ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = this.aniso;
    t.needsUpdate = true;
    return t;
  }

  /** 把一张贴图接到天体的材质上（null = 退回程序画法） */
  private show(b: Body, tex: THREE.Texture | null): void {
    const m = b.mesh.material;
    if (b.kind === 'sun') {
      if (tex) patchSun(m);
      m.uniforms.uPhotosphereTex.value = tex;
      m.uniforms.uHasTex.value = tex ? 1 : 0;
      return;
    }
    if (tex) (b.kind === 'moon' ? patchMoon : patchPlanet)(m);
    if (m.uniforms.uRealMap) {
      m.uniforms.uRealMap.value = tex;
      m.uniforms.uRealMix.value = tex ? 1 : 0;
    }
  }

  private setLo(b: Body, tex: THREE.Texture): void {
    b.lo?.dispose();
    b.lo = tex;
    if (!b.hi) this.show(b, tex);
    this.stats.lo = this.bodies.filter((x) => x.lo).length;
    this.mark(true);
  }

  private setRing(b: Body, tex: THREE.Texture): void {
    if (!b.ring) return;
    b.ringTex?.dispose();
    b.ringTex = tex;
    patchRing(b.ring.material);
    b.ring.material.uniforms.uRealMap.value = tex;
    b.ring.material.uniforms.uRealMix.value = 1;
  }

  /** 月球近面朝地球：贴图中心（u = 0.5）在球的 +x 方向，月球在地球坐标系里的位置就是它离地球的方向 */
  private faceEarth(moon: SphereMesh | null): void {
    const b = this.bodies.find((x) => x.kind === 'moon');
    if (!moon || !b || !(b.hi || b.lo)) return;
    moon.rotation.y = Math.atan2(moon.position.z, -moon.position.x);
  }

  private visibleChain(o: THREE.Object3D | null): boolean {
    for (let p = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  }

  /** 镜头靠近哪颗，那颗升高档；别的退回 1K */
  private retier(camera: THREE.Camera): void {
    const cands = this.cand;
    cands.length = 0;
    for (const b of this.bodies) {
      if (!b.lo || !b.files.length || !this.visibleChain(b.mesh)) continue;
      b.mesh.getWorldPosition(this.tmp);
      const d = Math.max(1e-6, this.tmp.distanceTo(camera.position));
      const r = b.mesh.geometry.parameters.radius * b.mesh.matrixWorld.getMaxScaleOnAxis();
      cands.push({ id: b.id, ratio: r / d });
    }
    const next = pickNearBody(cands, this.hiId);
    if (next === this.hiId) return;
    const prev = this.bodies.find((x) => x.id === this.hiId);
    if (prev) this.demote(prev);
    this.hiId = next;
    const nb = this.bodies.find((x) => x.id === next);
    if (nb && nb.files.length > 1) void this.promote(nb);
    this.stats.hiId = next ?? '';
    if (!next) this.stats.hiPx = 0;
  }

  private demote(b: Body): void {
    if (b.hi) {
      this.show(b, b.lo);
      b.hi.dispose();
      b.hi = null;
    }
  }

  private async promote(b: Body): Promise<void> {
    if (b.hi || b.hiLoading) return;
    const epoch = this.epoch;
    const file = b.files[b.files.length - 1];
    b.hiLoading = true;
    try {
      const img = await loadCosmosImage(file.url);
      this.queue(epoch, () => {
        b.hiLoading = false;
        // 等图的这段时间镜头已经去了别处：这张不要了
        if (this.hiId !== b.id) return;
        const tex = this.makeTexture(img, true);
        b.hi = tex;
        this.show(b, tex);
        this.stats.hiPx = file.width;
      });
    } catch {
      b.hiLoading = false;
    }
  }

  /** 告诉界面「现在看到的是真实贴图」：读数旁的小标签据此写「合成纹理」还是退回「示意」（界面不引本文件） */
  private mark(on: boolean): void {
    if (typeof document === 'undefined') return;
    const ds = document.documentElement.dataset;
    if (on && ds.cosmosBodies !== '1') ds.cosmosBodies = '1';
    else if (!on && ds.cosmosBodies) delete ds.cosmosBodies;
  }

  private freeAll(): void {
    this.mark(false);
    for (const b of this.bodies) {
      this.show(b, null);
      if (b.ring) {
        b.ring.material.uniforms.uRealMix && (b.ring.material.uniforms.uRealMix.value = 0);
        b.ringTex?.dispose();
        b.ringTex = null;
      }
      b.lo?.dispose();
      b.hi?.dispose();
      b.lo = b.hi = null;
      b.hiLoading = false;
      if (b.kind === 'moon') b.mesh.rotation.y = 0;
    }
    this.bodies = [];
    this.pending.length = 0;
    this.hiId = null;
    this.stats.lo = 0;
    this.stats.hiId = '';
    this.stats.hiPx = 0;
  }

  /** 出错：这一趟不再试，程序画法照旧（离开太空再回来会重新试一次） */
  private fallBack(): void {
    this.epoch++;
    this.freeAll();
    this.state = 'off';
    this.stats.state = 'off';
  }

  /** 离开太空：全部释放 */
  private release(): void {
    this.epoch++;
    this.freeAll();
    this.state = 'idle';
    this.stats.state = 'idle';
  }

  public dispose(): void {
    this.release();
  }
}
