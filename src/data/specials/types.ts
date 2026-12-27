import type { SfIconName } from '../sfIconNames';

/** 八套圣经电影情绪色板宪法（全部映射到 tokens.css 变量） */
export type SpecialMoodId =
  | 'primeval_dawn'
  | 'eden_morning'
  | 'deluge_slate'
  | 'exodus_amber_night'
  | 'wilderness_ochre'
  | 'carmel_ember'
  | 'galilee_mist'
  | 'patmos_gold';

/** 五拍电影叙事结构 */
export type SpecialBeatPhase = 'setting' | 'omen' | 'miracle' | 'passage' | 'aftermath';

/** 地形母版类型 */
export type SpecialTerrainProfile = 'basin_valley' | 'redsea_gulf' | 'galilee_basin';

/** 单指核心奇观触控类型 */
export type SpecialGestureKind = 'hold_rain' | 'part_sea' | 'calm_storm' | 'orbit_witness';

/** 神学与场景禁止元素标签（absenceGuard 硬约束） */
export type SpecialAbsenceTag =
  | 'land'
  | 'rainbow'
  | 'sun'
  | 'dry_path'
  | 'water_walls'
  | 'chariots_in_sea'
  | 'storm_waves'
  | 'calm_mirror'
  | 'deity_portrait';

export type SpecialEntityPlacementMode = 'ground' | 'float' | 'air';

export interface SpecialWorldTargets {
  /** 昼夜天光时间（0..24：6 晨曦，12 正午，18 黄昏，22 星夜） */
  celestialHour: number;
  /** 水位高度（米，相对基准海面；大洪水可升至淹没低山） */
  waterLevel: number;
  /** 风暴波浪剧烈度 (0..1) */
  stormIntensity: number;
  /** 降雨粒子强度 (0..1) */
  rainIntensity: number;
  /** 雷电偶发强度 (0..1) */
  lightningIntensity: number;
  /** 过红海通道分开度 (0..1)：0 为完整海面，1 为中露干地+左右立起水墙 */
  seaParting: number;
  /** 晨雾/水汽强度 (0..1) */
  mistDensity: number;
  /** 彩虹弧显现强度 (0..1) */
  rainbowVisibility: number;
  /** 云柱强度 (0..1) */
  cloudPillar: number;
  /** 火柱强度 (0..1) */
  firePillar: number;
  /** 神圣天光柱强度 (0..1) */
  holyBeam: number;
  /** 星空与明月显现度 (0..1) */
  starsVisibility: number;
}

export interface SpecialCameraPreset {
  azimuth: number;
  elevation: number;
  distance: number;
  target: [number, number, number];
}

export interface SpecialActSpec {
  index: number;
  id: string;
  phase: SpecialBeatPhase;
  phaseLabel: string;
  shortLabel: string;
  title: string;
  fromVerse: number;
  toVerse: number;
  /** 可选跨章经文标签（例如 "创 8:16–9:13"） */
  verseLabel?: string;
  mood: SpecialMoodId;
  decreeQuote: string;
  captionSummary: string;
  gestureKind: SpecialGestureKind;
  gestureLabel: string;
  gestureHint: string;
  /** 当开启奇观交互时，进度从 0->1 驱动的目标覆盖值 */
  interactiveDelta?: Partial<SpecialWorldTargets>;
  /** 本幕神学与画面禁忌清单：不得出现的要素 */
  absenceGuard: SpecialAbsenceTag[];
  /** 本幕视觉自检断言说明 */
  visualAssertions: string[];
  /** 核心焦点实体 ID（用于遮挡检测与手机安全区构图体检） */
  focusTargets: string[];
  /** 可选关键点（世界坐标，供无实体奇观如水墙通道做聚焦校验） */
  focusPoints?: Array<{ id: string; position: [number, number, number]; radius: number }>;
  world: SpecialWorldTargets;
  camera: SpecialCameraPreset;
}

export interface SpecialModelAssetSpec {
  id: string;
  url: string;
  label: string;
  placement: SpecialEntityPlacementMode;
  scale: number;
  /** 模型本地正前方单位向量（例如 [1, 0, 0] 表示 +X 车头/船首） */
  localForward?: [number, number, number];
  /** 有 chaseFrom 移动轨迹时是否自动对齐航向（默认 true） */
  autoAlignHeading?: boolean;
  /** 替换为完整封闭三层平顶方舟（避免剖面模型在远景呈现裂口） */
  replaceCutawayArk?: boolean;
  /** 为古代战车自动在前轭挂载双匹青铜铠甲战马 */
  attachHorses?: boolean;
  /** 默认站位（按幕索引覆写，未覆盖则沿用上一帧） */
  position: [number, number, number];
  rotationY?: number;
  /** 可选随幕次移动的位置曲线 */
  actPositions?: Record<
    number,
    {
      position: [number, number, number];
      rotationY?: number;
      visible?: boolean;
      chaseFrom?: [number, number, number];
      chaseSpeed?: number;
      dustTrail?: boolean;
    }
  >;
  visibleInActs: number[];
  /** 当某个 absenceGuard 命中时强制隐藏 */
  hiddenWhenAbsent?: SpecialAbsenceTag;
}

export interface SpecialDirectionalSheetSpec {
  url: string;
  cols: 5;
  /** 可选多行步态帧（5x4 图集填 4） */
  rows?: number;
  /** 每秒步态帧率（默认 5.2） */
  strideRate?: number;
}

export interface SpecialSpriteAssetSpec {
  id: string;
  url: string;
  label: string;
  height: number;
  placement: SpecialEntityPlacementMode;
  /** 站立甲板/地面抬高偏置（m），用于船载人物立于甲板而非浸没水面 */
  deckHeight?: number;
  /** 人物姿态：站立（默认）或横卧枕睡（船尾枕头睡觉等） */
  pose?: 'stand' | 'recline';
  /** AoE2 式 5 角度（0/45/90/135/180°）图集，供移动人物自动切面防倒跑 */
  directionalSheet?: SpecialDirectionalSheetSpec;
  position: [number, number, number];
  actPositions?: Record<
    number,
    {
      position: [number, number, number];
      visible?: boolean;
      chaseFrom?: [number, number, number];
      chaseSpeed?: number;
      deckHeight?: number;
      pose?: 'stand' | 'recline';
    }
  >;
  visibleInActs: number[];
  hiddenWhenAbsent?: SpecialAbsenceTag;
}

export type SpecialCrowdFormation = 'scatter' | 'column' | 'phalanx' | 'encampment';

export interface SpecialCrowdGroupSpec {
  id: string;
  url: string;
  label: string;
  count: number;
  height: number;
  placement: SpecialEntityPlacementMode;
  /** AoE2 式 5 角度（0/45/90/135/180°）图集，按视角实时切面+镜像达成 8 方向防倒跑 */
  directionalSheet?: SpecialDirectionalSheetSpec;
  center: [number, number, number];
  spreadX: number;
  spreadZ: number;
  formation?: SpecialCrowdFormation;
  flowSpeed?: number;
  torchGlow?: boolean;
  actCenters?: Record<
    number,
    {
      center: [number, number, number];
      spreadX?: number;
      spreadZ?: number;
      formation?: SpecialCrowdFormation;
      flowSpeed?: number;
      torchGlow?: boolean;
      chaseFrom?: [number, number, number];
      chaseSpeed?: number;
      dustTrail?: boolean;
      visible?: boolean;
    }
  >;
  visibleInActs: number[];
  hiddenWhenAbsent?: SpecialAbsenceTag;
}

export interface SpecialStudyNote {
  id: string;
  certainty: '经文直读' | '地理考古' | '神学结构';
  title: string;
  body: string;
  scriptureRef: string;
}

export interface SpecialScaleRules {
  waterBody?: 'ocean' | 'lake' | 'flood';
  minCrowdInstances?: number;
}

export interface SpecialMillionCrowdRiverActSpec {
  visible: boolean;
  mode: 'shore' | 'crossing';
  minX: number;
  maxX: number;
  centerZ?: number;
  halfWidthZ: number;
  flowSpeed: number;
  density: number;
  torchIntensity: number;
  dustIntensity: number;
}

export interface SpecialMillionCrowdRiverSpec {
  clusterSources: string[];
  /** 可选 5x4 步态源图列表，优先用于合成 4 帧动态集群卡 */
  animatedClusterSheets?: string[];
  /** 可选法老追兵 5x4 步态源图列表 */
  pursuerSources?: string[];
  /** 可选法老追兵集群卡实例数 */
  pursuerClusterCount?: number;
  clusterCount: number;
  acts: Record<number, SpecialMillionCrowdRiverActSpec>;
  /** 可选各幕法老追兵大军走廊配置 */
  pursuerActs?: Record<number, SpecialMillionCrowdRiverActSpec>;
}

export interface SpecialChapterSpec {
  id: string;
  bookId: string;
  chapter: number;
  chapterLabel: string;
  title: string;
  subtitle: string;
  era: string;
  icon: SfIconName;
  audioUrl: string;
  terrainProfile: SpecialTerrainProfile;
  scaleRules?: SpecialScaleRules;
  /** 可选：四层 GPU 驱动百万大军长河（中景集群卡 + 远景活体织锦 + 火把星河 + 低空薄雾） */
  millionCrowdRiver?: SpecialMillionCrowdRiverSpec;
  /** 神圣柱体锚点位置（云柱/火柱/光柱） */
  pillarAnchor?: [number, number, number];
  /** 可选按幕覆写神圣柱体锚点 */
  actPillarAnchors?: Record<number, [number, number, number]>;
  models: SpecialModelAssetSpec[];
  sprites: SpecialSpriteAssetSpec[];
  crowds: SpecialCrowdGroupSpec[];
  acts: SpecialActSpec[];
  studyNotes: SpecialStudyNote[];
}

export interface ProjectedFocusBox {
  id: string;
  visible: boolean;
  occluded: boolean;
  centerX: number;
  centerY: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  areaRatio: number;
  inSafeZone: boolean;
}

export interface ActAuditMetrics {
  actIndex: number;
  actId: string;
  title: string;
  fromVerse: number;
  toVerse: number;
  pass: boolean;
  errors: string[];
  maxGroundError: number;
  groundingPass: boolean;
  overlapPairs: Array<[string, string]>;
  overlapsPass: boolean;
  occlusionRate: number;
  occlusionPass: boolean;
  focusBoxes: ProjectedFocusBox[];
  compositionPass: boolean;
  absenceViolations: string[];
  absencePass: boolean;
  drawCalls: number;
  triangles: number;
  performancePass: boolean;
  viewportOverflowPx: number;
  viewportPass: boolean;
  headingViolations: string[];
  headingPass: boolean;
  topologyViolations: string[];
  topologyPass: boolean;
  scaleHorizonViolations: string[];
  scaleHorizonPass: boolean;
}

export interface SpecialAuditReport {
  chapterId: string;
  title: string;
  viewportWidth: number;
  viewportHeight: number;
  overallPass: boolean;
  passedActs: number;
  totalActs: number;
  acts: ActAuditMetrics[];
}
