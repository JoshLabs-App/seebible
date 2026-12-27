import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import type { OutputChunk } from 'rollup';
import type { Plugin } from 'vite';
// @ts-expect-error 纯 JS 构建插件，无类型声明
import { shortPathPreloadScript } from './scripts/short-path-preload.mjs';
import { precompressAssets } from './scripts/precompress-assets.mjs';
import { SW_CONTENT_PLACEHOLDER, stampSwContentVersions } from './scripts/sw-content-versions.mjs';
// @ts-expect-error 纯 JS 构建插件，无类型声明
import { viewportFallback } from './scripts/postcss-viewport-fallback.mjs';

const BOOT_AUX_FETCH_PRELOADS: readonly string[] = [];

/**
 * 冷开提速：内联 10 KB 首帧封面，按 HTTP/2 优先级梯队注入预加载（入口 JS/CSS 优先），并写 4 项精简 Early Hints。
 * 排除按需懒加载的重包（Three.js / personAssets / 传统沙盘 App / 全量路线库）。
 */
function bootPreloadPlugin(): Plugin {
  let outDir = 'dist';
  let earlyHintLines: string[] = [];
  let swCoreUrls: string[] = [];
  let warmUrls: string[] = [];

  return {
    name: 'kandao-boot-preload',
    apply: 'build',
    configResolved(cfg) {
      outDir = cfg.build.outDir || 'dist';
    },
    transformIndexHtml: {
      order: 'post',
      async handler(html, ctx) {
        const bundle = ctx.bundle;
        if (!bundle) return html;

        // 首屏已内联 0 请求高清矢量 SVG 古沙盘封面，不再注入粗像素位图
        let nextHtml = html;

        const chunks = Object.values(bundle).filter((c): c is OutputChunk => c.type === 'chunk');
        const entry = chunks.find((c) => c.isEntry);
        const walk = (name: string, out: Set<string>) => {
          if (out.has(name)) return;
          out.add(name);
          const c = bundle[name];
          if (c && c.type === 'chunk') c.imports.forEach((n) => walk(n, out));
        };
        const already = new Set<string>();
        if (entry) walk(entry.fileName, already);

        const existingHrefs = new Set<string>(
          [...nextHtml.matchAll(/<link\b[^>]*\bhref=["']([^"']+)["']/gi)].map((m) => m[1]),
        );

        const jsSet = new Set<string>();
        const cssSet = new Set<string>();
        const swJsSet = new Set<string>();
        const swCssSet = new Set<string>();
        const NON_CRITICAL_HEAD_PRELOAD_RE = /(?:StagePlayBar|IosSheet|useChapterPlayback|loadCatalog|scaleRulerSpec|useDismissOnOutsideTap)/;
        for (const m of [
          'src/features/seamless/SeamlessRoot.tsx',
          'src/features/seamless/SeamlessAtlasView.tsx',
        ]) {
          const c =
            chunks.find((x) => x.facadeModuleId?.endsWith(m)) ??
            chunks.find((x) => x.moduleIds.some((id) => id.endsWith(m)));
          if (!c) continue;
          const deps = new Set<string>();
          walk(c.fileName, deps);
          for (const d of deps) {
            if (
              already.has(d) ||
              /(?:vendor-three|genesis1-shaders|personAssets|App-|bibleAllRoutesData|postBootLayers|worldSoundscapeEngine|sceneSoundProfiles|SeamlessLandmarkCard|askbibleAuth|sceneKinds|bookRoute|StagePersonCard|ancientWaterways|waterwaysGeoJson)/.test(d)
            ) {
              continue;
            }
            const href = `/${d}`;
            if (!existingHrefs.has(href)) {
              swJsSet.add(href);
              if (!NON_CRITICAL_HEAD_PRELOAD_RE.test(d)) jsSet.add(href);
            }
            (bundle[d] as { viteMetadata?: { importedCss?: Set<string> } }).viteMetadata?.importedCss?.forEach(
              (css) => {
                const cssHref = `/${css}`;
                if (!existingHrefs.has(cssHref)) {
                  swCssSet.add(cssHref);
                  if (!NON_CRITICAL_HEAD_PRELOAD_RE.test(css)) cssSet.add(cssHref);
                }
              },
            );
          }
        }

        const workerKey = Object.keys(bundle).find((f) => /assets\/maplibre-gl-worker-/.test(f));
        const links: string[] = [];

        // 2) 按 HTTP/2 调度梯队插入在入口 JS/CSS 之后：核心 JS -> Worker -> 单包 DEM -> 动态 CSS -> 低优辅助数据
        for (const href of jsSet) {
          links.push(`<link rel="modulepreload" crossorigin href="${href}" />`);
        }
        if (workerKey && !existingHrefs.has(`/${workerKey}`)) {
          links.push(`<link rel="preload" as="fetch" crossorigin href="/${workerKey}" />`);
        }
        for (const cssHref of cssSet) {
          links.push(`<link rel="preload" as="style" crossorigin href="${cssHref}" />`);
        }
        for (const dataHref of BOOT_AUX_FETCH_PRELOADS) {
          if (!existingHrefs.has(dataHref)) {
            links.push(`<link rel="preload" as="fetch" crossorigin fetchpriority="low" href="${dataHref}" />`);
          }
        }

        // 3) 精简 Cloudflare 103 Early Hints（5 项核心首包：入口 JS / Preact / MapLibre / Worker / 单包 DEM）
        const preactChunk = chunks.find((c) => c.fileName.startsWith('assets/vendor-preact-'));
        const maplibreChunk = chunks.find((c) => c.fileName.startsWith('assets/vendor-maplibre-'));
        earlyHintLines = [
          ...(entry ? [`  Link: </${entry.fileName}>; rel=modulepreload; crossorigin`] : []),
          ...(preactChunk ? [`  Link: </${preactChunk.fileName}>; rel=modulepreload; crossorigin`] : []),
          ...(maplibreChunk ? [`  Link: </${maplibreChunk.fileName}>; rel=modulepreload; crossorigin`] : []),
          ...(workerKey ? [`  Link: </${workerKey}>; rel=preload; as=fetch; crossorigin`] : []),
          '  Link: </dem-tiles/boot-pack.bin>; rel=preload; as=fetch; crossorigin',
        ];
        const entryCss = [...nextHtml.matchAll(/<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["']/gi)].map((m) => m[1]);
        const entryAssets = [...already].map((d) => `/${d}`);
        swCoreUrls = [...new Set([
          ...entryCss,
          ...entryAssets,
          ...swJsSet,
          ...swCssSet,
          ...(workerKey ? [`/${workerKey}`] : []),
        ])];

        // AskBible 空闲时用隐藏 iframe 打开 /warm，把内嵌地图冷开要的文件先下进缓存（D-352）
        warmUrls = [...new Set([
          ...swCoreUrls.filter((u) => /\.(?:m?js|css)$/.test(u)),
          ...(maplibreChunk ? [`/${maplibreChunk.fileName}`] : []),
          '/dem-tiles/boot-pack.bin',
        ])];
        if (!links.length) return nextHtml;
        // 地图首屏预载只给无缝地图入口（与 main.tsx 同一判定）。旧界面入口 2026-12-14 下线后，除 ?sandbox= 外全部进地图，
        // 短链（如 /capernaum）也一样，所以都要预载地图引擎；?sandbox= 不画地图，不预载（D-398 / D-517）。
        const MAP_ONLY_RE = /(?:SeamlessRoot|SeamlessAtlasView|maplibre)/;
        const shared = links.filter((l) => !MAP_ONLY_RE.test(l));
        const writes = links.filter((l) => MAP_ONLY_RE.test(l)).map((l) => `document.write('${l}');`).join('\n      ');
        // 博物馆内嵌入口（D-526）：不预载地图，改预载博物馆页面自己的文件与目录
        const museumFiles = new Set<string>();
        for (const m of ['src/features/seamless/museumEmbedEntry.ts', 'src/features/seamless/MuseumEmbedRoot.tsx']) {
          const c = chunks.find((x) => x.moduleIds.some((id) => id.endsWith(m)));
          if (c) walk(c.fileName, museumFiles);
        }
        const museumCss = new Set(
          [...museumFiles].flatMap((f) => [...((bundle[f] as { viteMetadata?: { importedCss?: Set<string> } })?.viteMetadata?.importedCss ?? [])]),
        );
        const museumPreload = JSON.stringify([
          ...[...museumFiles].filter((f) => !already.has(f)).map((f) => `/${f}`),
          ...[...museumCss].map((f) => `/${f}`),
        ]);
        const block =
          shared.map((l) => `    ${l}\n`).join('') +
          `    <script>\n      (function () {\n` +
          `        if (new URLSearchParams(location.search).has('sandbox')) return;\n` +
          `        if (document.documentElement.hasAttribute('data-museum-embed')) {\n` +
          `          ${museumPreload}.forEach(function (h) { var c = /css$/.test(h), l = document.createElement('link'); l.rel = c ? 'preload' : 'modulepreload'; if (c) l.as = 'style'; l.crossOrigin = 'anonymous'; l.href = h; document.head.appendChild(l); });\n` +
          `          return;\n        }\n` +
          `      ${writes}\n      })();\n    </script>\n`;
        // 短链落点要用的包、展馆资料和首图随网页一起取（D-519）；首页不触发，体积另有 shortPathPreloadKB 上限
        const shortPath = await shortPathPreloadScript({
          root: __dirname,
          findChunk: (m: string) => chunks.find((c) => c.moduleIds.some((id) => id.endsWith(`/${m}`)))?.fileName ?? null,
          walk,
          cssOf: (f: string) => [...((bundle[f] as { viteMetadata?: { importedCss?: Set<string> } })?.viteMetadata?.importedCss ?? [])],
          skip: (h: string) => already.has(h.slice(1)) || jsSet.has(h) || cssSet.has(h) || existingHrefs.has(h),
        });
        // 必须排在样式表之前：内联脚本会等前面的样式表下完才执行，线上白等一个来回（D-519）
        const firstCss = nextHtml.search(/<link\b[^>]*rel=["']stylesheet["']/i);
        const at = firstCss >= 0 ? firstCss : nextHtml.indexOf('</head>');
        return `${nextHtml.slice(0, at)}${block.trimStart()}    ${shortPath}\n    ${nextHtml.slice(at)}`;
      },
    },
    closeBundle() {
      if (earlyHintLines.length) {
        const headersPath = path.resolve(outDir, '_headers');
        if (fs.existsSync(headersPath)) {
          const raw = fs.readFileSync(headersPath, 'utf8');
          const cleaned = raw.replace(/# \[kandao-early-hints\][\s\S]*?# \[\/kandao-early-hints\]\n*/g, '');
          const hintBlock = `# [kandao-early-hints]\n/\n${earlyHintLines.join('\n')}\n# [/kandao-early-hints]\n\n`;
          fs.writeFileSync(headersPath, `${hintBlock}${cleaned}`, 'utf8');
        }
      }
      if (warmUrls.length) {
        const warm = `<!doctype html><meta charset="utf-8"><title>warm</title><script>(function(){var u=${JSON.stringify(warmUrls)},c=navigator.connection,i=0;function done(){try{parent.postMessage({type:"kandao:warm-done",n:i},"*")}catch(e){}}if(c&&c.saveData)return done();(function next(){if(i>=u.length)return done();fetch(u[i++],{priority:"low"}).then(function(r){return r.arrayBuffer()}).catch(function(){}).then(next)})()})()</script>`;
        fs.writeFileSync(path.resolve(outDir, 'warm.html'), warm, 'utf8');
      }
      const swPath = path.resolve(outDir, 'sw.js');
      if (swCoreUrls.length && fs.existsSync(swPath)) {
        const swRaw = fs.readFileSync(swPath, 'utf8');
        if (swRaw.includes('/*__SW_CORE_PRECACHE__*/')) {
          const lines = swCoreUrls.map((u) => `  '${u}',`).join('\n');
          fs.writeFileSync(swPath, swRaw.replace('/*__SW_CORE_PRECACHE__*/', lines), 'utf8');
        }
      }
      // 不带版本的资源目录按产物内容算指纹写进离线缓存脚本，文件一换缓存就跟着换（见 scripts/sw-content-versions.mjs）
      if (fs.existsSync(swPath) && fs.readFileSync(swPath, 'utf8').includes(SW_CONTENT_PLACEHOLDER)) {
        stampSwContentVersions(path.resolve(outDir));
      }
      // 首屏大文件预压 brotli 最高档，边缘服务直接回（wrangler.toml 里 /assets/<前缀>* 列哪些压哪些）
      precompressAssets(path.resolve(outDir), __dirname);
    },
  };
}

function formatBuildTime(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * 视觉标准 JSON（src/data/archaeology/visualSpecs/*.json）进前端包时只留建模要用的字段（D-386）：
 * 去掉机位、取色、照片清单、博物馆配图设置和各处中文说明 / 出处，其余字段原样保留；门禁与对拍脚本读原文件不受影响。
 */
function visualSpecSlim(): Plugin {
  const PROSE = new Set(['zh', 'source', 'sourceNote', 'note', 'notes', 'storeyNote', 'cameras', 'colors', 'colorRef', 'referencePhotos', 'museumSprite']);
  return {
    name: 'visual-spec-slim',
    enforce: 'pre',
    transform(code, id) {
      if (!/visualSpecs[\\/][^\\/]+\.json$/.test(id.split('?')[0])) return null;
      const spec = JSON.parse(code) as Record<string, unknown>;
      const drop = (o: unknown): unknown => {
        if (Array.isArray(o)) return o.map(drop);
        if (!o || typeof o !== 'object') return o;
        return Object.fromEntries(Object.entries(o as Record<string, unknown>).filter(([k]) => !PROSE.has(k)).map(([k, v]) => [k, drop(v)]));
      };
      const slim = drop(spec);
      return { code: JSON.stringify(slim), map: null };
    },
  };
}

/**
 * 只在开发服务生效：原样转发 MapLibre 地图后台线程文件。
 * 开发服务会给 node_modules 里的 .mjs 插一行 `/@vite/client` 引用，后台线程里加载不了，地图就一直空白；正式构建不受影响。
 */
function devRawMaplibreWorker(): Plugin {
  return {
    name: 'dev-raw-maplibre-worker',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__maplibre-worker.mjs', (_req, res) => {
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        res.end(fs.readFileSync(path.resolve(__dirname, 'node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs')));
      });
    },
  };
}

export default defineConfig({
  plugins: [visualSpecSlim(), preact(), bootPreloadPlugin(), devRawMaplibreWorker()],
  // iOS 15 / 老 WebView 不认 @container 与 cqh/cqw，构建时自动补旧写法兜底（O-38 / D-373）
  css: { postcss: { plugins: [viewportFallback()] } },
  define: {
    __BUILD_TIME__: JSON.stringify(formatBuildTime()),
    // U-10 / D-376：第几次发布（npm run deploy 读线上上一次 +1 注入，设置里显示 V1001）；本机开发为空
    __RELEASE_NO__: JSON.stringify((process.env.SEEBIBLE_RELEASE_NO || '').trim()),
  },
  server: {
    host: true,
    port: 5193,
    strictPort: true,
  },
  preview: {
    host: true,
    port: 5193,
    strictPort: true,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          // KTX2 解码只在资产库按需切显卡格式时用，单独成块、用到才下载（D-329）
          if (id.includes('node_modules/three/examples/jsm/loaders/KTX2Loader') || id.includes('node_modules/three/examples/jsm/libs/zstddec') || id.includes('node_modules/three/examples/jsm/utils/WorkerPool')) return 'vendor-three-ktx2';
          // glTF 加载器只在方舟外壳模型用到时才下载
          // 博物馆「3D 转着看」才用的旋转控件与 meshopt 解码，单独成块，不挤进首屏的 vendor-three（O-64）
          if (id.includes('node_modules/three/examples/jsm/controls/OrbitControls') || id.includes('node_modules/three/examples/jsm/libs/meshopt_decoder')) return 'vendor-three-orbit';
          if (id.includes('node_modules/three/examples/jsm/loaders/GLTFLoader') || id.includes('node_modules/three/examples/jsm/utils/BufferGeometryUtils')) return 'vendor-three-gltf';
          if (id.includes('src/engine/genesis1/genesis1Shaders') || id.includes('src/engine/genesis1/genesis1PostAndStarShaders')) {
            return 'genesis1-shaders';
          }
          // 精灵左右朝向表（17KB 源码）由演员条与舞台导演两处共用：单独成块，免得压在 SeamlessAtlasView 分包预算上
          if (id.includes('src/data/person-assets/spriteFacing')) return 'spriteFacing';
          // 人物立牌数据按时代拆成两块（D-392）：personAssets 本体与每块 gzip 都稳在 30KB 单块上限下并留余量，
          // 不依赖 zlib 在不同 CPU 架构上的细微差异；仍由 personAssets 静态引入，功能与加载时机不变
          if (/src\/data\/person-assets\/(edenToIsaac|jacobAndJoseph|egyptAndMoses|wildernessAndJudges|kingdomProphets)Sprites/.test(id)) return 'personSpritesOld';
          if (/src\/data\/person-assets\/(exileReturn|nt|extendedCast|extendedCast2|extendedCastPack|t1CompletePack)/.test(id)) return 'personSpritesNew';
          // 耶路撒冷四步法地标建模（希律王宫 D-395、西罗亚池 / 大卫城 D-387）与各自标准 JSON 单独成块（D-397）：
          // 都是只读自家标准的叶子模块，仍由 monuments 静态引入，加载时机不变，realJerusalemCity 回到 30KB 单块上限下
          if (/src\/engine\/seamless\/cities\/realJerusalem\/(herodPalace|siloamPool|cityOfDavid)\.ts$/.test(id) || /visualSpecs\/(herod_palace|siloam_pool|city_of_david)\.json$/.test(id)) return 'realJerusalemLandmarks';
          // 真实耶路撒冷的城区平面数据（纯数据叶子）单独成块，只被 realJerusalemCity 引入（D-518）
          if (/src\/data\/jerusalem\/realCity(PlanFirstTemple|PlanSecondTemple|Shared)\.ts$/.test(id)) return 'realJerusalemPlans';
          if (id.includes('node_modules/three')) return 'vendor-three';
          if (id.includes('node_modules/maplibre-gl')) {
            return 'vendor-maplibre';
          }
          if (id.includes('node_modules/preact') || id.includes('node_modules/@preact')) {
            return 'vendor-preact';
          }
          return undefined;
        },
      },
    },
  },
});
