#!/usr/bin/env node
// 宇宙之旅（事项 216 第四轮，D-574）：把两样东西预先算好写成源码，改了 deepPath.ts / galactic.ts 之后重跑：
//   node scripts/gen-cosmic-path-table.mjs
// 1. src/data/cosmicJourney/pathDistanceTable.ts：深空路径上「离太阳多远」的表。界面读数只查这张表，
//    不引入路径与星表的代码，这样首屏不多一个文件。
// 2. src/data/cosmicJourney/galacticMain.ts：主场景包要用的那几十个数（本星系群的位置与盘面朝向、银河面的倾角、
//    全景点与出口方向）。主场景包只引这个文件，换算公式留在按需下载的飞行包里，省主场景包的体积。
// 单测（tests/cosmic-journey.test.mjs）会核对表与路径一致，忘了重跑会被拦下。
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadSrc } from '../tests/_load.mjs';

const path = await loadSrc('src/data/cosmicJourney/deepPath.ts');
const START = 2.45;
const END = 4.25;
const STEP = 0.005;
const count = Math.round((END - START) / STEP) + 1;
const values = [];
for (let i = 0; i < count; i++) values.push(Number(Math.log(path.pathSunDistanceLy(START + i * STEP)).toFixed(4)));
const rows = [];
for (let i = 0; i < values.length; i += 12) rows.push(`  ${values.slice(i, i + 12).join(', ')},`);
const facts = path.DEEP_PATH_FACTS;
const passLevel = (id) => Number(facts.passes.find((p) => p.id === id).level.toFixed(4));
const out = `/**
 * 深空路径上「离太阳多远」的查表版本（事项 216 第四轮，D-574）。由 scripts/gen-cosmic-path-table.mjs 生成，不要手改。
 * 界面读数只引这个文件，不引 deepPath.ts（它带着路径解算和星表），首屏因此不多一个文件。
 * 表里是每 ${STEP} 层级一个「光年数的自然对数」，层级 ${START} 到 ${END}；中间用三次曲线内插，数字和速度读数都连续。
 */

export const PATH_TABLE_START = ${START};
export const PATH_TABLE_END = ${END};
export const PATH_TABLE_STEP = ${STEP};

/** 掠过心宿二、穿过人马臂时的层级（与 deepPath.ts 的 DEEP_PATH_FACTS 一致，单测核对） */
export const PATH_ANTARES_LEVEL = ${Number(facts.antaresLevel.toFixed(4))};
export const PATH_ARM_LEVEL = ${Number(facts.armLevel.toFixed(4))};
/** 第五轮（D-582）：擦过蛇夫座 ρ 云、托勒密星团 M7、从礁湖 M8 与三叶 M20 之间穿过时的层级 */
export const PATH_RHO_OPH_LEVEL = ${passLevel('rhoOph')};
export const PATH_M7_LEVEL = ${passLevel('m7')};
export const PATH_NEBULAE_LEVEL = ${passLevel('m8')};

const LN_LY: readonly number[] = [
${rows.join('\n')}
];

/** 层级对应的离太阳距离（光年）；范围外按两端取值 */
export function tableSunDistanceLy(level: number): number {
  const last = LN_LY.length - 1;
  const x = Math.min(last, Math.max(0, (level - PATH_TABLE_START) / PATH_TABLE_STEP));
  const i = Math.min(last - 1, Math.floor(x));
  const t = x - i;
  const p0 = LN_LY[Math.max(0, i - 1)];
  const p1 = LN_LY[i];
  const p2 = LN_LY[i + 1];
  const p3 = LN_LY[Math.min(last, i + 2)];
  // 相邻差分当切线的三次内插；切线不超过相邻两段里较小那段的三倍，保证不回退
  const d1 = p2 - p1;
  const m1 = Math.min((p2 - p0) / 2, 3 * Math.min(p1 - p0 || d1, d1));
  const m2 = Math.min((p3 - p1) / 2, 3 * Math.min(d1, p3 - p2 || d1));
  const t2 = t * t;
  const t3 = t2 * t;
  return Math.exp((2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2 + (t3 - t2) * m2);
}
`;
writeFileSync(fileURLToPath(new URL('../src/data/cosmicJourney/pathDistanceTable.ts', import.meta.url)), out);
console.log(`已写 pathDistanceTable.ts（${count} 个点）`);

const gal = await loadSrc('src/data/cosmicJourney/galactic.ts');
const num = (v, digits = 7) => Number(v.toPrecision(digits));
const vec = (v, digits) => `[${v.map((x) => num(x, digits)).join(', ')}]`;
const groupRows = gal.LOCAL_GROUP_PLACES.map((place) => {
  const pos = gal.galacticPos(place.l, place.b, place.ly);
  return `  { id: '${place.id}', radius: ${place.radius}, pos: ${vec(pos)}, normal: ${vec(gal.galaxyNormal(pos, place.incl), 6)} },`;
});
const mainOut = `/**
 * 主场景包要用的银河坐标数字（事项 216 第四轮，D-574）。由 scripts/gen-cosmic-path-table.mjs 从 galactic.ts 算出，不要手改。
 * 主场景包（BibleWorldScene）只引这个文件；换算公式在 galactic.ts，随飞行包按需下载。单测核对两边一致。
 */

type V3 = [number, number, number];

/** 宇宙网：1 网格单位 = 这么多银河单位；这么多网格单位以内不放别的星系 */
export const WEB_UNIT = ${gal.WEB_UNIT};
export const WEB_LOCAL_HOLE = ${gal.WEB_LOCAL_HOLE};
/** 银河坐标转到太阳系世界的转角（四元数 x, y, z, w）：银河面与黄道面 60.2 度，银心在黄道面下 5.5 度 */
export const GAL_TILT: [number, number, number, number] = ${vec(gal.galacticTiltQuat(gal.GALACTIC_CENTER_THETA), 8)};
/** 银河全景镜头的位置、离开银河飞向仙女座的方向、沿这条线到仙女座旁的距离 */
export const PANORAMA_POS: V3 = ${vec(gal.PANORAMA_POS)};
export const EXIT_DIR: V3 = ${vec(gal.EXIT_DIR, 7)};
export const ANDROMEDA_ALONG = ${num(gal.ANDROMEDA_ALONG, 8)};
/** 本星系群四个星系：位置（银河单位）与盘面法线 */
export const LOCAL_GROUP_PLACED: readonly { id: 'andromeda' | 'triangulum' | 'lmc' | 'smc'; radius: number; pos: V3; normal: V3 }[] = [
${groupRows.join('\n')}
];
`;
writeFileSync(fileURLToPath(new URL('../src/data/cosmicJourney/galacticMain.ts', import.meta.url)), mainOut);
console.log('已写 galacticMain.ts');
