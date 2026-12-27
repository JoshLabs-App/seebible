// 看到 · 圣经世界（SeeBible · 3D Bible Atlas）Open Web 目录与路由元数据解析（纯 ESM，零前端依赖）

import { MUSEUM_CITY_META } from './museum-halls.generated.js';

export const PRODUCT_ORIGIN = 'https://kd.askbible.me';
export const PRODUCT_NAME = 'SeeBible · 3D Bible Atlas';
export const PRODUCT_NAME_ZH = '看到 · 圣经世界';
export const MCP_PROTOCOL_VERSION = '2025-03-26';
export const MCP_SERVER_VERSION = '1.0.0';

/** 正典 66 卷规范索引（id 与前端 src/data/bibleBooks66.ts 保持一致） */
export const CANON_BOOKS = [
  { id: 'gen', usfm: 'GEN', zh: '创世记', short: '创', en: 'Genesis', chapters: 50, testament: 'ot' },
  { id: 'exod', usfm: 'EXO', zh: '出埃及记', short: '出', en: 'Exodus', chapters: 40, testament: 'ot' },
  { id: 'lev', usfm: 'LEV', zh: '利未记', short: '利', en: 'Leviticus', chapters: 27, testament: 'ot' },
  { id: 'num', usfm: 'NUM', zh: '民数记', short: '民', en: 'Numbers', chapters: 36, testament: 'ot' },
  { id: 'deut', usfm: 'DEU', zh: '申命记', short: '申', en: 'Deuteronomy', chapters: 34, testament: 'ot' },
  { id: 'josh', usfm: 'JOS', zh: '约书亚记', short: '书', en: 'Joshua', chapters: 24, testament: 'ot' },
  { id: 'judg', usfm: 'JDG', zh: '士师记', short: '士', en: 'Judges', chapters: 21, testament: 'ot' },
  { id: 'ruth', usfm: 'RUT', zh: '路得记', short: '得', en: 'Ruth', chapters: 4, testament: 'ot' },
  { id: '1sam', usfm: '1SA', zh: '撒母耳记上', short: '撒上', en: '1 Samuel', chapters: 31, testament: 'ot' },
  { id: '2sam', usfm: '2SA', zh: '撒母耳记下', short: '撒下', en: '2 Samuel', chapters: 24, testament: 'ot' },
  { id: '1kgs', usfm: '1KI', zh: '列王纪上', short: '王上', en: '1 Kings', chapters: 22, testament: 'ot' },
  { id: '2kgs', usfm: '2KI', zh: '列王纪下', short: '王下', en: '2 Kings', chapters: 25, testament: 'ot' },
  { id: '1chr', usfm: '1CH', zh: '历代志上', short: '代上', en: '1 Chronicles', chapters: 29, testament: 'ot' },
  { id: '2chr', usfm: '2CH', zh: '历代志下', short: '代下', en: '2 Chronicles', chapters: 36, testament: 'ot' },
  { id: 'ezra', usfm: 'EZR', zh: '以斯拉记', short: '拉', en: 'Ezra', chapters: 10, testament: 'ot' },
  { id: 'neh', usfm: 'NEH', zh: '尼希米记', short: '尼', en: 'Nehemiah', chapters: 13, testament: 'ot' },
  { id: 'esth', usfm: 'EST', zh: '以斯帖记', short: '斯', en: 'Esther', chapters: 10, testament: 'ot' },
  { id: 'job', usfm: 'JOB', zh: '约伯记', short: '伯', en: 'Job', chapters: 42, testament: 'ot' },
  { id: 'ps', usfm: 'PSA', zh: '诗篇', short: '诗', en: 'Psalms', chapters: 150, testament: 'ot' },
  { id: 'prov', usfm: 'PRO', zh: '箴言', short: '箴', en: 'Proverbs', chapters: 31, testament: 'ot' },
  { id: 'eccl', usfm: 'ECC', zh: '传道书', short: '传', en: 'Ecclesiastes', chapters: 12, testament: 'ot' },
  { id: 'song', usfm: 'SNG', zh: '雅歌', short: '歌', en: 'Song of Solomon', chapters: 8, testament: 'ot' },
  { id: 'isa', usfm: 'ISA', zh: '以赛亚书', short: '赛', en: 'Isaiah', chapters: 66, testament: 'ot' },
  { id: 'jer', usfm: 'JER', zh: '耶利米书', short: '耶', en: 'Jeremiah', chapters: 52, testament: 'ot' },
  { id: 'lam', usfm: 'LAM', zh: '耶利米哀歌', short: '哀', en: 'Lamentations', chapters: 5, testament: 'ot' },
  { id: 'ezek', usfm: 'EZK', zh: '以西结书', short: '结', en: 'Ezekiel', chapters: 48, testament: 'ot' },
  { id: 'dan', usfm: 'DAN', zh: '但以理书', short: '但', en: 'Daniel', chapters: 12, testament: 'ot' },
  { id: 'hos', usfm: 'HOS', zh: '何西阿书', short: '何', en: 'Hosea', chapters: 14, testament: 'ot' },
  { id: 'joel', usfm: 'JOL', zh: '约珥书', short: '珥', en: 'Joel', chapters: 3, testament: 'ot' },
  { id: 'amos', usfm: 'AMO', zh: '阿摩司书', short: '摩', en: 'Amos', chapters: 9, testament: 'ot' },
  { id: 'obad', usfm: 'OBA', zh: '俄巴底亚书', short: '俄', en: 'Obadiah', chapters: 1, testament: 'ot' },
  { id: 'jonah', usfm: 'JON', zh: '约拿书', short: '拿', en: 'Jonah', chapters: 4, testament: 'ot' },
  { id: 'mic', usfm: 'MIC', zh: '弥迦书', short: '弥', en: 'Micah', chapters: 7, testament: 'ot' },
  { id: 'nah', usfm: 'NAM', zh: '那鸿书', short: '鸿', en: 'Nahum', chapters: 3, testament: 'ot' },
  { id: 'hab', usfm: 'HAB', zh: '哈巴谷书', short: '哈', en: 'Habakkuk', chapters: 3, testament: 'ot' },
  { id: 'zeph', usfm: 'ZEP', zh: '西番雅书', short: '番', en: 'Zephaniah', chapters: 3, testament: 'ot' },
  { id: 'hag', usfm: 'HAG', zh: '哈该书', short: '该', en: 'Haggai', chapters: 2, testament: 'ot' },
  { id: 'zech', usfm: 'ZEC', zh: '撒迦利亚书', short: '亚', en: 'Zechariah', chapters: 14, testament: 'ot' },
  { id: 'mal', usfm: 'MAL', zh: '玛拉基书', short: '玛', en: 'Malachi', chapters: 4, testament: 'ot' },
  { id: 'matt', usfm: 'MAT', zh: '马太福音', short: '太', en: 'Matthew', chapters: 28, testament: 'nt' },
  { id: 'mark', usfm: 'MRK', zh: '马可福音', short: '可', en: 'Mark', chapters: 16, testament: 'nt' },
  { id: 'luke', usfm: 'LUK', zh: '路加福音', short: '路', en: 'Luke', chapters: 24, testament: 'nt' },
  { id: 'john', usfm: 'JHN', zh: '约翰福音', short: '约', en: 'John', chapters: 21, testament: 'nt' },
  { id: 'acts', usfm: 'ACT', zh: '使徒行传', short: '徒', en: 'Acts', chapters: 28, testament: 'nt' },
  { id: 'rom', usfm: 'ROM', zh: '罗马书', short: '罗', en: 'Romans', chapters: 16, testament: 'nt' },
  { id: '1cor', usfm: '1CO', zh: '哥林多前书', short: '林前', en: '1 Corinthians', chapters: 16, testament: 'nt' },
  { id: '2cor', usfm: '2CO', zh: '哥林多后书', short: '林后', en: '2 Corinthians', chapters: 13, testament: 'nt' },
  { id: 'gal', usfm: 'GAL', zh: '加拉太书', short: '加', en: 'Galatians', chapters: 6, testament: 'nt' },
  { id: 'eph', usfm: 'EPH', zh: '以弗所书', short: '弗', en: 'Ephesians', chapters: 6, testament: 'nt' },
  { id: 'phil', usfm: 'PHP', zh: '腓立比书', short: '腓', en: 'Philippians', chapters: 4, testament: 'nt' },
  { id: 'col', usfm: 'COL', zh: '歌罗西书', short: '西', en: 'Colossians', chapters: 4, testament: 'nt' },
  { id: '1thess', usfm: '1TH', zh: '帖撒罗尼迦前书', short: '帖前', en: '1 Thessalonians', chapters: 5, testament: 'nt' },
  { id: '2thess', usfm: '2TH', zh: '帖撒罗尼迦后书', short: '帖后', en: '2 Thessalonians', chapters: 3, testament: 'nt' },
  { id: '1tim', usfm: '1TI', zh: '提摩太前书', short: '提前', en: '1 Timothy', chapters: 6, testament: 'nt' },
  { id: '2tim', usfm: '2TI', zh: '提摩太后书', short: '提后', en: '2 Timothy', chapters: 4, testament: 'nt' },
  { id: 'titus', usfm: 'TIT', zh: '提多书', short: '多', en: 'Titus', chapters: 3, testament: 'nt' },
  { id: 'phlm', usfm: 'PHM', zh: '腓利门书', short: '门', en: 'Philemon', chapters: 1, testament: 'nt' },
  { id: 'heb', usfm: 'HEB', zh: '希伯来书', short: '来', en: 'Hebrews', chapters: 13, testament: 'nt' },
  { id: 'jas', usfm: 'JAS', zh: '雅各书', short: '雅', en: 'James', chapters: 5, testament: 'nt' },
  { id: '1pet', usfm: '1PE', zh: '彼得前书', short: '彼前', en: '1 Peter', chapters: 5, testament: 'nt' },
  { id: '2pet', usfm: '2PE', zh: '彼得后书', short: '彼后', en: '2 Peter', chapters: 3, testament: 'nt' },
  { id: '1john', usfm: '1JN', zh: '约翰一书', short: '约一', en: '1 John', chapters: 5, testament: 'nt' },
  { id: '2john', usfm: '2JN', zh: '约翰二书', short: '约二', en: '2 John', chapters: 1, testament: 'nt' },
  { id: '3john', usfm: '3JN', zh: '约翰三书', short: '约三', en: '3 John', chapters: 1, testament: 'nt' },
  { id: 'jude', usfm: 'JUD', zh: '犹大书', short: '犹', en: 'Jude', chapters: 1, testament: 'nt' },
  { id: 'rev', usfm: 'REV', zh: '启示录', short: '启', en: 'Revelation', chapters: 22, testament: 'nt' },
];

const BOOK_LOOKUP = new Map();
for (const b of CANON_BOOKS) {
  BOOK_LOOKUP.set(b.id.toLowerCase(), b);
  BOOK_LOOKUP.set(b.usfm.toLowerCase(), b);
  BOOK_LOOKUP.set(b.zh.toLowerCase(), b);
  BOOK_LOOKUP.set(b.short.toLowerCase(), b);
  BOOK_LOOKUP.set(b.en.toLowerCase(), b);
}
BOOK_LOOKUP.set('exo', CANON_BOOKS[1]);
BOOK_LOOKUP.set('deu', CANON_BOOKS[4]);
BOOK_LOOKUP.set('1ki', CANON_BOOKS[10]);
BOOK_LOOKUP.set('mat', CANON_BOOKS[39]);
BOOK_LOOKUP.set('mrk', CANON_BOOKS[40]);
BOOK_LOOKUP.set('luk', CANON_BOOKS[41]);
BOOK_LOOKUP.set('jhn', CANON_BOOKS[42]);
BOOK_LOOKUP.set('act', CANON_BOOKS[43]);

export function resolveBook(input) {
  if (!input) return null;
  const key = String(input).trim().toLowerCase();
  return BOOK_LOOKUP.get(key) || null;
}

export function toBeatBookSlug(bookId) {
  if (bookId === 'exod') return 'exo';
  if (bookId === 'deut') return 'deu';
  return bookId;
}

/** 与 src/utils/shortLinks.ts 对齐的 21 条策展地标、实景与 3D 建筑实验室短链 */
export const CURATED_PLACES = [
  {
    slug: 'atlas',
    aliases: ['atlas', 'map', 'earth', '大地图', '无缝地球'],
    kind: 'atlas',
    titleZh: '无缝 3D 圣经地球',
    titleEn: 'Seamless 3D Bible Earth',
    description: '从真实 30m 圣地 DEM 高程无缝缩放到中东古商道、地球与宇宙星空的活圣经大地图。',
    lat: 31.78,
    lon: 35.23,
    era: '创世记至启示录（全时代）',
    scriptureRef: '创 1–启 22',
    museumCityId: null,
  },
  {
    slug: 'museum',
    aliases: ['museum', '圣经博物馆'],
    kind: 'museum',
    titleZh: '圣经博物馆资料库',
    titleEn: 'SeeBible Archaeology Museum',
    description: '覆盖耶路撒冷、巴比伦、迦百农、吾珥、埃及与歌珊、西奈、耶利哥、尼尼微、伯利恒、雅典与罗马，另有「文物印证圣经」专题馆：12 座展馆、125 件文物与遗址，可直达地图现场。',
    lat: 31.778,
    lon: 35.2354,
    era: '创世至新约全本',
    scriptureRef: '创 11–启 1',
    museumCityId: 'jerusalem',
  },
  {
    slug: 'jerusalem',
    aliases: ['jerusalem', 'temple', 'kingdom', 'solomon', '耶路撒冷', '圣殿', '所罗门圣殿'],
    kind: 'scene',
    titleZh: '耶路撒冷 · 圣殿山与古城',
    titleEn: 'Jerusalem & Temple Mount',
    description: '按真实比例与考古轮廓复原大卫城、所罗门第一圣殿、希西家扩建、尼希米城墙与希律第二圣殿四期演进。',
    lat: 31.778,
    lon: 35.2354,
    era: '王国时期至第二圣殿时期',
    scriptureRef: '撒下 5 · 王上 6–8 · 尼 3 · 约 2',
    museumCityId: 'jerusalem',
  },
  {
    slug: 'capernaum',
    aliases: ['capernaum', 'capernaum_shore', '迦百农', 'jbn'],
    kind: 'scene',
    titleZh: '迦百农 · 加利利海北岸',
    titleEn: 'Capernaum · Sea of Galilee',
    description: '一世纪黑玄武岩渔村、彼得岳母家遗址与白石会堂基址下的公元一世纪会堂地层。',
    lat: 32.8806,
    lon: 35.575,
    era: '四福音 · 耶稣加利利传道',
    scriptureRef: '太 4:13 · 可 1:21 · 路 4:31',
    museumCityId: 'capernaum',
  },
  {
    slug: 'galilee',
    aliases: ['galilee', 'galilee_midlake', '加利利海', '加利利'],
    kind: 'scene',
    titleZh: '加利利海 · 湖心古渔舟',
    titleEn: 'Sea of Galilee',
    description: '海拔 -212 米内陆裂谷淡水湖，按 1986 年基诺萨尔出土一世纪渔舟复原耶稣平静风浪实景。',
    lat: 32.823,
    lon: 35.588,
    era: '四福音 · 耶稣生平',
    scriptureRef: '可 4:35–41 · 太 8:23–27',
    museumCityId: 'capernaum',
  },
  {
    slug: 'beatitudes',
    aliases: ['beatitudes', 'beatitudes_hill', '八福山'],
    kind: 'scene',
    titleZh: '八福山',
    titleEn: 'Mount of Beatitudes',
    description: '加利利海西北坡天然圆形草坡剧场地形，耶稣向门徒与众人宣讲登山宝训。',
    lat: 32.8809,
    lon: 35.5559,
    era: '四福音 · 登山宝训',
    scriptureRef: '太 5–7',
    museumCityId: 'capernaum',
  },
  {
    slug: 'penuel',
    aliases: ['penuel', 'penuel_jabbok', 'jabbok', 'jabbok_plain', 'gen33', 'ch33', '毗努伊勒', '雅博渡口', '雅博', '创33'],
    kind: 'scene',
    titleZh: '雅博渡口 · 毗努伊勒',
    titleEn: 'Penuel & Jabbok Ford',
    description: '创世记 32–33 章雅各在雅博河渡口与神较力改名以色列、次日清晨与以扫兄弟相拥和好之地。',
    lat: 32.186,
    lon: 35.619,
    era: '列祖时期',
    scriptureRef: '创 32:22–33:16',
    museumCityId: null,
  },
  {
    slug: 'succoth',
    aliases: ['succoth', '疏割'],
    kind: 'scene',
    titleZh: '疏割',
    titleEn: 'Succoth',
    description: '雅各从毗努伊勒渡河后向西迁至约旦河东谷地搭建棚屋牧养牲畜之处（代尔阿拉废丘一带）。',
    lat: 32.192,
    lon: 35.621,
    era: '列祖至士师时期',
    scriptureRef: '创 33:17 · 士 8:5',
    museumCityId: null,
  },
  {
    slug: 'shechem',
    aliases: ['shechem', '示剑'],
    kind: 'scene',
    titleZh: '示剑',
    titleEn: 'Shechem',
    description: '基利心山与以巴路山之间的中央山地走廊重镇，雅各在此支搭帐棚、买地并筑伊勒伊罗伊以色列坛。',
    lat: 32.2136,
    lon: 35.2819,
    era: '列祖至王国时期',
    scriptureRef: '创 12:6 · 创 33:18–20 · 书 24',
    museumCityId: null,
  },
  {
    slug: 'seir',
    aliases: ['seir', 'seir_fork', '西珥'],
    kind: 'scene',
    titleZh: '西珥山路分叉口',
    titleEn: 'Mount Seir',
    description: '以东高原红砂岩山地，创 33 章雅各与以扫和解分别后以扫返回西珥之路。',
    lat: 30.3285,
    lon: 35.4444,
    era: '列祖时期',
    scriptureRef: '创 33:16 · 创 36:8',
    museumCityId: null,
  },
  {
    slug: 'creation',
    aliases: ['creation', '创世', '起初'],
    kind: 'scene',
    titleZh: '创世之初 · 六日受造实景',
    titleEn: 'Creation · Six Days',
    description: '按《创世记》第 1 章第 0 至 6 日严格受造次序呈现光暗、穹苍、陆海、草木果树、天体与百兽始祖。',
    lat: null,
    lon: null,
    era: '太初创造',
    scriptureRef: '创 1:1–31',
    museumCityId: null,
  },
  {
    slug: 'moriah',
    aliases: ['moriah', '摩利亚山', '摩利亚'],
    kind: 'scene',
    titleZh: '摩利亚山',
    titleEn: 'Mount Moriah',
    description: '创世记 22 章亚伯拉罕献以撒之地，「耶和华以勒」在此应验，日后成为所罗门建圣殿之基址。',
    lat: 31.7781,
    lon: 35.2354,
    era: '列祖时期',
    scriptureRef: '创 22:2–14 · 代下 3:1',
    museumCityId: 'jerusalem',
  },
  {
    slug: 'sinai',
    aliases: ['sinai', 'sinai_summit', 'exodus', '西奈山', '西奈', '出埃及'],
    kind: 'scene',
    titleZh: '西奈山与旷野营地',
    titleEn: 'Mount Sinai',
    description: '南西奈红褐花岗岩断崖山麓，以色列人安营领受十诫律法并照山上指示样式建造会幕。',
    lat: 28.5392,
    lon: 33.975,
    era: '出埃及与旷野',
    scriptureRef: '出 19–40',
    museumCityId: 'sinai_tabernacle',
  },
  {
    slug: 'carmel',
    aliases: ['carmel', '迦密山', '迦密'],
    kind: 'scene',
    titleZh: '迦密山',
    titleEn: 'Mount Carmel',
    description: '俯瞰耶斯列平原与地中海的石灰岩山脊，以利亚在十二块石头筑的坛前祈求降火显明耶和华是神。',
    lat: 32.7386,
    lon: 35.0442,
    era: '王国分裂时期',
    scriptureRef: '王上 18:19–46',
    museumCityId: null,
  },
  {
    slug: 'calvary',
    aliases: ['calvary', 'golgotha', '各各他', '髑髅地'],
    kind: 'scene',
    titleZh: '各各他 · 第二城墙外',
    titleEn: 'Calvary (Golgotha)',
    description: '主后 30 年耶路撒冷第二道北墙外城门旁的采石坡地与花园空墓，严格遵循《约翰福音》19:20「离城相近」。',
    lat: 31.7785,
    lon: 35.2296,
    era: '四福音 · 受难与复活',
    scriptureRef: '约 19:17–42 · 路 23–24',
    museumCityId: 'jerusalem',
  },
  {
    slug: 'athens',
    aliases: ['athens', 'areopagus', 'areopagus_hill', 'athens_agora', '雅典', '亚略巴古'],
    kind: 'scene',
    titleZh: '雅典 · 亚略巴古',
    titleEn: 'Athens & Areopagus',
    description: '雅典卫城西北大理石岩丘与古市集柱廊，保罗在「未识之神」坛前向哲学家传讲创造万物的主。',
    lat: 37.9722,
    lon: 23.7233,
    era: '使徒行传 · 保罗第二次旅行',
    scriptureRef: '徒 17:16–34',
    museumCityId: 'athens_ephesus',
  },
  {
    slug: 'patmos',
    aliases: ['patmos', '拔摩岛', '拔摩'],
    kind: 'scene',
    titleZh: '拔摩海岛',
    titleEn: 'Island of Patmos',
    description: '爱琴海东南火山岩小岛，使徒约翰在此见七金灯台与新耶路撒冷异象并写下《启示录》。',
    lat: 37.309,
    lon: 26.547,
    era: '启示录 · 使徒晚期',
    scriptureRef: '启 1:9–20 · 启 21',
    museumCityId: 'rome_patmos',
  },
  {
    slug: 'tabernacle',
    aliases: ['tabernacle', 'sinai_tabernacle', '会幕', '旷野会幕'],
    kind: 'lab',
    titleZh: '西奈旷野会幕 3D 剖面',
    titleEn: 'Wilderness Tabernacle 3D',
    description: '按《出埃及记》25–27 章肘尺精确复原外院、铜祭坛、洗濯盆、圣所金灯台陈设饼桌香坛与至圣所约柜。',
    lat: 28.5392,
    lon: 33.975,
    era: '出埃及与旷野',
    scriptureRef: '出 25–27 · 出 40',
    museumCityId: 'sinai_tabernacle',
  },
  {
    slug: 'ark',
    aliases: ['ark', 'noah_ark', 'noah', '方舟', '诺亚方舟'],
    kind: 'lab',
    titleZh: '诺亚方舟 3D 结构剖面',
    titleEn: 'Noah’s Ark 3D',
    description: '按创 6:15「长三百肘、宽五十肘、高三十肘」三层歌斐木舱室与内外抹松香比例建立的 3D 剖面模型。',
    lat: 39.7,
    lon: 44.3,
    era: '太古洪水时期',
    scriptureRef: '创 6:14–22 · 创 8:4',
    museumCityId: 'ur_shinar',
  },
  {
    slug: 'synagogue',
    aliases: ['synagogue', 'capernaum_synagogue', '迦百农会堂', '会堂'],
    kind: 'lab',
    titleZh: '迦百农会堂 3D 剖面',
    titleEn: 'Capernaum Synagogue 3D',
    description: '对照一世纪黑玄武岩会堂底层遗迹与晚期白石灰岩柱廊会堂建筑构造。',
    lat: 32.8806,
    lon: 35.575,
    era: '四福音 · 新约加利利',
    scriptureRef: '可 1:21 · 约 6:59',
    museumCityId: 'capernaum',
  },
  {
    slug: 'herod_temple',
    aliases: ['herod_temple', 'solomon_vs_herod', '圣殿剖面', '圣殿比例'],
    kind: 'lab',
    titleZh: '所罗门与希律圣殿 3D 比例对比',
    titleEn: 'Solomon vs Herod Temple 3D',
    description: '同比例三维对照第一圣殿（500×500 肘台基、20×20 肘铜坛）与希律第二圣殿（488×280 米巨台、32×32 肘白石坛）。',
    lat: 31.778,
    lon: 35.2354,
    era: '王国至第二圣殿时期',
    scriptureRef: '王上 6 · 结 40 · 约 2:20',
    museumCityId: 'jerusalem',
  },
];

const PLACE_ALIAS_MAP = new Map();
for (const place of CURATED_PLACES) {
  PLACE_ALIAS_MAP.set(place.slug.toLowerCase(), place);
  for (const a of place.aliases) {
    PLACE_ALIAS_MAP.set(a.trim().toLowerCase(), place);
  }
}

export function resolveCuratedPlace(rawSlug) {
  if (!rawSlug) return null;
  return PLACE_ALIAS_MAP.get(String(rawSlug).trim().toLowerCase()) || null;
}

// 展馆名录由数据包生成（npm run museum:pack），新开的馆不用再来这里补
export { MUSEUM_CITY_META };
export const MUSEUM_HALL_COUNT = Object.keys(MUSEUM_CITY_META).length;

/** 拆出规范路径段（支持 /p/<slug>、/to/<slug>、/place/<slug>） */
export function extractSlugSegment(pathname) {
  const clean = String(pathname || '/').split('?')[0].replace(/\/+$/, '') || '/';
  if (clean === '/') return null;
  const parts = clean.split('/').filter(Boolean);
  if (parts.length === 0) return null;
  const first = parts[0].toLowerCase();
  const seg = (first === 'p' || first === 'to' || first === 'place') && parts[1] ? parts[1] : parts[0];
  try {
    return decodeURIComponent(seg).trim();
  } catch {
    return seg.trim();
  }
}

export function resolveRouteMeta(pathname, origin = PRODUCT_ORIGIN) {
  const cleanOrigin = String(origin || PRODUCT_ORIGIN).replace(/\/+$/, '');
  const cleanPath = String(pathname || '/').split('?')[0].replace(/\/+$/, '') || '/';

  if (cleanPath === '/' || cleanPath === '/index.html') {
    return {
      kind: 'website',
      title: `${PRODUCT_NAME_ZH} (${PRODUCT_NAME})`,
      description: `真实 3D 圣地高程地形、全本 66 卷历史路线、${MUSEUM_HALL_COUNT} 座圣经考古展馆与 7 时代互动实景地图。`,
      summary: '看到 · 圣经世界（SeeBible · 3D Bible Atlas）将圣经全本 66 卷铺展在真实 30m 圣地高程三维地球之上，提供多时代古城复原、人物索引、逐节伴读与开放只读数据接口。',
      url: `${cleanOrigin}/`,
    };
  }

  const museumCityMatch = cleanPath.match(/^\/museum\/([a-z0-9_-]+)$/i);
  if (museumCityMatch) {
    const cityId = museumCityMatch[1].toLowerCase();
    const meta = MUSEUM_CITY_META[cityId];
    if (meta) {
      return {
        kind: 'museum',
        cityId,
        title: `${meta.zh}馆 · 圣经博物馆 | ${PRODUCT_NAME_ZH}`,
        description: `${meta.zh}（${meta.en}）S 级历史考古资料馆藏、经文/古文献溯源与 3D 现场细节直达。`,
        summary: `${meta.zh}（${meta.en}）专题展馆收录该地考古定案卡、原典出处、确定度分级与 3D 城邑实景锚点。`,
        url: `${cleanOrigin}/museum/${cityId}`,
      };
    }
  }

  const bookPathMatch = cleanPath.match(/^\/book\/([^/]+)$/i);
  if (bookPathMatch) {
    const book = resolveBook(decodeURIComponent(bookPathMatch[1]));
    if (book) {
      return {
        kind: 'book',
        book,
        title: `${book.zh} (${book.en}) · 3D 圣经地图 | ${PRODUCT_NAME_ZH}`,
        description: `查看《${book.zh}》（${book.en}，共 ${book.chapters} 章）在真实 3D 圣地高程地图上的地理位置、迁徙路线与经文分幕。`,
        summary: `《${book.zh}》（${book.en}）全卷共 ${book.chapters} 章，可在圣经世界 3D 地形中浏览历史路线、人物出场与各章分幕现场。`,
        url: `${cleanOrigin}/${book.id}`,
      };
    }
  }

  const seg = extractSlugSegment(cleanPath);
  if (seg) {
    const place = resolveCuratedPlace(seg);
    if (place) {
      return {
        kind: place.kind === 'museum' ? 'museum' : 'place',
        place,
        title: `${place.titleZh} (${place.titleEn}) | ${PRODUCT_NAME_ZH}`,
        description: place.description,
        summary: `${place.titleZh}（${place.titleEn}）· ${place.era}（${place.scriptureRef}）：${place.description}`,
        url: `${cleanOrigin}/${place.slug}`,
      };
    }

    const book = resolveBook(seg);
    if (book) {
      return {
        kind: 'book',
        book,
        title: `${book.zh} (${book.en}) · 3D 圣经地图 | ${PRODUCT_NAME_ZH}`,
        description: `查看《${book.zh}》（${book.en}，共 ${book.chapters} 章）在真实 3D 圣地高程地图上的地理位置、迁徙路线与经文分幕。`,
        summary: `《${book.zh}》（${book.en}）全卷共 ${book.chapters} 章，可在圣经世界 3D 地形中浏览历史路线、人物出场与各章分幕现场。`,
        url: `${cleanOrigin}/${book.id}`,
      };
    }
  }

  return {
    kind: 'website',
    title: `${PRODUCT_NAME_ZH} (${PRODUCT_NAME})`,
    description: `真实 3D 圣地高程地形、全本 66 卷历史路线、${MUSEUM_HALL_COUNT} 座圣经考古展馆与 7 时代互动实景地图。`,
    summary: '看到 · 圣经世界（SeeBible · 3D Bible Atlas）提供真实 3D 圣地高程、66 卷路线、博物馆考据与开放只读数据接口。',
    url: `${cleanOrigin}${cleanPath}`,
  };
}
