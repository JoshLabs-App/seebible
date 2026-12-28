#!/usr/bin/env node
/**
 * 全书章节场景合理性体检脚本（check:scene-sanity，暂不并入 fast）：
 * 对照约 21 样板与 docs/STAGE-PLAY-GUIDE.md 第 8 节，逐章检查：
 *   1. 地点编号不存在（scene.place.id / beat.placeId / beat.toPlaceId）
 *   2. 场景地点与分幕地点不一致、分幕台口 stage 字段完整性
 *   3. 道具未写 verses 整章同时摆出、verses 越界、ref 落在 verses 外、小人缺短名牌/复制具名像
 *   4. 人物小人 / 陆地道具 / 分幕台口 / 精品卡带落在水域多边形内（加利利海/死海/里海，含平滑岸线）
 *   5. 比喻 / 异象 / 诗篇书信里的物件被当实物摆出（程序初筛疑点）及 count 堆叠
 *   6. 跨时代资产错位、地标 eraIds 与书卷时代过滤不符、3D 锚点缺 eras
 *   7. 场景元素引用未登记资产、未切进分卷目录、或磁盘贴图文件缺失（含 sceneKinds 与 cartridges）
 *
 * 用法：
 *   node scripts/check-scene-sanity.mjs                     # 全库检查（有硬错 exit 1）
 *   node scripts/check-scene-sanity.mjs --book gen,exo      # 只检指定书卷（逗号分隔）
 *   node scripts/check-scene-sanity.mjs --chapter john:21   # 只检指定章节（逗号分隔）
 *   node scripts/check-scene-sanity.mjs --report-only       # 仅输出体检摘要（始终 exit 0）
 *   node scripts/check-scene-sanity.mjs --json              # 输出完整机器可读 JSON
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SCENES_DIR = path.join(ROOT, 'public/data/scenes');
const BEATS_DIR = path.join(ROOT, 'public/data/beats');
const ASSETLIB_DIR = path.join(ROOT, 'public/assetlib');
const PUBLIC_DIR = path.join(ROOT, 'public');

const args = process.argv.slice(2);
const flagVal = (name) => {
  const i = args.indexOf(name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : null;
};
const JSON_OUT = args.includes('--json');
const REPORT_ONLY = args.includes('--report-only');
const BOOK_FILTER = flagVal('--book')
  ? new Set(flagVal('--book').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))
  : null;
const CHAPTER_FILTER = flagVal('--chapter')
  ? new Set(flagVal('--chapter').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))
  : null;

const BOOK_USFM = {
  gen: 'GEN', exo: 'EXO', lev: 'LEV', num: 'NUM', deu: 'DEU', josh: 'JOS', judg: 'JDG', ruth: 'RUT',
  '1sam': '1SA', '2sam': '2SA', '1kgs': '1KI', '2kgs': '2KI', '1chr': '1CH', '2chr': '2CH',
  ezra: 'EZR', neh: 'NEH', esth: 'EST', job: 'JOB', ps: 'PSA', prov: 'PRO', eccl: 'ECC', song: 'SNG',
  isa: 'ISA', jer: 'JER', lam: 'LAM', ezek: 'EZK', dan: 'DAN', hos: 'HOS', joel: 'JOL', amos: 'AMO',
  obad: 'OBA', jonah: 'JON', mic: 'MIC', nah: 'NAM', hab: 'HAB', zeph: 'ZEP', hag: 'HAG', zech: 'ZEC', mal: 'MAL',
  matt: 'MAT', mark: 'MRK', luke: 'LUK', john: 'JHN', acts: 'ACT', rom: 'ROM', '1cor': '1CO', '2cor': '2CO',
  gal: 'GAL', eph: 'EPH', phil: 'PHP', col: 'COL', '1thess': '1TH', '2thess': '2TH', '1tim': '1TI', '2tim': '2TI',
  titus: 'TIT', phlm: 'PHM', heb: 'HEB', jas: 'JAS', '1pet': '1PE', '2pet': '2PE',
  '1john': '1JN', '2john': '2JN', '3john': '3JN', jude: 'JUD', rev: 'REV',
};
const USFM_TO_BOOK = Object.fromEntries(Object.entries(BOOK_USFM).map(([k, v]) => [v, k]));

const OT_BOOKS = new Set([
  'gen', 'exo', 'lev', 'num', 'deu', 'josh', 'judg', 'ruth', '1sam', '2sam', '1kgs', '2kgs',
  '1chr', '2chr', 'ezra', 'neh', 'esth', 'job', 'ps', 'prov', 'eccl', 'song', 'isa', 'jer',
  'lam', 'ezek', 'dan', 'hos', 'joel', 'amos', 'obad', 'jonah', 'mic', 'nah', 'hab', 'zeph',
  'hag', 'zech', 'mal',
]);
const PRE_TEMPLE_BOOKS = new Set(['gen', 'exo', 'lev', 'num', 'deu', 'josh', 'judg', 'ruth', '1sam']);
const NT_BOOKS = new Set(Object.keys(BOOK_USFM).filter((b) => !OT_BOOKS.has(b)));
const POETRY_EPISTLE_VISION_BOOKS = new Set([
  'ps', 'prov', 'eccl', 'song', 'rom', '1cor', '2cor', 'gal', 'eph', 'phil', 'col',
  '1thess', '2thess', '1tim', '2tim', 'titus', 'phlm', 'heb', 'jas', '1pet', '2pet',
  '1john', '2john', '3john', 'jude', 'rev',
]);
const PLACEHOLDER_PLACE_RE = /(_unspecified|_multi|^gen_(primordial|edens|east_edon|antediluvian_wilderness|pre_flood|ark_entry|nations))$/;
const WATER_OK_ASSET_RE = /(boat|ship|vessel|raft|fish|net_full|anchor|oar|sail)/i;
const METAPHOR_TEXT_RE = /(比喻|好像|如同|仿佛|宛如|异象|梦见|梦中|看见天开了|在灵里|牧养我的羊|喂养我的小羊|必没有|绝了羊|没有牛|不再有)/;
const VERSES_RE = /^([1-9]\d*)(?:-([1-9]\d*))?$/;
const CARTRIDGE_IDS = ['creation', 'ch27', 'ch33', 'exodus', 'kingdom', 'galilee', 'athens', 'patmos', 'moriah', 'carmel', 'calvary'];

// 尝试定位同机 01AskBible 和合本经文（可选；CI / 云端无此目录时自动跳过经文关键词初筛）
const CUV_CANDIDATES = [
  process.env.SEEBIBLE_CUV_DIR,
  path.resolve(ROOT, '../01AskBible/public/scripture/cuv-simp'),
  '/Users/joshua/Desktop/APP/圣经项目/01AskBible/public/scripture/cuv-simp',
].filter(Boolean);
const CUV_DIR = CUV_CANDIDATES.find((d) => fs.existsSync(d)) ?? null;
const cuvCache = new Map();

function getCuvVerse(book, ch, verse) {
  if (!CUV_DIR) return null;
  const usfm = BOOK_USFM[book];
  if (!usfm) return null;
  if (!cuvCache.has(usfm)) {
    const p = path.join(CUV_DIR, `${usfm}.json`);
    cuvCache.set(usfm, fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null);
  }
  const data = cuvCache.get(usfm);
  const arr = data?.c?.[String(ch)] ?? data?.chapters?.[ch - 1] ?? data?.[String(ch)];
  if (!Array.isArray(arr)) return null;
  const row = arr[verse - 1];
  if (typeof row === 'string') return row;
  if (row && typeof row.t === 'string') return row.t;
  if (row && typeof row.text === 'string') return row.text;
  return null;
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

function parseVerses(raw) {
  const m = typeof raw === 'string' ? VERSES_RE.exec(raw.trim()) : null;
  if (!m) return null;
  const a = Number(m[1]);
  const b = m[2] ? Number(m[2]) : a;
  return a <= b ? [a, b] : null;
}

function refVerse(ref, ch) {
  const m = typeof ref === 'string' ? /(\d+):(\d+)/.exec(ref) : null;
  return m && Number(m[1]) === ch ? Number(m[2]) : null;
}

function localToLonLat(originLat, originLon, x, z, meterScale) {
  const cosLat = Math.cos((originLat * Math.PI) / 180);
  return {
    lon: originLon + (x * meterScale) / (111320 * cosLat),
    lat: originLat - (z * meterScale) / 111320,
  };
}

async function loadModules() {
  const res = await esbuild.build({
    stdin: {
      contents: `
        export { ALL_BIBLE_LANDMARKS } from './src/data/bibleAllRoutesData';
        export { BIBLE_BOOKS_66 } from './src/data/bibleBooks66';
        export { ANCIENT_LAKES_GEOJSON } from './src/data/ancientWaterways';
        export { buildSmoothedLakesGeoJson } from './src/engine/seamless/waterwaysGeoJson';
        export { layoutElements } from './src/engine/scene/autoLayout';
        export { scaleInstanceCount } from './src/engine/scene/deviceQuality';
        export { SCENE_KINDS } from './src/data/beats/sceneKinds';
        export { loadCartridge } from './src/cartridges/loadCartridge';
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
  const code = res.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`);
}

const mod = await loadModules();
const lmMap = new Map(mod.ALL_BIBLE_LANDMARKS.map((l) => [l.id, l]));
const bookMap = new Map(mod.BIBLE_BOOKS_66.map((b) => [b.id, b]));
const verseCounts = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/data/verse-counts.json'), 'utf8'));
const scenesIndex = JSON.parse(fs.readFileSync(path.join(SCENES_DIR, 'index.json'), 'utf8'));
const catalog = JSON.parse(fs.readFileSync(path.join(ASSETLIB_DIR, 'catalog.json'), 'utf8'));
const catAssets = catalog.assets ?? {};
const catAliases = catalog.aliases ?? {};
const resolveAsset = (id) => (catAssets[id] ? id : catAliases[id] && catAssets[catAliases[id]] ? catAliases[id] : null);

const LAKE_RINGS = [
  ...mod.ANCIENT_LAKES_GEOJSON.features.map((f) => [f.properties?.name ?? f.properties?.id, f.geometry.coordinates[0]]),
  ...mod.buildSmoothedLakesGeoJson().features.map((f) => [`${f.properties?.name ?? f.properties?.id}(平滑)`, f.geometry.coordinates[0]]),
];
const hitLake = (lon, lat) => {
  for (const [name, ring] of LAKE_RINGS) {
    if (pointInRing(lon, lat, ring)) return name;
  }
  return null;
};

const globalIssues = [];
const chapterReports = [];

function addGlobal(severity, code, file, message) {
  globalIssues.push({ severity, code, file, message });
}

// 全局资产完整性校验（sceneKinds / catalog / dioramaSiteBuilders eras）
if (!BOOK_FILTER && !CHAPTER_FILTER) {
  for (const [kind, spec] of Object.entries(mod.SCENE_KINDS)) {
    if (spec?.spriteUrl && !fs.existsSync(path.join(PUBLIC_DIR, spec.spriteUrl.replace(/^\//, '')))) {
      addGlobal('error', 'SCENE_KIND_SPRITE_MISSING', 'src/data/beats/sceneKinds.ts', `sceneKinds.${kind} 贴图缺失: ${spec.spriteUrl}`);
    }
  }
  for (const [id, asset] of Object.entries(catAssets)) {
    for (const tier of ['far', 'mid', 'near']) {
      const u = asset?.tiers?.[tier]?.url;
      if (u && !fs.existsSync(path.join(PUBLIC_DIR, u.replace(/^\//, '')))) {
        addGlobal('error', 'ASSET_FILE_MISSING', 'public/assetlib/catalog.json', `资产 ${id}.${tier} 文件缺失: ${u}`);
      }
    }
  }
  const dioramaSrc = fs.readFileSync(path.join(ROOT, 'src/engine/seamless/dioramaSiteBuilders.ts'), 'utf8');
  for (const m of dioramaSrc.matchAll(/\{\s*id:\s*'([^']+)'([\s\S]{0,160}?)lat:/g)) {
    if (!/eras:\s*\[[^\]]+\]/.test(m[2])) {
      addGlobal('error', 'ERA_ANCHOR_MISSING', 'src/engine/seamless/dioramaSiteBuilders.ts', `3D 实景锚点 ${m[1]} 缺少 eras 时代过滤`);
    }
  }
}

// 预加载 11 份精品卡带并按 book:ch 索引
const cartridgeByChapter = new Map();
for (const sid of CARTRIDGE_IDS) {
  const c = await mod.loadCartridge(sid);
  const bookId = USFM_TO_BOOK[c.bookId] ?? String(c.bookId).toLowerCase();
  cartridgeByChapter.set(`${bookId}:${c.chapter}`, { sid, cartridge: c });
}

function checkEraAssetAnachronism(book, assetId) {
  const isOT = OT_BOOKS.has(book);
  const isNT = NT_BOOKS.has(book);
  if (isOT) {
    if (
      assetId.includes('temple_herod') ||
      assetId.includes('synagogue') ||
      /^person\.(jesus|paul|peter|john_apostle|mary_magdalene|pilate)\b/.test(assetId) ||
      /^prop\.(cross|crucifix)(\.|$)/.test(assetId)
    ) {
      return `旧约章节出现新约/第二圣殿后期专属资产 ${assetId}`;
    }
  }
  if (book === 'gen') {
    if (/tabernacle|temple|ark_covenant|menorah|bronze_altar/.test(assetId)) {
      return `创世记出现出埃及/王国时期才造的圣所器物 ${assetId}`;
    }
  } else if (PRE_TEMPLE_BOOKS.has(book)) {
    if (/temple_solomon|temple_herod|^building\.temple$/.test(assetId)) {
      return `所罗门建殿前书卷出现圣殿资产 ${assetId}`;
    }
  }
  if (isNT) {
    if (/temple_solomon/.test(assetId)) {
      return `新约章节出现第一圣殿资产 ${assetId}`;
    }
    if (/tabernacle|ark_covenant/.test(assetId)) {
      return `新约章节出现旧约会幕/约柜实物资产 ${assetId}（若属讲论或异象不应摆成地上实物）`;
    }
  }
  return null;
}

const booksList = Object.keys(scenesIndex.books).sort();
for (const book of booksList) {
  if (BOOK_FILTER && !BOOK_FILTER.has(book)) continue;
  const beatsPath = path.join(BEATS_DIR, `${book}.json`);
  const beatsData = fs.existsSync(beatsPath) ? JSON.parse(fs.readFileSync(beatsPath, 'utf8')) : null;
  const shardPath = path.join(ASSETLIB_DIR, 'books', `${book}.json`);
  const bookShard = fs.existsSync(shardPath) ? JSON.parse(fs.readFileSync(shardPath, 'utf8')) : null;
  const bookSpec = bookMap.get(book);
  const bookEra = bookSpec?.eraId ?? null;
  const maxVerseList = verseCounts[BOOK_USFM[book]] ?? [];

  for (const ch of scenesIndex.books[book]) {
    const key = `${book}:${ch}`;
    if (CHAPTER_FILTER && !CHAPTER_FILTER.has(key)) continue;

    const sceneRel = `public/data/scenes/${book}/${ch}.json`;
    const beatsRel = `public/data/beats/${book}.json`;
    const sc = JSON.parse(fs.readFileSync(path.join(ROOT, sceneRel), 'utf8'));
    const beats = beatsData?.chapters?.[String(ch)] ?? [];
    const maxVerse = maxVerseList[ch - 1] ?? 999;
    const issues = [];
    const push = (severity, code, file, message, evidence = '') => {
      issues.push({ severity, code, file, message, ...(evidence ? { evidence } : {}) });
    };

    // 1. 地点编号校验（scene.place.id 与 beat.placeId/toPlaceId）
    const beatPlaces = new Set();
    for (const b of beats) {
      if (b.placeId) beatPlaces.add(b.placeId);
      if (b.toPlaceId) beatPlaces.add(b.toPlaceId);
    }
    const pid = sc.place?.id ?? '';
    const pidValid = Boolean(pid && lmMap.has(pid));
    if (!pidValid) {
      const isPlaceholder = PLACEHOLDER_PLACE_RE.test(pid);
      if (!isPlaceholder || beatPlaces.size > 0) {
        push(
          'error',
          'PLACE_ID_NOT_FOUND',
          sceneRel,
          `scene.place.id="${pid}" 不在地标库中${beatPlaces.size ? `（分幕地点: ${[...beatPlaces].join(', ')}）` : ''}`,
          sc.place?.ref ?? '',
        );
      } else {
        push('warn', 'PLACE_ID_PLACEHOLDER', sceneRel, `scene.place.id="${pid}" 为无地点占位符（分幕地点全为 null）`, sc.place?.ref ?? '');
      }
    }
    beats.forEach((b, bi) => {
      if (b.placeId !== null && b.placeId !== undefined && !lmMap.has(b.placeId)) {
        push('error', 'BEAT_PLACE_ID_NOT_FOUND', beatsRel, `第 ${bi + 1} 幕(${b.from}-${b.to}) placeId="${b.placeId}" 不在地标库`, b.placeRef ?? '');
      }
      if (b.toPlaceId && !lmMap.has(b.toPlaceId)) {
        push('error', 'BEAT_PLACE_ID_NOT_FOUND', beatsRel, `第 ${bi + 1} 幕(${b.from}-${b.to}) toPlaceId="${b.toPlaceId}" 不在地标库`, b.placeRef ?? '');
      }
      if (b.stage) {
        if (!Number.isFinite(b.stage.lat) || !Number.isFinite(b.stage.lon) || !b.stage.label) {
          push('error', 'STAGE_SPEC_INVALID', beatsRel, `第 ${bi + 1} 幕 stage 缺少合法 lat/lon/label`, b.placeRef ?? '');
        } else {
          const lake = hitLake(b.stage.lon, b.stage.lat);
          if (lake) {
            push('error', 'STAGE_IN_WATER', beatsRel, `第 ${bi + 1} 幕台口 stage(${b.stage.lat}, ${b.stage.lon}) 落入 ${lake}`, b.placeRef ?? '');
          }
          if (!b.approx || !b.placeNote) {
            push('warn', 'STAGE_SPEC_INCOMPLETE', beatsRel, `第 ${bi + 1} 幕写了 stage 但未同时标 approx:true 与 placeNote`, b.placeRef ?? '');
          }
          if (!b.stage.clearKm || b.stage.clearKm <= 0) {
            push('warn', 'STAGE_NO_CLEAR_KM', beatsRel, `第 ${bi + 1} 幕写了 stage 但未设置 clearKm 台口留白`, b.placeRef ?? '');
          }
        }
      }
    });

    // 2. 场景地点与分幕地点一致性
    if (beatPlaces.size > 0 && pidValid && !beatPlaces.has(pid)) {
      push(
        sc.status === 'reviewed' ? 'error' : 'warn',
        'PLACE_BEAT_MISMATCH',
        sceneRel,
        `scene.place.id="${pid}" 不在分幕地点 [${[...beatPlaces].join(', ')}] 中`,
        sc.place?.ref ?? '',
      );
    } else if (beatPlaces.size === 0 && pidValid && beats.length > 0) {
      push(
        'warn',
        'PLACE_BEAT_NULL_SCENE_SET',
        sceneRel,
        `分幕地点全为 null，但 scene.place.id 挂了具体地标 "${pid}"（请核对是否错挂）`,
        sc.place?.ref ?? '',
      );
    }

    // 3. 时代过滤：地标 eraIds 与书卷时代比对
    const checkedEraLm = new Set([...beatPlaces, ...(pidValid ? [pid] : [])]);
    for (const lmId of checkedEraLm) {
      const lm = lmMap.get(lmId);
      if (lm && bookEra && Array.isArray(lm.eraIds) && !lm.eraIds.includes(bookEra)) {
        push(
          'warn',
          'ERA_LANDMARK_MISMATCH',
          beatsRel,
          `书卷时代 ${bookEra} 使用了地标 ${lmId}(${lm.name})，但地标 eraIds=[${lm.eraIds.join(', ')}] 不含该时代`,
          sc.place?.ref ?? '',
        );
      }
    }

    // 4. 逐元素体检（资产登记/分片/跨时代/verses/比喻异象/堆数量）
    const elements = Array.isArray(sc.elements) ? sc.elements : [];
    const missingVersesIds = [];
    const unregAssets = [];
    const shardMissAssets = [];
    const metaphorSuspects = [];
    const isNonNarrativeBook = POETRY_EPISTLE_VISION_BOOKS.has(book);

    for (const el of elements) {
      const isPerson = typeof el.asset === 'string' && el.asset.startsWith('person.');
      const resolved = resolveAsset(el.asset);
      if (!resolved) {
        unregAssets.push(`${el.id}(${el.asset})`);
      } else if (bookShard) {
        const inShard = Boolean(
          bookShard.assets?.[el.asset] ||
            (bookShard.aliases?.[el.asset] && bookShard.assets?.[bookShard.aliases[el.asset]]),
        );
        if (!inShard) shardMissAssets.push(`${el.id}(${el.asset})`);
      }

      const eraErr = checkEraAssetAnachronism(book, el.asset);
      if (eraErr) {
        push('error', 'ERA_ASSET_ANACHRONISM', sceneRel, `元素 ${el.id}: ${eraErr}`, el.ref ?? '');
      }

      if (el.verses !== undefined) {
        const r = parseVerses(el.verses);
        if (!r) {
          push('error', 'VERSES_INVALID', sceneRel, `元素 ${el.id} verses="${el.verses}" 格式不合法`, el.ref ?? '');
        } else {
          if (r[1] > maxVerse) {
            push('error', 'VERSES_OUT_OF_RANGE', sceneRel, `元素 ${el.id} verses="${el.verses}" 超出本章总节数 ${maxVerse}`, el.ref ?? '');
          }
          const rv = refVerse(el.ref, ch);
          if (rv !== null && (rv < r[0] || rv > r[1])) {
            push('error', 'REF_OUTSIDE_VERSES', sceneRel, `元素 ${el.id} ref="${el.ref}" 不在 verses="${el.verses}" 内`, el.ref ?? '');
          }
        }
        if (isPerson) {
          if (!el.label) {
            push('warn', 'PERSON_NO_LABEL', sceneRel, `上台小人 ${el.id} 写了 verses 但缺 label 短名牌`, el.ref ?? '');
          }
          if ((el.count ?? 1) > 1 && !/generic|placeholder|soldier|crowd|disciple|shepherd|villager|priest|levite|elder|guard|servant|worker|citizen|warrior|woman|man/i.test(el.asset)) {
            push('warn', 'NAMED_PERSON_DUPLICATED', sceneRel, `具名人物小人 ${el.id}(${el.asset}) 使用 count=${el.count} 复制`, el.ref ?? '');
          }
        }
      } else if (!isPerson) {
        missingVersesIds.push(el.id);
      }

      if (typeof el.count === 'number' && el.count > 50) {
        push('warn', 'COUNT_EXCESSIVE', sceneRel, `元素 ${el.id}(${el.asset}) count=${el.count} 超过 50（违反「不要堆数量」）`, el.ref ?? '');
      }

      // 比喻 / 异象实物疑点初筛
      if (!isPerson) {
        const rv = refVerse(el.ref, ch);
        const verseText = rv ? getCuvVerse(book, ch, rv) : null;
        const matchedBeat = rv ? beats.find((b) => rv >= b.from && rv <= b.to) : null;
        if (isNonNarrativeBook) {
          metaphorSuspects.push(`${el.id}(${el.asset}, ${el.ref})`);
        } else if (verseText && METAPHOR_TEXT_RE.test(verseText)) {
          metaphorSuspects.push(`${el.id}(${el.asset}, ${el.ref} 含比喻/异象词)`);
        } else if (matchedBeat?.quiet && !/scroll|parchment|tablet|desk|pulpit/i.test(el.asset)) {
          metaphorSuspects.push(`${el.id}(${el.asset}, ${el.ref} 落于安静讲论幕)`);
        }
      }
    }

    if (unregAssets.length > 0) {
      push(
        'error',
        'ASSET_UNREGISTERED',
        sceneRel,
        `${unregAssets.length} 个元素引用未登记资产: ${unregAssets.slice(0, 5).join(', ')}${unregAssets.length > 5 ? ' 等' : ''}`,
      );
    }
    if (shardMissAssets.length > 0) {
      push(
        'error',
        'ASSET_MISSING_IN_BOOK_SHARD',
        `public/assetlib/books/${book}.json`,
        `${shardMissAssets.length} 个已登记资产未切进分卷目录（需跑 assets-build.py --shards-only）: ${shardMissAssets.slice(0, 5).join(', ')}`,
      );
    }
    if (missingVersesIds.length > 0) {
      push(
        sc.status === 'reviewed' ? 'error' : 'warn',
        'MISSING_VERSES',
        sceneRel,
        `${missingVersesIds.length} 件道具未写 verses 整章同时摆出${beats.length > 1 ? `（本章共 ${beats.length} 幕）` : ''}: ${missingVersesIds.slice(0, 5).join(', ')}${missingVersesIds.length > 5 ? ' 等' : ''}`,
      );
    }
    if (metaphorSuspects.length > 0) {
      push(
        'warn',
        'METAPHOR_OR_VISION_SUSPECT',
        sceneRel,
        `疑似比喻/异象/讲论物件被当实物摆出（${metaphorSuspects.length} 件）: ${metaphorSuspects.slice(0, 4).join(', ')}${metaphorSuspects.length > 4 ? ' 等' : ''}`,
      );
    }
    const beatSceneSuspects = [];
    for (const b of beats) {
      for (const item of b.scene ?? []) {
        const rv = refVerse(item.ref, ch);
        const vt = rv ? getCuvVerse(book, ch, rv) : null;
        if (isNonNarrativeBook || b.quiet || (vt && METAPHOR_TEXT_RE.test(vt))) {
          beatSceneSuspects.push(`${item.kind}(${item.ref})`);
        }
      }
    }
    if (beatSceneSuspects.length > 0) {
      push(
        'warn',
        'BEAT_SCENE_METAPHOR_SUSPECT',
        beatsRel,
        `分幕 beat.scene 含疑似比喻/异象/讲论物件（${beatSceneSuspects.length} 件）: ${beatSceneSuspects.slice(0, 4).join(', ')}${beatSceneSuspects.length > 4 ? ' 等' : ''}`,
      );
    }

    // 5. 水域多边形检测（ChapterSceneMapStage 渲染坐标 + 分幕 beat.scene 坐标）
    const renderable = elements
      .filter((el) => {
        const resId = resolveAsset(el.asset);
        // D-509：人物元素不上地图，和 ChapterSceneMapStage 的筛选保持一致
        return Boolean(resId) && catAssets[resId].kind !== 'person';
      })
      .map((el) => ({ ...el, count: Math.min(30, mod.scaleInstanceCount(el.count ?? 1, 1)) }));
    const layout = renderable.length ? mod.layoutElements(renderable) : new Map();

    const checkedSpotEl = new Set();
    for (const b of beats) {
      const spot = b.stage
        ? { lat: b.stage.lat, lon: b.stage.lon, label: `stage(${b.stage.label})`, key: `stage:${b.stage.lat},${b.stage.lon}` }
        : b.placeId && lmMap.get(b.placeId)
          ? { lat: lmMap.get(b.placeId).lat, lon: lmMap.get(b.placeId).lon, label: b.placeId, key: b.placeId }
          : null;
      if (!spot) continue;

      for (const el of renderable) {
        // 若元素写了 verses，只在其与当前幕 [b.from, b.to] 有交集时才会在该幕台口显示
        if (el.verses) {
          const r = parseVerses(el.verses);
          if (r && (r[1] < b.from || r[0] > b.to)) continue;
        }
        const dedupKey = `${spot.key}|${el.id}`;
        if (checkedSpotEl.has(dedupKey)) continue;
        checkedSpotEl.add(dedupKey);
        const isPerson = el.asset.startsWith('person.');
        // D-402 补充：小人一律站在岸上，不豁免；仅非人物的船/网/鱼豁免
        if (!isPerson && (WATER_OK_ASSET_RE.test(el.asset) || WATER_OK_ASSET_RE.test(el.id))) continue;
        const spots = layout.get(el.id) ?? [];
        const allPts = [...spots.map((s) => [s.x, s.z]), ...(el.walk ?? []).map((w) => w.at)];
        for (const [sx, sz] of allPts) {
          const p = localToLonLat(spot.lat, spot.lon, sx * 18, sz * 18 + 56, 10.5);
          const lake = hitLake(p.lon, p.lat);
          if (lake) {
            push(
              'error',
              isPerson ? 'PERSON_IN_WATER' : 'PROP_IN_WATER',
              sceneRel,
              `${isPerson ? '人物小人' : '陆地场景元素'} ${el.id}(${el.asset}) 在台口 ${spot.label} 下落入 ${lake} (${p.lat.toFixed(4)}, ${p.lon.toFixed(4)})`,
              el.ref ?? '',
            );
            break;
          }
        }
      }

      // 若分幕自带 beat.scene 且本章没有渲染 ChapterSceneMapStage，检测台前布景（z=92..112, meterScale=15）是否泡水
      const castKey = `${spot.key}|__cast__`;
      if (!checkedSpotEl.has(castKey) && renderable.length === 0 && Array.isArray(b.scene) && b.scene.length > 0) {
        checkedSpotEl.add(castKey);
        const p = localToLonLat(spot.lat, spot.lon, 0, 104, 15);
        const lake = hitLake(p.lon, p.lat);
        if (lake) {
          push('warn', 'CAST_SCENE_IN_WATER', beatsRel, `第 ${b.from}-${b.to} 节分幕台前物件（z=104）在 ${spot.label} 处落入 ${lake}`, b.placeRef ?? '');
        }
      }
    }

    // 6. 若本章挂有精品卡带，检查卡带贴图、坐标落水
    const cartEntry = cartridgeByChapter.get(key);
    if (cartEntry?.cartridge?.stage) {
      const { sid, cartridge: c } = cartEntry;
      const st = c.stage;
      const mScale = st.meterScale ?? 10.5;
      const cartFile = `src/cartridges/* (${sid})`;
      for (const p of st.props ?? []) {
        if (p.spriteUrl && !fs.existsSync(path.join(PUBLIC_DIR, p.spriteUrl.replace(/^\//, '')))) {
          push('error', 'CARTRIDGE_SPRITE_MISSING', cartFile, `卡带 ${sid} 道具 ${p.id} 贴图缺失: ${p.spriteUrl}`);
        }
        if (!WATER_OK_ASSET_RE.test(`${p.id} ${p.spriteUrl ?? ''}`)) {
          const pt = localToLonLat(st.lat, st.lon, p.x, p.z, mScale);
          const lake = hitLake(pt.lon, pt.lat);
          if (lake) push('error', 'CARTRIDGE_IN_WATER', cartFile, `卡带 ${sid} 道具 ${p.id} 落入 ${lake}`);
        }
      }
      for (const a of st.actors ?? []) {
        if (a.spriteUrl && !fs.existsSync(path.join(PUBLIC_DIR, a.spriteUrl.replace(/^\//, '')))) {
          push('error', 'CARTRIDGE_SPRITE_MISSING', cartFile, `卡带 ${sid} 人物 ${a.id} 贴图缺失: ${a.spriteUrl}`);
        }
        const pt = localToLonLat(st.lat, st.lon, a.x, a.z, mScale);
        const lake = hitLake(pt.lon, pt.lat);
        if (lake) push('error', 'CARTRIDGE_IN_WATER', cartFile, `卡带 ${sid} 人物 ${a.id}(${a.label}) 落入 ${lake}`);
      }
      for (const h of st.herds ?? []) {
        if (h.spriteUrl && !fs.existsSync(path.join(PUBLIC_DIR, h.spriteUrl.replace(/^\//, '')))) {
          push('error', 'CARTRIDGE_SPRITE_MISSING', cartFile, `卡带 ${sid} 群像贴图缺失: ${h.spriteUrl}`);
        }
      }
    }

    chapterReports.push({
      book,
      chapter: ch,
      key,
      status: sc.status,
      placeId: sc.place?.id ?? null,
      placeZh: sc.place?.zh ?? '',
      beatCount: beats.length,
      elementCount: elements.length,
      hasCartridge: Boolean(cartEntry),
      errorCount: issues.filter((x) => x.severity === 'error').length,
      warnCount: issues.filter((x) => x.severity === 'warn').length,
      issues,
    });
  }
}

const byCode = {};
let totalErrors = globalIssues.filter((x) => x.severity === 'error').length;
let totalWarns = globalIssues.filter((x) => x.severity === 'warn').length;
for (const g of globalIssues) byCode[g.code] = (byCode[g.code] ?? 0) + 1;
for (const r of chapterReports) {
  totalErrors += r.errorCount;
  totalWarns += r.warnCount;
  for (const iss of r.issues) byCode[iss.code] = (byCode[iss.code] ?? 0) + 1;
}
const chaptersWithError = chapterReports.filter((r) => r.errorCount > 0).length;
const chaptersWithWarn = chapterReports.filter((r) => r.warnCount > 0).length;
const cleanChapters = chapterReports.filter((r) => r.errorCount === 0 && r.warnCount === 0).length;

const summary = {
  checkedChapters: chapterReports.length,
  cleanChapters,
  chaptersWithError,
  chaptersWithWarn,
  totalErrors,
  totalWarns,
  cuvLoaded: Boolean(CUV_DIR),
  byCode,
};

if (JSON_OUT) {
  process.stdout.write(JSON.stringify({ summary, globalIssues, chapters: chapterReports }, null, 2) + '\n');
  process.exit(!REPORT_ONLY && totalErrors > 0 ? 1 : 0);
}

console.log(
  `[check:scene-sanity] 已检 ${summary.checkedChapters} 章（无问题 ${cleanChapters} 章 / 硬错 ${chaptersWithError} 章共 ${totalErrors} 条 / 警告 ${chaptersWithWarn} 章共 ${totalWarns} 条，和合本词检=${CUV_DIR ? '开' : '关'}）`,
);
const sortedCodes = Object.entries(byCode).sort((a, b) => b[1] - a[1]);
if (sortedCodes.length > 0) {
  console.log('分类统计：');
  for (const [code, cnt] of sortedCodes) console.log(`  - ${code}: ${cnt}`);
}
if (globalIssues.length > 0) {
  console.log('\n全局问题：');
  for (const g of globalIssues.slice(0, 30)) console.log(`  [${g.severity.toUpperCase()}] ${g.code} ${g.file}: ${g.message}`);
}
const showList = chapterReports.filter((r) => r.errorCount > 0 || (BOOK_FILTER || CHAPTER_FILTER ? r.warnCount > 0 : false));
if (showList.length > 0) {
  const cap = BOOK_FILTER || CHAPTER_FILTER ? 120 : 40;
  console.log(`\n明细预览（前 ${Math.min(showList.length, cap)} / ${showList.length} 章，完整导出加 --json）：`);
  for (const r of showList.slice(0, cap)) {
    console.log(`  ${r.key} (${r.placeId ?? 'null'}, status=${r.status}, err=${r.errorCount}, warn=${r.warnCount})`);
    for (const iss of r.issues) {
      if (iss.severity === 'error' || BOOK_FILTER || CHAPTER_FILTER) {
        console.log(`    [${iss.severity.toUpperCase()}] ${iss.code}: ${iss.message}${iss.evidence ? ` [${iss.evidence}]` : ''}`);
      }
    }
  }
}

if (!REPORT_ONLY && totalErrors > 0) {
  process.exit(1);
}
