/**
 * 城郊 / 村落结构化规格的共用类型（原 jerusalemSuburbsSpec.ts 的类型部分；耶路撒冷 22 倍沙盘数据已随 D-358 删除）。
 * 消费方：villages/*（村落生成与建筑）、cities/judeanSuburbs3d.ts、cities/aoeTerrainCanvas.ts。
 */

export type SuburbanStructureKind =
  | 'village_house'
  | 'courtyard_farm'
  | 'gate_market'
  | 'vineyard_tower'
  | 'terrace_wall'
  | 'threshing_floor'
  | 'stone_well'
  | 'garden_pool'
  | 'kidron_bridge'
  | 'casemate_wall'
  | 'city_gatehouse'
  | 'egypt_pylon'
  | 'egypt_granary'
  | 'ziggurat_terrace'
  | 'roman_villa'
  | 'roman_agora'
  | 'corner_watchtower'
  | 'synagogue_hall'
  | 'harbor_pier';

export interface SuburbanRoadSpec {
  id: string;
  width: number;
  hasCurb: boolean;
  points: ReadonlyArray<readonly [number, number]>;
}

export interface SuburbanStructureSpec {
  id: string;
  kind: SuburbanStructureKind;
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  sourceRef: string;
}

export interface SuburbanHearthSmokeSpec {
  id: string;
  x: number;
  z: number;
  roofOffsetY: number;
}
