/**
 * 远方的宇宙网与终点微光（事项 216 第五轮，D-582；在按需下载的飞行包里）。
 *
 * 第四轮的结尾是回望着退远；第五轮起出了仙女座一直朝前飞。这一层沿飞出去的那条直线（galactic.ts 的 EXIT_DIR）
 * 按距离量级摆星系群、星系团和连成纤维的星系：离出发点越远，结构越大（自相似），所以越飞越快时身旁一直有东西掠过，
 * 镜头会穿过纤维、擦过星系团。这是压近了的示意（同第四轮的宇宙网），不对应具体的真实星系团，不标名。
 * 越接近「无限」越稀越暗，最后只剩正前方一点微光（原来在主场景包里，挪到这里，放在前进方向上）。
 * 坐标单位是银河单位（1 单位约 1540 光年），与银河模型同一个坐标系。
 */
import * as THREE from 'three';
import { EXIT_DIR, PANORAMA_POS, type Vec3 } from '../../data/cosmicJourney/galactic';
import { exitAlong } from '../../data/cosmicJourney/deepPath';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { smooth01 } from './cosmicShared';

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

const WEB_VERT = /* glsl */ `
  attribute float aSize;
  attribute vec3 aCol;
  attribute vec2 aTile;
  uniform float uFocal;
  uniform float uMaxPx;
  uniform float uAlpha;
  varying vec3 vCol;
  varying vec2 vTile;
  varying float vPx;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float dist = max(1.0, -mv.z);
    float px = aSize * uFocal / dist;
    vPx = px;
    gl_PointSize = clamp(px, 1.2, uMaxPx);
    // 小于一个像素的按面积减亮，不闪；大到画不下（已经贴着掠过）就淡掉
    float a = uAlpha * min(1.0, px * px * 0.6) * (1.0 - smoothstep(uMaxPx * 0.55, uMaxPx, px));
    vCol = aCol * a;
    vTile = aTile;
    gl_Position = mv.z > -1.0 || a < 0.002 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
  }
`;
const WEB_FRAG = /* glsl */ `
  uniform sampler2D tAtlas;
  uniform float uAtlasReady;
  varying vec3 vCol;
  varying vec2 vTile;
  varying float vPx;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c) * 2.0;
    if (d > 1.0) discard;
    vec3 col = vCol * exp(-d * d * 5.0);
    float big = smoothstep(6.0, 15.0, vPx) * uAtlasReady;
    if (big > 0.001) {
      float cs = cos(vTile.y);
      float sn = sin(vTile.y);
      vec2 rc = vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs);
      float row = floor(vTile.x * 0.25);
      float ci = vTile.x - row * 4.0;
      vec3 tex = texture2D(tAtlas, (vec2(ci, 3.0 - row) + clamp(rc * 0.92 + 0.5, 0.02, 0.98)) * 0.25).rgb;
      float luma = dot(tex, vec3(0.299, 0.587, 0.114));
      col = mix(col, mix(vec3(luma), tex, 0.75) * normalize(vCol + 0.001) * length(vCol) * 1.5 * (1.0 - smoothstep(0.78, 1.0, d)), big);
    }
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;
const LIGHT_VERT = /* glsl */ `
  varying vec2 vP;
  void main() {
    vP = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const LIGHT_FRAG = /* glsl */ `
  uniform float uOpacity;
  uniform vec3 uColor;
  varying vec2 vP;
  void main() {
    float r = length(vP);
    float core = exp(-r * r * 900.0);
    float halo = exp(-r * 9.0) * 0.1 + exp(-r * r * 60.0) * 0.18;
    float a = (core + halo) * (1.0 - smoothstep(0.8, 1.0, r));
    gl_FragColor = vec4(uColor * a * uOpacity, 1.0);
    #include <colorspace_fragment>
  }
`;

/** 这一层从沿线多远开始、到多远为止（银河单位） */
const FROM = 2.4e4;
const TO = 2.6e6;

export class FarWeb {
  public readonly group = new THREE.Group();
  private readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly light: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly atlas: THREE.Texture;
  private readonly fwd = new THREE.Vector3();
  private readonly tmp = new THREE.Vector3();

  constructor(lowPower: boolean, warm: THREE.Color, cool: THREE.Color) {
    const rand = rng(20261224);
    const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-6, rand()))) * Math.cos(2 * Math.PI * rand());
    const dir: Vec3 = EXIT_DIR;
    const a = new THREE.Vector3(0, 1, 0).cross(new THREE.Vector3(...dir)).normalize();
    const b = new THREE.Vector3().crossVectors(new THREE.Vector3(...dir), a);
    const onRoute = (along: number, offAng: number, spin: number, out: THREE.Vector3) => {
      const off = along * Math.tan(offAng);
      return out
        .set(PANORAMA_POS[0] + dir[0] * along, PANORAMA_POS[1] + dir[1] * along, PANORAMA_POS[2] + dir[2] * along)
        .addScaledVector(a, Math.cos(spin) * off)
        .addScaledVector(b, Math.sin(spin) * off);
    };
    const rows: number[] = [];
    const add = (p: THREE.Vector3, size: number, tint: number, bright: number) => {
      const c = warm.clone().lerp(cool, tint).multiplyScalar(bright);
      rows.push(p.x, p.y, p.z, size, c.r, c.g, c.b, Math.floor(rand() * 16), rand() * Math.PI * 2);
    };
    const s = lowPower ? 0.45 : 1;
    // 1. 星系团：沿线每个距离量级一样多，偏离航线 3 到 22 度；每五个里有一个只偏 1 到 2.5 度（擦身而过）
    const clusters: { p: THREE.Vector3; r: number; d: number }[] = [];
    const nc = 64;
    for (let i = 0; i < nc; i++) {
      const d = FROM * Math.pow(TO / FROM, (i + rand() * 0.8) / nc);
      const ang = (i % 5 === 2 ? 1 + rand() * 1.5 : 3 + rand() * 19) * (Math.PI / 180);
      const p = onRoute(d, ang, rand() * Math.PI * 2, new THREE.Vector3());
      const r = d * (0.02 + rand() * 0.02);
      clusters.push({ p, r, d });
      const n = Math.round((60 + rand() * 70) * s);
      for (let k = 0; k < n; k++) {
        const q = this.tmp.set(gauss(), gauss() * 0.8, gauss()).multiplyScalar(r * 0.45).add(p);
        add(q, d * 0.0016 * (0.5 + Math.pow(rand(), 3) * 2.5), rand() * 0.4, 0.9 + rand() * 0.5);
      }
      // 中央一颗大的椭圆星系
      add(p, d * 0.006, 0.05, 1.5);
    }
    // 2. 纤维：相邻和隔一个的星系团连起来，略弯；星系沿线分布，横向很细
    const fil = (from: { p: THREE.Vector3; d: number }, to: { p: THREE.Vector3; d: number }) => {
      const bend = new THREE.Vector3(gauss(), gauss(), gauss()).multiplyScalar((from.d + to.d) * 0.02);
      const n = Math.round((50 + rand() * 40) * s);
      for (let k = 0; k < n; k++) {
        const t = rand();
        const w = (from.d + (to.d - from.d) * t) * 0.006 * (0.6 + rand());
        const q = this.tmp
          .copy(from.p)
          .lerp(to.p, t)
          .addScaledVector(bend, Math.sin(Math.PI * t))
          .add(new THREE.Vector3(gauss() * w, gauss() * w, gauss() * w));
        add(q, (from.d + (to.d - from.d) * t) * 0.0013 * (0.5 + Math.pow(rand(), 3) * 2.2), 0.3 + rand() * 0.7, 0.8 + rand() * 0.4);
      }
    };
    for (let i = 0; i < nc - 1; i++) {
      fil(clusters[i], clusters[i + 1]);
      if (i < nc - 2 && rand() < 0.6) fil(clusters[i], clusters[i + 2]);
    }
    // 3. 星系群：小小的一撮，散在纤维之间
    const ng = Math.round(150 * s);
    for (let i = 0; i < ng; i++) {
      const d = FROM * Math.pow(TO / FROM, rand());
      const p = onRoute(d, (1.5 + rand() * 24) * (Math.PI / 180), rand() * Math.PI * 2, new THREE.Vector3());
      const n = 4 + Math.floor(rand() * 9);
      for (let k = 0; k < n; k++) add(this.tmp.set(gauss(), gauss(), gauss()).multiplyScalar(d * 0.006).add(p), d * 0.0014 * (0.5 + rand() * 1.5), 0.25 + rand() * 0.75, 0.8 + rand() * 0.4);
    }
    const n = rows.length / 9;
    const pos = new Float32Array(n * 3);
    const size = new Float32Array(n);
    const col = new Float32Array(n * 3);
    const tile = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const r = i * 9;
      pos.set([rows[r], rows[r + 1], rows[r + 2]], i * 3);
      size[i] = rows[r + 3];
      col.set([rows[r + 4], rows[r + 5], rows[r + 6]], i * 3);
      tile.set([rows[r + 7], rows[r + 8]], i * 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aTile', new THREE.BufferAttribute(tile, 2));
    // 同一张深场星系图集（主场景包里的宇宙网已经下载过，这里从缓存取）
    this.atlas = new THREE.TextureLoader().load(resolveAssetUrl('/cosmic/deep_field_galaxies.webp'), () => {
      this.points.material.uniforms.uAtlasReady.value = 1;
    });
    this.atlas.colorSpace = THREE.SRGBColorSpace;
    this.points = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { tAtlas: { value: this.atlas }, uAtlasReady: { value: 0 }, uFocal: { value: 1000 }, uMaxPx: { value: lowPower ? 120 : 170 }, uAlpha: { value: 0 } },
        vertexShader: WEB_VERT,
        fragmentShader: WEB_FRAG,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 38;
    this.points.visible = false;
    this.group.add(this.points);

    this.light = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: { uOpacity: { value: 0 }, uColor: { value: warm.clone().lerp(new THREE.Color(1, 1, 1), 0.4) } },
        vertexShader: LIGHT_VERT,
        fragmentShader: LIGHT_FRAG,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.light.renderOrder = 60;
    this.light.visible = false;
    this.light.frustumCulled = false;
    this.group.add(this.light);
  }

  /** deepPos = 镜头在银河坐标里的位置（银河单位），deepQuat = 银河坐标到世界的转角 */
  public update(camera: THREE.PerspectiveCamera, deepPos: THREE.Vector3, deepQuat: THREE.Quaternion, level: number, viewportH: number, pixelRatio: number, elapsedSec: number): void {
    // 出了仙女座才有；越接近「无限」越稀越暗
    const alpha = smooth01(4.6, 5.25, level) * (1 - smooth01(6.5, 7.05, level));
    this.points.visible = alpha > 0.004;
    if (this.points.visible) {
      this.points.quaternion.copy(deepQuat);
      this.points.position.copy(deepPos).applyQuaternion(deepQuat).negate().add(camera.position);
      this.points.updateMatrixWorld();
      const u = this.points.material.uniforms;
      u.uFocal.value = (viewportH * pixelRatio) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)));
      u.uAlpha.value = alpha;
    }
    // 终点微光：前进方向正前方很远处
    const lightVis = smooth01(6.2, 6.9, level);
    this.light.visible = lightVis > 0.003;
    if (this.light.visible) {
      const r = Math.max(2000, exitAlong(level) * 0.01);
      this.fwd.set(EXIT_DIR[0], EXIT_DIR[1], EXIT_DIR[2]).applyQuaternion(deepQuat);
      this.light.position.copy(camera.position).addScaledVector(this.fwd, r);
      this.light.quaternion.copy(camera.quaternion);
      this.light.scale.setScalar(r * 0.085);
      this.light.updateMatrixWorld();
      this.light.material.uniforms.uOpacity.value = lightVis * 0.8 * (1 + Math.sin(elapsedSec * 0.5) * 0.06);
    }
  }

  public dispose(): void {
    this.points.geometry.dispose();
    this.points.material.dispose();
    this.light.geometry.dispose();
    this.light.material.dispose();
    this.atlas.dispose();
  }
}
