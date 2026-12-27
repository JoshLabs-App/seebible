/**
 * 宇宙之旅的导演（事项 216）：按镜头脚本每帧给引擎一个姿态（层级 + 方位）。
 * 层级就是右边拉杆的值，拉杆胶囊跟着引擎回报的层级走，所以只有一份真值。
 *
 * 第三轮起飞行是常态、无感继续：人一动手（拖画面、拖拉杆、点档位、滚轮）前进就在约 0.4 秒里
 * 减速到停，镜头完全听他的；停手约 1 秒后从拉杆当前位置平滑起步，约 2 秒回到原速，
 * 他转过去的视角缓缓回到脚本方向。只有按了暂停键才一直停着。
 */

import {
  JOURNEY_END_LEVEL,
  JOURNEY_TIMELINE,
  JOURNEY_TIMELINE_PORTRAIT,
  JOURNEY_TOTAL_SEC,
  nextArrivalTime,
  sampleJourney,
  timeForLevel,
} from '../../data/cosmicJourney/script';

export interface JourneyPose {
  level: number;
  phi: number;
  az: number;
  /** 层级正在被别的操作改（点了档位在飞过去、滚轮缩放还没落定） */
  levelBusy?: boolean;
  /** 手指或鼠标正按在画面上 */
  pointerDown?: boolean;
}

export interface JourneyWorld {
  setJourneyPose: (level: number, phi: number, az: number) => void;
  setJourneyLevel: (level: number) => void;
  getJourneyPose: () => JourneyPose;
  getJourneyCamera?: () => number[];
  setJourneyScriptLook?: (phi: number, az: number) => void;
  resetJourneyStage: () => void;
  setCosmicLevel: (level: number, instant?: boolean) => void;
  setIdleSpinPaused: (paused: boolean) => void;
  setJourneyOrbitTarget: (phi: number, az: number) => void;
}

export interface JourneyInput {
  /** 手按在拉杆上 */
  railHeld: boolean;
  /** 在读资料（「资料」展开着）：停住，收起后过一会儿继续 */
  reading: boolean;
  /** 按了暂停键，或已经到终点 */
  paused: boolean;
}

/** 飞行中 / 手动中（人在操作或刚停手）/ 恢复中（正在起步）/ 暂停 */
export type JourneyPhase = 'flying' | 'manual' | 'resuming' | 'paused';

/** 停手多久后继续、起步用几秒回到原速、减速到停用几秒、视角用几秒回到脚本方向、跳站用几秒 */
export const RESUME_DELAY_SEC = 1.0;
export const RAMP_UP_SEC = 2.0;
export const RAMP_DOWN_SEC = 0.4;
const VIEW_RETURN_SEC = 2.8;
const JUMP_SEC = 2.4;
/** 减少动态时换档的幕布：换档前后各用这么多秒淡出淡入 */
const CURTAIN_SEC = 1.2;

/**
 * 飞到某一级（T9）：沿脚本的时间线「时间加速」。时间速率从 1 缓缓加到巡航倍率、巡航、再缓缓减回 1，
 * 到了不停，直接接着按原速往前飞。想改体感只改这几个常量：
 * 飞行时长 = 在 [最短, 最长] 之间按「要飞过的脚本秒数」伸缩；加减速各占总时长的 WARP_RAMP 份。
 */
export const FLY_TAP_MIN_SEC = 3.5;
export const FLY_TAP_MAX_SEC = 16;
/** 脚本里要飞过这么多秒就算「最远」，用最长时长 */
const FLY_FULL_SPAN_SEC = 150;
/** 加速段与减速段各占总时长的比例（其余是巡航） */
const WARP_RAMP = 0.32;
/** 巡航倍率下限（要飞的距离太短时也至少这么快，免得飞得比原速还慢） */
const WARP_MIN_RATE = 1.6;
/** 减少动态：淡出、换位、淡入各用这么多秒 */
const REDUCED_FADE_SEC = 0.45;

export interface FlyOptions {
  minSec?: number;
  maxSec?: number;
}

interface WarpState {
  /** 起点、终点（脚本秒），方向 = 终点减起点的符号 */
  t0: number;
  t1: number;
  dur: number;
  elapsed: number;
  /** 巡航倍率（正数；往回飞时是倒放的倍率） */
  peak: number;
  back: boolean;
}

/** 加速 / 减速段的缓动曲线：0 到 1 平滑 */
function warpProfile(u: number): number {
  const a = WARP_RAMP;
  if (u <= 0 || u >= 1) return 0;
  if (u < a) return ease(u / a);
  if (u > 1 - a) return ease((1 - u) / a);
  return 1;
}

function ease(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

const wrapPi = (a: number) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

export class JourneyDirector {
  public timeSec = 0;
  /** 前进速度占原速的多少（0–1，已缓动）：声音和仪表读它 */
  public speedFactor = 0;
  public phase: JourneyPhase = 'resuming';
  /** 最近一帧写给引擎的层级变化率（每秒），连续性检查用 */
  public levelSpeed = 0;

  private factor = 0;
  private idleFor = RESUME_DELAY_SEC;
  /** 层级现在归导演写（false = 人在拖拉杆 / 点了档位，等他停手再接回来） */
  private owned = true;
  private wasGo = false;
  private viewFree = false;
  private viewBlend = 1;
  private offAz = 0;
  private offPhi = 0;
  private lastWritten: number | null = null;
  private jump: { level: number; t: number } | null = null;
  private frameTimes: number[] = [];
  private reduced: boolean;
  private warp: WarpState | null = null;
  /** 减少动态下的「淡出、换位、淡入」：进度 0 到 1，过半时把时间换到目标 */
  private fadeJump: { t: number; to: number; done: boolean } | null = null;
  /** 当前时间速率相对原速的倍数（1 = 原速），星线与读数都跟它走 */
  public warpRate = 1;
  /** 刚发起飞行的头一小会儿，拉杆松手、引擎收尾这类残留信号不当成「人又动手了」 */
  private grace = 0;

  constructor(
    private readonly getWorld: () => JourneyWorld | null,
    reducedMotion: boolean,
  ) {
    this.reduced = reducedMotion;
  }

  /** 竖屏（手机）用另一套镜头方位：横向很窄，主角要排在画面上下 */
  private timeline() {
    const host = typeof document === 'undefined' ? null : document.querySelector('.world-canvas-host');
    const w = host?.clientWidth || (typeof window === 'undefined' ? 1440 : window.innerWidth);
    const h = host?.clientHeight || (typeof window === 'undefined' ? 900 : window.innerHeight);
    return h > w * 1.05 ? JOURNEY_TIMELINE_PORTRAIT : JOURNEY_TIMELINE;
  }

  /** 把脚本在这一级的方位告诉引擎（飞行镜头据此算出人转头看了多少） */
  public tellScriptLook(level: number): void {
    const tl = this.timeline();
    const pose = sampleJourney(timeForLevel(level, tl), tl);
    this.getWorld()?.setJourneyScriptLook?.(pose.phi, pose.az);
  }

  /** 手动模式：按当前层级把镜头方位摆到脚本里那一刻的方位（拖拉杆 = 在同一条长镜头上前后拖） */
  public followLevel(level: number): void {
    const tl = this.timeline();
    const pose = sampleJourney(timeForLevel(level, tl), tl);
    this.getWorld()?.setJourneyOrbitTarget(pose.phi, pose.az);
  }

  /** 从当前位置接着飞；已经在终点附近、或点名要从头，就从地球重新开始 */
  public begin(fromStart: boolean): void {
    const world = this.getWorld();
    if (!world) return;
    const pose = world.getJourneyPose();
    const restart = fromStart || pose.level >= JOURNEY_END_LEVEL - 0.25;
    if (restart) world.resetJourneyStage();
    this.timeSec = restart ? 0 : timeForLevel(pose.level);
    // 从远处重看由界面拉幕布切回地球；近处就平滑接过去
    this.jump = restart && pose.level <= 2.2 && pose.level > 1.71 ? { level: pose.level, t: 0 } : null;
    this.factor = 0;
    this.idleFor = RESUME_DELAY_SEC;
    this.owned = true;
    this.wasGo = false;
    this.viewFree = false;
    this.lastWritten = null;
    this.frameTimes = [];
    if (restart && !this.jump) {
      const s = sampleJourney(0, this.timeline());
      world.setJourneyPose(s.level, s.phi, s.az);
    }
  }

  public skip(): void {
    const pose = this.getWorld()?.getJourneyPose();
    this.timeSec = Math.min(JOURNEY_TOTAL_SEC, nextArrivalTime(this.timeSec));
    this.jump = pose ? { level: pose.level, t: 0 } : null;
    this.owned = true;
    this.idleFor = RESUME_DELAY_SEC;
  }

  public seek(tSec: number): void {
    this.timeSec = Math.max(0, Math.min(JOURNEY_TOTAL_SEC, tSec));
    this.jump = null;
    this.owned = true;
    this.lastWritten = null;
  }

  /** 正在飞（时间加速中）：星线据此出现 */
  public get warping(): boolean {
    return this.warp !== null || this.fadeJump !== null;
  }

  /** 星线强度 0 到 1：速率比原速快多少，慢慢减下来 */
  public get warpAmount(): number {
    if (this.reduced || !this.warp) return 0;
    return Math.max(0, Math.min(1, (Math.abs(this.warpRate) - 1) / 5));
  }

  /**
   * 从现在的位置飞到某一级（点档位、「资料」选星体、「飞到这里」共用）。
   * 起点取镜头此刻的层级；到了不停，按原速接着往前飞。减少动态时改成淡出、换位、淡入。
   */
  public flyTo(level: number, opts: FlyOptions = {}): void {
    const world = this.getWorld();
    if (!world) return;
    const tl = this.timeline();
    const actual = world.getJourneyPose();
    const t0 = this.owned && this.lastWritten !== null && Math.abs(actual.level - this.lastWritten) <= 0.004 ? this.timeSec : timeForLevel(actual.level, tl);
    const t1 = Math.min(JOURNEY_TOTAL_SEC - 0.5, timeForLevel(level, tl));
    this.owned = true;
    this.idleFor = RESUME_DELAY_SEC;
    this.wasGo = false;
    this.viewFree = false;
    this.timeSec = t0;
    this.jump = actual.level < tl.level.ys[0] - 0.01 ? { level: actual.level, t: 0 } : null;
    this.factor = 1;
    this.grace = 0.4;
    this.warp = null;
    this.fadeJump = null;
    const span = Math.abs(t1 - t0);
    if (this.reduced) {
      this.fadeJump = { t: 0, to: t1, done: false };
      return;
    }
    if (span < 1) {
      this.timeSec = t1;
      return;
    }
    const minSec = opts.minSec ?? FLY_TAP_MIN_SEC;
    const maxSec = Math.max(minSec, opts.maxSec ?? FLY_TAP_MAX_SEC);
    let dur = minSec + (maxSec - minSec) * Math.min(1, span / FLY_FULL_SPAN_SEC);
    const back = t1 < t0;
    // 往前：速率 1 → 峰值 → 1，平均每秒飞过 span/dur 个脚本秒；往回：0 → 峰值 → 0（倒放）
    const area = 1 - WARP_RAMP;
    let peak = back ? span / (dur * area) : 1 + (span / dur - 1) / area;
    if (peak < WARP_MIN_RATE) {
      peak = WARP_MIN_RATE;
      dur = back ? span / (peak * area) : span / (1 + (peak - 1) * area);
    }
    this.warp = { t0, t1, dur, elapsed: 0, peak, back };
  }

  /** 时间加速中：当前这一帧该推进多少脚本秒（带符号） */
  private warpAdvance(dtSec: number): number {
    const w = this.warp;
    if (!w) return dtSec;
    w.elapsed += dtSec;
    const u = Math.min(1, w.elapsed / w.dur);
    const p = warpProfile(u);
    const rate = w.back ? -w.peak * p : 1 + (w.peak - 1) * p;
    this.warpRate = rate;
    let dt = dtSec * rate;
    const next = this.timeSec + dt;
    if (u >= 1 || (w.back ? next <= w.t1 : next >= w.t1)) {
      // 到站：把时间对准目标；往前飞的接着按原速走，往回飞的从停住重新起步
      dt = w.t1 - this.timeSec;
      this.warp = null;
      this.warpRate = 1;
      if (w.back) this.factor = 0;
    }
    return dt;
  }

  /** 减少动态：不做连续飞行，逐站定格；换站时整屏淡到深空色再淡回来 */
  private reducedPose(tl: typeof JOURNEY_TIMELINE): { level: number; phi: number; az: number; curtain: number } {
    const segs = tl.segments;
    let i = 0;
    while (i < segs.length - 1 && this.timeSec >= segs[i + 1].tArrive - 1.5) i++;
    const cur = segs[i];
    const next = segs[Math.min(segs.length - 1, i + 1)];
    const sinceSwitch = i > 0 ? this.timeSec - (cur.tArrive - 1.5) : Infinity;
    const untilSwitch = next !== cur ? next.tArrive - 1.5 - this.timeSec : Infinity;
    const curtain = Math.max(0, 1 - Math.min(sinceSwitch, untilSwitch) / CURTAIN_SEC);
    return { level: cur.shot.level, phi: cur.shot.phi, az: cur.az, curtain };
  }

  /**
   * 推进一帧并把姿态交给引擎。返回是否已到终点、以及「减少动态」模式下幕布该有多黑。
   */
  public step(dtSec: number, input: JourneyInput): { done: boolean; curtain: number } {
    const world = this.getWorld();
    if (!world) return { done: false, curtain: 0 };
    const tl = this.timeline();
    const actual = world.getJourneyPose();
    // 层级被别的操作改了（点档位、滚轮、点天体）：当成人在动手
    this.grace = Math.max(0, this.grace - dtSec);
    const railHeld = input.railHeld && this.grace <= 0;
    const external = (this.grace <= 0 && !!actual.levelBusy) || (this.lastWritten !== null && Math.abs(actual.level - this.lastWritten) > 0.004);
    const holdLevel = railHeld || external;
    const holdView = !!actual.pointerDown && !railHeld && this.grace <= 0;
    // 正飞向目标时，读资料不打断（资料里选星体就是要飞过去）；到了再停
    const holding = holdLevel || holdView || (input.reading && !this.warp && !this.fadeJump);
    if (holding) this.idleFor = 0;
    else this.idleFor += dtSec;
    const go = !input.paused && !holding && this.idleFor >= RESUME_DELAY_SEC;

    if (holdLevel) {
      this.owned = false;
      this.factor = 0;
      this.jump = null;
    }
    // 人动手了、或按了暂停：不再替他飞向目标，停在原地
    if (this.warp || this.fadeJump) {
      if (holding || input.paused) {
        this.warp = null;
        this.fadeJump = null;
        this.warpRate = 1;
      }
    }
    if (holdView) this.viewFree = true;

    if (go && !this.wasGo) {
      // 起步的这一下：从拉杆现在的位置接上，视角从他转到的方向慢慢回脚本方向
      if (!this.owned || Math.abs(actual.level - sampleJourney(this.timeSec, tl).level) > 0.004) {
        if (!this.jump) this.timeSec = timeForLevel(actual.level, tl);
      }
      this.owned = true;
      const s = sampleJourney(this.timeSec, tl);
      this.offAz = wrapPi(actual.az - s.az);
      this.offPhi = actual.phi - s.phi;
      this.viewBlend = 0;
      this.viewFree = false;
    }
    this.wasGo = go;

    this.factor = go ? Math.min(1, this.factor + dtSec / RAMP_UP_SEC) : Math.max(0, this.factor - dtSec / RAMP_DOWN_SEC);
    if (go) this.viewBlend = Math.min(1, this.viewBlend + dtSec / VIEW_RETURN_SEC);
    const speed = ease(this.factor);
    this.speedFactor = speed;
    this.phase = input.paused ? 'paused' : !go ? 'manual' : this.factor < 1 ? 'resuming' : 'flying';

    let curtain = 0;
    let wrote = false;
    if (this.fadeJump && this.owned) {
      // 减少动态：淡出 → 换位 → 淡入，换位后接着按原速飞
      const f = this.fadeJump;
      f.t += dtSec;
      if (!f.done && f.t >= REDUCED_FADE_SEC) {
        f.done = true;
        this.timeSec = f.to;
      }
      curtain = Math.max(curtain, Math.min(1, f.done ? 1 - (f.t - REDUCED_FADE_SEC) / REDUCED_FADE_SEC : f.t / REDUCED_FADE_SEC));
      if (f.t >= REDUCED_FADE_SEC * 2) this.fadeJump = null;
    }
    if (this.owned && speed > 0) {
      this.timeSec = Math.max(0, Math.min(JOURNEY_TOTAL_SEC, this.timeSec + (this.fadeJump && !this.fadeJump.done ? 0 : this.warp ? this.warpAdvance(dtSec * speed) : dtSec * speed)));
      this.frameTimes.push(dtSec);
      if (this.frameTimes.length > 600) this.frameTimes.shift();
      const sample = sampleJourney(this.timeSec, tl);
      let level = sample.level;
      let phi = sample.phi;
      let az = sample.az;
      if (this.reduced) {
        const r = this.reducedPose(tl);
        level = r.level;
        phi = r.phi;
        az = r.az;
        curtain = Math.max(curtain, r.curtain);
        this.jump = null;
      } else if (this.jump) {
        this.jump.t += dtSec;
        const k = ease(this.jump.t / JUMP_SEC);
        if (k >= 1) this.jump = null;
        else level = this.jump.level + (level - this.jump.level) * k;
      }
      if (this.viewFree) {
        // 他正转着画面看：只把层级往前送（正在减速），方位不碰
        world.setJourneyLevel(level);
      } else {
        const k = this.reduced ? 0 : 1 - ease(this.viewBlend);
        world.setJourneyPose(level, phi + this.offPhi * k, az + this.offAz * k);
      }
      this.levelSpeed = this.lastWritten !== null && dtSec > 0 ? (level - this.lastWritten) / dtSec : 0;
      this.lastWritten = level;
      wrote = true;
    }
    if (!wrote) {
      this.lastWritten = null;
      this.levelSpeed = 0;
      // 拖拉杆时没转过画面：方位跟着脚本走，等于在同一条长镜头上前后拖
      if (holdLevel && !this.viewFree) this.followLevel(actual.level);
    }
    return { done: this.owned && this.timeSec >= JOURNEY_TOTAL_SEC, curtain };
  }

  /** 自动飞行期间的帧率（页面内计时）：平均与最差的 1% */
  public fps(): { avg: number; low: number; frames: number } {
    const n = this.frameTimes.length;
    if (n < 5) return { avg: 0, low: 0, frames: n };
    const sum = this.frameTimes.reduce((a, b) => a + b, 0);
    const sorted = [...this.frameTimes].sort((a, b) => b - a);
    const worst = sorted[Math.min(n - 1, Math.max(0, Math.floor(n * 0.01)))];
    return { avg: Math.round(n / sum), low: Math.round(1 / worst), frames: n };
  }
}
