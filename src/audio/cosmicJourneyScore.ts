/**
 * 宇宙之旅配乐引擎（事项 216 第三轮）：全部由浏览器现场合成（Web Audio），不用音频文件、不调任何模型或接口。
 *
 * 听感取向：克制、庄严、宽广（开放五度、挂留音、慢速漂移）。声音只读三样东西：层级（飞到了哪）、
 * 前进速度（0–1）、此刻有没有经文在场。scoreMix 是纯函数（层级怎样变成各声部的音量），单测和
 * 页面里的数值检查（checkScore，离线渲染后量峰值、响度、削波、咔哒声）都用它。
 * 怎么调见 docs/COSMIC-JOURNEY.md「声音」。
 */

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const bell = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));

/** 行星掠过声：层级、音量、噪声带的中心频率（木星低而厚，土星亮一些） */
export const SCORE_PASSES: readonly { level: number; gain: number; freq: number }[] = [
  { level: 1.98, gain: 0.35, freq: 520 },
  { level: 2.12, gain: 1.0, freq: 150 },
  { level: 2.22, gain: 0.8, freq: 340 },
  { level: 2.31, gain: 0.5, freq: 430 },
  { level: 2.38, gain: 0.5, freq: 400 },
];

export interface ScoreMix {
  earthPad: number;
  air: number;
  sun: number;
  whoosh: number;
  whooshFreq: number;
  glint: number;
  choir: number;
  shimmerRate: number;
  deep: number;
  far: number;
  reverb: number;
  cutoff: number;
  duck: number;
}

/** 层级、速度（0–1）、有没有经文，换成各声部音量（0–1）与滤波参数。连续、无跳变。 */
export function scoreMix(level: number, speed: number, verse: boolean): ScoreMix {
  const L = level;
  const v = Math.max(0, Math.min(1, speed));
  let whoosh = 0;
  let freq = 300;
  let nearest = Infinity;
  for (const p of SCORE_PASSES) {
    whoosh += p.gain * bell(L, p.level, 0.016);
    const gap = Math.abs(L - p.level);
    if (gap < nearest) {
      nearest = gap;
      // 掠过时音高由高滑到低（迎面而来、擦身而过、远去）
      freq = p.freq * (1 + 0.3 * Math.tanh((p.level - L) / 0.01));
    }
  }
  return {
    earthPad: 1 - smooth(1.95, 2.4, L),
    air: 1 - smooth(1.68, 1.9, L),
    sun: smooth(1.8, 1.92, L) * (1 - smooth(2.5, 2.95, L)),
    whoosh: Math.min(1, whoosh) * (0.35 + 0.65 * v),
    whooshFreq: freq,
    glint: bell(L, 2.225, 0.022),
    choir: smooth(2.6, 3.3, L) * (1 - smooth(3.9, 4.6, L)),
    shimmerRate: 1.1 * smooth(2.75, 3.3, L) * (1 - smooth(4.2, 5.0, L)),
    deep: smooth(3.9, 4.6, L) * (1 - smooth(6.0, 6.7, L)),
    far: smooth(6.1, 6.8, L) * (1 - 0.7 * smooth(6.9, 7.2, L)),
    reverb: 0.28 + 0.5 * smooth(2.4, 5.5, L),
    // 越快滤波越开；停下来（人在操作）声音收拢、变闷
    cutoff: 620 + 2400 * v + 1300 * smooth(2.6, 3.4, L) * (1 - smooth(4.4, 5.6, L)),
    duck: verse ? 0.6 : 1,
  };
}

/** 整体音量：定在约 -23 LUFS、峰值低于 -3 dBFS（checkScore 量过；改声部后要重新量） */
const MASTER_GAIN = 0.36;

interface ScoreGraph {
  apply: (mix: ScoreMix, when: number, dtSec: number) => void;
  master: GainNode;
}

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 搭一张合成图：实时播放和离线数值检查用的是同一张 */
export function buildScoreGraph(ctx: BaseAudioContext): ScoreGraph {
  const rnd = seeded(216);
  const sr = ctx.sampleRate;

  // 出口依次是：低通（随速度开合）、高通 60Hz（手机小喇叭友好）、压缩（兜住峰值）、让位经文、总音量
  const mixBus = ctx.createGain();
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 700;
  lowpass.Q.value = 0.5;
  const highpass = ctx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.value = 60;
  highpass.Q.value = 0.7;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -22;
  comp.knee.value = 14;
  comp.ratio.value = 5;
  comp.attack.value = 0.02;
  comp.release.value = 0.5;
  const duck = ctx.createGain();
  const master = ctx.createGain();
  master.gain.value = 0;
  mixBus.connect(lowpass).connect(highpass).connect(comp).connect(duck).connect(master).connect(ctx.destination);

  // 混响：现场生成的衰减噪声（约 5 秒尾巴），越往深空送得越多
  const irLen = Math.floor(sr * 5);
  const ir = ctx.createBuffer(2, irLen, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let prev = 0;
    for (let i = 0; i < irLen; i++) {
      const t = i / sr;
      prev = prev * 0.72 + (rnd() * 2 - 1) * 0.28;
      d[i] = prev * Math.exp(-t / 1.5) * Math.min(1, t / 0.03);
    }
  }
  const convolver = ctx.createConvolver();
  convolver.buffer = ir;
  const reverbSend = ctx.createGain();
  reverbSend.gain.value = 0.3;
  const reverbOut = ctx.createGain();
  reverbOut.gain.value = 0.55;
  reverbSend.connect(convolver).connect(reverbOut).connect(mixBus);

  // 噪声源（气流、掠过声共用）
  const noiseBuf = ctx.createBuffer(1, sr * 4, sr);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = rnd() * 2 - 1;
  const noise = () => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    src.loopStart = rnd() * 2;
    src.start(0);
    return src;
  };

  /** 一个声部：若干成对微微失谐的振荡器，接到声部音量，再分到干声与混响；带一个极慢的呼吸起伏 */
  const layer = (notes: readonly [number, OscillatorType, number][], breatheHz: number, wet: number) => {
    const out = ctx.createGain();
    out.gain.value = 0;
    const body = ctx.createGain();
    body.gain.value = 0.8;
    for (const [freq, type, amp] of notes) {
      for (const cents of [-5, 6]) {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = freq;
        osc.detune.value = cents + (rnd() - 0.5) * 3;
        const g = ctx.createGain();
        g.gain.value = amp * 0.5;
        osc.connect(g).connect(body);
        osc.start(0);
      }
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = breatheHz;
    const depth = ctx.createGain();
    depth.gain.value = 0.2;
    lfo.connect(depth).connect(body.gain);
    lfo.start(0);
    body.connect(out);
    out.connect(mixBus);
    const send = ctx.createGain();
    send.gain.value = wet;
    out.connect(send).connect(reverbSend);
    return out;
  };

  // 地球：温暖低沉的泛音垫（A 上的开放五度）
  const earthPad = layer([[110, 'sine', 0.5], [164.81, 'sine', 0.34], [220, 'triangle', 0.16], [329.63, 'sine', 0.08]], 0.07, 0.5);
  // 太阳：低频嗡鸣，加一点高次泛音让手机小喇叭也听得见
  const sun = layer([[55, 'sine', 0.55], [82.41, 'sine', 0.3], [110, 'triangle', 0.16], [165, 'sine', 0.06]], 0.045, 0.3);
  // 银河：宽广、像合唱的挂留垫（A、E、B 叠五度）
  const choir = layer([[220, 'triangle', 0.3], [329.63, 'triangle', 0.26], [493.88, 'sine', 0.2], [659.25, 'sine', 0.1], [146.83, 'sine', 0.2]], 0.09, 0.9);
  // 星系群与宇宙网：更低、更稀
  const deep = layer([[73.42, 'sine', 0.5], [110, 'sine', 0.36], [164.81, 'sine', 0.14]], 0.03, 1.0);
  // 无限：只剩一个长音
  const far = layer([[220, 'sine', 0.42], [440, 'sine', 0.05]], 0.02, 1.0);
  // 土星：带一点光泽的高泛音
  const glint = layer([[1318.5, 'sine', 0.1], [1975.5, 'sine', 0.06], [2637, 'sine', 0.03]], 0.21, 1.0);

  // 极轻的空气感（离开大气层就褪去）
  const airFilter = ctx.createBiquadFilter();
  airFilter.type = 'bandpass';
  airFilter.frequency.value = 900;
  airFilter.Q.value = 0.4;
  const air = ctx.createGain();
  air.gain.value = 0;
  noise().connect(airFilter).connect(air).connect(mixBus);

  // 行星掠过的「呼」
  const whooshFilter = ctx.createBiquadFilter();
  whooshFilter.type = 'bandpass';
  whooshFilter.frequency.value = 300;
  whooshFilter.Q.value = 0.9;
  const whoosh = ctx.createGain();
  whoosh.gain.value = 0;
  noise().connect(whooshFilter).connect(whoosh);
  whoosh.connect(mixBus);
  const whooshWet = ctx.createGain();
  whooshWet.gain.value = 0.5;
  whoosh.connect(whooshWet).connect(reverbSend);

  // 远处细碎的高频闪烁：稀疏的短音，几乎全送进混响
  const shimmerBus = ctx.createGain();
  shimmerBus.gain.value = 1;
  shimmerBus.connect(reverbSend);
  const shimmerDry = ctx.createGain();
  shimmerDry.gain.value = 0.25;
  shimmerBus.connect(shimmerDry).connect(mixBus);
  const SHIMMER_NOTES = [1760, 1975.53, 2637.02, 2959.96, 3520];
  let shimmerDebt = 0;

  const TC = 0.35;
  const apply = (mix: ScoreMix, when: number, dtSec: number) => {
    earthPad.gain.setTargetAtTime(mix.earthPad * 0.6, when, TC);
    sun.gain.setTargetAtTime(mix.sun * 0.42, when, TC);
    choir.gain.setTargetAtTime(mix.choir * 0.5, when, TC);
    deep.gain.setTargetAtTime(mix.deep * 0.55, when, TC);
    far.gain.setTargetAtTime(mix.far * 0.3, when, TC * 2);
    glint.gain.setTargetAtTime(mix.glint * 0.22, when, TC);
    air.gain.setTargetAtTime(mix.air * 0.05, when, TC);
    whoosh.gain.setTargetAtTime(mix.whoosh * 0.6, when, 0.18);
    whooshFilter.frequency.setTargetAtTime(mix.whooshFreq, when, 0.12);
    reverbSend.gain.setTargetAtTime(mix.reverb, when, TC);
    lowpass.frequency.setTargetAtTime(mix.cutoff, when, 0.5);
    duck.gain.setTargetAtTime(mix.duck, when, 0.7);
    shimmerDebt += mix.shimmerRate * dtSec;
    while (shimmerDebt >= 1) {
      shimmerDebt -= 1;
      const at = when + rnd() * Math.max(0.05, dtSec);
      const osc = ctx.createOscillator();
      osc.frequency.value = SHIMMER_NOTES[Math.floor(rnd() * SHIMMER_NOTES.length)];
      const g = ctx.createGain();
      g.gain.value = 0;
      g.gain.setTargetAtTime(0.012 + rnd() * 0.012, at, 0.02);
      g.gain.setTargetAtTime(0, at + 0.08, 0.5);
      osc.connect(g).connect(shimmerBus);
      osc.start(at);
      osc.stop(at + 4);
    }
  };
  return { apply, master };
}

export interface ScoreFrame {
  level: number;
  /** 前进速度占原速的多少（0–1） */
  speed: number;
  verse: boolean;
}

/** 实时播放：一张图、一个开关。start 必须在点击 / 松手的同步回调里调（iPhone 不然不出声）。 */
export class CosmicJourneyScore {
  private ctx: AudioContext | null = null;
  private graph: ScoreGraph | null = null;
  private enabled = false;
  private hidden = false;
  private lastFrameAt = 0;
  private keepAlive: HTMLAudioElement | null = null;
  private suspendTimer: number | null = null;

  /** 在用户手势的同步回调里调：建好（或唤醒）音频上下文 */
  public unlock(): void {
    if (typeof window === 'undefined') return;
    try {
      // iPhone：声明这是「播放」类声音，静音拨片不会把合成声关掉（Safari 16.4 起）
      const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'playback';
    } catch {
      // 老系统没有这个接口
    }
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC({ latencyHint: 'playback' });
        this.graph = buildScoreGraph(this.ctx);
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.enabled && !this.hidden) {
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
      this.startKeepAlive();
    }
  }

  /** 老一些的 iPhone 兜底：循环放一段现场生成的静音，让系统把本页当成在播放媒体 */
  private startKeepAlive(): void {
    if (this.keepAlive || typeof document === 'undefined') return;
    try {
      const sr = 8000;
      const n = sr / 2;
      const buf = new ArrayBuffer(44 + n);
      const v = new DataView(buf);
      const put = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
      put(0, 'RIFF');
      v.setUint32(4, 36 + n, true);
      put(8, 'WAVEfmt ');
      v.setUint32(16, 16, true);
      v.setUint16(20, 1, true);
      v.setUint16(22, 1, true);
      v.setUint32(24, sr, true);
      v.setUint32(28, sr, true);
      v.setUint16(32, 1, true);
      v.setUint16(34, 8, true);
      put(36, 'data');
      v.setUint32(40, n, true);
      new Uint8Array(buf, 44).fill(128);
      const el = new Audio(URL.createObjectURL(new Blob([buf], { type: 'audio/wav' })));
      el.loop = true;
      el.setAttribute('playsinline', '');
      el.volume = 0.001;
      void el.play().catch(() => {});
      this.keepAlive = el;
    } catch {
      // 兜底失败不影响主流程
    }
  }

  /** 开关此刻是开着的（不代表已经出声：还要等第一次点击唤醒） */
  public get enabledNow(): boolean {
    return this.enabled;
  }

  public get running(): boolean {
    return !!this.ctx && this.ctx.state === 'running' && this.enabled && !this.hidden;
  }

  private syncOutput(): void {
    if (!this.ctx || !this.graph) return;
    const on = this.enabled && !this.hidden;
    const now = this.ctx.currentTime;
    this.graph.master.gain.cancelScheduledValues(now);
    this.graph.master.gain.setTargetAtTime(on ? MASTER_GAIN : 0, now, on ? 0.9 : 0.12);
    if (this.suspendTimer !== null) window.clearTimeout(this.suspendTimer);
    this.suspendTimer = null;
    if (on) {
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
      void this.keepAlive?.play().catch(() => {});
    } else {
      this.keepAlive?.pause();
      // 淡出后把上下文停掉：不占后台、锁屏不出声
      this.suspendTimer = window.setTimeout(() => {
        if (this.ctx && !(this.enabled && !this.hidden)) void this.ctx.suspend().catch(() => {});
      }, 700);
    }
  }

  public setEnabled(on: boolean): void {
    this.enabled = on;
    this.syncOutput();
  }

  /** 切后台或锁屏：淡出静音；回来再淡入 */
  public setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.syncOutput();
  }

  /** 每秒调几次：把飞行状态交给配乐 */
  public frame(f: ScoreFrame): void {
    if (!this.ctx || !this.graph || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const dt = this.lastFrameAt > 0 ? Math.min(0.5, now - this.lastFrameAt) : 0.1;
    this.lastFrameAt = now;
    this.graph.apply(scoreMix(f.level, f.speed, f.verse), now + 0.02, dt);
  }

  public dispose(): void {
    if (this.suspendTimer !== null) window.clearTimeout(this.suspendTimer);
    this.keepAlive?.pause();
    this.keepAlive = null;
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.graph = null;
  }
}

export interface ScoreCheckResult {
  seconds: number;
  peakDb: number;
  lufs: number;
  /** 每 10 秒一段的响度（LUFS），看各段是否均衡 */
  windows: number[];
  clipped: number;
  /** 相邻两个采样的最大差（咔哒声会在这里冒出来） */
  maxStep: number;
  nan: number;
}

/**
 * 数值检查：按给定的「某一刻的飞行状态」离线渲染整段，量峰值、响度（K 计权，近似 LUFS）、削波、
 * 相邻采样跳变、NaN。只在内存里算，不保存成音频。stateAt 由调用方给（界面层用真实时间线）。
 */
export async function checkScore(totalSec: number, stateAt: (tSec: number) => ScoreFrame, speedUp = 2): Promise<ScoreCheckResult> {
  const sr = 48000;
  const seconds = totalSec / speedUp;
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sr), sr);
  const graph = buildScoreGraph(ctx);
  graph.master.gain.setTargetAtTime(MASTER_GAIN, 0, 0.9);
  const step = 0.1;
  for (let t = 0; t < seconds; t += step) {
    const f = stateAt(t * speedUp);
    graph.apply(scoreMix(f.level, f.speed, f.verse), t, step);
  }
  const buf = await ctx.startRendering();
  // K 计权（ITU-R BS.1770，48kHz 的两级双二阶滤波系数）
  const stage = (x: Float32Array, b: number[], a: number[]) => {
    const y = new Float32Array(x.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2;
      x2 = x1;
      x1 = x[i];
      y2 = y1;
      y1 = v;
      y[i] = v;
    }
    return y;
  };
  let peak = 0;
  let clipped = 0;
  let maxStep = 0;
  let nan = 0;
  const winLen = sr * 10;
  const winCount = Math.ceil(buf.length / winLen);
  const winSum = new Float64Array(winCount);
  let total = 0;
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const x = buf.getChannelData(ch);
    for (let i = 0; i < x.length; i++) {
      const v = x[i];
      if (Number.isNaN(v)) nan++;
      const a = Math.abs(v);
      if (a > peak) peak = a;
      if (a >= 0.999) clipped++;
      if (i > 0) {
        const d = Math.abs(v - x[i - 1]);
        if (d > maxStep) maxStep = d;
      }
    }
    const k = stage(stage(x, [1.53512485958697, -2.69169618940638, 1.19839281085285], [-1.69065929318241, 0.73248077421585]), [1, -2, 1], [-1.99004745483398, 0.99007225036621]);
    for (let i = 0; i < k.length; i++) {
      const sq = k[i] * k[i];
      total += sq;
      winSum[Math.floor(i / winLen)] += sq;
    }
  }
  const lufsOf = (sum: number, n: number) => (sum > 0 ? -0.691 + 10 * Math.log10(sum / n) : -Infinity);
  const round = (n: number) => Math.round(n * 10) / 10;
  return {
    seconds: round(seconds),
    peakDb: round(20 * Math.log10(Math.max(1e-9, peak))),
    lufs: round(lufsOf(total, buf.length)),
    windows: Array.from(winSum, (s, i) => round(lufsOf(s, Math.min(winLen, buf.length - i * winLen)))),
    clipped,
    maxStep: Math.round(maxStep * 1e4) / 1e4,
    nan,
  };
}
