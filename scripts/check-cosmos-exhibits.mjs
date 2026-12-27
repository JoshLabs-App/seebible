#!/usr/bin/env node
/**
 * 宇宙天文馆图集记录门禁（check:cosmos，事项 243 · T4）。只用 node 自带模块。
 *
 * 检查 public/data/packs/cosmos/exhibits.json：
 *   - 顶层：schemaVersion、items 非空（realTextures 总开关在 textures.json）；
 *   - 每条 published：署名原文、授权在白名单（CC BY 4.0 / NASA）、发布页域名在白名单、类型三值之内、
 *     第三方旗标为 false、三个图片地址都以 https://dl.askbible.me/seebible/cosmos/ 开头、
 *     中英标题与各三条讲解齐全、checkedOn 存在；
 *   - 每条 hold：必须写 holdReason，不得出现在已发布列表里（published 数组或 status 为 published 的重名）。
 *   - id 不重复；latest 必须与发布日期（2025-12-25 以后）一致。
 *
 * 事项 243 · T23a 起同时检查 public/data/packs/cosmos/textures.json（太空段贴图与全天星图）：
 *   - 顶层：schemaVersion、items 非空；id 不重复；status 只能是 published 或 hold（hold 要 holdReason）；
 *   - 每条 published：署名（credit）非空；授权在白名单（CC BY 4.0 / NASA）且带页面原句 quote 与链接；来源页域名在白名单
 *     （nasa.gov、solarsystemscope.com）；类别 texture / sky；label 只能是「合成纹理」或「实拍拼图」；中英标题、中英说明、
 *     中英改动说明、投影、坐标说明、checkedOn 齐全；来源原图记录（文件名、字节、sha256）；
 *   - files：至少 1k 和 2k（sky 必须 1k、2k、4k）；每档地址在 https://dl.askbible.me/seebible/cosmos/ 下，
 *     路径是 tex/（texture）或 sky/（sky），文件名为 {名字}-{档}.{sha256 前 8 位}.webp 且与该档 sha256 一致；
 *     宽、高、字节数为正整数；sha256 为 64 位十六进制；q 为数字或 "lossless"。
 * 事项 243 · T7 起同时检查「图片与数据来源」页的数据（public/data/packs/cosmos/sources.json + 页面的生成函数）：
 *   - sources.json：每组有中英标题与类型、每行有中英名、署名原文、checkedOn；有授权的写授权名与 https 链接；
 *     写了 pending 的会在页面上显示「待核」；必有的静态组都在（地球白天面、海深与地形、夜面灯光、在线地图影像、近邻恒星、坐标出处），
 *     必有的行都在（EOX、Terrarium、NASA 黑色弹珠、Esri、HYG、ρ 云距离）；HYG 行的下载文件存在且是 271 行；
 *   - 用页面同一个生成函数（src/data/cosmos/cosmosSources.ts）跑一遍：exhibits.json 与 textures.json 的每条 published
 *     记录都出现在来源页数据里，署名原文、授权名一字不差，hold 的不出现。
 * 选项：
 *   --sources-file <path> 检查另一个来源页静态数据（做坏样例验证用，不提交）
 *   --file <path>        检查另一个图集记录文件（做坏样例验证用，不提交）
 *   --tex-file <path>    检查另一个贴图清单（做坏样例验证用，不提交）
 *   --online             逐个 HEAD：图集条目的三个图片地址要 200；贴图清单每个文件要 200 且 content-length 等于记录的字节数
 */
import { existsSync, readFileSync } from 'node:fs';
import esbuild from 'esbuild';
import https from 'node:https';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const fileArg = argv.indexOf('--file') >= 0 ? argv[argv.indexOf('--file') + 1] : null;
const FILE = fileArg || join(ROOT, 'public/data/packs/cosmos/exhibits.json');
const ONLINE = argv.includes('--online');
const texArg = argv.indexOf('--tex-file') >= 0 ? argv[argv.indexOf('--tex-file') + 1] : null;
const TEX_FILE = texArg || join(ROOT, 'public/data/packs/cosmos/textures.json');

const srcArg = argv.indexOf('--sources-file') >= 0 ? argv[argv.indexOf('--sources-file') + 1] : null;
const SOURCES_FILE = srcArg || join(ROOT, 'public/data/packs/cosmos/sources.json');

const IMG_PREFIX = 'https://dl.askbible.me/seebible/cosmos/';
const LICENSES = new Set(['CC BY 4.0', 'NASA']);
const HOSTS = ['nasa.gov', 'esawebb.org', 'esahubble.org', 'esa.int', 'eso.org', 'chandra.harvard.edu', 'webbtelescope.org', 'hubblesite.org'];
const TYPES = new Set(['实拍', '合成', '构想']);
const CATEGORIES = new Set(['星云', '星系', '深空']);
const TEX_HOSTS = ['nasa.gov', 'solarsystemscope.com'];
const TEX_LABELS = new Set(['合成纹理', '实拍拼图']);
const TEX_CATEGORIES = new Set(['texture', 'sky']);
const TIERS = new Set(['1k', '2k', '4k']);
const LATEST_FROM = '2025-12-25';

let sourceRowCount = 0;
const fails = [];
const fail = (id, msg) => fails.push(`${id}: ${msg}`);
const str = (v) => typeof v === 'string' && v.trim().length > 0;

function hostOk(url, hosts = HOSTS) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:') return false;
    return hosts.some((h) => u.hostname === h || u.hostname.endsWith('.' + h));
  } catch {
    return false;
  }
}

let doc;
try {
  doc = JSON.parse(readFileSync(FILE, 'utf8'));
} catch (e) {
  console.error(`check:cosmos 失败：读不到 ${FILE}（${e.message}）`);
  process.exit(1);
}

if (!Number.isInteger(doc.schemaVersion)) fail('顶层', 'schemaVersion 缺失');
if ('realTextures' in doc) fail('顶层', 'realTextures 总开关已挪到 textures.json，这里不再放（T3）');
if (!Array.isArray(doc.items) || !doc.items.length) fail('顶层', 'items 为空');
const items = Array.isArray(doc.items) ? doc.items : [];

const seen = new Set();
let published = 0;
let hold = 0;
for (const it of items) {
  const id = it?.id || '(无 id)';
  if (!str(it?.id)) fail(id, '缺 id');
  if (seen.has(it?.id)) fail(id, 'id 重复');
  seen.add(it?.id);
  if (it.status !== 'published' && it.status !== 'hold') {
    fail(id, `status 只能是 published 或 hold（现为 ${JSON.stringify(it.status)}）`);
    continue;
  }
  if (it.status === 'hold') {
    hold++;
    if (!str(it.holdReason)) fail(id, 'hold 必须写 holdReason');
    continue;
  }
  published++;
  if (!str(it.credit)) fail(id, '署名原文（credit）为空');
  if (!LICENSES.has(it.license?.name)) fail(id, `授权不在白名单：${JSON.stringify(it.license?.name)}`);
  if (!str(it.license?.url)) fail(id, '授权链接为空');
  if (!str(it.pageUrl) || !hostOk(it.pageUrl)) fail(id, `发布页域名不在白名单：${it.pageUrl}`);
  if (!TYPES.has(it.type)) fail(id, `类型必须是 实拍 / 合成 / 构想：${JSON.stringify(it.type)}`);
  if (!CATEGORIES.has(it.category)) fail(id, `类别必须是 星云 / 星系 / 深空：${JSON.stringify(it.category)}`);
  if (it.thirdParty !== false) fail(id, '第三方旗标必须为 false（含第三方的不得上线）');
  for (const k of ['thumb', 'screen', 'tiles']) {
    const u = it.images?.[k];
    if (!str(u) || !u.startsWith(IMG_PREFIX)) fail(id, `图片地址 images.${k} 必须以 ${IMG_PREFIX} 开头：${u}`);
  }
  if (!str(it.title?.zh) || !str(it.title?.en)) fail(id, '中英标题不全');
  for (const lang of ['zh', 'en']) {
    const f = it.facts?.[lang];
    if (!Array.isArray(f) || f.length !== 3 || !f.every(str)) fail(id, `讲解 facts.${lang} 必须正好 3 条且非空`);
  }
  if (!str(it.checkedOn)) fail(id, '缺 checkedOn（查看日期）');
  if (!str(it.releaseDate)) fail(id, '缺发布日期');
  else if (Boolean(it.latest) !== (it.releaseDate > LATEST_FROM)) fail(id, `latest 与发布日期不符（发布 ${it.releaseDate}，latest=${it.latest}）`);
  if (!it.processing || !str(it.processing.zh) || !str(it.processing.en)) fail(id, '缺 processing 说明（颜色怎么来的）');
  if (!it.edits || !str(it.edits.zh) || !str(it.edits.en)) fail(id, '缺改动说明 edits');
  // 路线字段 journey（T6，可选）：宇宙之旅里这张照片对应的层级与起止层级，数值在 1 到 6 之间、from < to、level 落在两者之间
  if (it.journey !== undefined) {
    const j = it.journey;
    const num = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 1 && v <= 6;
    if (!j || typeof j !== 'object' || !num(j.level) || !num(j.from) || !num(j.to)) fail(id, `journey 必须是 {level, from, to}，三个数都在 1 到 6 之间：${JSON.stringify(j)}`);
    else if (!(j.from < j.to) || j.level < j.from || j.level > j.to) fail(id, `journey 起止顺序不对（需要 from < to，且 from ≤ level ≤ to）：${JSON.stringify(j)}`);
  }
}
// hold 不得混进已发布列表
if (Array.isArray(doc.published)) {
  for (const pid of doc.published) {
    const it = items.find((x) => x.id === pid);
    if (!it || it.status !== 'published') fail(String(pid), '出现在 published 列表里但记录不是 published');
  }
}

// ---- 贴图与星图清单（textures.json） ----
let texDoc = null;
let texItems = [];
let texPublished = 0;
try {
  texDoc = JSON.parse(readFileSync(TEX_FILE, 'utf8'));
} catch (e) {
  fail('textures.json', `读不到 ${TEX_FILE}（${e.message}）`);
}
if (texDoc) {
  if (!Number.isInteger(texDoc.schemaVersion)) fail('textures 顶层', 'schemaVersion 缺失');
  if (texDoc.realTextures !== true) fail('textures 顶层', 'realTextures 总开关必须为 true（出问题改成 false 即退回程序画法）');
  if (!Array.isArray(texDoc.items) || !texDoc.items.length) fail('textures 顶层', 'items 为空');
  texItems = Array.isArray(texDoc.items) ? texDoc.items : [];
  const tseen = new Set();
  const bi = (v) => Number.isInteger(v) && v > 0;
  for (const it of texItems) {
    const id = `textures:${it?.id || '(无 id)'}`;
    if (!str(it?.id)) fail(id, '缺 id');
    if (tseen.has(it?.id)) fail(id, 'id 重复');
    tseen.add(it?.id);
    if (it.status !== 'published' && it.status !== 'hold') { fail(id, `status 只能是 published 或 hold（现为 ${JSON.stringify(it.status)}）`); continue; }
    if (it.status === 'hold') { if (!str(it.holdReason)) fail(id, 'hold 必须写 holdReason'); continue; }
    texPublished++;
    if (!str(it.credit)) fail(id, '署名（credit）为空');
    if (!LICENSES.has(it.license?.name)) fail(id, `授权不在白名单：${JSON.stringify(it.license?.name)}`);
    if (!str(it.license?.url)) fail(id, '授权链接为空');
    if (!str(it.license?.quote)) fail(id, '缺授权页面原句（license.quote）');
    if (!str(it.pageUrl) || !hostOk(it.pageUrl, TEX_HOSTS)) fail(id, `来源页域名不在白名单：${it.pageUrl}`);
    if (!TEX_CATEGORIES.has(it.category)) fail(id, `类别必须是 texture / sky：${JSON.stringify(it.category)}`);
    if (!TEX_LABELS.has(it.label)) fail(id, `label 必须是 合成纹理 / 实拍拼图：${JSON.stringify(it.label)}`);
    if (!str(it.title?.zh) || !str(it.title?.en)) fail(id, '中英标题不全');
    if (!str(it.note?.zh) || !str(it.note?.en)) fail(id, '中英说明（note）不全');
    if (!str(it.edits?.zh) || !str(it.edits?.en)) fail(id, '缺改动说明 edits（中英）');
    if (!str(it.projection)) fail(id, '缺投影说明');
    if (!str(it.coordinates?.zh) || !str(it.coordinates?.en)) fail(id, '缺坐标说明 coordinates（中英）');
    if (!str(it.checkedOn)) fail(id, '缺 checkedOn（查看日期）');
    const sf = it.source;
    if (!str(sf?.file) || !str(sf?.url) || !bi(sf?.bytes) || !/^[0-9a-f]{64}$/.test(sf?.sha256 || '')) fail(id, '来源原图记录（source.file/url/bytes/sha256）不全');
    const files = it.files && typeof it.files === 'object' ? it.files : {};
    const need = it.category === 'sky' ? ['1k', '2k', '4k'] : ['1k', '2k'];
    for (const t of need) if (!files[t]) fail(id, `缺 ${t} 档文件`);
    for (const [tier, f] of Object.entries(files)) {
      const fid = `${id}/${tier}`;
      if (!TIERS.has(tier)) { fail(fid, '档位只能是 1k / 2k / 4k'); continue; }
      const u = f?.url;
      if (!str(u) || !u.startsWith(IMG_PREFIX)) { fail(fid, `地址必须以 ${IMG_PREFIX} 开头：${u}`); continue; }
      const dir = it.category === 'sky' ? 'sky' : 'tex';
      const m = u.slice(IMG_PREFIX.length).match(/^(tex|sky)\/([a-z0-9-]+)-(1k|2k|4k)\.([0-9a-f]{8})\.webp$/);
      if (!m) fail(fid, `地址格式应为 ${dir}/{名字}-{档}.{哈希8位}.webp：${u}`);
      else {
        if (m[1] !== dir) fail(fid, `类别 ${it.category} 的文件应放在 ${dir}/ 下：${u}`);
        if (m[3] !== tier) fail(fid, `地址里的档位 ${m[3]} 与字段 ${tier} 不符`);
        if (!/^[0-9a-f]{64}$/.test(f.sha256 || '')) fail(fid, 'sha256 必须是 64 位十六进制');
        else if (f.sha256.slice(0, 8) !== m[4]) fail(fid, `地址里的哈希 ${m[4]} 与 sha256 前 8 位不符`);
      }
      if (!bi(f.width) || !bi(f.height)) fail(fid, '宽高必须是正整数');
      if (!bi(f.bytes)) fail(fid, '字节数必须是正整数');
      if (!(typeof f.q === 'number' || f.q === 'lossless')) fail(fid, `q 必须是数字或 "lossless"：${JSON.stringify(f.q)}`);
    }
  }
}

async function head(url, withSize = false) {
  return new Promise((resolve) => {
    const u = new URL(url);
    const req = https.request({ method: 'HEAD', hostname: u.hostname, path: u.pathname + u.search, timeout: 30_000, headers: { 'Cache-Control': 'no-cache' } }, (res) => {
      res.resume();
      resolve(withSize ? { status: res.statusCode || 0, size: Number(res.headers['content-length'] || -1) } : res.statusCode || 0);
    });
    req.on('timeout', () => req.destroy());
    req.on('error', () => resolve(withSize ? { status: 0, size: -1 } : 0));
    req.end();
  });
}


// ---------- 「图片与数据来源」页（T7） ----------
{
  let sources = null;
  try {
    sources = JSON.parse(readFileSync(SOURCES_FILE, 'utf8'));
  } catch (e) {
    fail('sources', `读不到 ${SOURCES_FILE}（${e.message}）`);
  }
  if (sources) {
    const bil = (v) => v && str(v.zh) && str(v.en);
    const KINDS = new Set(['photo', 'synthetic', 'schematic', 'artist']);
    if (!Number.isInteger(sources.schemaVersion)) fail('sources', 'schemaVersion 缺失');
    if (!bil(sources.disclaimer) || !sources.disclaimer.zh.includes('没有得到它们的背书') || !/not endorsed/.test(sources.disclaimer.en)) {
      fail('sources', '不背书声明缺失或不是约定的中英文句子');
    }
    const groups = Array.isArray(sources.groups) ? sources.groups : [];
    const rowIds = new Set();
    for (const g of groups) {
      if (!str(g.id) || !bil(g.title)) fail(`sources:${g.id}`, '组缺 id 或中英标题');
      if (!KINDS.has(g.kind)) fail(`sources:${g.id}`, `类型 ${g.kind} 不在四个值之内`);
      if (!Array.isArray(g.rows) || !g.rows.length) fail(`sources:${g.id}`, '没有行');
      for (const r of g.rows || []) {
        const id = `sources:${g.id}/${r.id}`;
        if (rowIds.has(r.id)) fail(id, 'id 重复');
        rowIds.add(r.id);
        if (!bil(r.name)) fail(id, '缺中英名');
        if (!str(r.credit)) fail(id, '署名原文为空');
        if (!str(r.checkedOn)) fail(id, '缺 checkedOn');
        if (r.license) {
          if (!str(r.license.name) || !/^https:\/\//.test(r.license.url || '')) fail(id, '授权要有名称和 https 链接');
        }
        if (r.pageUrl && !/^https:\/\//.test(r.pageUrl)) fail(id, 'pageUrl 要是 https');
        if (r.edits && !bil(r.edits)) fail(id, 'edits 要中英成对');
        if (r.pending && !bil(r.pending)) fail(id, 'pending 要中英成对');
        if (r.use && !bil(r.use)) fail(id, 'use 要中英成对');
        if (r.creditNote && !bil(r.creditNote)) fail(id, 'creditNote 要中英成对');
        if (!r.license && !r.pending && !r.pageUrl && !/本应用|通行约数|commonly quoted|Wikipedia/i.test(r.credit + (r.publisher || ''))) {
          fail(id, '既没有授权、也没有页面链接、也没标「待核」（pending）');
        }
      }
    }
    const needGroups = ['earth-day', 'terrain', 'earth-night', 'map-imagery', 'near-stars', 'coordinates'];
    for (const id of needGroups) if (!groups.some((g) => g.id === id)) fail('sources', `缺必有的组 ${id}`);
    const needRows = ['eox-s2cloudless-2024', 'terrarium', 'nasa-black-marble-2016', 'esri-world-imagery', 'hyg-v41', 'rho-oph-distance'];
    for (const id of needRows) if (!rowIds.has(id)) fail('sources', `缺必有的行 ${id}`);
    const all = groups.flatMap((g) => g.rows || []);
    const eox = all.find((r) => r.id === 'eox-s2cloudless-2024');
    if (eox && (!/CC BY-NC-SA 4\.0/.test(eox.license?.name || '') || !eox.credit.includes('Contains modified Copernicus Sentinel data 2024'))) {
      fail('sources:eox', 'EOX 行要写 CC BY-NC-SA 4.0 与官方署名原文');
    }
    const hyg = all.find((r) => r.id === 'hyg-v41');
    if (hyg) {
      if (hyg.license?.name !== 'CC BY-SA 4.0') fail('sources:hyg', 'HYG 授权要写 CC BY-SA 4.0');
      const dl = hyg.download?.path;
      const file = dl ? join(ROOT, 'public', dl) : null;
      if (!file || !existsSync(file)) fail('sources:hyg', `没有给出线上数据文件，或文件不存在：${dl}`);
      else {
        const rows = readFileSync(file, 'utf8').split('\n').filter((l) => l && !l.startsWith('#'));
        if (rows.length !== 272) fail('sources:hyg', `CSV 应有表头加 271 行，实际 ${rows.length}`);
      }
    }
    const rho = all.find((r) => r.id === 'rho-oph-distance');
    if (rho) {
      const text = `${rho.credit} ${rho.creditNote?.zh || ''} ${rho.edits?.zh || ''}`;
      if (!/Bontemps/.test(text) || !/390/.test(text) || !/460/.test(rho.name?.zh || '')) fail('sources:rho', 'ρ 云距离行要写出处（Bontemps 等）并同时写 460 与 390 光年');
    }

    // 用页面同一个生成函数跑一遍：每条 published 都出现，署名与授权原样
    try {
      const r = await esbuild.build({
        entryPoints: [join(ROOT, 'src/data/cosmos/cosmosSources.ts')],
        bundle: true,
        write: false,
        format: 'esm',
        platform: 'neutral',
        target: 'es2022',
        logLevel: 'silent',
        define: { 'import.meta.env': '{}' },
      });
      const mod = await import(`data:text/javascript;base64,${Buffer.from(r.outputFiles[0].text).toString('base64')}`);
      const built = mod.buildSourceGroups(sources, items, texItems);
      const byId = new Map(built.flatMap((g) => g.rows.map((row) => [row.id, row])));
      for (const it of items.filter((x) => x.status === 'published')) {
        const row = byId.get(it.id);
        if (!row) fail(`sources:gallery/${it.id}`, '这条 published 图集记录没有出现在来源页数据里');
        else if (row.credit !== it.credit || row.license?.name !== it.license?.name) fail(`sources:gallery/${it.id}`, '来源页的署名或授权与记录不一致');
      }
      for (const it of texItems.filter((x) => x.status === 'published')) {
        const row = byId.get(it.id);
        if (!row) fail(`sources:textures/${it.id}`, '这条 published 贴图记录没有出现在来源页数据里');
        else if (row.credit !== it.credit || row.license?.name !== it.license?.name) fail(`sources:textures/${it.id}`, '来源页的署名或授权与记录不一致');
      }
      for (const it of [...items, ...texItems].filter((x) => x.status !== 'published')) {
        if (byId.has(it.id) && !all.some((a) => a.id === it.id)) fail(`sources:${it.id}`, 'hold 的记录不该出现在来源页');
      }
      const ids = built.flatMap((g) => g.rows.map((row) => row.id));
      if (new Set(ids).size !== ids.length) fail('sources', '合成后的行 id 有重复（图集、贴图、静态行重名）');
      sourceRowCount = ids.length;
    } catch (e) {
      fail('sources', `来源页生成函数跑不起来：${e.message}`);
    }
  }
}

if (ONLINE) {
  let n = 0;
  for (const it of items.filter((x) => x.status === 'published')) {
    for (const k of ['thumb', 'screen', 'tiles']) {
      const u = it.images?.[k];
      if (!str(u)) continue;
      let code = await head(u);
      if (code !== 200) code = await head(u);
      n++;
      if (code !== 200) fail(it.id, `HEAD ${k} 返回 ${code}：${u}`);
    }
  }
  console.log(`check:cosmos --online：HEAD ${n} 个图集地址`);
  let tn = 0;
  for (const it of texItems.filter((x) => x.status === 'published')) {
    for (const [tier, f] of Object.entries(it.files || {})) {
      if (!str(f?.url)) continue;
      let r = await head(f.url, true);
      if (r.status !== 200) r = await head(f.url, true);
      tn++;
      if (r.status !== 200) fail(`textures:${it.id}/${tier}`, `HEAD 返回 ${r.status}：${f.url}`);
      else if (r.size !== f.bytes) fail(`textures:${it.id}/${tier}`, `线上大小 ${r.size} 与记录 ${f.bytes} 不符`);
    }
  }
  console.log(`check:cosmos --online：HEAD ${tn} 个贴图/星图文件（含大小比对）`);
}

if (fails.length) {
  console.error(`check:cosmos 失败（${fails.length} 项）：`);
  for (const f of fails) console.error('  - ' + f);
  process.exit(1);
}
console.log(`check:cosmos 通过：图集 ${items.length} 条记录（published ${published}，hold ${hold}）；贴图清单 ${texItems.length} 条（published ${texPublished}）；来源页共 ${sourceRowCount} 行`);
