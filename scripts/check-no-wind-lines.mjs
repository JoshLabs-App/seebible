#!/usr/bin/env node
/**
 * 门禁：地图与特效章节不画风线、不画地面移动的云影 / 鸟影方块（D-367、D-383），
 * 也不画任何从上往下落的雨滴 / 白色下落粒子（D-389）。
 * JOSHUA 2026-12-11「用一条一条线表示的风不好看，全部去掉」「方块云影在地面上移动，也去掉」；
 * 2026-12-12「屏幕上有白色的东西从上往下走，不好看」。
 * 风只能体现为云走动；雨只用天色、闪电表现，不画雨滴。有人把这些效果加回来就拦下。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];

function walk(dir, out) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|glsl|json)$/.test(ent.name)) out.push(p);
  }
  return out;
}

const files = [...walk(path.join(ROOT, 'src'), []), ...walk(path.join(ROOT, 'public/data/specials'), [])];

// 1. 全库禁止的标识符：风线 / 风强度 / 侧风 / 地面云影鸟影
const BANNED = [
  [/\bwindIntensity\b/, '东风 / 暴风粒子强度（会画斜向风线）'],
  [/\bsideWind\b/, '侧风横移粒子（斜线划过画面）'],
  [/\bwindMult\b/, '「微风」天气档'],
  [/\bwind(Streak|Line|Wisp|Mesh|Trail|Ribbon)s?\w*/i, '风线 / 风丝几何'],
  [/\b(cloud|bird)Shadows?\w*/i, '地面移动的云影 / 鸟影'],
  [/\bc(loud)?ShadowMat\b|\bbShadow(Geo|Mat)\b/, '地面阴影方片'],
  [/\brain(Mesh|Points|Drops?|Geo|Mat|Tex|Particles?|Streaks?|Count)\b/, '下落雨滴（D-389 白条）'],
  [/\b(snow|snowflake|falling|drizzle|sleet)(Mesh|Points|Particles?|Geo|Mat|Flakes?)\b/i, '下落雪花 / 飘落粒子'],
  [/weather-particles/, '下落天气粒子'],
  [/\[\s*i\s*\*\s*3\s*\+\s*1\s*\]\s*-=/, '粒子 y 坐标逐帧往下减（下落粒子）'],
];
for (const f of files) {
  const rel = path.relative(ROOT, f);
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  lines.forEach((line, i) => {
    for (const [re, why] of BANNED) {
      if (re.test(line)) errors.push(`${rel}:${i + 1} 出现「${line.trim().slice(0, 80)}」——${why}已按 D-383 / D-389 删除，不许加回`);
    }
  });
}

// 2. 地图空中大气层：只留鸟、云、竖直细雨
const aerialRel = 'src/engine/seamless/atmosphere/aerialAtmosphereLayer.ts';
const aerial = fs.readFileSync(path.join(ROOT, aerialRel), 'utf8');
if (/'breeze'/.test(aerial)) errors.push(`${aerialRel}：又出现「breeze」微风天气档（D-383 已删）`);
const meshCount = (aerial.match(/new THREE\.InstancedMesh\(/g) || []).length;
if (meshCount !== 2) errors.push(`${aerialRel}：InstancedMesh 应只有 鸟 / 云 2 个，现在 ${meshCount} 个（不许再加雨、阴影或风线层）`);
if (/\brain\b|'rain'|细雨/i.test(aerial.replace(/^\s*(\*|\/\/).*$/gm, ''))) errors.push(`${aerialRel}：又出现雨（D-389 已删下落雨滴）`);
if (/new THREE\.Points\(/.test(aerial)) errors.push(`${aerialRel}：空中大气层不许加粒子点（下落白点）`);

// 3. 特效章节：不画雨粒子，也不许粒子横移成斜线
const primRel = 'src/engine/spectacle/atmospherePrimitive.ts';
const prim = fs.readFileSync(path.join(ROOT, primRel), 'utf8');
const primPoints = (prim.match(/new THREE\.Points\(/g) || []).length;
if (primPoints !== 1) errors.push(`${primRel}：只许有星空 1 组粒子点，现在 ${primPoints} 组（雨粒子 D-389 已删）`);
if (/arr\[i \* 3\] [-+]=/.test(prim)) errors.push(`${primRel}：粒子不许横向移动（会成斜线）`);

if (errors.length) {
  console.error(`check:no-wind 未通过（${errors.length} 处）：`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`check:no-wind 通过：扫描 ${files.length} 个文件，无风线、无地面云影鸟影、无下落雨滴 / 白色下落粒子。`);
