// 首屏大文件直接回构建时预压好的 brotli 最高档文件（scripts/precompress-assets.mjs 生成，放在 /_br/assets/<名>.br）。
// 只有 wrangler.toml 的 run_worker_first 里列了 `/assets/<前缀>*` 的请求才会进到这里；
// 浏览器不收 br、带 Range、或预压文件不存在时一律返回 null，由调用方照旧走原静态文件，行为和以前一样。

const BR_ASSET_RE = /^\/assets\/([A-Za-z0-9_.-]+\.(m?js|css))$/;

export function acceptsBrotli(request) {
  return /(?:^|[\s,])br(?:\s*;|\s*,|\s*$)/i.test(request.headers.get('accept-encoding') || '');
}

export async function handleBrotliAsset(request, env, url) {
  const m = BR_ASSET_RE.exec(url.pathname);
  if (!m || !acceptsBrotli(request) || request.headers.has('range')) return null;
  if (!env?.ASSETS || typeof env.ASSETS.fetch !== 'function') return null;
  let res;
  try {
    res = await env.ASSETS.fetch(new Request(new URL(`/_br/assets/${m[1]}.br`, url.origin).toString(), { method: 'GET' }));
  } catch {
    return null;
  }
  if (res.status !== 200 || (res.headers.get('content-type') || '').toLowerCase().includes('text/html')) return null;
  return new Response(request.method === 'HEAD' ? null : res.body, {
    status: 200,
    // 内容已经是 br：告诉运行时别再压一遍
    encodeBody: 'manual',
    headers: {
      'Content-Type': m[2] === 'css' ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8',
      'Content-Encoding': 'br',
      Vary: 'Accept-Encoding',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
