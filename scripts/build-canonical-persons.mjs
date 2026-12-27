#!/usr/bin/env node
/**
 * 标准圣经人物库构建脚本（Canonical Person Registry Builder）
 *
 * 数据源：
 * 1. STEPBible TIPNR 结构化全本人物索引：../01圣经游戏/docs/bible-library-2026-11-17/people-index.json
 * 2. 本仓库核心足迹人物：src/data/bibleCharacters.ts
 * 3. 本仓库 AskBible 104 人物图鉴：src/data/askbibleFigures.ts
 * 4. 本仓库已入库美术立牌清单：src/data/personAssets.ts
 *
 * 产出（不阻塞前端首包，按需懒加载）：
 * - public/data/persons/persons-index.json（全本 ~2,996 具名人物轻量索引）
 * - public/data/persons/by-book/{bookId}.json（66 卷按卷人物详表）
 * - public/data/persons/registry-stats.json（覆盖率与对齐统计）
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
// 在 git worktree 里跑时相对路径对不上，可用环境变量 TIPNR_PATH 指定数据源
const TIPNR_PATH =
  process.env.TIPNR_PATH ||
  path.resolve(ROOT, '../01圣经游戏/docs/bible-library-2026-11-17/people-index.json');
const FOOTPRINTS_PATH = path.join(ROOT, 'public/data/packs/bible-characters.json');
const ASKBIBLE_PATH = path.join(ROOT, 'public/data/packs/askbible-figures.json');
const ASSETS_PATH = path.join(ROOT, 'src/data/personAssets.ts');
const ASSETS_DIR = path.join(ROOT, 'src/data/person-assets');

const OUT_DIR = path.join(ROOT, 'public/data/persons');
const OUT_BY_BOOK_DIR = path.join(OUT_DIR, 'by-book');
const OUT_BY_CHAPTER_DIR = path.join(OUT_DIR, 'by-chapter');

if (!fs.existsSync(TIPNR_PATH)) {
  console.error(`找不到 TIPNR 数据源: ${TIPNR_PATH}`);
  process.exit(1);
}

// ---------------------------------------------------------------------------
// 1. 书卷标准 ID 映射（对齐 src/data/bibleBooks66.ts）
// ---------------------------------------------------------------------------
const TIPNR_BOOK_TO_66 = {
  genesis: 'gen',
  exodus: 'exod',
  leviticus: 'lev',
  numbers: 'num',
  deuteronomy: 'deut',
  joshua: 'josh',
  judges: 'judg',
  ruth: 'ruth',
  '1_samuel': '1sam',
  '1samuel': '1sam',
  '2_samuel': '2sam',
  '2samuel': '2sam',
  '1_kings': '1kgs',
  '1kings': '1kgs',
  '2_kings': '2kgs',
  '2kings': '2kgs',
  '1_chronicles': '1chr',
  '1chronicles': '1chr',
  '2_chronicles': '2chr',
  '2chronicles': '2chr',
  ezra: 'ezra',
  nehemiah: 'neh',
  esther: 'esth',
  job: 'job',
  psalms: 'ps',
  proverbs: 'prov',
  ecclesiastes: 'eccl',
  song_of_solomon: 'song',
  songofsolomon: 'song',
  isaiah: 'isa',
  jeremiah: 'jer',
  lamentations: 'lam',
  ezekiel: 'ezek',
  daniel: 'dan',
  hosea: 'hos',
  joel: 'joel',
  amos: 'amos',
  obadiah: 'obad',
  jonah: 'jonah',
  micah: 'mic',
  nahum: 'nah',
  habakkuk: 'hab',
  zephaniah: 'zeph',
  haggai: 'hag',
  zechariah: 'zech',
  malachi: 'mal',
  matthew: 'matt',
  mark: 'mark',
  luke: 'luke',
  john: 'john',
  acts: 'acts',
  romans: 'rom',
  '1_corinthians': '1cor',
  '1corinthians': '1cor',
  '2_corinthians': '2cor',
  '2corinthians': '2cor',
  galatians: 'gal',
  ephesians: 'eph',
  philippians: 'phil',
  colossians: 'col',
  '1_thessalonians': '1thess',
  '1thessalonians': '1thess',
  '2_thessalonians': '2thess',
  '2thessalonians': '2thess',
  '1_timothy': '1tim',
  '1timothy': '1tim',
  '2_timothy': '2tim',
  '2timothy': '2tim',
  titus: 'titus',
  philemon: 'phlm',
  hebrews: 'heb',
  james: 'jas',
  '1_peter': '1pet',
  '1peter': '1pet',
  '2_peter': '2pet',
  '2peter': '2pet',
  '1_john': '1john',
  '1john': '1john',
  '2_john': '2john',
  '2john': '2john',
  '3_john': '3john',
  '3john': '3john',
  jude: 'jude',
  revelation: 'rev',
};

const REF_PREFIX_TO_66 = {
  Gen: 'gen',
  Exo: 'exod',
  Lev: 'lev',
  Num: 'num',
  Deu: 'deut',
  Jos: 'josh',
  Jdg: 'judg',
  Rut: 'ruth',
  '1Sa': '1sam',
  '2Sa': '2sam',
  '1Ki': '1kgs',
  '2Ki': '2kgs',
  '1Ch': '1chr',
  '2Ch': '2chr',
  Ezr: 'ezra',
  Neh: 'neh',
  Est: 'esth',
  Job: 'job',
  Psa: 'ps',
  Pro: 'prov',
  Ecc: 'eccl',
  Sng: 'song',
  Isa: 'isa',
  Jer: 'jer',
  Lam: 'lam',
  Ezk: 'ezek',
  Dan: 'dan',
  Hos: 'hos',
  Jol: 'joel',
  Amo: 'amos',
  Oba: 'obad',
  Jon: 'jonah',
  Mic: 'mic',
  Nam: 'nah',
  Hab: 'hab',
  Zep: 'zeph',
  Hag: 'hag',
  Zec: 'zech',
  Mal: 'mal',
  Mat: 'matt',
  Mrk: 'mark',
  Luk: 'luke',
  Jhn: 'john',
  Act: 'acts',
  Rom: 'rom',
  '1Co': '1cor',
  '2Co': '2cor',
  Gal: 'gal',
  Eph: 'eph',
  Php: 'phil',
  Col: 'col',
  '1Th': '1thess',
  '2Th': '2thess',
  '1Ti': '1tim',
  '2Ti': '2tim',
  Tit: 'titus',
  Phm: 'phlm',
  Heb: 'heb',
  Jas: 'jas',
  '1Pe': '1pet',
  '2Pe': '2pet',
  '1Jn': '1john',
  '2Jn': '2john',
  '3Jn': '3john',
  Jud: 'jude',
  Rev: 'rev',
};

const ASKBIBLE_BOOK_ALIASES = {
  gen: 'gen',
  exo: 'exod',
  mat: 'matt',
  mrk: 'mark',
  luk: 'luke',
  jhn: 'john',
  php: 'phil',
  '1sa': '1sam',
  '2sa': '2sam',
  '1ki': '1kgs',
  '2ki': '2kgs',
  '1ch': '1chr',
  '2ch': '2chr',
  '1co': '1cor',
  '2co': '2cor',
  '1th': '1thess',
  '2th': '2thess',
  '1ti': '1tim',
  '2ti': '2tim',
  '1pe': '1pet',
  '2pe': '2pet',
  '1jn': '1john',
  '2jn': '2john',
  '3jn': '3john',
};

function normBookId(raw) {
  if (!raw) return 'gen';
  const low = raw.toLowerCase();
  return TIPNR_BOOK_TO_66[low] || ASKBIBLE_BOOK_ALIASES[low] || low;
}

// ---------------------------------------------------------------------------
// 2. 解析本仓库已有数据（footprints / askbibleFigures / personAssets）
// ---------------------------------------------------------------------------
const footprintsPack = JSON.parse(fs.readFileSync(FOOTPRINTS_PATH, 'utf8'));
const footprints = (footprintsPack.characters || []).map((c) => ({
  id: c.id,
  name: c.name,
  title: c.title,
  summary: c.summary,
}));
const footprintById = new Map(footprints.map((f) => [f.id, f]));
const footprintByName = new Map(footprints.map((f) => [f.name, f]));

const askbibleFigures = JSON.parse(fs.readFileSync(ASKBIBLE_PATH, 'utf8'));

const askbibleByEnLower = new Map();
for (const fig of askbibleFigures) {
  const en = (fig.englishName || '').toLowerCase().trim();
  if (!en) continue;
  if (!askbibleByEnLower.has(en)) askbibleByEnLower.set(en, []);
  askbibleByEnLower.get(en).push(fig);
}

const assetFiles = [ASSETS_PATH];
if (fs.existsSync(ASSETS_DIR)) {
  for (const name of fs.readdirSync(ASSETS_DIR)) {
    if (name.endsWith('.ts')) assetFiles.push(path.join(ASSETS_DIR, name));
  }
}
const coreSpritePersonIds = new Set();
const existingIndexPath = path.join(OUT_DIR, 'persons-index.json');
if (fs.existsSync(existingIndexPath)) {
  try {
    const prev = JSON.parse(fs.readFileSync(existingIndexPath, 'utf8'));
    for (const row of prev) {
      if (row.tier === 'T0' && row.id) coreSpritePersonIds.add(row.id);
    }
  } catch {}
}
const seedCoreFromAssets = coreSpritePersonIds.size === 0;
const customSpritePersonIds = new Set();
for (const filePath of assetFiles) {
  if (!fs.existsSync(filePath)) continue;
  const txt = fs.readFileSync(filePath, 'utf8');
  for (const m of txt.matchAll(/personId:\s*'([^']+)'/g)) {
    if (seedCoreFromAssets) coreSpritePersonIds.add(m[1]);
    customSpritePersonIds.add(m[1]);
  }
  for (const m of txt.matchAll(/^\s*\[\s*'([a-z0-9_]+)'\s*,/gm)) {
    customSpritePersonIds.add(m[1]);
  }
}

// ---------------------------------------------------------------------------
// 3. 时代阶段与原型角色推算（11 档历史期 + 族属文化优先覆盖）
// ---------------------------------------------------------------------------
function inferCultureTag(descRaw, tribeNation) {
  const text = `${descRaw || ''} ${tribeNation || ''}`.toLowerCase();
  if (text.includes('egypt')) return 'egyptian';
  if (text.includes('babylon') || text.includes('chalde')) return 'babylonian';
  if (text.includes('persia') || text.includes('mede')) return 'persian';
  if (text.includes('roman') || text.includes('centurion')) return 'roman';
  if (text.includes('greek') || text.includes('athen')) return 'greek';
  if (text.includes('pharisee') || text.includes('sadducee') || text.includes('scribe') || text.includes('sanhedrin')) {
    return 'jerusalem_religious';
  }
  return undefined;
}

function inferEraForBook(bookId, firstRef, canonicalName, cultureTag) {
  if (cultureTag === 'egyptian' && ['gen', 'exod', '1kgs', '2kgs', '2chr', 'jer'].includes(bookId)) {
    return 'stage3_joseph_egypt';
  }
  if (cultureTag === 'roman') return 'stage5_greco_roman_acts';
  if (cultureTag === 'persian') return 'stage3e_persian_return';
  if (cultureTag === 'babylonian') return 'stage3d_exile_babylon';
  if (cultureTag === 'jerusalem_religious' && ['matt', 'mark', 'luke', 'john', 'acts'].includes(bookId)) {
    return 'stage4b_jerusalem_temple';
  }

  if (bookId === 'gen') {
    const chMatch = (firstRef || '').match(/Gen\.(\d+)/);
    const ch = chMatch ? Number(chMatch[1]) : 1;
    if (ch <= 2 && (canonicalName === 'Adam' || canonicalName === 'Eve')) return 'stage0_eden';
    if (ch <= 11) return 'stage1_skins';
    if (ch === 38) return 'stage2_patriarch_wool'; // 创 38 章为迦南地犹大与他玛，非埃及
    if (ch >= 39) return 'stage3_joseph_egypt';
    return 'stage2_patriarch_wool';
  }
  if (bookId === 'job') return 'stage2_patriarch_wool'; // 约伯记为列祖半游牧社会背景
  if (['exod', 'lev', 'num', 'deut', 'josh', 'judg', 'ruth'].includes(bookId)) {
    return 'stage3b_exodus_bronze';
  }
  if (
    [
      '1sam', '2sam', '1kgs', '2kgs', '1chr', '2chr',
      'ps', 'prov', 'eccl', 'song', 'isa', 'hos', 'joel', 'amos', 'obad', 'jonah', 'mic', 'nah', 'hab', 'zeph',
    ].includes(bookId)
  ) {
    return 'stage3c_iron_kingdom';
  }
  if (['jer', 'lam', 'ezek', 'dan'].includes(bookId)) {
    return 'stage3d_exile_babylon';
  }
  if (['ezra', 'neh', 'esth', 'hag', 'zech', 'mal'].includes(bookId)) {
    return 'stage3e_persian_return';
  }
  if (['matt', 'mark', 'luke', 'john'].includes(bookId)) {
    return 'stage4_galilee_first_century';
  }
  return 'stage5_greco_roman_acts';
}

function inferArchetypeRole(sex, descRaw, eraStage) {
  const desc = (descRaw || '').toLowerCase();
  if (desc.includes('priest') || desc.includes('levite')) return 'priest';
  if (desc.includes('prophet')) return 'prophet';
  if (desc.includes('king') || desc.includes('queen') || desc.includes('ruler')) return 'king';
  if (desc.includes('apostle') || desc.includes('disciple')) return 'apostle';
  if (desc.includes('soldier') || desc.includes('centurion') || desc.includes('captain')) return 'soldier';
  if (desc.includes('teacher') || desc.includes('rabbi') || desc.includes('scribe')) return 'teacher';
  if (sex === 'female') {
    return eraStage.startsWith('stage2') || eraStage.startsWith('stage3') ? 'matriarch' : 'townswoman';
  }
  return eraStage.startsWith('stage2') ? 'patriarch' : 'clansman';
}

// ---------------------------------------------------------------------------
// 4. 合并 TIPNR 具名 + 无名重要个体（2,996 + 58 = 3,054 位）
// ---------------------------------------------------------------------------
const tipnrData = JSON.parse(fs.readFileSync(TIPNR_PATH, 'utf8'));
const allIndividuals = tipnrData.people
  .filter((p) => p.entityType === 'individual' || p.entityType === 'anonymous_individual')
  // 按引用次数降序排列，保证同名人物中主人物优先 1 对 1 认领 footprintId / askbibleId
  .sort((a, b) => (b.references?.length || 0) - (a.references?.length || 0));

/**
 * 人工校正表（按 TIPNR 唯一 ID）。自动配对只看英文名和书卷，遇到同名人物会认错人，这里逐个钉死：
 * - matchName：配对时用的英文名（TIPNR 标准名与通行叫法不同的，如列祖雅各在 TIPNR 里叫 Israel）
 * - askbibleId：直接指定 AskBible 图鉴条目
 * - footprintId：直接指定足迹人物；写 null 表示这个人不是那位足迹人物，禁止按英文名误领
 * - shortId：指定本库短 ID（避免占用同名主角的 ID）
 */
const PERSON_OVERRIDES = {
  'tipnr:Israel@Gen.25.26-Rev=H3478': { matchName: 'Jacob' },
  'tipnr:John@Mat.3.1-Act=G2491G': {
    askbibleId: 'john-the-baptist',
    footprintId: null,
    shortId: 'john_baptist',
  },
  'tipnr:John@Mat.4.21-Rev=G2491H': { askbibleId: '约翰', footprintId: 'john' },
  'tipnr:Joseph@Gen.30.24-Rev=H3130G': { askbibleId: 'joseph-genesis', footprintId: 'joseph' },
  'tipnr:Joseph@Mat.1.16-Jhn=G2501G': {
    askbibleId: 'joseph-gospel',
    footprintId: null,
    shortId: 'joseph_of_nazareth',
  },
  'tipnr:Judas@Mat.10.4-Act=G2455H': {
    askbibleId: 'judas-iscariot',
    footprintId: null,
    shortId: 'judas_iscariot',
  },
  'tipnr:Zechariah@Luk.1.5-=G2197H': {
    askbibleId: 'zechariah-luke',
    footprintId: null,
    shortId: 'zechariah_father_of_john',
  },
  'tipnr:Zechariah@Ezr.5.1-Zec=H2148v': {
    askbibleId: 'zechariah-prophet',
    footprintId: null,
    shortId: 'zechariah_prophet',
  },
  'tipnr:James@Mat.13.55-Jud=G2385I': {
    askbibleId: 'james-apostle',
    footprintId: null,
    shortId: 'james_brother_of_jesus',
  },
};
const askbibleById = new Map(askbibleFigures.map((f) => [f.id, f]));
const overrideAskBibleIds = new Set(
  Object.values(PERSON_OVERRIDES)
    .map((o) => o.askbibleId)
    .filter(Boolean),
);
/** 足迹人物的 ID 只留给本人，同名的其他人不能占 */
const reservedFootprintIds = new Set(footprints.map((f) => f.id));

// 和合本译名回填表（由 scripts/build-person-zh-names.mjs 联网生成后入库）
const ZH_NAMES_PATH = path.join(ROOT, 'scripts/data/person-zh-names.json');
const zhNameByTipnrId = fs.existsSync(ZH_NAMES_PATH)
  ? JSON.parse(fs.readFileSync(ZH_NAMES_PATH, 'utf8'))
  : {};
/** 中文名优先级：足迹人物名 > 图鉴名（不带「族长·」这类前缀的） > 和合本译名回填 > 英文名 */
function resolveZhName(p, matchedFootprint, matchedAskBible) {
  if (matchedFootprint?.name) return matchedFootprint.name;
  const figName = matchedAskBible?.name;
  if (figName && !figName.includes('·')) return figName;
  return zhNameByTipnrId[p.id] || figName || p.canonicalName;
}

const claimedFootprintIds = new Set();
const claimedAskBibleIds = new Set();

const usedShortIds = new Set();
function makeShortId(p, matchedAskBible, matchedFootprint) {
  const forced = PERSON_OVERRIDES[p.id]?.shortId;
  if (forced && !usedShortIds.has(forced)) {
    usedShortIds.add(forced);
    return forced;
  }
  if (matchedFootprint && !usedShortIds.has(matchedFootprint.id)) {
    usedShortIds.add(matchedFootprint.id);
    return matchedFootprint.id;
  }
  if (
    matchedAskBible &&
    /^[a-z0-9_]+$/i.test(matchedAskBible.id) &&
    !usedShortIds.has(matchedAskBible.id.toLowerCase())
  ) {
    const k = matchedAskBible.id.toLowerCase();
    usedShortIds.add(k);
    return k;
  }
  const base = (p.canonicalName || p.uniqueName || 'person')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '') || 'person';
  if (!usedShortIds.has(base) && !reservedFootprintIds.has(base)) {
    usedShortIds.add(base);
    return base;
  }
  const refSlug = (p.firstReference || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  let candidate = `${base}_${refSlug}`;
  let idx = 2;
  while (usedShortIds.has(candidate)) {
    candidate = `${base}_${refSlug}_${idx++}`;
  }
  usedShortIds.add(candidate);
  return candidate;
}

const indexList = [];
const detailsByBook = new Map();
const chapterCastByBook = new Map();
let matchedFootprintCount = 0;
let matchedAskBibleCount = 0;
let namedCount = 0;
let anonCount = 0;
const tierCounts = { T0: 0, T1: 0, T2: 0, T3: 0 };
const testamentCounts = { ot: 0, nt: 0 };

const NT_BOOKS = new Set([
  'matt', 'mark', 'luke', 'john', 'acts', 'rom', '1cor', '2cor', 'gal', 'eph',
  'phil', 'col', '1thess', '2thess', '1tim', '2tim', 'titus', 'phlm', 'heb',
  'jas', '1pet', '2pet', '1john', '2john', '3john', 'jude', 'rev',
]);

for (const p of allIndividuals) {
  const isNamed = Boolean(p.hasProperName);
  if (isNamed) namedCount++;
  else anonCount++;

  const firstRef = p.firstReference || '';
  const refPrefix = firstRef.split('.')[0];
  const firstBookId = REF_PREFIX_TO_66[refPrefix] || normBookId(p.books?.[0]);
  const bookIds = [...new Set((p.books || []).map(normBookId).filter(Boolean))];
  if (!bookIds.includes(firstBookId)) bookIds.unshift(firstBookId);

  const override = PERSON_OVERRIDES[p.id];
  const matchName = override?.matchName || p.canonicalName || '';
  const enLower = matchName.toLowerCase().trim();
  // 同名人物靠书卷区分：图鉴条目的主书卷必须在这个人出现过的书卷里（如先知弥迦 vs 士师记的米迦）
  const candidates = (isNamed ? askbibleByEnLower.get(enLower) || [] : []).filter(
    (c) => !overrideAskBibleIds.has(c.id),
  );
  let matchedAskBible = null;
  if (override?.askbibleId) {
    matchedAskBible = askbibleById.get(override.askbibleId) || null;
  } else {
    matchedAskBible =
      candidates.find(
        (c) => !claimedAskBibleIds.has(c.id) && bookIds.includes(normBookId(c.primaryBookId)),
      ) || null;
  }
  if (matchedAskBible) claimedAskBibleIds.add(matchedAskBible.id);

  let matchedFootprint = null;
  if (isNamed && override?.footprintId !== null) {
    // 按英文名兜底只在两种情况下允许：已配到图鉴本人，或图鉴里根本没有这个名字
    const allowIdFallback = Boolean(matchedAskBible) || candidates.length === 0;
    const fpCandidate =
      (override?.footprintId && footprintById.get(override.footprintId)) ||
      (matchedAskBible && footprintByName.get(matchedAskBible.name)) ||
      (allowIdFallback && footprintById.get(enLower)) ||
      null;
    if (fpCandidate && !claimedFootprintIds.has(fpCandidate.id)) {
      matchedFootprint = fpCandidate;
      claimedFootprintIds.add(fpCandidate.id);
    }
  }

  const shortId = makeShortId(p, matchedAskBible, matchedFootprint);
  const isCoreSprite = coreSpritePersonIds.has(shortId);
  const hasCustomSprite = customSpritePersonIds.has(shortId);
  const refCount = (p.references || []).length;

  let tier = 'T3';
  if (isCoreSprite || matchedFootprint) {
    tier = 'T0';
  } else if (matchedAskBible || refCount >= 10) {
    tier = 'T1';
  } else if (refCount >= 2) {
    tier = 'T2';
  }

  if (matchedFootprint) matchedFootprintCount++;
  if (matchedAskBible) matchedAskBibleCount++;
  tierCounts[tier]++;
  if (NT_BOOKS.has(firstBookId)) testamentCounts.nt++;
  else testamentCounts.ot++;

  const cultureTag = inferCultureTag(
    p.identityDescriptionRaw,
    p.relationshipsRaw?.tribeNation,
  );
  const eraStage = inferEraForBook(firstBookId, firstRef, p.canonicalName, cultureTag);
  const eraStages = [
    ...new Set(
      bookIds.map((bId) => inferEraForBook(bId, firstRef, p.canonicalName, cultureTag)),
    ),
  ];
  if (!eraStages.includes(eraStage)) eraStages.unshift(eraStage);
  const sex = p.sex === 'male' || p.sex === 'female' ? p.sex : 'unknown';
  const archetypeRole = inferArchetypeRole(sex, p.identityDescriptionRaw, eraStage);

  const chapters = [
    ...new Set(
      (p.references || [])
        .map((r) => {
          const parts = r.split('.');
          return parts.length >= 2 ? `${parts[0]}.${parts[1]}` : r;
        })
        .filter(Boolean),
    ),
  ];

  const indexEntry = {
    id: shortId,
    tipnrId: p.id,
    isNamed,
    name: {
      zh: resolveZhName(p, matchedFootprint, matchedAskBible),
      en: PERSON_OVERRIDES[p.id]?.matchName || p.canonicalName,
      original: p.originalLanguageForms?.[0] || undefined,
      uStrong: p.uStrong || undefined,
    },
    sex,
    entityType: 'individual',
    tier,
    firstBookId,
    firstRef,
    bookIds,
    eraStage,
    eraStages,
    cultureTag,
    archetypeRole,
    hasCustomSprite,
    footprintId: matchedFootprint?.id,
    askbibleId: matchedAskBible?.id,
  };
  indexList.push(indexEntry);

  const detailEntry = {
    ...indexEntry,
    title: matchedFootprint?.title || undefined,
    summary: matchedFootprint?.summary || matchedAskBible?.summary || undefined,
    identityDescriptionRaw: p.identityDescriptionRaw || undefined,
    aliases: p.aliases?.length ? p.aliases : undefined,
    chapters,
    family: p.relationshipsRaw
      ? {
          parentsRaw: p.relationshipsRaw.parents || undefined,
          siblingsRaw: p.relationshipsRaw.siblings || undefined,
          partnersRaw: p.relationshipsRaw.partners || undefined,
          offspringRaw: p.relationshipsRaw.offspring || undefined,
          tribeOrNation: p.relationshipsRaw.tribeNation || undefined,
        }
      : undefined,
    requiresIdentityReview: Boolean(p.requiresIdentityReview),
    humanPortraitAllowed: Boolean(p.humanPortraitAllowed),
  };

  for (const bId of bookIds) {
    if (!detailsByBook.has(bId)) detailsByBook.set(bId, []);
    detailsByBook.get(bId).push(detailEntry);
  }

  // 构建按书卷+章节的出场人物倒排索引（全书 1,189 章可联动列出该章所有人物）
  const refsByBookChapter = new Map();
  for (const ref of p.references || []) {
    const parts = ref.split('.');
    if (parts.length < 2) continue;
    const bId = REF_PREFIX_TO_66[parts[0]];
    const chNum = parts[1];
    if (!bId || !/^\d+$/.test(chNum)) continue;
    const key = `${bId}:${chNum}`;
    if (!refsByBookChapter.has(key)) refsByBookChapter.set(key, []);
    refsByBookChapter.get(key).push(ref);
  }
  for (const [key, refsInChapter] of refsByBookChapter.entries()) {
    const [bId, chNum] = key.split(':');
    if (!chapterCastByBook.has(bId)) chapterCastByBook.set(bId, {});
    const bookMap = chapterCastByBook.get(bId);
    if (!bookMap[chNum]) bookMap[chNum] = [];
    bookMap[chNum].push({
      personId: shortId,
      tipnrId: p.id,
      isNamed,
      zhName: indexEntry.name.zh,
      enName: indexEntry.name.en,
      tier,
      eraStage: inferEraForBook(bId, `${refsInChapter[0]}`, p.canonicalName, cultureTag),
      archetypeRole,
      hasCustomSprite,
      refsInChapter,
    });
  }
}

// ---------------------------------------------------------------------------
// 5. 写入 public/data/persons/
// ---------------------------------------------------------------------------
fs.rmSync(OUT_BY_BOOK_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_BY_BOOK_DIR, { recursive: true });
fs.rmSync(OUT_BY_CHAPTER_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_BY_CHAPTER_DIR, { recursive: true });

fs.writeFileSync(path.join(OUT_DIR, 'persons-index.json'), JSON.stringify(indexList));

for (const [bId, list] of detailsByBook.entries()) {
  fs.writeFileSync(path.join(OUT_BY_BOOK_DIR, `${bId}.json`), JSON.stringify(list));
}

const TIER_RANK = { T0: 0, T1: 1, T2: 2, T3: 3 };
let chaptersWithCast = 0;
for (const [bId, bookMap] of chapterCastByBook.entries()) {
  for (const ch of Object.keys(bookMap)) {
    chaptersWithCast++;
    bookMap[ch].sort(
      (a, b) =>
        TIER_RANK[a.tier] - TIER_RANK[b.tier] ||
        b.refsInChapter.length - a.refsInChapter.length,
    );
  }
  fs.writeFileSync(path.join(OUT_BY_CHAPTER_DIR, `${bId}.json`), JSON.stringify(bookMap));
}

const stats = {
  generatedAt: new Date().toISOString(),
  totalRecords: tipnrData.people.length,
  namedIndividuals: namedCount,
  anonymousIndividuals: anonCount,
  totalIndividuals: indexList.length,
  byTier: tierCounts,
  byTestament: testamentCounts,
  matchedFootprintCount,
  matchedAskBibleCount,
  customSpriteCount: customSpritePersonIds.size,
  booksCovered: detailsByBook.size,
  chaptersWithCast,
};
fs.writeFileSync(path.join(OUT_DIR, 'registry-stats.json'), JSON.stringify(stats, null, 2));

console.log('✅ 标准圣经人物库构建完成:', JSON.stringify(stats));
