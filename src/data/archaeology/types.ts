/**
 * 圣经考古审理定案卡 & 圣经博物馆资料库 · 唯一强类型 Schema（纯数据，严禁引用 three 或 src/engine/）
 *
 * 双用途同源设计：
 * 1. 为 3D 城邑引擎与静态/运行时硬门禁提供不可绕过的史实与几何约束（engineeringLocks）；
 * 2. 为「圣经博物馆资料库」界面提供带原典出处、考古确定度分级、原文字词与尺寸换算的严谨展品卡（museumProfile）。
 */

export type ArchaeologyTier = 'S' | 'A' | 'B';

export type CertaintyLevel = '考古确凿' | '主流拟定' | '两说并陈';

export type EraPhaseId = string;

export type JerusalemEraPhaseId =
  | 'salem_site'
  | 'first_temple'
  | 'return_second_temple'
  | 'second_temple_herod';

export type BabylonEraPhaseId =
  | 'shinar_early'
  | 'neo_babylonian_empire'
  | 'persian_cyrus_fall';

export type CapernaumEraPhaseId =
  | 'hellenistic_hasmonean'
  | 'gospel_first_century'
  | 'byzantine_memorial';

export type MuseumArtifactCategory =
  | 'temple'
  | 'wall_gate'
  | 'water'
  | 'palace_quarter'
  | 'sacred_vessel'
  | 'site_outside'
  | 'inscription'
  | 'manuscript'
  | 'relief'
  | 'small_find';

export type WallShapeProfile =
  | 'ridge_narrow'
  | 'expanded_west_hill'
  | 'nehemiah_ridge'
  | 'herodian_three_walls'
  | 'mesopotamian_double_wall'
  | 'open_mudbrick_settlement'
  | 'open_basalt_village'
  | 'tent_encampment'
  | 'glacis_revetment_wall'
  | 'imperial_citadel_wall'
  | 'greco_roman_civic_wall'
  | 'imperial_harbor_island'
  | 'open_limestone_village';

export type AltarFormType =
  | 'none'
  | 'fixed_bronze_20x20'
  | 'unhewn_stone_ramp_32x32'
  | 'ziggurat_sanctuary'
  | 'synagogue_no_altar'
  | 'portable_tabernacle_5x5'
  | 'unhewn_field_stone'
  | 'pagan_temple_civic';

export type ValleyFlowMode =
  | 'seasonal_wadi'
  | 'perennial_spring'
  | 'perennial_river_canal'
  | 'rift_lake_shore'
  | 'desert_granite_wadi'
  | 'mediterranean_aegean_harbor';

export type TopologyRuleType =
  | 'north_south_order'
  | 'outside_wall'
  | 'inside_wall'
  | 'east_of'
  | 'no_duplicate_embedded'
  | 'stratigraphy_below'
  | 'lakeshore_proximity'
  | 'sanctuary_hierarchy';

export type GlobalForbiddenTag =
  | 'banners'
  | 'tabernacle_poles'
  | 'palm'
  | 'perennial_kidron_river'
  | 'roman_colosseum'
  | 'roman_colosseum_before_80ce'
  | 'modern_concrete'
  | 'white_limestone_synagogue_in_1c'
  | 'fixed_stone_temple_in_wilderness'
  | 'iron_chariots_or_greek_columns_in_bronze_age'
  | 'medieval_castle';

export interface FrozenSourceEntry {
  id: string;
  title: string;
  authority: string;
  referenceUrls: string[];
  frozenDate: string;
  file: string;
  sha256: string;
}

export interface FrozenSourceManifest {
  cityId: string;
  schemaVersion: string;
  frozenDate: string;
  sources: FrozenSourceEntry[];
}

export interface OriginalTermInfo {
  lang: 'hebrew' | 'aramaic' | 'greek' | 'akkadian' | 'latin' | 'egyptian' | 'old_persian' | 'ugaritic' | 'phoenician' | 'ethiopic' | 'coptic' | 'syriac';
  script: string;
  transliteration: string;
  meaningZh: string;
}

export interface ArtifactDimensionSpec {
  cubitStandard?: string;
  lengthCubits?: number;
  widthCubits?: number;
  heightCubits?: number;
  approxMeters: string;
  note?: string;
}

export interface MuseumArtifactCard {
  id: string;
  nameZh: string;
  nameEn: string;
  originalTerm?: OriginalTermInfo;
  category: MuseumArtifactCategory;
  eraPhases: EraPhaseId[];
  dimensions?: ArtifactDimensionSpec;
  scriptureRefs: string[];
  ancientTextRefs: string[];
  archaeologySummary: string;
  certainty: CertaintyLevel;
  coordinates?: {
    lat: number;
    lon: number;
    palestine1928Grid?: string;
  };
  sourceIds: string[];
  /** 以下五项 D-521 起新馆必填：代表经文（和合本原文）、怎么发现、现藏哪里、与经文的关系、还有什么争议 */
  keyVerse?: { ref: string; textZh: string };
  discovery?: string;
  nowAt?: string;
  scriptureLink?: string;
  debate?: string;
  /** 「去地图看」落到哪个时代、哪一章；没有坐标的展品（出土地不详）不写，界面也不给地图按钮 */
  mapFocus?: { eraId: string; bookId: string; chapter: number; eraLabel: string };
  imageUrl?: string;
  imageCaption?: string;
  /** 配图没有作者时的来源说明（生成图 / 渲染图 / 来源未记录），界面署名用（O-70，D-579） */
  imageSource?: MuseumImageSource;
  /** 没有贴切的复原图，由第一张实物照片打头（imageUrl 就是 referencePhotos[0].url） */
  leadIsPhoto?: boolean;
  /** 外部考古实物 / 博物馆模型照片（D-369），给用户看，也是 3D 建模的标准参考 */
  referencePhotos?: MuseumReferencePhoto[];
}

/** 没有作者的配图的来源说明：creditZh 是署名短语，basisZh 是依据一句话 */
export interface MuseumImageSource {
  creditZh: string;
  basisZh: string;
}

export interface MuseumReferencePhoto {
  url: string;
  captionZh: string;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
}

export interface EraOverviewEntry {
  titleZh: string;
  periodLabel: string;
  summaryZh: string;
  keyScriptures: string[];
  certainty: CertaintyLevel;
}

export interface MuseumProfile {
  summaryZh: string;
  historicalArcSummary: string;
  eraOverviews: Record<string, EraOverviewEntry>;
  cards: MuseumArtifactCard[];
}

export interface RequiredGateSpec {
  id: string;
  nameZh: string;
  direction: 'N' | 'S' | 'E' | 'W' | 'NE' | 'NW' | 'SE' | 'SW';
  scriptureRef: string;
  note?: string;
}

export interface RequiredLandmarkSpec {
  id: string;
  nameZh: string;
  relToWall: 'inside' | 'outside' | 'on_ridge';
  quadrant: 'N' | 'S' | 'E' | 'W' | 'SE' | 'SW' | 'NW' | 'NE' | 'CENTER';
  certainty: CertaintyLevel;
  sourceIds: string[];
}

export interface EraEngineeringLock {
  wallShape: WallShapeProfile;
  forbidRectWall: boolean;
  requiredGates: RequiredGateSpec[];
  requiredLandmarks: RequiredLandmarkSpec[];
  requiredCrowds: string[];
  forbiddenTags: string[];
  allowedTempleModel: string | null;
  altarForm: AltarFormType;
}

export interface ValleyHydrologySpec {
  id: string;
  nameZh: string;
  flowMode: ValleyFlowMode;
  note: string;
  sourceIds: string[];
}

export interface TopologyConstraintSpec {
  id: string;
  description: string;
  ruleType: TopologyRuleType;
  params: Record<string, string | number | boolean | string[]>;
  sourceIds: string[];
}

export interface GlbEmbeddedEntry {
  modelUrl: string;
  embeddedParts: string[];
  forbidExternalIds: string[];
  note: string;
}

export interface AllowedAbstractionSpec {
  id: string;
  scope: string;
  reason: string;
  hardBoundary: string;
}

export interface EngineeringLocks {
  singleMeterScale: boolean;
  eras: Record<string, EraEngineeringLock>;
  valleys: ValleyHydrologySpec[];
  topologyConstraints: TopologyConstraintSpec[];
  glbEmbeddedManifest: GlbEmbeddedEntry[];
  globalForbiddenTags: GlobalForbiddenTag[];
  allowedAbstractions: AllowedAbstractionSpec[];
}

export interface HistoricalDossier {
  schemaVersion: '1.0';
  cityId: string;
  tier: ArchaeologyTier;
  nameZh: string;
  nameEn: string;
  decisionRef: string;
  anchor: {
    lat: number;
    lon: number;
    elevationM: number;
    climateZone: string;
  };
  frozenSourceManifest: string;
  museumProfile: MuseumProfile;
  /** 'theme' = 专题馆，展品出自各地，不是一座城 */
  kind?: 'theme';
  /** 只有文物卡、没有配套 3D 城模型的馆，不写 engineeringLocks */
  exhibitsOnly?: boolean;
  engineeringLocks?: EngineeringLocks;
}
