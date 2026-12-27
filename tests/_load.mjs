/**
 * 测试辅助：用 esbuild 把 src 下的 TS 模块（含其相对依赖）打包成内存 ESM 再 import。
 * 目的：让 node:test 能直接跑 TS 纯函数，不引入 vitest/tsx 等新依赖，不改 tsconfig。
 */
import esbuild from 'esbuild';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export async function loadSrc(relPath) {
  const result = await esbuild.build({
    entryPoints: [join(ROOT, relPath)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
    logLevel: 'silent',
  });
  const code = result.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}
