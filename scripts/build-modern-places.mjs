// 生成地名搜索用的「现代地名」小数据包 public/data/modern-places.json（地名搜索面板打开时才下载）。
// 来源：GeoNames cities15000（城市、人口、坐标，CC BY 4.0）+ Wikidata（国家与城市的简体中文名，CC0）。
// 用法：node scripts/build-modern-places.mjs [cities15000.txt 路径]（不给路径就自动下载到系统临时目录）
// 每行：[经度, 纬度, 中文名, 英文名, 所属国家中文名, 缩放级]，国家在前，城市按人口从大到小。
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const UA = 'seebible-modern-places-builder/1.0';
const OUT = new URL('../public/data/modern-places.json', import.meta.url);

/** 圣经核心区（黎凡特、埃及、小亚细亚、两河、希腊）收 1.5 万人以上；地中海—近东大框收 10 万以上；其余世界收 50 万以上 */
const CORE = { w: 24, e: 52, s: 24, n: 42 };
const NEAR = { w: -12, e: 65, s: 5, n: 55 };
const inBox = (b, lon, lat) => lon >= b.w && lon <= b.e && lat >= b.s && lat <= b.n;
const keepCity = (lon, lat, pop) =>
  inBox(CORE, lon, lat) ? pop >= 15000 : inBox(NEAR, lon, lat) ? pop >= 100000 : pop >= 500000;
const zoomFor = (pop) => (pop >= 1_000_000 ? 10 : pop >= 100_000 ? 11 : 12);

async function sparql(query) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch('https://query.wikidata.org/sparql', {
      method: 'POST',
      headers: { Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
      body: 'query=' + encodeURIComponent(query),
    });
    if (r.ok) return (await r.json()).results.bindings;
    console.warn(`[modern-places] Wikidata ${r.status}，重试 ${i + 1}`);
    await new Promise((res) => setTimeout(res, 4000 * (i + 1)));
  }
  throw new Error('Wikidata 查询失败');
}

/**
 * 繁→简逐字表：从同一条目的繁体名 / 简体名（等长）成对学出来，只用于只有「zh」标签（多为繁体）的条目。
 * 防误改：同一繁体字必须始终对应同一简体字、至少出现 2 次，且该字从未出现在任何简体名里（出现过说明它本身就是简体字）。
 */
const pairVotes = new Map();
const simpChars = new Set();
function learnPair(b) {
  const simp = b.zhs?.value || b.zhcn?.value || b.zhsg?.value;
  if (simp) for (const ch of simp) simpChars.add(ch);
  const trad = b.zht?.value || b.zhtw?.value;
  if (!simp || !trad || simp.length !== trad.length) return;
  for (let i = 0; i < simp.length; i++) {
    if (simp[i] === trad[i]) continue;
    const m = pairVotes.get(trad[i]) ?? new Map();
    m.set(simp[i], (m.get(simp[i]) ?? 0) + 1);
    pairVotes.set(trad[i], m);
  }
}
let t2s = null;
/** 地名音译常用繁体字的固定对照（学出来的表覆盖不到时兜底） */
const T2S_FIXED = '維维納纳亞亚爾尔薩萨蘭兰羅罗貝贝圖图達达區区島岛灣湾頓顿華华東东門门長长馬马齊齐蘇苏義义倫伦舊旧聖圣灣湾龍龙鎮镇縣县州州莊庄嶺岭濱滨陽阳莫莫頭头爾尔麗丽諾诺薩萨塔塔瓦瓦麥麦烏乌爾尔儂侬紐纽卡卡奧奥維维興兴豐丰寧宁劉刘陳陈蘿萝韋韦斯斯';
function buildT2s() {
  t2s = new Map();
  for (let i = 0; i + 1 < T2S_FIXED.length; i += 2) if (T2S_FIXED[i] !== T2S_FIXED[i + 1]) t2s.set(T2S_FIXED[i], T2S_FIXED[i + 1]);
  for (const [trad, votes] of pairVotes) {
    if (simpChars.has(trad) || votes.size !== 1) continue;
    const [[simp, n]] = [...votes];
    if (n >= 2) t2s.set(trad, simp);
  }
}
const toSimp = (s) => [...s].map((ch) => t2s.get(ch) ?? ch).join('');
/** 返回 [名字, 是否需要繁转简] */
const zhOf = (b) => {
  learnPair(b);
  const simp = b.zhs?.value || b.zhcn?.value || b.zhsg?.value;
  return simp ? [simp, false] : [b.zh?.value || '', true];
};
const finishZh = ([name, needConvert]) => (needConvert ? toSimp(name) : name);
const ZH_LABELS = `
  OPTIONAL { ?item rdfs:label ?zhs FILTER(lang(?zhs)="zh-hans") }
  OPTIONAL { ?item rdfs:label ?zhcn FILTER(lang(?zhcn)="zh-cn") }
  OPTIONAL { ?item rdfs:label ?zhsg FILTER(lang(?zhsg)="zh-sg") }
  OPTIONAL { ?item rdfs:label ?zht FILTER(lang(?zht)="zh-hant") }
  OPTIONAL { ?item rdfs:label ?zhtw FILTER(lang(?zhtw)="zh-tw") }
  OPTIONAL { ?item rdfs:label ?zh FILTER(lang(?zh)="zh") }`;

function loadCities(path) {
  if (!path) {
    const dir = tmpdir();
    path = join(dir, 'cities15000.txt');
    if (!existsSync(path)) {
      const zip = join(dir, 'cities15000.zip');
      execFileSync('curl', ['-sSfo', zip, 'https://download.geonames.org/export/dump/cities15000.zip']);
      execFileSync('unzip', ['-oq', zip, '-d', dir]);
    }
  }
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const f = line.split('\t');
      return { gid: f[0], en: f[2] || f[1], lat: +f[4], lon: +f[5], cc: f[8], pop: +f[14] };
    })
    .filter((c) => c.pop > 0 && keepCity(c.lon, c.lat, c.pop))
    .sort((a, b) => b.pop - a.pop);
}

const round = (n) => Math.round(n * 1000) / 1000;

async function main() {
  const cities = loadCities(process.argv[2]);
  console.log(`[modern-places] 城市 ${cities.length} 个`);

  const countryRows = await sparql(`SELECT ?item ?iso ?coord ?en ?zhs ?zhcn ?zhsg ?zht ?zhtw ?zh WHERE {
  ?item wdt:P297 ?iso; wdt:P31 wd:Q6256; wdt:P625 ?coord.
  OPTIONAL { ?item rdfs:label ?en FILTER(lang(?en)="en") }${ZH_LABELS}
}`);
  const countryZh = new Map();
  const countries = [];
  for (const b of countryRows) {
    const iso = b.iso.value;
    if (countryZh.has(iso)) continue;
    const zh = zhOf(b);
    countryZh.set(iso, zh);
    const m = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(b.coord.value);
    if (m) countries.push([round(+m[1]), round(+m[2]), zh, b.en?.value || '', '', 5]);
  }
  // Wikidata 未把巴勒斯坦标为 Q6256，手补
  if (!countryZh.has('PS')) {
    countryZh.set('PS', ['巴勒斯坦', false]);
    countries.push([35.233, 31.95, '巴勒斯坦', 'Palestine', '', 6]);
  }
  console.log(`[modern-places] 国家 ${countries.length} 个`);

  const cityZh = new Map();
  for (let i = 0; i < cities.length; i += 400) {
    const ids = cities.slice(i, i + 400).map((c) => `"${c.gid}"`).join(' ');
    const rows = await sparql(`SELECT ?gid ?zhs ?zhcn ?zhsg ?zht ?zhtw ?zh WHERE {
  VALUES ?gid { ${ids} } ?item wdt:P1566 ?gid.${ZH_LABELS}
}`);
    for (const b of rows) {
      const zh = zhOf(b);
      const prev = cityZh.get(b.gid.value);
      if (!prev || (prev[1] && !zh[1]) || (!prev[0] && zh[0])) cityZh.set(b.gid.value, zh);
    }
    process.stdout.write(`\r[modern-places] 中文名 ${Math.min(i + 400, cities.length)}/${cities.length}`);
  }
  console.log('');

  buildT2s();
  console.log(`[modern-places] 繁→简逐字表 ${t2s.size} 字`);
  for (const r of countries) r[2] = finishZh(r[2]);
  const countryName = new Map([...countryZh].map(([k, v]) => [k, finishZh(v)]));
  const rows = [
    ...countries,
    ...cities.map((c) => [round(c.lon), round(c.lat), finishZh(cityZh.get(c.gid) ?? ['', false]), c.en, countryName.get(c.cc) || '', zoomFor(c.pop)]),
  ];
  writeFileSync(OUT, JSON.stringify({ v: 1, src: 'GeoNames CC BY 4.0 + Wikidata CC0', p: rows }));
  const withZh = rows.filter((r) => r[2]).length;
  console.log(`[modern-places] 写出 ${rows.length} 行（有中文名 ${withZh}）→ public/data/modern-places.json`);
}

await main();
