/**
 * 银河系之外的深空（事项 216）：本星系群 到 星系场 到 宇宙网 到 一点微光。
 *
 * 取代原来这一段的霓虹星云与「创世之柱」贴图（星云比星系还大，尺度不对，也太艳）。
 * 1. 本星系群：仙女座星系、三角座星系、大小麦哲伦云，四张带倾角的星系盘，跟着银河系一起缩小。
 *    彼此的距离比真实压近了约五倍，否则同一个画面里放不下（docs/COSMIC-JOURNEY.md 写明）。
 * 2. 宇宙网：几万个星系点沿「节点 + 丝」分布，中间留空洞；近处的点足够大时换成深场星系图集里的真星系样子。
 *    整张网随层级缩小，最后收成一小团光。
 * 3. 终点微光：第五轮（D-582）起挪进按需下载的飞行包（farWeb.ts），放在正前方。
 */

import * as THREE from 'three';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { type DeferredTextureGate, loadTextureDeferred } from './deferredTextureGate';
import { ANDROMEDA_ALONG, EXIT_DIR, LOCAL_GROUP_PLACED, PANORAMA_POS, WEB_LOCAL_HOLE, WEB_UNIT } from '../../data/cosmicJourney/galacticMain';

function smooth01(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/** 确定性随机数（同一张网每次都一样，星系不会每次进来换位置） */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GALAXY_VERT = /* glsl */ `
  varying vec2 vP;
  void main() {
    vP = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GALAXY_FRAG = /* glsl */ `
  uniform float uArms;
  uniform float uWind;
  uniform float uBulge;
  uniform float uIrr;
  uniform float uSeed;
  uniform float uOpacity;
  uniform vec3 uWarm;
  uniform vec3 uCool;
  varying vec2 vP;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 345.45));
    p += dot(p, p + 34.345);
    return fract(p.x * p.y);
  }
  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise2(p);
      p = p * 2.03 + vec2(17.3, 9.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 p = vP;
    float r = length(p);
    if (r > 1.0) discard;
    float ang = atan(p.y, p.x);
    float n1 = fbm(p * 2.6 + uSeed);
    float n2 = fbm(p * 8.0 + uSeed * 1.7);
    float n3 = fbm(p * 22.0 + uSeed * 0.3);

    float disc = exp(-r * 3.4);
    float phase = uArms * (ang - uWind * log(r + 0.06)) + (n1 - 0.5) * 3.2;
    float arm = pow(0.5 + 0.5 * cos(phase), 2.6);
    float armMask = smoothstep(0.07, 0.24, r) * (1.0 - smoothstep(0.78, 1.0, r));
    float spiral = mix(1.0, 0.3 + 1.45 * arm, armMask * (1.0 - uIrr) * 0.85);
    float clump = mix(1.0, 0.35 + 1.5 * n2, 0.5 + 0.5 * uIrr);
    // 尘埃带：贴着旋臂内侧的暗条
    float dust = pow(0.5 + 0.5 * cos(phase + 1.25), 5.0) * armMask * (1.0 - uIrr) * (0.45 + 0.55 * n3);
    float bulge = exp(-(r * r) / (uBulge * uBulge));
    float bar = uIrr * exp(-(p.y * p.y) / 0.012 - (p.x * p.x) / 0.16) * 0.9;

    vec3 col = uCool * disc * spiral * clump * 1.55;
    col *= 1.0 - 0.62 * dust;
    col += uWarm * (bulge * 1.5 + bar);
    // 旋臂上零星的恒星形成区，只给一点点粉，不上霓虹
    float hii = smoothstep(0.74, 0.9, n3) * arm * armMask * (1.0 - uIrr * 0.5);
    col += vec3(0.95, 0.5, 0.56) * hii * disc * 0.9;
    float edge = 1.0 - smoothstep(0.72, 1.0, r);
    gl_FragColor = vec4(col * edge * uOpacity, 1.0);
    #include <colorspace_fragment>
  }
`;

const WEB_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aTint;
  attribute float aTile;
  attribute float aRot;
  uniform float uPxScale;
  uniform float uMaxPx;
  uniform float uAlpha;
  uniform float uNearFade;
  varying float vAlpha;
  varying float vTint;
  varying float vTile;
  varying float vRot;
  varying float vPx;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float dist = max(0.001, -mv.z);
    float px = aSize * uPxScale / dist;
    vPx = px;
    gl_PointSize = clamp(px, 1.25, uMaxPx);
    // 小于一个像素的点按面积减亮，不闪；贴到镜头跟前的淡掉，不糊成一大片
    float sub = min(1.0, px * px * 0.64);
    float nearFade = smoothstep(uNearFade * 0.35, uNearFade, dist);
    vAlpha = uAlpha * sub * nearFade;
    vTint = aTint;
    vTile = aTile;
    vRot = aRot;
    gl_Position = projectionMatrix * mv;
  }
`;

const WEB_FRAG = /* glsl */ `
  uniform sampler2D tAtlas;
  uniform float uAtlasReady;
  uniform vec3 uWarm;
  uniform vec3 uCool;
  varying float vAlpha;
  varying float vTint;
  varying float vTile;
  varying float vRot;
  varying float vPx;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float cs = cos(vRot);
    float sn = sin(vRot);
    vec2 rc = vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs);
    float d = length(c) * 2.0;
    float soft = exp(-d * d * 5.0);
    vec3 tint = mix(uWarm, uCool, vTint);
    vec3 col = tint * soft;
    float big = smoothstep(7.0, 16.0, vPx) * uAtlasReady;
    if (big > 0.001) {
      float row = floor(vTile * 0.25);
      float colIdx = vTile - row * 4.0;
      vec2 uv = (vec2(colIdx, 3.0 - row) + clamp(rc * 0.92 + 0.5, 0.02, 0.98)) * 0.25;
      vec3 tex = texture2D(tAtlas, uv).rgb;
      float luma = dot(tex, vec3(0.299, 0.587, 0.114));
      tex = mix(vec3(luma), tex, 0.72) * mix(vec3(1.0), tint, 0.35);
      float disk = 1.0 - smoothstep(0.78, 1.0, d);
      col = mix(col, tex * disk * 1.25, big);
    }
    gl_FragColor = vec4(col * vAlpha, 1.0);
    #include <colorspace_fragment>
  }
`;

/** 四个星系各自的样子：旋臂数、卷多紧、核球多大、多不规则（盘面倾斜多少度在 galactic.ts，已算进法线） */
const LOCAL_GROUP_LOOK = {
  andromeda: { arms: 2, wind: 3.4, bulge: 0.16, irr: 0, seed: 3.1, gain: 1.0 },
  triangulum: { arms: 3, wind: 2.2, bulge: 0.07, irr: 0.35, seed: 7.7, gain: 0.85 },
  lmc: { arms: 1, wind: 1.2, bulge: 0.05, irr: 1, seed: 1.3, gain: 0.9 },
  smc: { arms: 1, wind: 1.0, bulge: 0.05, irr: 1, seed: 5.9, gain: 0.8 },
} as const;
/**
 * 本星系群：位置是银河坐标里的真实方位与距离（src/data/cosmicJourney/galactic.ts，预先算好放在 galacticMain.ts），盘面朝向固定在空间里，
 * 镜头飞过时看到的是真的透视变化（事项 216 第四轮；以前是压近了摆、盘面跟着镜头转）。
 */
export const LOCAL_GROUP = LOCAL_GROUP_PLACED.map((place) => ({ ...place, ...LOCAL_GROUP_LOOK[place.id] }));
export interface DeepCosmosPalette {
  warm: THREE.Color;
  cool: THREE.Color;
}

export class DeepCosmosRenderer {
  /** 世界坐标下的终点微光 */
  public readonly group = new THREE.Group();
  /** 宇宙网：固定在银河坐标里（由总控挂到深空那一组下面） */
  public readonly webGroup = new THREE.Group();
  /** 本星系群：固定在银河坐标里 */
  public readonly localGroup = new THREE.Group();

  private readonly galaxyMats: THREE.ShaderMaterial[] = [];
  private readonly galaxyGains: number[] = [];
  private webPoints!: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private atlasTex: THREE.Texture;
  private disposed = false;

  constructor(palette: DeepCosmosPalette, onReady?: () => void, gate?: DeferredTextureGate) {
    const warm = palette.warm.clone().lerp(new THREE.Color(1, 1, 1), 0.35);
    const cool = palette.cool.clone().lerp(new THREE.Color(1, 1, 1), 0.55);

    for (const g of LOCAL_GROUP) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uArms: { value: g.arms },
          uWind: { value: g.wind },
          uBulge: { value: g.bulge },
          uIrr: { value: g.irr },
          uSeed: { value: g.seed },
          uOpacity: { value: 0 },
          uWarm: { value: warm.clone() },
          uCool: { value: cool.clone() },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: GALAXY_VERT,
        fragmentShader: GALAXY_FRAG,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(g.radius * 2, g.radius * 2), mat);
      mesh.position.set(g.pos[0], g.pos[1], g.pos[2]);
      this.localGroup.add(mesh);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(g.normal[0], g.normal[1], g.normal[2]));
      this.galaxyMats.push(mat);
      this.galaxyGains.push(g.gain);
    }

    this.atlasTex = loadTextureDeferred(gate, resolveAssetUrl('/cosmic/deep_field_galaxies.webp'), () => {
      if (this.disposed) return;
      this.webPoints.material.uniforms.uAtlasReady.value = 1;
      onReady?.();
    });
    this.atlasTex.colorSpace = THREE.SRGBColorSpace;

    this.buildCosmicWeb(warm, cool);
    this.webGroup.scale.setScalar(WEB_UNIT);
    this.webGroup.rotation.set(0.18, 0.6, 0);

  }

  private buildCosmicWeb(warm: THREE.Color, cool: THREE.Color): void {
    const lowPower =
      typeof window !== 'undefined' &&
      (window.innerWidth < 720 || (navigator.hardwareConcurrency || 8) <= 4);
    const count = lowPower ? 20000 : 46000;
    const rand = mulberry32(20261223);
    const gauss = () => {
      const u = Math.max(1e-6, rand());
      const v = rand();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    };
    const R = 1000;

    // 1. 节点（星系团）：球内随机撒，中心留一个放银河系的位置
    const nodes: { p: THREE.Vector3; w: number }[] = [{ p: new THREE.Vector3(0, 0, 0), w: 0.5 }];
    while (nodes.length < 78) {
      const p = new THREE.Vector3(rand() * 2 - 1, (rand() * 2 - 1) * 0.82, rand() * 2 - 1);
      if (p.length() > 1) continue;
      p.multiplyScalar(R);
      if (nodes.some((n) => n.p.distanceTo(p) < R * 0.2)) continue;
      nodes.push({ p, w: 0.4 + rand() * 1.2 });
    }
    // 2. 丝：每个节点连到最近的两三个邻居
    const edges: [number, number][] = [];
    const seen = new Set<string>();
    nodes.forEach((n, i) => {
      const near = nodes
        .map((m, j) => ({ j, d: m.p.distanceTo(n.p) }))
        .filter((x) => x.j !== i)
        .sort((a, b) => a.d - b.d)
        .slice(0, rand() < 0.45 ? 3 : 2);
      for (const x of near) {
        const key = i < x.j ? `${i}_${x.j}` : `${x.j}_${i}`;
        if (seen.has(key)) continue;
        seen.add(key);
        edges.push([i, x.j]);
      }
    });
    const edgeBend = edges.map(() => new THREE.Vector3(gauss(), gauss(), gauss()).multiplyScalar(R * 0.045));
    const totalNodeW = nodes.reduce((s, n) => s + n.w, 0);

    const pos = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const tint = new Float32Array(count);
    const tile = new Float32Array(count);
    const rot = new Float32Array(count);
    const tmp = new THREE.Vector3();
    const route = lowPower ? 220 : 320;
    const routeStart = new THREE.Vector3(PANORAMA_POS[0], PANORAMA_POS[1], PANORAMA_POS[2]);
    const routeDir = new THREE.Vector3(EXIT_DIR[0], EXIT_DIR[1], EXIT_DIR[2]);
    const sideA = new THREE.Vector3(0, 1, 0).cross(routeDir).normalize();
    const sideB = new THREE.Vector3().crossVectors(routeDir, sideA);
    const toWeb = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.18, 0.6, 0)).invert();
    for (let i = 0; i < count; i++) {
      const kind = rand();
      let isCluster = false;
      if (kind < 0.24) {
        // 星系团：紧的一团，偏暖（椭圆星系多）
        let pick = rand() * totalNodeW;
        let node = nodes[0];
        for (const n of nodes) {
          pick -= n.w;
          if (pick <= 0) {
            node = n;
            break;
          }
        }
        const s = R * 0.03 * (0.6 + node.w * 0.5);
        tmp.set(gauss() * s, gauss() * s, gauss() * s).add(node.p);
        isCluster = true;
      } else if (kind < 0.9) {
        // 丝：沿连线分布，略弯，横向很细
        const ei = Math.floor(rand() * edges.length);
        const [a, b] = edges[ei];
        const t = rand();
        const bow = Math.sin(Math.PI * t);
        const s = R * 0.014 * (0.6 + rand() * 0.9);
        tmp
          .copy(nodes[a].p)
          .lerp(nodes[b].p, t)
          .addScaledVector(edgeBend[ei], bow)
          .add(new THREE.Vector3(gauss() * s, gauss() * s, gauss() * s));
      } else {
        // 稀薄的场星系
        do {
          tmp.set(rand() * 2 - 1, (rand() * 2 - 1) * 0.82, rand() * 2 - 1);
        } while (tmp.length() > 1);
        tmp.multiplyScalar(R);
      }
      // 银河在网的原点：本星系群范围以内不放别的星系
      const fromHome = tmp.length();
      if (fromHome < WEB_LOCAL_HOLE) tmp.multiplyScalar((WEB_LOCAL_HOLE + fromHome * 0.6) / Math.max(1e-3, fromHome));
      if (i < route) {
        // 飞行路线两旁的星系：过了仙女座，沿那条直线每个距离量级放一样多，离直线 2 到 16 度。
        // 真实的星系际空间几乎全空；不这样摆，竖屏那么窄的画面里一路上什么也掠不过（示意，见文档）
        const far = 400 * Math.pow(86000 / 400, rand());
        const off = far * Math.tan((2 + rand() * 14) * (Math.PI / 180));
        const spin = rand() * Math.PI * 2;
        tmp
          .copy(routeStart)
          .addScaledVector(routeDir, ANDROMEDA_ALONG + far)
          .addScaledVector(sideA, Math.cos(spin) * off)
          .addScaledVector(sideB, Math.sin(spin) * off)
          .applyQuaternion(toWeb)
          .multiplyScalar(1 / WEB_UNIT);
      }
      pos[i * 3] = tmp.x;
      pos[i * 3 + 1] = tmp.y;
      pos[i * 3 + 2] = tmp.z;
      // 光度幂律分布：多数很暗，少数明亮
      const lum = Math.pow(rand(), 3.2);
      size[i] = i < route ? 4 + rand() * 7 : 2.4 + lum * 9.5;
      tint[i] = isCluster ? rand() * 0.45 : 0.3 + rand() * 0.7;
      tile[i] = Math.floor(rand() * 16);
      rot[i] = rand() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));
    geo.setAttribute('aTile', new THREE.BufferAttribute(tile, 1));
    geo.setAttribute('aRot', new THREE.BufferAttribute(rot, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R * 1.2);

    this.webPoints = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        uniforms: {
          tAtlas: { value: this.atlasTex },
          uAtlasReady: { value: 0 },
          uPxScale: { value: 1 },
          uMaxPx: { value: lowPower ? 150 : 210 },
          uAlpha: { value: 0 },
          uNearFade: { value: 8 },
          uWarm: { value: warm.clone() },
          uCool: { value: cool.clone() },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        vertexShader: WEB_VERT,
        fragmentShader: WEB_FRAG,
      }),
    );
    this.webPoints.frustumCulled = false;
    this.webGroup.add(this.webPoints);
  }

  /** 宇宙网整体缩放：ln 缩放随层级分段线性，星系场 到 丝状结构 到 一小团光 */
  public static webScale(level: number): number {
    const pts: [number, number][] = [
      [3.9, Math.log(2.6)],
      [4.25, Math.log(1.7)],
      [4.85, Math.log(0.62)],
      [5.6, Math.log(0.17)],
      [6.4, Math.log(0.06)],
      [7.2, Math.log(0.012)],
    ];
    if (level <= pts[0][0]) return Math.exp(pts[0][1]);
    for (let i = 0; i < pts.length - 1; i++) {
      if (level <= pts[i + 1][0]) {
        const t = (level - pts[i][0]) / (pts[i + 1][0] - pts[i][0]);
        return Math.exp(pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t);
      }
    }
    return Math.exp(pts[pts.length - 1][1]);
  }

  /**
   * deepDist = 镜头离银河多远（银河单位），camRadius = 环绕镜头的半径：二者之比决定星系点画多大
   * （离得越远，一个点代表的星系越多，画得相对大一些，叠成发光的丝）。
   */
  public update(
    _elapsedSec: number,
    level: number,
    camera: THREE.PerspectiveCamera,
    deepDist: number,
    camRadius: number,
    viewportH: number,
    pixelRatio: number,
  ): void {
    // 1. 本星系群：从进太空起就在天上（在银河里看是暗暗的一小团），飞出银河后亮起来
    const localVis = smooth01(1.3, 1.6, level) * (0.5 + 0.5 * smooth01(3.3, 3.7, level)) * (1 - smooth01(4.9, 5.5, level));
    this.localGroup.visible = localVis > 0.003;
    if (this.localGroup.visible) {
      for (let i = 0; i < this.galaxyMats.length; i++) this.galaxyMats[i].uniforms.uOpacity.value = localVis * this.galaxyGains[i];
    }

    // 2. 宇宙网：飞出银盘才显现
    const webVis = smooth01(3.32, 3.9, level) * (1 - smooth01(6.0, 6.65, level));
    this.webGroup.visible = webVis > 0.003;
    if (this.webGroup.visible) {
      const s = Math.min(2.6, (camRadius * WEB_UNIT) / Math.max(1, deepDist));
      const u = this.webPoints.material.uniforms;
      const focal = (viewportH * pixelRatio) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)));
      // 向前飞的一路星系画大一些（看得出是一个个小盘面；第五轮起结尾也朝前飞，不再缩回）
      const flying = smooth01(3.6, 4.3, level);
      u.uPxScale.value = focal * 0.16 * (1 + 1.3 * flying) * WEB_UNIT * Math.pow(s, -0.55);
      // 越远点越密，整体压暗一些，免得叠成一片白
      u.uAlpha.value = webVis * (1 - 0.4 * smooth01(5.2, 6.3, level));
      // 一个星系大到点画不下了（超过上限）就淡掉：它已经从身边掠过去了
      u.uNearFade.value = (4.5 * u.uPxScale.value) / u.uMaxPx.value;
    }
  }

  public dispose(): void {
    this.disposed = true;
    for (const m of this.galaxyMats) m.dispose();
    this.localGroup.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
    });
    this.webPoints.geometry.dispose();
    this.webPoints.material.dispose();
    this.atlasTex.dispose();
  }
}
