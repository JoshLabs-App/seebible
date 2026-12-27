/**
 * 《创世记》第 1 章 · 零体积纯 WebAudio 程序化神圣声景与触控和声合成器
 *
 * 特性：
 * - 零外部音频包袱（0 KB 媒体下载），纯 Web Audio API 实时物理建模与泛音合成；
 * - 按第 0 至 8 幕受造阶段平滑演化环境声底（渊面暗水低频涌动、太初圣光泛音弦垫、穹苍微风、清泉溪流、星辰空灵泛音、海浪鲸鸣、万物甚好圣咏五度九度和声）；
 * - 指尖触水实时触发五声音阶水滴泛音（随触控 3D 坐标改变音高与立体声声相），完成每一日创世手势触发专属神圣和弦绽放；
 * - 严格执行 AGENTS.md 第 6 条「声景闪避（Ducking）」：真人经文朗读期间自动降音闪避 -11dB，绝不掩盖人声。
 */

import type { CreationGestureKind } from '../data/genesis1InteractiveSpec';

export class Genesis1SoundSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private noiseGain: GainNode | null = null;
  private padOscA: OscillatorNode | null = null;
  private padOscB: OscillatorNode | null = null;
  private padOscC: OscillatorNode | null = null;
  private padFilter: BiquadFilterNode | null = null;
  private padGain: GainNode | null = null;

  private enabled = true;
  private voiceSpeaking = false;
  private currentActIndex = 0;
  private lastRippleMs = 0;
  private disposed = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    this.syncMasterLevel();
  }

  public setVoiceSpeaking(speaking: boolean): void {
    if (this.voiceSpeaking === speaking) return;
    this.voiceSpeaking = speaking;
    this.syncMasterLevel();
  }

  /** 由用户首次触屏或点击手势安全唤醒 AudioContext */
  public unlock(): void {
    if (this.disposed || !this.enabled || typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      try {
        this.ctx = new AudioCtor();
        this.buildAmbientGraph(this.ctx);
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    this.applyActTimbre(this.currentActIndex);
    this.syncMasterLevel();
  }

  public setActIndex(actIndex: number): void {
    this.currentActIndex = Math.max(0, Math.min(8, Math.round(actIndex)));
    if (this.ctx && this.ctx.state === 'running') {
      this.applyActTimbre(this.currentActIndex);
    }
  }

  /** 触碰 3D 水面或地面时触发轻盈晶莹泛音（带节流防爆音） */
  public playWaterTouchPluck(normX: number, normZ: number, intensity = 0.6): void {
    if (!this.enabled || this.disposed) return;
    this.unlock();
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || ctx.state !== 'running') return;

    const nowMs = performance.now();
    if (nowMs - this.lastRippleMs < 95) return;
    this.lastRippleMs = nowMs;

    // D 大调 / 利底亚清澈五声泛音列
    const scaleHz = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0];
    const idx = Math.max(
      0,
      Math.min(scaleHz.length - 1, Math.floor(((normZ * 0.5 + 0.5) * 0.75 + Math.random() * 0.25) * scaleHz.length)),
    );
    const freq = scaleHz[idx];
    const t0 = ctx.currentTime;

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const env = ctx.createGain();
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.012, t0 + 0.55);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2.0, t0);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.18, t0);

    const peak = Math.min(0.11, Math.max(0.025, intensity * 0.085)) * (this.voiceSpeaking ? 0.35 : 1.0);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(peak, t0 + 0.016);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.95);

    osc.connect(env);
    overtone.connect(overGain);
    overGain.connect(env);

    if (panner) {
      panner.pan.setValueAtTime(Math.max(-0.75, Math.min(0.75, normX)), t0);
      env.connect(panner);
      panner.connect(master);
    } else {
      env.connect(master);
    }

    osc.start(t0);
    overtone.start(t0);
    osc.stop(t0 + 1.0);
    overtone.stop(t0 + 1.0);
  }

  /** 完成每一幕创世互动手势时的史诗级神圣和弦共鸣 */
  public playCreationMilestone(kind: CreationGestureKind): void {
    if (!this.enabled || this.disposed) return;
    this.unlock();
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || ctx.state !== 'running') return;

    const chordMap: Record<CreationGestureKind, number[]> = {
      glide_spirit: [146.83, 220.0, 293.66, 440.0],
      ignite_light: [146.83, 293.66, 369.99, 440.0, 587.33, 739.99],
      part_waters: [164.81, 246.94, 329.63, 493.88, 659.25],
      raise_land: [98.0, 146.83, 196.0, 293.66, 392.0],
      bloom_flora: [220.0, 277.18, 329.63, 440.0, 554.37, 659.25],
      kindle_cosmos: [196.0, 293.66, 392.0, 493.88, 587.33, 783.99],
      awaken_sea_sky: [164.81, 246.94, 369.99, 493.88, 739.99],
      awaken_beasts: [174.61, 261.63, 349.23, 440.0, 523.25],
      crown_humanity: [146.83, 220.0, 293.66, 369.99, 440.0, 587.33, 659.25, 880.0],
    };

    const notes = chordMap[kind];
    const t0 = ctx.currentTime;
    const duck = this.voiceSpeaking ? 0.36 : 1.0;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      osc.type = idx === 0 ? 'sine' : idx % 2 === 1 ? 'triangle' : 'sine';
      const delay = idx * 0.055;
      osc.frequency.setValueAtTime(freq, t0 + delay);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(freq * 3.4, t0 + delay);

      const notePeak = (0.068 / Math.sqrt(notes.length)) * duck;
      env.gain.setValueAtTime(0.0001, t0 + delay);
      env.gain.linearRampToValueAtTime(notePeak, t0 + delay + 0.18);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + 2.6);

      osc.connect(filter);
      filter.connect(env);
      env.connect(master);

      osc.start(t0 + delay);
      osc.stop(t0 + delay + 2.7);
    });
  }

  /** 第五日起巨鲸跃水时的深海空灵鲸歌与水花声 */
  public playWhaleBreach(): void {
    if (!this.enabled || this.disposed) return;
    this.unlock();
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || ctx.state !== 'running') return;

    const t0 = ctx.currentTime;
    const duck = this.voiceSpeaking ? 0.35 : 1.0;

    const callOsc = ctx.createOscillator();
    const callEnv = ctx.createGain();
    callOsc.type = 'sine';
    callOsc.frequency.setValueAtTime(195, t0);
    callOsc.frequency.exponentialRampToValueAtTime(340, t0 + 0.42);
    callOsc.frequency.exponentialRampToValueAtTime(148, t0 + 1.45);

    callEnv.gain.setValueAtTime(0.0001, t0);
    callEnv.gain.linearRampToValueAtTime(0.065 * duck, t0 + 0.16);
    callEnv.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.55);

    callOsc.connect(callEnv);
    callEnv.connect(master);
    callOsc.start(t0);
    callOsc.stop(t0 + 1.6);
  }

  private buildAmbientGraph(ctx: AudioContext): void {
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0001;
    this.masterGain.connect(ctx.destination);

    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.value = 0.45;
    this.ambientGain.connect(this.masterGain);

    // 柔和海浪/微风粉红噪声源
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.06;
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buffer;
    noiseSrc.loop = true;

    this.noiseFilter = ctx.createBiquadFilter();
    this.noiseFilter.type = 'bandpass';
    this.noiseFilter.frequency.value = 220;
    this.noiseFilter.Q.value = 0.9;

    this.noiseGain = ctx.createGain();
    this.noiseGain.gain.value = 0.14;

    noiseSrc.connect(this.noiseFilter);
    this.noiseFilter.connect(this.noiseGain);
    this.noiseGain.connect(this.ambientGain);
    noiseSrc.start();

    // 三声部神圣温暖持续音垫（Pad Drone）
    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.value = 420;

    this.padGain = ctx.createGain();
    this.padGain.gain.value = 0.065;

    this.padOscA = ctx.createOscillator();
    this.padOscB = ctx.createOscillator();
    this.padOscC = ctx.createOscillator();
    this.padOscA.type = 'sine';
    this.padOscB.type = 'triangle';
    this.padOscC.type = 'sine';

    this.padOscA.frequency.value = 73.42; // D2
    this.padOscB.frequency.value = 110.0; // A2
    this.padOscC.frequency.value = 146.83; // D3

    this.padOscA.connect(this.padFilter);
    this.padOscB.connect(this.padFilter);
    this.padOscC.connect(this.padFilter);
    this.padFilter.connect(this.padGain);
    this.padGain.connect(this.ambientGain);

    this.padOscA.start();
    this.padOscB.start();
    this.padOscC.start();
  }

  private applyActTimbre(actIndex: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.padOscA || !this.padOscB || !this.padOscC || !this.padFilter || !this.noiseFilter || !this.noiseGain) {
      return;
    }
    const t = ctx.currentTime;
    const presets: Array<{ roots: [number, number, number]; padCutoff: number; seaFreq: number; seaGain: number }> = [
      { roots: [73.42, 110.0, 146.83], padCutoff: 240, seaFreq: 165, seaGain: 0.18 }, // 0 太初深渊
      { roots: [146.83, 220.0, 369.99], padCutoff: 620, seaFreq: 210, seaGain: 0.13 }, // 1 太初之光
      { roots: [164.81, 246.94, 329.63], padCutoff: 740, seaFreq: 340, seaGain: 0.15 }, // 2 穹苍微风
      { roots: [98.0, 146.83, 220.0], padCutoff: 520, seaFreq: 290, seaGain: 0.19 }, // 3 聚水露地
      { roots: [146.83, 220.0, 277.18], padCutoff: 780, seaFreq: 420, seaGain: 0.13 }, // 4 草木清泉
      { roots: [130.81, 196.0, 293.66], padCutoff: 920, seaFreq: 260, seaGain: 0.09 }, // 5 星辰日月
      { roots: [164.81, 246.94, 369.99], padCutoff: 840, seaFreq: 380, seaGain: 0.21 }, // 6 海鱼飞鸟
      { roots: [146.83, 220.0, 329.63], padCutoff: 880, seaFreq: 460, seaGain: 0.14 }, // 7 园野百兽
      { roots: [146.83, 220.0, 369.99], padCutoff: 1080, seaFreq: 390, seaGain: 0.12 }, // 8 伊甸甚好
    ];
    const p = presets[actIndex] ?? presets[0];
    this.padOscA.frequency.setTargetAtTime(p.roots[0], t, 0.8);
    this.padOscB.frequency.setTargetAtTime(p.roots[1], t, 0.8);
    this.padOscC.frequency.setTargetAtTime(p.roots[2], t, 0.8);
    this.padFilter.frequency.setTargetAtTime(p.padCutoff, t, 0.9);
    this.noiseFilter.frequency.setTargetAtTime(p.seaFreq, t, 0.9);
    this.noiseGain.gain.setTargetAtTime(p.seaGain, t, 0.9);
  }

  private syncMasterLevel(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const target = !this.enabled ? 0.0001 : this.voiceSpeaking ? 0.22 : 0.78;
    this.masterGain.gain.setTargetAtTime(target, t, 0.28);
  }

  public dispose(): void {
    this.disposed = true;
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
