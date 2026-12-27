#!/usr/bin/env node
/**
 * 人物中文名回填表生成器（一次性联网，产物入库，日常构建不联网）
 *
 * 做法：TIPNR 给了每个人的原文编号（Strong 号）和出场经节；信望爱站的和合本带原文编号标注
 * （形如「雅各<WH03290>」）。在这个人出场的经节里找到他的编号，取编号前面的那个中文词，
 * 就是和合本对这个人的译名。取前几处出场各查一次，多数一致才采用。
 *
 * 用法：
 *   TIPNR_PATH=.../people-index.json node scripts/build-person-zh-names.mjs
 * 产物：scripts/data/person-zh-names.json（tipnrId -> 中文名），由 build-canonical-persons.mjs 读取。
 * 章节原文缓存在 FHL_CACHE_DIR（默认系统临时目录），可随时删除重取。
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = process.cwd();
const TIPNR_PATH =
  process.env.TIPNR_PATH ||
  path.resolve(ROOT, '../01圣经游戏/docs/bible-library-2026-11-17/people-index.json');
const CACHE_DIR = process.env.FHL_CACHE_DIR || path.join(os.tmpdir(), 'seebible-fhl-unv-strong');
const OUT_PATH = path.join(ROOT, 'scripts/data/person-zh-names.json');
const REFS_PER_PERSON = 4;

/** TIPNR 书卷前缀 -> 信望爱站简体书卷简称 */
const BOOK_ZH = {
  Gen: '创', Exo: '出', Lev: '利', Num: '民', Deu: '申', Jos: '书', Jdg: '士', Rut: '得',
  '1Sa': '撒上', '2Sa': '撒下', '1Ki': '王上', '2Ki': '王下', '1Ch': '代上', '2Ch': '代下',
  Ezr: '拉', Neh: '尼', Est: '斯', Job: '伯', Psa: '诗', Pro: '箴', Ecc: '传', Sng: '歌',
  Isa: '赛', Jer: '耶', Lam: '哀', Ezk: '结', Dan: '但', Hos: '何', Jol: '珥', Amo: '摩',
  Oba: '俄', Jon: '拿', Mic: '弥', Nam: '鸿', Hab: '哈', Zep: '番', Hag: '该', Zec: '亚',
  Mal: '玛', Mat: '太', Mrk: '可', Luk: '路', Jhn: '约', Act: '徒', Rom: '罗', '1Co': '林前',
  '2Co': '林后', Gal: '加', Eph: '弗', Php: '腓', Col: '西', '1Th': '帖前', '2Th': '帖后',
  '1Ti': '提前', '2Ti': '提后', Tit: '多', Phm: '门', Heb: '来', Jas: '雅', '1Pe': '彼前',
  '2Pe': '彼后', '1Jn': '约一', '2Jn': '约二', '3Jn': '约三', Jud: '犹', Rev: '启',
};

fs.mkdirSync(CACHE_DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function loadChapter(book, chap) {
  const file = path.join(CACHE_DIR, `${book}-${chap}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const url = `https://bible.fhl.net/json/qb.php?chineses=${encodeURIComponent(BOOK_ZH[book])}&chap=${chap}&version=unv&strong=1&gb=1`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(25000) });
      if (res.ok) {
        const data = await res.json();
        const verses = {};
        for (const r of data.record || []) verses[r.sec] = r.bible_text;
        if (Object.keys(verses).length > 0) {
          fs.writeFileSync(file, JSON.stringify(verses));
          return verses;
        }
      }
    } catch {
      /* 重试 */
    }
    await sleep(1200 * (attempt + 1));
  }
  return null;
}

/** 在一节带编号的经文里，取指定编号前面的中文词（可能多处，全部返回） */
function wordsForStrong(text, lang, num) {
  const out = [];
  const re = /([^<>{}]*)((?:<W[AT]?[HG]\d+[a-z]?>)+)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const tags = [...m[2].matchAll(/<W(A?)([HG])0*(\d+)[a-z]?>/g)];
    if (!tags.some((t) => t[2] === lang && Number(t[3]) === num)) continue;
    const word = m[1].replace(/[\s　，。；：、！？「」『』（）()—…·,.;:!?'"“”‘’]/g, '');
    const name = stripLeadIn(word);
    if (name.length >= 1 && name.length <= 7 && /^[\u4e00-\u9fff]+$/.test(name)) out.push(name);
  }
  return out;
}

/**
 * 标注常把人名前面没有原文对应的虚词、称谓并进同一段（「的儿子是亚伯顿」「和亚比该」「赫人以弗仑」）。
 * 这些字不会出现在和合本的人名音译里，所以从最后一个这样的字之后截取即是人名。
 */
const LEAD_IN_RE =
  /^.*[是的和与有叫把将属在就同并及又生娶子女人妻父说名中族兄问候次过像往前从对上藉弟王长而至到向见给被之放]/;

function stripLeadIn(word) {
  const base = word.replace(/[的之]+$/, '').replace(/^.*(下面|里有|这)/, '');
  let cut = base.replace(LEAD_IN_RE, '');
  // 截完只剩一个字、而原词有三个字以上：多半是人名里本来就含这些字（如「伊是班」），保留原词
  if (cut.length <= 1 && base.length >= 3) cut = base.length <= 4 ? base : '';
  // 偶有同名连写两遍（「雅西雅雅西雅」）
  const half = cut.length / 2;
  if (cut.length >= 4 && Number.isInteger(half) && cut.slice(0, half) === cut.slice(half)) {
    cut = cut.slice(0, half);
  }
  // 仍带着明显不是人名的字就放弃，宁缺毋滥
  if (/[的儿]/.test(cut)) return '';
  return cut;
}

function parseStrong(raw) {
  const m = /^([HG])0*(\d+)/.exec(raw || '');
  return m ? { lang: m[1], num: Number(m[2]) } : null;
}

const tipnr = JSON.parse(fs.readFileSync(TIPNR_PATH, 'utf8'));
const people = tipnr.people.filter((p) => p.entityType === 'individual' && p.hasProperName);

// 每个人要查的（编号, 经节）
const jobs = [];
const chapterSet = new Set();
for (const p of people) {
  const picks = [];
  for (const alias of p.aliases || []) {
    const strong = parseStrong(alias.dStrong || alias.eStrong);
    if (!strong) continue;
    for (const ref of (alias.references || []).slice(0, REFS_PER_PERSON)) {
      const [book, chap, verseRaw] = ref.split('.');
      const verse = Number.parseInt(verseRaw, 10);
      if (!BOOK_ZH[book] || !Number(chap) || !verse) continue;
      picks.push({ strong, book, chap: Number(chap), verse });
    }
    // 只用「本名」那一条别名（第一条 Named），避免把别称（如以色列）当成本名
    if (picks.length > 0) break;
  }
  if (picks.length === 0) continue;
  jobs.push({ id: p.id, en: p.canonicalName, picks });
  for (const k of picks) chapterSet.add(`${k.book}.${k.chap}`);
}

const chapters = [...chapterSet];
console.log(`待查人物 ${jobs.length}，涉及章节 ${chapters.length}（缓存目录 ${CACHE_DIR}）`);
const store = new Map();
let done = 0;
const queue = [...chapters];
async function worker() {
  while (queue.length > 0) {
    const key = queue.shift();
    const [book, chap] = key.split('.');
    const cached = fs.existsSync(path.join(CACHE_DIR, `${book}-${chap}.json`));
    store.set(key, await loadChapter(book, Number(chap)));
    done++;
    if (done % 100 === 0) console.log(`  已取 ${done}/${chapters.length}`);
    if (!cached) await sleep(180);
  }
}
await Promise.all(Array.from({ length: 4 }, worker));

const result = {};
let resolved = 0;
let unresolved = 0;
for (const job of jobs) {
  const votes = new Map();
  for (const k of job.picks) {
    const verses = store.get(`${k.book}.${k.chap}`);
    if (!verses) continue;
    // 和合本与英文版分节偶有一节之差：本节找不到就看前后一节
    for (const v of [k.verse, k.verse + 1, k.verse - 1]) {
      const text = verses[v];
      if (!text) continue;
      const words = wordsForStrong(text, k.strong.lang, k.strong.num);
      if (words.length === 0) continue;
      for (const w of new Set(words)) votes.set(w, (votes.get(w) || 0) + 1);
      break;
    }
  }
  if (votes.size === 0) {
    unresolved++;
    continue;
  }
  const ranked = [...votes.entries()].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length);
  const total = [...votes.values()].reduce((a, b) => a + b, 0);
  // 只有一票也接受（多数人物只出场一次）；多处出场时要求第一名过半
  if (ranked[0][1] * 2 >= total) {
    result[job.id] = ranked[0][0];
    resolved++;
  } else {
    unresolved++;
  }
}

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
const sorted = Object.fromEntries(Object.entries(result).sort((a, b) => a[0].localeCompare(b[0])));
fs.writeFileSync(OUT_PATH, `${JSON.stringify(sorted, null, 0).replace(/","/g, '",\n"')}\n`);
console.log(`完成：解析出中文名 ${resolved} 位，未解析 ${unresolved} 位 -> ${path.relative(ROOT, OUT_PATH)}`);
