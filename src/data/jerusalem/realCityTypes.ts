/**
 * 真实比例耶路撒冷（D-355）数据契约：数据线（realCityPlans.ts）与引擎线（engine/seamless/cities/realJerusalem/）共用的唯一类型。
 * - 坐标一律 [经度, 纬度]（WGS84），长度一律真实米；高程不写，运行时贴 DEM。
 * - 每条都带出处与确定度；拿不准的写「两说并陈」并在 note 里写两说。
 */

export type RealJerusalemEra = 'solomon' | 'hezekiah' | 'nehemiah' | 'herod';

export type RealCertainty = '考古确凿' | '主流拟定' | '两说并陈';

export type LonLat = [number, number];

export interface RealCityGate {
  id: string;
  name: string;
  at: LonLat;
  sourceRef: string;
  certainty: RealCertainty;
}

export interface RealCityWallLine {
  id: string;
  name: string;
  /** 折线；外城墙闭环时首尾相同 */
  line: LonLat[];
  /** 墙高、墙厚（米） */
  height: number;
  thickness: number;
  towerEveryMeters?: number;
  sourceRef: string;
  certainty: RealCertainty;
  note?: string;
}

export type RealQuarterKind = 'dwelling' | 'elite' | 'market' | 'craft' | 'royal' | 'open';

export interface RealCityQuarter {
  id: string;
  name: string;
  polygon: LonLat[];
  kind: RealQuarterKind;
  /** 每公顷房屋数（古代近东城市常见 25–60） */
  housesPerHa: number;
  sourceRef: string;
  certainty: RealCertainty;
}

export interface RealCityStreet {
  id: string;
  name: string;
  line: LonLat[];
  /** 街宽（米） */
  width: number;
  kind: 'main' | 'lane' | 'stair' | 'road';
  sourceRef?: string;
}

export type RealMonumentKind =
  | 'temple_house'
  | 'temple_platform'
  | 'palace'
  | 'fortress'
  | 'tower'
  | 'pool'
  | 'spring'
  | 'altar'
  | 'colonnade'
  | 'theatre'
  | 'tomb'
  | 'market_hall'
  | 'other';

export interface RealCityMonument {
  id: string;
  name: string;
  kind: RealMonumentKind;
  /** 中心点 */
  at: LonLat;
  /** 长轴方位角（度，0=正北，顺时针） */
  rotDeg: number;
  /** 宽（东西向，未旋转时）、深（南北向）、高，米 */
  size: [number, number, number];
  /** 不规则占地（如希律圣殿山梯形平台）时给多边形，优先于 size 的宽深 */
  polygon?: LonLat[];
  sourceRef: string;
  certainty: RealCertainty;
  note?: string;
  /** 明确在外城墙之外（如基训泉、各各他、耶稣时代的毕士大池）；校验脚本据此放行（数据线 2026-12-08 新增可选字段） */
  outsideWalls?: boolean;
  /** 圣殿建成前就有（如大石结构 / 大卫宫，撒下 5:11）：圣殿状态 none 时不随所罗门王宫区一起去掉（D-390） */
  predatesTemple?: boolean;
}

/** 城墙外观（D-377 视觉标准）：塔楼、垛口、门楼尺寸，米。不给时用引擎默认值。 */
export interface RealWallStyle {
  towerSizeM: number;
  /** 塔顶高出墙身 */
  towerRiseM: number;
  merlonHeightM: number;
  merlonWidthM: number;
  gateTowerSizeM: number;
  gateTowerRiseM: number;
  /** 这些折线（闭环）附近的墙段按参考照片是平墙（如圣殿山围墙）：不出塔楼、垛口、门楼双塔 */
  plainNear?: LonLat[];
  plainWithinM?: number;
  /** 标准出处，如 visualSpecs/herod_walls.json */
  specRef: string;
}

export interface RealCityEraPlan {
  era: RealJerusalemEra;
  label: string;
  /** 例：「约前 960 年 · 所罗门建殿」 */
  yearLabel: string;
  /** 城墙内面积（公顷）与人口估计区间 */
  areaHa: number;
  population: [number, number];
  /** 外城墙闭环 */
  outerWall: RealCityWallLine;
  innerWalls: RealCityWallLine[];
  gates: RealCityGate[];
  quarters: RealCityQuarter[];
  streets: RealCityStreet[];
  monuments: RealCityMonument[];
  wallStyle?: RealWallStyle;
  /** 参考文献（考古报告、地图集） */
  sources: string[];
}
