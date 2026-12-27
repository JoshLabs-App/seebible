/**
 * 小行星带（事项 216 第三轮；第四轮改外观）：火星与木星轨道之间的一段岩块，飞行路径从中穿过。
 *
 * 岩块是一个细分过的球按噪声把表面推出凹凸，法线按凹凸后的表面算（圆润，没有多面体的硬棱）；
 * 每块随机转向、随机拉长压扁，颜色在暗灰、灰、土黄三类之间变化，表面带斑驳。光只来自太阳
 * （太阳系坐标的原点），背光的一面几乎全黑。远处另有一层很淡的尘。
 * 一次画完（实例化），数量按设备降级；挂在太阳系整组下面，跟着太阳系一起缩放。
 * 真实的小行星带极空旷，这里为了看得见把密度夸大了，只在飞过时显现。
 */
import * as THREE from 'three';
import { BELT_PHASE, BELT_RADIUS } from './flightPath';

/** 三维的平滑噪声（0 到 1），只在建模时用 */
function noise3(x: number, y: number, z: number): number {
  const h = (i: number, j: number, k: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const f = (t: number) => t * t * (3 - 2 * t);
  const u = f(x - xi);
  const v = f(y - yi);
  const w = f(z - zi);
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  return mix(
    mix(mix(h(xi, yi, zi), h(xi + 1, yi, zi), u), mix(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v),
    mix(mix(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), mix(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v),
    w,
  );
}
/** 这个方向上岩块表面离中心多远：大起伏加小起伏，再压出两三个浅坑 */
function rockRadius(x: number, y: number, z: number): number {
  const big = noise3(x * 1.15 + 3.1, y * 1.15 + 7.7, z * 1.15 + 1.3);
  const mid = noise3(x * 2.6 + 11.2, y * 2.6 + 5.4, z * 2.6 + 9.8);
  const dent = Math.max(0, noise3(x * 1.9 + 21.5, y * 1.9 + 2.2, z * 1.9 + 14.1) - 0.62);
  return 0.72 + big * 0.42 + mid * 0.14 - dent * 0.55;
}

function buildRock(detail: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const nor = new Float32Array(pos.count * 3);
  const d = new THREE.Vector3();
  const t1 = new THREE.Vector3();
  const t2 = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const at = (v: THREE.Vector3, out: THREE.Vector3) => out.copy(v).normalize().multiplyScalar(rockRadius(v.x, v.y, v.z));
  const e = 0.035;
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    // 法线取凹凸后表面的两个切向之差：同一个位置的重复顶点算出来一样，所以着色是连续的
    t1.set(d.y, -d.x, 0);
    if (t1.lengthSq() < 0.01) t1.set(0, d.z, -d.y);
    t1.normalize();
    t2.crossVectors(d, t1);
    at(d, a);
    at(c.copy(d).addScaledVector(t1, e), b).sub(a);
    at(c.copy(d).addScaledVector(t2, e), c).sub(a);
    b.cross(c).normalize();
    if (b.dot(d) < 0) b.negate();
    pos.setXYZ(i, a.x, a.y, a.z);
    nor[i * 3] = b.x;
    nor[i * 3 + 1] = b.y;
    nor[i * 3 + 2] = b.z;
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return geo;
}

export class AsteroidBelt {
  /** 岩块与尘（挂到太阳系整组下面） */
  public readonly mesh = new THREE.Group();
  private readonly rocks: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly dust: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(count: number) {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: { uOpacity: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vToSun;
        varying vec3 vObj;
        varying float vTone;
        void main() {
          mat3 m = mat3(instanceMatrix);
          vec4 lp = instanceMatrix * vec4(position, 1.0);
          // 岩块是拉长压扁过的：法线要除以各轴缩放的平方再转
          vec3 s2 = vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]));
          vNormal = normalize(m * (normal / s2));
          // 太阳在太阳系坐标的原点
          vToSun = normalize(-lp.xyz);
          vObj = position;
          vTone = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          gl_Position = projectionMatrix * modelViewMatrix * lp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying vec3 vNormal;
        varying vec3 vToSun;
        varying vec3 vObj;
        varying float vTone;
        float hash(vec3 p) {
          return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
        }
        float noise(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
            f.z);
        }
        void main() {
          // 三类岩石：暗灰（碳质）、灰（金属质）、土黄（石质）
          vec3 rock = vTone < 0.5 ? mix(vec3(0.2, 0.19, 0.185), vec3(0.34, 0.33, 0.32), vTone * 2.0)
                                  : mix(vec3(0.4, 0.39, 0.385), vec3(0.52, 0.45, 0.36), vTone * 2.0 - 1.0);
          vec3 q = vObj * 3.2 + vTone * 17.0;
          float mottle = noise(q) * 0.6 + noise(q * 2.7) * 0.4;
          rock *= 0.58 + 0.62 * mottle;
          // 朝太阳的一面亮，晨昏线是柔的，背面只留一点点星光
          float lit = smoothstep(-0.08, 0.85, dot(normalize(vNormal), normalize(vToSun)));
          gl_FragColor = vec4(rock * (0.035 + 1.15 * lit), uOpacity);
          #include <colorspace_fragment>
        }
      `,
    });
    this.rocks = new THREE.InstancedMesh(buildRock(count > 400 ? 3 : 2), mat, count);
    this.rocks.frustumCulled = false;
    let seed = 216;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const place = (spread: number) => {
      // 集中在飞行路径穿过的那一段弧上，越靠近带的中线越密
      const phase = BELT_PHASE + (rnd() - 0.5) * 0.84 * spread;
      const r = BELT_RADIUS + (rnd() + rnd() - 1) * 2.2 * spread;
      const y = (rnd() + rnd() - 1) * 0.85 * spread + 0.2;
      p.set(Math.cos(phase) * r, y, Math.sin(phase) * r);
    };
    for (let i = 0; i < count; i++) {
      place(1);
      // 大小差得很开：少数大块，多数是小石子
      const pick = rnd();
      const size = pick < 0.04 ? 0.034 + rnd() * 0.03 : pick < 0.3 ? 0.014 + rnd() * 0.018 : 0.004 + rnd() * 0.01;
      s.set(size * (0.62 + rnd() * 0.5), size * (0.5 + rnd() * 0.45), size * (0.62 + rnd() * 0.5));
      e.set(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28);
      q.setFromEuler(e);
      m.compose(p, q, s);
      this.rocks.setMatrixAt(i, m);
    }
    this.rocks.instanceMatrix.needsUpdate = true;

    // 尘：比岩块多几倍的细点，铺得更开，很淡
    const dustCount = count * 3;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      place(1.5);
      dustPos[i * 3] = p.x;
      dustPos[i * 3 + 1] = p.y;
      dustPos[i * 3 + 2] = p.z;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    this.dust = new THREE.Points(
      dustGeo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uOpacity: { value: 0 }, uPx: { value: 2 } },
        vertexShader: /* glsl */ `
          uniform float uPx;
          varying float vFade;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            float d = max(0.05, -mv.z);
            gl_PointSize = uPx * clamp(0.9 / d, 0.7, 2.2);
            // 贴到镜头跟前的不画，免得糊成一片
            vFade = smoothstep(0.15, 0.7, d) * (1.0 - smoothstep(9.0, 16.0, d));
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uOpacity;
          varying float vFade;
          void main() {
            float r = length(gl_PointCoord - 0.5) * 2.0;
            gl_FragColor = vec4(vec3(0.62, 0.56, 0.48) * (1.0 - smoothstep(0.2, 1.0, r)) * 0.34 * vFade * uOpacity, 1.0);
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.dust.frustumCulled = false;
    this.mesh.add(this.rocks, this.dust);
    this.mesh.visible = false;
  }

  public setOpacity(opacity: number, pixelRatio = 2): void {
    this.mesh.visible = opacity > 0.01;
    this.rocks.material.uniforms.uOpacity.value = opacity;
    this.dust.material.uniforms.uOpacity.value = opacity;
    this.dust.material.uniforms.uPx.value = pixelRatio;
  }

  public dispose(): void {
    this.rocks.geometry.dispose();
    this.rocks.material.dispose();
    this.dust.geometry.dispose();
    this.dust.material.dispose();
  }
}
