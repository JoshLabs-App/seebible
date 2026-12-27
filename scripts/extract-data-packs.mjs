#!/usr/bin/env node
/**
 * 将 src/data/askbibleFigures.ts 与 src/data/bibleCharacters.ts 中的静态大数组
 * 外置为单行紧凑 JSON 到 public/data/packs/，避免打入主 JS Bundle。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PACKS_DIR = path.join(ROOT, 'public/data/packs');

async function importTsModule(relPath) {
  const result = await build({
    entryPoints: [path.join(ROOT, relPath)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    logLevel: 'silent',
  });
  const code = result.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

fs.mkdirSync(PACKS_DIR, { recursive: true });

const figuresMod = await importTsModule('src/data/askbibleFigures.ts');
const charsMod = await importTsModule('src/data/bibleCharacters.ts');

const figuresOutPath = path.join(PACKS_DIR, 'askbible-figures.json');
if (Array.isArray(figuresMod.ASKBIBLE_FIGURES_104) && figuresMod.ASKBIBLE_FIGURES_104.length > 0) {
  const json = JSON.stringify(figuresMod.ASKBIBLE_FIGURES_104);
  fs.writeFileSync(figuresOutPath, json, 'utf8');
  console.log(
    `[extract-data-packs] askbible-figures.json: ${figuresMod.ASKBIBLE_FIGURES_104.length} 条, ${(Buffer.byteLength(json) / 1024).toFixed(1)} KB`,
  );
} else if (fs.existsSync(figuresOutPath)) {
  console.log('[extract-data-packs] askbibleFigures.ts 已瘦身，保留现有 askbible-figures.json');
} else {
  throw new Error('无法从 src/data/askbibleFigures.ts 读取 ASKBIBLE_FIGURES_104');
}

const charsOutPath = path.join(PACKS_DIR, 'bible-characters.json');
if (Array.isArray(charsMod.BIBLE_CHARACTERS) && charsMod.BIBLE_CHARACTERS.length > 0) {
  const payload = {
    characters: charsMod.BIBLE_CHARACTERS,
    redemptionLineageIds: charsMod.REDEMPTION_LINEAGE_IDS ?? [],
  };
  const json = JSON.stringify(payload);
  fs.writeFileSync(charsOutPath, json, 'utf8');
  console.log(
    `[extract-data-packs] bible-characters.json: ${charsMod.BIBLE_CHARACTERS.length} 位人物, ${(Buffer.byteLength(json) / 1024).toFixed(1)} KB`,
  );
} else if (fs.existsSync(charsOutPath)) {
  console.log('[extract-data-packs] bibleCharacters.ts 已瘦身，保留现有 bible-characters.json');
} else {
  throw new Error('无法从 src/data/bibleCharacters.ts 读取 BIBLE_CHARACTERS');
}
