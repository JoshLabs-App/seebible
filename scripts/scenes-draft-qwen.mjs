#!/usr/bin/env node
/**
 * 全书场景描述批量起草（D-327 第 12 条）。Claude 优先（claude -p --model sonnet，走订阅），
 * 报限流/额度/未登录/出错/超时则自动回退本机千问（qwen4-35b-a3b @ 127.0.0.1:8080）；失败后 10 分钟内直接走千问。
 * 环境变量：SCENES_NO_CLAUDE=1 只用千问；SCENES_CLAUDE_BIN 换 claude 可执行文件（测试用）；SCENES_OUT 换输出目录（测试用）。
 * 输入：public/data/beats/<卷>.json 的分幕（标题、事件、地点、人物、道具）+ 样板 public/data/scenes/gen/18.json 的格式。
 * 输出：public/data/scenes/<卷>/<章>.json（status 一律 draft，未审不上线），已存在的跳过，可断点续跑。
 * 复核：加 --review，把和合本整章原文（../01查到/data/cuv）与草稿一起交千问逐项对照改正，记 qwenReview。
 * 用法：node scripts/scenes-draft-qwen.mjs [--book gen] [--books gen,john（按此先后）] [--limit 5] [--concurrency 2]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync, spawn } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.env.SCENES_OUT || path.join(ROOT, 'public/data/scenes');
const API = 'http://127.0.0.1:8080/v1/chat/completions';
const ANCHORS = ['center', 'left', 'right', 'front-left', 'front-right', 'tent-door', 'back-left', 'far'];
const ORDER = ['gen','exo','lev','num','deu','josh','judg','ruth','1sam','2sam','1kgs','2kgs','1chr','2chr','ezra','neh','esth','job','ps','prov','eccl','song','isa','jer','lam','ezek','dan','hos','joel','amos','obad','jonah','mic','nah','hab','zeph','hag','zech','mal','matt','mark','luke','john','acts','rom','1cor','2cor','gal','eph','phil','col','1thess','2thess','1tim','2tim','titus','phlm','heb','jas','1pet','2pet','1john','2john','3john','jude','rev'];

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const onlyBook = arg('--book');
const books = arg('--books')?.split(',') ?? (onlyBook ? [onlyBook] : ORDER);
const limit = Number(arg('--limit', '100000'));
const conc = Number(arg('--concurrency', '2'));
const review = args.includes('--review');
const CUV = path.join(ROOT, '../01查到/data/cuv');
const CUV_ID = { gen: 'GEN', exo: 'EXO', john: 'JHN', matt: 'MAT', mark: 'MRK', luke: 'LUK', acts: 'ACT' };
function cuvText(book, ch) {
  const f = path.join(CUV, `${CUV_ID[book] ?? book.toUpperCase()}.json`);
  if (!fs.existsSync(f)) return null;
  const verses = JSON.parse(fs.readFileSync(f, 'utf8')).chapters[Number(ch) - 1] || [];
  return verses.map((v, i) => `${i + 1} ${v}`).join('\n');
}
function reviewPrompt(draft, text) {
  return `你是圣经场景审稿人。下面是和合本经文原文与一份场景描述草稿 JSON。逐项对照经文改正草稿后，输出完整 JSON：
1. 人名地名必须与经文原文用字一致；经文没有的名字删掉或改正。
2. 人物、动物数量与经文一致（如「一头驴、两个仆人」）；经文没写数量的不要写具体数，count 省略。
3. 不得出现当时尚不在场的人物（如十二门徒尚未全部蒙召时不写 12 个门徒）。
4. description 只叙述经文写到的事，用词贴近和合本。
5. 资产编号拼写正确（英文小写下划线）。
6. 格式、锚点、镜头规则不变；在 JSON 里加 "qwenReview": {"fixes": ["改了什么"]}，没改就给空数组。只输出 JSON。
经文：
${text}
草稿：
${JSON.stringify(draft)}`;
}

const sample = fs.readFileSync(path.join(ROOT, 'public/data/scenes/gen/18.json'), 'utf8');
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/assetlib/catalog.json'), 'utf8'));

function prompt(book, ch, acts, people) {
  const brief = acts.map((a) => ({
    经节: `${a.from}-${a.to}`, 标题: a.title, 事件: a.event, 地点: a.placeLabel, 地点编号: a.placeId,
    人物: (a.cast || []).map((c) => `${c}（${people[c]?.zh ?? c}）`), 道具: (a.scene || []).map((s) => s.kind),
  }));
  return `你是圣经场景美术编排。根据下面这一章的分幕资料，按样板格式写一份场景描述 JSON。
硬规则：
1. 只依据经文与分幕资料，不编造经文没有的人物、事件；人名地名用和合本。
2. elements 最多 10 项；asset 用编号：人物 person.<人物英文id>，建筑 building.<名>，动物 fauna.<名>，植物 flora.<名>，道具 prop.<名>（名用英文小写下划线）。
3. anchor 只能是 ${ANCHORS.join(' / ')}；count 是数量；ref 写经文出处（如「创 18:7」）。经文没提但为环境点缀的，ref 写最接近的出处并在 action 写「环境点缀」。
4. shots 每幕一个镜头，focus 只能引用 elements 里的 id。
5. time.sun 只能是 dawn / noon / dusk / night；经文没说时刻写 noon，time.zh 写「未明示」。
6. status 写 "draft"。只输出 JSON，不要任何说明。
样板：
${sample}
本章：卷 ${book}，第 ${ch} 章
${JSON.stringify(brief, null, 1)}`;
}

function validate(j, book, ch) {
  const errs = [];
  if (!j || typeof j !== 'object') return ['不是对象'];
  j.book = book; j.chapter = Number(ch); j.status = 'draft';
  if (!j.description) errs.push('缺 description');
  if (!Array.isArray(j.elements) || !j.elements.length) errs.push('缺 elements');
  const ids = new Set((j.elements || []).map((e) => e.id));
  for (const e of j.elements || []) {
    if (!ANCHORS.includes(e.anchor)) errs.push(`锚点非法 ${e.anchor}`);
    if (!/^(person|building|fauna|flora|prop)\./.test(e.asset || '')) errs.push(`编号非法 ${e.asset}`);
    e.registered = Boolean(catalog.assets[e.asset]);
  }
  for (const s of j.shots || []) for (const f of s.focus || []) if (!ids.has(f)) errs.push(`镜头引用不存在 ${f}`);
  if (!['dawn', 'noon', 'dusk', 'night'].includes(j.time?.sun)) errs.push('time.sun 非法');
  return errs;
}

/** 千问服务被别处停掉时自己拉起（launchd com.joshua.qwen4-35b-a3b），最多等 3 分钟 */
async function ensureQwen() {
  const up = async () => { try { return (await fetch(API.replace('chat/completions', 'models'))).ok; } catch { return false; } };
  if (await up()) return;
  console.log(`${new Date().toISOString()} 千问服务不在，重新拉起`);
  try { execSync(`launchctl bootstrap gui/${process.getuid()} ${process.env.HOME}/Library/LaunchAgents/com.joshua.qwen4-35b-a3b.plist`, { stdio: 'ignore' }); } catch {}
  for (let i = 0; i < 36 && !(await up()); i += 1) await new Promise((r) => setTimeout(r, 5000));
}

let claudeOffUntil = process.env.SCENES_NO_CLAUDE ? Infinity : 0;
function parseJson(s) { return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)); }
function askClaude(text) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.env.SCENES_CLAUDE_BIN || 'claude', ['-p', '--model', 'sonnet'], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '', err = '';
    const timer = setTimeout(() => { p.kill(); reject(new Error('claude 超时')); }, 300000);
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', (e) => { clearTimeout(timer); reject(e); });
    p.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(`claude 退出 ${code}: ${(err || out).slice(0, 200)}`));
      try { resolve(parseJson(out)); } catch (e) { reject(new Error(`claude 输出非 JSON: ${out.slice(0, 120)}`)); }
    });
    p.stdin.end(text);
  });
}
async function ask(text) {
  if (Date.now() >= claudeOffUntil) {
    try { return await askClaude(text); } catch (e) {
      claudeOffUntil = Date.now() + 600000;
      console.log(`${new Date().toISOString()} Claude 不可用，回退千问：${String(e.message).replace(/\s+/g, ' ').slice(0, 160)}`);
    }
  }
  return askQwen(text);
}
async function askQwen(text) {
  await ensureQwen();
  const r = await fetch(API, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'qwen4-35b-a3b', temperature: 0.2, max_tokens: 2500,
      messages: [{ role: 'user', content: text }], chat_template_kwargs: { enable_thinking: false } }),
  });
  const d = await r.json();
  const s = d.choices?.[0]?.message?.content ?? '';
  return parseJson(s);
}

const jobs = [];
if (review) {
  for (const book of books) {
    const dir = path.join(OUT, book);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      const out = path.join(dir, f);
      const draft = JSON.parse(fs.readFileSync(out, 'utf8'));
      const text = cuvText(book, draft.chapter);
      if (draft.qwenReview || !text) continue;
      jobs.push({ book, ch: String(draft.chapter), out, text: reviewPrompt(draft, text) });
    }
  }
}
for (const book of review ? [] : books) {
  const f = path.join(ROOT, 'public/data/beats', `${book}.json`);
  if (!fs.existsSync(f)) continue;
  const data = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const [ch, acts] of Object.entries(data.chapters || {})) {
    if (book === 'gen' && ch === '18') continue; // 手写样板
    const out = path.join(OUT, book, `${ch}.json`);
    if (fs.existsSync(out)) continue;
    jobs.push({ book, ch, acts, people: data.people || {}, out });
  }
}
jobs.splice(limit);
console.log(`待起草 ${jobs.length} 章`);

const failLog = path.join(OUT, '_failed.jsonl');
let done = 0;
async function worker() {
  while (jobs.length) {
    const j = jobs.shift();
    let errs = ['未开始'];
    for (let t = 0; t < 3 && errs.length; t += 1) {
      try {
        const res = await ask((j.text ?? prompt(j.book, j.ch, j.acts, j.people)) + (t ? `\n上次错误：${errs.join('；')}，请改正。` : ''));
        errs = validate(res, j.book, j.ch);
        if (review && !res.qwenReview) res.qwenReview = { fixes: [] };
        if (!errs.length) {
          fs.mkdirSync(path.dirname(j.out), { recursive: true });
          fs.writeFileSync(j.out, JSON.stringify(res, null, 1));
        }
      } catch (e) { errs = [String(e.message || e)]; }
    }
    if (errs.length) fs.appendFileSync(failLog, JSON.stringify({ book: j.book, ch: j.ch, errs }) + '\n');
    done += 1;
    if (done % 10 === 0) console.log(`${new Date().toISOString()} 已完成 ${done}`);
  }
}
fs.mkdirSync(OUT, { recursive: true });
await Promise.all(Array.from({ length: conc }, worker));
console.log('完成');
