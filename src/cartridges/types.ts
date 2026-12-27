/**
 * 零运行时章节卡带强类型定义（Cartridge Schema）
 * 物理隔离 3D 沙盘渲染引擎与全本 1,189 章圣经内容数据。
 */

export type SceneId =
  | 'creation'
  | 'ch27'
  | 'ch33'
  | 'exodus'
  | 'kingdom'
  | 'galilee'
  | 'athens'
  | 'patmos'
  | 'moriah'
  | 'carmel'
  | 'calvary';

export type StagePropKind =
  | 'patriarch_tent'
  | 'shepherd_tent'
  | 'stone_well'
  | 'stone_altar'
  | 'sacred_oak'
  | 'covenant_pillar';

export interface StagePropSpec {
  id: string;
  kind: StagePropKind;
  /** 直接指定贴图（给了就不按 kind 查表） */
  spriteUrl?: string;
  /** 相对锚点中心的局部平面坐标（米/沙盘单位，东正西负，南正北负） */
  x: number;
  z: number;
  size: number;
}

export interface StageActorSpec {
  id: string;
  label: string;
  spriteUrl: string;
  /** 可选：关联标准圣经人物 ID（personRegistryTypes.ts），用于统一人物资产解析与防穿帮校验 */
  personId?: string;
  /** 可选：指定人物年龄阶段（infant / child / youth / prime / elder） */
  lifeStage?: 'infant' | 'child' | 'youth' | 'prime' | 'elder';
  /** 可选：指定人物时代/剧情变体 ID */
  variantId?: string;
  /** 可选：指定人物姿态键（如 stand / bow / embrace） */
  pose?: string;
  x: number;
  z: number;
  size: number;
  visible?: boolean;
  /** 是否水平镜像立牌贴图（仅翻转人物贴图，不翻转头顶名牌） */
  flipX?: boolean;
}

export interface StageHerdSpec {
  spriteUrl: string;
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  count: number;
  size: number;
}

export interface StageActorMove {
  x: number;
  z: number;
  visible?: boolean;
}

export interface StageManifest {
  id: string;
  lat: number;
  lon: number;
  zoom: number;
  pitch: number;
  bearing: number;
  meterScale?: number;
  groundPadSize?: readonly [number, number];
  props: readonly StagePropSpec[];
  actors: readonly StageActorSpec[];
  herds?: readonly StageHerdSpec[];
  focusLandmarkId?: string;
  /** 在每个演员立牌头顶加名牌（文字取 StageActorSpec.label） */
  nameTags?: boolean;
  /** 露天场景：台口周围多少公里内不铺自动村庄、村民与驼队（经文没写村子） */
  clearKm?: number;
}

export type ArchaeologicalCertainty = 'certain' | 'mainstream' | 'debated';

export type ClothingEraStage =
  | 'stage0_eden'
  | 'stage1_skins'
  | 'stage2_patriarch_wool'
  | 'stage3_joseph_egypt'
  | 'stage3b_exodus_bronze'
  | 'stage3c_iron_kingdom'
  | 'stage3d_exile_babylon'
  | 'stage3e_persian_return'
  | 'stage4_galilee_first_century'
  | 'stage4b_jerusalem_temple'
  | 'stage5_greco_roman_acts';

export type InteractiveKind =
  | 'arrange_ranks'
  | 'seven_bows'
  | 'build_altar'
  | 'creation_day'
  | 'pillar_cloud_fire'
  | 'temple_glory'
  | 'calm_storm'
  | 'sail_galilee'
  | 'areopagus_altar'
  | 'seven_lampstands';

export interface GeoLandmark {
  id: string;
  name: string;
  hebrewSub: string;
  /** 世界平面坐标 X（西负东正，单位：沙盘单位，1 单位 ≈ 0.55 km） */
  wx: number;
  /** 世界平面坐标 Z（北负南正） */
  wz: number;
  /** 真实海拔高度（米，如死海/约旦河谷 -280m，示剑 +520m） */
  elevationMeters: number;
  certainty: ArchaeologicalCertainty;
  modernSite: string;
  summary: string;
  biblicalAnchor: string;
  cameraPreset: {
    offset: [number, number, number];
    lookAtOffset?: [number, number, number];
  };
}

export interface VerseCue {
  verse: number;
  startSec: number;
  endSec: number;
  text: string;
  actId: string;
  landmarkId: string;
  sceneFact: string;
  /** 归一化古道推进进度 0..1 */
  routeProgress: number;
}

export interface ChapterAct {
  id: string;
  index: number;
  shortLabel: string;
  title: string;
  versesLabel: string;
  startVerse: number;
  endVerse: number;
  landmarkId: string;
  tagline: string;
  /** 同幕剧情微调机位（相对舞台锚点） */
  cameraOffset?: {
    dLat?: number;
    dLon?: number;
    zoom?: number;
    pitch?: number;
    bearing?: number;
  };
  /** 同幕演员站位/显隐覆写，实现一章多幕平滑走位 */
  actorMoves?: Record<string, StageActorMove>;
  interactive?: {
    kind: InteractiveKind;
    promptTitle: string;
    promptHint: string;
  };
}

export interface StudyMicroCard {
  id: string;
  category: 'geo' | 'hebrew' | 'artifact' | 'world';
  categoryLabel: string;
  title: string;
  verses: string;
  certainty: ArchaeologicalCertainty;
  hebrewTerm?: string;
  hebrewTranslit?: string;
  hebrewMeaning?: string;
  oneLineInsight: string;
  detail: string;
  crossRef: string;
  focusLandmarkId: string;
}

export interface ChapterCartridge {
  sceneId: SceneId;
  bookId: 'GEN' | 'EXO' | '1KI' | 'MAT' | 'MRK' | 'LUK' | 'ACT' | 'REV';
  bookName: string;
  chapter: number;
  title: string;
  subtitle: string;
  /** 从 3D 实景拉远返回 4K 地球时自动对准的真实 GPS 经纬度 [lat, lon] */
  returnLatLon: readonly [number, number];
  eraStage: ClothingEraStage;
  audioUrl: string;
  durationSec: number;
  bigIdea: string;
  landmarks: readonly GeoLandmark[];
  /** 雅各主线古道控制点 [wx, wz][] */
  jacobRoutePoints: readonly [number, number][];
  /** 以扫回往西珥南道控制点 [wx, wz][] */
  esauSeirRoutePoints: readonly [number, number][];
  /** 声明式无缝地球舞台剧本（用于 StageDirector 动态搭建该章 3D 现场与多幕走位） */
  stage?: StageManifest;
  acts: readonly ChapterAct[];
  verses: readonly VerseCue[];
  studyCards: readonly StudyMicroCard[];
}
