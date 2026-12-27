/**
 * 路上掠过的星云与星团（事项 216 第五轮，D-582；在按需下载的飞行包里）。
 *
 * 星云：每一团是三维分布的柔光小片（实例化、朝向镜头），每片的云絮纹理从一张运行时生成的噪声图里取，
 * 所以有体积和视差，擦过时前后层错开，不是一张平面图。发射区红粉、反射区蓝，暗尘用「压暗身后」的混合。
 * 镜头进到一团里面时，贴着镜头的小片淡出，改由一层全屏光雾接手（亮度按镜头所在处的密度算）。
 * 星团：一颗颗星（中心密、外围稀），亮度按离镜头多远曝光，远看是一团光，近看一颗颗掠过。
 * 位置、大小来自 nebulaCatalog.ts（真实数据）；形状细节是程序生成的示意。坐标单位是光年，原点是太阳。
 */
import * as THREE from 'three';
import { LY_PER_UNIT } from '../../data/cosmicJourney/galactic';
import { DEEP_OBJECTS, objectPosLy, skyFrame, type DeepObject, type NebulaId, type NebulaLobe } from '../../data/cosmicJourney/nebulaCatalog';
import { smooth01 } from './cosmicShared';

type V3 = [number, number, number];

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 三维值噪声（几层叠加，0 到 1）：决定云絮哪里密、哪里空，拉出丝和团 */
function noise3(x: number, y: number, z: number): number {
  const h = (i: number, j: number, k: number) => {
    let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1440662683);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  let v = 0;
  let amp = 0.5;
  for (let o = 0; o < 3; o++) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fy = y - iy;
    const fz = z - iz;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const sz = fz * fz * (3 - 2 * fz);
    const l = (a: number, b: number, t: number) => a + (b - a) * t;
    v +=
      amp *
      l(
        l(l(h(ix, iy, iz), h(ix + 1, iy, iz), sx), l(h(ix, iy + 1, iz), h(ix + 1, iy + 1, iz), sx), sy),
        l(l(h(ix, iy, iz + 1), h(ix + 1, iy, iz + 1), sx), l(h(ix, iy + 1, iz + 1), h(ix + 1, iy + 1, iz + 1), sx), sy),
        sz,
      );
    amp *= 0.5;
    x *= 2.03;
    y *= 2.03;
    z *= 2.03;
  }
  return v / 0.875;
}

/** 可平铺的值噪声（两张互不相关的放在 R、G 里），给每一片云絮取纹理 */
function makeNoiseTexture(): THREE.DataTexture {
  const N = 128;
  const data = new Uint8Array(N * N * 4);
  const rand = rng(91);
  const grids = [4, 8, 16, 32].map((g) => ({ g, v: [Float32Array.from({ length: g * g }, rand), Float32Array.from({ length: g * g }, rand)] }));
  const sample = (v: Float32Array, g: number, x: number, y: number) => {
    const fx = x * g;
    const fy = y * g;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    let tx = fx - ix;
    let ty = fy - iy;
    tx = tx * tx * (3 - 2 * tx);
    ty = ty * ty * (3 - 2 * ty);
    const at = (i: number, j: number) => v[((j % g) + g) % g * g + (((i % g) + g) % g)];
    return (at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx) * (1 - ty) + (at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx) * ty;
  };
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      for (let c = 0; c < 2; c++) {
        let v = 0;
        let amp = 0.5;
        for (const gr of grids) {
          v += sample(gr.v[c], gr.g, x / N, y / N) * amp;
          amp *= 0.5;
        }
        data[(y * N + x) * 4 + c] = Math.round(Math.min(1, v / 0.9375) * 255);
      }
      data[(y * N + x) * 4 + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

const PUFF_VERT = /* glsl */ `
  attribute vec3 aC;
  attribute vec4 aP;
  attribute vec3 aCol;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec2 vSeed;
  varying vec3 vCol;
  varying float vFade;
  void main() {
    vec4 mv = modelViewMatrix * vec4(aC, 1.0);
    float d = length(mv.xyz);
    float s = aP.x;
    float c = cos(aP.y);
    float sn = sin(aP.y);
    // 每片拉长一些（长短轴比 0.4 到 1），叠起来是丝缕，不是一个个圆球
    vec2 q = position.xy * vec2(1.0, 0.4 + 0.6 * fract(aP.z * 7.31));
    mv.xy += vec2(c * q.x - sn * q.y, sn * q.x + c * q.y) * s;
    // 镜头贴近（进到这一片里）就淡出，由全屏光雾接手，不糊成一大片
    float fade = smoothstep(s * 0.45, s * 1.7, d) * uOpacity;
    vCol = aCol * fade;
    vFade = fade;
    vUv = position.xy;
    vSeed = aP.zw;
    gl_Position = fade < 0.002 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
  }
`;
const PUFF_SHAPE = /* glsl */ `
  uniform sampler2D uNoise;
  varying vec2 vUv;
  varying vec2 vSeed;
  varying vec3 vCol;
  varying float vFade;
  float puff() {
    float r2 = dot(vUv, vUv);
    if (r2 > 1.0) discard;
    float n = texture2D(uNoise, vUv * 0.38 + vSeed).r;
    float m = texture2D(uNoise, vUv * 0.85 + vSeed.yx * 1.7).g;
    return exp(-r2 * 2.4) * smoothstep(0.34, 0.95, n * 0.85 + m * 0.45 - r2 * 0.25);
  }
`;
const EMIT_FRAG = /* glsl */ `
  ${PUFF_SHAPE}
  void main() {
    // 发光的同时也挡住一点身后的光（星云里有尘埃）：在明亮的银河光带前面仍看得出颜色，不会只是叠成一片白
    float p = puff();
    gl_FragColor = vec4(vCol * p, p * vFade * 0.045);
    #include <colorspace_fragment>
  }
`;
const DUST_FRAG = /* glsl */ `
  ${PUFF_SHAPE}
  void main() {
    gl_FragColor = vec4(0.0, 0.0, 0.0, clamp(vCol.r * puff(), 0.0, 0.9));
  }
`;
const STAR_VERT = /* glsl */ `
  attribute float aLum;
  uniform float uPx;
  uniform float uGain;
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float d = max(length(mv.xyz), 0.02);
    float m = log2(1.0 + aLum * uGain / (d * d));
    gl_PointSize = uPx * min(1.5 + 2.6 * m, 30.0);
    vAlpha = clamp(m * 0.7, 0.0, 1.0) * uOpacity;
    vColor = color;
    gl_Position = projectionMatrix * mv;
  }
`;
const STAR_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord * 2.0 - 1.0;
    float r2 = dot(c, c);
    if (r2 > 1.0) discard;
    float core = exp(-r2 * 9.0);
    gl_FragColor = vec4(mix(vColor, vec3(1.0), core * 0.6) * (core + exp(-r2 * 3.0) * 0.35) * vAlpha, 1.0);
    #include <colorspace_fragment>
  }
`;
const FOG_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = position.xy;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;
const FOG_FRAG = /* glsl */ `
  uniform sampler2D uNoise;
  uniform vec3 uFog;
  uniform float uDrift;
  varying vec2 vUv;
  void main() {
    float n = texture2D(uNoise, vUv * 0.55 + vec2(uDrift, uDrift * 0.37)).r;
    float m = texture2D(uNoise, vUv * 1.4 - vec2(uDrift * 0.6, 0.0)).g;
    float v = 0.55 + 0.75 * n * m - 0.18 * dot(vUv, vUv);
    gl_FragColor = vec4(uFog * max(v, 0.0), 1.0);
    #include <colorspace_fragment>
  }
`;

/** 一团在本天体坐标里的椭球（给光雾算密度用） */
interface LobeShape {
  c: THREE.Vector3;
  inv: THREE.Matrix3;
  color: THREE.Color;
  gain: number;
  noLabel: boolean;
}

interface Item {
  obj: DeepObject;
  /** 天体中心（光年，太阳为原点，银河坐标轴） */
  center: THREE.Vector3;
  root: THREE.Group;
  emit?: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  dust?: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  stars?: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  emitN: number;
  dustN: number;
  shapes: LobeShape[];
  /** 显隐的层级窗口：从 from 开始淡入，到 to 淡出完 */
  from: number;
  to: number;
  opacity: number;
}

/** 礁湖星云的暗带、三叶星云的放射暗带：单位球里这一点是否落在暗带上 */
function inLane(lobe: NebulaLobe, u: V3): boolean {
  if (lobe.lanes) {
    const a = Math.atan2(u[1], u[0]);
    for (let k = 0; k < lobe.lanes; k++) {
      let d = a - (0.5 + (k * Math.PI * 2) / lobe.lanes);
      d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
      if (Math.abs(d) < 0.13 + 0.12 * Math.hypot(u[0], u[1])) return true;
    }
    return false;
  }
  if (lobe.band) return Math.abs(u[1] - 0.12 * Math.sin(u[0] * 2.4)) < lobe.band / lobe.r[1];
  return false;
}

export class DeepNebulae {
  public readonly group = new THREE.Group();
  private readonly items: Item[] = [];
  private readonly noise = makeNoiseTexture();
  private readonly quad = new THREE.InstancedBufferGeometry();
  private readonly fog: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly camLy = new THREE.Vector3();
  private readonly tmp = new THREE.Vector3();
  private readonly fogCol = new THREE.Color();
  private readonly fwd = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly probe = new THREE.Vector3();
  private half = false;

  constructor(lowPower: boolean, passLevel: (id: NebulaId) => number | undefined) {
    const base = new THREE.PlaneGeometry(2, 2);
    this.quad.index = base.index;
    this.quad.setAttribute('position', base.getAttribute('position'));
    const share = lowPower ? 0.5 : 1;
    DEEP_OBJECTS.forEach((obj, oi) => {
      const c = objectPosLy(obj.ra, obj.dec, obj.ly);
      const center = new THREE.Vector3(c[0], c[1], c[2]);
      const root = new THREE.Group();
      root.visible = false;
      const pass = passLevel(obj.id);
      const at = pass ?? 3.25;
      const item: Item = { obj, center, root, emitN: 0, dustN: 0, shapes: [], from: pass ? at - 0.24 : 3.0, to: pass ? at + 0.075 : 3.36, opacity: 0 };
      if (obj.lobes) this.buildLobes(item, share, oi);
      if (obj.cluster) this.buildCluster(item, share, oi);
      this.group.add(root);
      this.items.push(item);
    });
    this.fog = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: { uNoise: { value: this.noise }, uFog: { value: new THREE.Vector3() }, uDrift: { value: 0 } },
        vertexShader: FOG_VERT,
        fragmentShader: FOG_FRAG,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.fog.frustumCulled = false;
    this.fog.renderOrder = 46;
    this.fog.visible = false;
    this.group.add(this.fog);
  }

  private buildLobes(item: Item, share: number, oi: number): void {
    const rand = rng(7000 + oi * 131);
    const emit: number[][] = [];
    const dust: number[][] = [];
    const frame0 = skyFrame([item.center.x, item.center.y, item.center.z]);
    for (const lobe of item.obj.lobes ?? []) {
      const lc = lobe.at ? objectPosLy(lobe.at.ra, lobe.at.dec, lobe.at.ly) : [item.center.x, item.center.y, item.center.z];
      const [fx, fy, fz] = lobe.at ? skyFrame(lc as V3) : frame0;
      const off = lobe.off ?? [0, 0, 0];
      const cx = lc[0] - item.center.x + fx[0] * off[0] + fy[0] * off[1] + fz[0] * off[2];
      const cy = lc[1] - item.center.y + fx[1] * off[0] + fy[1] * off[1] + fz[1] * off[2];
      const cz = lc[2] - item.center.z + fx[2] * off[0] + fy[2] * off[1] + fz[2] * off[2];
      const cr = Math.cos(lobe.rot ?? 0);
      const sr = Math.sin(lobe.rot ?? 0);
      // 本地（转过的）三个轴乘上半轴
      const ax: V3 = [0, 1, 2].map((i) => (fx[i] * cr + fy[i] * sr) * lobe.r[0]) as V3;
      const ay: V3 = [0, 1, 2].map((i) => (-fx[i] * sr + fy[i] * cr) * lobe.r[1]) as V3;
      const az: V3 = [0, 1, 2].map((i) => fz[i] * lobe.r[2]) as V3;
      if (lobe.kind !== 'dust') {
        const m = new THREE.Matrix3().set(ax[0], ay[0], az[0], ax[1], ay[1], az[1], ax[2], ay[2], az[2]).invert();
        item.shapes.push({ c: new THREE.Vector3(cx, cy, cz), inv: m, color: new THREE.Color(...lobe.color), gain: lobe.gain, noLabel: !!lobe.noLabel });
      }
      const want = Math.max(8, Math.round(lobe.n * share));
      const meanR = (lobe.r[0] + lobe.r[1] + lobe.r[2]) / 3;
      // 一团里叠在同一条视线上的小片有几十层：每片只给一点点亮度（暗尘每片只压暗一点点），叠起来才是云
      const k = lobe.gain * (lobe.kind === 'dust' ? 0.1 : 0.0115) * (300 / lobe.n) ** 0.5 * (lobe.n / want);
      let made = 0;
      for (let guard = 0; made < want && guard < want * 60; guard++) {
        const u: V3 = [rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1];
        const q = Math.hypot(u[0], u[1], u[2]);
        if (q > 1) continue;
        const lane = inLane(lobe, u);
        if (lobe.kind === 'dust' ? (lobe.lanes ? !lane : false) : lane) continue;
        // 云絮的疏密：外围稀、里面密，再由三维噪声拉出丝和团、留出空洞，免得像一个均匀的球
        const lump = smooth01(0.36, 0.72, noise3(u[0] * 2.2 + oi * 3.1, u[1] * 2.2 + 7.7, u[2] * 2.2 + lobe.r[0] * 0.37));
        if (rand() > Math.pow(1 - q * q, 0.7) * lump + 0.03) continue;
        made++;
        const size = meanR * (0.2 + 0.32 * rand()) * (1.2 - 0.45 * q);
        const px = cx + ax[0] * u[0] + ay[0] * u[1] + az[0] * u[2];
        const py = cy + ax[1] * u[0] + ay[1] * u[1] + az[1] * u[2];
        const pz = cz + ax[2] * u[0] + ay[2] * u[1] + az[2] * u[2];
        const b = k * (0.55 + 0.6 * rand()) * (1.15 - 0.4 * q);
        const white = lobe.kind === 'dust' ? 0 : (1 - q) * (1 - q) * 0.1;
        const col = lobe.color.map((v) => (v + (1 - v) * white) * b);
        (lobe.kind === 'dust' ? dust : emit).push([px, py, pz, size, rand() * Math.PI * 2, rand(), rand(), col[0], col[1], col[2]]);
      }
    }
    // 打乱次序：设备吃力时只画前一半，仍是均匀的一半
    const shuffle = (a: number[][]) => {
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    if (emit.length) {
      item.emit = this.puffMesh(shuffle(emit), false);
      item.emitN = emit.length;
      item.root.add(item.emit);
    }
    if (dust.length) {
      item.dust = this.puffMesh(shuffle(dust), true);
      item.dustN = dust.length;
      item.root.add(item.dust);
    }
  }

  private puffMesh(rows: number[][], dust: boolean): THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
    const n = rows.length;
    const c = new Float32Array(n * 3);
    const p = new Float32Array(n * 4);
    const col = new Float32Array(n * 3);
    rows.forEach((r, i) => {
      c.set(r.slice(0, 3), i * 3);
      p.set(r.slice(3, 7), i * 4);
      col.set(r.slice(7, 10), i * 3);
    });
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = this.quad.index;
    geo.setAttribute('position', this.quad.getAttribute('position'));
    geo.setAttribute('aC', new THREE.InstancedBufferAttribute(c, 3));
    geo.setAttribute('aP', new THREE.InstancedBufferAttribute(p, 4));
    geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3));
    geo.instanceCount = n;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uNoise: { value: this.noise }, uOpacity: { value: 0 } },
      vertexShader: PUFF_VERT,
      fragmentShader: dust ? DUST_FRAG : EMIT_FRAG,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
    });
    // 发光：结果 = 本身的光 + 身后 ×（1 − 一点点遮挡）
    mat.blendSrc = THREE.OneFactor;
    mat.blendDst = THREE.OneMinusSrcAlphaFactor;
    mat.blendSrcAlpha = THREE.ZeroFactor;
    mat.blendDstAlpha = THREE.OneFactor;
    if (dust) {
      // 压暗身后：结果 = 身后 ×（1 − α）
      mat.blendSrc = THREE.ZeroFactor;
      mat.blendDst = THREE.OneMinusSrcAlphaFactor;
      mat.blendSrcAlpha = THREE.ZeroFactor;
      mat.blendDstAlpha = THREE.OneFactor;
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = dust ? 43 : 42;
    return mesh;
  }

  private buildCluster(item: Item, share: number, oi: number): void {
    const cl = item.obj.cluster;
    if (!cl) return;
    const rand = rng(9100 + oi * 17);
    const n = Math.max(6, Math.round(cl.n * (cl.n > 400 ? share : 1)));
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const lum = new Float32Array(n);
    // 礁湖星云里的年轻星团 NGC 6530 在星云东半边
    const shift = item.obj.id === 'm8' ? skyFrame([item.center.x, item.center.y, item.center.z])[0].map((v) => v * 12) : [0, 0, 0];
    for (let i = 0; i < n; i++) {
      // 中心密、外围稀（近似 King 分布）：半径取 core·tan(…) 截在 radius
      let r = 0;
      do r = cl.core * Math.tan(rand() * Math.atan(cl.radius / cl.core));
      while (r > cl.radius);
      const u = rand() * 2 - 1;
      const t = rand() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      pos.set([s * Math.cos(t) * r + shift[0], u * r + shift[1], s * Math.sin(t) * r + shift[2]], i * 3);
      // 年轻星团：少数很亮的蓝白星、多数暗一些；年老的：偏黄，少数红巨星
      const x = rand();
      const bright = Math.pow(x, 6);
      lum[i] = cl.age > 0.5 ? 0.6 + bright * 30 : 0.8 + bright * 60;
      const warm = cl.age > 0.5 ? 0.55 + rand() * 0.45 : rand() < 0.08 ? 0.9 : rand() * 0.25;
      col.set([0.7 + 0.3 * warm, 0.78 + 0.08 * warm, 1.0 - 0.42 * warm], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aLum', new THREE.BufferAttribute(lum, 1));
    item.stars = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { uPx: { value: 1 }, uGain: { value: 1 }, uOpacity: { value: 0 } },
        vertexColors: true,
        vertexShader: STAR_VERT,
        fragmentShader: STAR_FRAG,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      }),
    );
    item.stars.frustumCulled = false;
    item.stars.renderOrder = 44;
    item.root.add(item.stars);
  }

  /** 设备吃力时：星云片只画一半（亮度补回来） */
  public reduce(): void {
    if (this.half) return;
    this.half = true;
    for (const it of this.items) {
      if (it.emit) it.emit.geometry.instanceCount = Math.ceil(it.emitN / 2);
      if (it.dust) it.dust.geometry.instanceCount = Math.ceil(it.dustN / 2);
    }
  }

  /**
   * deepPos = 镜头在银河坐标里的位置（银河单位），anchor = 太阳的位置，deepQuat = 银河坐标到世界的转角。
   * 每个天体自己是一组，按「镜头在哪」摆到镜头跟前（单位光年，数字小，不丢精度）。
   */
  public update(camera: THREE.Camera, deepPos: THREE.Vector3, anchor: THREE.Vector3, deepQuat: THREE.Quaternion, level: number, pixelRatio: number, dtSec: number): void {
    this.camLy.copy(deepPos).sub(anchor).multiplyScalar(LY_PER_UNIT);
    let fr = 0;
    let fg = 0;
    let fb = 0;
    for (const it of this.items) {
      const op = smooth01(it.from, it.from + 0.05, level) * (1 - smooth01(it.to - 0.04, it.to, level));
      it.opacity = op;
      it.root.visible = op > 0.004;
      if (!it.root.visible) continue;
      it.root.quaternion.copy(deepQuat);
      it.root.position.copy(it.center).sub(this.camLy).applyQuaternion(deepQuat).add(camera.position);
      it.root.updateMatrixWorld();
      const boost = this.half ? 2 : 1;
      if (it.emit) it.emit.material.uniforms.uOpacity.value = op * boost;
      if (it.dust) it.dust.material.uniforms.uOpacity.value = op * boost;
      if (it.stars) {
        const dc = this.tmp.copy(this.camLy).sub(it.center).length();
        const u = it.stars.material.uniforms;
        u.uPx.value = pixelRatio;
        // 曝光随离星团多远放大：远看是一团光，近看一颗颗
        u.uGain.value = (it.obj.cluster?.gain ?? 1) * (1 + (dc / 40) * (dc / 40));
        u.uOpacity.value = op;
      }
      // 镜头所在处的密度（在哪一团里面），给全屏光雾
      this.tmp.copy(this.camLy).sub(it.center);
      for (const sh of it.shapes) {
        const q = this.tmp.clone().sub(sh.c).applyMatrix3(sh.inv).length();
        if (q > 1.8) continue;
        const d = Math.exp(-q * q * 2.2) * sh.gain * op * 0.16;
        fr += sh.color.r * d;
        fg += sh.color.g * d;
        fb += sh.color.b * d;
      }
    }
    this.fogCol.setRGB(Math.min(fr, 0.32), Math.min(fg, 0.32), Math.min(fb, 0.32));
    this.fog.visible = fr + fg + fb > 0.004;
    if (this.fog.visible) {
      const u = this.fog.material.uniforms;
      (u.uFog.value as THREE.Vector3).set(this.fogCol.r, this.fogCol.g, this.fogCol.b);
      u.uDrift.value += dtSec * 0.02;
    }
  }

  /** 名称：显形以后、擦身而过之前标出来；标在这片星云里最靠近视线正中的那一团上（ρ 云很大，中心常在画外） */
  public labels(level: number, camera: THREE.Camera, push: (id: NebulaId, zh: string, en: string, world: THREE.Vector3, alpha: number) => void): void {
    camera.getWorldDirection(this.fwd);
    for (const it of this.items) {
      if (!it.root.visible) continue;
      const span = it.obj.pass ? [it.to - 0.2, it.to - 0.15, it.to - 0.07, it.to - 0.05] : [3.1, 3.16, 3.3, 3.34];
      const alpha = smooth01(span[0], span[1], level) * (1 - smooth01(span[2], span[3], level)) * it.opacity;
      if (alpha < 0.05) continue;
      let best = -2;
      for (const c of [null, ...it.shapes.filter((sh) => !sh.noLabel).map((sh) => sh.c)]) {
        this.probe.set(0, 0, 0);
        if (c) this.probe.copy(c);
        this.probe.applyMatrix4(it.root.matrixWorld);
        const dot = this.dir.copy(this.probe).sub(camera.position).normalize().dot(this.fwd);
        if (dot > best) {
          best = dot;
          this.tmp.copy(this.probe);
        }
      }
      push(it.obj.id, it.obj.zh, it.obj.en, this.tmp, alpha);
    }
  }

  public dispose(): void {
    for (const it of this.items) {
      it.emit?.geometry.dispose();
      it.emit?.material.dispose();
      it.dust?.geometry.dispose();
      it.dust?.material.dispose();
      it.stars?.geometry.dispose();
      it.stars?.material.dispose();
    }
    this.quad.dispose();
    this.fog.geometry.dispose();
    this.fog.material.dispose();
    this.noise.dispose();
  }
}
