/**
 * 真实比例耶路撒冷（D-355 数据线）共用锚点与取值。四个时代见 realCityPlanFirstTemple.ts / realCityPlanSecondTemple.ts，汇总在 realCityPlans.ts。契约见 ./realCityTypes.ts。
 *
 * 取值约定（详见 docs/DECISIONS.md D-355「数据来源与取值」）：
 * - 坐标 [经度, 纬度] WGS84；以真实地物定锚：磐石（圆顶清真寺下）35.23546/31.77801、基训泉 35.23655/31.77325、
 *   西罗亚池（2004 年 Reich & Shukron 发掘的第二圣殿池）35.23545/31.76995、大卫塔（法撒勒塔底座）35.22845/31.77625、
 *   圣墓教堂（各各他）35.22960/31.77845、毕士大池（圣安妮堂）35.23600/31.78140。
 * - 希律圣殿山四角按现存围墙实测长度（西约 485、东约 470、北约 315、南约 280 米）推出；
 *   希律以前的圣殿院取 Ritmeyer 的 500 肘见方平台（约 260 米见方，《密西拿·米多》2:1）。
 * - 1 肘取 0.525 米（Ritmeyer 采用的「长肘/王肘」，结 40:5、代下 3:3「古时的尺寸」）。
 * - 建筑 size = [宽, 深, 高]：未旋转时宽沿东西、深沿南北；rotDeg 是「深」轴（长轴）的方位角，
 *   所以坐西朝东的圣殿 rotDeg = 90、深 = 东西长。
 * - 城外的地标标 outsideWalls（基训泉、各各他、毕士大池等），校验脚本据此放行。
 * 只放数据，不依赖 engine；体积较大，引擎请异步 import。
 */

import type { LonLat, RealCityWallLine } from './realCityTypes';

/** 1 肘（米），Ritmeyer 取值 */
export const CUBIT_M = 0.525;
export const cu = (n: number) => Math.round(n * CUBIT_M * 100) / 100;

// ───────── 共用锚点 ─────────
export const ROCK: LonLat = [35.23546, 31.77801];
export const GIHON: LonLat = [35.23655, 31.77325];

/** 希律圣殿山梯形平台（西南、东南、东北、西北） */
export const HEROD_MOUNT: LonLat[] = [
  [35.23447, 31.7759],
  [35.23741, 31.77616],
  [35.23724, 31.7804],
  [35.23393, 31.78025],
  [35.23447, 31.7759],
];

/** 希律以前的 500 肘见方圣殿院（Ritmeyer） */
export const SQUARE_MOUNT: LonLat[] = [
  [35.23455, 31.77715],
  [35.23725, 31.77715],
  [35.23725, 31.7795],
  [35.23455, 31.7795],
  [35.23455, 31.77715],
];

export const SQUARE_SRC = '王上 6–8；代下 3:1（摩利亚山）；Ritmeyer《The Quest》(2006) 500 肘见方平台（东墙弯折与北侧台阶实测）；《密西拿·米多》2:1';

export function squareCourtWall(id: string, certainty: RealCityWallLine['certainty']): RealCityWallLine {
  return {
    id,
    name: '圣殿院围墙（500 肘见方）',
    line: SQUARE_MOUNT,
    height: 6,
    thickness: 2.5,
    sourceRef: SQUARE_SRC,
    certainty,
    note: '两说：Ritmeyer 认为方形平台始自所罗门、希西家时扩建；也有学者认为方形平台是波斯/哈斯摩尼时代的。',
  };
}

/** 大卫城西侧（推罗坡谷一侧）旧墙走向，所罗门—希西家通用 */
export const COD_WEST: LonLat[] = [
  [35.2353, 31.77],
  [35.235, 31.7705],
  [35.23485, 31.7715],
  [35.2348, 31.7728],
  [35.23485, 31.774],
  [35.2349, 31.7752],
  [35.2347, 31.7762],
  [35.23455, 31.77715],
];
