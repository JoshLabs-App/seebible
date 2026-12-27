#!/usr/bin/env node
/**
 * 聚落防泡水与水陆岸线结构静态门禁（check:shoreline，已接入 npm run fast）：
 * 1. 核验全部陆地圣经地标与非水域 3D 锚点落在原始及 Catmull-Rom 平滑后的加利利海/死海之外；
 * 2. 核验迦百农 3D 实景陆地建筑与地面垫片南缘全部上岸，两艘古渔舟全部落在湖面内；
 * 3. 核验约旦裂谷干陆补丁覆盖全谷负海拔核心地标，且 basemapStyleBuilder/SeamlessAtlasEngine 水陆叠序不倒退。
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const fails = [];

const res = await esbuild.build({
  stdin: {
    contents: `
      export { ALL_BIBLE_LANDMARKS } from './src/data/bibleAllRoutesData';
      export { ANCIENT_LAKES_GEOJSON } from './src/data/ancientWaterways';
      export { buildJordanRiftLandGeoJson, buildSmoothedLakesGeoJson } from './src/engine/seamless/waterwaysGeoJson';
    `,
    resolveDir: ROOT,
    loader: 'ts',
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  logLevel: 'silent',
});
const mod = await import(`data:text/javascript;base64,${Buffer.from(res.outputFiles[0].text, 'utf8').toString('base64')}`);

const dioramaSrc = fs.readFileSync(path.join(ROOT, 'src/engine/seamless/dioramaSiteBuilders.ts'), 'utf8');
const anchorSites = [];
for (const m of dioramaSrc.matchAll(/\{\s*id:\s*'([^']+)'[\s\S]{0,220}?lat:\s*([\d.-]+),\s*lon:\s*([\d.-]+),[\s\S]{0,120}?meterScale:\s*([\d.-]+)/g)) {
  anchorSites.push({ id: m[1], lat: Number(m[2]), lon: Number(m[3]), meterScale: Number(m[4]) });
}

function pointInRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect = (yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

const rawGalilee = mod.ANCIENT_LAKES_GEOJSON.features.find((f) => f.properties?.id === 'sea_of_galilee')?.geometry?.coordinates?.[0] ?? [];
const rawDeadSea = mod.ANCIENT_LAKES_GEOJSON.features.find((f) => f.properties?.id === 'dead_sea')?.geometry?.coordinates?.[0] ?? [];
const smoothedLakes = mod.buildSmoothedLakesGeoJson().features;
const smoothGalilee = smoothedLakes.find((f) => f.properties?.id === 'sea_of_galilee')?.geometry?.coordinates?.[0] ?? [];
const smoothDeadSea = smoothedLakes.find((f) => f.properties?.id === 'dead_sea')?.geometry?.coordinates?.[0] ?? [];

assert.ok(rawGalilee.length >= 40, `加利利海轮廓点数不足 (${rawGalilee.length} < 40)`);
assert.ok(smoothGalilee.length >= 40 && rawDeadSea.length >= 10 && smoothDeadSea.length >= 10, '古湖泊轮廓缺失');

const LAKE_RINGS = [
  ['加利利海(原始)', rawGalilee],
  ['加利利海(平滑)', smoothGalilee],
  ['死海(原始)', rawDeadSea],
  ['死海(平滑)', smoothDeadSea],
];

// 1. 全部陆地地标严禁落入加利利海/死海多边形
for (const lm of mod.ALL_BIBLE_LANDMARKS) {
  for (const [label, ring] of LAKE_RINGS) {
    if (pointInRing(lm.lon, lm.lat, ring)) {
      fails.push(`地标 ${lm.id}(${lm.name}) [${lm.lat}, ${lm.lon}] 落入 ${label} 水域内部`);
    }
  }
}

// 2. 非水域 3D 锚点严禁泡水
const WATER_ANCHORS = new Set(['ex_red_sea']);
assert.ok(anchorSites.length >= 8, `dioramaSiteBuilders.ts 锚点解析数量异常 (${anchorSites.length})`);
for (const site of anchorSites) {
  if (WATER_ANCHORS.has(site.id)) continue;
  for (const [label, ring] of LAKE_RINGS) {
    if (pointInRing(site.lon, site.lat, ring)) {
      fails.push(`3D锚点 ${site.id} [${site.lat}, ${site.lon}] 落入 ${label} 水域内部`);
    }
  }
}

// 3. 迦百农 3D 实景陆地构件（上岸）与渔舟（入湖）几何双验证
const cap = anchorSites.find((s) => s.id === 'capernaum');
if (!cap) {
  fails.push('缺少 capernaum 3D 锚点');
} else {
  const cosLat = Math.cos((cap.lat * Math.PI) / 180);
  const toLonLat = (x, z) => ({
    lon: cap.lon + (x * cap.meterScale) / (111320 * cosLat),
    lat: cap.lat - (z * cap.meterScale) / 111320,
  });
  const landParts = [
    ['会堂', -8, -15],
    ['东侧玄武岩屋', 15, -9],
    ['西侧玄武岩屋', -23, -6],
    ['耶稣与门徒', -2, 0],
    ['陆地垫片南缘', -2, 5],
  ];
  for (const [name, x, z] of landParts) {
    const p = toLonLat(x, z);
    if (pointInRing(p.lon, p.lat, rawGalilee) || pointInRing(p.lon, p.lat, smoothGalilee)) {
      fails.push(`迦百农陆地构件「${name}」(${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}) 泡在加利利海里`);
    }
  }
  const boatParts = [
    ['左渔舟', -6, 24],
    ['右渔舟', 11, 31],
  ];
  for (const [name, x, z] of boatParts) {
    const p = toLonLat(x, z);
    if (!pointInRing(p.lon, p.lat, rawGalilee) || !pointInRing(p.lon, p.lat, smoothGalilee)) {
      fails.push(`迦百农渔舟「${name}」(${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}) 未落入加利利海湖面内`);
    }
  }
}

// 4. 约旦裂谷干陆补丁必须覆盖核心负海拔圣地
const riftRings = mod.buildJordanRiftLandGeoJson().features.map((f) => f.geometry.coordinates[0]);
const RIFT_REQUIRED_IDS = ['gp_capernaum', 'gp_magdala', 'gp_bethsaida', 'gp_gerasa', 'gp_jericho_nt', 'ke_engedi', 'gp_bethany_jordan'];
for (const id of RIFT_REQUIRED_IDS) {
  const lm = mod.ALL_BIBLE_LANDMARKS.find((l) => l.id === id);
  if (!lm) {
    fails.push(`约旦裂谷校验缺少地标 ${id}`);
    continue;
  }
  const covered = riftRings.some((ring) => pointInRing(lm.lon, lm.lat, ring));
  if (!covered) {
    fails.push(`约旦裂谷负海拔干陆补丁未覆盖 ${id}(${lm.name}) [${lm.lat}, ${lm.lon}]`);
  }
}

// 5. 底图水陆三明治顺序与首屏无拦截挂载防倒退校验
const styleSrc = fs.readFileSync(path.join(ROOT, 'src/engine/seamless/basemapStyleBuilder.ts'), 'utf8');
const macroIdx = styleSrc.indexOf("id: 'ancient-macro-sea-relief'");
const reliefIdx = styleSrc.indexOf("id: 'ancient-parchment-relief'");
if (macroIdx < 0 || reliefIdx < 0 || macroIdx > reliefIdx) {
  fails.push('basemapStyleBuilder.ts 必须保持 ancient-macro-sea-relief 在 ancient-parchment-relief 之下，确保裂谷干陆夹层生效');
}
if (!styleSrc.includes('-0.5, SEA_SEE_THROUGH, 0.5, rockSand')) {
  fails.push('basemapStyleBuilder.ts reliefColorExpr 必须在 -0.5m 处设为 SEA_SEE_THROUGH 以便露出底海与裂谷干陆');
}

const engineSrc = fs.readFileSync(path.join(ROOT, 'src/engine/SeamlessAtlasEngine.ts'), 'utf8');
const styleLoadPos = engineSrc.indexOf("this.map.on('style.load'");
const waterImportPos = engineSrc.indexOf("import('./seamless/ancientWaterwaysLayers')");
if (styleLoadPos < 0 || waterImportPos < styleLoadPos || waterImportPos > styleLoadPos + 450) {
  fails.push('SeamlessAtlasEngine.ts 必须在 style.load 内直接挂载 ancientWaterwaysLayers（禁止受 showcaseCleanMode 阻断）');
}

if (fails.length > 0) {
  console.error(`[check:shoreline] 发现 ${fails.length} 处岸线/防泡水违规：\n - ` + fails.join('\n - '));
  process.exit(1);
}

console.log(
  `[check:shoreline] 通过（核验 ${mod.ALL_BIBLE_LANDMARKS.length} 处地标、${anchorSites.length} 处 3D 锚点、迦百农陆海构件、约旦裂谷 7 大负海拔圣地与水陆图层三明治顺序：0 泡水违规）`,
);
