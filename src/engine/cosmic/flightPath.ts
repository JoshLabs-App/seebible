/**
 * 太阳系里的飞行路径（事项 216 第三轮）：镜头真的向前飞，行星靠透视从身边掠过。
 *
 * 路径只由层级 L 决定（拉杆值是单一真源），在太阳系自己的坐标里算：从地球背后出发，回望地球，
 * 掉头向外，依次从火星、小行星带、木星、土星、天王星、海王星旁边飞过，最后回头看太阳。
 * 每个掠过点的层级与 src/data/cosmicJourney/script.ts 的 JOURNEY_PASSES 一一对应（单测把关）。
 * 两端（1.90 起、2.45 止）由 flightWeight 与原来的全景镜头平滑接上。
 */
import * as THREE from 'three';

export type FlightBodyId = 'earth' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune';

/** 各掠过点的层级：改这里要同步改 script.ts 的 JOURNEY_PASSES 和 distance.ts 的 DISTANCE_MARKS */
export const FLIGHT_PASS_LEVEL: Record<Exclude<FlightBodyId, 'earth'> | 'belt', number> = {
  mars: 1.98,
  belt: 2.04,
  jupiter: 2.12,
  saturn: 2.22,
  uranus: 2.31,
  neptune: 2.38,
};

export const FLIGHT_START_LEVEL = 1.9;
export const FLIGHT_END_LEVEL = 2.45;

/** 小行星带中段在太阳系坐标里的位置（火星与木星轨道之间） */
export const BELT_RADIUS = 21;
export const BELT_PHASE = 0.86;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * 飞行镜头占多少：0 = 全景推拉镜头。
 * 2026-12-27 JOSHUA 定：不要逐颗行星近距离飞掠、运镜不要环绕摆动——太阳系段只做平稳拉远的全景，
 * 看八大行星轨道整体运作；逐行星路径保留给「资料」选星体等旧入口的数据对齐，不再接管镜头。
 */
export function flightWeight(_level: number): number {
  return 0;
}

/** 从多近的地方掠过（太阳系坐标的长度单位；木星半径 2.24、土星 1.89） */
export const PASS_DISTANCE: Record<Exclude<FlightBodyId, 'earth'>, number> = {
  mars: 0.78,
  jupiter: 7.0,
  saturn: 6.7,
  uranus: 3.1,
  neptune: 3.1,
};

/**
 * 飞行镜头里一颗行星画多大（相对原大）：离得远时画小，越近越接近原大，到掠过点正好原大。
 * 太阳系模型里轨道间距是压过的，原大的木星从火星看过去就已经很大；这样画，远处的目标是一个
 * 小圆点，随着飞近稳稳变大，才有「飞了很远才到」的感觉。
 */
export function approachScale(id: string, distance: number): number {
  const pass = (PASS_DISTANCE as Record<string, number>)[id];
  if (!pass) return 1;
  const k = pass / Math.max(pass, distance);
  return Math.max(0.12, k * k);
}

const UP = new THREE.Vector3(0, 1, 0);
const NODE_COUNT = 9;

export class SolarFlightPath {
  private readonly nodeL: number[] = [1.86, 1.93, 1.98, 2.04, 2.12, 2.22, 2.31, 2.38, 2.46];
  private readonly nodes = Array.from({ length: NODE_COUNT }, () => new THREE.Vector3());
  private readonly tangents = Array.from({ length: NODE_COUNT }, () => new THREE.Vector3());
  private readonly targets: THREE.Vector3[] = [];
  private readonly radial = new THREE.Vector3();
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly dirA = new THREE.Vector3();
  private readonly dirB = new THREE.Vector3();

  /** 掠过点：行星朝太阳的一侧、略高于黄道面；竖屏抬得更高，行星从画面下方掠过，不会一下滑出窄画面 */
  private passPoint(body: THREE.Vector3, dist: number, portrait: boolean, lift: number, out: THREE.Vector3): void {
    this.radial.copy(body).setY(0).normalize();
    const side = portrait ? 0.5 : 0.86;
    const up = portrait ? Math.max(lift, 0.86) : lift;
    const n = Math.hypot(side, up);
    out.copy(body).addScaledVector(this.radial, (-side / n) * dist).addScaledVector(UP, (up / n) * dist);
  }

  /**
   * 按当前行星位置重算路径。bodies 是太阳系坐标（太阳在原点，黄道面是 y = 0）。
   * 行星在慢慢公转，所以每帧算一次；计算量很小。
   */
  public rebuild(bodies: Record<FlightBodyId, THREE.Vector3>, portrait: boolean): void {
    const n = this.nodes;
    const earth = bodies.earth;
    this.radial.copy(earth).setY(0).normalize();
    // 出发：在地球背后（背着太阳的一侧）回望地球，慢慢退远
    n[0].copy(earth).addScaledVector(this.radial, 3.2).addScaledVector(UP, 0.45);
    n[1].copy(earth).addScaledVector(this.radial, 4.6).addScaledVector(UP, 0.7);
    this.passPoint(bodies.mars, PASS_DISTANCE.mars, portrait, 0.42, n[2]);
    n[3].set(Math.cos(BELT_PHASE) * BELT_RADIUS, 0.42, Math.sin(BELT_PHASE) * BELT_RADIUS);
    this.passPoint(bodies.jupiter, PASS_DISTANCE.jupiter, portrait, 0.36, n[4]);
    // 土星：抬高一些，从环面上方掠过，看得见环
    this.passPoint(bodies.saturn, PASS_DISTANCE.saturn, portrait, 0.62, n[5]);
    this.passPoint(bodies.uranus, PASS_DISTANCE.uranus, portrait, 0.4, n[6]);
    this.passPoint(bodies.neptune, PASS_DISTANCE.neptune, portrait, 0.4, n[7]);
    // 过了海王星继续向外、向上，回头看整个太阳系
    this.radial.copy(bodies.neptune).setY(0).normalize();
    n[8].copy(bodies.neptune).addScaledVector(this.radial, 9).addScaledVector(UP, 8);
    for (let i = 0; i < NODE_COUNT; i++) {
      const a = Math.max(0, i - 1);
      const b = Math.min(NODE_COUNT - 1, i + 1);
      this.tangents[i].copy(n[b]).sub(n[a]).multiplyScalar(1 / (this.nodeL[b] - this.nodeL[a]));
    }
    this.targets.length = 0;
    this.targets.push(earth, bodies.mars, bodies.jupiter, bodies.saturn, bodies.uranus, bodies.neptune);
  }

  /** 镜头在太阳系坐标里的位置 */
  public positionAt(level: number, out: THREE.Vector3): THREE.Vector3 {
    const L = Math.max(this.nodeL[0], Math.min(this.nodeL[NODE_COUNT - 1], level));
    let i = 0;
    while (i < NODE_COUNT - 2 && L > this.nodeL[i + 1]) i++;
    const h = this.nodeL[i + 1] - this.nodeL[i];
    const t = (L - this.nodeL[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return out
      .copy(this.nodes[i])
      .multiplyScalar(2 * t3 - 3 * t2 + 1)
      .addScaledVector(this.tangents[i], (t3 - 2 * t2 + t) * h)
      .addScaledVector(this.nodes[i + 1], -2 * t3 + 3 * t2)
      .addScaledVector(this.tangents[i + 1], (t3 - t2) * h);
  }

  /**
   * 镜头朝哪看（单位向量，太阳系坐标）：盯着前方的下一个天体；快到跟前时开始转向再下一个，
   * 于是行星在最近的那一刻从画面一侧滑出去。
   */
  public directionAt(level: number, camPos: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    // [从第几个目标, 到第几个目标, 开始转的层级, 转完的层级]
    const turns: readonly [number, number, number, number][] = [
      [0, 1, 1.925, 1.968],
      [1, 2, 1.972, 2.008],
      [2, 3, 2.106, 2.152],
      [3, 4, 2.207, 2.25],
      // 天王星、海王星小：一直盯着它到擦身而过，再转向下一个；过了海王星盯着它远去，
      // 随后由 flightWeight 把镜头升回太阳系全景
      [4, 5, 2.314, 2.356],
    ];
    let from = 0;
    let to = 0;
    let k = 0;
    for (const [a, b, l0, l1] of turns) {
      if (level >= l0) {
        from = a;
        to = b;
        k = smooth(l0, l1, level);
      }
    }
    const targetOf = (idx: number, v: THREE.Vector3) => {
      return v.copy(this.targets[idx]).sub(camPos).normalize();
    };
    targetOf(from, this.dirA);
    if (k <= 0) return out.copy(this.dirA);
    targetOf(to, this.dirB);
    if (k >= 1) return out.copy(this.dirB);
    // 两个方向之间沿大圆转过去（不是直线内插，转得匀）
    const dot = Math.max(-1, Math.min(1, this.dirA.dot(this.dirB)));
    const ang = Math.acos(dot);
    if (ang < 1e-4) return out.copy(this.dirB);
    if (ang > Math.PI - 1e-3) {
      // 正好相反：借「上」方向拐过去，免得不知道往哪边转
      this.tmpA.copy(this.dirA).addScaledVector(UP, 0.02).normalize();
      this.dirA.copy(this.tmpA);
    }
    const s = Math.sin(ang);
    this.tmpA.copy(this.dirA).multiplyScalar(Math.sin((1 - k) * ang) / s);
    this.tmpB.copy(this.dirB).multiplyScalar(Math.sin(k * ang) / s);
    return out.copy(this.tmpA).add(this.tmpB).normalize();
  }
}
