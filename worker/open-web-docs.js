// 看到 · 圣经世界 Open Web 文档、Sitemap、LLMs 上下文、JSON-LD、oEmbed 与 Markdown 生成器（纯 ESM）

import {
  CANON_BOOKS,
  CURATED_PLACES,
  MCP_PROTOCOL_VERSION,
  MCP_SERVER_VERSION,
  MUSEUM_CITY_META,
  MUSEUM_HALL_COUNT,
  PRODUCT_NAME,
  PRODUCT_NAME_ZH,
  PRODUCT_ORIGIN,
  resolveRouteMeta,
  toBeatBookSlug,
} from './open-web-catalog.js';

function cleanBase(origin) {
  return String(origin || PRODUCT_ORIGIN).replace(/\/+$/, '');
}

function escapeHtmlAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildRobotsTxt(origin = PRODUCT_ORIGIN) {
  const cleanOrigin = cleanBase(origin);
  return [
    '# SeeBible · 3D Bible Atlas (kd.askbible.me) robots.txt — Open Web & AI Friendly',
    'User-agent: GPTBot',
    'Allow: /',
    'Disallow: /admin/',
    'Disallow: /api/private/',
    '',
    'User-agent: OAI-SearchBot',
    'Allow: /',
    'Disallow: /admin/',
    'Disallow: /api/private/',
    '',
    'User-agent: ClaudeBot',
    'Allow: /',
    'Disallow: /admin/',
    'Disallow: /api/private/',
    '',
    'User-agent: PerplexityBot',
    'Allow: /',
    'Disallow: /admin/',
    'Disallow: /api/private/',
    '',
    'User-agent: Google-Extended',
    'Allow: /',
    'Disallow: /admin/',
    'Disallow: /api/private/',
    '',
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin/',
    'Disallow: /api/private/',
    '',
    `Sitemap: ${cleanOrigin}/sitemap.xml`,
    `# LLMs context: ${cleanOrigin}/llms.txt`,
    `# Full context: ${cleanOrigin}/llms-full.txt`,
    `# Remote MCP endpoint: ${cleanOrigin}/mcp`,
    '',
  ].join('\n');
}

export function buildSitemapXml(origin = PRODUCT_ORIGIN, museumCities = null) {
  const cleanOrigin = cleanBase(origin);
  const urls = new Map();
  const add = (path, priority, changefreq = 'weekly') => {
    urls.set(`${cleanOrigin}${path}`, { priority, changefreq });
  };

  add('/', '1.0', 'daily');
  add('/atlas', '0.9', 'weekly');
  add('/museum', '0.9', 'weekly');
  add('/llms.txt', '0.7', 'weekly');
  add('/llms-full.txt', '0.6', 'weekly');

  const cityIds = Array.isArray(museumCities) && museumCities.length > 0
    ? museumCities.map((c) => c.cityId || c).filter(Boolean)
    : Object.keys(MUSEUM_CITY_META);
  for (const cityId of cityIds) {
    add(`/museum/${cityId}`, '0.8', 'weekly');
  }

  for (const place of CURATED_PLACES) {
    if (place.slug === 'atlas' || place.slug === 'museum') continue;
    add(`/${place.slug}`, '0.8', 'monthly');
  }

  for (const book of CANON_BOOKS) {
    add(`/${book.id}`, '0.7', 'monthly');
  }

  const body = [...urls.entries()]
    .map(
      ([loc, meta]) =>
        `  <url>\n    <loc>${loc}</loc>\n    <changefreq>${meta.changefreq}</changefreq>\n    <priority>${meta.priority}</priority>\n  </url>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function buildLlmsTxt(origin = PRODUCT_ORIGIN, museumIndex = null) {
  const cleanOrigin = cleanBase(origin);
  const totalCards = museumIndex?.totalCards || 125;
  const cityCount = Array.isArray(museumIndex?.cities) ? museumIndex.cities.length : Object.keys(MUSEUM_CITY_META).length;
  const placeLinks = CURATED_PLACES.slice(0, 10)
    .map((p) => `- [${p.titleZh} (${p.titleEn})](${cleanOrigin}/${p.slug}.md): ${p.description}（网页：${cleanOrigin}/${p.slug}）`)
    .join('\n');

  return `# ${PRODUCT_NAME_ZH}（${PRODUCT_NAME}）

> 对所有人同等开放的真实 3D 圣地高程地图与圣经历史考古平台（Open Web: SEO & Crawler Friendly · Open Citability · CORS-Open Public Read · Frame-Friendly Embeddable）。

## 产品定位与边界
- **是什么**：基于真实 30m 圣地高程地形的三维动态圣经地图，覆盖正典 66 卷历史路线、7 大时代实景现场、${cityCount} 座 S 级圣经考古展馆（${totalCards} 件文物地标卡，严格标注「考古确凿 / 主流拟定 / 两说并陈」）、3,054 位人物索引与逐节经文分幕。
- **兄弟阅读平台**：纯文本多译本读经与智能查经伴读见 [AskBible.me](https://askbible.me/)。

## 程序接入与开放引用（Open Citability & Machine-Readable）
- **Remote MCP（Streamable HTTP JSON-RPC 2.0）**：\`${cleanOrigin}/mcp\`（发现文档：\`${cleanOrigin}/.well-known/mcp.json\`）
- **完整索引文档**：\`${cleanOrigin}/llms-full.txt\`
- **纯 Markdown 直出与内容协商**：支持 \`Accept: text/markdown\`，或直接访问：
  - 全站概览：\`${cleanOrigin}/index.md\`
  - 策展地标与 3D 现场：\`${cleanOrigin}/{slug}.md\`（如 \`/jerusalem.md\`、\`/capernaum.md\`、\`/sinai.md\`、\`/tabernacle.md\`）
  - 66 卷导览：\`${cleanOrigin}/book/{bookId}.md\` 或 \`${cleanOrigin}/{bookId}.md\`（如 \`/gen.md\`、\`/acts.md\`）
  - 经文分幕索引：\`${cleanOrigin}/beats/{bookId}/{chapter}.md\`（如 \`/beats/gen/1.md\`、\`/beats/exo/14.md\`）
  - 圣经博物馆：\`${cleanOrigin}/museum.md\` 与 \`${cleanOrigin}/museum/{cityId}.md\`（如 \`/museum/jerusalem.md\`）

## 开放跨域只读接口（CORS *）
- 全站公开数据、静态资产与接口均返回 \`Access-Control-Allow-Origin: *\`：
  - 接口目录：\`${cleanOrigin}/api/catalog\`
  - 章节与 3D 实景索引：\`${cleanOrigin}/data/kandao-chapter-index.json\`
  - 圣经博物馆目录与分馆：\`${cleanOrigin}/data/packs/archaeology/index.json\`、\`${cleanOrigin}/data/packs/archaeology/{cityId}.json\`
  - 66 卷结构导览：\`${cleanOrigin}/data/packs/bible-66books-guides.json\`
  - 137 处地标百科：\`${cleanOrigin}/data/packs/bible-landmarks-encyclopedia.json\`（每处的 \`banner\` 字段写明横幅图是生成的示意图、出图模型与依据）
  - 分幕剧本：\`${cleanOrigin}/data/beats/{bookSlug}.json\`
  - 人物索引：\`${cleanOrigin}/data/persons/persons-index.json\`

## 跨站纯净嵌入（Frame-Friendly & oEmbed）
- 公开页面不设 \`X-Frame-Options\` 与限制性 \`frame-ancestors\`，任何网站可直接 \`<iframe>\` 嵌入。
- **纯净嵌入参数**：\`${cleanOrigin}/?embed=1&hud=0&book=gen&ch=33\`（支持 \`&tab=museum\`、\`&theme=light|dark\`、\`&lang=zh-CN|zh-TW|en\`、\`&bottomOffset=0\`）。
- **标准 oEmbed 端点**：\`${cleanOrigin}/api/oembed?url=${cleanOrigin}/jerusalem\`

## 核心精选地标与实景
${placeLinks}
`;
}

export function buildLlmsFullTxt(origin = PRODUCT_ORIGIN, museumIndex = null) {
  const cleanOrigin = cleanBase(origin);
  const cities = Array.isArray(museumIndex?.cities) && museumIndex.cities.length > 0
    ? museumIndex.cities
    : Object.entries(MUSEUM_CITY_META).map(([cityId, m]) => ({ cityId, cityNameZh: m.zh, cityNameEn: m.en, cardCount: '' }));

  const museumLines = cities
    .map((c) => `- \`${c.cityId}\` ${c.cityNameZh} (${c.cityNameEn})${c.cardCount ? ` · ${c.cardCount} 件展品` : ''} → ${cleanOrigin}/museum/${c.cityId}.md`)
    .join('\n');

  const placesLines = CURATED_PLACES.map(
    (p) => `- \`/${p.slug}\` ${p.titleZh} (${p.titleEn}) [${p.kind}] · ${p.era} · ${p.scriptureRef} → ${cleanOrigin}/${p.slug}.md`,
  ).join('\n');

  const booksLines = CANON_BOOKS.map(
    (b) => `- \`${b.id}\` (${b.usfm}) ${b.zh} / ${b.en} · ${b.chapters} 章 → ${cleanOrigin}/${b.id}.md`,
  ).join('\n');

  return `${buildLlmsTxt(cleanOrigin, museumIndex)}
---

## Remote MCP 工具清单（Streamable HTTP JSON-RPC 2.0 · 免登录只读）
Endpoint: \`POST ${cleanOrigin}/mcp\`（\`Content-Type: application/json\`）

1. \`get_system_manifest\`：返回轻量化能力域、端点与嵌入参数规范。
2. \`get_chapter_atlas\`：查询指定书卷（支持中英文/id/USFM）与章节的 3D 实景映射、导览提纲与分幕场次。
3. \`search_landmarks\`：按关键词检索策展地标与 137 处百科坐标、时代与考古确定度。
4. \`get_museum_gallery\`：查询 ${MUSEUM_HALL_COUNT} 座圣经博物馆展馆目录或单馆文物考据卡（含原词、尺寸、出处与确定度）。
5. \`search_characters\`：按中英文名或出现书卷检索圣经人物简介。
6. \`build_embed_link\`：生成永久链接、Markdown 链接、\`?embed=1\` URL 与标准 \`<iframe>\` 嵌入代码。

## 圣经博物馆 ${MUSEUM_HALL_COUNT} 座展馆
${museumLines}

## 全部精选 3D 地标与剖面实验室（${CURATED_PLACES.length}）
${placesLines}

## 正典 66 卷地图索引
${booksLines}
`;
}

export function buildMcpDiscoveryJson(origin = PRODUCT_ORIGIN) {
  const cleanOrigin = cleanBase(origin);
  return {
    name: PRODUCT_NAME,
    nameZh: PRODUCT_NAME_ZH,
    version: MCP_SERVER_VERSION,
    protocolVersion: MCP_PROTOCOL_VERSION,
    description: `SeeBible · 3D Bible Atlas Remote MCP Server — 圣经地理、66 卷路线、经文分幕、${MUSEUM_HALL_COUNT} 座圣经博物馆考据文物与可嵌入地图深链。`,
    transport: 'streamable-http',
    endpoint: `${cleanOrigin}/mcp`,
    documentation: `${cleanOrigin}/llms.txt`,
    fullContext: `${cleanOrigin}/llms-full.txt`,
    authentication: { publicTools: 'none' },
    capabilities: { tools: true, resources: true },
  };
}

export function buildRouteJsonLd(pathname, origin = PRODUCT_ORIGIN, preResolvedMeta = null) {
  const cleanOrigin = cleanBase(origin);
  const meta = preResolvedMeta || resolveRouteMeta(pathname, cleanOrigin);

  if (meta.kind === 'museum') {
    return {
      '@context': 'https://schema.org',
      '@type': 'Museum',
      name: meta.title,
      description: meta.description,
      url: meta.url,
      inLanguage: ['zh-Hans', 'zh-Hant', 'en'],
      isPartOf: { '@type': 'WebSite', name: PRODUCT_NAME, url: cleanOrigin },
    };
  }

  if (meta.kind === 'place' && meta.place) {
    const out = {
      '@context': 'https://schema.org',
      '@type': 'Place',
      name: `${meta.place.titleZh} (${meta.place.titleEn})`,
      description: meta.description,
      url: meta.url,
      isPartOf: { '@type': 'WebSite', name: PRODUCT_NAME, url: cleanOrigin },
    };
    if (typeof meta.place.lat === 'number' && typeof meta.place.lon === 'number') {
      out.geo = { '@type': 'GeoCoordinates', latitude: meta.place.lat, longitude: meta.place.lon };
    }
    return out;
  }

  if (meta.kind === 'book' && meta.book) {
    return {
      '@context': 'https://schema.org',
      '@type': 'Book',
      name: `${meta.book.zh} (${meta.book.en})`,
      numberOfPages: meta.book.chapters,
      description: meta.description,
      url: meta.url,
      inLanguage: ['zh-Hans', 'zh-Hant', 'en'],
      isPartOf: { '@type': 'WebSite', name: PRODUCT_NAME, url: cleanOrigin },
    };
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: PRODUCT_NAME,
    alternateName: PRODUCT_NAME_ZH,
    url: `${cleanOrigin}/`,
    description: meta.description,
    inLanguage: ['zh-Hans', 'zh-Hant', 'en'],
  };
}

function clampDim(raw, fallback, min, max) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

const NON_EMBEDDABLE_PREFIXES = ['/admin', '/api'];
const OEMBED_PASSTHROUGH_PARAMS = [
  'book', 'b', 'ch', 'chapter', 'verse', 'scene', 'era', 'route', 'landmark', 'markers', 'selected',
  'tab', 'lang', 'theme', 'hud', 'bottomOffset', 'topOffset', 'audio', 'v', 'view',
];

export function buildOembedResponse(targetUrlString, opts = {}) {
  const cleanOrigin = cleanBase(opts.origin);
  const rawUrl = typeof targetUrlString === 'string' ? targetUrlString.trim() : '';
  if (!rawUrl) return { ok: false, status: 400, error: 'invalid_url' };

  let target;
  let originUrl;
  try {
    target = new URL(rawUrl);
    originUrl = new URL(cleanOrigin);
  } catch {
    return { ok: false, status: 400, error: 'invalid_url' };
  }

  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    return { ok: false, status: 400, error: 'invalid_url' };
  }

  const targetHost = target.hostname.toLowerCase();
  const originHost = originUrl.hostname.toLowerCase();
  const isLocal = (h) => h === 'localhost' || h === '127.0.0.1';
  const hostAllowed = targetHost === 'kd.askbible.me' || (isLocal(originHost) && targetHost === originHost);
  if (!hostAllowed) return { ok: false, status: 404, error: 'not_embeddable' };

  const pathname = (target.pathname || '/').replace(/\/+$/, '') || '/';
  if (NON_EMBEDDABLE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return { ok: false, status: 404, error: 'not_embeddable' };
  }

  const meta = resolveRouteMeta(pathname, cleanOrigin);
  const embedParams = new URLSearchParams();
  for (const key of OEMBED_PASSTHROUGH_PARAMS) {
    const val = target.searchParams.get(key);
    if (val !== null && val !== '') embedParams.set(key, val);
  }
  embedParams.set('embed', '1');
  if (!embedParams.has('bottomOffset')) embedParams.set('bottomOffset', '0');
  const embedUrl = `${cleanOrigin}${pathname}?${embedParams.toString()}`;

  const width = clampDim(opts.maxwidth, 720, 280, 1200);
  const height = clampDim(opts.maxheight, 540, 240, 1000);
  const escapedUrl = escapeHtmlAttr(embedUrl);
  const escapedTitle = escapeHtmlAttr(meta.title);

  return {
    ok: true,
    payload: {
      version: '1.0',
      type: 'rich',
      provider_name: `${PRODUCT_NAME_ZH} · ${PRODUCT_NAME}`,
      provider_url: cleanOrigin,
      title: meta.title,
      width,
      height,
      cache_age: 3600,
      html: `<iframe src="${escapedUrl}" width="${width}" height="${height}" style="border:0;border-radius:12px;" loading="lazy" allow="autoplay; fullscreen" allowfullscreen title="${escapedTitle}"></iframe>`,
    },
  };
}

export function formatOverviewMarkdown(origin = PRODUCT_ORIGIN, museumIndex = null) {
  const cleanOrigin = cleanBase(origin);
  return [
    '---',
    `source: ${PRODUCT_NAME}`,
    `canonicalUrl: ${cleanOrigin}/`,
    `embedUrl: ${cleanOrigin}/?embed=1`,
    `mcpEndpoint: ${cleanOrigin}/mcp`,
    '---',
    '',
    `# ${PRODUCT_NAME_ZH}（${PRODUCT_NAME}）`,
    '',
    '> 立在真实 30m 圣地高程世界之上的动态圣经地图、历史路线与考古博物馆平台。',
    '',
    '## 精选 3D 地标与场景',
    ...CURATED_PLACES.map((p) => `- **${p.titleZh}** (${p.titleEn}) · ${p.era} · \`${p.scriptureRef}\` → [${cleanOrigin}/${p.slug}](${cleanOrigin}/${p.slug}.md)`),
    '',
    `## 圣经博物馆（${museumIndex?.totalCards || 125} 件考据文物）`,
    `- 总览索引：[${cleanOrigin}/museum.md](${cleanOrigin}/museum.md)`,
    '',
  ].join('\n');
}

export function formatPlaceMarkdown(place, origin = PRODUCT_ORIGIN, landmarkEntry = null, museumPack = null) {
  const cleanOrigin = cleanBase(origin);
  const coords = typeof place.lat === 'number' && typeof place.lon === 'number'
    ? `${place.lat}, ${place.lon}`
    : '经文未确指坐标';
  const lines = [
    '---',
    `source: ${PRODUCT_NAME}`,
    `slug: ${place.slug}`,
    `kind: ${place.kind}`,
    `canonicalUrl: ${cleanOrigin}/${place.slug}`,
    `embedUrl: ${cleanOrigin}/${place.slug}?embed=1`,
    '---',
    '',
    `# ${place.titleZh}（${place.titleEn}）`,
    '',
    `- **时代**：${place.era}`,
    `- **核心经文**：${place.scriptureRef}`,
    `- **参考坐标**：${coords}`,
    '',
    place.description,
    '',
  ];
  if (landmarkEntry) {
    lines.push('## 地理与考古考据');
    if (landmarkEntry.originalName) lines.push(`- **原文名**：${landmarkEntry.originalName}`);
    if (landmarkEntry.certaintyNote) lines.push(`- **确定度说明（${landmarkEntry.certainty}）**：${landmarkEntry.certaintyNote}`);
    if (landmarkEntry.geography) lines.push(`- **地形地貌**：${landmarkEntry.geography}`);
    if (landmarkEntry.eraHistory) lines.push(`- **历史脉络**：${landmarkEntry.eraHistory}`);
    lines.push('');
  }
  if (museumPack && Array.isArray(museumPack.cards) && museumPack.cards.length > 0) {
    lines.push(`## 关联圣经博物馆藏品（${museumPack.cityNameZh} · ${museumPack.cards.length} 件）`);
    for (const c of museumPack.cards.slice(0, 8)) {
      lines.push(`- **${c.nameZh}** (${c.nameEn}) [${c.certainty}]：${c.archaeologySummary}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

export function formatBookMarkdown(book, origin = PRODUCT_ORIGIN, bookGuide = null, chapterIndex = null, beatsData = null) {
  const cleanOrigin = cleanBase(origin);
  const beatSlug = toBeatBookSlug(book.id);
  const lines = [
    '---',
    `source: ${PRODUCT_NAME}`,
    `bookId: ${book.id}`,
    `usfm: ${book.usfm}`,
    `chapters: ${book.chapters}`,
    `canonicalUrl: ${cleanOrigin}/${book.id}`,
    `embedUrl: ${cleanOrigin}/?embed=1&book=${book.id}&ch=1`,
    '---',
    '',
    `# ${book.zh}（${book.en}）`,
    '',
    `- **正典编号**：\`${book.usfm}\`（共 ${book.chapters} 章）`,
    `- **分幕数据**：\`${cleanOrigin}/data/beats/${beatSlug}.json\``,
    '',
  ];
  if (bookGuide) {
    if (bookGuide.theme) lines.push(`- **全卷主题**：${bookGuide.theme}`);
    if (bookGuide.dateSpan) lines.push(`- **年代背景**：${bookGuide.dateSpan}`);
    if (bookGuide.writingLocation?.zh) lines.push(`- **成书地点**：${bookGuide.writingLocation.zh}`);
    if (bookGuide.keyVerse?.ref) lines.push(`- **核心经节**：${bookGuide.keyVerse.ref} ${bookGuide.keyVerse.text}`);
    lines.push('');
    if (Array.isArray(bookGuide.outline) && bookGuide.outline.length > 0) {
      lines.push('## 结构分段');
      for (const sec of bookGuide.outline) {
        lines.push(`- **${sec.range} · ${sec.title}**：${sec.summary}`);
      }
      lines.push('');
    }
  }
  const chKeys = beatsData?.chapters ? Object.keys(beatsData.chapters).sort((a, b) => Number(a) - Number(b)) : [];
  if (chKeys.length > 0) {
    lines.push(`## 已收录舞台分幕章节（${chKeys.length} 章）`);
    for (const ch of chKeys.slice(0, 15)) {
      const firstBeat = Array.isArray(beatsData.chapters[ch]) ? beatsData.chapters[ch][0] : null;
      lines.push(`- [第 ${ch} 章](${cleanOrigin}/beats/${book.id}/${ch}.md)${firstBeat?.title ? `：${firstBeat.title}` : ''}`);
    }
    lines.push('');
  } else if (chapterIndex?.scenes) {
    lines.push(`- 更多互动实景索引：\`${cleanOrigin}/data/kandao-chapter-index.json\``);
  }
  return lines.join('\n');
}

export function formatBeatsMarkdown(book, chapter, beats, origin = PRODUCT_ORIGIN) {
  const cleanOrigin = cleanBase(origin);
  const lines = [
    '---',
    `source: ${PRODUCT_NAME}`,
    `bookId: ${book.id}`,
    `usfm: ${book.usfm}`,
    `chapter: ${chapter}`,
    `canonicalUrl: ${cleanOrigin}/?book=${book.id}&ch=${chapter}`,
    `embedUrl: ${cleanOrigin}/?embed=1&book=${book.id}&ch=${chapter}`,
    '---',
    '',
    `# ${book.zh} 第 ${chapter} 章 · 舞台分幕与地理索引`,
    '',
  ];
  for (let i = 0; i < beats.length; i += 1) {
    const b = beats[i];
    const range = b.to && b.to !== b.from ? `${b.from}–${b.to}` : `${b.from}`;
    lines.push(`## 第 ${i + 1} 幕（${book.short} ${chapter}:${range}）${b.title ? `· ${b.title}` : ''}`);
    if (b.event) lines.push(`${b.event}`);
    lines.push(`- **地点**：${b.placeLabel || '未指明'}${b.placeId ? ` (\`${b.placeId}\`)` : ''}${b.placeNote ? ` — ${b.placeNote}` : ''}`);
    if (b.placeRef) lines.push(`- **地点出处**：${b.placeRef}`);
    if (Array.isArray(b.cast) && b.cast.length > 0) {
      lines.push(`- **出场人物**：${b.cast.map((c) => c.label || c.id || c).join('、')}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

export function formatMuseumIndexMarkdown(museumIndex, origin = PRODUCT_ORIGIN) {
  const cleanOrigin = cleanBase(origin);
  const cities = Array.isArray(museumIndex?.cities) ? museumIndex.cities : [];
  const lines = [
    '---',
    `source: ${PRODUCT_NAME}`,
    `canonicalUrl: ${cleanOrigin}/museum`,
    `embedUrl: ${cleanOrigin}/?embed=1&tab=museum`,
    '---',
    '',
    `# 圣经博物馆资料库（${cities.length} 馆 · ${museumIndex?.totalCards || 125} 件文物）`,
    '',
  ];
  for (const c of cities) {
    lines.push(`- **${c.cityNameZh}** (${c.cityNameEn}) · ${c.cardCount} 件藏品（确定度 ${JSON.stringify(c.certaintyCounts)}）→ [${cleanOrigin}/museum/${c.cityId}.md](${cleanOrigin}/museum/${c.cityId}.md)`);
  }
  lines.push('');
  return lines.join('\n');
}

export function formatMuseumGalleryMarkdown(cityPack, origin = PRODUCT_ORIGIN) {
  const cleanOrigin = cleanBase(origin);
  const lines = [
    '---',
    `source: ${PRODUCT_NAME}`,
    `cityId: ${cityPack.cityId}`,
    `canonicalUrl: ${cleanOrigin}/museum/${cityPack.cityId}`,
    `embedUrl: ${cleanOrigin}/?embed=1&tab=museum`,
    '---',
    '',
    `# ${cityPack.cityNameZh}馆（${cityPack.cityNameEn}）`,
    '',
    cityPack.summaryZh || '',
    '',
    '## 馆藏文物与考古定案卡',
    '',
  ];
  for (const card of cityPack.cards || []) {
    lines.push(`### ${card.nameZh}（${card.nameEn}）`);
    lines.push(`- **考古确定度**：${card.certainty}`);
    if (card.originalTerm?.script) {
      lines.push(`- **原典词条**：${card.originalTerm.script} (${card.originalTerm.transliteration || ''}) — ${card.originalTerm.meaningZh || ''}`);
    }
    if (card.scriptureRefs?.length) lines.push(`- **圣经出处**：${card.scriptureRefs.join('、')}`);
    if (card.archaeologySummary) lines.push(`- **考古依据**：${card.archaeologySummary}`);
    if (card.discovery) lines.push(`- **怎么发现**：${card.discovery}`);
    if (card.nowAt) lines.push(`- **现藏**：${card.nowAt}`);
    if (card.scriptureLink) lines.push(`- **与经文的关系**：${card.scriptureLink}`);
    if (card.debate) lines.push(`- **争议**：${card.debate}`);
    lines.push('');
  }
  return lines.join('\n');
}
