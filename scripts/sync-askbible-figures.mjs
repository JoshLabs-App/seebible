#!/usr/bin/env node
/**
 * 从 ../01AskBible/data/legacy-figures-mobile.json 同步 104 位圣经人物的：
 * - slug
 * - aliases（来自 aliasesZh）
 * - scriptureRefs（解析 article.body「## 核心经文索引」中全部带神学/救赎史解读的经文条目）
 * 到 public/data/packs/askbible-figures.json（保持现有 104 条 id 与字段 100% 向后兼容）。
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ASKBIBLE_MOBILE_PATH = path.resolve(ROOT, '../01AskBible/data/legacy-figures-mobile.json');
const TARGET_PATH = path.join(ROOT, 'public/data/packs/askbible-figures.json');
const BOOKS_DIR = path.join(ROOT, 'src/data/books');

if (!fs.existsSync(ASKBIBLE_MOBILE_PATH)) {
  console.error(`找不到数据源: ${ASKBIBLE_MOBILE_PATH}`);
  process.exit(1);
}
if (!fs.existsSync(TARGET_PATH)) {
  console.error(`找不到目标文件: ${TARGET_PATH}`);
  process.exit(1);
}

// 从 src/data/books/*.ts 提取全部 66 卷中文名/简称 → bookId 映射
const bookNameToId = new Map([
  ['诗篇', 'ps'],
  ['雅歌', 'song'],
]);
for (const fn of fs.readdirSync(BOOKS_DIR)) {
  if (!fn.endsWith('.ts') || fn === 'types.ts') continue;
  const txt = fs.readFileSync(path.join(BOOKS_DIR, fn), 'utf8');
  for (const m of txt.matchAll(/id:\s*'([^']+)'[\s\S]*?name:\s*'([^']+)'[\s\S]*?shortName:\s*'([^']+)'/g)) {
    const [, id, name, shortName] = m;
    bookNameToId.set(name, id);
    bookNameToId.set(shortName, id);
  }
}
const sortedBookNames = [...bookNameToId.keys()].sort((a, b) => b.length - a.length);

function parseScriptureRefs(body) {
  if (!body || typeof body !== 'string') return [];
  const refs = [];
  for (const rawLine of body.split('\n')) {
    const line = rawLine.trim();
    if (!line.startsWith('- ')) continue;
    const item = line.slice(2).trim();
    const sepMatch = item.match(/\s*[—–]\s*/);
    const refPart = sepMatch ? item.slice(0, sepMatch.index).trim() : item;
    const note = sepMatch ? item.slice(sepMatch.index + sepMatch[0].length).trim() : '';

    let matchedBookId = null;
    let rest = '';
    for (const bn of sortedBookNames) {
      if (refPart.startsWith(bn)) {
        matchedBookId = bookNameToId.get(bn);
        rest = refPart.slice(bn.length).trim();
        break;
      }
    }
    const numMatch = rest.match(/^(\d+)(?::(\d+)(?:[-–](\d+))?)?/);
    if (!matchedBookId || !numMatch) {
      console.error(`解析核心经文失败: "${item}"`);
      process.exit(1);
    }
    const chapter = Number.parseInt(numMatch[1], 10);
    const verseStart = numMatch[2] ? Number.parseInt(numMatch[2], 10) : undefined;
    const verseEnd = numMatch[3] ? Number.parseInt(numMatch[3], 10) : undefined;
    const entry = {
      ref: refPart,
      bookId: matchedBookId,
      chapter,
      note,
    };
    if (verseStart !== undefined) entry.verseStart = verseStart;
    if (verseEnd !== undefined) entry.verseEnd = verseEnd;
    refs.push(entry);
  }
  return refs;
}

const askbibleRaw = JSON.parse(fs.readFileSync(ASKBIBLE_MOBILE_PATH, 'utf8'));
const profileById = new Map((askbibleRaw.profiles || []).map((p) => [p.id, p]));
const currentList = JSON.parse(fs.readFileSync(TARGET_PATH, 'utf8'));

let totalRefs = 0;
let matchedProfiles = 0;

const updated = currentList.map((entry) => {
  const src = profileById.get(entry.id);
  if (!src) return entry;
  matchedProfiles += 1;

  const next = { ...entry };
  if (src.slug) next.slug = src.slug;
  if (Array.isArray(src.aliasesZh) && src.aliasesZh.length > 0) {
    next.aliases = src.aliasesZh;
  } else {
    delete next.aliases;
  }
  const refs = parseScriptureRefs(src.article?.body);
  if (refs.length > 0) {
    next.scriptureRefs = refs;
    totalRefs += refs.length;
  }
  return next;
});

fs.writeFileSync(TARGET_PATH, JSON.stringify(updated, null, 2) + '\n', 'utf8');
const kb = (fs.statSync(TARGET_PATH).size / 1024).toFixed(1);
console.log(
  `[sync-askbible-figures] ${matchedProfiles}/${updated.length} profiles, ${totalRefs} scriptureRefs, 0 failed (${kb} KB)`,
);
