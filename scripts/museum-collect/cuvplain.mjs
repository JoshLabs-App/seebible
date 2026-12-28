#!/usr/bin/env node
/** 批量取和合本纯文本：stdin 每行一个经文位置，输出 JSON {位置: 文本 | null}。供 check_collect.py 核对引号经文用。 */
import { plain } from './cuv.mjs';
import { readFileSync } from 'node:fs';
const out = {};
for (const r of readFileSync(0, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean)) { try { out[r] = plain(r); } catch { out[r] = null; } }
console.log(JSON.stringify(out));
