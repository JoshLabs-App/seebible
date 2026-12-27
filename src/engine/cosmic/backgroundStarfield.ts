import * as THREE from 'three';
import type { CosmicUniverseSystem } from '../CosmicUniverseSystem';

/**
 * 满天恒星：从地球到星系群始终是同一批星（跟着镜头走，只慢慢变暗），不是每层各撒一把。
 * 四成的星聚在一条带上（银道面），亮度按幂律分布：多数很暗，少数明亮。
 */
export function buildBackgroundStarfield(this: CosmicUniverseSystem): void {
  const lowPower = typeof window !== 'undefined' && window.innerWidth < 720;
  const count = lowPower ? 4600 : 8200;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const mag = new Float32Array(count);
  const white = new THREE.Color(1, 1, 1);
  const warm = this.palette.galaxyCore.clone().lerp(white, 0.55);
  const neutral = this.palette.sunCore.clone().lerp(white, 0.8);
  const cool = this.palette.galaxyArm.clone().lerp(white, 0.5);
  // 银道面法线：这批星挂在银河坐标上（事项 216 第四轮），星带就是银河模型的盘面
  const bandN = new THREE.Vector3(0, 1, 0);
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const u = this.detRand(i * 13 + 1) * 2 - 1;
    const th = this.detRand(i * 29 + 2) * Math.PI * 2;
    const sq = Math.sqrt(Math.max(0, 1 - u * u));
    v.set(sq * Math.cos(th), u, sq * Math.sin(th));
    if (this.detRand(i * 17 + 5) < 0.4) {
      // 压向银道面：去掉大部分法向分量
      const d = v.dot(bandN);
      v.addScaledVector(bandN, -d * (0.72 + 0.26 * this.detRand(i * 19 + 4))).normalize();
    }
    const r = 400;
    pos[i * 3] = r * v.x;
    pos[i * 3 + 1] = r * v.y;
    pos[i * 3 + 2] = r * v.z;

    const temp = this.detRand(i * 53 + 7);
    const c = temp < 0.3 ? warm : temp < 0.72 ? neutral : cool;
    const lum = Math.pow(this.detRand(i * 71 + 9), 4.2);
    const br = 0.34 + lum * 0.66;
    col[i * 3] = c.r * br;
    col[i * 3 + 1] = c.g * br;
    col[i * 3 + 2] = c.b * br;
    mag[i] = 1.0 + lum * 2.6;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));

  this.backgroundStars = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms: { uOpacity: { value: 1 }, uPx: { value: 1.5 } },
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      vertexShader: `
        attribute float aMag;
        uniform float uPx;
        varying vec3 vColor;
        void main() {
          vColor = color;
          gl_PointSize = uPx * aMag;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying vec3 vColor;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = exp(-d * d * 3.6);
          gl_FragColor = vec4(vColor * a * uOpacity, 1.0);
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  this.backgroundStars.frustumCulled = false;
  this.backgroundStars.renderOrder = -10;
  this.scene.add(this.backgroundStars);
}
