/**
 * 近邻恒星（事项 216 第四轮；在按需下载的飞行包里）：出太阳系后从身旁掠过的那一层星。
 *
 * 1. 真星：HYG 星表里 20 光年内的恒星和全天亮星（src/data/cosmicJourney/nearStarCatalog.ts），
 *    位置按真实的银道坐标与距离，颜色按色指数，亮度按绝对星等。太阳自己也是其中一颗：
 *    飞出去回头看，它就是身后的一颗普通的星。
 * 2. 示意的场星：20 光年以外到几千光年，按「每个距离量级一样多」撒一批，接到银河模型自己的星上。
 *    真实的恒星密度是均匀的，这样撒是为了越飞越快时身旁一直有星掠过；这批不标名。
 *
 * 坐标单位是光年，原点是太阳，轴向与银河坐标一致。亮度做了两处压缩：光度取 0.55 次方（否则红矮星
 * 贴到跟前也看不见）；曝光随离太阳的距离放大（否则飞到几百光年外，身旁的星全都暗得看不见）。
 */
import * as THREE from 'three';
import { LY_PER_UNIT, galacticDir } from '../../data/cosmicJourney/galactic';
import { NAMED_STAR_INDEX, decodeNearStars, type NamedStarKey } from '../../data/cosmicJourney/nearStarCatalog';
import { smooth01 } from './cosmicShared';

/** 色指数 B-V 对应的星光颜色（蓝白、白、黄白、橙、红） */
const BV_STOPS: readonly [number, number, number, number][] = [
  [-0.35, 0.62, 0.74, 1.0],
  [0.0, 0.82, 0.88, 1.0],
  [0.4, 1.0, 0.97, 0.93],
  [0.65, 1.0, 0.95, 0.86],
  [1.0, 1.0, 0.84, 0.64],
  [1.5, 1.0, 0.68, 0.44],
  [2.0, 1.0, 0.56, 0.36],
];
function starColor(bv: number, out: Float32Array, o: number): void {
  let i = 0;
  while (i < BV_STOPS.length - 2 && bv > BV_STOPS[i + 1][0]) i++;
  const a = BV_STOPS[i];
  const b = BV_STOPS[i + 1];
  const t = Math.max(0, Math.min(1, (bv - a[0]) / (b[0] - a[0])));
  for (let c = 0; c < 3; c++) out[o + c] = a[c + 1] + (b[c + 1] - a[c + 1]) * t;
}

/** 标名的恒星：只标这几颗（路径真的经过或转头时真的入画的） */
const LABELED: readonly NamedStarKey[] = ['proxima', 'alphaCen', 'sirius', 'barnard', 'antares'];

export class NearStars {
  public readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** 标名的恒星在本层坐标里的位置（光年） */
  public readonly named: { key: NamedStarKey; pos: THREE.Vector3; lum: number }[] = [];
  private readonly tmp = new THREE.Vector3();

  constructor(lowPower: boolean) {
    const real = decodeNearStars();
    const filler = lowPower ? 900 : 1700;
    const count = 1 + real.length + filler;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const lum = new Float32Array(count);
    const home = new Float32Array(count);
    // 第 0 颗：太阳
    starColor(0.656, col, 0);
    lum[0] = 1;
    home[0] = -1;
    real.forEach((s, i) => {
      const k = i + 1;
      const d = galacticDir(s.l, s.b);
      pos[k * 3] = d[0] * s.ly;
      pos[k * 3 + 1] = d[1] * s.ly;
      pos[k * 3 + 2] = d[2] * s.ly;
      starColor(s.colorIndex, col, k * 3);
      lum[k] = Math.pow(Math.pow(10, (4.83 - s.absMag) / 2.5), 0.55);
      home[k] = s.ly;
    });
    for (const key of LABELED) {
      const k = NAMED_STAR_INDEX[key] + 1;
      // 比邻星、巴纳德星是很暗的红矮星：为了飞近时看得见，亮度给一个下限
      lum[k] = Math.max(lum[k], 0.3);
      this.named.push({ key, pos: new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]), lum: lum[k] });
    }
    let seed = 20261224;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < filler; i++) {
      const k = 1 + real.length + i;
      const r = 22 * Math.pow(5200 / 22, rnd());
      const u = rnd() * 2 - 1;
      const th = rnd() * Math.PI * 2;
      const sq = Math.sqrt(1 - u * u);
      // 几百光年以外已经超出银盘的厚度：压扁到盘面附近
      const flat = Math.min(1, 420 / r);
      pos[k * 3] = sq * Math.cos(th) * r;
      pos[k * 3 + 1] = u * r * flat;
      pos[k * 3 + 2] = sq * Math.sin(th) * r;
      const pick = rnd();
      starColor(pick < 0.12 ? -0.2 + rnd() * 0.3 : pick < 0.55 ? 0.3 + rnd() * 0.5 : 0.9 + rnd() * 0.8, col, k * 3);
      lum[k] = 0.25 + Math.pow(rnd(), 3) * 9;
      home[k] = Math.hypot(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aLum', new THREE.BufferAttribute(lum, 1));
    geo.setAttribute('aHome', new THREE.BufferAttribute(home, 1));
    this.points = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { uPx: { value: 2 }, uGain: { value: 60 }, uFromSun: { value: 0 }, uSun: { value: 0 }, uOpacity: { value: 0 } },
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        vertexShader: /* glsl */ `
          attribute float aLum;
          attribute float aHome;
          uniform float uPx;
          uniform float uGain;
          uniform float uFromSun;
          uniform float uSun;
          uniform float uOpacity;
          varying vec3 vColor;
          varying float vAlpha;
          varying float vBig;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            float d = max(length(mv.xyz), 0.0005);
            // 看上去多亮：亮度差很多倍，屏幕上只差几圈大小
            float m = log2(1.0 + aLum * uGain / (d * d));
            // 早就甩在身后很远的星（它离太阳的距离比我们现在飞出的距离小得多）隐去；太阳自己单独管
            float keep = aHome < 0.0 ? uSun : smoothstep(0.015, 0.12, aHome / max(uFromSun, 0.001));
            float size = min(1.8 + 3.3 * m, 54.0);
            gl_PointSize = uPx * size;
            vBig = smoothstep(10.0, 34.0, size);
            vAlpha = clamp(m * 0.55, 0.0, 1.0) * keep * uOpacity;
            vColor = color;
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vColor;
          varying float vAlpha;
          varying float vBig;
          void main() {
            vec2 c = gl_PointCoord * 2.0 - 1.0;
            float r2 = dot(c, c);
            if (r2 > 1.0) discard;
            // 小星是一个柔和的点；大到一定程度（贴近了）有白热的核、宽的晕和很淡的十字星芒
            float core = exp(-r2 * mix(4.5, 22.0, vBig));
            float halo = exp(-r2 * 4.2) * 0.6 * vBig;
            float spike = (exp(-abs(c.y) * 26.0) * exp(-abs(c.x) * 2.6) + exp(-abs(c.x) * 26.0) * exp(-abs(c.y) * 2.6)) * 0.3 * vBig;
            vec3 col = mix(vColor, vec3(1.0), core * vBig * 0.8) * (core + halo + spike);
            gl_FragColor = vec4(col * vAlpha * (1.0 - r2 * r2), 1.0);
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 40;
  }

  /**
   * deepPos = 镜头在银河坐标里的位置，anchor = 太阳在银河坐标里的位置，deepQuat = 银河坐标到世界的转角。
   * 这一层自己换成光年单位来画（1 个世界单位 = 1 光年），免得数字太小丢精度。
   */
  public update(camera: THREE.Camera, deepPos: THREE.Vector3, anchor: THREE.Vector3, deepQuat: THREE.Quaternion, level: number, pixelRatio: number): void {
    const fromSun = this.tmp.copy(deepPos).sub(anchor).length() * LY_PER_UNIT;
    const opacity = smooth01(1.3, 1.6, level) * (1 - smooth01(3500, 9000, fromSun));
    this.points.visible = opacity > 0.004;
    if (!this.points.visible) return;
    this.points.quaternion.copy(deepQuat);
    this.points.position.copy(deepPos).sub(anchor).multiplyScalar(LY_PER_UNIT).applyQuaternion(deepQuat).negate().add(camera.position);
    this.points.updateMatrixWorld();
    const u = this.points.material.uniforms;
    u.uPx.value = pixelRatio;
    u.uFromSun.value = fromSun;
    // 曝光随飞出的距离放大：在几百光年外，身旁的星和在太阳附近看身旁的星一样亮
    u.uGain.value = 60 * (1 + (fromSun / 8) * (fromSun / 8));
    // 太阳这颗星：太阳系还画着的时候不出，缩成一点以后由它接上
    u.uSun.value = smooth01(2.56, 2.66, level);
    u.uOpacity.value = opacity;
  }

  /** 某颗标名的星在世界里的位置 */
  public worldPos(index: number, out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.named[index].pos).applyMatrix4(this.points.matrixWorld);
  }

  public dispose(): void {
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}
