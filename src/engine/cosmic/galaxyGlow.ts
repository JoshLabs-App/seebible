/**
 * 从银盘里面看出去的银河光带（事项 216 第四轮；在按需下载的飞行包里）。
 *
 * 银河模型的星盘是几层贴图，从外面看是旋臂，从里面贴着盘面看就只剩一条线。这里沿每条视线在同一个银河
 * （同样的盘厚、同样的四条旋臂、同样的核球位置）里走十来步，把沿途的星光加起来、被尘埃挡掉一部分，
 * 得到的就是站在盘里看到的那条有暗隙的光带：朝银心最亮、最宽，背着银心最淡。镜头升出盘面后它淡出，
 * 由星盘贴图接着画，是同一个银河的两种看法。
 */
import * as THREE from 'three';
import { smooth01 } from './cosmicShared';

export class GalaxyGlow {
  public readonly mesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;

  constructor(lowPower: boolean, core: THREE.Color, arm: THREE.Color) {
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(8, 24, 16),
      new THREE.ShaderMaterial({
        defines: { STEPS: lowPower ? 10 : 14 },
        uniforms: {
          uCam: { value: new THREE.Vector3() },
          uOpacity: { value: 0 },
          uGrow: { value: lowPower ? 1.62 : 1.42 },
          uCore: { value: core.clone().lerp(new THREE.Color(1, 1, 1), 0.45) },
          uArm: { value: arm.clone().lerp(new THREE.Color(1, 1, 1), 0.82) },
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
          uniform vec3 uCam;
          uniform float uOpacity;
          uniform float uGrow;
          uniform vec3 uCore;
          uniform vec3 uArm;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            vec3 acc = vec3(0.0);
            float seen = 1.0;
            float t = 0.3;
            for (int i = 0; i < STEPS; i++) {
              float dt = t * (uGrow - 1.0);
              vec3 p = uCam + d * (t + dt * 0.5);
              float r = length(p.xz);
              // 盘：向外变稀，靠近核球变厚；四条旋臂与银河模型同一个公式
              float thick = 0.34 + 1.1 * exp(-r * 0.2);
              float disc = exp(-r / 9.5) * exp(-abs(p.y) / thick) * (1.0 - smoothstep(29.0, 36.0, r));
              float arm = 0.5 + 0.5 * cos(4.0 * (atan(p.z, p.x) - 2.45 * log(1.0 + 0.36 * r)));
              float bulge = exp(-length(p * vec3(1.0, 2.1, 1.5)) / 2.3);
              float light = disc * (0.3 + 0.7 * arm) * smoothstep(1.0, 5.0, r) + bulge * 1.0;
              // 尘埃：贴着盘面的一薄层，旋臂里更浓，带团块
              float clump = 0.55 + 0.45 * sin(p.x * 1.7 + sin(p.z * 2.3)) * sin(p.z * 1.9 + sin(p.x * 1.3));
              float dust = exp(-abs(p.y) / 0.1) * exp(-r / 16.0) * (0.35 + 0.65 * arm) * clump;
              seen *= exp(-dust * dt * 3.4);
              vec3 tint = mix(uArm, uCore, clamp(bulge * 1.5 + exp(-r / 4.5), 0.0, 1.0));
              acc += tint * light * dt * seen;
              t += dt;
            }
            // 亮度取平方：光带以外的天空是黑的，只有沿着盘面看才有光
            vec3 lit = acc * 0.105;
            gl_FragColor = vec4(lit * length(lit) * 4.2 * uOpacity, 1.0);
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -5;
  }

  public update(camera: THREE.Camera, deepPos: THREE.Vector3, deepQuat: THREE.Quaternion, level: number, allowed: boolean, dim = 1): void {
    // 只在盘里（离盘面近、没出星盘的边）才画；升出去以后由星盘贴图接着画
    const inside = (1 - smooth01(1.2, 7, Math.abs(deepPos.y))) * (1 - smooth01(30, 40, Math.hypot(deepPos.x, deepPos.z)));
    // 第五轮：心宿二到人马臂之间要看星云星团（它们本来就在银河光带里），光带压暗一半，免得白成一片把它们吞掉
    const nebulaStretch = smooth01(2.98, 3.05, level) * (1 - smooth01(3.27, 3.34, level));
    const opacity = allowed ? smooth01(1.3, 1.6, level) * inside * (1 - 0.5 * nebulaStretch) * dim : 0;
    this.mesh.visible = opacity > 0.004;
    if (!this.mesh.visible) return;
    this.mesh.position.copy(camera.position);
    this.mesh.quaternion.copy(deepQuat);
    this.mesh.updateMatrixWorld();
    (this.mesh.material.uniforms.uCam.value as THREE.Vector3).copy(deepPos);
    this.mesh.material.uniforms.uOpacity.value = opacity;
  }

  public dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
