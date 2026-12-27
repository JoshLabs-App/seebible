/**
 * 真实比例城的人群规格（纯数据零 three 依赖，check:cities 直接加载核对成员规划）：
 * 沿街往返行人（按时代定密度）、主街驼队、城门 / 主街驻足人群与城门卫兵。
 */
import type { RealJerusalemEra } from '../../../../data/jerusalem/realCityTypes';
import type { CityCrowdSpec, CityWaypoint } from '../livingCityTypes';
import { deriveIdleSpots, deriveWalkRoutes, type CityLayout } from './cityLayout';

export const PERSON_HEIGHT = 6.6;

const S = (n: string) => `/sprites/crowd/${n}_8dir.webp`;
/** 混编表：主图集 40%，其余在 mix 里均分（重复一项 = 加权） */
const OT_MIX = [S('ot_woman_1'), S('ot_woman_1'), S('ot_elder'), S('shepherd')];
const NT_MIX = [S('ot_woman_1'), S('ot_woman_1'), S('ot_elder'), S('greco_roman_citizen'), S('galilee_fisherman')];

const BASE = {
  dirCols: 5,
  animRows: 4,
  strideMetersPerFrame: 0.9,
  aspect: 1.0,
  eraPhases: ['first_temple', 'second_temple'],
  allowBounce: false,
  shadowRadius: 1.2,
} satisfies Partial<CityCrowdSpec>;

function ring(x: number, z: number, r: number): CityWaypoint[] {
  const pts: CityWaypoint[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    pts.push([x + Math.cos(a) * r, 0, z + Math.sin(a) * r]);
  }
  return pts;
}

export function planCityPeople(layout: CityLayout, era: RealJerusalemEra): CityCrowdSpec[] {
  const mix = era === 'herod' ? NT_MIX : OT_MIX;
  const sourceRef = era === 'herod' ? '徒 2:5；路 2:41（各国虔诚人与过节的人上耶路撒冷）' : '诗 122:1–4（众民上耶路撒冷登耶和华的山）';
  // 人口密度随时代：全城熙攘生动（希律最密，所罗门/希西家充盈，尼希米适中）
  const density = era === 'herod' ? 1 / 4.2 : era === 'nehemiah' ? 1 / 12 : 1 / 5.2;
  const specs: CityCrowdSpec[] = [];

  for (const r of deriveWalkRoutes(layout)) {
    let len = 0;
    for (let i = 1; i < r.points.length; i++) len += Math.hypot(r.points[i][0] - r.points[i - 1][0], r.points[i][1] - r.points[i - 1][1]);
    if (len < 1) continue;
    const waypoints: CityWaypoint[] = r.points.map(([x, z]) => [x, 0, z]);
    const n = Math.max(4, Math.round(len * density));
    specs.push({
      ...BASE,
      id: `real_${era}_${r.streetId}`,
      name: `real-jlm-${r.streetId}`,
      url: S('ot_man_1'),
      mix,
      count: n,
      height: PERSON_HEIGHT,
      speed: 1.5,
      attireEra: 'old_testament_civilian',
      sourceRef,
      laneWidth: r.width,
      waypoints,
    });
    // 主街上商队驼队（约 8%）
    if (layout.streets.find((s) => s.id === r.streetId)?.kind === 'main') {
      specs.push({
        ...BASE,
        id: `real_${era}_${r.streetId}_camels`,
        name: `real-jlm-${r.streetId}-camels`,
        url: S('camel'),
        count: Math.max(2, Math.round(n * 0.08)),
        height: PERSON_HEIGHT * 1.25,
        speed: 1.25,
        attireEra: 'desert_caravan',
        sourceRef: '王上 10:2（商队驼载货物进出耶路撒冷）',
        shadowRadius: 1.6,
        waypoints,
      });
    }
  }

  for (const s of deriveIdleSpots(layout)) {
    specs.push({
      ...BASE,
      id: `real_${era}_idle_${s.kind}_${Math.round(s.x)}_${Math.round(s.z)}`,
      name: `real-jlm-idle-${s.kind}`,
      url: S('ot_man_1'),
      mix,
      count: s.kind === 'gate' ? 8 : 14,
      height: PERSON_HEIGHT,
      speed: 0,
      attireEra: 'old_testament_civilian',
      sourceRef: '尼 8:1（众民聚集在水门前的宽阔处）',
      gather: true,
      waypoints: ring(s.x, s.z, Math.max(1.6, s.radius * 0.55)),
    });
    if (s.kind === 'gate') {
      specs.push({
        ...BASE,
        id: `real_${era}_guard_${Math.round(s.x)}_${Math.round(s.z)}`,
        name: 'real-jlm-gate-guards',
        url: S('israel_warrior'),
        count: 2,
        height: PERSON_HEIGHT,
        speed: 0,
        attireEra: 'iron_age_israel',
        sourceRef: '尼 7:3（派耶路撒冷居民各按班次看守城门）',
        gather: true,
        waypoints: ring(s.x, s.z, s.radius),
      });
    }
  }

  return specs;
}
