/**
 * 出太阳系以后的飞行路径（事项 216 第四轮）：层级 2.45 到 5.7，全在银河坐标里（见 galactic.ts）。
 *
 * 第一段（2.45 到 3.45）：从太阳出发，朝半人马座飞，从比邻星与半人马座 α 之间穿过，转向心宿二，
 * 在银盘里向内穿过人马臂，再朝银道南升起，到银河全景的位置。
 * 第二段（3.45 到 7.2）：从银河全景的位置沿一条直线越过银盘飞向仙女座，从它盘面上方掠过，继续向外，
 * 一直朝前飞过远方的宇宙网到「无限」（第五轮起不再回头）。
 * 第五轮（D-582）：心宿二以后航向小调，从托勒密星团 M7 旁边过，再从礁湖星云 M8 与三叶星云 M20 之间穿过去，
 * 再到人马臂（nebulaCatalog.ts）。
 *
 * 速度的规矩：每个瞬间的速度正比于「离出发点多远」和「离最近的目标多远」的调和值。
 * 所以在虚空里越飞越快，靠近一个目标时自动慢下来，掠过以后再加速；靠近时目标是稳稳变大的，不会一闪而过。
 * 仪表的距离读数（distance.ts）直接取这条路径上离太阳的距离，读数和画面是同一个东西。
 * 这里只有数字，不引入三维库。
 */
import { ANDROMEDA_ALONG, ANDROMEDA_PASS, ANDROMEDA_POS, EXIT_DIR, LY_PER_UNIT, PANORAMA_POS, PANORAMA_RADIUS, SAGITTARIUS_ARM_DISTANCE, SAGITTARIUS_ARM_L, SOLAR_ANCHOR, galacticDir, type Vec3 } from './galactic';
import { PASS_TARGETS_LY, type NebulaId } from './nebulaCatalog';

export { ANDROMEDA_NORMAL, EXIT_DIR, EXIT_PHI, EXIT_THETA, PANORAMA_PHI, PANORAMA_POS, PANORAMA_RADIUS, PANORAMA_THETA } from './galactic';
import { NAMED_STAR_INDEX, decodeNearStars } from './nearStarCatalog';

export const DEEP_START_LEVEL = 2.45;
export const PANORAMA_LEVEL = 3.45;
export const ANDROMEDA_LEVEL = 4.25;
/** 第四轮到这一级回头；第五轮起这一级只是宇宙网那一站，镜头接着朝前飞到 JOURNEY_END */
export const DEEP_END_LEVEL = 5.7;
export const JOURNEY_END = 7.2;
export const NEAREST_STAR_LEVEL = 2.86;

/** 结尾回望时镜头离银河多远（银河单位）；与引擎里 5.7 的环绕镜头距离一致 */
export const DEEP_END_DISTANCE = 86600;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: Vec3): Vec3 => {
  const n = len(a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};
/** 两个单位方向之间沿大圆转过去 */
export function slerpDir(a: Vec3, b: Vec3, k: number, out: Vec3): Vec3 {
  if (k <= 0) return (out[0] = a[0]), (out[1] = a[1]), (out[2] = a[2]), out;
  if (k >= 1) return (out[0] = b[0]), (out[1] = b[1]), (out[2] = b[2]), out;
  const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const ang = Math.acos(dot);
  let wa = 1 - k;
  let wb = k;
  if (ang > 1e-4 && ang < Math.PI - 1e-3) {
    const s = Math.sin(ang);
    wa = Math.sin((1 - k) * ang) / s;
    wb = Math.sin(k * ang) / s;
  }
  const x = a[0] * wa + b[0] * wb;
  const y = a[1] * wa + b[1] * wb + (ang >= Math.PI - 1e-3 ? 0.02 : 0);
  const z = a[2] * wa + b[2] * wb;
  const n = Math.hypot(x, y, z) || 1;
  out[0] = x / n;
  out[1] = y / n;
  out[2] = z / n;
  return out;
}

const stars = decodeNearStars();
const starDir = (i: number) => galacticDir(stars[i].l, stars[i].b);
const proxima = stars[NAMED_STAR_INDEX.proxima];
const alphaCen = stars[NAMED_STAR_INDEX.alphaCen];
const antares = stars[NAMED_STAR_INDEX.antares];

const scaled = (d: Vec3, k: number): Vec3 => [d[0] * k, d[1] * k, d[2] * k];
/** 比邻星与半人马座 α 的位置（光年，太阳在原点）与二者的中点 */
const PROXIMA_LY = scaled(starDir(NAMED_STAR_INDEX.proxima), proxima.ly);
const ALPHA_CEN_LY = scaled(starDir(NAMED_STAR_INDEX.alphaCen), alphaCen.ly);
const PAIR_MID_LY: Vec3 = [0, 1, 2].map((i) => (PROXIMA_LY[i] + ALPHA_CEN_LY[i]) / 2) as Vec3;
/**
 * 从这对星的一侧 0.7 光年处掠过，偏在比邻星那一边：掠过时比邻星在近处（0.6 光年）、半人马座 α 在它后面（0.8 光年），
 * 两颗星几乎排在一条视线上，竖屏的窄画面里也都看得见。
 */
const PAIR_SIDE_LY = 0.7;
const PAIR_AIM_LY: Vec3 = (() => {
  const axis = sub(PROXIMA_LY, ALPHA_CEN_LY);
  const mid = norm(PAIR_MID_LY);
  const k = axis[0] * mid[0] + axis[1] * mid[1] + axis[2] * mid[2];
  const side = norm([axis[0] - mid[0] * k, axis[1] - mid[1] * k, axis[2] - mid[2] * k]);
  return [0, 1, 2].map((i) => PAIR_MID_LY[i] + side[i] * PAIR_SIDE_LY) as Vec3;
})();
const DIR_PAIR = norm(PAIR_AIM_LY);
const PAIR_LY = len(PAIR_AIM_LY);
/** 心宿二：从它的银纬下方 6 度处经过 */
const ANTARES_OFFSET_DEG = 6;
const DIR_ANTARES = galacticDir(antares.l, antares.b - ANTARES_OFFSET_DEG);
const ANTARES_ALONG_LY = antares.ly * Math.cos((ANTARES_OFFSET_DEG * Math.PI) / 180);
const ANTARES_SIDE_LY = antares.ly * Math.sin((ANTARES_OFFSET_DEG * Math.PI) / 180);
const ANTARES_LY = scaled(starDir(NAMED_STAR_INDEX.antares), antares.ly);
const DIR_ARM = galacticDir(SAGITTARIUS_ARM_L, -5);

/** 第五轮的几个掠过目标（光年，太阳为原点） */
const target = (id: NebulaId): Vec3 => (PASS_TARGETS_LY.find((t) => t.id === id) as { pos: Vec3 }).pos;
const M7_LY = target('m7');
const M8_LY = target('m8');
const M20_LY = target('m20');
const RHO_OPH_LY = target('rhoOph');
/** 从 M7 旁边约 30 光年处过（从它的银纬下方），航向在 870 到 1150 光年之间保持不变 */
const M7_SIDE_LY = 30;
const DIR_M7 = (() => {
  const d = norm(M7_LY);
  const k = len(M7_LY);
  const below = galacticDir(0, 90);
  const dot = below[0] * d[0] + below[1] * d[1] + below[2] * d[2];
  const up = norm([below[0] - d[0] * dot, below[1] - d[1] * dot, below[2] - d[2] * dot]);
  return norm([d[0] * k - up[0] * M7_SIDE_LY, d[1] * k - up[1] * M7_SIDE_LY, d[2] * k - up[2] * M7_SIDE_LY]);
})();
/** 从礁湖与三叶之间穿过：瞄准两者连线上偏礁湖的一点（NEB_BIAS = 0 是正中），航向在 3300 到 4800 光年之间不变 */
const NEB_BIAS = 0.06;
const DIR_NEB = norm([0, 1, 2].map((i) => M8_LY[i] * (0.5 + NEB_BIAS) + M20_LY[i] * (0.5 - NEB_BIAS)) as Vec3);
/** 盯着看的点：礁湖与三叶的正中、人马臂穿越处（光年） */
const NEB_MID_LY: Vec3 = [0, 1, 2].map((i) => (M8_LY[i] + M20_LY[i]) / 2) as Vec3;
const ARM_AIM_LY: Vec3 = scaled(galacticDir(SAGITTARIUS_ARM_L, 0), SAGITTARIUS_ARM_DISTANCE * LY_PER_UNIT);
export const SIRIUS_DIR: Vec3 = starDir(NAMED_STAR_INDEX.sirius);

const DIR_PANORAMA = norm(sub(PANORAMA_POS, SOLAR_ANCHOR));
const PANORAMA_LY = len(sub(PANORAMA_POS, SOLAR_ANCHOR)) * LY_PER_UNIT;

const ANDROMEDA_PASS_LY = len(sub(ANDROMEDA_PASS, SOLAR_ANCHOR)) * LY_PER_UNIT;

const STEP = 0.001;
interface Table {
  l0: number;
  values: Float64Array;
  /** 解出来的速度系数 */
  a?: number;
}
function integrate(l0: number, l1: number, v0: number, speed: (level: number, v: number) => number): Table {
  const n = Math.round((l1 - l0) / STEP);
  const values = new Float64Array(n + 1);
  let v = v0;
  values[0] = v;
  for (let i = 0; i < n; i++) {
    const level = l0 + i * STEP;
    const mid = v + speed(level, v) * STEP * 0.5;
    v += speed(level + STEP * 0.5, mid) * STEP;
    values[i + 1] = v;
  }
  return { l0, values };
}
/** 找一个速度系数，使积分到头正好等于 target */
function solve(l0: number, l1: number, v0: number, target: number, speed: (a: number, level: number, v: number) => number): Table {
  let lo = 0.5;
  let hi = 400;
  let table = integrate(l0, l1, v0, (level, v) => speed(hi, level, v));
  for (let i = 0; i < 48; i++) {
    const a = Math.sqrt(lo * hi);
    table = integrate(l0, l1, v0, (level, v) => speed(a, level, v));
    table.a = a;
    if (table.values[table.values.length - 1] > target) hi = a;
    else lo = a;
  }
  return table;
}
function readTable(t: Table, level: number): number {
  const f = Math.max(0, Math.min(t.values.length - 1, (level - t.l0) / STEP));
  const i = Math.min(t.values.length - 2, Math.floor(f));
  return t.values[i] + (t.values[i + 1] - t.values[i]) * (f - i);
}

const START_LY = 6.0e9 / 9.4607e12;
const near = (side: number, along: number, d: number) => Math.hypot(side, along - d);

/**
 * 第一段的航向：只由离太阳多远决定。300 光年以内照第四轮（双星转向心宿二）；300 光年到人马臂之后，
 * 路径是一条穿过几个掠过点的光滑曲线（向心型 Catmull-Rom），转弯分散在两个掠过点之间，不会突然拐一下。
 */
const LN = Math.log;
const ARM_LY = SAGITTARIUS_ARM_DISTANCE * LY_PER_UNIT;
const CURVE_FROM = 300;
const CURVE_TO = 11500;
const CURVE = (() => {
  const pts: Vec3[] = [
    scaled(DIR_ANTARES, 200),
    scaled(DIR_ANTARES, CURVE_FROM),
    scaled(DIR_ANTARES, ANTARES_ALONG_LY),
    scaled(DIR_M7, len(M7_LY) * Math.cos(M7_SIDE_LY / len(M7_LY))),
    scaled(DIR_NEB, len(M8_LY)),
    scaled(DIR_ARM, ARM_LY),
    scaled(DIR_ARM, CURVE_TO),
    scaled(DIR_ARM, CURVE_TO * 1.4),
  ];
  const dirs: Vec3[] = [];
  const radii: number[] = [];
  for (let i = 1; i < pts.length - 2; i++) {
    const [p0, p1, p2, p3] = [pts[i - 1], pts[i], pts[i + 1], pts[i + 2]];
    const t1 = Math.sqrt(len(sub(p1, p0)));
    const t2 = t1 + Math.sqrt(len(sub(p2, p1)));
    const t3 = t2 + Math.sqrt(len(sub(p3, p2)));
    for (let k = i === 1 ? 0 : 1; k <= 160; k++) {
      const t = t1 + ((t2 - t1) * k) / 160;
      const q = (a: Vec3, b: Vec3, ta: number, tb: number): Vec3 => [0, 1, 2].map((j) => ((tb - t) * a[j] + (t - ta) * b[j]) / (tb - ta)) as Vec3;
      const a1 = q(p0, p1, 0, t1);
      const a2 = q(p1, p2, t1, t2);
      const a3 = q(p2, p3, t2, t3);
      const c = q(q(a1, a2, 0, t2), q(a2, a3, t1, t3), t1, t2);
      radii.push(len(c));
      dirs.push(norm(c));
    }
  }
  return { dirs, radii };
})();
function curveDir(ly: number, out: Vec3): Vec3 {
  const r = CURVE.radii;
  let lo = 0;
  let hi = r.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (r[m] < ly) lo = m;
    else hi = m;
  }
  const t = Math.max(0, Math.min(1, (ly - r[lo]) / Math.max(1e-9, r[hi] - r[lo])));
  return slerpDir(CURVE.dirs[lo], CURVE.dirs[hi], t, out);
}
function headingAt(ly: number, out: Vec3): Vec3 {
  const x = LN(ly);
  if (ly <= CURVE_FROM) return slerpDir(DIR_PAIR, DIR_ANTARES, smooth(LN(6), LN(300), x), out);
  if (ly <= CURVE_TO) return curveDir(ly, out);
  return slerpDir(DIR_ARM, DIR_PANORAMA, smooth(LN(CURVE_TO), LN(PANORAMA_LY), x), out);
}

/** 路径（只看离太阳多远）上离某个点最近的地方：沿路走了多远、侧向多远（光年） */
function closest(p: Vec3): { along: number; side: number } {
  const h: Vec3 = [0, 0, 0];
  let best = { along: 1, side: Infinity };
  const probe = (ly: number) => {
    headingAt(ly, h);
    const s = Math.hypot(h[0] * ly - p[0], h[1] * ly - p[1], h[2] * ly - p[2]);
    if (s < best.side) best = { along: ly, side: s };
  };
  for (let x = LN(50); x < LN(20000); x += 0.004) probe(Math.exp(x));
  const c = best.along;
  for (let ly = c * 0.97; ly < c * 1.03; ly += c * 0.0005) probe(ly);
  return best;
}
/** 第五轮的掠过目标：侧向多远、在路上哪里、分量（越大越慢） */
const PASSES = (
  [
    ['rhoOph', RHO_OPH_LY, 0.35],
    ['m7', M7_LY, 0.5],
    ['m8', M8_LY, 0.5],
    ['m20', M20_LY, 0.35],
  ] as const
).map(([id, p, w]) => ({ id, w, ...closest(p) }));

// 第一段：离太阳多少光年。起步那一小段把速度压低，与太阳系里的读数接上
const ramp = (level: number) => 0.16 + 0.84 * smooth(DEEP_START_LEVEL, 2.56, level);
const speed1 = (a: number, level: number, d: number) => {
  let k = 1 / d + 1 / near(PAIR_SIDE_LY, PAIR_LY, d) + 1 / near(ANTARES_SIDE_LY, ANTARES_ALONG_LY, d);
  for (const p of PASSES) k += p.w / near(p.side, p.along, d);
  return (a * ramp(level)) / k;
};
const TABLE_1A = solve(DEEP_START_LEVEL, NEAREST_STAR_LEVEL, START_LY, PAIR_LY, speed1);
const TABLE_1B = solve(NEAREST_STAR_LEVEL, PANORAMA_LEVEL, PAIR_LY, PANORAMA_LY, speed1);
// 第二段：沿直线走了多远（银河单位）
const toAndromeda = (x: number) =>
  Math.hypot(
    PANORAMA_POS[0] + EXIT_DIR[0] * x - ANDROMEDA_POS[0],
    PANORAMA_POS[1] + EXIT_DIR[1] * x - ANDROMEDA_POS[1],
    PANORAMA_POS[2] + EXIT_DIR[2] * x - ANDROMEDA_POS[2],
  );
const speed2 = (a: number, _level: number, x: number) => a / (1 / (x + PANORAMA_RADIUS) + 1 / toAndromeda(x));
const TABLE_2A = solve(PANORAMA_LEVEL, ANDROMEDA_LEVEL, 0, ANDROMEDA_ALONG, speed2);
const TABLE_2B = solve(ANDROMEDA_LEVEL, DEEP_END_LEVEL, ANDROMEDA_ALONG, DEEP_END_DISTANCE, speed2);
// 第五轮：宇宙网那一站以后不回头，照同样的速度规矩接着朝前飞到「无限」（虚空里越飞越快）
// 越往后加速得越缓，免得飞出去的距离大到画不下（远裁面 4e7）
const TABLE_2C = integrate(DEEP_END_LEVEL, JOURNEY_END, DEEP_END_DISTANCE, (level, x) => speed2((TABLE_2B.a ?? 1) * (1 - 0.6 * smooth(5.7, 6.5, level)), level, x));

/** 第一段：离太阳多少光年 */
function sunLy(level: number): number {
  return level <= NEAREST_STAR_LEVEL ? readTable(TABLE_1A, level) : readTable(TABLE_1B, level);
}
/** 第二段：沿直线走了多远 */
function along(level: number): number {
  if (level <= ANDROMEDA_LEVEL) return readTable(TABLE_2A, level);
  return level <= DEEP_END_LEVEL ? readTable(TABLE_2B, level) : readTable(TABLE_2C, level);
}

const tmpA: Vec3 = [0, 0, 0];
const tmpB: Vec3 = [0, 0, 0];

/**
 * 镜头在银河坐标里的位置。startDir = 离开太阳系那一刻镜头在太阳的哪个方向（银河坐标的单位向量），
 * 只影响最初零点几光年；之后都朝半人马座去。
 */
export function deepPathPos(level: number, startDir: Vec3, out: Vec3): Vec3 {
  if (level <= PANORAMA_LEVEL) {
    const ly = sunLy(Math.max(DEEP_START_LEVEL, level));
    headingAt(ly, tmpA);
    slerpDir(startDir, tmpA, smooth(2.48, 2.66, level), tmpB);
    const k = ly / LY_PER_UNIT;
    out[0] = SOLAR_ANCHOR[0] + tmpB[0] * k;
    out[1] = SOLAR_ANCHOR[1] + tmpB[1] * k;
    out[2] = SOLAR_ANCHOR[2] + tmpB[2] * k;
    return out;
  }
  const x = along(Math.min(JOURNEY_END, level));
  out[0] = PANORAMA_POS[0] + EXIT_DIR[0] * x;
  out[1] = PANORAMA_POS[1] + EXIT_DIR[1] * x;
  out[2] = PANORAMA_POS[2] + EXIT_DIR[2] * x;
  return out;
}

const pA: Vec3 = [0, 0, 0];
const pB: Vec3 = [0, 0, 0];
const dA: Vec3 = [0, 0, 0];
const dB: Vec3 = [0, 0, 0];
/** 镜头朝哪看（银河坐标的单位向量） */
export function deepLookDir(level: number, startDir: Vec3, out: Vec3): Vec3 {
  if (level <= PANORAMA_LEVEL) {
    if (level < 2.68) {
      // 先回望太阳，掉头途中看一眼天狼星，再转向半人马座
      dA[0] = -startDir[0];
      dA[1] = -startDir[1];
      dA[2] = -startDir[2];
      if (level < 2.565) return slerpDir(dA, SIRIUS_DIR, smooth(2.48, 2.565, level), out);
      return slerpDir(SIRIUS_DIR, DIR_PAIR, smooth(2.565, 2.68, level), out);
    }
    // 之后朝着飞的方向看；快到一颗标名的星时转头看着它过去，过了再转回前方
    const h = 0.003;
    deepPathPos(Math.min(PANORAMA_LEVEL, level + h), startDir, pA);
    deepPathPos(level - h, startDir, pB);
    const v = norm(sub(pA, pB));
    dA[0] = v[0];
    dA[1] = v[1];
    dA[2] = v[2];
    deepPathPos(level, startDir, pA);
    const here = scaled(sub(pA, SOLAR_ANCHOR), LY_PER_UNIT);
    const antaresAt = DEEP_PATH_FACTS.antaresLevel;
    const track = (target: Vec3, from: number, full: number, at: number, most = 1) => {
      // 掠过的那一刻（星在正侧面）就开始把头转回前方，转得从容
      const k = most * smooth(from, full, level) * (1 - smooth(at - 0.012, at + 0.062, level));
      if (k > 0) slerpDir(dA, norm(sub(target, here)), k, dA);
    };
    // 第五轮：过了心宿二，镜头不再只顺着飞的方向（路是弯的，会把银河光带甩出画面），而是依次盯着下一个目标：
    // 托勒密星团 → 礁湖与三叶之间 → 人马臂；快到跟前把头转向再下一个，目标从身旁滑过去
    const passAt = (id: NebulaId) => (DEEP_PATH_FACTS.passes.find((p) => p.id === id) as { level: number }).level;
    const m7At = passAt('m7');
    const nebAt = passAt('m8');
    const armAt = DEEP_PATH_FACTS.armLevel;
    const aim = (target: Vec3, k: number) => {
      if (k > 0) slerpDir(dA, norm(sub(target, here)), k, dA);
    };
    track(PAIR_MID_LY, 2.68, 2.75, NEAREST_STAR_LEVEL);
    track(ANTARES_LY, antaresAt - 0.13, antaresAt - 0.06, antaresAt, 0.8);
    aim(M7_LY, 0.85 * smooth(antaresAt - 0.014, m7At - 0.028, level) * (1 - smooth(m7At - 0.024, m7At + 0.004, level)));
    aim(NEB_MID_LY, 0.85 * smooth(m7At - 0.024, m7At + 0.004, level) * (1 - smooth(nebAt - 0.022, nebAt + 0.004, level)));
    aim(ARM_AIM_LY, 0.75 * smooth(nebAt - 0.022, nebAt + 0.004, level) * (1 - smooth(armAt - 0.02, armAt + 0.012, level)));

    // 升出银盘时低头看着银心：银河在脚下展开
    dB[0] = -pA[0];
    dB[1] = -pA[1];
    dB[2] = -pA[2];
    return slerpDir(dA, norm(dB), smooth(3.33, 3.41, level), out);
  }
  // 第二段：盯着仙女座飞过去，掠过以后转回前方
  deepPathPos(level, startDir, pA);
  const to = norm(sub(ANDROMEDA_POS, pA));
  dB[0] = to[0];
  dB[1] = to[1];
  dB[2] = to[2];
  return slerpDir(dB, EXIT_DIR, smooth(ANDROMEDA_LEVEL + 0.03, ANDROMEDA_LEVEL + 0.22, level), out);
}

/** 飞行镜头占多少：0 = 环绕镜头（太阳系全景、银河全景），1 = 沿路径飞（第五轮起一直飞到「无限」，不再回头） */
export function deepFlightWeight(level: number): number {
  if (level <= PANORAMA_LEVEL) return smooth(2.48, 2.58, level) * (1 - smooth(3.385, PANORAMA_LEVEL, level));
  return smooth(PANORAMA_LEVEL, 3.6, level);
}

/** 沿第二段那条直线已经飞了多远（银河单位）；远方宇宙网按它摆 */
export function exitAlong(level: number): number {
  return along(Math.max(PANORAMA_LEVEL, Math.min(JOURNEY_END, level)));
}

/**
 * 这一级离太阳多少光年（仪表读数用）。第一段就是路径上离太阳的距离；第二段先越过银盘（离太阳并没有变远），
 * 读数按「沿直线飞了多远」均匀地涨到仙女座那一刻的真实距离，免得数字先退后进。
 */
export function pathSunDistanceLy(level: number): number {
  if (level <= PANORAMA_LEVEL) return sunLy(Math.max(DEEP_START_LEVEL, level));
  const k = along(Math.min(ANDROMEDA_LEVEL, level)) / ANDROMEDA_ALONG;
  return PANORAMA_LY + (ANDROMEDA_PASS_LY - PANORAMA_LY) * k;
}

/** 路径上的几个时刻（单测、文档、名称标注用） */
export const DEEP_PATH_FACTS = {
  pairSideLy: PAIR_SIDE_LY,
  pairAlongLy: PAIR_LY,
  antaresLevel: (() => {
    for (let l = NEAREST_STAR_LEVEL; l < PANORAMA_LEVEL; l += 0.002) if (sunLy(l) >= ANTARES_ALONG_LY) return l;
    return PANORAMA_LEVEL;
  })(),
  armLevel: (() => {
    for (let l = NEAREST_STAR_LEVEL; l < PANORAMA_LEVEL; l += 0.002) if (sunLy(l) >= SAGITTARIUS_ARM_DISTANCE * LY_PER_UNIT) return l;
    return PANORAMA_LEVEL;
  })(),
  /** 第五轮各掠过目标：在哪一级擦身而过、侧向多远（光年） */
  passes: PASSES.map((p) => {
    let level = PANORAMA_LEVEL;
    for (let l = NEAREST_STAR_LEVEL; l < PANORAMA_LEVEL; l += 0.0005) {
      if (sunLy(l) >= p.along) {
        level = l;
        break;
      }
    }
    return { id: p.id, level, side: p.side, along: p.along };
  }),
};
