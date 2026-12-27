/**
 * 掠过的微粒与速度拖影（事项 216 第三轮）：一小盒微粒始终罩在镜头周围，镜头往哪飞，
 * 它们就从身边反向掠过；越快拖影越长（短而淡）。虚空里没有天体可看时，靠它看得出「在飞」。
 * 微粒画在镜头自己的坐标里，位置按帧累加（不拿大数相减），离多远都不抖。
 */
import * as THREE from 'three';

const BOX = 15;

export class PassingField {
  public readonly object: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly offset = new THREE.Vector3();
  private readonly streak = new THREE.Vector3();
  private speed = 0;

  constructor(count: number) {
    const base = new Float32Array(count * 2 * 3);
    const end = new Float32Array(count * 2);
    const bright = new Float32Array(count * 2);
    let seed = 20261223;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < count; i++) {
      const x = rnd();
      const y = rnd();
      const z = rnd();
      const b = 0.35 + rnd() * 0.65;
      for (let e = 0; e < 2; e++) {
        const k = (i * 2 + e) * 3;
        base[k] = x;
        base[k + 1] = y;
        base[k + 2] = z;
        end[i * 2 + e] = e;
        bright[i * 2 + e] = b;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(base, 3));
    geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    geo.setAttribute('aBright', new THREE.BufferAttribute(bright, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uOffset: { value: new THREE.Vector3() },
        uStreak: { value: new THREE.Vector3() },
        uOpacity: { value: 0 },
        uBox: { value: BOX },
      },
      vertexShader: /* glsl */ `
        attribute float aEnd;
        attribute float aBright;
        uniform vec3 uOffset;
        uniform vec3 uStreak;
        uniform float uBox;
        varying float vAlpha;
        void main() {
          vec3 p = (fract(position + uOffset) - 0.5) * 2.0 * uBox;
          float dist = length(p);
          p += aEnd * uStreak;
          vAlpha = smoothstep(uBox, uBox * 0.5, dist) * smoothstep(0.6, 2.4, dist) * (1.0 - aEnd * 0.9) * aBright;
          gl_Position = projectionMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying float vAlpha;
        void main() {
          gl_FragColor = vec4(vec3(0.82, 0.88, 1.0) * vAlpha * uOpacity, 1.0);
        }
      `,
    });
    this.object = new THREE.LineSegments(geo, mat);
    this.object.frustumCulled = false;
    this.object.renderOrder = 40;
    this.object.visible = false;
  }

  /** 当前掠过速度（每秒多少个长度单位，已平滑）：视场角和声音都读它 */
  public get flowSpeed(): number {
    return this.speed;
  }

  /**
   * moveView：这一帧镜头在自己坐标里走了多远（x 右、y 上、z 朝后）。
   * enabled = false（减少动态效果，或设备吃力时）整层不画。
   */
  public update(moveView: THREE.Vector3, dtSec: number, enabled: boolean, fade: number): void {
    const dt = Math.max(1e-3, dtSec);
    const len = Math.min(moveView.length(), 2.2);
    const inst = len / dt;
    // 速度读数做一点平滑：拖动拉杆时不会一闪一闪
    this.speed += (Math.min(inst, 40) - this.speed) * (1 - Math.exp(-dt * 3.5));
    const u = this.object.material.uniforms;
    const opacity = enabled ? Math.min(1, Math.max(0, (this.speed - 0.25) / 3.2)) * 0.5 * fade : 0;
    this.object.visible = opacity > 0.004;
    if (len > 1e-6) {
      const k = len / moveView.length() / (BOX * 2);
      // 微粒相对镜头反着走
      this.offset.x = (this.offset.x - moveView.x * k) % 1;
      this.offset.y = (this.offset.y - moveView.y * k) % 1;
      this.offset.z = (this.offset.z - moveView.z * k) % 1;
      this.streak.copy(moveView).normalize().multiplyScalar(Math.min(1.5, this.speed * 0.055));
    } else {
      this.streak.multiplyScalar(0.9);
    }
    (u.uOffset.value as THREE.Vector3).copy(this.offset);
    (u.uStreak.value as THREE.Vector3).copy(this.streak);
    u.uOpacity.value = opacity;
  }

  public dispose(): void {
    this.object.geometry.dispose();
    this.object.material.dispose();
  }
}
