// 构建后给首屏大文件预压 brotli 最高档（q11），放进 dist/_br/assets/<名>.br，由边缘服务（worker/br-assets.js）按需直接回。
// 为什么：Cloudflare 对静态文件现场压缩用的是低档 brotli，MapLibre 主包实测 302KB，同一文件 q11 只要 243KB（少 20%）。
// 哪些文件走这条路只看一处：wrangler.toml 的 run_worker_first 里 `/assets/<前缀>*` 那几行（没列进去的文件边缘服务不会拦，压了也白压）。
// 注意：被 vite.config.ts 引入，首行不能写 #!。
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

export const BR_DIR = '_br';

/** 从 wrangler.toml 读 `/assets/<前缀>*` 形式的规则，返回前缀数组 */
export function brAssetPrefixes(root) {
  const toml = fs.readFileSync(path.join(root, 'wrangler.toml'), 'utf8');
  const block = toml.match(/run_worker_first\s*=\s*\[([\s\S]*?)\]/);
  if (!block) return [];
  return [...block[1].matchAll(/"\/assets\/([A-Za-z0-9_.-]+)\*"/g)].map((m) => m[1]);
}

/** 对 dist/assets 里匹配前缀的 js / mjs / css 预压；只在压后更小才写。返回 [{ file, raw, br }] */
export function precompressAssets(distDir, root) {
  const prefixes = brAssetPrefixes(root);
  const assetsDir = path.join(distDir, 'assets');
  const outDir = path.join(distDir, BR_DIR, 'assets');
  fs.rmSync(path.join(distDir, BR_DIR), { recursive: true, force: true });
  if (!prefixes.length || !fs.existsSync(assetsDir)) return [];
  const done = [];
  for (const f of fs.readdirSync(assetsDir)) {
    if (!/\.(?:m?js|css)$/.test(f) || !prefixes.some((p) => f.startsWith(p))) continue;
    const raw = fs.readFileSync(path.join(assetsDir, f));
    const br = zlib.brotliCompressSync(raw, {
      params: {
        [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
        [zlib.constants.BROTLI_PARAM_LGWIN]: 24,
        [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length,
      },
    });
    if (br.length >= raw.length) continue;
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, `${f}.br`), br);
    done.push({ file: f, raw: raw.length, br: br.length });
  }
  return done;
}
