import * as THREE from 'three';
import {
  MW_GLSL_1,
  MW_GLSL_2,
  MW_GLSL_3,
  MW_GLSL_4,
  MW_GLSL_5,
  MW_GLSL_6,
  MW_GLSL_7,
  MW_GLSL_8,
  MW_GLSL_9,
  MW_GLSL_10,
  MW_GLSL_11,
  MW_GLSL_12,
} from './MilkyWayShaders';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { type DeferredTextureGate, loadTextureDeferred } from './deferredTextureGate';

export interface MilkyWayPaletteInput {
  coreColor: THREE.Color;
  armColor: THREE.Color;
  roseNebula: THREE.Color;
  cyanNebula: THREE.Color;
}

interface DiskSliceEntry {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  layerY: number;
}

const SLICE_HEIGHTS = [-0.36, -0.24, -0.12, 0.0, 0.12, 0.24, 0.36] as const;
const DISK_DIAMETER = 72.0; // 半宽 36 世界单位，星盘有效半径约 35 世界单位
const BAR_ANGLE = -0.38;
const STAR_COUNT = 55000;
const NEBULA_KNOT_COUNT = 180;

function detRand(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smooth01(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

/**
 * 哈勃 / ESO / Gaia UGC 12158 级四旋臂棒旋银河系高保真三维渲染器。
 * 融合多层体积暗尘埃星盘、三维花生核球、55,000 颗分层三维恒星与球状星团晕、
 * 以及沿旋臂三维分布的体积电离氢造星云团。
 */
export class MilkyWayRenderer {
  public readonly group = new THREE.Group();
  /** 太阳系在银河系局部坐标系中的猎户座旋臂锚点，固定为 (14.5, 0.25, 8.6) */
  public readonly solarAnchorLocal = new THREE.Vector3(14.5, 0.25, 8.6);

  private readonly palette: MilkyWayPaletteInput;
  private readonly diskGeometry: THREE.PlaneGeometry;
  private readonly diskSlices: DiskSliceEntry[] = [];
  private readonly diskTexture: THREE.Texture;

  private readonly bulgeGeometry: THREE.SphereGeometry;
  private readonly bulgeMaterial: THREE.ShaderMaterial;
  private readonly bulgeMesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;

  private readonly coreHaloGeometry: THREE.PlaneGeometry;
  private readonly coreHaloMaterial: THREE.ShaderMaterial;
  private readonly coreHaloMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  private readonly starGeometry: THREE.BufferGeometry;
  private readonly starMaterial: THREE.ShaderMaterial;
  private readonly starPoints: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;

  private readonly nebulaGeometry: THREE.InstancedBufferGeometry;
  private readonly nebulaMaterial: THREE.ShaderMaterial;
  private readonly nebulaMesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;

  private readonly sameStyleTwinMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private spinAngle = 0;
  private lastSpinElapsed = 0;
  private sunMarker!: THREE.LineLoop<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private readonly tmpLocalCam = new THREE.Vector3();
  private readonly tmpWorldCam = new THREE.Vector3();
  private disposed = false;

  constructor(palette: MilkyWayPaletteInput, onReady?: () => void, gate?: DeferredTextureGate) {
    this.palette = {
      coreColor: palette.coreColor.clone(),
      armColor: palette.armColor.clone(),
      roseNebula: palette.roseNebula.clone(),
      cyanNebula: palette.cyanNebula.clone(),
    };

    // 异步加载离线烘焙的 1024x1024 RGBA 棒旋银河星盘贴图，首帧内置程序化兜底星盘
    this.diskTexture = loadTextureDeferred(
      gate,
      resolveAssetUrl('/cosmic/milky_way_disk.webp'),
      (tex) => {
        if (this.disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.needsUpdate = true;
        for (const slice of this.diskSlices) {
          slice.mesh.material.uniforms.uHasTex.value = 1.0;
        }
        if (this.sameStyleTwinMesh) {
          this.sameStyleTwinMesh.material.uniforms.uHasTex.value = 1.0;
        }
        onReady?.();
      },
      () => {
        // 加载异常时保持程序化兜底星盘并回调就绪
        onReady?.();
      },
    );

    // 第 1 层：暗尘埃消光与连续丝绒星盘（7 层微错位高度体积切片）
    this.diskGeometry = new THREE.PlaneGeometry(DISK_DIAMETER, DISK_DIAMETER);
    this.diskGeometry.rotateX(-Math.PI * 0.5);
    this.buildVolumetricDiskSlices();

    // 第 1B 层：三维银河系中央椭球核球 + 外延核晕
    this.bulgeGeometry = new THREE.SphereGeometry(1, 32, 24);
    this.bulgeMaterial = this.createBulgeMaterial();
    this.bulgeMesh = new THREE.Mesh(this.bulgeGeometry, this.bulgeMaterial);
    this.bulgeMesh.scale.set(7.6, 3.25, 4.35);
    this.bulgeMesh.rotation.y = BAR_ANGLE;
    this.bulgeMesh.renderOrder = 22;
    this.group.add(this.bulgeMesh);

    this.coreHaloGeometry = new THREE.PlaneGeometry(28, 28);
    this.coreHaloMaterial = this.createCoreHaloMaterial();
    this.coreHaloMesh = new THREE.Mesh(this.coreHaloGeometry, this.coreHaloMaterial);
    this.coreHaloMesh.renderOrder = 25;
    this.group.add(this.coreHaloMesh);

    // 第 2 层：55,000 颗高精对数旋臂与银晕三维恒星（含球状星团晕与猎户座支流）
    const { geometry: starGeo, material: starMat } = this.createStarField();
    this.starGeometry = starGeo;
    this.starMaterial = starMat;
    this.starPoints = new THREE.Points(this.starGeometry, this.starMaterial);
    this.starPoints.renderOrder = 30;
    this.group.add(this.starPoints);

    // 第 3 层：旋臂三维体积电离氢造星云团（180 团单 DrawCall 实例化立体星云）
    const { geometry: nebGeo, material: nebMat } = this.createNebulaKnots();
    this.nebulaGeometry = nebGeo;
    this.nebulaMaterial = nebMat;
    this.nebulaMesh = new THREE.Mesh(this.nebulaGeometry, this.nebulaMaterial);
    this.nebulaMesh.frustumCulled = false;
    this.nebulaMesh.renderOrder = 28;
    this.group.add(this.nebulaMesh);

    // 第 4 层：万千星系深场同源哈勃外观融合层（当拉远进入万千星系时，使银河系 100% 切换为与周围 3,200 座哈勃星系完全一致的渲染方程，再无一丝特殊感！）
    const twinGeo = new THREE.PlaneGeometry(70, 70);
    const twinMat = new THREE.ShaderMaterial({
      uniforms: {
        tMap: { value: this.diskTexture },
        uHasTex: { value: 0.0 },
        uOpacity: { value: 0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: MW_GLSL_1,
      fragmentShader: MW_GLSL_2,
    });
    this.sameStyleTwinMesh = new THREE.Mesh(twinGeo, twinMat);
    this.sameStyleTwinMesh.renderOrder = 32;
    this.group.add(this.sameStyleTwinMesh);

    // 太阳系位置标记圈（猎户臂）：银河全景时一眼找到我们在哪
    const ringPts: THREE.Vector3[] = [];
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      ringPts.push(new THREE.Vector3(Math.cos(a) * 1.7, 0, Math.sin(a) * 1.7));
    }
    this.sunMarker = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(ringPts),
      new THREE.LineBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0, depthWrite: false }),
    );
    this.sunMarker.position.copy(this.solarAnchorLocal);
    this.sunMarker.renderOrder = 34;
    this.group.add(this.sunMarker);
  }

  private buildVolumetricDiskSlices(): void {
    const vertexShader = MW_GLSL_3;

    const fragmentShader = MW_GLSL_4;

    for (let i = 0; i < SLICE_HEIGHTS.length; i++) {
      const layerY = SLICE_HEIGHTS[i];
      // 中央层权重最高，上下层按高斯轮廓递减，叠加出顺滑的垂直星盘厚度
      const weight = 0.52 * Math.exp(-(layerY * layerY) / (2 * 0.21 * 0.21));
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uDiskMap: { value: this.diskTexture },
          uHasTex: { value: 0.0 },
          uOpacity: { value: 1.0 },
          uDeepFade: { value: 1.0 },
          uLayerY: { value: layerY },
          uLayerWeight: { value: weight },
          uCoreColor: { value: this.palette.coreColor.clone() },
          uArmColor: { value: this.palette.armColor.clone() },
          uRoseColor: { value: this.palette.roseNebula.clone() },
          uCamPos: { value: new THREE.Vector3() },
        },
        transparent: true,
        blending: THREE.NormalBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader,
        fragmentShader,
      });

      const mesh = new THREE.Mesh(this.diskGeometry, mat);
      mesh.position.y = layerY;
      mesh.renderOrder = 10 + i;
      this.group.add(mesh);
      this.diskSlices.push({ mesh, layerY });
    }
  }

  private createBulgeMaterial(): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: {
        uCoreColor: { value: this.palette.coreColor.clone() },
        uOpacity: { value: 1.0 },
        uDeepFade: { value: 1.0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
      vertexShader: MW_GLSL_5,
      fragmentShader: MW_GLSL_6,
    });
  }

  private createCoreHaloMaterial(): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: {
        uCoreColor: { value: this.palette.coreColor.clone() },
        uOpacity: { value: 1.0 },
        uDeepFade: { value: 1.0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: MW_GLSL_7,
      fragmentShader: MW_GLSL_8,
    });
  }

  private createStarField(): {
    geometry: THREE.BufferGeometry;
    material: THREE.ShaderMaterial;
  } {
    const pos = new Float32Array(STAR_COUNT * 3);
    const col = new Float32Array(STAR_COUNT * 3);
    const sizes = new Float32Array(STAR_COUNT);
    const phases = new Float32Array(STAR_COUNT);
    const spikes = new Float32Array(STAR_COUNT);

    const arms = 4;
    const armWeights = [1.0, 0.72, 1.0, 0.72];
    const cosBar = Math.cos(BAR_ANGLE);
    const sinBar = Math.sin(BAR_ANGLE);

    const warmIvory = new THREE.Color().setRGB(1.0, 0.95, 0.84);
    const coolIce = new THREE.Color().setRGB(0.84, 0.91, 1.0);
    const blueGiant = new THREE.Color().setRGB(0.56, 0.76, 1.0);
    const amberGiant = new THREE.Color().setRGB(0.98, 0.72, 0.44);
    const tmpColor = new THREE.Color();

    // 五大分层群落分配（总计精确 55,000 颗）
    const barEnd = 11000;
    const spiralEnd = barEnd + 32000;
    const orionEnd = spiralEnd + 3500;
    const haloEnd = orionEnd + 5500;

    // 预生成约 90 个外围球状星团中心（Globular Clusters）
    const clusterCount = 90;
    const clusterCenters: { x: number; y: number; z: number }[] = [];
    for (let c = 0; c < clusterCount; c++) {
      const cr = 7.5 + Math.pow(detRand(c * 31 + 5), 0.78) * 26.5;
      const cTheta = detRand(c * 47 + 11) * Math.PI * 2;
      const cPhi = Math.acos(2.0 * detRand(c * 61 + 17) - 1.0);
      clusterCenters.push({
        x: cr * Math.sin(cPhi) * Math.cos(cTheta),
        y: cr * Math.cos(cPhi) * 0.44,
        z: cr * Math.sin(cPhi) * Math.sin(cTheta),
      });
    }

    for (let i = 0; i < STAR_COUNT; i++) {
      const r1 = detRand(i * 13 + 3);
      const r2 = detRand(i * 29 + 7);
      const r3 = detRand(i * 43 + 11);
      const r4 = detRand(i * 67 + 19);
      const r5 = detRand(i * 89 + 23);

      let x = 0;
      let y = 0;
      let z = 0;
      let size = 1.0;
      let brightness = 1.0;
      let spike = 0.0;

      if (i < barEnd) {
        // 1. 棒与核球老龄星族（SBbc 倾斜三维花生棒状分布）
        const u = (r1 + r2 - 1.0) * 1.18;
        const v = (r3 + r4 - 1.0) * 1.15;
        const w = (detRand(i * 101 + 29) + detRand(i * 113 + 37) - 1.0) * 1.12;
        const radialScale = Math.pow(r5, 0.72);
        const bx = u * 6.8 * radialScale;
        const bz = v * 2.55 * radialScale;
        const by = w * 2.35 * Math.exp(-radialScale * 0.65);

        x = bx * cosBar - bz * sinBar;
        z = bx * sinBar + bz * cosBar;
        y = by;

        const coreDist = Math.sqrt(x * x + y * y * 2.5 + z * z);
        const coreMix = Math.exp(-coreDist * 0.25);
        tmpColor.copy(this.palette.coreColor).lerp(warmIvory, coreMix * 0.72);
        if (r4 > 0.78) tmpColor.lerp(amberGiant, 0.35);

        brightness = 0.48 + 0.52 * coreMix;
        size = 0.85 + r5 * 1.15;
      } else if (i < spiralEnd) {
        // 2. 四旋臂主脊与羽状年轻星流（半径 2.4 .. 35）
        const frac = Math.pow(r1, 1.28);
        const r = 2.2 + frac * 32.8;
        // 主臂分配更密集星群
        const armIdx = r2 < 0.31 ? 0 : r2 < 0.62 ? 2 : r2 < 0.81 ? 1 : 3;
        const baseAngle = (armIdx / arms) * Math.PI * 2;
        const wind = 2.45 * Math.log1p(r * 0.36);

        // 紧致星脊分布 + 少部分羽状散逸
        const gaussian = (r3 + r4 - 1.0) * (0.24 + frac * 0.32);
        const featherKick = r5 > 0.78 ? (detRand(i * 131 + 41) - 0.5) * 0.85 : 0.0;
        const angle = baseAngle + wind + gaussian + featherKick;

        const diskThick = 0.42 * (1.0 - frac * 0.58) + 0.14;
        y = (detRand(i * 149 + 43) + detRand(i * 163 + 47) - 1.0) * diskThick;
        x = Math.cos(angle) * r;
        z = Math.sin(angle) * r;

        const outerFeather = 1.0 - smooth01(0.62, 1.0, frac);
        const wArm = armWeights[armIdx];

        if (r5 < 0.14) {
          tmpColor.copy(blueGiant);
          spike = r4 > 0.75 ? 1.0 : 0.0;
          size = 1.55 + r4 * 1.65;
          brightness = (0.85 + 0.35 * wArm) * outerFeather;
        } else if (r5 < 0.58) {
          tmpColor.copy(this.palette.armColor).lerp(coolIce, r3 * 0.55);
          size = 0.75 + r4 * 1.05;
          brightness = (0.42 + 0.52 * (1.0 - frac * 0.5)) * outerFeather;
        } else {
          tmpColor.copy(this.palette.coreColor).lerp(coolIce, smooth01(4.0, 22.0, r));
          size = 0.65 + r4 * 0.85;
          brightness = (0.34 + 0.38 * (1.0 - frac * 0.5)) * outerFeather;
        }
      } else if (i < orionEnd) {
        // 3. 猎户座旋臂支流（Orion Spur）与太阳系附近局部高亮星海
        const isSolarLocal = i >= orionEnd - 450;
        if (isSolarLocal) {
          const rad = Math.pow(r1, 0.7) * 3.8;
          const ang = r2 * Math.PI * 2;
          x = this.solarAnchorLocal.x + Math.cos(ang) * rad;
          y = this.solarAnchorLocal.y + (r3 + r4 - 1.0) * 0.55;
          z = this.solarAnchorLocal.z + Math.sin(ang) * rad;
          tmpColor.copy(coolIce).lerp(warmIvory, r5 * 0.45);
          size = 0.9 + r5 * 1.35;
          spike = r5 > 0.88 ? 0.9 : 0.0;
          brightness = 0.65 + 0.45 * (1.0 - rad / 4.2);
        } else {
          const r = 9.2 + r1 * 15.8;
          const wind = 2.45 * Math.log1p(r * 0.36);
          const angle = Math.PI * 0.5 + wind + 0.455 + (r2 + r3 - 1.0) * 0.16;
          x = Math.cos(angle) * r;
          z = Math.sin(angle) * r;
          y = (r4 + r5 - 1.0) * 0.36;
          tmpColor.copy(this.palette.armColor).lerp(blueGiant, r4 * 0.45);
          size = 0.82 + r5 * 1.1;
          spike = r5 > 0.92 ? 0.85 : 0.0;
          brightness = (0.55 + 0.45 * (1.0 - Math.abs(r - 16.8) / 10.0));
        }
      } else if (i < haloEnd) {
        // 4. 厚盘与立体银晕恒星（确保任何俯仰旋转都有厚实包裹感）
        const r = 1.5 + Math.pow(r1, 0.95) * 33.5;
        const angle = r2 * Math.PI * 2;
        const haloSpread = 1.4 + 4.8 * Math.exp(-r * 0.045);
        y = (r3 + r4 - 1.0) * haloSpread;
        x = Math.cos(angle) * r;
        z = Math.sin(angle) * r;

        tmpColor.copy(this.palette.coreColor).lerp(coolIce, r5 * 0.55);
        const edgeFade = 1.0 - smooth01(24.0, 35.0, r);
        brightness = (0.22 + r5 * 0.36) * edgeFade;
        size = 0.62 + r4 * 0.88;
      } else {
        // 5. 外围 90 座球状星团晕（Globular Clusters）
        const clusterIdx = (i - haloEnd) % clusterCount;
        const center = clusterCenters[clusterIdx];
        const cr = Math.pow(r1, 1.9) * 1.15;
        const cTheta = r2 * Math.PI * 2;
        const cPhi = Math.acos(2.0 * r3 - 1.0);
        x = center.x + cr * Math.sin(cPhi) * Math.cos(cTheta);
        y = center.y + cr * Math.cos(cPhi);
        z = center.z + cr * Math.sin(cPhi) * Math.sin(cTheta);

        tmpColor.copy(warmIvory).lerp(amberGiant, r4 * 0.55);
        brightness = 0.52 + (1.0 - cr / 1.2) * 0.48;
        size = 0.72 + r5 * 0.95;
      }

      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;

      col[i * 3] = tmpColor.r * brightness;
      col[i * 3 + 1] = tmpColor.g * brightness;
      col[i * 3 + 2] = tmpColor.b * brightness;

      sizes[i] = size;
      phases[i] = detRand(i * 179 + 53) * Math.PI * 2;
      spikes[i] = spike;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute('aSpike', new THREE.BufferAttribute(spikes, 1));

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uOpacity: { value: 1.0 },
        uDeepFade: { value: 1.0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uNear: { value: 0 },
        uMaxPt: { value: 18 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: MW_GLSL_9,
      fragmentShader: MW_GLSL_10,
    });

    return { geometry, material };
  }

  private createNebulaKnots(): {
    geometry: THREE.InstancedBufferGeometry;
    material: THREE.ShaderMaterial;
  } {
    const baseQuad = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = baseQuad.index;
    geometry.attributes.position = baseQuad.attributes.position;
    geometry.attributes.uv = baseQuad.attributes.uv;

    const centers = new Float32Array(NEBULA_KNOT_COUNT * 3);
    const params = new Float32Array(NEBULA_KNOT_COUNT * 4); // x: size, y: rotAngle, z: seed, w: kind (0=rose H-II, 1=cyan O-III)
    const tints = new Float32Array(NEBULA_KNOT_COUNT * 3);

    const arms = 4;
    const tmpCol = new THREE.Color();

    for (let i = 0; i < NEBULA_KNOT_COUNT; i++) {
      const r1 = detRand(i * 19 + 5);
      const r2 = detRand(i * 37 + 13);
      const r3 = detRand(i * 53 + 23);
      const r4 = detRand(i * 71 + 31);
      const r5 = detRand(i * 97 + 41);

      let r = 4.0 + Math.pow(r1, 0.85) * 26.5;
      let angle: number;

      if (i < 22) {
        // 猎户座支流电离星云团
        r = 10.5 + r1 * 12.5;
        angle = Math.PI * 0.5 + 2.45 * Math.log1p(r * 0.36) + 0.455 + (r2 - 0.5) * 0.14;
      } else {
        const armIdx = i % arms;
        const baseA = (armIdx / arms) * Math.PI * 2;
        const wind = 2.45 * Math.log1p(r * 0.36);
        angle = baseA + wind + (r2 - 0.5) * 0.24;
      }

      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      // 在银道面上下有真实起伏的立体高度偏移，呈现旋转三维视差
      const y = (r3 + r4 - 1.0) * 0.62;

      centers[i * 3] = x;
      centers[i * 3 + 1] = y;
      centers[i * 3 + 2] = z;

      const isCyan = r5 > 0.68;
      if (isCyan) {
        tmpCol.copy(this.palette.cyanNebula).lerp(this.palette.armColor, 0.25);
      } else {
        tmpCol.copy(this.palette.roseNebula).lerp(this.palette.coreColor, 0.12);
      }
      tints[i * 3] = tmpCol.r;
      tints[i * 3 + 1] = tmpCol.g;
      tints[i * 3 + 2] = tmpCol.b;

      const size = 1.65 + r4 * 2.75 * (0.75 + 0.25 * Math.sin(r * 0.25));
      params[i * 4] = size;
      params[i * 4 + 1] = r3 * Math.PI * 2;
      params[i * 4 + 2] = r5 * 12.0;
      params[i * 4 + 3] = isCyan ? 1.0 : 0.0;
    }

    geometry.setAttribute('aCenter', new THREE.InstancedBufferAttribute(centers, 3));
    geometry.setAttribute('aParam', new THREE.InstancedBufferAttribute(params, 4));
    geometry.setAttribute('aTint', new THREE.InstancedBufferAttribute(tints, 3));
    geometry.instanceCount = NEBULA_KNOT_COUNT;

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uOpacity: { value: 1.0 },
        uDeepFade: { value: 1.0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: MW_GLSL_11,
      fragmentShader: MW_GLSL_12,
    });

    baseQuad.dispose();
    return { geometry, material };
  }

  public update(elapsedSec: number, opacity: number, deepFadeFactor: number, camera: THREE.Camera, spinRate = 0): void {
    const safeOpacity = clamp01(opacity);
    const safeDeep = clamp01(deepFadeFactor);
    // 星盘缓慢旋转（调用方只在银河全景附近给转速）；太阳标记随盘一起走，关系不变
    const spinDt = Math.max(0, Math.min(0.1, elapsedSec - this.lastSpinElapsed));
    this.lastSpinElapsed = elapsedSec;
    this.spinAngle += spinDt * spinRate;
    this.group.rotation.y = this.spinAngle;
    this.sunMarker.material.opacity = 0.85 * safeOpacity * clamp01(spinRate / 0.011);

    this.group.visible = safeOpacity > 0.003;
    if (!this.group.visible) return;

    camera.getWorldPosition(this.tmpWorldCam);
    this.tmpLocalCam.copy(this.tmpWorldCam);
    this.group.worldToLocal(this.tmpLocalCam);
    const camAbove = this.tmpLocalCam.y >= 0;

    // 根据相机是在银道面上方还是下方，动态翻转切片渲染顺序以保证 NormalBlending 画家算法 100% 正确
    for (let i = 0; i < this.diskSlices.length; i++) {
      const slice = this.diskSlices[i];
      slice.mesh.renderOrder = camAbove ? 10 + i : 10 + (this.diskSlices.length - 1 - i);
      const u = slice.mesh.material.uniforms;
      u.uOpacity.value = safeOpacity;
      u.uDeepFade.value = safeDeep;
      (u.uCamPos.value as THREE.Vector3).copy(this.tmpWorldCam);
    }

    this.bulgeMaterial.uniforms.uOpacity.value = safeOpacity;
    this.bulgeMaterial.uniforms.uDeepFade.value = safeDeep;

    this.coreHaloMaterial.uniforms.uOpacity.value = safeOpacity;
    this.coreHaloMaterial.uniforms.uDeepFade.value = safeDeep;

    this.starMaterial.uniforms.uTime.value = elapsedSec;
    this.starMaterial.uniforms.uOpacity.value = safeOpacity;
    this.starMaterial.uniforms.uDeepFade.value = safeDeep;
    // 镜头在银盘里（离盘面很近）= 从里面看银河带：星点画小，跟前 0.9 个单位内的淡掉
    const inside = 1 - smooth01(0.8, 6, Math.abs(this.tmpLocalCam.y));
    this.starMaterial.uniforms.uNear.value = 0.9 * inside;
    this.starMaterial.uniforms.uMaxPt.value = 18 - 13 * inside;
    this.starMaterial.uniforms.uOpacity.value = safeOpacity * (1 - 0.4 * inside);
    // 核球和核晕从盘里看是隔着厚厚的尘埃的，压暗
    this.bulgeMaterial.uniforms.uOpacity.value = safeOpacity * (1 - 0.6 * inside);
    this.coreHaloMaterial.uniforms.uOpacity.value = safeOpacity * (1 - 0.6 * inside);

    this.nebulaMaterial.uniforms.uTime.value = elapsedSec;
    this.nebulaMaterial.uniforms.uOpacity.value = safeOpacity;
    this.nebulaMaterial.uniforms.uDeepFade.value = safeDeep;

    this.sameStyleTwinMesh.material.uniforms.uOpacity.value = safeOpacity * safeDeep;
  }

  public dispose(): void {
    this.disposed = true;
    this.diskTexture.dispose();
    this.diskGeometry.dispose();
    for (const slice of this.diskSlices) {
      slice.mesh.material.dispose();
    }
    this.bulgeGeometry.dispose();
    this.bulgeMaterial.dispose();
    this.coreHaloGeometry.dispose();
    this.coreHaloMaterial.dispose();
    this.starGeometry.dispose();
    this.starMaterial.dispose();
    this.nebulaGeometry.dispose();
    this.nebulaMaterial.dispose();
    this.sameStyleTwinMesh.geometry.dispose();
    this.sameStyleTwinMesh.material.dispose();
  }
}
