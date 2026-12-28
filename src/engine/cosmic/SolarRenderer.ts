import * as THREE from 'three';
import {
  SOLAR_GLSL_1,
  SOLAR_GLSL_2,
  SOLAR_GLSL_3,
  SOLAR_GLSL_4,
  SOLAR_GLSL_5,
  SOLAR_GLSL_6,
  SOLAR_GLSL_7,
  SOLAR_GLSL_8,
  SOLAR_GLSL_9,
  SOLAR_GLSL_10,
  SOLAR_GLSL_11,
  SOLAR_GLSL_12,
  SOLAR_GLSL_13,
  SOLAR_GLSL_14,
  SOLAR_GLSL_15,
  SOLAR_GLSL_16,
  SOLAR_GLSL_17,
  SOLAR_GLSL_18,
  SOLAR_GLSL_19,
} from './SolarShaders';

export interface SolarPaletteInput {
  sunCore: THREE.Color;
  sunCorona: THREE.Color;
  orbitLine: THREE.Color;
  earthBlue: THREE.Color;
  sandTone: THREE.Color;
  goldTone: THREE.Color;
  cyanTone: THREE.Color;
}

export type SolarPlanetSpecId =
  | 'mercury'
  | 'venus'
  | 'earth'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune';

interface PlanetSpec {
  id: SolarPlanetSpecId;
  orbitR: number;
  radius: number;
  speed: number;
  phase: number;
  axialTilt: number;
  spinSpeed: number;
}

export interface PlanetEntry {
  spec: PlanetSpec;
  holder: THREE.Group;
  bodyMesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  orbitLine: THREE.LineLoop<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  ringMesh?: THREE.Mesh<THREE.RingGeometry, THREE.ShaderMaterial>;
  moonMesh?: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
}

export const SOLAR_SUN_RADIUS = 3.15;
export const SOLAR_EARTH_ORBIT_R = 13.8;
/**
 * 行星半径按真实比例（地球 = 0.2）：木星 11.2 倍、土星 9.45 倍、天王星 4.0 倍、海王星 3.9 倍、
 * 金星 0.95 倍、火星 0.53 倍、水星 0.38 倍（NASA 行星数据表）。
 * 太阳没有按比例（按比例是地球的 109 倍，画出来会把内行星轨道盖住），轨道间距也是压过的示意（界面说明卡明示）。
 * 公转速度按真实周期比（地球 0.068 为基准：水星 88 天 … 海王星 164.8 年），整体加速示意。
 */
export const SOLAR_EARTH_RADIUS = 0.2;
export const SOLAR_EARTH_PHASE = 0.42;
export const SOLAR_EARTH_SPEED = 0.068;

const SUN_RADIUS = SOLAR_SUN_RADIUS;
const EARTH_ORBIT_R = SOLAR_EARTH_ORBIT_R;
const EARTH_PHASE = SOLAR_EARTH_PHASE;
const EARTH_ORBIT_SPEED = SOLAR_EARTH_SPEED;
const ASTEROID_COUNT = 2400;


export class SolarRenderer {
  public readonly group = new THREE.Group();

  private readonly palette: SolarPaletteInput;
  private readonly sunSpinGroup = new THREE.Group();
  private readonly coronaBillboardGroup = new THREE.Group();

  /** @internal 飞行包的真实贴图（realTextures.ts）要接到它上面 */
  sunMesh!: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private coronaStreamersMesh!: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private prominenceLimbMesh!: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private outerHaloMesh!: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private prominenceLoops: THREE.Mesh<THREE.TubeGeometry, THREE.ShaderMaterial>[] = [];

  /** @internal 同上 */
  readonly planets: PlanetEntry[] = [];
  private earthHolder!: THREE.Group;
  private asteroidPoints!: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private glintPoints!: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** 日地连线（1 AU）：全景时把地球轨道与太阳的关系画出来 */
  private auLine!: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private selectedBodyId: string | null = null;


  private readonly tmpGroupQuat = new THREE.Quaternion();
  private readonly tmpInvQuat = new THREE.Quaternion();
  private readonly tmpCamQuat = new THREE.Quaternion();
  private readonly tmpSolarPos = new THREE.Vector3();

  constructor(palette: SolarPaletteInput) {
    this.palette = {
      sunCore: palette.sunCore.clone(),
      sunCorona: palette.sunCorona.clone(),
      orbitLine: palette.orbitLine.clone(),
      earthBlue: palette.earthBlue.clone(),
      sandTone: palette.sandTone.clone(),
      goldTone: palette.goldTone.clone(),
      cyanTone: palette.cyanTone.clone(),
    };

    this.group.add(this.sunSpinGroup);
    this.group.add(this.coronaBillboardGroup);

    this.buildSunPhotosphere();
    this.buildCoronaAndProminences();
    this.buildPlanets();
    this.buildAsteroidBelt();
    this.buildPlanetGlints();
    const auGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.auLine = new THREE.Line(auGeo, new THREE.LineBasicMaterial({
      color: this.palette.earthBlue, transparent: true, opacity: 0, depthWrite: false,
    }));
    this.auLine.frustumCulled = false;
    this.group.add(this.auLine);
  }

  private detRand(seed: number): number {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  private buildSunPhotosphere(): void {
    const sunGeo = new THREE.SphereGeometry(SUN_RADIUS, 96, 64);
    const sunMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 1.0 },
        uHasTex: { value: 0.0 },
        uPhotosphereTex: { value: null },
        uCore: { value: this.palette.sunCore.clone() },
        uCorona: { value: this.palette.sunCorona.clone() },
      },
      transparent: true,
      vertexShader: SOLAR_GLSL_1,
      fragmentShader: SOLAR_GLSL_2,
    });

    this.sunMesh = new THREE.Mesh(sunGeo, sunMat);
    this.sunSpinGroup.add(this.sunMesh);
    // 光球贴图不再在这里取：太空段的真实太阳贴图由飞行包的 realTextures.ts 接到 uPhotosphereTex 上；
    // 没接上时用下面着色器里的程序米粒（public/cosmic/sun_photosphere.webp 来源未记，太空段不再用，创世场景仍在用）
  }

  private buildCoronaAndProminences(): void {
    // 1. 面向相机的细腻丝状等离子体日冕流线 (Radial Filamentous Corona Streamers)
    const streamerExtent = 23.0;
    const streamerGeo = new THREE.PlaneGeometry(streamerExtent, streamerExtent);
    const streamerMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 1.0 },
        uCore: { value: this.palette.sunCore.clone() },
        uCorona: { value: this.palette.sunCorona.clone() },
        uSunRadiusNorm: { value: SUN_RADIUS / (streamerExtent * 0.5) },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: SOLAR_GLSL_3,
      fragmentShader: SOLAR_GLSL_4,
    });
    this.coronaStreamersMesh = new THREE.Mesh(streamerGeo, streamerMat);
    this.coronaBillboardGroup.add(this.coronaStreamersMesh);

    // 2. 边缘日珥火舌起伏层 (Dynamic Limb Prominences)
    const promExtent = 9.6;
    const promGeo = new THREE.PlaneGeometry(promExtent, promExtent);
    const promMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 1.0 },
        uCore: { value: this.palette.sunCore.clone() },
        uCorona: { value: this.palette.sunCorona.clone() },
        uSunRadiusNorm: { value: SUN_RADIUS / (promExtent * 0.5) },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: SOLAR_GLSL_5,
      fragmentShader: SOLAR_GLSL_6,
    });
    this.prominenceLimbMesh = new THREE.Mesh(promGeo, promMat);
    this.coronaBillboardGroup.add(this.prominenceLimbMesh);

    // 3. 克制的大尺度深空柔光辉晕 (Outer Atmospheric Scattering Halo)
    const haloGeo = new THREE.PlaneGeometry(29.0, 29.0);
    const haloMat = new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: 1.0 },
        uCore: { value: this.palette.sunCore.clone() },
        uCorona: { value: this.palette.sunCorona.clone() },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: SOLAR_GLSL_7,
      fragmentShader: SOLAR_GLSL_8,
    });
    this.outerHaloMesh = new THREE.Mesh(haloGeo, haloMat);
    this.coronaBillboardGroup.add(this.outerHaloMesh);

    // 4. 克制贴合光球边缘的精细日珥磁环拱桥（避免大尺寸黑线穿帮）
    const loopConfigs = [
      { latDeg: 17, lonDeg: 22, spanDeg: 9, height: 0.18, tilt: 0.25, speed: 0.42 },
      { latDeg: -19, lonDeg: -50, spanDeg: 10, height: 0.21, tilt: -0.3, speed: 0.36 },
      { latDeg: 20, lonDeg: 121, spanDeg: 8, height: 0.16, tilt: 0.2, speed: 0.48 },
    ];

    loopConfigs.forEach((cfg, idx) => {
      const lat = THREE.MathUtils.degToRad(cfg.latDeg);
      const lon0 = THREE.MathUtils.degToRad(cfg.lonDeg - cfg.spanDeg * 0.5);
      const lon1 = THREE.MathUtils.degToRad(cfg.lonDeg + cfg.spanDeg * 0.5);

      const footA = new THREE.Vector3(
        Math.cos(lat) * Math.cos(lon0),
        Math.sin(lat),
        -Math.cos(lat) * Math.sin(lon0),
      ).multiplyScalar(SUN_RADIUS * 0.98);

      const footB = new THREE.Vector3(
        Math.cos(lat) * Math.cos(lon1),
        Math.sin(lat),
        -Math.cos(lat) * Math.sin(lon1),
      ).multiplyScalar(SUN_RADIUS * 0.98);

      const midDir = footA.clone().add(footB).normalize();
      const tangent = new THREE.Vector3().crossVectors(midDir, new THREE.Vector3(0, 1, 0)).normalize();
      const binormal = new THREE.Vector3().crossVectors(midDir, tangent).normalize();

      const apex = midDir
        .clone()
        .multiplyScalar(SUN_RADIUS + cfg.height)
        .addScaledVector(binormal, cfg.tilt * 0.25);

      const ctrlA = footA.clone().lerp(apex, 0.55).normalize().multiplyScalar(SUN_RADIUS + cfg.height * 0.72);
      const ctrlB = footB.clone().lerp(apex, 0.55).normalize().multiplyScalar(SUN_RADIUS + cfg.height * 0.72);

      const curve = new THREE.CatmullRomCurve3([footA, ctrlA, apex, ctrlB, footB]);
      const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.042, 8, false);
      const tubeMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 1.0 },
          uPhase: { value: idx * 1.37 },
          uSpeed: { value: cfg.speed },
          uCore: { value: this.palette.sunCore.clone() },
          uCorona: { value: this.palette.sunCorona.clone() },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        vertexShader: SOLAR_GLSL_9,
        fragmentShader: SOLAR_GLSL_10,
      });

      const loopMesh = new THREE.Mesh(tubeGeo, tubeMat);
      this.sunSpinGroup.add(loopMesh);
      this.prominenceLoops.push(loopMesh);
    });
  }

  private createPlanetMaterial(spec: PlanetSpec): THREE.ShaderMaterial {
    const typeMap: Record<PlanetSpec['id'], number> = {
      mercury: 0,
      venus: 1,
      earth: 2,
      mars: 3,
      jupiter: 4,
      saturn: 5,
      uranus: 6,
      neptune: 7,
    };

    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 1.0 },
        uPlanetType: { value: typeMap[spec.id] },
        uEarthBlue: { value: this.palette.earthBlue.clone() },
        uSandTone: { value: this.palette.sandTone.clone() },
        uGoldTone: { value: this.palette.goldTone.clone() },
        uCyanTone: { value: this.palette.cyanTone.clone() },
        uCorona: { value: this.palette.sunCorona.clone() },
      },
      transparent: true,
      vertexShader: SOLAR_GLSL_11,
      fragmentShader: SOLAR_GLSL_12,
    });
  }

  /**
   * 覆写行星着色器：注入精确太阳光向量 uniform (uSunWorldPos)，确保晨昏线与背光夜面永远真实朝向太阳。
   */
  private finalizePlanetShader(mat: THREE.ShaderMaterial): THREE.ShaderMaterial {
    mat.uniforms.uSunWorldPos = { value: new THREE.Vector3(0, 0, 0) };
    mat.uniforms.uSelected = { value: 0.0 };
    mat.fragmentShader = mat.fragmentShader.replace(
      'uniform vec3 uCorona;',
      'uniform vec3 uCorona;\n        uniform vec3 uSunWorldPos;\n        uniform float uSelected;',
    );
    mat.fragmentShader = mat.fragmentShader.replace(
      'gl_FragColor = vec4(albedo, uOpacity);',
       SOLAR_GLSL_13,
    );
    return mat;
  }

  private createSaturnRingMaterial(planetRadius: number): THREE.ShaderMaterial {
    const innerR = planetRadius * 1.32;
    const outerR = planetRadius * 2.48;
    return new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: 1.0 },
        uInnerR: { value: innerR },
        uOuterR: { value: outerR },
        uPlanetRadius: { value: planetRadius },
        uPlanetWorldPos: { value: new THREE.Vector3() },
        uSunWorldPos: { value: new THREE.Vector3() },
        uSandTone: { value: this.palette.sandTone.clone() },
        uGoldTone: { value: this.palette.goldTone.clone() },
      },
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      vertexShader: SOLAR_GLSL_14,
      fragmentShader: SOLAR_GLSL_15,
    });
  }

  private buildPlanets(): void {
    const specs: PlanetSpec[] = [
      { id: 'mercury', orbitR: 6.4, radius: 0.077, speed: 0.282, phase: -0.48, axialTilt: 0.03, spinSpeed: 0.1 },
      { id: 'venus', orbitR: 9.6, radius: 0.19, speed: 0.110, phase: -0.03, axialTilt: 0.05, spinSpeed: -0.06 },
      {
        id: 'earth',
        orbitR: EARTH_ORBIT_R,
        radius: SOLAR_EARTH_RADIUS,
        speed: EARTH_ORBIT_SPEED,
        phase: EARTH_PHASE,
        axialTilt: 0.409,
        spinSpeed: 0.32,
      },
      { id: 'mars', orbitR: 18.0, radius: 0.106, speed: 0.0362, phase: 0.77, axialTilt: 0.439, spinSpeed: 0.28 },
      { id: 'jupiter', orbitR: 26.8, radius: 2.24, speed: 0.00574, phase: 1.17, axialTilt: 0.054, spinSpeed: 0.52 },
      { id: 'saturn', orbitR: 35.0, radius: 1.89, speed: 0.00231, phase: 1.57, axialTilt: 0.466, spinSpeed: 0.46 },
      { id: 'uranus', orbitR: 42.2, radius: 0.8, speed: 0.00081, phase: 1.92, axialTilt: 1.38, spinSpeed: -0.34 },
      { id: 'neptune', orbitR: 48.8, radius: 0.78, speed: 0.000413, phase: 2.27, axialTilt: 0.494, spinSpeed: 0.36 },
    ];

    for (const spec of specs) {
      const orbitPts: THREE.Vector3[] = [];
      const segments = 224;
      for (let i = 0; i < segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        orbitPts.push(new THREE.Vector3(Math.cos(a) * spec.orbitR, 0, Math.sin(a) * spec.orbitR));
      }

      const isEarth = spec.id === 'earth';
      const orbitLine = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(orbitPts),
        new THREE.LineBasicMaterial({
          color: isEarth ? this.palette.earthBlue : this.palette.orbitLine,
          transparent: true,
          opacity: isEarth ? 0.78 : 0.36,
          depthWrite: false,
        }),
      );
      this.group.add(orbitLine);

      const holder = new THREE.Group();
      const tiltGroup = new THREE.Group();
      tiltGroup.rotation.z = spec.axialTilt;
      if (spec.id === 'saturn') {
        tiltGroup.rotation.x = 0.16;
      }
      holder.add(tiltGroup);

      const segW = spec.id === 'jupiter' || spec.id === 'saturn' || spec.id === 'earth' ? 56 : 36;
      const segH = spec.id === 'jupiter' || spec.id === 'saturn' || spec.id === 'earth' ? 40 : 28;
      const bodyMat = this.finalizePlanetShader(this.createPlanetMaterial(spec));
      const bodyMesh = new THREE.Mesh(new THREE.SphereGeometry(spec.radius, segW, segH), bodyMat);
      // 太阳系轨道上的地球由 4K 真卫星 earthSystemGroup 单球全程统一接管，杜绝双地球重叠与切换断层！
      if (isEarth) {
        bodyMesh.visible = false;
      }
      tiltGroup.add(bodyMesh);

      let ringMesh: THREE.Mesh<THREE.RingGeometry, THREE.ShaderMaterial> | undefined;
      if (spec.id === 'saturn') {
        const ringGeo = new THREE.RingGeometry(spec.radius * 1.32, spec.radius * 2.48, 128, 4);
        const ringMat = this.createSaturnRingMaterial(spec.radius);
        ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.x = -Math.PI * 0.5;
        tiltGroup.add(ringMesh);
      } else if (spec.id === 'uranus') {
        const ringGeo = new THREE.RingGeometry(spec.radius * 1.48, spec.radius * 1.72, 96, 1);
        const ringMat = new THREE.ShaderMaterial({
          uniforms: {
            uOpacity: { value: 1.0 },
            uCyanTone: { value: this.palette.cyanTone.clone() },
          },
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
          vertexShader: SOLAR_GLSL_16,
          fragmentShader: SOLAR_GLSL_17,
        });
        ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.x = -Math.PI * 0.5;
        tiltGroup.add(ringMesh);
      }

      let moonMesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> | undefined;
      if (isEarth) {
        const moonMat = this.finalizePlanetShader(
          this.createPlanetMaterial({
            id: 'mercury',
            orbitR: 1.4,
            radius: 0.14,
            speed: 0.65,
            phase: 1.1,
            axialTilt: 0,
            spinSpeed: 0,
          }),
        );
        moonMesh = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 14), moonMat);
        // 月球同样随 earthSystemGroup 统一运行，此处隐藏占位防重影
        moonMesh.visible = false;
        holder.add(moonMesh);
        this.earthHolder = holder;
      }

      holder.position.set(Math.cos(spec.phase) * spec.orbitR, 0, Math.sin(spec.phase) * spec.orbitR);
      this.group.add(holder);
      this.planets.push({ spec, holder, bodyMesh, orbitLine, ringMesh, moonMesh });
    }
  }

  private buildAsteroidBelt(): void {
    const pos = new Float32Array(ASTEROID_COUNT * 3);
    const col = new Float32Array(ASTEROID_COUNT * 3);
    const sizes = new Float32Array(ASTEROID_COUNT);

    const warmRock = this.palette.sandTone;
    const coolRock = this.palette.orbitLine;

    for (let i = 0; i < ASTEROID_COUNT; i++) {
      const a = this.detRand(i * 19 + 5) * Math.PI * 2;
      // 集中在火星(18.0)与木星(26.8)之间的主小行星带 (20.4 .. 23.2)
      const radialSpread = (this.detRand(i * 37 + 11) + this.detRand(i * 53 + 3)) * 0.5;
      const r = 20.4 + radialSpread * 2.8;
      const y = (this.detRand(i * 43 + 7) - 0.5) * 0.82;

      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = Math.sin(a) * r;

      const mixT = this.detRand(i * 61 + 17);
      const bright = 0.55 + this.detRand(i * 71 + 23) * 0.45;
      col[i * 3] = THREE.MathUtils.lerp(coolRock.r, warmRock.r, mixT) * bright;
      col[i * 3 + 1] = THREE.MathUtils.lerp(coolRock.g, warmRock.g, mixT) * bright;
      col[i * 3 + 2] = THREE.MathUtils.lerp(coolRock.b, warmRock.b, mixT) * bright;

      sizes[i] = 0.9 + Math.pow(this.detRand(i * 83 + 29), 2.2) * 2.2;
    }

    const astGeo = new THREE.BufferGeometry();
    astGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    astGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    astGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    const astMat = new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: 1.0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      transparent: true,
      depthWrite: false,
      vertexShader: SOLAR_GLSL_18,
      fragmentShader: SOLAR_GLSL_19,
    });

    this.asteroidPoints = new THREE.Points(astGeo, astMat);
    this.group.add(this.asteroidPoints);
  }

  private buildPlanetGlints(): void {
    // 颜色按各行星肉眼所见的色调，饱和度压低
    const tint: Record<string, [number, number, number]> = {
      mercury: [0.74, 0.72, 0.7],
      venus: [0.98, 0.93, 0.8],
      earth: [0.62, 0.78, 1.0],
      mars: [0.95, 0.6, 0.45],
      jupiter: [0.95, 0.86, 0.74],
      saturn: [0.95, 0.89, 0.7],
      uranus: [0.74, 0.92, 0.94],
      neptune: [0.55, 0.68, 1.0],
    };
    const n = this.planets.length;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const col = new Float32Array(n * 3);
    this.planets.forEach((p, i) => col.set(tint[p.spec.id] ?? [1, 1, 1], i * 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.glintPoints = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { uOpacity: { value: 1 }, uPx: { value: 9 * Math.min(2, window.devicePixelRatio || 1) } },
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        vertexShader: `
          uniform float uPx;
          varying vec3 vColor;
          void main() {
            vColor = color;
            gl_PointSize = uPx;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uOpacity;
          varying vec3 vColor;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            float a = exp(-d * d * 7.0) * 0.9 + exp(-d * 3.0) * 0.12;
            gl_FragColor = vec4(vColor * a * uOpacity * (1.0 - smoothstep(0.8, 1.0, d)), 1.0);
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.glintPoints.frustumCulled = false;
    this.group.add(this.glintPoints);
  }

  public setSelectedBody(id: string | null): void {
    this.selectedBodyId = id;
  }

  public getEarthOrbitAngle(elapsedSec: number, extraEarthPhase = 0): number {
    return EARTH_PHASE + elapsedSec * EARTH_ORBIT_SPEED + extraEarthPhase;
  }

  public getEarthLocalPosition(elapsedSec: number, extraEarthPhase: number, out: THREE.Vector3): THREE.Vector3 {
    const ang = this.getEarthOrbitAngle(elapsedSec, extraEarthPhase);
    return out.set(Math.cos(ang) * EARTH_ORBIT_R, 0, Math.sin(ang) * EARTH_ORBIT_R);
  }

  public update(
    elapsedSec: number,
    opacity: number,
    camera: THREE.Camera,
    extraEarthPhase = 0,
    earthOrbitBoost = 0,
    /** 公转用的慢时钟（不传则与画面时间相同） */
    orbitSec = elapsedSec,
    /** 轨道线的显隐（0–1），只在太阳系全景附近淡现 */
    orbitLineAlpha = 1,
    /** 太阳本体（光球 + 日冕）的缩放 */
    sunScale = 1,
    /** 行星本体的缩放（不传与太阳相同） */
    planetScale = sunScale,
    /** 飞行镜头：w = 占多少，camLocal = 镜头在太阳系坐标里的位置；行星按离镜头多远决定画多大 */
    flight?: { w: number; camLocal: THREE.Vector3; scaleOf: (id: string, distance: number) => number },
  ): void {
    const clampedOpacity = Math.max(0, Math.min(1, opacity));
    const hasAnyVisible = clampedOpacity > 0.002 || earthOrbitBoost > 0.002;
    this.group.visible = hasAnyVisible;
    if (!this.group.visible) return;

    this.group.updateWorldMatrix(true, false);

    // 1. 面向相机对齐日冕流线与日珥火舌层 (兼容父组任意缩放与偏移)
    this.group.getWorldQuaternion(this.tmpGroupQuat);
    this.tmpInvQuat.copy(this.tmpGroupQuat).invert();
    camera.getWorldQuaternion(this.tmpCamQuat);
    this.coronaBillboardGroup.quaternion.copy(this.tmpInvQuat).multiply(this.tmpCamQuat);

    // 2. 太阳本体缓慢自转与日珥时间推进
    this.sunSpinGroup.rotation.y = elapsedSec * 0.012;
    this.sunSpinGroup.scale.setScalar(sunScale);
    this.coronaBillboardGroup.scale.setScalar(sunScale);
    this.sunMesh.material.uniforms.uTime.value = elapsedSec;
    this.sunMesh.material.uniforms.uOpacity.value = clampedOpacity;

    this.coronaStreamersMesh.material.uniforms.uTime.value = elapsedSec;
    this.coronaStreamersMesh.material.uniforms.uOpacity.value = clampedOpacity;

    this.prominenceLimbMesh.material.uniforms.uTime.value = elapsedSec;
    this.prominenceLimbMesh.material.uniforms.uOpacity.value = clampedOpacity;

    this.outerHaloMesh.material.uniforms.uOpacity.value = clampedOpacity;

    for (const loopMesh of this.prominenceLoops) {
      loopMesh.material.uniforms.uTime.value = elapsedSec;
      loopMesh.material.uniforms.uOpacity.value = clampedOpacity;
    }

    // 3. 太阳世界坐标（用于每颗行星晨昏线与土星环阴影）
    this.sunMesh.getWorldPosition(this.tmpSolarPos);

    // 4. 八大行星按开普勒速度比同步公转（支持轨道丝滑推进 extraEarthPhase，让所有行星与地球在真实轨道上协调流转）
    const keplerTimeScale = extraEarthPhase / EARTH_ORBIT_SPEED;
    for (const p of this.planets) {
      const ang = p.spec.phase + (orbitSec + keplerTimeScale) * p.spec.speed;
      p.holder.position.set(Math.cos(ang) * p.spec.orbitR, 0, Math.sin(ang) * p.spec.orbitR);
      // 离得还近时行星本体和太阳一样画小：模型里轨道间距是压过的，原大的木星会像贴在地球旁
      if (p.spec.id !== 'earth') {
        const near = flight && flight.w > 0 ? flight.scaleOf(p.spec.id, p.holder.position.distanceTo(flight.camLocal)) : 1;
        p.holder.scale.setScalar(flight && flight.w > 0 ? planetScale + (near - planetScale) * flight.w : planetScale);
      }

      const isSelected = this.selectedBodyId === p.spec.id;
      const isEarth = p.spec.id === 'earth';

      p.bodyMesh.rotation.y = elapsedSec * p.spec.spinSpeed * 0.2;
      p.bodyMesh.material.uniforms.uTime.value = elapsedSec;
      p.bodyMesh.material.uniforms.uOpacity.value = clampedOpacity;
      p.bodyMesh.material.uniforms.uSelected.value = isSelected ? 1.0 : 0.0;
      (p.bodyMesh.material.uniforms.uSunWorldPos.value as THREE.Vector3).copy(this.tmpSolarPos);

      // 地球轨道在刚开始从地球拉远时即率先柔亮浮现，视觉上牢牢牵引「地球在太阳轨道上滑行」的连续感
      if (isSelected) {
        p.orbitLine.material.color.copy(isEarth ? this.palette.earthBlue : this.palette.goldTone);
        p.orbitLine.material.opacity = Math.max(0.7 * clampedOpacity * orbitLineAlpha, isEarth ? 0.88 * earthOrbitBoost : 0);
      } else {
        p.orbitLine.material.color.copy(isEarth ? this.palette.earthBlue : this.palette.orbitLine);
        // 轨道线细而克制：地球的略亮一点，其余很淡
        const baseOrbitAlpha = (isEarth ? 0.9 : 0.48) * orbitLineAlpha;
        p.orbitLine.material.opacity = isEarth
          ? Math.max(baseOrbitAlpha * clampedOpacity, 0.82 * earthOrbitBoost)
          : baseOrbitAlpha * clampedOpacity;
      }

      if (p.ringMesh) {
        p.ringMesh.material.uniforms.uOpacity.value = clampedOpacity;
        if (p.spec.id === 'saturn') {
          p.holder.updateWorldMatrix(true, false);
          p.holder.getWorldPosition(p.ringMesh.material.uniforms.uPlanetWorldPos.value as THREE.Vector3);
          (p.ringMesh.material.uniforms.uSunWorldPos.value as THREE.Vector3).copy(this.tmpSolarPos);
        }
      }

      if (p.moonMesh && p.moonMesh.visible) {
        const mAng = elapsedSec * 0.65 + 1.1;
        p.moonMesh.position.set(Math.cos(mAng) * 1.4, Math.sin(mAng) * 0.1, Math.sin(mAng) * 1.4);
        p.moonMesh.material.uniforms.uOpacity.value = clampedOpacity;
        (p.moonMesh.material.uniforms.uSunWorldPos.value as THREE.Vector3).copy(this.tmpSolarPos);
      }
    }

    // 5. 小行星带缓慢公转
    this.asteroidPoints.rotation.y = (orbitSec + keplerTimeScale * 0.35) * 0.018;

    // 6. 行星的小光点：按真实比例画，内行星在全景里只有一两个像素，垫一粒恒定大小的柔光才看得见
    const gp = this.glintPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    this.planets.forEach((p, i) => gp.setXYZ(i, p.holder.position.x, p.holder.position.y, p.holder.position.z));
    gp.needsUpdate = true;
    this.glintPoints.material.uniforms.uOpacity.value = clampedOpacity;
    const auPos = this.auLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    auPos.setXYZ(1, this.earthHolder.position.x, this.earthHolder.position.y, this.earthHolder.position.z);
    auPos.needsUpdate = true;
    this.auLine.material.opacity = 0.55 * clampedOpacity * orbitLineAlpha;
    this.asteroidPoints.material.uniforms.uOpacity.value = clampedOpacity;
  }

  /** 某颗行星此刻在太阳系坐标里的位置（与 update 里的公转算法一致；飞行路径在画之前就要用） */
  public getPlanetLocalPosition(id: SolarPlanetSpecId, orbitSec: number, extraEarthPhase: number, out: THREE.Vector3): THREE.Vector3 {
    const spec = this.planets.find((p) => p.spec.id === id)!.spec;
    const ang = spec.phase + (orbitSec + extraEarthPhase / EARTH_ORBIT_SPEED) * spec.speed;
    return out.set(Math.cos(ang) * spec.orbitR, 0, Math.sin(ang) * spec.orbitR);
  }

  public getEarthWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    this.earthHolder.updateWorldMatrix(true, false);
    return this.earthHolder.getWorldPosition(out);
  }

  public getSunWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    this.sunMesh.updateWorldMatrix(true, false);
    return this.sunMesh.getWorldPosition(out);
  }

  public getPlanetWorldPositions(): { id: SolarPlanetSpecId; worldPos: THREE.Vector3; radius: number }[] {
    return this.planets.map((p) => {
      p.holder.updateWorldMatrix(true, false);
      const worldPos = new THREE.Vector3();
      p.holder.getWorldPosition(worldPos);
      return { id: p.spec.id, worldPos, radius: p.spec.radius * p.holder.scale.x };
    });
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.LineLoop) {
        obj.geometry.dispose();
        const mat = obj.material;
        if (Array.isArray(mat)) {
          for (const m of mat) m.dispose();
        } else {
          mat.dispose();
        }
      }
    });
  }
}
