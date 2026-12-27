/**
 * 标准圣经人物库强类型 Schema（Canonical Bible Person Registry）
 *
 * 统一管理全本 66 卷、1,189 章中出现的所有人物资产：
 * - 身份唯一真源：锚定 STEPBible TIPNR 唯一 ID（tipnrId），解决同名消歧与跨产品对齐；
 * - 时代变体隔离：同一人物在不同时代/章节可绑定不同服装阶段（ClothingEraStage）与姿态；
 * - 四级资产金字塔：T0 核心主角 -> T1 重点人物 -> T2 时代原型池 -> T3 家谱/文本人物。
 */

import type { ClothingEraStage } from '../cartridges/types';

export type PersonTier = 'T0' | 'T1' | 'T2' | 'T3';

export type PersonSex = 'male' | 'female' | 'unknown';

export type PersonEntityType = 'individual' | 'group' | 'anonymous';

/** 圣经人物生命周期阶段（严格按经文实际记载拆分，无经文记载不硬凑） */
export type PersonLifeStage = 'infant' | 'child' | 'youth' | 'prime' | 'elder';

/** 通用时代原型角色（T2/T3 未单独出图人物的考据合规回退底座） */
export type ArchetypeRole =
  | 'patriarch'
  | 'matriarch'
  | 'child'
  | 'clansman'
  | 'townswoman'
  | 'priest'
  | 'prophet'
  | 'king'
  | 'soldier'
  | 'teacher'
  | 'apostle'
  | 'philosopher'
  | 'council';

export interface PersonNameBundle {
  /** 标准中文译名（优先和合本 CUV） */
  zh: string;
  /** 英文标准名（ESV/TIPNR） */
  en: string;
  /** 希伯来/亚兰/希腊原文及 Strong 编号（如 H3290） */
  original?: string;
  uStrong?: string;
}

export interface PersonFamilyLinks {
  parentsRaw?: string;
  siblingsRaw?: string;
  partnersRaw?: string;
  offspringRaw?: string;
  tribeOrNation?: string;
  /** 已对齐的规范人物 ID */
  parentIds?: string[];
  childIds?: string[];
}

/** 轻量首包索引条目（用于全局搜索、家谱、章节人物名录，gzip 后体积极小） */
export interface CanonicalPersonIndexEntry {
  /** 规范短 ID（优先复用 footprintId / askbibleId，其余由 tipnrId 规范化生成） */
  id: string;
  /** STEPBible TIPNR 全球唯一消歧主键 */
  tipnrId: string;
  /** 是否具名人物（false 表示圣经中无名但有明确剧情的个体，如撒玛利亚妇人） */
  isNamed: boolean;
  name: PersonNameBundle;
  sex: PersonSex;
  entityType: PersonEntityType;
  tier: PersonTier;
  /** 首次出现的书卷 ID（对应 bibleBooks66.ts，如 'law' / 'exod' / 'matt'） */
  firstBookId: string;
  /** 首次出现的经文锚点（如 'Gen.25.26'） */
  firstRef: string;
  /** 出现过的所有书卷 ID 列表 */
  bookIds: string[];
  /** 主服装与历史时代阶段 */
  eraStage: ClothingEraStage;
  /** 跨书卷涉足的全部时代阶段（解决同一人物跨多个时代的问题） */
  eraStages: ClothingEraStage[];
  /** 跨国族/身份文化标签（如 egyptian / babylonian / persian / roman / pharisee） */
  cultureTag?: string;
  /** 默认回退原型角色 */
  archetypeRole: ArchetypeRole;
  /** 是否已有专属美术立牌 */
  hasCustomSprite: boolean;
  /** 关联的足迹人物 ID（bibleCharacters.ts） */
  footprintId?: string;
  /** 关联的 AskBible 图鉴 ID（askbibleFigures.ts） */
  askbibleId?: string;
}

/** 按书卷懒加载的人物完整档案 */
export interface CanonicalPersonDetail extends CanonicalPersonIndexEntry {
  title?: string;
  summary?: string;
  identityDescriptionRaw?: string;
  aliases?: string[];
  /** 全书出现章节列表（如 ['Gen.25', 'Gen.27', 'Gen.33']） */
  chapters: string[];
  family?: PersonFamilyLinks;
  /** 考据与同名消歧备注 */
  requiresIdentityReview?: boolean;
  humanPortraitAllowed: boolean;
}

/** 人物单套时代/剧情外观变体 */
export interface PersonVisualVariant {
  /** 变体 ID，如 'default' | 'unfallen' | 'skins' | 'patriarch' | 'egypt_vizier' */
  variantId: string;
  label: string;
  /** 经文记载的年龄阶段（同一人物不同年龄段为独立资产） */
  lifeStage: PersonLifeStage;
  /** 经文年龄依据（如 '创 37:2 约瑟年纪十七岁'） */
  scripturalAgeNote?: string;
  eraStage: ClothingEraStage;
  /** 经文依据锚点（零幻觉铁律：每套造型与手持器物必须有明确经文章节支撑） */
  scripturalBasis: readonly string[];
  /** 若经文未记载具体相貌/衣色，明示采用该时期考古中性默认常服 */
  costumeNote?: string;
  /** 默认站立立牌路径（相对于 public/，以 /sprites/ 开头） */
  spriteUrl: string;
  /** 扩展姿态帧映射（如 bow / walk1 / walk2 / embrace / pray） */
  poses?: Record<string, string>;
  /** 3D 沙盘标准立牌高度（沙盘单位，1.0 ≈ 成年男性基准身高） */
  defaultSize: number;
  /** 贴图宽高比提示（如未指定则按贴图实际尺寸自适应） */
  aspectHint?: number;
}

/** 人物美术资产注册条目 */
export interface PersonAssetSpec {
  personId: string;
  tier: PersonTier;
  variants: readonly PersonVisualVariant[];
}

/** 某一圣经章节内的出场人物条目（用于章节 ⇄ 人物双向联动检索） */
export interface ChapterCastEntry {
  personId: string;
  tipnrId: string;
  isNamed: boolean;
  zhName: string;
  enName: string;
  tier: PersonTier;
  /** 该人物在该书卷/时代对应的着装阶段 */
  eraStage: ClothingEraStage;
  archetypeRole: ArchetypeRole;
  hasCustomSprite: boolean;
  /** 该人物在本章出现的经节引用（如 ['Gen.33.1', 'Gen.33.4']） */
  refsInChapter: string[];
}

/** 按书卷分片的章节人物倒排表：{ "1": [...], "2": [...] } */
export type BookChapterCastMap = Record<string, ChapterCastEntry[]>;

/** 人物库统计摘要（由构建脚本自动生成） */
export interface PersonRegistryStats {
  generatedAt: string;
  totalRecords: number;
  namedIndividuals: number;
  anonymousIndividuals: number;
  totalIndividuals: number;
  byTier: Record<PersonTier, number>;
  byTestament: { ot: number; nt: number };
  matchedFootprintCount: number;
  matchedAskBibleCount: number;
  customSpriteCount: number;
  booksCovered: number;
  chaptersWithCast: number;
}
