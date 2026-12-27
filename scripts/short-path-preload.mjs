/**
 * 地名短链（/capernaum、/迦百农…）与嵌入页 ?embed=1&landmark=<地点 id>（D-542）的随页预载（D-519）。
 * 原来要等地图引擎跑起来才去取路线数据，再取资料卡，再取展馆资料，最后才取图片，线上每一段都多等一次网络来回。
 * 这里在构建时算好「短链对应哪座展馆」，由网页外壳里的小脚本在打开短链时一起取；首页和其他页面不触发。
 */
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';

/** 短链落点必用的模块；依赖会自动带上 */
const MODULES = [
  'src/features/seamless/SeamlessAtlasView.tsx',
  'src/data/bibleAllRoutesData.ts',
  'src/utils/shortLinks.ts',
  'src/features/seamless/SeamlessTopHeader.tsx',
  'src/features/seamless/SeamlessLandmarkCard.tsx',
  'src/data/archaeology/museumHallByLandmark.ts',
  'src/data/archaeology/museumPackLoader.ts',
  'src/engine/seamless/demPackImpl.ts',
];

async function hallBySlug(root) {
  const entry = `
    export { warmFullBibleRoutes } from './src/data/bibleAllRoutes';
    export { listShortPathSlugs, resolveShortPath } from './src/utils/shortLinks';
    export { museumHallForLandmark } from './src/data/archaeology/museumHallByLandmark';`;
  const out = await build({
    stdin: { contents: entry, resolveDir: root, loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent',
  });
  const mod = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].contents).toString('base64')}`);
  await mod.warmFullBibleRoutes();
  const map = {};
  for (const slug of mod.listShortPathSlugs()) {
    const t = mod.resolveShortPath(`/${encodeURIComponent(slug)}`);
    const hall = t && !t.seamlessTargetId ? mod.museumHallForLandmark(t.landmarkId) : null;
    if (hall) map[slug] = hall;
  }
  if (map.capernaum !== 'capernaum') throw new Error('短链预载表生成失败：/capernaum 没有对上展馆');
  return map;
}

/**
 * @param {{ root: string, findChunk: (suffix: string) => string | null, walk: (file: string, out: Set<string>) => void,
 *   cssOf: (file: string) => string[], skip: (href: string) => boolean }} o
 */
export async function shortPathPreloadScript({ root, findChunk, walk, cssOf, skip }) {
  const files = new Set();
  for (const m of MODULES) {
    const f = findChunk(m);
    if (f) walk(f, files);
  }
  const js = [...files].map((f) => `/${f}`).filter((h) => !skip(h));
  const css = [...new Set([...files].flatMap(cssOf).map((f) => `/${f}`))].filter((h) => !skip(h));
  const halls = await hallBySlug(root);
  const index = JSON.parse(readFileSync(path.join(root, 'public/data/packs/archaeology/index.json'), 'utf8'));
  const hero = Object.fromEntries(index.cities.filter((c) => c.heroImageUrl).map((c) => [c.cityId, c.heroImageUrl]));
  return `<script data-short-path-preload>
      (function () {
        var q = location.search, p = location.pathname.replace(/^\\/web(?=\\/|$)/i, '').split('/').filter(Boolean);
        // 嵌入页带 ?landmark=<地点 id>（D-542）和地名短链落到同一张资料卡，一样随页预载
        var lm = /[?&]embed=(1|true)(&|$)/i.test(q) && (/[?&]landmark=([a-z0-9_]{2,64})(&|$)/i.exec(q) || [])[1];
        if ((!p.length && !lm) || /[?&](sandbox|tab)=/.test(q) || /^(museum|atlas|map|earth|creation)$/i.test(p[0] || '')) return;
        // 电脑宽屏的外层只是体验框，地图在里面的 iframe 里自己预载；外层抢着下会拖慢自己的首屏（判定与 main.tsx 一致）
        var framed = true;
        try { framed = window.self !== window.top; } catch (e) {}
        var direct = /[?&](device=(phone|ipad)|embed=(1|true)|hud=(0|false))(&|$)/i.test(q) || window.SeeBibleNative;
        if (!framed && !direct && !matchMedia('(any-pointer: coarse)').matches && innerWidth > 720) return;
        function add(rel, href, as, pri) {
          var l = document.createElement('link');
          l.rel = rel; l.href = href;
          if (as) l.as = as;
          if (as !== 'image') l.crossOrigin = 'anonymous';
          if (pri) l.fetchPriority = pri;
          document.head.appendChild(l);
        }
        ${JSON.stringify(js)}.forEach(function (h) { add('modulepreload', h, '', 'low'); });
        ${JSON.stringify(css)}.forEach(function (h) { add('preload', h, 'style', 'low'); });
        var slug = lm || (/^(p|to|place)$/i.test(p[0]) && p[1]) || p[0];
        try { slug = decodeURIComponent(slug).trim().toLowerCase(); } catch (e) {}
        var hall = ${JSON.stringify(halls)}[slug], hero = ${JSON.stringify(hero)}[hall];
        if (hall) add('preload', '/data/packs/archaeology/' + hall + '.json', 'fetch');
        if (hero) add('preload', hero, 'image', 'high');
      })();
    </script>`;
}
