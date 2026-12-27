/**
 * 银河坐标系里的世界（事项 216 第四轮）：银河模型、本星系群、宇宙网、近邻恒星都在这一个坐标系里，位置固定。
 *
 * 坐标就是银河模型自己的坐标：银心在原点，银盘是 y = 0 的平面，1 单位约 1540 光年
 * （太阳距银心 16.9 单位 = 2.6 万光年）。银道北极取 -y：这样模型的旋臂是「拖尾」的，
 * 太阳绕银心的方向正好指向银经 90 度，和真实的银河一致；所以仙女座、大小麦云（都在银道南）在 +y 一侧。
 * 这里只有数字和换算，不引入三维库；引擎和界面都可以用。
 */
export type Vec3 = [number, number, number];

export const LY_PER_UNIT = 1540;
/** 太阳在银河模型里的位置（猎户臂），与 MilkyWayRenderer.solarAnchorLocal 一致（单测把关） */
export const SOLAR_ANCHOR: Vec3 = [14.5, 0.25, 8.6];

const anchorAngle = Math.atan2(SOLAR_ANCHOR[2], SOLAR_ANCHOR[0]);
/** 从太阳指向银心（银经 0 度）、指向银经 90 度、指向银道北极的单位向量 */
export const GAL_CENTER_DIR: Vec3 = [-Math.cos(anchorAngle), 0, -Math.sin(anchorAngle)];
export const GAL_L90_DIR: Vec3 = [Math.sin(anchorAngle), 0, -Math.cos(anchorAngle)];
export const GAL_NORTH_DIR: Vec3 = [0, -1, 0];

/** 银道坐标（银经 l、银纬 b，度）换成银河模型里的单位方向 */
export function galacticDir(lDeg: number, bDeg: number): Vec3 {
  const l = (lDeg * Math.PI) / 180;
  const b = (bDeg * Math.PI) / 180;
  const cb = Math.cos(b);
  const out: Vec3 = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    out[i] = cb * (Math.cos(l) * GAL_CENTER_DIR[i] + Math.sin(l) * GAL_L90_DIR[i]) + Math.sin(b) * GAL_NORTH_DIR[i];
  }
  return out;
}

/** 从太阳看过去在银道坐标 (l, b)、距离 ly 光年的天体，在银河模型里的位置 */
export function galacticPos(lDeg: number, bDeg: number, ly: number): Vec3 {
  const d = galacticDir(lDeg, bDeg);
  const k = ly / LY_PER_UNIT;
  return [SOLAR_ANCHOR[0] + d[0] * k, SOLAR_ANCHOR[1] + d[1] * k, SOLAR_ANCHOR[2] + d[2] * k];
}

export interface LocalGalaxyPlace {
  id: 'andromeda' | 'triangulum' | 'lmc' | 'smc';
  /** 银经、银纬（度）与距离（光年）：通行的约数，来源见 docs/COSMIC-JOURNEY.md */
  l: number;
  b: number;
  ly: number;
  /** 盘面半径（银河单位）；银河自己的星盘半径约 35 */
  radius: number;
  /** 从太阳看过去盘面倾斜多少度（仙女座 77 度是真实值） */
  incl: number;
}

/** 本星系群里画出来的四个星系：方向与距离都按真实摆（不再压近） */
export const LOCAL_GROUP_PLACES: readonly LocalGalaxyPlace[] = [
  { id: 'andromeda', l: 121.17, b: -21.57, ly: 2.54e6, radius: 50, incl: 77 },
  { id: 'triangulum', l: 133.61, b: -31.33, ly: 2.73e6, radius: 19, incl: 54 },
  { id: 'lmc', l: 280.47, b: -32.89, ly: 1.63e5, radius: 9, incl: 35 },
  { id: 'smc', l: 302.81, b: -44.33, ly: 2.0e5, radius: 5.6, incl: 45 },
];

/** 宇宙网固定在银河坐标里：1 网格单位 = 这么多银河单位；本星系群范围内（这么多网格单位以内）不放别的星系 */
export const WEB_UNIT = 60;
export const WEB_LOCAL_HOLE = 48;

export const ANDROMEDA_POS: Vec3 = galacticPos(121.17, -21.57, 2.54e6);
/** 仙女座在世界里的方位角（绕竖轴，球坐标 theta）：银河全景的镜头站在它的对面，随后越过银盘朝它飞去 */
export const ANDROMEDA_THETA = Math.atan2(ANDROMEDA_POS[0], ANDROMEDA_POS[2]);

/** 模型里太阳内侧第一条主臂（标作人马臂）：朝这个银经飞，离太阳这么多银河单位处穿过 */
export const SAGITTARIUS_ARM_L = 355;
export const SAGITTARIUS_ARM_DISTANCE = 6.92;

export const SAGITTARIUS_ARM_POS: Vec3 = (() => {
  const d = galacticDir(SAGITTARIUS_ARM_L, 0);
  return [
    SOLAR_ANCHOR[0] + d[0] * SAGITTARIUS_ARM_DISTANCE,
    0,
    SOLAR_ANCHOR[2] + d[2] * SAGITTARIUS_ARM_DISTANCE,
  ] as Vec3;
})();

const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => {
  const n = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};

/** 一个星系盘面的法线：从太阳看过去盘面倾斜 inclDeg 度（0 = 正对着看是正圆） */
export function galaxyNormal(pos: Vec3, inclDeg: number): Vec3 {
  const f = unit([SOLAR_ANCHOR[0] - pos[0], SOLAR_ANCHOR[1] - pos[1], SOLAR_ANCHOR[2] - pos[2]]);
  const k = f[1];
  const t = unit([-k * f[0], 1 - k * f[1], -k * f[2]]);
  const a = (inclDeg * Math.PI) / 180;
  return unit([Math.cos(a) * f[0] + Math.sin(a) * t[0], Math.cos(a) * f[1] + Math.sin(a) * t[1], Math.cos(a) * f[2] + Math.sin(a) * t[2]]);
}

/**
 * 银河坐标到「太阳系世界」的转角（四元数 x y z w）：太阳系里黄道面是水平面，银河面与它成 60.2 度，
 * 银心方向在黄道面下 5.5 度（都是真实值）；银心朝哪个方位是自由的，取 centerTheta（世界里绕竖轴的方位角）。
 */
export function galacticTiltQuat(centerTheta: number): [number, number, number, number] {
  const lat = (-5.5 * Math.PI) / 180;
  const cW = unit([Math.cos(lat) * Math.sin(centerTheta), Math.sin(lat), Math.cos(lat) * Math.cos(centerTheta)]);
  const e2 = unit([-cW[1] * cW[0], 1 - cW[1] * cW[1], -cW[1] * cW[2]]);
  const e3 = cross(cW, e2);
  const beta = Math.acos(Math.cos((60.2 * Math.PI) / 180) / e2[1]);
  const nW = unit([Math.cos(beta) * e2[0] + Math.sin(beta) * e3[0], Math.cos(beta) * e2[1] + Math.sin(beta) * e3[1], Math.cos(beta) * e2[2] + Math.sin(beta) * e3[2]]);
  // 两组正交基：银河坐标里的（银心方向、北极、二者叉积），世界里的对应三个方向
  const u = [GAL_CENTER_DIR, GAL_NORTH_DIR, cross(GAL_CENTER_DIR, GAL_NORTH_DIR)];
  const w = [cW, nW, cross(cW, nW)];
  // R = Σ w_i u_iᵀ
  const m = [0, 1, 2].map((r) => [0, 1, 2].map((c) => w[0][r] * u[0][c] + w[1][r] * u[1][c] + w[2][r] * u[2][c]));
  const tr = m[0][0] + m[1][1] + m[2][2];
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2;
    return [(m[2][1] - m[1][2]) / s, (m[0][2] - m[2][0]) / s, (m[1][0] - m[0][1]) / s, s / 4];
  }
  if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) {
    const s = Math.sqrt(1 + m[0][0] - m[1][1] - m[2][2]) * 2;
    return [s / 4, (m[0][1] + m[1][0]) / s, (m[0][2] + m[2][0]) / s, (m[2][1] - m[1][2]) / s];
  }
  if (m[1][1] > m[2][2]) {
    const s = Math.sqrt(1 + m[1][1] - m[0][0] - m[2][2]) * 2;
    return [(m[0][1] + m[1][0]) / s, s / 4, (m[1][2] + m[2][1]) / s, (m[0][2] - m[2][0]) / s];
  }
  const s = Math.sqrt(1 + m[2][2] - m[0][0] - m[1][1]) * 2;
  return [(m[0][2] + m[2][0]) / s, (m[1][2] + m[2][1]) / s, s / 4, (m[1][0] - m[0][1]) / s];
}

/**
 * 银心在太阳系世界里的方位：背着太阳偏 0.9 弧度，向外飞时银河最亮的一段在前方一侧。
 * 太阳方位 = 引擎里的 SUN_THETA（cosmicShared.ts 的 CANAAN_DEFAULT_THETA 减 0.6；单测核对两处一致）。
 */
export const SUN_THETA = Math.PI * 0.5 + (35.51 * Math.PI) / 180 - 0.6;
export const GALACTIC_CENTER_THETA = SUN_THETA + Math.PI + 0.9;

/** 银河全景镜头：站在仙女座的对面，距银心 62，极角 0.9（与引擎里 3.45 的环绕镜头一致） */
export const PANORAMA_THETA = ANDROMEDA_THETA + Math.PI;
export const PANORAMA_PHI = 0.9;
export const PANORAMA_RADIUS = 62;
/** 从仙女座盘面上方多高掠过（银河单位；仙女座盘面半径 50） */
export const ANDROMEDA_PASS_HEIGHT = 230;
export const ANDROMEDA_INCLINATION = 77;

const sph = (r: number, phi: number, theta: number): Vec3 => [r * Math.sin(phi) * Math.sin(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.cos(theta)];
/** 银河全景镜头的位置（第一段的终点、第二段的起点） */
export const PANORAMA_POS: Vec3 = sph(PANORAMA_RADIUS, PANORAMA_PHI, PANORAMA_THETA);
export const ANDROMEDA_NORMAL: Vec3 = galaxyNormal(ANDROMEDA_POS, ANDROMEDA_INCLINATION);
export const ANDROMEDA_PASS: Vec3 = [0, 1, 2].map((i) => ANDROMEDA_POS[i] + ANDROMEDA_NORMAL[i] * ANDROMEDA_PASS_HEIGHT) as Vec3;
/** 第二段那条直线的方向（也是结尾回望时镜头所在的方向） */
export const EXIT_DIR: Vec3 = unit([ANDROMEDA_PASS[0] - PANORAMA_POS[0], ANDROMEDA_PASS[1] - PANORAMA_POS[1], ANDROMEDA_PASS[2] - PANORAMA_POS[2]]);
export const ANDROMEDA_ALONG = Math.hypot(ANDROMEDA_PASS[0] - PANORAMA_POS[0], ANDROMEDA_PASS[1] - PANORAMA_POS[1], ANDROMEDA_PASS[2] - PANORAMA_POS[2]);
export const EXIT_THETA = Math.atan2(EXIT_DIR[0], EXIT_DIR[2]);
export const EXIT_PHI = Math.acos(EXIT_DIR[1]);

