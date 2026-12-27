/**
 * 圣经世界 · 宇宙定律与天体物理现象三维渲染器（CosmicPhysicsOverlay）
 *
 * 按真实空间尺度分级激活（仅在对应天文尺度自然浮现，克制高级、绝不喧宾夺主）：
 * 1. 太阳系与地球层级：地球磁层范艾伦偶极磁力线（极光护盾）+ 太阳系行星际太阳风粒子流线 + 499秒日地光速脉冲波阵面（地球 1 AU 光行时间直观可视化！）
 * 2. 银河系层级：双极相对论脉冲星电磁束（Pulsar Lighthouse Beams，毫秒级周期扫描）+ 银心黑洞引力潮汐/喷流微光
 * 3. 万千星云与超深场层级：百亿光年宇宙网引力暗物质丝络（Cosmic Web Filaments）+ 遥远类星体双极伽马射线暴喷流（Relativistic Quasar Jets）+ 宇宙微波背景 160.2 GHz 极微弱红移等波纹，随后随推演迈向「无限」静默消融于无垠深渊。
 */

import * as THREE from 'three';

export interface CosmicPhysicsPalette {
  atmoBlue: THREE.Color;
  solarGold: THREE.Color;
  pulsarCyan: THREE.Color;
  jetRose: THREE.Color;
  webLine: THREE.Color;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smooth01(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function detRand(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

interface PulsarEntry {
  group: THREE.Group;
  spinSpeed: number;
  baseTiltX: number;
  baseTiltZ: number;
  phase: number;
  beamMat: THREE.ShaderMaterial;
  coreMat: THREE.MeshBasicMaterial;
}

interface QuasarJetEntry {
  group: THREE.Group;
  beamMat: THREE.ShaderMaterial;
  phase: number;
}

export class CosmicPhysicsOverlay {
  public readonly group = new THREE.Group();

  private readonly palette: CosmicPhysicsPalette;

  // 1. 地球偶极磁层护盾线（挂于地球层级，与 Earth 同步缩放）
  public readonly earthMagnetosphereGroup = new THREE.Group();
  private magnetosphereMats: THREE.LineBasicMaterial[] = [];

  // 2. 太阳系光速脉冲波阵面 + 太阳风辐射射线（挂于太阳系层级，直观演示 8 分 19 秒日地光行时间）
  public readonly solarPhysicsGroup = new THREE.Group();
  private lightWaveRing!: THREE.Mesh<THREE.RingGeometry, THREE.ShaderMaterial>;
  private solarWindPoints!: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;

  // 3. 银河系双极脉冲星灯塔光束 + 引力波涟漪环（挂于银河系层级）
  public readonly galaxyPhysicsGroup = new THREE.Group();
  private pulsars: PulsarEntry[] = [];
  private gravWavePlane!: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  // 4. 万千星云深场：宇宙大尺度暗物质引力网丝 + 类星体双极射线喷流 + 宇宙微波背景波纹
  public readonly deepPhysicsGroup = new THREE.Group();
  private cosmicWebLines!: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private quasarJets: QuasarJetEntry[] = [];
  private cmbRipplesMesh!: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;

  private enabled = false;

  constructor(palette: CosmicPhysicsPalette, earthRadius: number) {
    this.palette = {
      atmoBlue: palette.atmoBlue.clone(),
      solarGold: palette.solarGold.clone(),
      pulsarCyan: palette.pulsarCyan.clone(),
      jetRose: palette.jetRose.clone(),
      webLine: palette.webLine.clone(),
    };

    this.buildEarthMagnetosphere(earthRadius);
    this.buildSolarLightPulseAndWind();
    this.buildGalaxyPulsarsAndGravWave();
    this.buildDeepCosmicWebAndQuasars();
  }

  public setEnabled(on: boolean): void {
    this.enabled = on;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * 1. 地球磁层偶极磁力线（r = L * cos^2(lambda) 真实物理偶极方程）
   * 展现地球保护大气与生命的隐形磁场屏障
   */
  private buildEarthMagnetosphere(earthRadius: number): void {
    const shells = [1.45, 1.88];
    const azimuthCount = 12;

    for (let sIdx = 0; sIdx < shells.length; sIdx++) {
      const L = earthRadius * shells[sIdx];
      const mat = new THREE.LineBasicMaterial({
        color: sIdx === 0 ? this.palette.pulsarCyan : this.palette.atmoBlue,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.magnetosphereMats.push(mat);

      for (let a = 0; a < azimuthCount; a++) {
        const phi = (a / azimuthCount) * Math.PI * 2;
        const pts: THREE.Vector3[] = [];
        const steps = 44;
        for (let i = 0; i <= steps; i++) {
          const lat = -1.24 + (i / steps) * 2.48;
          const cosLat = Math.cos(lat);
          const r = L * cosLat * cosLat;
          if (r < earthRadius * 0.96) continue;
          pts.push(
            new THREE.Vector3(
              r * cosLat * Math.cos(phi),
              r * Math.sin(lat),
              r * cosLat * Math.sin(phi),
            ),
          );
        }
        if (pts.length >= 2) {
          const geo = new THREE.BufferGeometry().setFromPoints(pts);
          const line = new THREE.Line(geo, mat);
          line.rotation.z = 0.19; // 地球真实地磁偏角约 11°
          this.earthMagnetosphereGroup.add(line);
        }
      }
    }
  }

  /**
   * 2. 太阳系物理定律可视化：
   * - 以日心向外不断扩张的 299,792 km/s 光速脉冲波环（清晰标示光波与太阳电磁辐射向外传播）
   * - 1,400 颗螺旋外涌的太阳风帕克螺旋带电粒子流（Parker Spiral Solar Wind）
   */
  private buildSolarLightPulseAndWind(): void {
    const waveGeo = new THREE.RingGeometry(2.5, 52.0, 128, 1);
    waveGeo.rotateX(-Math.PI * 0.5);
    const waveMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uPulseCol: { value: this.palette.solarGold.clone() },
        uWaveCol: { value: this.palette.pulsarCyan.clone() },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec3 vLocal;
        void main() {
          vLocal = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uPulseCol;
        uniform vec3 uWaveCol;
        varying vec3 vLocal;
        void main() {
          if (uOpacity <= 0.002) discard;
          float r = length(vLocal.xz);
          float rNorm = clamp((r - 2.5) / 49.5, 0.0, 1.0);

          // 三道匀速外扩的电磁光速脉冲前沿（每道代表太阳发出的光子波阵面掠过八大行星轨道）
          float frontA = fract(uTime * 0.11);
          float frontB = fract(uTime * 0.11 + 0.333);
          float frontC = fract(uTime * 0.11 + 0.666);

          float ringA = exp(-pow((rNorm - frontA) / 0.012, 2.0)) * (1.0 - frontA * 0.72);
          float ringB = exp(-pow((rNorm - frontB) / 0.012, 2.0)) * (1.0 - frontB * 0.72);
          float ringC = exp(-pow((rNorm - frontC) / 0.012, 2.0)) * (1.0 - frontC * 0.72);

          // 极细微太阳电磁辐射谐波纹
          float microWave = (0.5 + 0.5 * sin(r * 1.45 - uTime * 3.8)) * 0.06 * (1.0 - rNorm);
          float glow = (ringA + ringB + ringC) * 0.42 + microWave;
          float edgeFade = smoothstep(0.0, 0.06, rNorm) * (1.0 - smoothstep(0.86, 1.0, rNorm));
          float alpha = glow * edgeFade * uOpacity;
          if (alpha < 0.002) discard;

          vec3 col = mix(uPulseCol, uWaveCol, rNorm * 0.65);
          gl_FragColor = vec4(col * alpha, alpha);
        }
      `,
    });
    this.lightWaveRing = new THREE.Mesh(waveGeo, waveMat);
    this.lightWaveRing.position.y = -0.05;
    this.solarPhysicsGroup.add(this.lightWaveRing);

    // 帕克螺旋太阳风粒子流
    const count = 1400;
    const seeds = new Float32Array(count * 3); // x: angle0, y: phase0, z: speed
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      seeds[i * 3] = detRand(i * 19 + 1) * Math.PI * 2;
      seeds[i * 3 + 1] = detRand(i * 31 + 3);
      seeds[i * 3 + 2] = 0.045 + detRand(i * 47 + 7) * 0.035;
      positions[i * 3 + 1] = (detRand(i * 59 + 11) - 0.5) * 1.6;
    }
    const windGeo = new THREE.BufferGeometry();
    windGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    windGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));

    const windMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uGold: { value: this.palette.solarGold.clone() },
        uCyan: { value: this.palette.pulsarCyan.clone() },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vLife;
        void main() {
          float life = fract(aSeed.y + uTime * aSeed.z);
          vLife = life;
          float r = 2.6 + life * 48.0;
          // 阿基米德帕克螺旋弯曲角
          float ang = aSeed.x - r * 0.055;
          vec3 p = vec3(cos(ang) * r, position.y * (0.4 + life * 1.4), sin(ang) * r);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp((1.6 + (1.0 - life) * 1.4) * uPixelRatio * (38.0 / max(8.0, -mv.z)), 1.0, 5.5);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        uniform vec3 uGold;
        uniform vec3 uCyan;
        varying float vLife;
        void main() {
          if (uOpacity <= 0.002) discard;
          vec2 d = gl_PointCoord * 2.0 - 1.0;
          float r2 = dot(d, d);
          if (r2 > 1.0) discard;
          float env = smoothstep(0.0, 0.12, vLife) * (1.0 - smoothstep(0.68, 1.0, vLife));
          float alpha = exp(-r2 * 4.2) * env * uOpacity * 0.52;
          vec3 col = mix(uGold, uCyan, vLife);
          gl_FragColor = vec4(col * alpha, alpha);
        }
      `,
    });
    this.solarWindPoints = new THREE.Points(windGeo, windMat);
    this.solarPhysicsGroup.add(this.solarWindPoints);
  }

  /**
   * 3. 银河系物理现象：
   * - 5 座沿旋臂分布的高速旋转双极脉冲星灯塔光束（Pulsar Lighthouse Beams）
   * - 银心超大质量黑洞人马座 A* 与旋臂密度波引力涟漪环（Gravitational Wave Ripples）
   */
  private buildGalaxyPulsarsAndGravWave(): void {
    const pulsarCoords: [number, number, number, number, number][] = [
      [11.2, 0.9, -7.8, 3.8, 0.65],
      [-14.6, -0.6, 8.4, 5.2, 0.52],
      [6.4, 1.1, 15.2, 4.4, 0.72],
      [-9.5, 0.7, -14.8, 6.1, 0.48],
      [18.8, -0.5, 2.5, 3.2, 0.58],
    ];

    const coneGeo = new THREE.ConeGeometry(0.95, 7.2, 16, 1, true);
    coneGeo.translate(0, 3.6, 0);

    for (let i = 0; i < pulsarCoords.length; i++) {
      const [px, py, pz, speed, tilt] = pulsarCoords[i];
      const pGroup = new THREE.Group();
      pGroup.position.set(px, py, pz);

      const spinNode = new THREE.Group();
      const beamMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uPhase: { value: i * 1.4 },
          uColor: { value: (i % 2 === 0 ? this.palette.pulsarCyan : this.palette.jetRose).clone() },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uOpacity;
          uniform float uPhase;
          uniform vec3 uColor;
          varying vec2 vUv;
          void main() {
            if (uOpacity <= 0.002) discard;
            float along = vUv.y;
            float pulse = 0.7 + 0.3 * sin(uTime * 14.0 + uPhase - along * 12.0);
            float fade = smoothstep(0.0, 0.08, along) * pow(1.0 - along, 1.85);
            float alpha = fade * pulse * uOpacity * 0.48;
            vec3 col = mix(vec3(0.95, 0.99, 1.0), uColor, along * 0.85);
            gl_FragColor = vec4(col * alpha, alpha);
          }
        `,
      });

      const coneA = new THREE.Mesh(coneGeo, beamMat);
      const coneB = new THREE.Mesh(coneGeo, beamMat);
      coneB.rotation.z = Math.PI;
      spinNode.add(coneA, coneB);

      const coreMat = new THREE.MeshBasicMaterial({
        color: this.palette.pulsarCyan,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      });
      const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), coreMat);
      spinNode.add(coreMesh);
      pGroup.add(spinNode);
      this.galaxyPhysicsGroup.add(pGroup);

      this.pulsars.push({
        group: spinNode,
        spinSpeed: speed,
        baseTiltX: tilt,
        baseTiltZ: (i % 2 === 0 ? 1 : -1) * 0.42,
        phase: i * 1.7,
        beamMat,
        coreMat,
      });
    }

    // 银心双螺旋引力时空波涟漪（仅当打开「宇宙定律」图层时柔和呈现）
    const gwGeo = new THREE.PlaneGeometry(76, 76);
    gwGeo.rotateX(-Math.PI * 0.5);
    const gwMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uCol: { value: this.palette.pulsarCyan.clone() },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uCol;
        varying vec2 vUv;
        void main() {
          if (uOpacity <= 0.002) discard;
          float r = length(vUv);
          if (r > 1.0 || r < 0.05) discard;
          float ang = atan(vUv.y, vUv.x);
          // 四极引力波特征双臂涟漪 h+ ~ cos(2*theta - k*r + w*t)
          float wave = pow(max(0.0, sin(ang * 2.0 - r * 22.0 + uTime * 2.6)), 6.0);
          float env = smoothstep(0.06, 0.2, r) * (1.0 - smoothstep(0.48, 0.98, r));
          float alpha = wave * env * uOpacity * 0.18;
          if (alpha < 0.002) discard;
          gl_FragColor = vec4(uCol * alpha, alpha);
        }
      `,
    });
    this.gravWavePlane = new THREE.Mesh(gwGeo, gwMat);
    this.gravWavePlane.position.y = -0.15;
    this.galaxyPhysicsGroup.add(this.gravWavePlane);
  }

  /**
   * 4. 万千星云至无限层级：
   * - 百亿光年尺度暗物质引力纤维网（Cosmic Web Gravitational Filaments）
   * - 10 座极遥远类星体双极高能伽马射线暴喷流（Quasar Relativistic Jets）
   * - 宇宙微波背景辐射（CMB 2.725K / 160.2 GHz）极柔红移等温球壳微光
   */
  private buildDeepCosmicWebAndQuasars(): void {
    const nodeCount = 46;
    const nodes: THREE.Vector3[] = [];
    for (let i = 0; i < nodeCount; i++) {
      const a = i * 2.39996323 + detRand(i * 17 + 1) * 0.3;
      const el = ((i % 9) - 4) * 0.25 + (detRand(i * 29 + 3) - 0.5) * 0.2;
      const r = 36 + Math.pow(i / (nodeCount - 1), 1.1) * 390;
      nodes.push(
        new THREE.Vector3(
          Math.cos(a) * Math.cos(el) * r,
          Math.sin(el) * r * 0.78,
          Math.sin(a) * Math.cos(el) * r,
        ),
      );
    }

    const linePts: number[] = [];
    for (let i = 0; i < nodeCount; i++) {
      for (let j = i + 1; j < nodeCount; j++) {
        const d = nodes[i].distanceTo(nodes[j]);
        if (d < 132 && linePts.length < 2400) {
          linePts.push(
            nodes[i].x,
            nodes[i].y,
            nodes[i].z,
            nodes[j].x,
            nodes[j].y,
            nodes[j].z,
          );
        }
      }
    }

    const webGeo = new THREE.BufferGeometry();
    webGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePts, 3));
    const webMat = new THREE.LineBasicMaterial({
      color: this.palette.webLine,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.cosmicWebLines = new THREE.LineSegments(webGeo, webMat);
    this.deepPhysicsGroup.add(this.cosmicWebLines);

    // 10 座类星体双极高能射线喷流
    const jetGeo = new THREE.CylinderGeometry(0.06, 0.85, 22, 10, 1, true);
    jetGeo.translate(0, 11, 0);
    for (let q = 0; q < 10; q++) {
      const anchor = nodes[(q * 4 + 3) % nodeCount];
      const qGroup = new THREE.Group();
      qGroup.position.copy(anchor);
      qGroup.rotation.set(
        detRand(q * 31 + 1) * Math.PI,
        detRand(q * 41 + 2) * Math.PI,
        detRand(q * 53 + 3) * Math.PI,
      );

      const jetMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uPhase: { value: q * 0.9 },
          uColA: { value: this.palette.pulsarCyan.clone() },
          uColB: { value: this.palette.jetRose.clone() },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uOpacity;
          uniform float uPhase;
          uniform vec3 uColA;
          uniform vec3 uColB;
          varying vec2 vUv;
          void main() {
            if (uOpacity <= 0.002) discard;
            float along = vUv.y;
            float surge = 0.6 + 0.4 * sin(along * 18.0 - uTime * 4.5 + uPhase);
            float env = smoothstep(0.0, 0.06, along) * pow(1.0 - along, 1.6);
            float alpha = env * surge * uOpacity * 0.44;
            vec3 col = mix(vec3(1.0, 0.98, 0.95), mix(uColA, uColB, along), smoothstep(0.02, 0.45, along));
            gl_FragColor = vec4(col * alpha, alpha);
          }
        `,
      });

      const jA = new THREE.Mesh(jetGeo, jetMat);
      const jB = new THREE.Mesh(jetGeo, jetMat);
      jB.rotation.z = Math.PI;
      qGroup.add(jA, jB);
      this.deepPhysicsGroup.add(qGroup);
      this.quasarJets.push({ group: qGroup, beamMat: jetMat, phase: q * 0.9 });
    }

    // 宇宙微波背景 2.725K 极微弱红移等波纹球壳（在迈向无限前的百亿光年视界闪现一瞬，随即归于无限静默）
    const cmbGeo = new THREE.SphereGeometry(480, 48, 32);
    const cmbMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uColWarm: { value: this.palette.solarGold.clone() },
        uColCool: { value: this.palette.atmoBlue.clone() },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.BackSide,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uColWarm;
        uniform vec3 uColCool;
        varying vec3 vDir;
        void main() {
          if (uOpacity <= 0.002) discard;
          // 模拟宇宙微波背景微小涨落（ΔT/T ~ 10^-5）谐波纹
          float h1 = sin(vDir.x * 11.0 + vDir.y * 7.0 + uTime * 0.08) * cos(vDir.z * 9.0 - uTime * 0.06);
          float h2 = sin(vDir.y * 19.0 - vDir.z * 14.0) * cos(vDir.x * 16.0);
          float fluct = 0.5 + 0.35 * h1 + 0.15 * h2;
          vec3 col = mix(uColCool, uColWarm, clamp(fluct, 0.0, 1.0));
          float alpha = (0.04 + 0.07 * abs(h1)) * uOpacity;
          gl_FragColor = vec4(col * alpha, alpha);
        }
      `,
    });
    this.cmbRipplesMesh = new THREE.Mesh(cmbGeo, cmbMat);
    this.deepPhysicsGroup.add(this.cmbRipplesMesh);
  }

  public update(
    elapsedSec: number,
    cosmicLevel: number,
    earthVis: number,
    solarVis: number,
    galaxyVis: number,
    deepVis: number,
  ): void {
    const master = this.enabled ? 1 : 0;

    // 1. 地球磁层偶极弧线（柔和晶蓝护盾，绝不生硬）
    const magVis = master * earthVis * smooth01(1.15, 1.48, cosmicLevel) * (1 - smooth01(1.62, 1.95, cosmicLevel));
    this.earthMagnetosphereGroup.visible = magVis > 0.004;
    if (this.earthMagnetosphereGroup.visible) {
      this.earthMagnetosphereGroup.rotation.y = elapsedSec * 0.045;
      this.magnetosphereMats.forEach((m, idx) => {
        m.opacity = magVis * (idx === 0 ? 0.34 : 0.2);
      });
    }

    // 2. 太阳系光速脉冲前沿 + 太阳风粒子流（清晰看见光波以光速一圈圈掠过行星轨道）
    const sPhys = master * solarVis * smooth01(1.85, 2.2, cosmicLevel);
    this.solarPhysicsGroup.visible = sPhys > 0.004;
    if (this.solarPhysicsGroup.visible) {
      this.lightWaveRing.material.uniforms.uTime.value = elapsedSec;
      this.lightWaveRing.material.uniforms.uOpacity.value = sPhys * 1.0;
      this.solarWindPoints.material.uniforms.uTime.value = elapsedSec;
      this.solarWindPoints.material.uniforms.uOpacity.value = sPhys * 0.88;
    }

    // 3. 银河系高速脉冲星灯塔 + 引力波涟漪（清晰的青金双极射电光束扫描，拉远进入万千星云时自动消隐）
    const gPhys = master * galaxyVis * (1 - smooth01(3.65, 4.35, cosmicLevel));
    this.galaxyPhysicsGroup.visible = gPhys > 0.004;
    if (this.galaxyPhysicsGroup.visible) {
      for (const p of this.pulsars) {
        p.group.rotation.set(
          p.baseTiltX,
          elapsedSec * p.spinSpeed + p.phase,
          p.baseTiltZ,
        );
        p.beamMat.uniforms.uTime.value = elapsedSec;
        p.beamMat.uniforms.uOpacity.value = gPhys * 1.45;
        p.coreMat.opacity = gPhys * 0.95;
      }
      this.gravWavePlane.material.uniforms.uTime.value = elapsedSec;
      this.gravWavePlane.material.uniforms.uOpacity.value = gPhys * 1.25;
    }

    // 4. 万千星云宇宙大尺度引力网 + 类星体射线喷流 + 宇宙微波背景
    const dPhys = master * deepVis * smooth01(4.0, 4.6, cosmicLevel);
    this.deepPhysicsGroup.visible = dPhys > 0.003;
    if (this.deepPhysicsGroup.visible) {
      this.cosmicWebLines.material.opacity = dPhys * 0.16;
      for (const q of this.quasarJets) {
        q.beamMat.uniforms.uTime.value = elapsedSec;
        q.beamMat.uniforms.uOpacity.value = dPhys;
      }
      // 宇宙微波背景波纹在 5.2 .. 7.1 极远视界微弱浮现，随后与群星一同归于无限深邃
      const cmbWindow = smooth01(4.9, 5.7, cosmicLevel) * (1 - smooth01(6.6, 7.38, cosmicLevel));
      this.cmbRipplesMesh.material.uniforms.uTime.value = elapsedSec;
      this.cmbRipplesMesh.material.uniforms.uOpacity.value = master * cmbWindow * 0.72;
    }
  }

  public dispose(): void {
    this.earthMagnetosphereGroup.traverse((o) => {
      if (o instanceof THREE.Line) o.geometry.dispose();
    });
    this.magnetosphereMats.forEach((m) => m.dispose());
    this.lightWaveRing.geometry.dispose();
    this.lightWaveRing.material.dispose();
    this.solarWindPoints.geometry.dispose();
    this.solarWindPoints.material.dispose();
    this.pulsars.forEach((p) => {
      p.beamMat.dispose();
      p.coreMat.dispose();
    });
    this.gravWavePlane.geometry.dispose();
    this.gravWavePlane.material.dispose();
    this.cosmicWebLines.geometry.dispose();
    this.cosmicWebLines.material.dispose();
    this.quasarJets.forEach((q) => q.beamMat.dispose());
    this.cmbRipplesMesh.geometry.dispose();
    this.cmbRipplesMesh.material.dispose();
  }
}
