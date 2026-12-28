#!/usr/bin/env node
/**
 * check:route-shots（D-548）：按章路线静态图要和现在的路线数据对得上。
 * 有行程的章都要有图、图是按现在的数据出的、体积不超上限；对不上就提示跑 `npm run route-shots`。
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { buildPlan, INDEX_PATH, OUT_DIR, SIZES } from './plan.mjs';

const plan = await buildPlan();
const index = existsSync(INDEX_PATH) ? JSON.parse(readFileSync(INDEX_PATH, 'utf8')) : { chapters: {} };
const errors = [];
for (const c of plan) {
  const got = index.chapters[c.key];
  if (!got) { errors.push(`${c.key}：还没有出图`); continue; }
  if (got.hash !== c.hash) { errors.push(`${c.key}：路线或地点数据改过，图还是旧的`); continue; }
  for (const s of SIZES) {
    const file = join(OUT_DIR, c.files[s.width]);
    if (!existsSync(file)) errors.push(`${c.key}：缺 ${c.files[s.width]}`);
    else if (statSync(file).size > s.cap) errors.push(`${c.key}：${c.files[s.width]} ${Math.round(statSync(file).size / 1024)}KB，超过 ${Math.round(s.cap / 1024)}KB`);
  }
}
const extra = Object.keys(index.chapters).filter((k) => !plan.some((c) => c.key === k));
for (const k of extra) errors.push(`${k}：这一章已经没有行程，清单里还留着图`);
if (errors.length) {
  console.error(`[check:route-shots] ${errors.length} 处对不上：\n  - ${errors.slice(0, 30).join('\n  - ')}${errors.length > 30 ? '\n  - ……' : ''}\n请跑 npm run route-shots（只重出变了的章），把 public/route-shots/ 一起提交。`);
  process.exit(1);
}
console.log(`[check:route-shots] 通过：${plan.length} 章路线图与路线数据一致`);
