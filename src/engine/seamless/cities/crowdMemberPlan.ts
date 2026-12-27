/**
 * 活主城行人「每人不一样」规划（D-355，纯数据、无 three，门禁可直接加载）：
 * - 城内/城郊百姓（attireEra = old_testament_civilian）按「结伴小组」编排：独行 / 两人 / 三人，约 10% 小孩跟在大人身后；
 * - 每人随机图集（蓝图 crowd.mix 混编）、身高 0.9–1.08、衣服轻染（令牌色 lerp 0.3–0.45）、步速 ±25%；
 * - 走走停停：每组固定「走 w 秒 / 停 d 秒」节律 + 起始错相；约 18% 的组在一段路上来回折返；
 * - 停下时：结伴的人互相对脸（像在说话），独行的人原地朝前或侧身看街边。
 * - 全部按 (crowd 序号, 成员序号) 整数哈希确定，不用 Math.random；所有位置都取在既有折线上（门禁 0.5m 防穿模仍成立）。
 * 卫兵、驼队、羊群保持原匀速行为（与 D-355 之前逐帧一致）。
 */
import type { CityCrowdSpec } from './livingCityTypes';

/** 衣服轻染色板：全部是令牌名（3D 现场用 readSceneTokenColor 取白天值） */
export const ATTIRE_TINT_TOKENS = [
  '--arch-linen',
  '--accent-ochre',
  '--arch-scarlet',
  '--arch-blue',
  '--world-mudbrick',
  '--arch-goat-hair',
  '--arch-cedar',
  '--world-rock-ochre',
  '--arch-purple',
] as const;

/** 停下时朝向：0 朝前进方向，1 朝身后（回头对同伴），2 / 3 侧身向左 / 向右 */
export type StopFacing = 0 | 1 | 2 | 3;

export interface CrowdMemberPlan {
  url: string;
  /** 身高倍率（孩子约 0.62） */
  scale: number;
  isChild: boolean;
  /** ATTIRE_TINT_TOKENS 下标；-1 不染 */
  tintIndex: number;
  /** 与原色的混合比例 0.3–0.45 */
  tintMix: number;
  /** t=0 时组长在折线上的里程 */
  base: number;
  /** 跟在组长身后的路程（场景单位，= 身高 H 的倍数折算） */
  follow: number;
  speedMul: number;
  walkSec: number;
  /** 0 = 不停，一直走 */
  stopSec: number;
  timeOffset: number;
  /** >0 时在 [base, base+paceSpan] 之间来回折返 */
  paceSpan: number;
  stopFacing: StopFacing;
  frameOffset: number;
  /** 偏离折线中线的横向距离（按街宽 laneWidth，0 = 正中） */
  lateral: number;
  /** 驻足圈成员：一直站着 */
  gather: boolean;
}

/** 确定性整数哈希，返回 0 到 1 之间（不含 1） */
export function crowdHash(a: number, b: number, c: number): number {
  let h = (Math.imul(a + 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(c + 0x165667b1, 0x27d4eb2f)) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d) >>> 0;
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39) >>> 0;
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

export function isFolkCrowd(spec: CityCrowdSpec): boolean {
  return spec.attireEra === 'old_testament_civilian' && (spec.speed > 0 || Boolean(spec.gather)) && spec.dirCols === 5;
}

const CHILD_URLS = ['/sprites/crowd/ot_man_1_8dir.webp', '/sprites/crowd/ot_woman_1_8dir.webp'];

function pickAtlas(spec: CityCrowdSpec, r: number): string {
  const mix = spec.mix ?? [];
  if (mix.length === 0 || r < 0.4) return spec.url;
  const k = Math.min(mix.length - 1, Math.floor(((r - 0.4) / 0.6) * mix.length));
  return mix[k];
}

/** 规划一组行人的每个成员（crowdIndex 参与哈希，保证各组互不雷同） */
export function planCrowdMembers(spec: CityCrowdSpec, crowdIndex: number, totalLen: number): CrowdMemberPlan[] {
  const rows = Math.max(1, spec.animRows ?? 1);
  const out: CrowdMemberPlan[] = [];
  if (!isFolkCrowd(spec)) {
    for (let i = 0; i < spec.count; i++) {
      out.push({
        url: spec.url,
        scale: 0.92 + (i % 5) * 0.04,
        isChild: false,
        tintIndex: -1,
        tintMix: 0,
        base: (i / spec.count) * totalLen,
        follow: 0,
        speedMul: 1,
        walkSec: 1,
        stopSec: 0,
        timeOffset: 0,
        paceSpan: 0,
        stopFacing: spec.gather ? 3 : 0,
        frameOffset: (i * 1.6180339) % rows,
        lateral: 0,
        gather: Boolean(spec.gather),
      });
    }
    return out;
  }

  // 与坐标单位无关：间距、折返段都按「一个人身高 H」折算，沙盘（H≈4.1）与真实比例城（H≈5）通用
  const H = spec.height;
  const estParties = Math.max(1, spec.count / 1.6);
  const R = (p: number, k: number) => crowdHash(crowdIndex, p, k);
  for (let p = 0; out.length < spec.count; p++) {
    const rs = R(p, 1);
    const size = Math.min(spec.count - out.length, rs < 0.55 ? 1 : rs < 0.85 ? 2 : 3);
    const speedMul = 0.75 + R(p, 2) * 0.5;
    const stops = R(p, 3) < 0.74;
    const walkSec = 6 + R(p, 4) * 14;
    const stopSec = stops ? 2 + R(p, 5) * 6 : 0;
    const timeOffset = R(p, 6) * (walkSec + stopSec);
    const paceSpan = R(p, 7) < 0.18 ? Math.min((3 + R(p, 8) * 4.4) * H, totalLen * 0.4) : 0;
    // 分层抖动：不等距、可能扎堆，但不会全挤一处
    const base = (((p + R(p, 9) * 0.85) / estParties) * totalLen) % totalLen;
    const soloFacing: StopFacing = R(p, 10) < 0.5 ? 0 : R(p, 11) < 0.5 ? 2 : 3;
    for (let k = 0; k < size; k++) {
      const isChild = size >= 2 && k === size - 1 && R(p, 20 + k) < 0.44;
      const tintRoll = R(p, 30 + k);
      out.push({
        url: isChild ? CHILD_URLS[Math.floor(R(p, 40 + k) * CHILD_URLS.length) % CHILD_URLS.length] : pickAtlas(spec, R(p, 50 + k)),
        scale: isChild ? 0.6 + R(p, 60 + k) * 0.05 : 0.9 + R(p, 60 + k) * 0.18,
        isChild,
        tintIndex: tintRoll < 0.14 ? -1 : Math.floor(R(p, 70 + k) * ATTIRE_TINT_TOKENS.length) % ATTIRE_TINT_TOKENS.length,
        tintMix: 0.3 + R(p, 80 + k) * 0.15,
        base,
        follow: k === 0 ? 0 : (isChild ? 0.18 : 0.23) * H * k,
        speedMul,
        walkSec,
        stopSec,
        timeOffset,
        paceSpan,
        stopFacing: spec.gather ? 2 : size === 1 ? soloFacing : k === 0 ? 1 : 0,
        frameOffset: R(p, 90 + k) * rows,
        // 有街宽才左右错开：整组按街宽偏一侧，同伴再并肩错开 ±0.1H
        lateral: spec.laneWidth ? (R(p, 12) - 0.5) * spec.laneWidth * 0.55 + (k > 0 ? (R(p, 100 + k) - 0.5) * 0.2 * H : 0) : 0,
        gather: Boolean(spec.gather),
      });
    }
  }
  return out;
}

export interface MemberMotion {
  /** 沿折线里程 */
  dist: number;
  /** +1 顺折线方向走，-1 折返往回走 */
  travelSign: number;
  stopped: boolean;
  /** 已走路程（步态帧按它推进，停下时冻结） */
  walked: number;
}

/** 某成员在时刻 t 的里程 / 是否停下（闭式解，逐帧 O(1)） */
export function memberMotionAt(m: CrowdMemberPlan, speed: number, t: number): MemberMotion {
  if (m.gather) return { dist: m.base - m.follow, travelSign: 1, stopped: true, walked: 0 };
  const tt = t + m.timeOffset;
  let walkedT = tt;
  let stopped = false;
  if (m.stopSec > 0) {
    const period = m.walkSec + m.stopSec;
    const n = Math.floor(tt / period);
    const r = tt - n * period;
    walkedT = n * m.walkSec + Math.min(r, m.walkSec);
    stopped = r > m.walkSec;
  }
  const walked = walkedT * speed * m.speedMul;
  let along = walked;
  let travelSign = 1;
  if (m.paceSpan > 0) {
    const u = walked % (2 * m.paceSpan);
    along = u < m.paceSpan ? u : 2 * m.paceSpan - u;
    travelSign = u < m.paceSpan ? 1 : -1;
  }
  return { dist: m.base + along - m.follow * travelSign, travelSign, stopped: stopped && speed > 0, walked };
}
