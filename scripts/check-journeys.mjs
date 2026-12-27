#!/usr/bin/env node
/**
 * 固定路线转场表静态门禁（已接入 npm run fast）：
 * 1. 核验 public/data/packs/journey-transitions.json 合法且与 beats/*.json 100% 对齐（fromVerse/toVerse/beatIndex）
 * 2. 核验实体行程具备 >= 2 个合法 [lon, lat] 航点且起止地标有效；Tier B（aerial_cut/epistle_courier）不得配风暴
 * 3. 核验《使徒行传》27 章全部 6 幕无断链覆盖
 */

import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const ROOT = process.cwd();
const PACK_PATH = path.join(ROOT, 'public/data/packs/journey-transitions.json');
const BEATS_DIR = path.join(ROOT, 'public/data/beats');

const errors = [];

if (!fs.existsSync(PACK_PATH)) {
  console.error('缺少固定路线转场表 public/data/packs/journey-transitions.json');
  process.exit(1);
}

const pack = JSON.parse(fs.readFileSync(PACK_PATH, 'utf8'));
if (!Array.isArray(pack.entries) || pack.entries.length === 0) {
  console.error('journey-transitions.json entries 为空');
  process.exit(1);
}

async function loadLandmarkIds() {
  const dataPath = fs.existsSync(path.join(ROOT, 'src/data/bibleAllRoutesData.ts'))
    ? './src/data/bibleAllRoutesData'
    : './src/data/bibleAllRoutes';
  const result = await build({
    stdin: {
      contents: `
        import { ALL_BIBLE_LANDMARKS } from '${dataPath}';
        import { ANCIENT_LAKES_GEOJSON } from './src/data/ancientWaterways';
        export const ids = ALL_BIBLE_LANDMARKS.map((l) => l.id);
        export const galileeRing = ANCIENT_LAKES_GEOJSON.features.find((f) => f.properties?.id === 'sea_of_galilee')?.geometry?.coordinates?.[0] ?? [];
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
  const mod = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
  return { landmarkIds: new Set(mod.ids), galileeRing: mod.galileeRing };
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

// 常见内陆陆块禁区 [minLon, maxLon, minLat, maxLat, name]（绝不允许 roman_ship 经过或起降）
const INLAND_SHIP_BANS = [
  [35.06, 36.4, 31.4, 33.1, '巴勒斯坦/加利利内陆山地'],
  [34.93, 35.14, 32.68, 32.84, '迦密山/海法内陆角'],
  [35.98, 36.5, 36.12, 36.5, '叙利亚安提阿内陆'],
  [30.5, 32.2, 37.1, 38.8, '托罗斯山脉与彼西底内陆'],
  [32.5, 33.9, 34.9, 35.4, '塞浦路斯内陆高原'],
  [27.7, 28.22, 35.95, 36.38, '罗得岛中心陆块'],
  [23.6, 26.1, 35.05, 35.45, '克里特岛内陆山地'],
  [23.1, 23.95, 37.82, 38.25, '雅典阿提卡半岛内陆'],
];

const { landmarkIds, galileeRing } = await loadLandmarkIds();
const beatsCache = new Map();
const seenKeys = new Set();

function getBeats(bookId) {
  if (beatsCache.has(bookId)) return beatsCache.get(bookId);
  const fp = path.join(BEATS_DIR, `${bookId}.json`);
  const parsed = fs.existsSync(fp) ? JSON.parse(fs.readFileSync(fp, 'utf8')) : null;
  beatsCache.set(bookId, parsed);
  return parsed;
}

const VALID_MODES = new Set([
  'roman_ship', 'galilee_boat', 'ark', 'camel_caravan', 'exodus_pillar',
  'chariot_army', 'foot_party', 'exile_march', 'epistle_courier', 'aerial_cut',
]);

for (const e of pack.entries) {
  const key = `${e.bookId}:${e.chapter}:${e.beatIndex}`;
  if (seenKeys.has(key)) errors.push(`${key} 出现重复转场键`);
  seenKeys.add(key);

  if (!VALID_MODES.has(e.mode)) errors.push(`${key} 非法 mode=${e.mode}`);

  const bookBeats = getBeats(e.bookId);
  const chBeats = bookBeats?.chapters?.[String(e.chapter)];
  const beat = chBeats?.[e.beatIndex];
  if (!beat) {
    errors.push(`${key} 在 beats/${e.bookId}.json 中不存在`);
    continue;
  }
  if (beat.from !== e.fromVerse || beat.to !== e.toVerse) {
    errors.push(`${key} 节号不匹配: 转场 ${e.fromVerse}-${e.toVerse} vs 剧本 ${beat.from}-${beat.to}`);
  }
  if (e.fromPlaceId && !landmarkIds.has(e.fromPlaceId)) {
    errors.push(`${key} 未知起点地标 ${e.fromPlaceId}`);
  }
  if (e.toPlaceId && !landmarkIds.has(e.toPlaceId)) {
    errors.push(`${key} 未知终点地标 ${e.toPlaceId}`);
  }

  const isCut = e.mode === 'aerial_cut' || e.mode === 'epistle_courier';
  if (isCut) {
    if (e.weather === 'storm') errors.push(`${key} 非实体切镜/书信禁止配置 storm 天气`);
  } else {
    if (!Array.isArray(e.waypoints) || e.waypoints.length < 2) {
      errors.push(`${key} 实体行程缺少 >=2 个航点`);
    } else {
      for (const pt of e.waypoints) {
        if (!Array.isArray(pt) || pt.length !== 2 || Number.isNaN(pt[0]) || Number.isNaN(pt[1])) {
          errors.push(`${key} 航点坐标格式非法`);
          break;
        }
        const [lon, lat] = pt;
        if (lon < -180 || lon > 180 || lat < -90 || lat > 90) {
          errors.push(`${key} 航点经纬度越界 [${lon}, ${lat}]`);
          break;
        }
      }
      // 水路专项门禁：严禁船上陆地
      if (e.mode === 'galilee_boat' && galileeRing.length >= 4) {
        for (let i = 0; i < e.waypoints.length; i++) {
          const [lon, lat] = e.waypoints[i];
          if (!pointInRing(lon, lat, galileeRing)) {
            errors.push(`${key} 加利利渡船航点[${i}] [${lon}, ${lat}] 落在湖岸陆地上`);
            break;
          }
        }
      }
      if (e.mode === 'roman_ship') {
        for (let i = 0; i < e.waypoints.length - 1; i++) {
          const a = e.waypoints[i];
          const b = e.waypoints[i + 1];
          for (let s = 0; s <= 6; s++) {
            const t = s / 6;
            const lon = a[0] + (b[0] - a[0]) * t;
            const lat = a[1] + (b[1] - a[1]) * t;
            const hit = INLAND_SHIP_BANS.find((z) => lon >= z[0] && lon <= z[1] && lat >= z[2] && lat <= z[3]);
            if (hit) {
              errors.push(`${key} 海船航段 ${i}->${i + 1} 采样点 [${lon.toFixed(3)}, ${lat.toFixed(3)}] 穿入内陆禁区: ${hit[4]}`);
              break;
            }
          }
        }
      }
    }
  }
}

// 硬检查：使徒行传 27 章全 6 幕必须 100% 有固定海航路线
for (let i = 0; i < 6; i++) {
  const k = `acts:27:${i}`;
  if (!seenKeys.has(k)) errors.push(`旗舰章节 ${k} 缺失固定海航路径`);
}

if (errors.length > 0) {
  console.error(`路线转场门禁失败（${errors.length} 项）:\n` + errors.slice(0, 30).join('\n'));
  process.exit(1);
}

console.log(`check-journeys: PASS（${pack.entries.length} 条固定路线转场，覆盖 ${pack.stats?.books ?? '?'} 卷，徒 27 章 6 幕完整）`);
