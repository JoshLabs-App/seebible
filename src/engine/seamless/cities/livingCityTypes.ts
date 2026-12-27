/**
 * 活主城蓝图唯一强类型真源（AoE2 决定版五层精装 + 四道反审门禁公共契约）
 * - 每个建筑、人群、墙体必须声明：eraPhases、sourceRef、certainty、facingDeg 与 3D footprint；
 * - 供运行时渲染（realJerusalem/ 新城、villages/ 村落）与静态防穿模/神学门禁（scripts/check-cities.mjs）共同消费。
 */

export type CityEraPhase = 'first_temple' | 'second_temple';

export type CertaintyGrade = '考古确凿' | '主流拟定' | '两说并陈';

export interface CityFootprintBox {
  id: string;
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
  eraPhases?: CityEraPhase[];
}

export interface CityPassableZone {
  id: string;
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

export interface CityGlbStructureSpec {
  id: string;
  name: string;
  url: string;
  fallbackSpriteUrl?: string;
  fallbackSize?: [number, number];
  eraPhases: CityEraPhase[];
  sourceRef: string;
  certainty: CertaintyGrade;
  /** 真实世界正门水平朝向角：0=南(+Z), 90=东(+X), 180=北(-Z), 270=西(-X) */
  facingDeg: number;
  pos: [number, number, number];
  targetHeight: number;
  rotY: number;
  footprint: CityFootprintBox;
}

export interface CitySpriteStructureSpec {
  id: string;
  name: string;
  url: string;
  eraPhases: CityEraPhase[];
  sourceRef: string;
  certainty: CertaintyGrade;
  facingDeg: number;
  width: number;
  height: number;
  pos: [number, number, number];
  shadowWidth: number;
  shadowDepth: number;
  footprint?: CityFootprintBox;
}

export type JudeanBuilding3DKind =
  | 'stone_house'
  | 'courtyard_villa'
  | 'market_stalls'
  | 'watchtower'
  | 'stone_pool';

export interface CityBuilding3DSpec {
  id: string;
  name: string;
  kind: JudeanBuilding3DKind;
  eraPhases: CityEraPhase[];
  sourceRef: string;
  certainty: CertaintyGrade;
  facingDeg: number;
  pos: [number, number, number];
  w: number;
  h: number;
  d: number;
  rotY: number;
  footprint: CityFootprintBox;
}

export interface CityWallBoxSpec {
  id: string;
  w: number;
  h: number;
  d: number;
  x: number;
  y: number;
  z: number;
  tone: 'stoneLight' | 'stoneShade' | 'mudbrick';
  role: 'platform' | 'wall' | 'tower' | 'stair' | 'merlon';
  eraPhases?: CityEraPhase[];
}

export type CityWaypoint = [number, number, number];

export interface CityCrowdSpec {
  id: string;
  name: string;
  url: string;
  /** D-355 同一条街混编的其他 5×4 步态图集（男/女/老人/牧人/工匠……），按成员确定性抽取 */
  mix?: string[];
  /** D-358 真实比例城：街宽（单位），结伴小组按街宽左右错开；不填 = 走在折线正中 */
  laneWidth?: number;
  /** 驻足圈：折线是一圈逆时针环，成员一直站着、面朝圈心（像围着说话）；卫兵面朝圈外 */
  gather?: boolean;
  dirCols: number;
  /** 纵向步态序列帧行数（默认 1；4 表示 4 帧完整迈步循环） */
  animRows?: number;
  /** 每走多少场景米切换一帧步态（路程驱动，脚掌与移速 1:1 咬合零滑步） */
  strideMetersPerFrame?: number;
  count: number;
  height: number;
  aspect: number;
  speed: number;
  eraPhases: CityEraPhase[];
  attireEra: 'iron_age_israel' | 'old_testament_civilian' | 'desert_caravan' | 'livestock';
  sourceRef: string;
  allowBounce: boolean;
  grazeMode?: boolean;
  shadowRadius: number;
  waypoints: CityWaypoint[];
}

/** 立体植物类型：palm 仅允许用于海拔 <100m 约旦河谷/死海低地绿洲，严禁用于耶路撒冷与犹大山地 */
export type JudeanFoliageKind = 'olive' | 'cypress' | 'fig' | 'scrub' | 'palm';

export interface CityFoliageSpec {
  id: string;
  kind: JudeanFoliageKind;
  pos: [number, number, number];
  height: number;
  shadowRadius: number;
}

export interface LivingCityBlueprint {
  cityId: string;
  name: string;
  lat: number;
  lon: number;
  groundPadSize: [number, number];
  groundPadOffset: [number, number];
  pavingPads: Array<{
    id: string;
    w: number;
    d: number;
    x: number;
    y: number;
    z: number;
    repeatX: number;
    repeatZ: number;
  }>;
  wallBoxes: CityWallBoxSpec[];
  passableZones: CityPassableZone[];
  glbStructures: CityGlbStructureSpec[];
  buildings3d?: CityBuilding3DSpec[];
  spriteStructures: CitySpriteStructureSpec[];
  crowds: CityCrowdSpec[];
  foliage: CityFoliageSpec[];
  smokeEmitters: Array<{
    id: string;
    eraPhases: CityEraPhase[];
    sourceRef: string;
    origin: [number, number, number];
    riseHeight: number;
    count: number;
  }>;
  banners: Array<{
    id: string;
    eraPhases: CityEraPhase[];
    pos: [number, number, number];
    poleHeight: number;
  }>;
}
