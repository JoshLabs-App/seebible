/**
 * 飞行镜头总装（事项 216 第三轮；按需下载，不进引擎主包）：把太阳系里的飞行路径、掠过的微粒、小行星带和随速度变化的
 * 视场角接到宇宙总控上。CosmicUniverseSystem 每帧先摆好原来的全景镜头，再调这里的 update，
 * 由它按 flightWeight 把镜头挪到飞行路径上。层级 L 仍是唯一的输入，手动拖拉杆和自动飞行走同一条路。
 */
import * as THREE from 'three';
import { AsteroidBelt } from './asteroidBelt';
import { BELT_PHASE, BELT_RADIUS, SolarFlightPath, approachScale, flightWeight, type FlightBodyId } from './flightPath';
import { PassingField } from './passingField';
import { NearStars } from './nearStars';
import { GalaxyGlow } from './galaxyGlow';
import { RealSkySphere } from './realSkySphere';
import { RealBodyTextures } from './realTextures';
import { SKY_DIM_GLOW, SKY_DIM_STARS } from '../../data/cosmicJourney/skyMap';
import { DeepNebulae } from './deepNebulae';
import { FarWeb } from './farWeb';
import { DEEP_PATH_FACTS, EXIT_DIR, PANORAMA_LEVEL, deepFlightWeight, deepLookDir, deepPathPos } from '../../data/cosmicJourney/deepPath';
import { SAGITTARIUS_ARM_POS, type Vec3 } from '../../data/cosmicJourney/galactic';
import { smooth01 } from './cosmicShared';
import type { SolarRenderer } from './SolarRenderer';

const BASE_FOV = 40;
const FLIGHT_BODIES: readonly FlightBodyId[] = ['earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
const wrapPi = (a: number) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

export interface FlightRigFrame {
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  solar: SolarRenderer;
  /** 月球球体（总控的，贴图补丁接在它上面） */
  moon: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  level: number;
  dtSec: number;
  orbitSec: number;
  extraPhase: number;
  solarVis: number;
  /** 镜头实际的方位与极角（用户拖过画面就和脚本不一样，差值就是他转头看的角度） */
  orbitTheta: number;
  orbitPhi: number;
  /**
   * 镜头脚本在这一级的方位与极角（界面层每帧给；没给 = 不算转头）。
   * 引擎不直接引入镜头脚本：脚本和经文小字不该跟着进引擎的包。
   */
  scriptLook: { theta: number; phi: number } | null;
  /** 环绕镜头的半径 */
  camRadius: number;
  /** 镜头在银河坐标里的位置：进来时是环绕镜头的位置，这里按深空飞行的权重改写 */
  deepPos: THREE.Vector3;
  /** 银河坐标到世界的转角（当前层级的），和太阳系里用的那个固定倾角 */
  deepQuat: THREE.Quaternion;
  galTilt: THREE.Quaternion;
  /** 太阳在银河坐标里的位置 */
  anchor: THREE.Vector3;
}

/** 名称标注的入口（celestialLabels 给的） */
export type LabelPush = (
  worldPos: THREE.Vector3,
  radiusWorld: number,
  opts: { id: string; nameKey: string; label: string; subLabel: string; targetLevel: number; priority: number; isBelow?: boolean; alpha?: number; widthPx?: number },
) => void;

export class FlightRig {
  public readonly path = new SolarFlightPath();
  public readonly field: PassingField;
  public readonly belt: AsteroidBelt;
  /** 近邻恒星：出太阳系后从身旁掠过的那一层星（挂在深空那一遍里） */
  public readonly stars: NearStars;
  /** 从银盘里面看出去的银河光带 */
  public readonly glow: GalaxyGlow;
  /** 路上掠过的星云与星团（第五轮） */
  public readonly nebulae: DeepNebulae;
  /** 出了仙女座以后的远方宇宙网与终点微光（第五轮） */
  public readonly farWeb: FarWeb;
  /** NASA 真实全天星图天球（事项 243 · T3），画在深空那一遍的最先 */
  public readonly sky = new RealSkySphere();
  /** 月球、太阳、八大行星的真实贴图（事项 243 · T2） */
  public readonly bodyTex = new RealBodyTextures();
  /** 程序撒的背景星要乘多少（星图可见处减淡；总控每帧读它，没有星图时是 1） */
  public starDim = 1;
  /** 挂在深空那一遍里的全部东西（总控只加这一组） */
  public readonly deep = new THREE.Group();
  /** 深空飞行镜头占多少（0–1）：出太阳系到银河全景、银河全景到回望宇宙网之间 */
  public deepWeight = 0;
  private readonly startDir: Vec3 = [0, 0, 1];
  private readonly deepTmp: Vec3 = [0, 0, 0];
  private readonly deepLook = new THREE.Vector3();
  private readonly deepUp = new THREE.Vector3();
  private readonly origin = new THREE.Vector3();
  private readonly camWorld = new THREE.Vector3();
  /** 飞行镜头占多少（0–1），标签和行星大小都读它 */
  public weight = 0;
  /** 小行星带中段在世界里的位置（给名称标签用） */
  public readonly beltWorld = new THREE.Vector3();
  /** 远处行星画多小（太阳系渲染器逐颗来问） */
  public readonly scaleOf = approachScale;
  /** 减少动态效果时为 false：不画微粒拖影、视场角不随速度变 */
  public motionFx = true;

  private readonly bodies = Object.fromEntries(FLIGHT_BODIES.map((id) => [id, new THREE.Vector3()])) as Record<FlightBodyId, THREE.Vector3>;
  /** 飞行镜头在太阳系坐标里的位置（行星按离它多远决定画多大） */
  public readonly posLocal = new THREE.Vector3();
  private readonly prevLocal = new THREE.Vector3();
  private hasPrev = false;
  private prevLevel = -1;
  private readonly dir = new THREE.Vector3();
  private readonly posWorld = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly lookMat = new THREE.Matrix4();
  private readonly flightQuat = new THREE.Quaternion();
  private readonly lookQuat = new THREE.Quaternion();
  private readonly lookEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly groupQuat = new THREE.Quaternion();
  private readonly invCamQuat = new THREE.Quaternion();
  private readonly moveView = new THREE.Vector3();
  private readonly tmp = new THREE.Vector3();
  private readonly vpSize = new THREE.Vector2();
  /** 名称投影用的镜头（每帧 update 时记下） */
  private labelCam: THREE.Camera = new THREE.PerspectiveCamera();
  private fov = BASE_FOV;
  private baseDpr = 0;
  private avgDt = 1 / 60;
  private slowFor = 0;
  private fieldAllowed = true;
  private glowAllowed = true;

  /**
   * 设备吃力时自动让步：太空段连续两秒半平均帧时间超过 30 毫秒（低于约 33 帧），就把渲染分辨率
   * 降一档（最低到 1 倍）；已经最低还慢，就关掉掠过的微粒。回到地面时分辨率还原。
   */
  private govern(renderer: THREE.WebGLRenderer, level: number, dtSec: number): void {
    if (!this.baseDpr) this.baseDpr = renderer.getPixelRatio();
    if (level < 1.5) {
      if (Math.abs(renderer.getPixelRatio() - this.baseDpr) > 0.01) renderer.setPixelRatio(this.baseDpr);
      this.slowFor = 0;
      return;
    }
    // 画面是按需重画的：歇了一阵后的第一帧间隔很长，不算数
    if (dtSec <= 0 || dtSec >= 0.099) return;
    this.avgDt += (dtSec - this.avgDt) * 0.06;
    this.slowFor = this.avgDt > 0.03 ? this.slowFor + dtSec : Math.max(0, this.slowFor - dtSec * 2);
    if (this.slowFor < 2.5) return;
    this.slowFor = 0;
    const cur = renderer.getPixelRatio();
    if (cur > 1.01) renderer.setPixelRatio(Math.max(1, cur - 0.25));
    else if (this.fieldAllowed) this.fieldAllowed = false;
    else if (this.glowAllowed) this.glowAllowed = false;
    else this.nebulae.reduce();
  }

  constructor(lowPower: boolean, core: THREE.Color, arm: THREE.Color) {
    this.glow = new GalaxyGlow(lowPower, core, arm);
    this.field = new PassingField(lowPower ? 220 : 420);
    this.belt = new AsteroidBelt(lowPower ? 320 : 700);
    this.stars = new NearStars(lowPower);
    this.nebulae = new DeepNebulae(lowPower, (id) => DEEP_PATH_FACTS.passes.find((p) => p.id === id)?.level);
    this.farWeb = new FarWeb(lowPower, core.clone().lerp(new THREE.Color(1, 1, 1), 0.35), arm.clone().lerp(new THREE.Color(1, 1, 1), 0.55));
    this.deep.add(this.sky.mesh, this.glow.mesh, this.stars.points, this.nebulae.group, this.farWeb.group);
  }

  public update(f: FlightRigFrame): void {
    const { camera, solar, level } = f;
    this.labelCam = camera;
    this.govern(f.renderer, level, f.dtSec);
    const portrait = camera.aspect < 0.95;
    const w = solar.group.visible ? flightWeight(level) : 0;
    this.weight = w;
    const jumped = this.prevLevel < 0 || Math.abs(level - this.prevLevel) > 0.25;
    this.moveView.set(0, 0, 0);
    if (w > 0) {
      for (const id of FLIGHT_BODIES) solar.getPlanetLocalPosition(id, f.orbitSec, f.extraPhase, this.bodies[id]);
      this.path.rebuild(this.bodies, portrait);
      this.path.positionAt(level, this.posLocal);
      this.path.directionAt(level, this.posLocal, this.dir);
      const m = solar.group.matrixWorld;
      this.posWorld.copy(this.posLocal).applyMatrix4(m);
      this.dir.transformDirection(m);
      this.target.copy(this.posWorld).add(this.dir);
      this.lookMat.lookAt(this.posWorld, this.target, camera.up);
      this.flightQuat.setFromRotationMatrix(this.lookMat);
      // 用户拖过画面：实际方位与脚本方位的差，就是他在飞船里转头的角度
      const yaw = f.scriptLook ? Math.max(-2.6, Math.min(2.6, wrapPi(f.orbitTheta - f.scriptLook.theta))) : 0;
      const pitch = f.scriptLook ? Math.max(-1.1, Math.min(1.1, f.orbitPhi - f.scriptLook.phi)) : 0;
      this.lookEuler.set(pitch, yaw, 0);
      this.flightQuat.multiply(this.lookQuat.setFromEuler(this.lookEuler));
      camera.position.lerp(this.posWorld, w);
      camera.quaternion.slerp(this.flightQuat, w);
      camera.updateMatrixWorld();
      if (this.hasPrev && !jumped) {
        // 这一帧在太阳系里走了多远，换到镜头自己的坐标里
        solar.group.getWorldQuaternion(this.groupQuat);
        this.invCamQuat.copy(camera.quaternion).invert();
        this.tmp
          .copy(this.posLocal)
          .sub(this.prevLocal)
          .multiplyScalar(solar.group.scale.x)
          .applyQuaternion(this.groupQuat)
          .applyQuaternion(this.invCamQuat);
        this.moveView.addScaledVector(this.tmp, w);
      }
      this.prevLocal.copy(this.posLocal);
      this.hasPrev = true;
      this.beltWorld.set(Math.cos(BELT_PHASE) * BELT_RADIUS, 0.3, Math.sin(BELT_PHASE) * BELT_RADIUS).applyMatrix4(m);
    } else {
      this.hasPrev = false;
    }
    // 出太阳系以后的深空飞行：位置在银河坐标里沿路径走，朝向由路径给，再转到世界里
    const wd = deepFlightWeight(level);
    this.deepWeight = wd;
    if (wd > 0) {
      // 离开太阳系那一刻镜头在太阳的哪个方向（银河坐标）：从那个方向退出去，太阳正好留在身后原来的位置上
      this.tmp.copy(camera.position).normalize().applyQuaternion(this.invCamQuat.copy(f.galTilt).invert());
      this.startDir[0] = this.tmp.x;
      this.startDir[1] = this.tmp.y;
      this.startDir[2] = this.tmp.z;
      deepPathPos(level, this.startDir, this.deepTmp);
      f.deepPos.lerp(this.tmp.set(this.deepTmp[0], this.deepTmp[1], this.deepTmp[2]), wd);
      deepLookDir(level, this.startDir, this.deepTmp);
      this.deepLook.set(this.deepTmp[0], this.deepTmp[1], this.deepTmp[2]).applyQuaternion(f.deepQuat);
      // 「上」的提示：过了银河全景加一点前进方向，俯视仙女座时画面不会打转（正上方 = 前进方向）
      this.deepUp.set(0, 1, 0);
      if (level > PANORAMA_LEVEL) this.deepUp.set(EXIT_DIR[0] * 0.6, 1, EXIT_DIR[2] * 0.6);
      this.lookMat.lookAt(this.origin, this.deepLook, this.deepUp);
      this.flightQuat.setFromRotationMatrix(this.lookMat);
      const yaw = f.scriptLook ? Math.max(-2.6, Math.min(2.6, wrapPi(f.orbitTheta - f.scriptLook.theta))) : 0;
      const pitch = f.scriptLook ? Math.max(-1.1, Math.min(1.1, f.orbitPhi - f.scriptLook.phi)) : 0;
      this.lookEuler.set(pitch, yaw, 0);
      this.flightQuat.multiply(this.lookQuat.setFromEuler(this.lookEuler));
      camera.quaternion.slerp(this.flightQuat, wd);
      camera.updateMatrixWorld();
    }
    this.camWorld.copy(camera.position);
    this.sky.update(f.renderer, camera, f.deepQuat, level);
    this.bodyTex.update(f.renderer, camera, solar, f.moon, level, f.dtSec);
    this.starDim = 1 - SKY_DIM_STARS * this.sky.visibility;
    this.glow.update(camera, f.deepPos, f.deepQuat, level, this.glowAllowed, 1 - SKY_DIM_GLOW * this.sky.visibility);
    this.stars.update(camera, f.deepPos, f.anchor, f.deepQuat, level, f.renderer.getPixelRatio());
    this.nebulae.update(camera, f.deepPos, f.anchor, f.deepQuat, level, f.renderer.getPixelRatio(), f.dtSec);
    const vp = f.renderer.getSize(this.vpSize);
    this.farWeb.update(camera, f.deepPos, f.deepQuat, level, vp.y, f.renderer.getPixelRatio(), f.orbitSec);
    // 向前飞时微粒迎面而来；环绕镜头是背对着去路往后退的，微粒朝画面深处退去
    if (!jumped) this.moveView.z += (level - this.prevLevel) * 120 * (1 - w - 2 * wd);
    this.prevLevel = level;

    const fade = smooth01(1.62, 1.74, level) * (1 - smooth01(6.2, 6.9, level));
    this.field.update(this.moveView, f.dtSec, this.motionFx && this.fieldAllowed, fade);
    this.belt.setOpacity(f.solarVis * smooth01(1.93, 1.99, level) * (1 - smooth01(2.2, 2.36, level)), f.renderer.getPixelRatio());

    // 越快视场角越开一点（最多约 4.5 度），缓缓跟上，不抖
    const wantFov = BASE_FOV + (this.motionFx ? 4.5 * smooth01(1.5, 9, this.field.flowSpeed) * fade : 0);
    this.fov += (wantFov - this.fov) * (1 - Math.exp(-f.dtSec * 1.6));
    if (Math.abs(camera.fov - this.fov) > 0.01) {
      camera.fov = this.fov;
      camera.updateProjectionMatrix();
    }
  }

  /** 深空里的名称：标名的近邻恒星、人马臂 */
  public deepLabels(level: number, deepRoot: THREE.Object3D, push: LabelPush): void {
    if (level > 2.5 && level < 3.32 && this.stars.points.visible) {
      const fromSun = this.stars.points.material.uniforms.uFromSun.value as number;
      const gain = this.stars.points.material.uniforms.uGain.value as number;
      this.stars.named.forEach((star, i) => {
        this.stars.worldPos(i, this.tmp);
        // 够亮才标：和画星用同一个亮度；早就甩在身后的不标
        const d = Math.max(0.001, this.tmp.distanceTo(this.camWorld));
        const m = Math.log2(1 + (star.lum * gain) / (d * d));
        const keep = smooth01(0.015, 0.12, star.pos.length() / Math.max(fromSun, 0.001));
        const alpha = smooth01(1.6, 3.2, m) * keep;
        if (alpha > 0.05) push(this.tmp, 0, { id: `star_pin_${star.key}`, nameKey: star.key, label: star.key, subLabel: '', targetLevel: 2.86, priority: 13 + Math.min(6, m * 0.4), alpha, widthPx: 84, isBelow: star.key === 'proxima' });
      });
    }
    if (level > 3.0 && level < 3.75) {
      this.tmp.set(SAGITTARIUS_ARM_POS[0], SAGITTARIUS_ARM_POS[1], SAGITTARIUS_ARM_POS[2]).applyMatrix4(deepRoot.matrixWorld);
      push(this.tmp, 0, { id: 'sagittarius_arm_pin', nameKey: 'sagittariusArm', label: '人马臂', subLabel: '', targetLevel: 3.3, priority: 11, alpha: smooth01(3.16, 3.26, level), widthPx: 72 });
    }
    // 第五轮的星云星团：名字在按需下载的星表里（中英成对），按页面语言取；不在全站名称表里，所以 nameKey 留一个查不到的键
    if (level > 2.8 && level < 3.45) {
      const en = typeof document !== 'undefined' && /^en/i.test(document.documentElement.lang || '');
      this.nebulae.labels(level, this.labelCam, (id, zh, enName, world, alpha) =>
        push(world, 0, { id: `nebula_pin_${id}`, nameKey: `deep_${id}`, label: en ? enName : zh, subLabel: '', targetLevel: level, priority: id === 'm4' ? 9 : 12, alpha, widthPx: en ? 132 : 96 }),
      );
    }
  }

  public dispose(): void {
    this.sky.dispose();
    this.bodyTex.dispose();
    this.stars.dispose();
    this.glow.dispose();
    this.nebulae.dispose();
    this.farWeb.dispose();
    this.field.dispose();
    this.belt.dispose();
  }
}
