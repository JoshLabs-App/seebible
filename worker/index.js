// 看到 · 圣经世界（SeeBible · 3D Bible Atlas）边缘 Worker（Open Web + 原生 PackStore 校验保护）

import {
  MUSEUM_CITY_META,
  PRODUCT_NAME,
  PRODUCT_ORIGIN,
  extractSlugSegment,
  resolveBook,
  resolveCuratedPlace,
  resolveRouteMeta,
  toBeatBookSlug,
} from './open-web-catalog.js';
import {
  buildLlmsFullTxt,
  buildLlmsTxt,
  buildMcpDiscoveryJson,
  buildOembedResponse,
  buildRobotsTxt,
  buildRouteJsonLd,
  buildSitemapXml,
  formatBeatsMarkdown,
  formatBookMarkdown,
  formatMuseumGalleryMarkdown,
  formatMuseumIndexMarkdown,
  formatOverviewMarkdown,
  formatPlaceMarkdown,
} from './open-web-docs.js';
import { handleMcpJsonRpc } from './open-web-mcp.js';
import { DEM_TILE_PREFIX, handleDemTile } from './dem-tile-proxy.js';
import { handleBrotliAsset } from './br-assets.js';
import { preloadLinkHeader, preloadLinkTags, readPreloadsFor } from './read-preload.js';

function withHeaders(res, extraHeaders) {
  const headers = new Headers(res.headers);
  for (const [key, value] of Object.entries(extraHeaders)) {
    headers.set(key, value);
  }
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

const ANDROID_APK_R2_URL = 'https://dl.askbible.me/seebible/android/seebible-android.apk';

const PUBLIC_CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Accept, Content-Type',
};

const MCP_CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id, MCP-Protocol-Version, Last-Event-ID, Accept',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id, MCP-Protocol-Version',
};

const STATIC_ASSET_PREFIXES = [
  '/assets/',
  '/assetlib/',
  '/dem-tiles/',
  '/models/',
  '/basis/',
  '/dem/',
  '/sprites/',
  '/museum-refs/',
  '/textures/',
  '/cosmic/',
  '/audio/',
  '/audio-bank/',
  '/banners/',
  '/covers/',
  '/downloads/',
];

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function injectPageMeta(html, meta, pathname, origin) {
  const title = escapeHtml(meta.title);
  const desc = escapeHtml(meta.description);
  const pageUrl = escapeHtml(meta.url);
  const summary = escapeHtml(meta.summary);
  const oembedHref = escapeHtml(`${origin}/api/oembed?url=${encodeURIComponent(meta.url)}&format=json`);
  const jsonLd = JSON.stringify(buildRouteJsonLd(pathname, origin, meta)).replace(/<\//g, '<\\/');

  const headTags = [
    `<title>${title}</title>`,
    `<link rel="canonical" href="${pageUrl}" />`,
    `<link rel="alternate" type="application/json+oembed" href="${oembedHref}" title="${title}" />`,
    `<link rel="alternate" type="text/plain" href="/llms.txt" title="LLMs Context" />`,
    `<link rel="mcp-server" href="/mcp" title="${PRODUCT_NAME} Remote MCP" />`,
    `<meta name="description" content="${desc}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${PRODUCT_NAME}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${desc}" />`,
    `<meta property="og:url" content="${pageUrl}" />`,
    `<script type="application/ld+json" data-edge-jsonld="1">${jsonLd}</script>`,
  ].join('\n    ');

  const noscriptBlock = `<noscript data-edge-seo="1"><main><h1>${title}</h1><p>${summary}</p></main></noscript>`;

  let out = html
    .replace(/<title>[\s\S]*?<\/title>/gi, '')
    .replace(/<link\s+[^>]*rel=["']canonical["'][^>]*>/gi, '')
    .replace(/<link\s+[^>]*type=["']application\/json\+oembed["'][^>]*>/gi, '')
    .replace(/<link\s+[^>]*href=["']\/llms\.txt["'][^>]*>/gi, '')
    .replace(/<link\s+[^>]*rel=["']mcp-server["'][^>]*>/gi, '')
    .replace(/<meta\s+[^>]*name=["']description["'][^>]*>/gi, '')
    .replace(/<meta\s+[^>]*property=["']og:(?:title|description|url|type|site_name)["'][^>]*>/gi, '')
    .replace(/<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<noscript\s+data-edge-seo=["']1["']>[\s\S]*?<\/noscript>/gi, '');

  out = /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `    ${headTags}\n  </head>`) : `${headTags}\n${out}`;
  out = /<\/body>/i.test(out) ? out.replace(/<\/body>/i, `  ${noscriptBlock}\n  </body>`) : `${out}\n${noscriptBlock}`;
  return out;
}

async function fetchAssetJson(env, origin, assetPath) {
  if (!env?.ASSETS || typeof env.ASSETS.fetch !== 'function') return null;
  try {
    const res = await env.ASSETS.fetch(new Request(`${origin}${assetPath}`, { method: 'GET' }));
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function getPublicOrigin(url) {
  const h = url.hostname.toLowerCase();
  if (h === 'localhost' || h === '127.0.0.1') return url.origin;
  return PRODUCT_ORIGIN;
}

async function resolveMarkdownForPath(pathname, env, assetOrigin, publicOrigin) {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  const isMdExt = clean.endsWith('.md');
  const barePath = isMdExt ? (clean.slice(0, -3) || '/') : clean;

  if (barePath === '/' || barePath === '/index') {
    const idx = await fetchAssetJson(env, assetOrigin, '/data/packs/archaeology/index.json');
    return formatOverviewMarkdown(publicOrigin, idx);
  }
  if (barePath === '/museum') {
    const idx = await fetchAssetJson(env, assetOrigin, '/data/packs/archaeology/index.json');
    return idx ? formatMuseumIndexMarkdown(idx, publicOrigin) : null;
  }
  const museumCityMatch = barePath.match(/^\/museum\/([a-z0-9_-]+)$/i);
  if (museumCityMatch) {
    const cityId = museumCityMatch[1].toLowerCase();
    if (!MUSEUM_CITY_META[cityId]) return null;
    const pack = await fetchAssetJson(env, assetOrigin, `/data/packs/archaeology/${cityId}.json`);
    return pack ? formatMuseumGalleryMarkdown(pack, publicOrigin) : null;
  }
  const beatsMatch = barePath.match(/^\/beats\/([a-z0-9_-]+)\/(\d+)$/i);
  if (beatsMatch) {
    const book = resolveBook(beatsMatch[1]);
    const ch = Number(beatsMatch[2]);
    if (!book || !Number.isInteger(ch) || ch < 1 || ch > book.chapters) return null;
    const beatsData = await fetchAssetJson(env, assetOrigin, `/data/beats/${toBeatBookSlug(book.id)}.json`);
    const beats = beatsData?.chapters?.[String(ch)];
    return Array.isArray(beats) ? formatBeatsMarkdown(book, ch, beats, publicOrigin) : null;
  }
  const bookMatch = barePath.match(/^\/book\/([^/]+)$/i);
  const seg = bookMatch ? decodeURIComponent(bookMatch[1]) : extractSlugSegment(barePath);
  if (!seg) return null;

  if (!bookMatch) {
    const place = resolveCuratedPlace(seg);
    if (place) {
      const [enc, museumPack] = await Promise.all([
        fetchAssetJson(env, assetOrigin, '/data/packs/bible-landmarks-encyclopedia.json'),
        place.museumCityId
          ? fetchAssetJson(env, assetOrigin, `/data/packs/archaeology/${place.museumCityId}.json`)
          : Promise.resolve(null),
      ]);
      const lm = (enc?.landmarks || []).find(
        (l) => l.id === place.slug || l.id.endsWith(`_${place.slug}`) || l.zh.includes(place.titleZh.split('·')[0].trim()),
      ) || null;
      return formatPlaceMarkdown(place, publicOrigin, lm, museumPack);
    }
  }

  const book = resolveBook(seg);
  if (book) {
    const [guides, chapterIdx, beatsData] = await Promise.all([
      fetchAssetJson(env, assetOrigin, '/data/packs/bible-66books-guides.json'),
      fetchAssetJson(env, assetOrigin, '/data/kandao-chapter-index.json'),
      fetchAssetJson(env, assetOrigin, `/data/beats/${toBeatBookSlug(book.id)}.json`),
    ]);
    const guide = guides?.books?.find((b) => b.id === book.id) || null;
    return formatBookMarkdown(book, publicOrigin, guide, chapterIdx, beatsData);
  }
  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    const publicOrigin = getPublicOrigin(url);
    const isReadMethod = request.method === 'GET' || request.method === 'HEAD';

    // 0. 统一 CORS 预检放行（Open Web / MCP / 公开静态数据与 Markdown）
    if (request.method === 'OPTIONS') {
      const isMcp = pathname === '/mcp' || pathname === '/api/mcp' || pathname === '/.well-known/mcp.json';
      return new Response(null, { status: 204, headers: isMcp ? MCP_CORS_HEADERS : PUBLIC_CORS_HEADERS });
    }

    // 0.5 近景地形瓦片同源边缘缓存（D-503）
    if (pathname.startsWith(DEM_TILE_PREFIX)) return handleDemTile(request, pathname);

    // 0.6 首屏大文件回预压 brotli 最高档（比边缘现场压缩小约 20%；不收 br 或没有预压文件就走下面原路径）
    if (isReadMethod && pathname.startsWith('/assets/')) {
      const brRes = await handleBrotliAsset(request, env, url);
      if (brRes) return brRes;
    }

    // 1. 原生 PackStore 保护：/index.html、/museum-assets.html 与 /warm.html 必须原字节直出，零重写
    if (pathname === '/index.html' || pathname === '/museum-assets.html' || pathname === '/warm.html') {
      const targetPath = pathname === '/index.html' ? '/' : pathname === '/warm.html' ? '/warm' : '/museum-assets';
      const rootUrl = new URL(targetPath, url.origin);
      const res = await env.ASSETS.fetch(new Request(rootUrl.toString(), request));
      const ua = request.headers.get('user-agent') || '';
      const isNativePack =
        request.headers.get('x-packstore') === '1' ||
        ua.includes('Dalvik') ||
        ua.includes('CFNetwork') ||
        ua.includes('SeeBible');
      return withHeaders(res, {
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        ...(isNativePack ? { 'Content-Type': 'application/octet-stream' } : {}),
      });
    }

    // 2. Open Web 爬虫 / AI 上下文 / MCP 发现 / 公开 API
    if (isReadMethod && pathname === '/robots.txt') {
      return new Response(request.method === 'HEAD' ? null : buildRobotsTxt(publicOrigin), {
        status: 200,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600', ...PUBLIC_CORS_HEADERS },
      });
    }
    if (isReadMethod && pathname === '/sitemap.xml') {
      const museumIdx = await fetchAssetJson(env, url.origin, '/data/packs/archaeology/index.json');
      return new Response(request.method === 'HEAD' ? null : buildSitemapXml(publicOrigin, museumIdx?.cities), {
        status: 200,
        headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600', ...PUBLIC_CORS_HEADERS },
      });
    }
    if (isReadMethod && pathname === '/llms.txt') {
      const museumIdx = await fetchAssetJson(env, url.origin, '/data/packs/archaeology/index.json');
      return new Response(request.method === 'HEAD' ? null : buildLlmsTxt(publicOrigin, museumIdx), {
        status: 200,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600', ...PUBLIC_CORS_HEADERS },
      });
    }
    if (isReadMethod && pathname === '/llms-full.txt') {
      const museumIdx = await fetchAssetJson(env, url.origin, '/data/packs/archaeology/index.json');
      return new Response(request.method === 'HEAD' ? null : buildLlmsFullTxt(publicOrigin, museumIdx), {
        status: 200,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600', ...PUBLIC_CORS_HEADERS },
      });
    }
    if (isReadMethod && pathname === '/.well-known/mcp.json') {
      return new Response(request.method === 'HEAD' ? null : JSON.stringify(buildMcpDiscoveryJson(publicOrigin)), {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600', ...MCP_CORS_HEADERS },
      });
    }
    if (pathname === '/mcp' || pathname === '/api/mcp') {
      if (request.method !== 'POST') {
        return new Response(JSON.stringify({ ok: false, error: 'method_not_allowed', discovery: `${publicOrigin}/.well-known/mcp.json`, method: 'POST' }), {
          status: 405,
          headers: { 'Content-Type': 'application/json; charset=utf-8', Allow: 'POST, OPTIONS', ...MCP_CORS_HEADERS },
        });
      }
      let body;
      try {
        body = await request.json();
      } catch {
        return new Response(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }), {
          status: 400,
          headers: { 'Content-Type': 'application/json; charset=utf-8', ...MCP_CORS_HEADERS },
        });
      }
      const rpcRes = await handleMcpJsonRpc(body, {
        origin: publicOrigin,
        loadJson: (p) => fetchAssetJson(env, url.origin, p),
      });
      return new Response(JSON.stringify(rpcRes), {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...MCP_CORS_HEADERS },
      });
    }

    if (isReadMethod && pathname === '/healthz.txt') {
      return new Response(request.method === 'HEAD' ? null : 'ok\n', {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          ...PUBLIC_CORS_HEADERS,
        },
      });
    }
    if (isReadMethod && pathname === '/api/health') {
      return new Response(request.method === 'HEAD' ? null : JSON.stringify({ ok: true, service: 'kandao-web', openWeb: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...PUBLIC_CORS_HEADERS },
      });
    }
    if (isReadMethod && pathname === '/api/app-build') {
      const manifest = await fetchAssetJson(env, url.origin, '/pack-manifest.json');
      const payload = manifest
        ? {
            ok: true,
            service: 'kandao-web',
            bundleId: manifest.bundleId ?? null,
            builtAt: manifest.builtAt ?? null,
            shellProtocolVersion: manifest.shellProtocolVersion ?? manifest.hostProtocol ?? 1,
            hostProtocol: manifest.hostProtocol ?? 1,
            fileCount: manifest.fileCount ?? (Array.isArray(manifest.files) ? manifest.files.length : 0),
          }
        : { ok: false, service: 'kandao-web', error: 'manifest_not_found' };
      return new Response(request.method === 'HEAD' ? null : JSON.stringify(payload), {
        status: manifest ? 200 : 404,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          ...PUBLIC_CORS_HEADERS,
        },
      });
    }
    if (isReadMethod && pathname === '/api/catalog') {
      const payload = {
        service: PRODUCT_NAME,
        origin: publicOrigin,
        openWeb: {
          robots: `${publicOrigin}/robots.txt`,
          sitemap: `${publicOrigin}/sitemap.xml`,
          llms: `${publicOrigin}/llms.txt`,
          llmsFull: `${publicOrigin}/llms-full.txt`,
          mcp: `${publicOrigin}/mcp`,
          mcpDiscovery: `${publicOrigin}/.well-known/mcp.json`,
          oembed: `${publicOrigin}/api/oembed`,
        },
        publicData: [
          '/data/kandao-chapter-index.json',
          '/data/packs/archaeology/index.json',
          '/data/packs/bible-66books-guides.json',
          '/data/packs/bible-landmarks-encyclopedia.json',
          '/data/packs/askbible-figures.json',
          '/data/persons/persons-index.json',
          '/assetlib/catalog-index.json',
        ],
        embedParams: '?embed=1&hud=0&book=gen&ch=33&tab=museum&theme=light|dark&lang=zh-CN|zh-TW|en&bottomOffset=0&markers=<url-encoded JSON [{id,lat,lng,title,level?,kind?}]>&selected=<marker id>',
      };
      return new Response(request.method === 'HEAD' ? null : JSON.stringify(payload, null, 2), {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600', ...PUBLIC_CORS_HEADERS },
      });
    }
    if (isReadMethod && pathname === '/api/oembed') {
      const fmt = (url.searchParams.get('format') || 'json').trim().toLowerCase();
      if (fmt !== 'json') {
        return new Response(JSON.stringify({ ok: false, error: 'unsupported_format' }), {
          status: 501,
          headers: { 'Content-Type': 'application/json; charset=utf-8', ...PUBLIC_CORS_HEADERS },
        });
      }
      const oembed = buildOembedResponse(url.searchParams.get('url'), {
        origin: publicOrigin,
        maxwidth: url.searchParams.get('maxwidth'),
        maxheight: url.searchParams.get('maxheight'),
      });
      if (!oembed.ok) {
        return new Response(JSON.stringify({ ok: false, error: oembed.error }), {
          status: oembed.status,
          headers: { 'Content-Type': 'application/json; charset=utf-8', ...PUBLIC_CORS_HEADERS },
        });
      }
      return new Response(request.method === 'HEAD' ? null : JSON.stringify(oembed.payload), {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600', ...PUBLIC_CORS_HEADERS },
      });
    }

    // 3. Markdown 直出与 Accept: text/markdown 内容协商
    const acceptHeader = (request.headers.get('accept') || '').toLowerCase();
    const wantsMarkdown = pathname.endsWith('.md') || (acceptHeader.includes('text/markdown') && !acceptHeader.includes('text/html'));
    if (isReadMethod && wantsMarkdown) {
      const md = await resolveMarkdownForPath(pathname, env, url.origin, publicOrigin);
      if (md) {
        return new Response(request.method === 'HEAD' ? null : md, {
          status: 200,
          headers: {
            'Content-Type': 'text/markdown; charset=utf-8',
            'Cache-Control': 'public, max-age=3600',
            Vary: 'Accept',
            ...PUBLIC_CORS_HEADERS,
          },
        });
      }
      if (pathname.endsWith('.md')) {
        return new Response(request.method === 'HEAD' ? null : '# Not Found\n', {
          status: 404,
          headers: { 'Content-Type': 'text/markdown; charset=utf-8', Vary: 'Accept', ...PUBLIC_CORS_HEADERS },
        });
      }
    }

    // 3.5 三层目录架构路由：/download、/privacy、纯浏览器无参 / 说明页、/web/* 网页版 App
    if (isReadMethod && pathname === '/downloads/seebible-android.apk') {
      return new Response(null, {
        status: 302,
        headers: {
          Location: ANDROID_APK_R2_URL,
          'Cache-Control': 'public, max-age=300',
          ...PUBLIC_CORS_HEADERS,
        },
      });
    }
    if (isReadMethod && (pathname === '/download' || pathname === '/download/' || pathname === '/privacy' || pathname === '/privacy/')) {
      const target = pathname.startsWith('/download') ? '/site/download.html' : '/site/privacy.html';
      const siteRes = await env.ASSETS.fetch(new Request(new URL(target, url.origin).toString(), { method: 'GET' }));
      if (siteRes.ok) {
        return withHeaders(siteRes, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'public, max-age=300, must-revalidate',
        });
      }
    }

    const ua = request.headers.get('user-agent') || '';
    const isNativePack =
      request.headers.get('x-packstore') === '1' ||
      /Dalvik|CFNetwork|SeeBible|Kandao|AskBible/i.test(ua);
    const hasMapOrEmbedParam = [
      'embed',
      'book',
      'ch',
      'chapter',
      'lang',
      'mode',
      'shellPlayer',
      'seamless',
      'verse',
      'place',
      'journey',
      'markers',
    ].some((k) => url.searchParams.has(k));

    if (isReadMethod && pathname === '/' && !wantsMarkdown && !hasMapOrEmbedParam && !isNativePack) {
      const homeRes = await env.ASSETS.fetch(new Request(new URL('/site/home.html', url.origin).toString(), { method: 'GET' }));
      if (homeRes.ok) {
        const rawHome = await homeRes.text();
        const meta = resolveRouteMeta('/', publicOrigin);
        const injectedHome = injectPageMeta(rawHome, meta, '/', publicOrigin);
        return new Response(request.method === 'HEAD' ? null : injectedHome, {
          status: 200,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'public, max-age=60, must-revalidate',
          },
        });
      }
    }

    if (isReadMethod && (pathname === '/web' || pathname.startsWith('/web/'))) {
      const isWebAsset = /\.([a-z0-9]{1,8})$/i.test(pathname) && !pathname.endsWith('.html');
      if (!isWebAsset) {
        const htmlRes = await env.ASSETS.fetch(new Request(new URL('/', url.origin).toString(), request));
        if (htmlRes.ok) {
          const rawHtml = await htmlRes.text();
          const strippedPath = pathname.replace(/^\/web(?=\/|$)/i, '') || '/';
          const meta = resolveRouteMeta(strippedPath, publicOrigin);
          const injected = injectPageMeta(rawHtml, meta, strippedPath, publicOrigin);
          return new Response(request.method === 'HEAD' ? null : injected, {
            status: 200,
            headers: {
              'Content-Type': 'text/html; charset=utf-8',
              'Cache-Control': 'public, max-age=0, must-revalidate',
            },
          });
        }
      }
    }

    // 4. 静态资源透传与分级缓存（保留 /fonts/*.pbf 压缩契约与 404 保护）
    const res = await env.ASSETS.fetch(request);
    const contentType = (res.headers.get('content-type') || '').toLowerCase();

    if (pathname.startsWith('/fonts/')) {
      if (res.status === 200 && !contentType.includes('text/html')) {
        return withHeaders(res, {
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'public, max-age=31536000, immutable',
          'Content-Type': 'application/x-protobuf',
        });
      }
      try {
        const upstream = await fetch(`https://tiles.openfreemap.org${pathname}`);
        return withHeaders(upstream, {
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'public, max-age=86400',
          'Content-Type': 'application/x-protobuf',
        });
      } catch {
        return res;
      }
    }

    const isStaticAssetPath =
      STATIC_ASSET_PREFIXES.some((prefix) => pathname.startsWith(prefix)) ||
      (/\.([a-z0-9]{1,8})$/i.test(pathname) && !pathname.endsWith('.html'));

    if ((isStaticAssetPath && contentType.includes('text/html')) || (res.status === 404 && isStaticAssetPath)) {
      return new Response('Not Found', {
        status: 404,
        statusText: 'Not Found',
        headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store, no-cache, must-revalidate' },
      });
    }

    if (
      pathname === '/pack-manifest.json' ||
      pathname === '/pack-manifest-preview.json' ||
      pathname === '/dlc-manifest.json' ||
      pathname === '/endpoints.json' ||
      pathname === '/sw.js'
    ) {
      return withHeaders(res, { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store, no-cache, must-revalidate' });
    }
    if (pathname === '/manifest.webmanifest') {
      return withHeaders(res, { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=3600' });
    }
    if (pathname.startsWith('/assets/') || pathname.startsWith('/assetlib/lib/') || pathname.startsWith('/dem-tiles/')) {
      return withHeaders(res, { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=31536000, immutable' });
    }
    // 博物馆展馆数据包：发布后要立刻生效，走 ETag 条件请求（命中返回 304，只多一次往返）；图片目录不在此列
    if (pathname.startsWith('/data/packs/archaeology/')) {
      return withHeaders(res, { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=0, must-revalidate' });
    }
    if (pathname.startsWith('/data/') || pathname.startsWith('/assetlib/') || pathname.startsWith('/models/') || pathname.startsWith('/basis/')) {
      return withHeaders(res, { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=300, stale-while-revalidate=86400' });
    }
    // 地形大图与宇宙贴图很少换（换时加 ?v=），浏览器留 30 天、过期后先用旧的再后台核对（D-506）：
    // 内嵌 AskBible 和 App 里没有 Service Worker，下过一次之后拉到太空就不必再等下载
    if (pathname.startsWith('/dem/') || pathname.startsWith('/cosmic/')) {
      return withHeaders(res, { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=2592000, stale-while-revalidate=31536000' });
    }
    if (
      pathname.startsWith('/sprites/') ||
      pathname.startsWith('/textures/') ||
      pathname.startsWith('/audio/') ||
      pathname.startsWith('/audio-bank/') ||
      pathname.startsWith('/banners/') ||
      pathname.startsWith('/covers/')
    ) {
      return withHeaders(res, { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800' });
    }
    if (pathname.startsWith('/downloads/')) {
      const extraHeaders = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=300' };
      if (pathname.endsWith('.apk')) {
        extraHeaders['Content-Type'] = 'application/vnd.android.package-archive';
        extraHeaders['Content-Disposition'] = 'attachment; filename="SeeBible-Android.apk"';
      }
      return withHeaders(res, extraHeaders);
    }

    // 5. 所有公开 HTML 页面路由注入人机一致 SEO / JSON-LD / oEmbed / <noscript>（绝不加 X-Frame-Options / noindex）
    if (isReadMethod && (res.status === 404 || contentType.includes('text/html') || !isStaticAssetPath)) {
      const htmlRes = contentType.includes('text/html') && res.status === 200
        ? res
        : await env.ASSETS.fetch(new Request(new URL('/', url.origin).toString(), request));
      if (!htmlRes.ok) return htmlRes;
      const rawHtml = await htmlRes.text();
      const meta = resolveRouteMeta(pathname, publicOrigin);
      let injected = injectPageMeta(rawHtml, meta, pathname, publicOrigin);
      // 读经页早拿本卷经文与分幕（D-503）：放在 <head> 最前，并带 Link 头（开了 Early Hints 时还能更早）
      const preloads = pathname === '/' ? readPreloadsFor(url) : [];
      const htmlHeaders = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate' };
      if (preloads.length > 0) {
        injected = injected.replace(/<head>/i, `<head>\n    ${preloadLinkTags(preloads)}`);
        htmlHeaders.Link = preloadLinkHeader(preloads);
      }
      return new Response(request.method === 'HEAD' ? null : injected, { status: 200, headers: htmlHeaders });
    }

    return res;
  },
};
