#!/usr/bin/env node
/**
 * 圣经博物馆资料库静态微包生成器（D-12 / D-341）：
 * 从 src/data/archaeology/*.dossier.json 与 docs/sources-frozen/<city>/manifest.json
 * 确定性编译 public/data/packs/archaeology/index.json 与 <cityId>.json，
 * 实现零主包膨胀的博物馆资料库懒加载真源。
 *
 * 用法：
 *   node scripts/gen-museum-packs.mjs          # 生成/更新微包
 *   node scripts/gen-museum-packs.mjs --check  # 仅核对磁盘产物是否最新（门禁用）
 */

import esbuild from 'esbuild';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const ARCH_DIR = join(ROOT, 'src', 'data', 'archaeology');
const REVIEW_DIR = join(ROOT, 'docs', 'archaeology', 'reviews');
const VISUALS_PATH = join(ARCH_DIR, 'museumVisuals.json');
const OUT_DIR = join(ROOT, 'public', 'data', 'packs', 'archaeology');
/** 边缘服务用的展馆名录：worker/ 不能引用 src/，所以由这里和数据包一起生成，不再手抄 */
const WORKER_HALLS_PATH = join(ROOT, 'worker', 'museum-halls.generated.js');
const CHECK_ONLY = process.argv.includes('--check');

/** 读 WebP / PNG / JPEG 文件头里的宽高（瀑布流按宽高比预留占位，D-385），读不到返回 null */
function readImageSize(absPath) {
  if (!existsSync(absPath)) return null;
  const b = readFileSync(absPath);
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const kind = b.toString('ascii', 12, 16);
    if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    if (kind === 'VP8L') {
      const bits = b.readUInt32LE(21);
      return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
    }
    if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    return null;
  }
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length - 9) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}

/** 展馆用到的所有图片 url 到 [宽, 高]（加照片后重新打包自动带上） */
function collectImageSizes(urls) {
  const out = {};
  for (const url of [...new Set(urls)].filter(Boolean).sort()) {
    const size = readImageSize(join(ROOT, 'public', url.replace(/^\//, '')));
    if (size) out[url] = size;
  }
  return out;
}

function readJson(absPath) {
  return JSON.parse(readFileSync(absPath, 'utf8'));
}

/** 打包一个 TS 数据文件来读（人物立牌、地标表的真源都在 TS 里） */
async function importTs(rel) {
  const res = await esbuild.build({ entryPoints: [join(ROOT, rel)], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent', define: { 'import.meta.env': '{}' } });
  return import(`data:text/javascript;base64,${Buffer.from(res.outputFiles[0].text).toString('base64')}`);
}

/** 地标的经文有两种写法：「徒 9:3 扫罗行路……」和「「耶稣……」（太 2:1）」，拆成出处与经文 */
function splitScripture(raw) {
  const tail = raw.match(/^[「“]?(.*?)[」”]?（([^（）]+)）$/);
  if (tail) return { ref: tail[2], verse: tail[1] };
  const head = raw.match(/^(\S+ [\d:–,; -]*\d) (.+)$/);
  return head ? { ref: head[1], verse: head[2] } : { ref: '', verse: raw };
}

/** 寻到 App 探索页的三行货架（D-526）：只带货架上那几件的名字、一句话、小图和打开方式，几 KB */
function buildShelf(home) {
  const rows = (kind, map) =>
    home.shelves[kind].map((id) => {
      const r = home[kind].find((x) => x.id === id);
      return { name: r.nameZh, image: `/museum-thumbs/${kind}/${id}.webp`, ...map(r) };
    });
  return {
    version: 1,
    people: { total: home.people.length, items: rows('people', (p) => ({ sub: `${p.count} 件文物`, open: `person:${p.key}` })) },
    cards: { total: home.cards.length, items: rows('cards', (c) => ({ sub: c.note ?? c.cityNameZh, open: `card:${c.cityId}:${c.id}` })) },
    scenes: { total: home.scenes.length, items: rows('scenes', (s) => ({ sub: s.ref, open: `scene:${s.id}` })) },
  };
}

/** 博物馆首页三排货架与三个完整列表（D-524）：人物、考古、场景各一份轻量目录，小图在 /museum-thumbs */

// 整馆一期打标（D-599，规则全文见 docs/MUSEUM-EXHIBIT-STANDARD.md）：
// 时代站（七站）由卡片 eraPhases 首项派生；形态层由 category 派生；
// 开关 A（可给整体/站点/细节三层看法）= 建筑层；开关 B（成套回链）= 圣所器具层。
// 标签是导航用派生值，单卡覆写在 ERA_STATION_OVERRIDE 里改，不改档案原件。
const ERA_STATION_BY_PHASE = {
  flood_babel_horizon: 'patriarchs', patriarchal_ur_haran: 'patriarchs', shinar_early: 'patriarchs', salem_site: 'patriarchs', n_early: 'patriarchs',
  e_sojourn: 'exodus', e_exodus: 'exodus', red_sea_to_sinai: 'exodus', wilderness_tabernacle_camp: 'exodus', conquest_jordan_jericho: 'exodus', shiloh_tabernacle_judges: 'exodus',
  first_temple: 'kingdom', w_judah: 'kingdom', se_kings: 'kingdom', sc_kings: 'kingdom', e_kingdom: 'kingdom', n_assyria: 'kingdom', neo_assyrian_nineveh: 'kingdom', se_early: 'kingdom',
  neo_babylonian_empire: 'exile', n_babylon: 'exile', persian_cyrus_fall: 'exile', return_second_temple: 'exile', achaemenid_susa_persia: 'exile', sc_persian: 'exile',
  second_temple_herod: 'second_temple', hellenistic_hasmonean: 'second_temple', sc_hasmonean: 'second_temple', se_second_temple: 'second_temple', m_scrolls: 'second_temple',
  nativity_bethlehem: 'jesus', galilee_hidden_years: 'jesus', gospel_first_century: 'jesus', w_gospel: 'jesus', se_gospels: 'jesus', sc_roman: 'jesus',
  w_acts: 'church', w_early: 'church', paul_greece_corinth: 'church', paul_ephesus_asia: 'church', paul_voyage_and_rome: 'church', patmos_seven_churches: 'church',
  rc_nt: 'church', rc_second: 'church', rc_late: 'church', m_papyri: 'church', m_codices: 'church', m_print: 'church',
  byzantine_memorial: 'church', bh_byzantine: 'church', bh_constantine: 'church', bh_ethiopia: 'church', r_late: 'church', r_medieval: 'church', r_modern: 'church',
};
const ERA_STATION_OVERRIDE = {};
const LAYER_BY_CATEGORY = {
  temple: 'building', wall_gate: 'building', palace_quarter: 'building', water: 'building',
  sacred_vessel: 'vessel',
  inscription: 'artifact', manuscript: 'artifact', relief: 'artifact', small_find: 'artifact',
  site_outside: 'scene',
};
function eraStationOf(c) {
  if (ERA_STATION_OVERRIDE[c.id]) return ERA_STATION_OVERRIDE[c.id];
  for (const ph of c.eraPhases ?? []) {
    const s = ERA_STATION_BY_PHASE[ph];
    if (s) return s;
  }
  return 'church';
}
function layerOf(c) {
  return LAYER_BY_CATEGORY[c.category] ?? 'artifact';
}

async function buildHome(people, packs) {
  const cfg = readJson(join(ARCH_DIR, 'museumHome.json'));
  const { getPersonVariants } = await importTs('src/data/personAssets.ts');
  const { ALL_BIBLE_LANDMARKS } = await importTs('src/data/bibleAllRoutesData.ts');
  const NT = new Set(['matt', 'mark', 'luke', 'john', 'acts', 'rom', 'rev']);
  const named = new Set(people.flatMap((p) => p.cards.filter((c) => c.link === 'named').map((c) => c.cardId)));
  const whoBy = new Map();
  for (const p of people) for (const c of p.cards) whoBy.set(c.cardId, [...(whoBy.get(c.cardId) ?? []), p.nameZh]);
  const pick = (kind, ids, rows) =>
    ids.map((id) => {
      if (!rows.some((r) => r.id === id)) throw new Error(`museumHome.json：${kind} "${id}" 不存在`);
      return id;
    });
  const peopleRows = people.map((p) => {
    const [bookId, personKey] = p.keys[0].split(':');
    const looks = getPersonVariants(personKey).length ? getPersonVariants(personKey) : getPersonVariants(p.id);
    const portrait =
      cfg.portraits[p.id] ?? (looks.find((v) => v.lifeStage === 'prime') ?? looks.find((v) => v.lifeStage === 'elder') ?? looks[0])?.spriteUrl;
    return { id: p.id, nameZh: p.nameZh, key: p.keys[0], testament: NT.has(bookId) ? 'nt' : 'ot', count: p.cards.length, ...(portrait ? { portrait } : {}) };
  });
  const cardRows = packs.flatMap((pack) =>
    pack.cards.map((c) => ({
      id: c.id,
      cityId: pack.cityId,
      cityNameZh: pack.cityNameZh,
      nameZh: c.nameZh.replace(/（[^）]*）/g, ''),
      fullNameZh: c.nameZh,
      nameEn: c.nameEn,
      category: c.category,
      ...(named.has(c.id) ? { named: true } : {}),
      ...(c.leadIsPhoto || !c.imageUrl ? {} : { drawn: true }),
      ...(cfg.cardNotes[c.id] ? { note: cfg.cardNotes[c.id] } : {}),
      ...(whoBy.has(c.id) ? { who: whoBy.get(c.id).join('、') } : {}),
      refs: c.scriptureRefs.join('；'),
      image: c.imageUrl,
      eraStation: eraStationOf(c),
      layer: layerOf(c),
      ...(layerOf(c) === 'building' ? { viewA: true } : {}),
      ...(layerOf(c) === 'vessel' ? { setB: true } : {}),
    })),
  );
  const hasArt = (id) => existsSync(join(ROOT, 'public/banners/landmarks', `${id}.webp`));
  const sceneRows = ALL_BIBLE_LANDMARKS.filter((l) => hasArt(l.id) && !cfg.sceneExcluded.includes(l.id)).map((l) => ({
    id: l.id,
    nameZh: cfg.sceneTitles[l.id] ?? l.name,
    placeZh: l.name,
    eraId: l.eraIds[0],
    ...splitScripture(l.scriptureKey),
  }));
  return {
    shelves: { people: pick('人物', cfg.people, peopleRows), cards: pick('展品', cfg.cards, cardRows), scenes: pick('场景', cfg.scenes, sceneRows) },
    people: peopleRows,
    cards: cardRows,
    scenes: sceneRows,
  };
}

async function main() {
  const CITY_ORDER = [
    'jerusalem',
    'artifact_witness',
    'ur_shinar',
    'egypt_goshen',
    'ritual_traditions',
    'byzantine_holy_land',
    'sites_excavations',
    'rome_early_church',
    'seals_coins_finds',
    'near_east_records',
    'manuscripts_codices',
    'sinai_tabernacle',
    'jericho_shiloh',
    'babylon',
    'nineveh_susa',
    'bethlehem_nazareth',
    'capernaum',
    'athens_ephesus',
    'rome_patmos',
  ];
  const dossierFiles = readdirSync(ARCH_DIR)
    .filter((f) => f.endsWith('.dossier.json'))
    .sort((a, b) => {
      const idA = a.replace(/\.dossier\.json$/, '');
      const idB = b.replace(/\.dossier\.json$/, '');
      const idxA = CITY_ORDER.indexOf(idA);
      const idxB = CITY_ORDER.indexOf(idB);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return idA.localeCompare(idB);
    });

  const visuals = existsSync(VISUALS_PATH) ? readJson(VISUALS_PATH) : { cities: {}, cards: {} };
  // 没有作者的图（生成图、渲染图）的来源短记录：界面只要署名短语和依据一句话（O-70，D-579）；全文在 docs/art-records/museum-images-sources.json
  const imageSourceOf = (url) => {
    const s = visuals.imageSources?.[url];
    return s ? { creditZh: s.creditZh, basisZh: s.basisZh } : null;
  };
  const citySummaries = [];
  const expectedFiles = new Map();
  let totalCards = 0;

  for (const file of dossierFiles) {
    const dossier = readJson(join(ARCH_DIR, file));
    const cityId = dossier.cityId;
    const manifestPath = join(ROOT, dossier.frozenSourceManifest);
    const manifest = existsSync(manifestPath) ? readJson(manifestPath) : { sources: [] };
    const reviewPath = join(REVIEW_DIR, `${cityId}.review.json`);
    const reviewRaw = existsSync(reviewPath) ? readJson(reviewPath) : null;

    const sources = (manifest.sources ?? []).map((s) => ({
      id: s.id,
      title: s.title,
      authority: s.authority,
      url: Array.isArray(s.referenceUrls) && s.referenceUrls.length > 0 ? s.referenceUrls[0] : '',
      file: s.file,
      frozenDate: s.frozenDate,
      sha256Short: String(s.sha256 ?? '').slice(0, 12),
    }));

    const review = reviewRaw
      ? {
          verdict: reviewRaw.verdict,
          reviewDate: reviewRaw.reviewDate,
          reviewerRole: reviewRaw.reviewerRole,
          bundleSha256Short: String(reviewRaw.bundleSha256 ?? '').slice(0, 12),
        }
      : null;

    const eras = Object.entries(dossier.museumProfile?.eraOverviews ?? {}).map(([eraId, ov]) => ({
      id: eraId,
      titleZh: ov.titleZh,
      periodLabel: ov.periodLabel,
      summaryZh: ov.summaryZh,
      keyScriptures: ov.keyScriptures ?? [],
      certainty: ov.certainty,
    }));

    const cards = (dossier.museumProfile?.cards ?? []).map((c) => {
      const vis = visuals.cards?.[c.id];
      if (!vis) return c;
      const photos = vis.referencePhotos ?? [];
      // 没有贴切复原图的展品由第一张实物照片打头（D-521）
      const src = vis.imageUrl ? imageSourceOf(vis.imageUrl) : null;
      const lead = vis.imageUrl
        ? { imageUrl: vis.imageUrl, imageCaption: vis.imageCaption, ...(src ? { imageSource: src } : {}) }
        : photos[0]
          ? { imageUrl: photos[0].url, imageCaption: photos[0].captionZh, leadIsPhoto: true }
          : {};
      return { ...c, ...lead, ...(photos.length ? { referencePhotos: photos } : {}) };
    });
    const cityVis = visuals.cities?.[cityId];
    const certaintyCounts = { 考古确凿: 0, 主流拟定: 0, 两说并陈: 0 };
    for (const c of cards) {
      if (Object.prototype.hasOwnProperty.call(certaintyCounts, c.certainty)) {
        certaintyCounts[c.certainty]++;
      }
    }

    totalCards += cards.length;
    const packPath = `/data/packs/archaeology/${cityId}.json`;
    const centerLatLon = [Number(dossier.anchor?.lat ?? 0), Number(dossier.anchor?.lon ?? 0)];

    const cityPack = {
      schemaVersion: '1.0',
      cityId,
      cityNameZh: dossier.nameZh,
      cityNameEn: dossier.nameEn,
      ...(dossier.kind ? { kind: dossier.kind } : {}),
      tier: dossier.tier,
      decisionRef: dossier.decisionRef,
      centerLatLon,
      elevationM: dossier.anchor?.elevationM ?? null,
      climateZone: dossier.anchor?.climateZone ?? '',
      ...(cityVis
        ? {
            heroImageUrl: cityVis.heroImageUrl,
            heroImageCaption: cityVis.heroImageCaption,
            ...(imageSourceOf(cityVis.heroImageUrl) ? { heroImageSource: imageSourceOf(cityVis.heroImageUrl) } : {}),
          }
        : {}),
      summaryZh: dossier.museumProfile?.summaryZh ?? '',
      historicalArcSummary: dossier.museumProfile?.historicalArcSummary ?? '',
      review,
      sources,
      eras,
      cards,
      imageSizes: collectImageSizes([
        cityVis?.heroImageUrl,
        ...cards.flatMap((c) => [c.imageUrl, ...(c.referencePhotos ?? []).map((p) => p.url)]),
      ]),
    };

    expectedFiles.set(`${cityId}.json`, `${JSON.stringify(cityPack, null, 2)}\n`);

    citySummaries.push({
      cityId,
      cityNameZh: dossier.nameZh,
      cityNameEn: dossier.nameEn,
      tier: dossier.tier,
      decisionRef: dossier.decisionRef,
      cardCount: cards.length,
      certaintyCounts,
      frozenSourceCount: sources.length,
      reviewVerdict: review?.verdict ?? null,
      centerLatLon,
      ...(cityVis?.heroImageUrl ? { heroImageUrl: cityVis.heroImageUrl } : {}),
      packPath,
    });
  }

  // 文物与人物对应表（D-523）：补上展品名与图片，人物卡和展品页都只读这一个小包
  const packs = [...expectedFiles.values()].map((t) => JSON.parse(t));
  const cardById = new Map(
    packs.flatMap((pack) => pack.cards.map((c) => [`${pack.cityId}/${c.id}`, c])),
  );
  const { people } = readJson(join(ARCH_DIR, 'museumPeople.json'));
  expectedFiles.set(
    'people.json',
    `${JSON.stringify({
      people: people.map((p) => ({
        ...p,
        cards: p.cards.map((l) => {
          const c = cardById.get(`${l.cityId}/${l.cardId}`);
          if (!c) throw new Error(`museumPeople.json：${p.id} 指向不存在的展品 ${l.cityId}/${l.cardId}`);
          return { ...l, titleZh: c.nameZh, ...(c.imageUrl ? { imageUrl: c.imageUrl } : {}) };
        }),
      })),
    })}\n`,
  );

  const home = await buildHome(people, packs);
  expectedFiles.set('home.json', `${JSON.stringify(home)}\n`);
  expectedFiles.set('shelf.json', `${JSON.stringify(buildShelf(home))}\n`);

  const indexPayload = {
    version: 1,
    totalCards,
    cities: citySummaries,
  };
  expectedFiles.set('index.json', `${JSON.stringify(indexPayload, null, 2)}\n`);

  const workerHalls = [
    '// 由 scripts/gen-museum-packs.mjs 生成（npm run museum:pack），与 public/data/packs/archaeology/index.json 同源；不要手改。',
    'export const MUSEUM_CITY_META = {',
    ...citySummaries.map((c) => `  ${JSON.stringify(c.cityId)}: ${JSON.stringify({ zh: c.cityNameZh, en: c.cityNameEn })},`),
    '};',
    '',
  ].join('\n');

  if (CHECK_ONLY) {
    const diffs = [];
    if (!existsSync(WORKER_HALLS_PATH) || readFileSync(WORKER_HALLS_PATH, 'utf8') !== workerHalls) {
      diffs.push('worker/museum-halls.generated.js');
    }
    for (const [name, content] of expectedFiles.entries()) {
      const target = join(OUT_DIR, name);
      if (!existsSync(target) || readFileSync(target, 'utf8') !== content) {
        diffs.push(`public/data/packs/archaeology/${name}`);
      }
    }
    if (diffs.length > 0) {
      console.error(`[museum:pack --check] 发现未同步微包，请先运行 npm run museum:pack：\n - ${diffs.join('\n - ')}`);
      process.exit(1);
    }
    console.log(`[museum:pack --check] 通过（${citySummaries.length} 座展馆，共 ${totalCards} 件展品卡同步无误）`);
    return;
  }

  mkdirSync(OUT_DIR, { recursive: true });
  for (const [name, content] of expectedFiles.entries()) {
    writeFileSync(join(OUT_DIR, name), content, 'utf8');
  }
  writeFileSync(WORKER_HALLS_PATH, workerHalls, 'utf8');
  console.log(`[museum:pack] 已生成 ${expectedFiles.size} 个静态包（${citySummaries.length} 座展馆，${totalCards} 件展品卡）`);
}

await main();
