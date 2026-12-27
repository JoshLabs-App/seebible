/**
 * 路上掠过的星云与星团（事项 216 第五轮，D-582；只在按需下载的飞行包里用，主场景包和界面包都不引）。
 *
 * 位置全是真实数据：赤经赤纬（J2000）与距离取自维基百科各条目信息框及其引用（2026-12-24 取，
 * 出处逐条写在下面），在这里换成银道坐标，再按 galactic.ts 摆进银河模型。
 * 形状是按照片里的大结构摆的几团（礁湖中间的暗带、三叶的三条暗带和北边的蓝色反射区、ρ 云的三种颜色与暗尘），
 * 细节由程序噪声生成，属示意；颜色按真实的发光机制：发射星云的氢 α 红粉、反射星云的蓝、心宿二旁的黄橙。
 * 不用任何照片或贴图。来源与示意说明见 docs/COSMIC-JOURNEY.md 第九节。
 */
import { galacticDir, type Vec3 } from './galactic';

const D2R = Math.PI / 180;
/** J2000 赤道坐标到银道坐标的标准转换矩阵 */
export const EQ_TO_GAL = [
  [-0.0548755604, -0.8734370902, -0.4838350155],
  [0.4941094279, -0.44482963, 0.7469822445],
  [-0.867666149, -0.1980763734, 0.4559837762],
];
/** 赤经（时、分、秒）赤纬（度、分、秒，负号写在度上）换成银经银纬（度） */
export function equatorialToGalactic(ra: [number, number, number], dec: [number, number, number]): [number, number] {
  const a = (ra[0] + ra[1] / 60 + ra[2] / 3600) * 15 * D2R;
  const sign = dec[0] < 0 || Object.is(dec[0], -0) ? -1 : 1;
  const d = sign * (Math.abs(dec[0]) + dec[1] / 60 + dec[2] / 3600) * D2R;
  const v = [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
  const g = EQ_TO_GAL.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
  let l = Math.atan2(g[1], g[0]) / D2R;
  if (l < 0) l += 360;
  return [l, Math.asin(Math.max(-1, Math.min(1, g[2]))) / D2R];
}

export type LobeKind = 'emit' | 'refl' | 'dust';

/** 一团：中心在某颗真实的星（或星云中心）处，再按本地坐标偏一点；本地坐标 x 朝银经增加、y 朝银纬增加、z 背离太阳，单位光年 */
export interface NebulaLobe {
  kind: LobeKind;
  /** 偏移（光年） */
  off?: [number, number, number];
  /** 三个半轴（光年） */
  r: [number, number, number];
  /** 在天球平面里转多少（弧度） */
  rot?: number;
  /** 线性颜色 */
  color: [number, number, number];
  /** 桌面上画多少片（手机减半） */
  n: number;
  /** 亮度系数 */
  gain: number;
  /** 三叶星云的暗带：从中心放射出几条（0 = 没有） */
  lanes?: number;
  /** 礁湖星云的暗带：沿长轴的一条横带，宽多少（光年） */
  band?: number;
  /** 名称不标在这一团上 */
  noLabel?: boolean;
}

export type NebulaId = 'rhoOph' | 'm7' | 'm8' | 'm20' | 'm4';

export interface DeepObject {
  id: NebulaId;
  /** 名称（中英成对）；界面上由程序标注，图里不画字 */
  zh: string;
  en: string;
  /** 赤经赤纬（J2000）与距离（光年）：出处见各条注释 */
  ra: [number, number, number];
  dec: [number, number, number];
  ly: number;
  /** 星云的几团（星团没有） */
  lobes?: (NebulaLobe & { at?: { ra: [number, number, number]; dec: [number, number, number]; ly: number } })[];
  /** 星团：多少颗星（桌面）、半径（光年）、核半径（光年）、颜色倾向（0 = 年轻蓝白，1 = 年老偏黄） */
  cluster?: { n: number; radius: number; core: number; age: number; gain: number };
  /** 路径从旁边掠过（参与「靠近时慢下来」）还是只是远远看得见 */
  pass: boolean;
}

const HA: [number, number, number] = [1.0, 0.3, 0.42];
const HA_DEEP: [number, number, number] = [0.85, 0.18, 0.32];
const BLUE: [number, number, number] = [0.36, 0.55, 1.0];
const CORE: [number, number, number] = [1.0, 0.78, 0.62];
const DUST: [number, number, number] = [0, 0, 0];

export const DEEP_OBJECTS: readonly DeepObject[] = [
  {
    // 蛇夫座 ρ 云：中心 16h28m06s −24°32.5′，460 光年（140 pc），4.5°×6.5°（Wikipedia「Rho Ophiuchi cloud complex」信息框）。
    // 距离出处（T7 核实，2026-12-25）：信息框的 460 光年（140 pc）引的是 Bontemps 等 2001（A&A 372, 173，arXiv:astro-ph/0103373），
    //   文中「we therefore adopt a distance of d = 140 ± 10 pc」，依据是依巴谷对上天蝎 OB 星协的 145 ± 2 pc（de Zeeuw 等 1999）：是采用值，不是对云的直接测量。
    //   后来的视差测量与它相符：Ortiz-León 等 2017（VLBA，arXiv:1611.06466）L1688 为 137.3 ± 1.2 pc、L1689 为 147.3 ± 3.4 pc；
    //   Ortiz-León 等 2018（Gaia DR2，arXiv:1812.02360）144.2 ± 1.3 到 138.4 ± 2.6 pc；Mamajek 2008（arXiv:0709.0505）139 ± 6 pc。
    //   ESA/Webb 发布页（weic2316）写约 390 光年（约 120 pc），页面没写出处，数值上与 Loinard 等 2008（VLBA，arXiv:0801.2192）核心 120.0 pc 同量级。
    //   两个数都如实写在来源页与天文馆 weic2316a 的 distanceSource；路线统一用 460 光年，没有改飞行路径。
    id: 'rhoOph',
    zh: '蛇夫座 ρ 云',
    en: 'Rho Ophiuchi cloud',
    ra: [16, 28, 6],
    dec: [-24, 32, 30],
    ly: 460,
    pass: true,
    lobes: [
      // ρ Oph 周围的蓝色反射星云 IC 4604：ρ Oph 16h25m35s −23°26′50″，451 光年（138.2 pc，Hipparcos 新归算）
      { kind: 'refl', at: { ra: [16, 25, 35.1], dec: [-23, 26, 50], ly: 451 }, r: [9, 7, 7], color: BLUE, n: 360, gain: 1.0 },
      // 心宿二周围的黄橙色反射星云 IC 4606：心宿二 16h29m24s −26°25′55″，554 光年（HYG）
      // （心宿二自己已标名，「蛇夫座 ρ 云」的名字不标在这一团上，免得两个名字压在一起）
      { kind: 'refl', at: { ra: [16, 29, 24.4], dec: [-26, 25, 55], ly: 554 }, r: [11, 9, 9], color: [1.0, 0.66, 0.34], n: 320, gain: 0.85, noLabel: true },
      // 天蝎座 σ 周围的红色发射星云 Sh 2-9：σ Sco 16h21m11s −25°35′34″，568 光年
      { kind: 'emit', at: { ra: [16, 21, 11.3], dec: [-25, 35, 34], ly: 568 }, r: [10, 9, 8], color: HA, n: 300, gain: 0.9 },
      // 暗尘带（L1688 与向东拖出的尘埃丝）与整片云的淡雾
      { kind: 'dust', off: [4, -4, 0], r: [26, 6, 10], rot: -0.5, color: DUST, n: 170, gain: 0.55 },
      { kind: 'dust', off: [16, 3, 6], r: [20, 4, 8], rot: 0.35, color: DUST, n: 110, gain: 0.45 },
      { kind: 'emit', r: [30, 24, 22], color: [0.62, 0.46, 0.5], n: 160, gain: 0.16 },
    ],
  },
  {
    // 托勒密星团 M7：17h53m51s −34°47′34″，980 光年，视径 80′（Wikipedia「Messier 7」，引 Kharchenko 等 2005 / NED）
    id: 'm7',
    zh: '托勒密星团 M7',
    en: 'Ptolemy Cluster (M7)',
    ra: [17, 53, 51.2],
    dec: [-34, 47, 34],
    ly: 980,
    pass: true,
    cluster: { n: 150, radius: 11.4, core: 3.2, age: 0.25, gain: 900 },
  },
  {
    // 礁湖星云 M8：18h03m37s −24°23′12″，4,100 光年，90′×40′，约 107×48 光年（Wikipedia「Lagoon Nebula」，引 Arias 等 2006）
    id: 'm8',
    zh: '礁湖星云 M8',
    en: 'Lagoon Nebula (M8)',
    ra: [18, 3, 37],
    dec: [-24, 23, 12],
    ly: 4100,
    pass: true,
    lobes: [
      { kind: 'emit', r: [54, 24, 26], rot: 0.42, color: HA, n: 620, gain: 1.0, band: 7 },
      { kind: 'emit', off: [-14, 2, -3], r: [16, 11, 11], rot: 0.42, color: HA_DEEP, n: 220, gain: 0.8 },
      // 偏西的亮核（沙漏星云一带），偏白偏黄
      { kind: 'emit', off: [-17, 1, -2], r: [5, 4, 4], color: CORE, n: 70, gain: 1.5 },
      { kind: 'dust', off: [2, -1, -6], r: [44, 4, 8], rot: 0.42, color: DUST, n: 150, gain: 0.5 },
    ],
    // 星云东半边的年轻星团 NGC 6530
    cluster: { n: 60, radius: 7, core: 2, age: 0, gain: 400 },
  },
  {
    // 三叶星云 M20：18h02m23s −23°01′48″，4,100 光年（Kuhn 等 2019，Gaia），视径 28′，约 33 光年（Wikipedia「Trifid Nebula」）
    id: 'm20',
    zh: '三叶星云 M20',
    en: 'Trifid Nebula (M20)',
    ra: [18, 2, 23],
    dec: [-23, 1, 48],
    ly: 4100,
    pass: true,
    lobes: [
      { kind: 'emit', r: [16, 16, 14], rot: 0.3, color: HA, n: 460, gain: 1.05, lanes: 3 },
      // 北边的蓝色反射星云
      { kind: 'refl', off: [3, 21, 2], r: [15, 11, 12], color: BLUE, n: 300, gain: 0.85 },
      { kind: 'dust', r: [15, 15, 5], rot: 0.3, color: DUST, n: 80, gain: 0.45, lanes: 3 },
    ],
    cluster: { n: 8, radius: 1.6, core: 0.5, age: 0, gain: 600 },
  },
  {
    // 球状星团 M4：16h23m35s −26°31′33″，6,030 光年（Baumgardt 等 2021），视径 26′，约 46 光年（Wikipedia「Messier 4」）
    id: 'm4',
    zh: '球状星团 M4',
    en: 'Globular cluster M4',
    ra: [16, 23, 35.2],
    dec: [-26, 31, 33],
    ly: 6030,
    pass: false,
    cluster: { n: 2600, radius: 23, core: 2.0, age: 1, gain: 150 },
  },
];

/** 天体中心在「光年、太阳为原点、银河坐标轴」里的位置 */
export function objectPosLy(ra: [number, number, number], dec: [number, number, number], ly: number): Vec3 {
  const [l, b] = equatorialToGalactic(ra, dec);
  const d = galacticDir(l, b);
  return [d[0] * ly, d[1] * ly, d[2] * ly];
}

/** 本地坐标的三个轴（银河坐标里的单位向量）：x 朝银经增加，y 朝银纬增加，z 背离太阳 */
export function skyFrame(pos: Vec3): [Vec3, Vec3, Vec3] {
  const n = Math.hypot(pos[0], pos[1], pos[2]) || 1;
  const z: Vec3 = [pos[0] / n, pos[1] / n, pos[2] / n];
  const north = galacticDir(0, 90);
  // x = north × z（朝银经增加），y = z × x
  let x: Vec3 = [north[1] * z[2] - north[2] * z[1], north[2] * z[0] - north[0] * z[2], north[0] * z[1] - north[1] * z[0]];
  const xn = Math.hypot(x[0], x[1], x[2]) || 1;
  x = [x[0] / xn, x[1] / xn, x[2] / xn];
  const y: Vec3 = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  return [x, y, z];
}

/** 路径要掠过的天体中心（光年），供 deepPath 算「靠近时慢下来」 */
export const PASS_TARGETS_LY: readonly { id: NebulaId; pos: Vec3 }[] = DEEP_OBJECTS.filter((o) => o.pass).map((o) => ({ id: o.id, pos: objectPosLy(o.ra, o.dec, o.ly) }));
