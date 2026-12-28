#!/usr/bin/env node
// 发布门禁用：对刚构建好的 dist/ 起本机预览（空闲端口），跑用户流程剧本，跑完关掉自己起的预览。
// 没过 exit 1，deploy 不继续上传。单独跑：node scripts/flow-tests/with-preview.mjs [--only id1,id2]
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer, connect } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
if (!existsSync(join(ROOT, 'dist/index.html'))) { console.error('流程剧本：没有 dist/，先 npm run build'); process.exit(1); }

const port = await new Promise((res) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
const stop = () => { try { server.kill('SIGTERM'); } catch { /* 已退出 */ } };
process.on('exit', stop);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { stop(); process.exit(130); });

let up = false;
for (let i = 0; i < 60 && !up; i++) {
  up = await new Promise((res) => { const c = connect(port, '127.0.0.1'); c.on('connect', () => { c.destroy(); res(true); }); c.on('error', () => res(false)); });
  if (!up) await new Promise((r) => setTimeout(r, 500));
}
if (!up) { console.error('流程剧本：本机预览没起来'); stop(); process.exit(1); }

const run = spawn(process.execPath, [join(ROOT, 'scripts/flow-tests/run.mjs'), '--base', `http://127.0.0.1:${port}`, ...process.argv.slice(2)], { stdio: 'inherit' });
run.on('exit', (code) => { stop(); process.exit(code ?? 1); });
