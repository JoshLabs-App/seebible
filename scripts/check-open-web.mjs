#!/usr/bin/env node
/**
 * 圣经世界 Open Web 硬门禁（< 0.5 秒，零外部依赖）：
 * 验证 SEO & AI-Crawler Friendly、Open Citability (llms.txt / MCP / Markdown)、
 * CORS * 公开只读接口、Frame-Friendly (?embed=1 / oEmbed / 无 X-Frame-Options) 与 PackStore 原字节保护。
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../worker/index.js';
import { MUSEUM_CITY_META } from '../worker/open-web-catalog.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = 'https://kd.askbible.me';

const rawIndexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const rawHeaders = fs.readFileSync(path.join(ROOT, 'public/_headers'), 'utf8');

// 静态检查：public/_headers 与 index.html 严禁出现阻断收录或跨站嵌入的指令
assert.ok(!/X-Frame-Options/i.test(rawHeaders), 'public/_headers 禁止设置 X-Frame-Options');
assert.ok(!/frame-ancestors/i.test(rawHeaders), 'public/_headers 禁止设置 frame-ancestors');
assert.ok(!/X-Robots-Tag\s*:\s*noindex/i.test(rawHeaders), 'public/_headers 禁止设置 noindex');
assert.ok(!/noindex/i.test(rawIndexHtml), 'index.html 禁止设置 noindex');
assert.ok(!/X-Frame-Options/i.test(rawIndexHtml), 'index.html 禁止设置 X-Frame-Options');

function createMockEnv() {
  return {
    ASSETS: {
      async fetch(req) {
        const u = new URL(req.url);
        let p = decodeURIComponent(u.pathname);
        if (p === '/' || p === '/index.html') {
          return new Response(rawIndexHtml, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        }
        const rel = p.replace(/^\/+/, '');
        const candidate = path.join(ROOT, 'public', rel);
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          const ext = path.extname(candidate).toLowerCase();
          const mime = ext === '.json' ? 'application/json' : ext === '.html' ? 'text/html' : 'application/octet-stream';
          return new Response(fs.readFileSync(candidate), { status: 200, headers: { 'Content-Type': mime } });
        }
        return new Response('Not Found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
      },
    },
  };
}

const env = createMockEnv();
async function callWorker(pathOrUrl, init = {}) {
  const target = pathOrUrl.startsWith('http') ? pathOrUrl : `${ORIGIN}${pathOrUrl}`;
  return worker.fetch(new Request(target, init), env);
}

// 1. robots.txt
{
  const res = await callWorker('/robots.txt');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  const txt = await res.text();
  for (const bot of ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended', '*']) {
    assert.ok(txt.includes(`User-agent: ${bot}`), `robots.txt 必须显式包含 ${bot}`);
  }
  assert.ok(txt.includes('Allow: /'));
  assert.ok(txt.includes(`Sitemap: ${ORIGIN}/sitemap.xml`));
}

// 2. sitemap.xml
{
  const res = await callWorker('/sitemap.xml');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  const xml = await res.text();
  assert.ok(xml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
  for (const p of ['/', '/atlas', '/museum', '/jerusalem', '/gen', '/rev', '/llms.txt']) {
    assert.ok(xml.includes(`<loc>${ORIGIN}${p}</loc>`), `sitemap.xml 缺少 ${p}`);
  }
}

// 3. llms.txt & llms-full.txt
{
  for (const p of ['/llms.txt', '/llms-full.txt']) {
    const res = await callWorker(p);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
    assert.ok((res.headers.get('content-type') || '').includes('text/plain'));
    const txt = await res.text();
    assert.ok(txt.includes('/mcp'), `${p} 应包含 /mcp`);
    assert.ok(txt.includes('.md'), `${p} 应包含 .md 路由说明`);
    assert.ok(txt.includes('?embed=1'), `${p} 应包含 ?embed=1 说明`);
    assert.ok(txt.includes('/api/oembed'), `${p} 应包含 /api/oembed 说明`);
  }
}

// 4. /.well-known/mcp.json & OPTIONS /mcp & POST /mcp
{
  const disc = await callWorker('/.well-known/mcp.json');
  assert.equal(disc.status, 200);
  assert.equal(disc.headers.get('access-control-allow-origin'), '*');
  const discJson = await disc.json();
  assert.equal(discJson.endpoint, `${ORIGIN}/mcp`);

  const opt = await callWorker('/mcp', { method: 'OPTIONS' });
  assert.equal(opt.status, 204);
  assert.equal(opt.headers.get('access-control-allow-origin'), '*');

  const rpc = async (method, params = {}) => {
    const res = await callWorker('/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
    return res.json();
  };

  const initRes = await rpc('initialize');
  assert.ok(initRes.result?.protocolVersion);

  const listRes = await rpc('tools/list');
  assert.equal(listRes.result.tools.length, 6);

  for (const [tool, args] of [
    ['get_system_manifest', {}],
    ['get_chapter_atlas', { book: 'gen', chapter: 1 }],
    ['get_museum_gallery', { cityId: 'jerusalem' }],
    ['search_landmarks', { query: '耶路撒冷' }],
    ['build_embed_link', { slug: 'jerusalem' }],
  ]) {
    const r = await rpc('tools/call', { name: tool, arguments: args });
    assert.ok(r.result?.content?.[0]?.text, `MCP 工具 ${tool} 调用失败`);
  }

  const readRes = await rpc('resources/read', { uri: 'seebible://museum/index' });
  assert.ok(readRes.result?.contents?.[0]?.text?.includes('jerusalem'));
}

// 5. /api/oembed & /api/catalog & /api/health
{
  const okRes = await callWorker(`/api/oembed?url=${encodeURIComponent(`${ORIGIN}/jerusalem`)}`);
  assert.equal(okRes.status, 200);
  assert.equal(okRes.headers.get('access-control-allow-origin'), '*');
  const payload = await okRes.json();
  assert.equal(payload.version, '1.0');
  assert.ok(payload.html.includes('embed=1'), 'oEmbed html 必须包含 embed=1');

  const badRes = await callWorker('/api/oembed?url=https://evil.example.com/x');
  assert.equal(badRes.status, 404);

  const catRes = await callWorker('/api/catalog');
  assert.equal(catRes.status, 200);
  assert.equal(catRes.headers.get('access-control-allow-origin'), '*');
}

// 6. Markdown 直出与 Accept: text/markdown 内容协商
{
  for (const p of ['/index.md', '/jerusalem.md', '/gen.md', '/museum.md', '/museum/jerusalem.md', '/beats/gen/1.md']) {
    const res = await callWorker(p);
    assert.equal(res.status, 200, `${p} 应返回 200`);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
    assert.equal(res.headers.get('vary'), 'Accept');
    assert.ok((res.headers.get('content-type') || '').includes('text/markdown'), `${p} 应返回 text/markdown`);
    const body = await res.text();
    assert.ok(body.includes('# '), `${p} Markdown 缺少标题`);
  }

  // 数据包里的每座展馆都要能取到 Markdown、有自己的页面标题、MCP 查得到（名录由数据包生成，不许再出现「包里有、边缘服务不认」）
  const hallIndex = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/packs/archaeology/index.json'), 'utf8'));
  assert.ok(hallIndex.cities.length >= 19, `展馆数据包应不少于 19 座，实际 ${hallIndex.cities.length}`);
  assert.deepEqual(
    Object.keys(MUSEUM_CITY_META).sort(),
    hallIndex.cities.map((c) => c.cityId).sort(),
    '边缘服务的展馆名录与数据包不一致，请运行 npm run museum:pack',
  );
  for (const hall of hallIndex.cities) {
    const md = await callWorker(`/museum/${hall.cityId}.md`);
    assert.equal(md.status, 200, `/museum/${hall.cityId}.md 应返回 200`);
    assert.ok((await md.text()).includes(hall.cityNameZh), `/museum/${hall.cityId}.md 应含馆名「${hall.cityNameZh}」`);

    const page = await callWorker(`/museum/${hall.cityId}`, { headers: { Accept: 'text/html' } });
    assert.equal(page.status, 200, `/museum/${hall.cityId} 应返回 200`);
    assert.ok((await page.text()).includes(`${hall.cityNameZh}馆 · 圣经博物馆`), `/museum/${hall.cityId} 页面标题应是本馆馆名`);

    const mcp = await callWorker('/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get_museum_gallery', arguments: { cityId: hall.cityId } } }),
    });
    const gallery = JSON.parse((await mcp.json()).result.content[0].text);
    assert.equal(gallery.cityId, hall.cityId, `MCP get_museum_gallery 查不到 ${hall.cityId}`);
    assert.equal(gallery.cards.length, hall.cardCount, `MCP get_museum_gallery ${hall.cityId} 卡数应为 ${hall.cardCount}`);
  }
  const sitemap = await (await callWorker('/sitemap.xml')).text();
  for (const hall of hallIndex.cities) {
    assert.ok(sitemap.includes(`/museum/${hall.cityId}<`), `站点地图缺 /museum/${hall.cityId}`);
  }

  const neg = await callWorker('/jerusalem', { headers: { Accept: 'text/markdown' } });
  assert.equal(neg.status, 200);
  assert.ok((neg.headers.get('content-type') || '').includes('text/markdown'));
  assert.equal(neg.headers.get('vary'), 'Accept');
}

// 7. HTML 页面注入（canonical / ld+json / oembed / llms.txt / mcp-server / noscript，且无禁止头）
{
  for (const p of ['/', '/jerusalem', '/gen', '/museum']) {
    const res = await callWorker(p, { headers: { Accept: 'text/html' } });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-frame-options'), null, `${p} 不得有 X-Frame-Options`);
    const csp = res.headers.get('content-security-policy') || '';
    assert.ok(!/frame-ancestors/i.test(csp), `${p} 不得有限制性 frame-ancestors`);
    const html = await res.text();
    assert.ok(!/noindex/i.test(html), `${p} 不得含 noindex`);
    assert.ok(html.includes('rel="canonical"'), `${p} 缺少 canonical`);
    assert.ok(html.includes('application/ld+json'), `${p} 缺少 ld+json`);
    assert.ok(html.includes('application/json+oembed'), `${p} 缺少 oembed discovery`);
    assert.ok(html.includes('href="/llms.txt"'), `${p} 缺少 llms.txt link`);
    assert.ok(html.includes('rel="mcp-server"'), `${p} 缺少 mcp-server link`);
    assert.ok(html.includes('<noscript data-edge-seo="1">'), `${p} 缺少 noscript 摘要`);
  }
}

// 8. 原生 PackStore 原字节保护
{
  const res = await callWorker('/index.html', { headers: { 'x-packstore': '1' } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  assert.equal(res.headers.get('content-type'), 'application/octet-stream');
  const body = await res.text();
  assert.equal(body, rawIndexHtml, '/index.html 原字节被意外篡改！');
}

// 9. 安卓 APK 旧路径兼容 302 跳转至 R2 公开桶
{
  const res = await callWorker('/downloads/seebible-android.apk', { method: 'HEAD' });
  assert.equal(res.status, 302, '/downloads/seebible-android.apk 应返回 302 跳转至 R2');
  assert.equal(
    res.headers.get('location'),
    'https://dl.askbible.me/seebible/android/seebible-android.apk',
    'APK 跳转目标必须是 R2 公开直链',
  );
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
}

// 10. 近景地形瓦片同源边缘缓存（D-503）：只转发合法 z5–15 坐标到 AWS Terrarium，回 immutable 强缓存
{
  const realFetch = globalThis.fetch;
  const upstreamCalls = [];
  globalThis.fetch = async (u, init) => {
    upstreamCalls.push({ u: String(u), cf: init?.cf });
    return new Response(new Uint8Array([137, 80, 78, 71]), { status: 200, headers: { 'Content-Type': 'image/png' } });
  };
  try {
    const ok = await callWorker('/dem-t/12/2448/1666.png');
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get('content-type'), 'image/png');
    assert.match(ok.headers.get('cache-control') || '', /immutable/);
    assert.equal(ok.headers.get('access-control-allow-origin'), '*');
    assert.equal(upstreamCalls[0].u, 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/2448/1666.png');
    assert.ok(upstreamCalls[0].cf?.cacheEverything, '/dem-t/ 必须让边缘缓存上游瓦片');
    for (const bad of ['/dem-t/4/1/1.png', '/dem-t/16/1/1.png', '/dem-t/5/32/1.png', '/dem-t/12/a/1.png', '/dem-t/12/1/1.png/x', '/dem-t/12/-1/1.png']) {
      const res = await callWorker(bad);
      assert.ok(res.status === 400, `${bad} 应拒绝（得到 ${res.status}）`);
    }
    assert.equal(upstreamCalls.length, 1, '非法坐标不得打到上游');
    const notTile = await callWorker('/dem-tiles/boot-pack.bin');
    assert.equal(notTile.status, 200, '/dem-tiles/ 本地瓦片不得被 /dem-t/ 代理截走');
  } finally {
    globalThis.fetch = realFetch;
  }
}

// 11. 读经页早拿本卷经文与分幕（D-503）：地址须与前端 fetch 完全一致；创 1 已内置不预载
{
  const res = await callWorker('/?book=john&ch=21&embed=1&tab=read');
  const html = await res.text();
  assert.ok(html.includes('href="https://askbible.me/scripture/cuv-simp/JHN.json"'), '读经页应预载本卷经文');
  assert.ok(html.includes('href="/data/beats/john.json"'), '读经页应预载本卷分幕');
  assert.match(res.headers.get('link') || '', /rel=preload/);
  const exo = await (await callWorker('/?book=exod&ch=14')).text();
  assert.ok(exo.includes('/data/beats/exo.json') && exo.includes('/scripture/cuv-simp/EXO.json'), '出埃及记预载地址须用 exo / EXO');
  const gen1 = await callWorker('/?book=gen&ch=1&embed=1');
  assert.ok(!(await gen1.text()).includes('data-edge-preload'), '创 1 经文与分幕已内置，不应预载');
  const bad = await callWorker('/?book=nope&embed=1');
  assert.ok(!(await bad.text()).includes('data-edge-preload'), '不认识的书卷不应预载');
}

console.log('[open-web] 所有 Open Web 四维门禁（SEO/AI爬虫 · Markdown/MCP · CORS * · 跨站嵌入/oEmbed · PackStore 保护 · R2 APK 跳转 · 地形瓦片边缘缓存 · 读经预载）全部通过！');
