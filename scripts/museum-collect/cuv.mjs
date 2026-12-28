#!/usr/bin/env node
/** 和合本经文取回（读 01查到 的本机和合本真源，不凭记忆）。
 * 用法：node cuv.mjs "赛 40:3-4" "王下 19:9"  → 每处输出「【节号】经文」
 * 书名缩写用本项目展品卡写法（创 出 利 民 申 书 士 得 撒上 撒下 王上 王下 代上 代下 拉 尼 斯 伯 诗 箴 传 歌 赛 耶 哀 结 但 何 珥 摩 俄 拿 弥 鸿 哈 番 该 亚 玛 太 可 路 约 徒 罗 林前 林后 加 弗 腓 西 帖前 帖后 提前 提后 多 门 来 雅 彼前 彼后 约一 约二 约三 犹 启）。 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const DIR = process.env.CUV_DIR ?? `${process.env.HOME}/Desktop/APP/圣经项目/01查到/主仓/data/cuv`;
const ID = { 创:'GEN',出:'EXO',利:'LEV',民:'NUM',申:'DEU',书:'JOS',士:'JDG',得:'RUT',撒上:'1SA',撒下:'2SA',王上:'1KI',王下:'2KI',代上:'1CH',代下:'2CH',拉:'EZR',尼:'NEH',斯:'EST',伯:'JOB',诗:'PSA',箴:'PRO',传:'ECC',歌:'SNG',赛:'ISA',耶:'JER',哀:'LAM',结:'EZK',但:'DAN',何:'HOS',珥:'JOL',摩:'AMO',俄:'OBA',拿:'JON',弥:'MIC',鸿:'NAM',哈:'HAB',番:'ZEP',该:'HAG',亚:'ZEC',玛:'MAL',太:'MAT',可:'MRK',路:'LUK',约:'JHN',徒:'ACT',罗:'ROM',林前:'1CO',林后:'2CO',加:'GAL',弗:'EPH',腓:'PHP',西:'COL',帖前:'1TH',帖后:'2TH',提前:'1TI',提后:'2TI',多:'TIT',门:'PHM',来:'HEB',雅:'JAS',彼前:'1PE',彼后:'2PE',约一:'1JN',约二:'2JN',约三:'3JN',犹:'JUD',启:'REV' };
const cache = {};
export function verses(ref) {
  const m = ref.match(/^(\S+?)\s*(\d+):(\d+)(?:[–-](\d+))?$/);
  if (!m) throw new Error('经文写法不认识：' + ref);
  const [, bk, ch, a, b] = m;
  const id = ID[bk]; if (!id) throw new Error('书名不认识：' + bk);
  cache[id] ??= JSON.parse(readFileSync(`${DIR}/${id}.json`, 'utf8'));
  const chap = cache[id].chapters[+ch - 1]; if (!chap) throw new Error('无此章：' + ref);
  const out = [];
  for (let v = +a; v <= +(b ?? a); v++) { if (!chap[v - 1]) throw new Error('无此节：' + ref + ' v' + v); out.push({ v, t: chap[v - 1] }); }
  return out;
}
export const plain = (ref) => verses(ref).map((x) => x.t).join('');
export const tagged = (ref) => verses(ref).map((x) => `【${x.v}】${x.t}`).join('');
if (import.meta.url === pathToFileURL(process.argv[1]).href) for (const r of process.argv.slice(2)) console.log(`${r}：${tagged(r)}`);
