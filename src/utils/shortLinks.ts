/**
 * 极短路径（Short Link）直达解析与地址栏双向同步
 * - 支持根路径零前缀直达：/capernaum、/迦百农、/sinai、/tabernacle、/ark、/ur 等
 * - 支持单字母视图修饰符：?v=a（无缝 3D 大地图）、?v=l（3D 建筑剖面实验室）
 * - 零重型引擎依赖（不引入 maplibre / three），不增加首屏体积
 */

import type { SceneId } from '../cartridges/types';
import { ALL_BIBLE_LANDMARKS } from '../data/bibleAllRoutes';
import { BIBLE_BOOKS_66 } from '../data/bibleBooks66';

export type LabBuildingId =
  | 'tabernacle'
  | 'noah_ark'
  | 'solomon_vs_herod'
  | 'capernaum_synagogue';

export type ShortLinkTarget =
  | {
      kind: 'scene';
      sceneId: SceneId;
      landmarkId?: string;
      /** 无缝大地图快捷目标（来自别名规则 atlasTargetId，SeamlessRoot 落地用） */
      seamlessTargetId?: string;
      canonicalSlug: string;
      label: string;
    }
  | {
      kind: 'lab';
      building: LabBuildingId;
      /** 无缝大地图快捷目标（来自别名规则 atlasTargetId，SeamlessRoot 落地用） */
      seamlessTargetId?: string;
      canonicalSlug: string;
      label: string;
    }
  | {
      kind: 'atlas';
      seamlessTargetId?: string;
      landmarkId?: string;
      canonicalSlug: string;
      label: string;
    }
  | {
      kind: 'book';
      bookId: string;
      /** 无缝大地图快捷目标（来自别名规则 atlasTargetId，SeamlessRoot 落地用） */
      seamlessTargetId?: string;
      canonicalSlug: string;
      label: string;
    };

const RESERVED_ROOT_SEGMENTS = new Set([
  '',
  'assets',
  'data',
  'dem',
  'sprites',
  'cosmic',
  'pack-manifest.json',
  'dlc-manifest.json',
  'sw.js',
  'favicon.ico',
  'apple-touch-icon.png',
  'robots.txt',
  'sitemap.xml',
  'llms.txt',
  'llms-full.txt',
  'mcp',
  'api',
  '.well-known',
  'museum',
]);

interface AliasRule {
  aliases: string[];
  target: ShortLinkTarget;
  atlasTargetId?: string;
  /** 精确落地的泛地标 id：比快捷目标更准（如 /shechem 直落示剑本体卡） */
  atlasLandmarkId?: string;
  labBuilding?: LabBuildingId;
}

const ALIAS_RULES: AliasRule[] = [
  // 加利利海与迦百农
  {
    aliases: ['capernaum', 'capernaum_shore', '迦百农', 'jbn'],
    target: {
      kind: 'scene',
      sceneId: 'galilee',
      landmarkId: 'capernaum_shore',
      canonicalSlug: 'capernaum',
      label: '迦百农 · 加利利海',
    },
    atlasTargetId: 'capernaum',
    labBuilding: 'capernaum_synagogue',
  },
  {
    aliases: ['beatitudes', 'beatitudes_hill', '八福山'],
    target: {
      kind: 'scene',
      sceneId: 'galilee',
      landmarkId: 'beatitudes_hill',
      canonicalSlug: 'beatitudes',
      label: '八福山',
    },
    atlasTargetId: 'capernaum',
  },
  {
    aliases: ['galilee', 'galilee_midlake', '加利利海', '加利利'],
    target: {
      kind: 'scene',
      sceneId: 'galilee',
      landmarkId: 'galilee_midlake',
      canonicalSlug: 'galilee',
      label: '加利利海',
    },
    atlasTargetId: 'capernaum',
  },

  // 创世记 33 章：雅博渡口 / 毗努伊勒 / 疏割 / 示剑
  {
    aliases: ['penuel', 'penuel_jabbok', 'jabbok', 'jabbok_plain', '毗努伊勒', '雅博渡口', '雅博'],
    target: {
      kind: 'scene',
      sceneId: 'ch33',
      landmarkId: 'penuel_jabbok',
      canonicalSlug: 'penuel',
      label: '雅博渡口 · 毗努伊勒',
    },
    atlasTargetId: 'jabbok_ch33',
  },
  {
    aliases: ['succoth', '疏割'],
    target: {
      kind: 'scene',
      sceneId: 'ch33',
      landmarkId: 'succoth',
      canonicalSlug: 'succoth',
      label: '疏割',
    },
    atlasTargetId: 'jabbok_ch33',
  },
  {
    aliases: ['shechem', '示剑'],
    target: {
      kind: 'scene',
      sceneId: 'ch33',
      landmarkId: 'shechem',
      canonicalSlug: 'shechem',
      label: '示剑',
    },
    atlasTargetId: 'jabbok_ch33',
    atlasLandmarkId: 'ex_shechem_ebal',
  },
  {
    aliases: ['seir', 'seir_fork', '西珥'],
    target: {
      kind: 'scene',
      sceneId: 'ch33',
      landmarkId: 'seir_fork',
      canonicalSlug: 'seir',
      label: '西珥',
    },
  },
  {
    aliases: ['ch33', 'gen33', '创33'],
    target: {
      kind: 'scene',
      sceneId: 'ch33',
      landmarkId: 'penuel_jabbok',
      canonicalSlug: 'gen33',
      label: '创世记 33 章',
    },
    atlasTargetId: 'jabbok_ch33',
  },

  // 创世记 1 章 & 22 章
  {
    aliases: ['creation', '创世', '起初'],
    target: {
      kind: 'scene',
      sceneId: 'creation',
      canonicalSlug: 'creation',
      label: '创世之初',
    },
  },
  {
    aliases: ['moriah', '摩利亚山', '摩利亚'],
    target: {
      kind: 'scene',
      sceneId: 'moriah',
      canonicalSlug: 'moriah',
      label: '摩利亚山',
    },
    atlasTargetId: 'jerusalem',
  },

  // 出埃及记：西奈山
  {
    aliases: ['sinai', 'sinai_summit', 'exodus', '西奈山', '西奈', '出埃及'],
    target: {
      kind: 'scene',
      sceneId: 'exodus',
      landmarkId: 'sinai_summit',
      canonicalSlug: 'sinai',
      label: '西奈山',
    },
    atlasTargetId: 'sinai',
    labBuilding: 'tabernacle',
  },

  // 王国时期：耶路撒冷 / 圣殿 / 迦密山
  {
    aliases: ['jerusalem', 'temple', 'kingdom', 'solomon', '耶路撒冷', '圣殿', '所罗门圣殿'],
    target: {
      kind: 'scene',
      sceneId: 'kingdom',
      canonicalSlug: 'jerusalem',
      label: '耶路撒冷 · 圣殿',
    },
    atlasTargetId: 'jerusalem',
    labBuilding: 'solomon_vs_herod',
  },
  {
    aliases: ['carmel', '迦密山', '迦密'],
    target: {
      kind: 'scene',
      sceneId: 'carmel',
      canonicalSlug: 'carmel',
      label: '迦密山',
    },
    atlasTargetId: 'carmel',
  },

  // 福音书：各各他
  {
    aliases: ['calvary', 'golgotha', '各各他', '髑髅地'],
    target: {
      kind: 'scene',
      sceneId: 'calvary',
      canonicalSlug: 'calvary',
      label: '各各他',
    },
    atlasTargetId: 'jerusalem',
  },

  // 使徒行传：雅典
  {
    aliases: ['athens', 'areopagus', 'areopagus_hill', 'athens_agora', '雅典', '亚略巴古'],
    target: {
      kind: 'scene',
      sceneId: 'athens',
      landmarkId: 'areopagus_hill',
      canonicalSlug: 'athens',
      label: '雅典 · 亚略巴古',
    },
    atlasTargetId: 'athens',
  },

  // 启示录：拔摩岛
  {
    aliases: ['patmos', '拔摩岛', '拔摩'],
    target: {
      kind: 'scene',
      sceneId: 'patmos',
      canonicalSlug: 'patmos',
      label: '拔摩海岛',
    },
  },

  // 3D 建筑剖面实验室
  {
    aliases: ['tabernacle', 'sinai_tabernacle', '会幕', '旷野会幕'],
    target: {
      kind: 'lab',
      building: 'tabernacle',
      canonicalSlug: 'tabernacle',
      label: '西奈旷野会幕 3D',
    },
    atlasTargetId: 'sinai',
  },
  {
    aliases: ['ark', 'noah_ark', 'noah', '方舟', '诺亚方舟'],
    target: {
      kind: 'lab',
      building: 'noah_ark',
      canonicalSlug: 'ark',
      label: '诺亚方舟 3D',
    },
  },
  {
    aliases: ['synagogue', 'capernaum_synagogue', '迦百农会堂', '会堂'],
    target: {
      kind: 'lab',
      building: 'capernaum_synagogue',
      canonicalSlug: 'synagogue',
      label: '迦百农会堂 3D',
    },
    atlasTargetId: 'capernaum',
  },
  {
    aliases: ['herod_temple', 'solomon_vs_herod', '圣殿剖面', '圣殿比例'],
    target: {
      kind: 'lab',
      building: 'solomon_vs_herod',
      canonicalSlug: 'herod_temple',
      label: '圣殿比例对比 3D',
    },
    atlasTargetId: 'jerusalem',
  },

  // 无缝 3D 古近东大地图
  {
    aliases: ['atlas', 'map', 'earth', '大地图', '无缝地球'],
    target: {
      kind: 'atlas',
      canonicalSlug: 'atlas',
      label: '无缝 3D 圣经地球',
    },
  },
];

const ALIAS_LOOKUP = new Map<string, AliasRule>();
for (const rule of ALIAS_RULES) {
  for (const raw of rule.aliases) {
    ALIAS_LOOKUP.set(raw.trim().toLowerCase(), rule);
  }
}

let landmarkSlugCache: Map<string, { id: string; name: string; slug: string }> | null = null;
function getLandmarkSlugMap(): Map<string, { id: string; name: string; slug: string }> {
  if (landmarkSlugCache && landmarkSlugCache.size > 0) return landmarkSlugCache;
  const map = new Map<string, { id: string; name: string; slug: string }>();
  for (const sp of ALL_BIBLE_LANDMARKS) {
    const shortId = sp.id.replace(/^(gen|exo|ke|gp|ap)_/, '').toLowerCase();
    const baseZh = sp.name.split('·')[0].trim().toLowerCase();
    const slug = shortId || sp.id.toLowerCase();
    const entry = { id: sp.id, name: sp.name, slug };
    if (!map.has(sp.id.toLowerCase())) map.set(sp.id.toLowerCase(), entry);
    if (shortId && !map.has(shortId)) map.set(shortId, entry);
    if (baseZh && !map.has(baseZh)) map.set(baseZh, entry);
  }
  if (map.size > 0) landmarkSlugCache = map;
  return map;
}

const BOOK_SLUG_MAP = new Map<string, { id: string; name: string }>();
for (const b of BIBLE_BOOKS_66) {
  BOOK_SLUG_MAP.set(b.id.toLowerCase(), { id: b.id, name: b.name });
  BOOK_SLUG_MAP.set(b.name.trim().toLowerCase(), { id: b.id, name: b.name });
}

function extractSlugFromPathname(pathname: string): string | null {
  if (!pathname || pathname === '/') return null;
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length === 0) return null;
  const first = parts[0].toLowerCase();
  if (RESERVED_ROOT_SEGMENTS.has(first)) return null;
  // 兼容 /p/capernaum 或 /to/capernaum
  const rawSeg =
    (first === 'p' || first === 'to' || first === 'place') && parts[1] ? parts[1] : parts[0];
  try {
    return decodeURIComponent(rawSeg).trim().toLowerCase();
  } catch {
    return rawSeg.trim().toLowerCase();
  }
}

/** 全部能直达的短链写法：构建时给随页预载算对照表用（scripts/short-path-preload.mjs） */
export function listShortPathSlugs(): string[] {
  return [...new Set([...getLandmarkSlugMap().keys(), ...ALIAS_LOOKUP.keys()])];
}

export function resolveShortPath(pathname: string, search = ''): ShortLinkTarget | null {
  const slug = extractSlugFromPathname(pathname);
  if (!slug) return null;

  const params = new URLSearchParams(search || '');
  const viewOverride = (params.get('v') ?? params.get('view') ?? '').trim().toLowerCase();

  // 泛地标精确匹配优先（/shechem、/迦百农、/gp_jerusalem 等）：直接落地点名卡本体
  const lm = getLandmarkSlugMap().get(slug);
  if (lm) {
    return {
      kind: 'atlas',
      landmarkId: lm.id,
      canonicalSlug: lm.slug,
      label: lm.name,
    };
  }

  const rule = ALIAS_LOOKUP.get(slug);
  if (rule) {
    if ((viewOverride === 'l' || viewOverride === 'lab') && rule.labBuilding) {
      return {
        kind: 'lab',
        building: rule.labBuilding,
        canonicalSlug: rule.target.canonicalSlug,
        label: rule.target.label,
      };
    }
    if ((viewOverride === 'a' || viewOverride === 'atlas') && rule.atlasTargetId) {
      return {
        kind: 'atlas',
        seamlessTargetId: rule.atlasTargetId,
        canonicalSlug: rule.target.canonicalSlug,
        label: rule.target.label,
      };
    }
    if (rule.atlasLandmarkId) {
      return {
        kind: 'atlas',
        landmarkId: rule.atlasLandmarkId,
        canonicalSlug: rule.target.canonicalSlug,
        label: rule.target.label,
      };
    }
    // 默认结果带上无缝快捷目标（若有）：无缝首屏壳（SeamlessRoot）可直接落地
    return rule.atlasTargetId ? { ...rule.target, seamlessTargetId: rule.atlasTargetId } : rule.target;
  }

  const book = BOOK_SLUG_MAP.get(slug);
  if (book) {
    return {
      kind: 'book',
      bookId: book.id,
      canonicalSlug: book.id.toLowerCase(),
      label: book.name,
    };
  }

  return null;
}

const LANDMARK_TO_CANONICAL: Record<string, string> = {
  capernaum_shore: 'capernaum',
  capernaum_synagogue: 'synagogue',
  beatitudes_hill: 'beatitudes',
  galilee_midlake: 'galilee',
  penuel_jabbok: 'penuel',
  jabbok_plain: 'penuel',
  succoth: 'succoth',
  shechem: 'shechem',
  seir_fork: 'seir',
  sinai_tabernacle: 'tabernacle',
  sinai_summit: 'sinai',
  areopagus_hill: 'athens',
  athens_agora: 'athens',
};

const SCENE_TO_CANONICAL: Record<SceneId, string> = {
  creation: 'creation',
  ch27: 'gen27',
  ch33: 'gen33',
  moriah: 'moriah',
  exodus: 'sinai',
  kingdom: 'jerusalem',
  carmel: 'carmel',
  galilee: 'galilee',
  calvary: 'calvary',
  athens: 'athens',
  patmos: 'patmos',
};

const LAB_TO_CANONICAL: Record<LabBuildingId, string> = {
  tabernacle: 'tabernacle',
  noah_ark: 'ark',
  solomon_vs_herod: 'herod_temple',
  capernaum_synagogue: 'synagogue',
};

export interface ShortUrlStateSnapshot {
  architectureLabOpen: boolean;
  architectureLabBuilding: LabBuildingId;
  seamlessAtlasOpen: boolean;
  isBibleAtlasMode: boolean;
  selectedBibleLandmarkId: string | null;
  selectedBibleBookId: string | null;
  sceneId: SceneId;
  selectedLandmarkId: string;
}

export function getCanonicalShortPath(state: ShortUrlStateSnapshot): string {
  if (state.architectureLabOpen) {
    return `/${LAB_TO_CANONICAL[state.architectureLabBuilding] ?? 'tabernacle'}`;
  }
  if (state.seamlessAtlasOpen) {
    return '/atlas';
  }
  if (state.isBibleAtlasMode) {
    if (state.selectedBibleLandmarkId) {
      const lm = getLandmarkSlugMap().get(state.selectedBibleLandmarkId.toLowerCase());
      if (lm) return `/${lm.slug}`;
    }
    if (state.selectedBibleBookId) {
      return `/${state.selectedBibleBookId.toLowerCase()}`;
    }
    return '/atlas';
  }
  const lmSlug = LANDMARK_TO_CANONICAL[state.selectedLandmarkId];
  if (lmSlug) return `/${lmSlug}`;
  return `/${SCENE_TO_CANONICAL[state.sceneId] ?? state.sceneId}`;
}
