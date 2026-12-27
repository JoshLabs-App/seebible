/**
 * 真实比例耶路撒冷四个时代的平面数据汇总（D-355 数据线）。契约 ./realCityTypes.ts，取值约定 ./realCityShared.ts。
 * 只放数据，不依赖 engine；体积较大，引擎请异步 import。
 */

import type { LonLat, RealCityEraPlan, RealJerusalemEra } from './realCityTypes';
import { ROCK } from './realCityShared';
import { HEZEKIAH, SOLOMON } from './realCityPlanFirstTemple';
import { HEROD, NEHEMIAH } from './realCityPlanSecondTemple';

export { CUBIT_M } from './realCityShared';

export const REAL_JERUSALEM_PLANS: Record<RealJerusalemEra, RealCityEraPlan> = {
  solomon: SOLOMON,
  hezekiah: HEZEKIAH,
  nehemiah: NEHEMIAH,
  herod: HEROD,
};

/** 磐石（至圣所位置），供引擎对齐 */
export const REAL_JERUSALEM_ROCK: LonLat = ROCK;
