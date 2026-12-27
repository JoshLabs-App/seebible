/**
 * 城镇 / 活主城人物「方案 A」屏幕像素高度分级门控与独立累计时钟：
 * - 远中景 (personPx < 10px)：隐藏行人，零绘制、零次像素高频闪烁；
 * - 中近过渡带 (10px <= personPx < 16px)：柔和淡入并锁死静止站立（不位移不切帧）；
 * - 近景特写 (personPx >= 16px，退出迟滞 13.5px)：看清衣着四肢后自然启步，独立累计 animClockSec 防拉近瞬移。
 *
 * 默认一律静止站立（CROWD_WALKING_ENABLED = false，D-404）：JOSHUA 2026-12-12「那些人在动，不够合理，是不是也烧资源」。
 * 行人走动会让整张地图每帧重画（交互时 60 帧、空闲 24 帧），手机耗电发热；静止后地图不动就不重画。
 */

export const CROWD_SHOW_MIN_PX = 10.0;
export const CROWD_SHOW_FULL_PX = 14.0;
export const CROWD_WALK_ENTER_PX = 16.0;
export const CROWD_WALK_EXIT_PX = 13.5;
/** 村民、城里人群是否走动；关掉后到了近景也只静止站立，不再触发逐帧重画（D-404） */
export const CROWD_WALKING_ENABLED = false;

const WALK_RAMP_DURATION_SEC = 0.32;
const MAX_STEP_DT_SEC = 0.1;

export type CrowdLodMode = 'hidden' | 'static' | 'walking';

export interface CrowdMotionLodState {
  mode: CrowdLodMode;
  animClockSec: number;
  lastElapsedSec: number;
  walkRampSec: number;
  initialized: boolean;
}

export interface CrowdMotionLodFrame {
  mode: CrowdLodMode;
  visible: boolean;
  walking: boolean;
  opacity: number;
  animClockSec: number;
  ramp01: number;
}

export function createCrowdMotionLodState(): CrowdMotionLodState {
  return {
    mode: 'hidden',
    animClockSec: 0,
    lastElapsedSec: 0,
    walkRampSec: 0,
    initialized: false,
  };
}

/** 估算立牌人物在当前镜头下的屏幕像素高度（兼顾纬度与俯仰角 foreshortening） */
export function estimatePersonScreenPx(
  zoom: number,
  lat: number,
  pitchDeg: number,
  effectiveMeterScale: number,
  spriteHeightUnits: number,
): number {
  if (effectiveMeterScale <= 0 || spriteHeightUnits <= 0) return 0;
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const metersPerCssPx = (78271.517 * cosLat) / Math.pow(2, zoom);
  const clampedPitch = Math.max(15, Math.min(89, pitchDeg));
  const pitchFactor = Math.max(0.35, Math.sin((clampedPitch * Math.PI) / 180));
  return ((spriteHeightUnits * effectiveMeterScale) / Math.max(1e-4, metersPerCssPx)) * pitchFactor;
}

/** 推进方案 A 状态机（带迟滞防抖与累计动画时钟） */
export function stepCrowdMotionLod(
  state: CrowdMotionLodState,
  personPx: number,
  elapsedSec: number,
): CrowdMotionLodFrame {
  const dt = state.initialized
    ? Math.max(0, Math.min(MAX_STEP_DT_SEC, elapsedSec - state.lastElapsedSec))
    : 0;
  state.lastElapsedSec = elapsedSec;
  state.initialized = true;

  let nextMode: CrowdLodMode;
  if (personPx < CROWD_SHOW_MIN_PX) {
    nextMode = 'hidden';
  } else if (!CROWD_WALKING_ENABLED) {
    nextMode = 'static';
  } else if (state.mode === 'walking') {
    nextMode = personPx >= CROWD_WALK_EXIT_PX ? 'walking' : 'static';
  } else {
    nextMode = personPx >= CROWD_WALK_ENTER_PX ? 'walking' : 'static';
  }

  if (nextMode !== 'walking') {
    state.walkRampSec = 0;
  } else {
    state.walkRampSec = Math.min(WALK_RAMP_DURATION_SEC, state.walkRampSec + dt);
  }
  state.mode = nextMode;

  const ramp01 =
    nextMode === 'walking'
      ? (() => {
          const u = state.walkRampSec / WALK_RAMP_DURATION_SEC;
          return u * u * (3 - 2 * u);
        })()
      : 0;

  if (nextMode === 'walking') {
    state.animClockSec += dt * Math.max(0.2, ramp01);
  }

  const rawFade =
    (personPx - CROWD_SHOW_MIN_PX) / Math.max(0.5, CROWD_SHOW_FULL_PX - CROWD_SHOW_MIN_PX);
  const tFade = Math.max(0, Math.min(1, rawFade));
  const opacity = nextMode === 'hidden' ? 0 : tFade * tFade * (3 - 2 * tFade);

  return {
    mode: nextMode,
    visible: nextMode !== 'hidden',
    walking: nextMode === 'walking',
    opacity,
    animClockSec: state.animClockSec,
    ramp01,
  };
}
