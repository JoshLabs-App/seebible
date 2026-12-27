#!/usr/bin/env node
/**
 * 圣经考古审理底座与博物馆资料库源完整性门禁（check:archaeology）：
 * 1. 核对 docs/sources-frozen/<city>/manifest.json 登记的文件存在且实时 SHA-256 100% 匹配（防篡改/漏档）；
 * 2. 核对 src/data/archaeology/*.dossier.json 全部 sourceIds 命中对应冻结清单；
 * 3. 核对 museumProfile.cards 每张展品卡具备合法 certainty（考古确凿|主流拟定|两说并陈）与非空经文/古文献出处；
 * 4. 核对 engineeringLocks.eras 内同一时代不存在 requiredCrowds 与 forbiddenTags 自相矛盾。
 */

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FROZEN_ROOT = join(ROOT, 'docs', 'sources-frozen');
const ARCH_ROOT = join(ROOT, 'src', 'data', 'archaeology');

const VALID_CERTAINTIES = new Set(['考古确凿', '主流拟定', '两说并陈']);
const VALID_TIERS = new Set(['S', 'A', 'B']);
const REQUIRED_CITY_ERAS = {
  jerusalem: [
    'salem_site',
    'first_temple',
    'return_second_temple',
    'second_temple_herod',
  ],
  ur_shinar: ['flood_babel_horizon', 'patriarchal_ur_haran'],
  sinai_tabernacle: ['red_sea_to_sinai', 'wilderness_tabernacle_camp'],
  jericho_shiloh: ['conquest_jordan_jericho', 'shiloh_tabernacle_judges'],
  babylon: ['shinar_early', 'neo_babylonian_empire', 'persian_cyrus_fall'],
  nineveh_susa: ['neo_assyrian_nineveh', 'achaemenid_susa_persia'],
  bethlehem_nazareth: ['nativity_bethlehem', 'galilee_hidden_years'],
  capernaum: [
    'hellenistic_hasmonean',
    'gospel_first_century',
    'byzantine_memorial',
  ],
  athens_ephesus: ['paul_greece_corinth', 'paul_ephesus_asia'],
  rome_patmos: ['paul_voyage_and_rome', 'patmos_seven_churches'],
  artifact_witness: ['w_early', 'w_judah', 'w_gospel', 'w_acts'],
  egypt_goshen: ['e_sojourn', 'e_exodus', 'e_kingdom'],
  ritual_traditions: ['r_late', 'r_medieval', 'r_modern'],
  byzantine_holy_land: ['bh_constantine', 'bh_byzantine'],
  sites_excavations: ['se_early', 'se_kings', 'se_gospels'],
  rome_early_church: ['rc_nt', 'rc_second', 'rc_late'],
  seals_coins_finds: ['sc_kings', 'sc_hasmonean', 'sc_roman'],
  near_east_records: ['n_early', 'n_assyria', 'n_babylon'],
  manuscripts_codices: ['m_scrolls', 'm_papyri', 'm_codices'],
};

/** 只有文物卡、没有配套 3D 城模型的馆（D-521）：免 engineeringLocks，但每件必须写全发现、现藏、经文关系与争议 */
const EXHIBITS_ONLY_HALLS = new Set(['artifact_witness', 'egypt_goshen', 'manuscripts_codices', 'near_east_records', 'seals_coins_finds', 'rome_early_church', 'sites_excavations', 'byzantine_holy_land', 'ritual_traditions']);

const fails = [];
let checkedManifests = 0;
let checkedDossiers = 0;
let checkedCards = 0;

function readJson(absPath, label) {
  try {
    return JSON.parse(readFileSync(absPath, 'utf8'));
  } catch (err) {
    fails.push(`${label}: JSON 解析失败 (${err.message})`);
    return null;
  }
}

// 1. 校验所有冻结史料包的 SHA-256 真实性
const manifestSourceMap = new Map();
if (!existsSync(FROZEN_ROOT)) {
  fails.push('缺少目录 docs/sources-frozen');
} else {
  for (const dir of readdirSync(FROZEN_ROOT, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const cityDir = join(FROZEN_ROOT, dir.name);
    const manifestPath = join(cityDir, 'manifest.json');
    if (!existsSync(manifestPath)) {
      fails.push(`docs/sources-frozen/${dir.name}: 缺少 manifest.json`);
      continue;
    }
    const manifest = readJson(manifestPath, `docs/sources-frozen/${dir.name}/manifest.json`);
    if (!manifest) continue;
    checkedManifests++;

    if (!Array.isArray(manifest.sources) || manifest.sources.length === 0) {
      fails.push(`docs/sources-frozen/${dir.name}/manifest.json: sources 列表不能为空`);
      continue;
    }

    const idSet = new Set();
    for (const src of manifest.sources) {
      if (!src.id || !src.file || !src.sha256) {
        fails.push(`docs/sources-frozen/${dir.name}/manifest.json: 条目缺少 id/file/sha256`);
        continue;
      }
      if (idSet.has(src.id)) {
        fails.push(`docs/sources-frozen/${dir.name}/manifest.json: 重复 source id "${src.id}"`);
        continue;
      }
      idSet.add(src.id);

      const targetFile = join(cityDir, src.file);
      if (!existsSync(targetFile)) {
        fails.push(`docs/sources-frozen/${dir.name}: 缺失冻结文件 ${src.file}`);
        continue;
      }
      const actualHash = createHash('sha256').update(readFileSync(targetFile)).digest('hex');
      if (actualHash !== src.sha256) {
        fails.push(
          `docs/sources-frozen/${dir.name}/${src.file}: SHA-256 不匹配 (manifest=${src.sha256.slice(0, 12)}, 实算=${actualHash.slice(0, 12)})`,
        );
      }
    }
    manifestSourceMap.set(`docs/sources-frozen/${dir.name}/manifest.json`, idSet);
  }
}

// 2. 校验所有 *.dossier.json
if (!existsSync(ARCH_ROOT)) {
  fails.push('缺少目录 src/data/archaeology');
} else {
  const dossierFiles = readdirSync(ARCH_ROOT).filter((f) => f.endsWith('.dossier.json'));
  if (dossierFiles.length === 0) {
    fails.push('src/data/archaeology: 未找到任何 *.dossier.json');
  }

  for (const file of dossierFiles) {
    const rel = `src/data/archaeology/${file}`;
    const dossier = readJson(join(ARCH_ROOT, file), rel);
    if (!dossier) continue;
    checkedDossiers++;

    if (!dossier.cityId || !VALID_TIERS.has(dossier.tier)) {
      fails.push(`${rel}: cityId 或 tier 非法 (tier=${dossier.tier})`);
    }
    if (!dossier.decisionRef || typeof dossier.decisionRef !== 'string') {
      fails.push(`${rel}: 缺少 decisionRef`);
    }

    const validSourceIds = manifestSourceMap.get(dossier.frozenSourceManifest);
    if (!validSourceIds) {
      fails.push(`${rel}: frozenSourceManifest 指向无效清单 "${dossier.frozenSourceManifest}"`);
    }

    const exhibitsOnly = dossier.exhibitsOnly === true;
    if (exhibitsOnly !== EXHIBITS_ONLY_HALLS.has(dossier.cityId)) {
      fails.push(`${rel}: exhibitsOnly 只许用于登记过的文物馆`);
    }

    const checkSourceIds = (ids, ctxLabel) => {
      if (!Array.isArray(ids) || ids.length === 0) {
        fails.push(`${rel} [${ctxLabel}]: sourceIds 不能为空`);
        return;
      }
      if (!validSourceIds) return;
      for (const sid of ids) {
        if (!validSourceIds.has(sid)) {
          fails.push(`${rel} [${ctxLabel}]: 引用了未冻结的 sourceId "${sid}"`);
        }
      }
    };

    // 校验博物馆资料库卡片
    const cards = dossier.museumProfile?.cards;
    const overviewEraSet = new Set(Object.keys(dossier.museumProfile?.eraOverviews ?? {}));
    const lockEraSet = new Set(Object.keys(dossier.engineeringLocks?.eras ?? {}));
    if (!Array.isArray(cards) || cards.length === 0) {
      fails.push(`${rel}: museumProfile.cards 不能为空`);
    } else {
      const cardIds = new Set();
      for (const card of cards) {
        checkedCards++;
        const label = `card:${card.id ?? '?'}`;
        if (!card.id || cardIds.has(card.id)) {
          fails.push(`${rel} [${label}]: 卡片 id 缺失或重复`);
        } else {
          cardIds.add(card.id);
        }
        if (!VALID_CERTAINTIES.has(card.certainty)) {
          fails.push(`${rel} [${label}]: certainty 非法 (${card.certainty})`);
        }
        if (!Array.isArray(card.eraPhases) || card.eraPhases.length === 0) {
          fails.push(`${rel} [${label}]: eraPhases 不能为空`);
        } else {
          for (const ep of card.eraPhases) {
            if (!overviewEraSet.has(ep) || (!exhibitsOnly && !lockEraSet.has(ep))) {
              fails.push(`${rel} [${label}]: eraPhase "${ep}" 未在 eraOverviews 或 engineeringLocks.eras 中定义`);
            }
          }
        }
        const hasRefs =
          (Array.isArray(card.scriptureRefs) && card.scriptureRefs.length > 0) ||
          (Array.isArray(card.ancientTextRefs) && card.ancientTextRefs.length > 0);
        if (!hasRefs) {
          fails.push(`${rel} [${label}]: scriptureRefs 与 ancientTextRefs 不能同时为空`);
        }
        if (!card.archaeologySummary || card.archaeologySummary.trim().length < 10) {
          fails.push(`${rel} [${label}]: archaeologySummary 过短或缺失`);
        }
        checkSourceIds(card.sourceIds, label);
        if (exhibitsOnly) {
          for (const key of ['discovery', 'nowAt', 'scriptureLink', 'debate']) {
            if (!card[key]?.trim()) fails.push(`${rel} [${label}]: 缺 ${key}（发现经过 / 现藏地 / 与经文的关系 / 争议都要写）`);
          }
          if (!card.keyVerse?.ref || !card.keyVerse?.textZh) fails.push(`${rel} [${label}]: 缺代表经文 keyVerse`);
          if (Boolean(card.coordinates) !== Boolean(card.mapFocus)) fails.push(`${rel} [${label}]: coordinates 与 mapFocus 必须同时有或同时没有`);
        }
      }
    }

    // 校验工程硬锁
    if (exhibitsOnly) {
      for (const eraKey of REQUIRED_CITY_ERAS[dossier.cityId] ?? []) {
        if (!overviewEraSet.has(eraKey)) fails.push(`${rel}: ${dossier.cityId} 缺少必填时代分期 "${eraKey}"`);
      }
      if (dossier.engineeringLocks) fails.push(`${rel}: 文物馆不应带 engineeringLocks`);
    }
    const locks = exhibitsOnly ? { eras: {} } : dossier.engineeringLocks;
    if (!locks || !locks.eras) {
      fails.push(`${rel}: 缺少 engineeringLocks.eras`);
      continue;
    }
    const reqCityEras = exhibitsOnly ? [] : REQUIRED_CITY_ERAS[dossier.cityId] ?? [];
    for (const eraKey of reqCityEras) {
      if (!locks.eras[eraKey] || !overviewEraSet.has(eraKey)) {
        fails.push(`${rel}: ${dossier.cityId} 缺少必填时代分期 "${eraKey}"`);
      }
    }

    for (const [eraId, eraLock] of Object.entries(locks.eras)) {
      const reqCrowds = new Set(eraLock.requiredCrowds ?? []);
      const forbTags = new Set(eraLock.forbiddenTags ?? []);
      for (const c of reqCrowds) {
        const stem = c.replace(/_8dir$/, '');
        if (forbTags.has(c) || forbTags.has(stem)) {
          fails.push(`${rel} [era:${eraId}]: "${c}" 同时出现在 requiredCrowds 与 forbiddenTags，存在逻辑矛盾`);
        }
      }
      for (const lm of eraLock.requiredLandmarks ?? []) {
        if (!VALID_CERTAINTIES.has(lm.certainty)) {
          fails.push(`${rel} [era:${eraId}/landmark:${lm.id}]: certainty 非法 (${lm.certainty})`);
        }
        checkSourceIds(lm.sourceIds, `era:${eraId}/landmark:${lm.id}`);
      }
    }

    for (const v of locks.valleys ?? []) checkSourceIds(v.sourceIds, `valley:${v.id}`);
    for (const tc of locks.topologyConstraints ?? []) checkSourceIds(tc.sourceIds, `topology:${tc.id}`);

    // 校验博物馆资料库静态包已生成且展品数量/ID 一致
    const cityPackPath = join(ROOT, 'public/data/packs/archaeology', `${dossier.cityId}.json`);
    if (!existsSync(cityPackPath)) {
      fails.push(`缺失博物馆静态微包: public/data/packs/archaeology/${dossier.cityId}.json（请运行 npm run museum:pack）`);
    } else {
      const cityPack = readJson(cityPackPath, `public/data/packs/archaeology/${dossier.cityId}.json`);
      const expectedCount = Array.isArray(cards) ? cards.length : 0;
      const actualCount = Array.isArray(cityPack?.cards) ? cityPack.cards.length : -1;
      if (actualCount !== expectedCount) {
        fails.push(`public/data/packs/archaeology/${dossier.cityId}.json 展品数不一致 (${actualCount} !== ${expectedCount})`);
      }
    }
  }

  const museumIndexPath = join(ROOT, 'public/data/packs/archaeology/index.json');
  if (!existsSync(museumIndexPath)) {
    fails.push('缺失博物馆总索引: public/data/packs/archaeology/index.json（请运行 npm run museum:pack）');
  } else {
    const idx = readJson(museumIndexPath, 'public/data/packs/archaeology/index.json');
    if (idx && idx.totalCards !== checkedCards) {
      fails.push(`public/data/packs/archaeology/index.json totalCards 不一致 (${idx.totalCards} !== ${checkedCards})`);
    }
    if (idx && (!Array.isArray(idx.cities) || idx.cities.length !== checkedDossiers)) {
      fails.push(`public/data/packs/archaeology/index.json cities 数量与定案卡不一致 (${idx?.cities?.length ?? 0} !== ${checkedDossiers})`);
    }
  }

  // 首页与列表的小图（D-524）：每件都有图，且是照着现在这张原图出的
  const home = readJson(join(ROOT, 'public/data/packs/archaeology/home.json'), 'home.json');
  const thumbLog = readJson(join(ARCH_ROOT, 'museumThumbs.json'), 'museumThumbs.json') ?? {};
  for (const [name, src] of [
    ...(home?.people ?? []).map((p) => [`people/${p.id}`, p.portrait]),
    ...(home?.cards ?? []).map((c) => [`cards/${c.id}`, c.image]),
    ...(home?.scenes ?? []).map((s) => [`scenes/${s.id}`, `/banners/landmarks/${s.id}.webp`]),
  ]) {
    if (!src) fails.push(`博物馆首页 ${name} 没有配图`);
    else if (thumbLog[name] !== src || !existsSync(join(ROOT, 'public/museum-thumbs', `${name}.webp`)))
      fails.push(`博物馆首页小图 ${name} 缺失或已过期（请运行 python3 scripts/make-museum-thumbs.py）`);
  }

  // 校验博物馆视觉配图真源与磁盘 .webp 存在性
  const visualsPath = join(ARCH_ROOT, 'museumVisuals.json');
  if (!existsSync(visualsPath)) {
    fails.push('缺少博物馆配图映射表: src/data/archaeology/museumVisuals.json');
  } else {
    const vis = readJson(visualsPath, 'src/data/archaeology/museumVisuals.json');
    // 一张复原图只许配一件展品（D-521）：同一张图到处顶替，读者看到的就不是那件文物
    const imageOwner = new Map();
    for (const [cardId, v] of Object.entries(vis?.cards ?? {})) {
      if (!v.imageUrl) continue;
      if (imageOwner.has(v.imageUrl)) fails.push(`museumVisuals.json: ${v.imageUrl} 同时配给 "${imageOwner.get(v.imageUrl)}" 和 "${cardId}"`);
      imageOwner.set(v.imageUrl, cardId);
    }
    // 没有作者的配图（非实物照片）必须在 imageSources 里写明来源，不许再沉默显示「本馆复原示意图」（O-70，D-579）
    {
      const photoUrls = new Set(Object.values(vis?.cards ?? {}).flatMap((c) => (c.referencePhotos ?? []).map((p) => p.url)));
      const drawn = new Set();
      for (const c of Object.values(vis?.cities ?? {})) if (c.heroImageUrl && !photoUrls.has(c.heroImageUrl)) drawn.add(c.heroImageUrl);
      for (const c of Object.values(vis?.cards ?? {})) if (c.imageUrl && !c.leadIsPhoto && !photoUrls.has(c.imageUrl)) drawn.add(c.imageUrl);
      for (const url of drawn) {
        const s = vis?.imageSources?.[url];
        if (!s) fails.push(`museumVisuals.json: ${url} 没有作者，也没有 imageSources 来源记录`);
        else if (!s.creditZh || !s.basisZh || !s.provenance) fails.push(`museumVisuals.json imageSources[${url}]: 缺 creditZh / basisZh / provenance`);
      }
      for (const url of Object.keys(vis?.imageSources ?? {})) {
        if (!drawn.has(url)) fails.push(`museumVisuals.json imageSources: ${url} 没有被任何展馆或展品使用，请删掉`);
      }
    }
    for (const file of dossierFiles) {
      const dossier = readJson(join(ARCH_ROOT, file), file);
      if (!dossier) continue;
      const cityVis = vis?.cities?.[dossier.cityId];
      if (!cityVis?.heroImageUrl) {
        fails.push(`museumVisuals.json: 缺少城市 "${dossier.cityId}" 的 heroImageUrl`);
      } else if (!existsSync(join(ROOT, 'public', cityVis.heroImageUrl.replace(/^\//, '')))) {
        fails.push(`museumVisuals.json [${dossier.cityId}]: 磁盘不存在 public${cityVis.heroImageUrl}`);
      }
      for (const card of dossier.museumProfile?.cards ?? []) {
        const cardVis = vis?.cards?.[card.id];
        if (!cardVis?.imageUrl) {
          // 没有贴切的复原图时由实物照片打头；两样都没有才算缺图
          if (!cardVis?.referencePhotos?.length) fails.push(`museumVisuals.json: 展品卡 "${card.id}" 既没有复原图也没有实物照片`);
        } else if (!existsSync(join(ROOT, 'public', cardVis.imageUrl.replace(/^\//, '')))) {
          fails.push(`museumVisuals.json [${card.id}]: 磁盘不存在 public${cardVis.imageUrl}`);
        }
        // 外部参考照片（D-369）：给用户看，必须本地压缩图 + 作者 + 授权 + 原图出处，缺一项都不放行
        for (const [i, ph] of (cardVis?.referencePhotos ?? []).entries()) {
          const tag = `museumVisuals.json [${card.id}] 参考照片 #${i + 1}`;
          if (!ph.url || !existsSync(join(ROOT, 'public', ph.url.replace(/^\//, '')))) fails.push(`${tag}: 磁盘不存在 public${ph.url}`);
          else if (!/\.webp$/.test(ph.url)) fails.push(`${tag}: 必须是 WebP`);
          else if (statSync(join(ROOT, 'public', ph.url.replace(/^\//, ''))).size > 100 * 1024) fails.push(`${tag}: 超过 100KB`);
          if (!ph.author?.trim()) fails.push(`${tag}: 缺作者`);
          if (!ph.license?.trim() || (!/^https:\/\//.test(ph.licenseUrl ?? '') && ph.license.trim() !== '授权未明，非商用使用')) fails.push(`${tag}: 缺授权或授权链接（授权不清的须原样写「授权未明，非商用使用」）`);
          if (!/^https:\/\/commons\.wikimedia\.org\//.test(ph.sourceUrl ?? '') && !/^https:\/\//.test(ph.sourceUrl ?? '')) fails.push(`${tag}: 缺原图出处链接`);
          if (!ph.captionZh?.trim()) fails.push(`${tag}: 缺中文说明`);
        }
      }
    }
  }
}

// 地图点建筑弹展品卡（D-382）：点选表与机位表引用的展品都必须在对应展馆微包里
{
  const esbuild = (await import('esbuild')).default;
  const res = await esbuild.build({ entryPoints: [join(ROOT, 'src/data/archaeology/museumMapPick.ts')], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent' });
  const mod = await import(`data:text/javascript;base64,${Buffer.from(res.outputFiles[0].text).toString('base64')}`);
  const packIds = (cityId) => {
    const f = join(ROOT, 'public/data/packs/archaeology', `${cityId}.json`);
    return existsSync(f) ? new Set(JSON.parse(readFileSync(f, 'utf8')).cards.map((c) => c.id)) : new Set();
  };
  const jlm = packIds('jerusalem');
  for (const id of mod.jerusalemPickCardIds()) if (!jlm.has(id)) fails.push(`museumMapPick.ts: 耶路撒冷点选范围引用了不存在的展品 "${id}"`);
  // 抽测：圣殿正面机位中心点必须弹希律圣殿卡
  const hit = mod.pickMuseumCardAt(31.77801, 35.2353, 17.9, { bookId: 'john', chapter: 2 });
  if (hit?.cardId !== 'herod_temple_platform_and_stoa') fails.push(`museumMapPick.ts: 约 2 章点希律圣殿应弹 herod_temple_platform_and_stoa，实际 ${hit?.cardId ?? '无'}`);
  // 城墙与城门（O-42）：希律时代点羊门、西罗亚门、城墙线都弹城墙展品；城中空地与非希律时代不弹
  const wallPick = (lat, lon, ch) => mod.pickMuseumCardAt(lat, lon, 17.5, { bookId: 'john', chapter: ch })?.cardId;
  for (const [name, lat, lon] of [['羊门', 31.78038, 35.2362], ['西罗亚门', 31.769, 35.235], ['艮那门', 31.7766, 35.2292], ['西墙线中段', 31.7776, 35.2301]]) {
    if (wallPick(lat, lon, 2) !== 'second_temple_walls_and_gates') fails.push(`museumMapPick.ts: 约 2 章点${name}应弹 second_temple_walls_and_gates，实际 ${wallPick(lat, lon, 2) ?? '无'}`);
  }
  if (wallPick(31.7745, 35.2315, 2) === 'second_temple_walls_and_gates') fails.push('museumMapPick.ts: 城内空地不应弹城墙展品');
  if (wallPick(31.7766, 35.2292, 8) === 'second_temple_walls_and_gates' && mod.pickMuseumCardAt(31.7766, 35.2292, 17.5, { bookId: '1kgs', chapter: 8 })?.cardId === 'second_temple_walls_and_gates') fails.push('museumMapPick.ts: 所罗门时代不应弹希律城墙展品');
  // 点选用的墙线、城门点必须与真实比例城的希律规划一致
  {
    const plan = readFileSync(join(ROOT, 'src/data/jerusalem/realCityPlanSecondTemple.ts'), 'utf8');
    const heroStart = plan.indexOf('export const HEROD:');
    const herod = plan.slice(heroStart);
    const gatesBlock = herod.slice(herod.indexOf('gates: ['), herod.indexOf('quarters: ['));
    const planGates = [...gatesBlock.matchAll(/at: \[([\d.]+), ([\d.]+)\]/g)].map((m) => `${+m[1]},${+m[2]}`);
    const pickGates = mod.HEROD_GATE_POINTS.map(([a, b]) => `${a},${b}`);
    if (planGates.length !== pickGates.length || planGates.some((g, i) => g !== pickGates[i])) fails.push('museumMapPick.ts: HEROD_GATE_POINTS 与 realCityPlanSecondTemple.ts 的希律城门坐标不一致');
    const outer = herod.slice(herod.indexOf('line: ['), herod.indexOf('height:'));
    const planOuter = [...outer.matchAll(/\[([\d.]+), ([\d.]+)\]/g)].map((m) => `${+m[1]},${+m[2]}`);
    const pickOuter = mod.HEROD_WALL_LINES[0].map(([a, b]) => `${a},${b}`);
    if (planOuter.length !== pickOuter.length || planOuter.some((g, i) => g !== pickOuter[i])) fails.push('museumMapPick.ts: HEROD_WALL_LINES 外廓与 realCityPlanSecondTemple.ts 的 her-outer 不一致');
  }
}

// 地图点城名弹展馆详情（D-389）：对应表里的展馆必须在微包索引里，地名 id 必须在地标表里，除专题馆外每座展馆都要有地名
{
  const esbuild = (await import('esbuild')).default;
  const bundle = async (rel) => {
    const res = await esbuild.build({ entryPoints: [join(ROOT, rel)], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent' });
    return import(`data:text/javascript;base64,${Buffer.from(res.outputFiles[0].text).toString('base64')}`);
  };
  const { MUSEUM_HALL_BY_LANDMARK } = await bundle('src/data/archaeology/museumHallByLandmark.ts');
  const { ALL_BIBLE_LANDMARKS } = await bundle('src/data/bibleAllRoutesData.ts');
  const landmarkIds = new Set(ALL_BIBLE_LANDMARKS.map((l) => l.id));
  const hallIds = new Set(JSON.parse(readFileSync(join(ROOT, 'public/data/packs/archaeology/index.json'), 'utf8')).cities.map((c) => c.cityId));
  const THEME_HALLS = new Set(['artifact_witness', 'manuscripts_codices', 'near_east_records', 'seals_coins_finds', 'rome_early_church', 'sites_excavations', 'byzantine_holy_land', 'ritual_traditions']); // 展品出自各地，没有单一地名可点
  for (const [lm, hall] of Object.entries(MUSEUM_HALL_BY_LANDMARK)) {
    if (!landmarkIds.has(lm)) fails.push(`museumHallByLandmark.ts: 地名 "${lm}" 不在地标表里`);
    if (!hallIds.has(hall)) fails.push(`museumHallByLandmark.ts: 展馆 "${hall}" 不在博物馆索引里`);
  }
  const covered = new Set(Object.values(MUSEUM_HALL_BY_LANDMARK));
  for (const h of hallIds) if (!covered.has(h) && !THEME_HALLS.has(h)) fails.push(`museumHallByLandmark.ts: 展馆 "${h}" 在地图上没有可点的地名`);
}

// 文物与人物对应表（D-523）：人物编号要在分幕索引里真有其人并出场，展品要存在，同一编号只归一位人物
{
  const { people } = JSON.parse(readFileSync(join(ARCH_ROOT, 'museumPeople.json'), 'utf8'));
  const beats = new Map();
  const loadBeats = (book) => {
    if (!beats.has(book)) {
      const p = join(ROOT, 'public/data/beats', `${book}.json`);
      beats.set(book, existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null);
    }
    return beats.get(book);
  };
  const cardIds = new Set(
    readdirSync(ARCH_ROOT).filter((f) => f.endsWith('.dossier.json')).flatMap((f) => {
      const d = JSON.parse(readFileSync(join(ARCH_ROOT, f), 'utf8'));
      return (d.museumProfile?.cards ?? []).map((c) => `${d.cityId}/${c.id}`);
    }),
  );
  const owner = new Map();
  const ids = new Set();
  for (const p of people) {
    if (ids.has(p.id)) fails.push(`museumPeople.json: 人物 "${p.id}" 重复`);
    ids.add(p.id);
    if (!p.nameZh || !p.keys?.length || !p.cards?.length) fails.push(`museumPeople.json [${p.id}]: 缺名字、编号或展品`);
    for (const key of p.keys) {
      const [book, person] = key.split(':');
      const b = loadBeats(book);
      const onStage = b?.people?.[person] && Object.values(b.chapters).some((ch) => ch.some((x) => x.cast.includes(person)));
      if (!onStage) fails.push(`museumPeople.json [${p.id}]: "${key}" 在分幕索引里没有出场`);
      if (owner.has(key)) fails.push(`museumPeople.json: "${key}" 同时归给 "${owner.get(key)}" 和 "${p.id}"`);
      owner.set(key, p.id);
    }
    const seen = new Set();
    for (const c of p.cards) {
      if (!cardIds.has(`${c.cityId}/${c.cardId}`)) fails.push(`museumPeople.json [${p.id}]: 展品 ${c.cityId}/${c.cardId} 不存在`);
      if (seen.has(c.cardId)) fails.push(`museumPeople.json [${p.id}]: 展品 ${c.cardId} 重复`);
      seen.add(c.cardId);
      if (!['named', 'likely', 'context'].includes(c.link)) fails.push(`museumPeople.json [${p.id}/${c.cardId}]: 关系 "${c.link}" 不认识`);
      if (!c.note?.trim()) fails.push(`museumPeople.json [${p.id}/${c.cardId}]: 缺一句说明`);
    }
  }
}

if (fails.length > 0) {
  console.error(`[check:archaeology] 发现 ${fails.length} 处硬伤：\n - ` + fails.join('\n - '));
  process.exit(1);
}

console.log(
  `[check:archaeology] 通过（已校对 ${checkedManifests} 份冻结清单、${checkedDossiers} 份定案卡、${checkedCards} 张博物馆展品卡：SHA-256 与出处 0 违规）`,
);
