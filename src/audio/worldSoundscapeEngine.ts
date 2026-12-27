/**
 * 圣经世界 · 《帝国时代 II》级纯净双层声景混音引擎（WorldSoundscapeEngine v4）
 *
 * 核心声学准则：
 * 1. 纯净双层黄金混音（1 轨温润时代器乐 BGM + 1 轨真实现场自然录音底景）：
 *    - 物理锁死 MAX_CONCURRENT_AMBIENT_LOOPS = 1，严禁多条环境底噪叠播打架；
 *    - 自然环境声（微风晴鸟 / 清溪流水 / 海岸潮汐 / 篝火柴薪 / 夏夜秋虫）严格压在 BGM 之下
 *      （AMB_TO_BGM_MAX_RATIO = 0.58，最高不超过 0.08），只做通透空间空气感，绝不喧宾夺主；
 * 2. 彻底停用由配乐模型生成的 10 秒假动物/切幕号角短曲插播，杜绝异调异拍音乐碰撞；
 * 3. 真人朗读自动闪避（Auto-Ducking）：AskBible 经文朗读期间，BGM 退至 12%、自然声退至 18%；
 * 4. 神圣留白支持：遇到 silence=true（如启示录 8:1 第七印寂静），全部声轨平滑归零留白。
 */

import {
  activeSoundscapeLabel,
  registerSoundscapeEnabledListener,
  setSoundscapeEnabled,
  soundscapeEnabled,
  toggleSoundscapeEnabled,
} from './soundscapeState';
import {
  AMB_ASSET_URLS,
  BGM_ASSET_URLS,
  type AmbStemId,
  type BgmStemId,
  loadBookSoundScript,
  type OneShotSfxId,
  resolveAudioAssetUrl,
} from './soundCatalog';
import {
  buildProfileFromBookScript,
  type SceneSoundProfile,
} from './sceneSoundProfiles';

export {
  activeSoundscapeLabel,
  setSoundscapeEnabled,
  soundscapeEnabled,
  toggleSoundscapeEnabled,
};

/** 帝国时代 II 级声景混音硬常量（由 check:realism 静态门禁守护） */
export const MAX_CONCURRENT_AMBIENT_LOOPS = 1;
export const AMB_GAIN_SCALE = 0.50;
export const AMB_TO_BGM_MAX_RATIO = 0.58;
export const MAX_AMB_ABSOLUTE_GAIN = 0.08;

export interface SoundscapeDebugSnapshot {
  enabled: boolean;
  unlocked: boolean;
  voiceDucked: boolean;
  activeLabel: string;
  profileKey: string;
  silence: boolean;
  bgmId: BgmStemId | null;
  bgmTargetGain: number;
  ambIds: AmbStemId[];
  ambTargetGain: number;
  creatures: string[];
  cue: OneShotSfxId | null;
  lastPlayedSfx: OneShotSfxId | null;
  playingLoopCount: number;
}

declare global {
  interface Window {
    __seebibleSoundDebug?: () => SoundscapeDebugSnapshot;
  }
}

class WorldSoundscapeEngine {
  private enabled: boolean = soundscapeEnabled.value;
  private unlocked = false;
  private pageHidden = false;
  private voiceDucked = false;
  private isEn = false;
  private profile: SceneSoundProfile | null = null;
  private applySeq = 0;

  private lastTriggeredShimmerKey = '';
  private pendingUnlockShimmerKey = '';

  private bgmPool: Partial<Record<BgmStemId, HTMLAudioElement>> = {};
  private ambPool: Partial<Record<AmbStemId, HTMLAudioElement>> = {};
  private unlockReadyTimer: number | null = null;
  private hardwareWarm = false;
  private failedUrls = new Set<string>();
  private prefetchedUrls = new Set<string>();

  private ctx: AudioContext | null = null;
  private fadeTimer: number | null = null;
  private prefetchTimer: number | null = null;
  private listenersBound = false;

  public constructor() {
    registerSoundscapeEnabledListener((next) => this.setEnabled(next));
    if (typeof window !== 'undefined') {
      window.__seebibleSoundDebug = () => this.getDebugSnapshot();
    }
  }

  public bindGlobalLifecycle(): void {
    if (this.listenersBound || typeof window === 'undefined') return;
    this.listenersBound = true;

    window.__seebibleSoundDebug = () => this.getDebugSnapshot();

    const onGesture = () => {
      this.unlock();
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
    window.addEventListener('touchstart', onGesture, { passive: true });

    document.addEventListener('visibilitychange', () => {
      this.pageHidden = document.hidden;
      if (this.pageHidden) {
        this.pauseAllImmediate();
      } else {
        this.syncActivePlayback();
      }
    });

    this.startSmoothingLoop();
  }

  private resolveTargetBgmGain(prof: SceneSoundProfile | null): number {
    if (!prof?.active || prof.silence || !prof.bgm || prof.bgm.gain <= 0.002) return 0;
    return Math.min(0.11, Math.max(0.075, prof.bgm.gain * 0.55));
  }

  private resolvePrimaryAmbient(prof: SceneSoundProfile | null): [AmbStemId, number] | null {
    if (!prof?.active || prof.silence) return null;
    const entries = (Object.entries(prof.ambients) as [AmbStemId, number][])
      .filter(([, g]) => typeof g === 'number' && g > 0.002)
      .sort((a, b) => b[1] - a[1])
      .slice(0, MAX_CONCURRENT_AMBIENT_LOOPS);
    if (entries.length === 0) return null;
    const [ambId, rawGain] = entries[0];
    const bgmTarget = this.resolveTargetBgmGain(prof);
    const ratioCap = bgmTarget > 0 ? bgmTarget * AMB_TO_BGM_MAX_RATIO : MAX_AMB_ABSOLUTE_GAIN;
    const scaled = Math.min(MAX_AMB_ABSOLUTE_GAIN, ratioCap, Math.max(0.032, rawGain * AMB_GAIN_SCALE));
    return [ambId, Number(scaled.toFixed(3))];
  }

  public getDebugSnapshot(): SoundscapeDebugSnapshot {
    let playingLoops = 0;
    for (const el of Object.values(this.bgmPool)) {
      if (el && !el.paused && el.volume > 0.001) playingLoops++;
    }
    for (const el of Object.values(this.ambPool)) {
      if (el && !el.paused && el.volume > 0.001) playingLoops++;
    }
    const primaryAmb = this.resolvePrimaryAmbient(this.profile);
    return {
      enabled: this.enabled,
      unlocked: this.unlocked,
      voiceDucked: this.voiceDucked,
      activeLabel: activeSoundscapeLabel.value,
      profileKey: this.profile?.key ?? '',
      silence: Boolean(this.profile?.silence),
      bgmId: this.profile?.bgm?.id ?? null,
      bgmTargetGain: this.resolveTargetBgmGain(this.profile),
      ambIds: primaryAmb ? [primaryAmb[0]] : [],
      ambTargetGain: primaryAmb ? primaryAmb[1] : 0,
      creatures: [],
      cue: null,
      lastPlayedSfx: null,
      playingLoopCount: playingLoops,
    };
  }

  public unlock(): void {
    const wasUnlocked = this.unlocked;
    this.unlocked = true;
    if (!this.enabled) return;

    if (!this.ctx && typeof window !== 'undefined') {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        try {
          this.ctx = new AC();
        } catch {
          // ignore WebAudio init restriction
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!wasUnlocked && !this.hardwareWarm && typeof window !== 'undefined') {
      if (this.unlockReadyTimer !== null) window.clearTimeout(this.unlockReadyTimer);
      this.unlockReadyTimer = window.setTimeout(() => {
        this.unlockReadyTimer = null;
        this.hardwareWarm = true;
        this.syncActivePlayback();
        if (this.profile && this.pendingUnlockShimmerKey === this.profile.key) {
          this.pendingUnlockShimmerKey = '';
          this.triggerProfileShimmer(this.profile);
        }
      }, 45);
      return;
    }

    this.hardwareWarm = true;
    this.syncActivePlayback();

    if (!wasUnlocked && this.profile && this.pendingUnlockShimmerKey === this.profile.key) {
      this.pendingUnlockShimmerKey = '';
      this.triggerProfileShimmer(this.profile);
    }
  }

  public setEnabled(val: boolean): void {
    this.enabled = val;
    if (!val) {
      this.pauseAllImmediate();
    } else {
      this.unlock();
    }
  }

  public setVoiceDucking(ducked: boolean): void {
    this.voiceDucked = ducked;
  }

  public applyProfile(next: SceneSoundProfile, isEn = false): void {
    this.isEn = isEn;
    const seq = ++this.applySeq;

    if (next.scriptQuery) {
      const query = next.scriptQuery;
      this.commitResolvedProfile(next);
      void loadBookSoundScript(query.bookKey).then((script) => {
        if (seq !== this.applySeq || !script) return;
        const upgraded = buildProfileFromBookScript(script, query);
        if (upgraded) {
          this.commitResolvedProfile(upgraded);
        }
      });
      return;
    }

    this.commitResolvedProfile(next);
  }

  private commitResolvedProfile(next: SceneSoundProfile): void {
    const prevKey = this.profile?.key ?? '';
    this.profile = next;
    activeSoundscapeLabel.value = this.isEn ? next.labelEn : next.labelZh;

    this.syncActivePlayback();
    this.scheduleIdlePrefetch(next.prefetchUrls);

    if (!next.active || next.silence) return;

    if (next.key !== prevKey && next.shimmer === 'light_bloom') {
      if (!this.unlocked) {
        this.pendingUnlockShimmerKey = next.key;
      } else if (next.key !== this.lastTriggeredShimmerKey) {
        this.triggerProfileShimmer(next);
      }
    }
  }

  private triggerProfileShimmer(prof: SceneSoundProfile): void {
    this.lastTriggeredShimmerKey = prof.key;
    if (prof.shimmer === 'light_bloom') {
      this.playLightBloomShimmer();
    }
  }

  private ensureLoopAudio(
    pool: Record<string, HTMLAudioElement | undefined>,
    id: string,
    rawPath: string,
  ): HTMLAudioElement | null {
    const url = resolveAudioAssetUrl(rawPath);
    if (this.failedUrls.has(url)) return null;
    let el = pool[id];
    if (!el) {
      el = new Audio();
      el.preload = 'auto';
      el.loop = true;
      el.volume = 0;
      el.src = url;
      el.addEventListener('error', () => {
        this.failedUrls.add(url);
      });
      pool[id] = el;
    }
    return el;
  }

  private syncActivePlayback(): void {
    if (
      !this.enabled ||
      !this.unlocked ||
      !this.hardwareWarm ||
      this.pageHidden ||
      !this.profile?.active ||
      this.profile?.silence
    ) {
      return;
    }

    const bgmGain = this.resolveTargetBgmGain(this.profile);
    if (this.profile.bgm && bgmGain > 0) {
      const id = this.profile.bgm.id;
      const el = this.ensureLoopAudio(this.bgmPool, id, BGM_ASSET_URLS[id]);
      if (el && el.paused) {
        el.play().catch(() => {});
      }
    }

    const primaryAmb = this.resolvePrimaryAmbient(this.profile);
    if (primaryAmb) {
      const [ambId] = primaryAmb;
      const rawPath = AMB_ASSET_URLS[ambId];
      if (rawPath) {
        const el = this.ensureLoopAudio(this.ambPool, ambId, rawPath);
        if (el && el.paused) {
          el.play().catch(() => {});
        }
      }
    }
  }

  private pauseAllImmediate(): void {
    if (this.unlockReadyTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.unlockReadyTimer);
      this.unlockReadyTimer = null;
    }
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    }
    for (const el of Object.values(this.bgmPool)) {
      if (el && !el.paused) {
        el.volume = 0;
        el.pause();
      }
    }
    for (const el of Object.values(this.ambPool)) {
      if (el && !el.paused) {
        el.volume = 0;
        el.pause();
      }
    }
  }

  private startSmoothingLoop(): void {
    if (this.fadeTimer !== null || typeof window === 'undefined') return;
    this.fadeTimer = window.setInterval(() => {
      const canPlay = Boolean(
        this.enabled &&
          this.unlocked &&
          !this.pageHidden &&
          this.profile?.active &&
          !this.profile?.silence,
      );
      const bgmDuckScale = this.voiceDucked ? 0.12 : 1.0;
      const ambDuckScale = this.voiceDucked ? 0.18 : 1.0;

      const bgmBase = canPlay ? this.resolveTargetBgmGain(this.profile) : 0;
      for (const [id, el] of Object.entries(this.bgmPool) as [BgmStemId, HTMLAudioElement | undefined][]) {
        if (!el) continue;
        const target = canPlay && this.profile?.bgm?.id === id ? bgmBase * bgmDuckScale : 0;
        this.stepElementVolume(el, target);
      }

      const primaryAmb = canPlay ? this.resolvePrimaryAmbient(this.profile) : null;
      for (const [id, el] of Object.entries(this.ambPool) as [AmbStemId, HTMLAudioElement | undefined][]) {
        if (!el) continue;
        const rawGain = primaryAmb && primaryAmb[0] === id ? primaryAmb[1] : 0;
        this.stepElementVolume(el, rawGain * ambDuckScale);
      }
    }, 85);
  }

  private stepElementVolume(el: HTMLAudioElement, target: number): void {
    const clampedTarget = Math.max(0, Math.min(1, target));
    const diff = clampedTarget - el.volume;
    if (Math.abs(diff) < 0.004) {
      el.volume = clampedTarget;
      if (clampedTarget === 0 && !el.paused) {
        el.pause();
      } else if (
        clampedTarget > 0 &&
        el.paused &&
        this.enabled &&
        this.unlocked &&
        !this.pageHidden
      ) {
        el.play().catch(() => {});
      }
      return;
    }
    el.volume = Math.max(0, Math.min(1, el.volume + diff * 0.14));
  }

  private scheduleIdlePrefetch(rawUrls: string[] | undefined): void {
    if (!rawUrls || rawUrls.length === 0 || !this.enabled || !this.unlocked || typeof window === 'undefined') {
      return;
    }
    if (this.prefetchTimer !== null) {
      window.clearTimeout(this.prefetchTimer);
    }
    this.prefetchTimer = window.setTimeout(() => {
      for (const raw of rawUrls.slice(0, 2)) {
        const resolved = resolveAudioAssetUrl(raw);
        if (this.prefetchedUrls.has(resolved) || this.failedUrls.has(resolved)) continue;
        if (this.prefetchedUrls.size >= 36) break;
        this.prefetchedUrls.add(resolved);
        fetch(resolved, { method: 'GET' }).catch(() => {});
      }
    }, 1200);
  }

  private playLightBloomShimmer(): void {
    if (!this.ctx || !this.enabled || this.pageHidden || this.ctx.state !== 'running') return;
    const duckScale = this.voiceDucked ? 0.14 : 0.45;
    const notes = [293.66, 440.0, 659.25, 739.99];
    notes.forEach((freq, idx) => {
      window.setTimeout(() => {
        if (!this.ctx || !this.enabled || this.pageHidden) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1280, now);
        filter.frequency.exponentialRampToValueAtTime(280, now + 2.2);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.026 * duckScale, now + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 2.25);
      }, idx * 140);
    });
  }
}

export const worldSoundscape = new WorldSoundscapeEngine();
