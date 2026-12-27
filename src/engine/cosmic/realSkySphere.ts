/**
 * 真实全天星图天球（事项 243 · T3；按需下载的飞行包里，主场景包和界面包都不引）。
 *
 * 一个包住镜头的大球，画在深空那一遍最先，不写深度：贴的是 NASA 深星图 2020（按依巴谷、Tycho-2、Gaia DR2 星表实测的
 * 位置、亮度、颜色画出的全天图，不是照片），银河的亮区和暗隙都是真的。图是赤经赤纬坐标，用和近邻恒星（HYG）同一个
 * J2000 赤道到银道矩阵（nebulaCatalog.EQ_TO_GAL）转成银道，再用 galacticDir 同一组基向量转进银河模型坐标
 * （银道北极取 -y，银心方位由 GALACTIC_CENTER_THETA 决定），所以图里的银河带正好叠在模型的银河光带上，标名的恒星也在原位。
 *
 * 层级：1.5 起淡入，3.15 到 3.35 淡出（飞出银盘后由程序画的银河模型接着画）。可见时程序撒的背景星与程序光带减淡，
 * 不双重；`visibility` 给它们读。图按设备取档（cosmosTexturesPack.ts）：先 1K，再升到该设备最高档；
 * 取不到、离线、总开关关、?cosmosreal=0、WebGL 上下文丢失，一律悄悄退回程序画法；离开太空释放纹理。
 */
import * as THREE from 'three';
import { GAL_CENTER_DIR, GAL_L90_DIR, GAL_NORTH_DIR } from '../../data/cosmicJourney/galactic';
import { EQ_TO_GAL } from '../../data/cosmicJourney/nebulaCatalog';
import { skyLevelWeight } from '../../data/cosmicJourney/skyMap';
import { cosmosTierFiles, loadCosmosImage, loadCosmosTextures } from './cosmosTexturesPack';

const TEXTURE_ID = 'nasa-starmap';
/** 低于这个层级释放纹理；高于这个层级也释放（深空那一段用不到，省显存） */
const RELEASE_BELOW = 1.3;
const RELEASE_ABOVE = 3.8;
/** 高于这个层级不再开始取图 */
const LOAD_BELOW = 3.6;
const LOAD_ABOVE = 1.45;

type SkyState = 'idle' | 'loading' | 'ready' | 'off';

export class RealSkySphere {
  public readonly mesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  /** 星图现在有多可见（0–1，图没到或退回时为 0）：程序背景星与光带按它减淡 */
  public visibility = 0;
  private state: SkyState = 'idle';
  private tex: THREE.Texture | null = null;
  /** 每次释放加一，晚到的旧请求认得出自己已经过期 */
  private epoch = 0;
  private contextLost = false;
  private hooked: HTMLCanvasElement | null = null;
  private maxTex = 2048;
  private readonly onLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };
  private readonly onRestored = () => {
    this.contextLost = false;
  };

  constructor() {
    // 赤道 = 银道矩阵的转置 × 银道（GLSL 的 mat3 按列填，所以这里直接按行写 EQ_TO_GAL 的转置）
    const m = EQ_TO_GAL;
    const galToEq = new THREE.Matrix3().set(m[0][0], m[1][0], m[2][0], m[0][1], m[1][1], m[2][1], m[0][2], m[1][2], m[2][2]);
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(400, 32, 20),
      new THREE.ShaderMaterial({
        uniforms: {
          tMap: { value: null },
          uOpacity: { value: 0 },
          uGain: { value: 1.0 },
          uGalToEq: { value: galToEq },
          uC: { value: new THREE.Vector3(...GAL_CENTER_DIR) },
          uL: { value: new THREE.Vector3(...GAL_L90_DIR) },
          uN: { value: new THREE.Vector3(...GAL_NORTH_DIR) },
        },
        side: THREE.BackSide,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D tMap;
          uniform float uOpacity;
          uniform float uGain;
          uniform mat3 uGalToEq;
          uniform vec3 uC;
          uniform vec3 uL;
          uniform vec3 uN;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            vec3 e = uGalToEq * vec3(dot(d, uC), dot(d, uL), dot(d, uN));
            float ra = atan(e.y, e.x);
            float dec = asin(clamp(e.z, -1.0, 1.0));
            vec2 uv = vec2(0.5 - ra / 6.28318530718, 0.5 + dec / 3.14159265359);
            vec3 c = texture2D(tMap, uv).rgb * uGain * uOpacity;
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -20;
    this.mesh.visible = false;
  }

  /** 每帧调：level 是宇宙层级；deepQuat 是银河坐标到世界的转角（和背景星同一个） */
  public update(renderer: THREE.WebGLRenderer, camera: THREE.Camera, deepQuat: THREE.Quaternion, level: number): void {
    try {
      this.hook(renderer);
      this.manage(level);
      const w = this.state === 'ready' && !this.contextLost ? skyLevelWeight(level) : 0;
      this.visibility = w;
      this.markShown(w > 0.5);
      this.mesh.visible = w > 0.004;
      if (!this.mesh.visible) return;
      this.mesh.position.copy(camera.position);
      this.mesh.quaternion.copy(deepQuat);
      this.mesh.updateMatrixWorld();
      this.mesh.material.uniforms.uOpacity.value = w;
    } catch {
      this.fallBack();
    }
  }

  /** 告诉界面「现在看到的是星图」：「资料」里据此写出背景星空的来源（界面不引本文件） */
  private markShown(on: boolean): void {
    if (typeof document === 'undefined') return;
    const ds = document.documentElement.dataset;
    if (on && ds.cosmosSky !== '1') ds.cosmosSky = '1';
    else if (!on && ds.cosmosSky) delete ds.cosmosSky;
  }

  private hook(renderer: THREE.WebGLRenderer): void {
    const el = renderer.domElement;
    if (this.hooked === el) return;
    this.hooked?.removeEventListener('webglcontextlost', this.onLost);
    this.hooked?.removeEventListener('webglcontextrestored', this.onRestored);
    el.addEventListener('webglcontextlost', this.onLost);
    el.addEventListener('webglcontextrestored', this.onRestored);
    this.hooked = el;
    this.maxTex = renderer.capabilities.maxTextureSize;
  }

  private manage(level: number): void {
    if (level < RELEASE_BELOW || level > RELEASE_ABOVE) {
      if (this.state !== 'idle') this.release();
      return;
    }
    if (this.state === 'idle' && level > LOAD_ABOVE && level < LOAD_BELOW) void this.start();
  }

  private async start(): Promise<void> {
    this.state = 'loading';
    const epoch = ++this.epoch;
    try {
      const doc = await loadCosmosTextures();
      if (epoch !== this.epoch) return;
      const files = cosmosTierFiles(doc, TEXTURE_ID, this.maxTex);
      if (!files.length) {
        this.state = 'off';
        return;
      }
      // 先 1K，再逐档升到该设备能用的最高档；升档失败就留在已有的一档
      for (let i = 0; i < files.length; i++) {
        let image: HTMLImageElement;
        try {
          image = await loadCosmosImage(files[i].url);
        } catch (err) {
          if (i === 0) throw err;
          break;
        }
        if (epoch !== this.epoch) return;
        const next = new THREE.Texture(image);
        next.colorSpace = THREE.SRGBColorSpace;
        next.wrapS = THREE.RepeatWrapping;
        next.wrapT = THREE.ClampToEdgeWrapping;
        next.minFilter = THREE.LinearFilter;
        next.magFilter = THREE.LinearFilter;
        next.generateMipmaps = false;
        next.needsUpdate = true;
        const old = this.tex;
        this.tex = next;
        this.mesh.material.uniforms.tMap.value = next;
        old?.dispose();
        this.state = 'ready';
        // 让出一拍，别把几档的上传挤进同一帧
        await new Promise((r) => setTimeout(r, 400));
        if (epoch !== this.epoch) return;
      }
    } catch {
      if (epoch === this.epoch) this.fallBack();
    }
  }

  /** 取不到或出错：这一趟不再试，程序画法照旧（离开太空再回来会重新试一次） */
  private fallBack(): void {
    this.visibility = 0;
    this.markShown(false);
    this.mesh.visible = false;
    this.freeTexture();
    this.state = 'off';
  }

  private freeTexture(): void {
    this.mesh.material.uniforms.tMap.value = null;
    this.tex?.dispose();
    this.tex = null;
  }

  /** 离开太空：释放纹理，回到「没开始」 */
  private release(): void {
    this.epoch++;
    this.visibility = 0;
    this.markShown(false);
    this.mesh.visible = false;
    this.freeTexture();
    this.state = 'idle';
  }

  public dispose(): void {
    this.epoch++;
    this.markShown(false);
    this.hooked?.removeEventListener('webglcontextlost', this.onLost);
    this.hooked?.removeEventListener('webglcontextrestored', this.onRestored);
    this.hooked = null;
    this.freeTexture();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
