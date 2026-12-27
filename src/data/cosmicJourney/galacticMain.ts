/**
 * 主场景包要用的银河坐标数字（事项 216 第四轮，D-574）。由 scripts/gen-cosmic-path-table.mjs 从 galactic.ts 算出，不要手改。
 * 主场景包（BibleWorldScene）只引这个文件；换算公式在 galactic.ts，随飞行包按需下载。单测核对两边一致。
 */

type V3 = [number, number, number];

/** 宇宙网：1 网格单位 = 这么多银河单位；这么多网格单位以内不放别的星系 */
export const WEB_UNIT = 60;
export const WEB_LOCAL_HOLE = 48;
/** 银河坐标转到太阳系世界的转角（四元数 x, y, z, w）：银河面与黄道面 60.2 度，银心在黄道面下 5.5 度 */
export const GAL_TILT: [number, number, number, number] = [0.85347718, 0.36340197, -0.14164636, 0.34561833];
/** 银河全景镜头的位置、离开银河飞向仙女座的方向、沿这条线到仙女座旁的距离 */
export const PANORAMA_POS: V3 = [-43.03099, 38.53982, 22.51702];
export const EXIT_DIR: V3 = [0.7869042, 0.4603461, -0.4109298];
export const ANDROMEDA_ALONG = 1645.4216;
/** 本星系群四个星系：位置（银河单位）与盘面法线 */
export const LOCAL_GROUP_PLACED: readonly { id: 'andromeda' | 'triangulum' | 'lmc' | 'smc'; radius: number; pos: V3; normal: V3 }[] = [
  { id: 'andromeda', radius: 50, pos: [1366.818, 606.6134, -715.2209], normal: [-0.500261, 0.823434, 0.267762] },
  { id: 'triangulum', radius: 19, pos: [1472.12, 922.0087, -401.6037], normal: [-0.888237, 0.385423, 0.249968] },
  { id: 'lmc', radius: 9, pos: [-43.97624, 57.72633, 75.5327], normal: [0.657486, 0.0368181, -0.752567] },
  { id: 'smc', radius: 5.6, pos: [-68.62626, 91.00194, 50.07724], normal: [0.894736, 0.0116934, -0.446443] },
];
