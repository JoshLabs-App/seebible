// 看到 · 圣经世界 公开只读 Remote MCP 服务（Streamable HTTP JSON-RPC 2.0，纯 ESM）

import {
  CURATED_PLACES,
  MCP_PROTOCOL_VERSION,
  MCP_SERVER_VERSION,
  MUSEUM_CITY_META,
  MUSEUM_HALL_COUNT,
  PRODUCT_NAME,
  PRODUCT_NAME_ZH,
  PRODUCT_ORIGIN,
  resolveBook,
  resolveCuratedPlace,
  toBeatBookSlug,
} from './open-web-catalog.js';
import { buildLlmsTxt, buildOembedResponse } from './open-web-docs.js';

export const MCP_TOOLS = [
  {
    name: 'get_system_manifest',
    description: '返回看到·圣经世界（SeeBible · 3D Bible Atlas）的轻量自省清单：产品边界、公开接口、Markdown 路由与 ?embed=1 嵌入规范。',
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'get_chapter_atlas',
    description: '查询圣经书卷（支持中文/英文/id/USFM）与章节的 3D 实景映射、结构导览、舞台分幕地点与可嵌入深链。',
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        book: { type: 'string', description: '书卷名、简写、id 或 USFM 代码，如 "gen"、"创世记"、"GEN"、"acts"' },
        chapter: { type: 'integer', minimum: 1, description: '可选章号；传入时返回该章分幕详情' },
      },
      required: ['book'],
      additionalProperties: false,
    },
  },
  {
    name: 'search_landmarks',
    description: '按中英文地名或关键词检索圣经 3D 策展地标与 137 处考古百科坐标、时代、经文与确定度分级。',
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '地标名或关键词，如 "耶路撒冷"、"Capernaum"、"西奈"、"巴别"' },
        limit: { type: 'integer', minimum: 1, maximum: 20, description: '返回条数上限，默认 8' },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_museum_gallery',
    description: `查询圣经博物馆 ${MUSEUM_HALL_COUNT} 座展馆总目录，或读取指定展馆（如 jerusalem、babylon、capernaum、ur_shinar 等）的完整考据文物卡。`,
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        cityId: { type: 'string', description: '可选展馆 ID，如 "jerusalem"、"capernaum"、"sinai_tabernacle"；省略则返回全部 10 馆索引' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'search_characters',
    description: '按中英文姓名、关键词或书卷检索圣经人物馆人物简介与出场背景。',
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '人物姓名或关键词，如 "大卫"、"David"、"摩西"、"保罗"' },
        book: { type: 'string', description: '可选：按书卷筛选，如 "gen" 或 "acts"' },
        limit: { type: 'integer', minimum: 1, maximum: 20, description: '返回条数上限，默认 8' },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'build_embed_link',
    description: '生成可跨站嵌入的 SeeBible 永久链接、纯 Markdown 链接、?embed=1 URL 与标准 <iframe> HTML 代码。',
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string', description: '可选地标或实验室短链，如 "jerusalem"、"capernaum"、"tabernacle"、"ark"' },
        book: { type: 'string', description: '可选书卷代码，如 "gen"、"john"' },
        chapter: { type: 'integer', minimum: 1, description: '可选章号' },
        museumCityId: { type: 'string', description: '可选博物馆展馆 ID，如 "jerusalem"' },
        lang: { type: 'string', enum: ['zh-CN', 'zh-TW', 'en'], description: '界面语言' },
        theme: { type: 'string', enum: ['light', 'dark'], description: '明暗主题' },
        hud: { type: 'string', enum: ['0', '1'], description: '是否保留顶部 HUD，0 为极简纯净态' },
        width: { type: 'integer', minimum: 280, maximum: 1200, description: 'iframe 宽度，默认 720' },
        height: { type: 'integer', minimum: 240, maximum: 1000, description: 'iframe 高度，默认 540' },
      },
      additionalProperties: false,
    },
  },
];

export const MCP_RESOURCES = [
  { uri: 'seebible://llms.txt', name: 'SeeBible LLMs Overview', mimeType: 'text/plain' },
  { uri: 'seebible://catalog/chapters', name: 'SeeBible Chapter & 3D Scene Index', mimeType: 'application/json' },
  { uri: 'seebible://museum/index', name: 'SeeBible Archaeology Museum Index', mimeType: 'application/json' },
];

function okJson(id, result) {
  return { jsonrpc: '2.0', id: id ?? null, result };
}

function errJson(id, code, message) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } };
}

function toolText(obj) {
  return { content: [{ type: 'text', text: JSON.stringify(obj, null, 2) }] };
}

async function handleToolCall(name, args, provider) {
  const origin = provider.origin || PRODUCT_ORIGIN;

  if (name === 'get_system_manifest') {
    const museumIndex = await provider.loadJson('/data/packs/archaeology/index.json');
    return toolText({
      product: `${PRODUCT_NAME_ZH} (${PRODUCT_NAME})`,
      origin,
      openWeb: {
        robots: `${origin}/robots.txt`,
        sitemap: `${origin}/sitemap.xml`,
        llmsTxt: `${origin}/llms.txt`,
        mcp: `${origin}/mcp`,
        oembed: `${origin}/api/oembed`,
        catalog: `${origin}/api/catalog`,
        markdownNegotiation: 'Accept: text/markdown or /*.md',
        embedParam: '?embed=1&hud=0',
      },
      museumStats: museumIndex
        ? { cities: museumIndex.cities?.length || 12, totalCards: museumIndex.totalCards || 125 }
        : { cities: 12, totalCards: 125 },
    });
  }

  if (name === 'get_chapter_atlas') {
    const book = resolveBook(args?.book);
    if (!book) return toolText({ error: 'book_not_found', query: args?.book || '' });
    const ch = args?.chapter ? Math.max(1, Math.min(book.chapters, Math.round(Number(args.chapter)))) : null;
    const beatSlug = toBeatBookSlug(book.id);
    const [guidesData, beatsData, chapterIdx] = await Promise.all([
      provider.loadJson('/data/packs/bible-66books-guides.json'),
      provider.loadJson(`/data/beats/${beatSlug}.json`),
      provider.loadJson('/data/kandao-chapter-index.json'),
    ]);
    const guide = guidesData?.books?.find((b) => b.id === book.id) || null;
    const chapterBeats = ch && beatsData?.chapters ? beatsData.chapters[String(ch)] || [] : null;
    return toolText({
      book,
      chapter: ch,
      canonicalUrl: ch ? `${origin}/?book=${book.id}&ch=${ch}` : `${origin}/${book.id}`,
      markdownUrl: ch ? `${origin}/beats/${book.id}/${ch}.md` : `${origin}/${book.id}.md`,
      embedUrl: `${origin}/?embed=1&book=${book.id}${ch ? `&ch=${ch}` : ''}`,
      guideSummary: guide
        ? { theme: guide.theme, dateSpan: guide.dateSpan, keyPlaces: guide.keyPlaces, keyVerse: guide.keyVerse }
        : null,
      beats: chapterBeats,
      availableBeatChapters: beatsData?.chapters ? Object.keys(beatsData.chapters).length : 0,
      hasCuratedScenes: Boolean(chapterIdx?.scenes),
    });
  }

  if (name === 'search_landmarks') {
    const q = String(args?.query || '').trim().toLowerCase();
    const limit = Math.max(1, Math.min(20, Number(args?.limit || 8)));
    if (!q) return toolText({ results: [] });

    const curatedHits = CURATED_PLACES.filter((p) =>
      [p.slug, p.titleZh, p.titleEn, p.description, p.era, ...p.aliases].some((s) =>
        String(s).toLowerCase().includes(q),
      ),
    ).map((p) => ({
      source: 'curated',
      id: p.slug,
      zh: p.titleZh,
      en: p.titleEn,
      lat: p.lat,
      lon: p.lon,
      era: p.era,
      scriptureRef: p.scriptureRef,
      url: `${origin}/${p.slug}`,
      markdownUrl: `${origin}/${p.slug}.md`,
    }));

    const enc = await provider.loadJson('/data/packs/bible-landmarks-encyclopedia.json');
    const encHits = (enc?.landmarks || [])
      .filter((l) =>
        [l.id, l.zh, l.en, l.region, l.geography, l.certaintyNote].some((s) =>
          String(s || '').toLowerCase().includes(q),
        ),
      )
      .map((l) => ({
        source: 'encyclopedia',
        id: l.id,
        zh: l.zh,
        en: l.en,
        lat: l.lat,
        lon: l.lon,
        region: l.region,
        certainty: l.certainty,
        certaintyNote: l.certaintyNote,
        url: `${origin}/${l.id.replace(/^(gen|exo|ke|gp|ap)_/, '')}`,
      }));

    return toolText({ query: args.query, results: [...curatedHits, ...encHits].slice(0, limit) });
  }

  if (name === 'get_museum_gallery') {
    const cityId = args?.cityId ? String(args.cityId).trim().toLowerCase() : '';
    if (!cityId) {
      const idx = await provider.loadJson('/data/packs/archaeology/index.json');
      return toolText(idx || { cities: Object.keys(MUSEUM_CITY_META) });
    }
    if (!MUSEUM_CITY_META[cityId]) {
      return toolText({ error: 'city_not_found', availableCities: Object.keys(MUSEUM_CITY_META) });
    }
    const pack = await provider.loadJson(`/data/packs/archaeology/${cityId}.json`);
    return toolText({
      ...(pack || {}),
      markdownUrl: `${origin}/museum/${cityId}.md`,
      embedUrl: `${origin}/?embed=1&tab=museum`,
    });
  }

  if (name === 'search_characters') {
    const q = String(args?.query || '').trim().toLowerCase();
    const limit = Math.max(1, Math.min(20, Number(args?.limit || 8)));
    const bookFilter = args?.book ? resolveBook(args.book)?.id : null;
    if (!q) return toolText({ results: [] });

    const [figures, charsData] = await Promise.all([
      provider.loadJson('/data/packs/askbible-figures.json'),
      provider.loadJson('/data/packs/bible-characters.json'),
    ]);
    const listA = Array.isArray(figures) ? figures : [];
    const listB = Array.isArray(charsData?.characters) ? charsData.characters : [];
    const results = [];

    for (const f of listA) {
      if (bookFilter && !f.bookIds?.includes(bookFilter) && f.primaryBookId !== bookFilter) continue;
      if ([f.id, f.name, f.englishName, f.personality, f.period].some((s) => String(s || '').toLowerCase().includes(q))) {
        results.push({
          id: f.id,
          name: f.name,
          englishName: f.englishName,
          period: f.period,
          primaryBookId: f.primaryBookId,
          summary: f.personality,
        });
      }
      if (results.length >= limit) break;
    }
    if (results.length < limit) {
      for (const c of listB) {
        if (results.some((r) => r.name === c.name)) continue;
        if ([c.id, c.name, c.title, c.summary].some((s) => String(s || '').toLowerCase().includes(q))) {
          results.push({ id: c.id, name: c.name, title: c.title, eraId: c.eraId, summary: c.summary });
        }
        if (results.length >= limit) break;
      }
    }
    return toolText({ query: args.query, results });
  }

  if (name === 'build_embed_link') {
    const place = args?.slug ? resolveCuratedPlace(args.slug) : null;
    const book = args?.book ? resolveBook(args.book) : null;
    const ch = args?.chapter ? Math.max(1, Math.round(Number(args.chapter))) : null;
    const path = args?.museumCityId && MUSEUM_CITY_META[args.museumCityId]
      ? `/museum/${args.museumCityId}`
      : place
        ? `/${place.slug}`
        : book
          ? `/${book.id}`
          : '/';
    const targetUrl = new URL(`${origin}${path}`);
    if (book) targetUrl.searchParams.set('book', book.id);
    if (ch) targetUrl.searchParams.set('ch', String(ch));
    if (args?.museumCityId) targetUrl.searchParams.set('tab', 'museum');
    if (args?.lang) targetUrl.searchParams.set('lang', args.lang);
    if (args?.theme) targetUrl.searchParams.set('theme', args.theme);
    if (args?.hud) targetUrl.searchParams.set('hud', args.hud);

    const oembed = buildOembedResponse(targetUrl.toString(), {
      origin,
      maxwidth: args?.width,
      maxheight: args?.height,
    });
    return toolText({
      canonicalUrl: targetUrl.toString(),
      markdownUrl: book && ch ? `${origin}/beats/${book.id}/${ch}.md` : `${origin}${path === '/' ? '/index' : path}.md`,
      oembed: oembed.ok ? oembed.payload : null,
    });
  }

  throw new Error(`Unknown tool: ${name}`);
}

export async function handleMcpJsonRpc(body, provider) {
  const { id, method, params } = body || {};
  if (!method || typeof method !== 'string') {
    return errJson(id, -32600, 'Invalid Request');
  }
  if (method === 'initialize') {
    return okJson(id, {
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: { tools: {}, resources: {} },
      serverInfo: { name: PRODUCT_NAME, version: MCP_SERVER_VERSION },
    });
  }
  if (method === 'notifications/initialized' || method === 'ping') {
    return okJson(id, {});
  }
  if (method === 'tools/list') {
    return okJson(id, { tools: MCP_TOOLS });
  }
  if (method === 'tools/call') {
    try {
      const result = await handleToolCall(params?.name, params?.arguments || {}, provider);
      return okJson(id, result);
    } catch (e) {
      return errJson(id, -32602, e?.message || 'Tool execution error');
    }
  }
  if (method === 'resources/list') {
    return okJson(id, { resources: MCP_RESOURCES });
  }
  if (method === 'resources/read') {
    const uri = params?.uri;
    if (uri === 'seebible://llms.txt') {
      const idx = await provider.loadJson('/data/packs/archaeology/index.json');
      return okJson(id, { contents: [{ uri, mimeType: 'text/plain', text: buildLlmsTxt(provider.origin, idx) }] });
    }
    if (uri === 'seebible://catalog/chapters') {
      const data = await provider.loadJson('/data/kandao-chapter-index.json');
      return okJson(id, { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(data || {}) }] });
    }
    if (uri === 'seebible://museum/index') {
      const data = await provider.loadJson('/data/packs/archaeology/index.json');
      return okJson(id, { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(data || {}) }] });
    }
    return errJson(id, -32602, `Resource not found: ${uri}`);
  }
  return errJson(id, -32601, `Method not found: ${method}`);
}
